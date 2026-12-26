import mongoose from 'mongoose';
import type Stripe from 'stripe';
import env from '../../config/env.js';
import { stripe } from '../../config/stripe.js';
import AppError from '../../errors/AppError.js';
import type { AuthenticatedUser } from '../../middlewares/authenticate.js';
import { Listing } from '../listings/listing.model.js';
import { Order } from '../orders/order.model.js';
import { notificationService } from '../notifications/notification.service.js';
import {
  PAYMENT_STATUSES,
  type CheckoutSessionStatusResult,
  type CreateCheckoutSessionPayload,
  type CreateCheckoutSessionResult,
  type PaginatedPaymentsResult,
  type PaymentQueryParams,
  type StripeWebhookResult,
} from './payment.interface.js';
import { Payment } from './payment.model.js';

const MAX_STRIPE_PRODUCT_IMAGES = 8;
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

function extractStripeImages(images: string[]): string[] {
  return images
    .filter((image) => /^https?:\/\//i.test(image))
    .slice(0, MAX_STRIPE_PRODUCT_IMAGES);
}

/**
 * Creates a Stripe Hosted Checkout session for an existing pending/unpaid Order.
 * Uses the authoritative order amount stored in MongoDB.
 */
async function createCheckoutSession(
  buyerId: string,
  payload: CreateCheckoutSessionPayload,
  buyerEmail?: string,
): Promise<CreateCheckoutSessionResult> {
  if (!mongoose.Types.ObjectId.isValid(payload.orderId)) {
    throw new AppError(400, 'Invalid order ID');
  }

  const order = await Order.findById(payload.orderId).lean();
  if (!order) {
    throw new AppError(404, 'Order not found');
  }

  if (order.buyerId.toString() !== buyerId) {
    throw new AppError(403, 'Requesting user is not the buyer of this order');
  }

  if (order.status !== 'pending' || order.paymentStatus !== 'unpaid') {
    throw new AppError(400, 'Order is not in a payable state');
  }

  const listing = await Listing.findById(order.listingId).lean();
  if (!listing) {
    throw new AppError(404, 'Listing not found');
  }

  if (listing.status !== 'approved' && listing.status !== 'active') {
    throw new AppError(400, 'Listing is no longer available for purchase');
  }

  if (!Number.isFinite(order.amount) || order.amount <= 0) {
    throw new AppError(400, 'Order has an invalid amount');
  }

  const unitAmount = Math.round(order.amount * 100);
  const productImages = extractStripeImages(listing.images);
  const orderId = order._id.toString();
  const listingId = order.listingId.toString();

  const metadata: Record<string, string> = {
    orderId,
    listingId,
    buyerId: order.buyerId.toString(),
    sellerId: order.sellerId.toString(),
  };

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    ...(buyerEmail ? { customer_email: buyerEmail } : {}),
    line_items: [
      {
        price_data: {
          currency: 'bdt',
          unit_amount: unitAmount,
          product_data: {
            name: listing.title,
            ...(productImages.length > 0 ? { images: productImages } : {}),
          },
        },
        quantity: 1,
      },
    ],
    metadata,
    payment_intent_data: {
      metadata,
    },
    success_url: `${env.CLIENT_URL}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.CLIENT_URL}/checkout?listingId=${encodeURIComponent(listingId)}&canceled=true`,
  });

  if (!session.url) {
    throw new AppError(502, 'Failed to create Stripe checkout session');
  }

  return {
    checkoutUrl: session.url,
    sessionId: session.id,
  };
}

/**
 * Retrieves the Stripe Checkout Session status for the authenticated buyer.
 */
async function getCheckoutSessionStatus(
  buyerId: string,
  sessionId: string,
): Promise<CheckoutSessionStatusResult> {
  if (!sessionId || !sessionId.startsWith('cs_')) {
    throw new AppError(400, 'Invalid Stripe session ID');
  }

  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ['line_items'],
  });

  if (session.metadata?.buyerId && session.metadata.buyerId !== buyerId) {
    throw new AppError(
      403,
      'You are not authorized to view this checkout session',
    );
  }

  const firstItem = session.line_items?.data?.[0];

  return {
    sessionId: session.id,
    status: session.status,
    paymentStatus: session.payment_status,
    customerEmail: session.customer_details?.email ?? null,
    amountTotal: session.amount_total,
    currency: session.currency,
    listingId: session.metadata?.listingId ?? null,
    listingTitle: firstItem?.description ?? null,
  };
}

function extractTransactionId(session: Stripe.Checkout.Session): string {
  if (typeof session.payment_intent === 'string' && session.payment_intent) {
    return session.payment_intent;
  }
  if (
    session.payment_intent &&
    typeof session.payment_intent === 'object' &&
    session.payment_intent.id
  ) {
    return session.payment_intent.id;
  }
  return session.id;
}

function isMongoDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 11000
  );
}

async function handleCheckoutSessionCompleted(
  session: Stripe.Checkout.Session,
): Promise<StripeWebhookResult> {
  if (session.payment_status !== 'paid') {
    return {
      received: true,
      eventType: 'checkout.session.completed',
      processed: false,
    };
  }

  const transactionId = extractTransactionId(session);
  const existingPayment = await Payment.findOne({ transactionId }).lean();
  if (existingPayment && existingPayment.status === 'paid') {
    return {
      received: true,
      eventType: 'checkout.session.completed',
      processed: false,
      transactionId,
      orderId: existingPayment.orderId.toString(),
    };
  }

  const metadataOrderId = session.metadata?.orderId;
  if (!metadataOrderId || !mongoose.Types.ObjectId.isValid(metadataOrderId)) {
    throw new AppError(
      400,
      'Checkout session metadata is missing a valid orderId',
    );
  }

  const existingOrder = await Order.findById(metadataOrderId);
  if (!existingOrder) {
    throw new AppError(404, 'Order not found for checkout session');
  }

  if (existingOrder.paymentStatus === 'paid') {
    return {
      received: true,
      eventType: 'checkout.session.completed',
      processed: false,
      transactionId,
      orderId: existingOrder._id.toString(),
    };
  }

  const orderId = existingOrder._id;
  const paymentAmount = existingOrder.amount;

  try {
    if (existingPayment) {
      await Payment.updateOne(
        { _id: existingPayment._id, status: { $ne: 'paid' } },
        {
          $set: {
            orderId,
            amount: paymentAmount,
            status: 'paid',
            gatewayResponse: session as unknown as Record<string, unknown>,
          },
        },
      );
    } else {
      await Payment.create({
        orderId,
        transactionId,
        amount: paymentAmount,
        method: 'stripe',
        status: 'paid',
        gatewayResponse: session as unknown as Record<string, unknown>,
      });
    }
  } catch (error) {
    if (isMongoDuplicateKeyError(error)) {
      const duplicatePayment = await Payment.findOne({ transactionId }).lean();
      return {
        received: true,
        eventType: 'checkout.session.completed',
        processed: false,
        transactionId,
        orderId: duplicatePayment?.orderId.toString(),
      };
    }
    throw error;
  }

  existingOrder.paymentStatus = 'paid';
  existingOrder.status = 'confirmed';
  await existingOrder.save();

  await Listing.updateOne(
    { _id: existingOrder.listingId, status: { $in: ['approved', 'active'] } },
    { $set: { status: 'sold' } },
  );

  await notificationService.safeCreateNotification({
    recipientId: existingOrder.buyerId.toString(),
    type: 'payment_success',
    title: 'Payment successful',
    message: `Your payment of ৳${existingOrder.amount.toLocaleString('en-BD')} was successful and your order is now confirmed.`,
    metadata: {
      orderId: orderId.toString(),
      listingId: existingOrder.listingId.toString(),
      transactionId,
    },
    dedupeKey: `payment-success:${orderId.toString()}`,
  });

  return {
    received: true,
    eventType: 'checkout.session.completed',
    processed: true,
    transactionId,
    orderId: orderId.toString(),
  };
}

async function handleFailedCheckoutOrPayment(
  eventType: 'checkout.session.expired' | 'payment_intent.payment_failed',
  metadata: Stripe.Metadata | null | undefined,
  transactionId: string,
  amount: number,
  gatewayObject: Record<string, unknown>,
): Promise<StripeWebhookResult> {
  const metadataOrderId = metadata?.orderId;
  if (!metadataOrderId || !mongoose.Types.ObjectId.isValid(metadataOrderId)) {
    return {
      received: true,
      eventType,
      processed: false,
    };
  }

  const order = await Order.findById(metadataOrderId).lean();
  if (!order || order.paymentStatus === 'paid') {
    return {
      received: true,
      eventType,
      processed: false,
      orderId: metadataOrderId,
    };
  }

  const existingPayment = await Payment.findOne({ transactionId }).lean();
  if (!existingPayment) {
    try {
      await Payment.create({
        orderId: order._id,
        transactionId,
        amount: order.amount || amount,
        method: 'stripe',
        status: 'failed',
        gatewayResponse: gatewayObject,
      });
    } catch (error) {
      if (!isMongoDuplicateKeyError(error)) {
        throw error;
      }
    }
  }

  return {
    received: true,
    eventType,
    processed: true,
    transactionId,
    orderId: order._id.toString(),
  };
}

/**
 * Verifies a Stripe webhook signature and processes supported payment events idempotently.
 */
async function handleStripeWebhook(
  rawBody: Buffer,
  signature: string,
): Promise<StripeWebhookResult> {
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    throw new AppError(400, 'Invalid Stripe webhook signature');
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      return handleCheckoutSessionCompleted(session);
    }

    case 'checkout.session.expired': {
      const session = event.data.object as Stripe.Checkout.Session;
      const transactionId = extractTransactionId(session);
      const amount =
        typeof session.amount_total === 'number'
          ? session.amount_total / 100
          : 0;
      return handleFailedCheckoutOrPayment(
        'checkout.session.expired',
        session.metadata,
        transactionId,
        amount,
        session as unknown as Record<string, unknown>,
      );
    }

    case 'payment_intent.payment_failed': {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      const amount =
        typeof paymentIntent.amount === 'number'
          ? paymentIntent.amount / 100
          : 0;
      return handleFailedCheckoutOrPayment(
        'payment_intent.payment_failed',
        paymentIntent.metadata,
        paymentIntent.id,
        amount,
        paymentIntent as unknown as Record<string, unknown>,
      );
    }

    default:
      return {
        received: true,
        eventType: event.type,
        processed: false,
      };
  }
}

function parsePagination(query: PaymentQueryParams): {
  page: number;
  limit: number;
  skip: number;
} {
  const page =
    typeof query.page === 'number' && Number.isFinite(query.page) && query.page > 0
      ? Math.floor(query.page)
      : DEFAULT_PAGE;
  const rawLimit =
    typeof query.limit === 'number' &&
    Number.isFinite(query.limit) &&
    query.limit > 0
      ? Math.floor(query.limit)
      : DEFAULT_LIMIT;
  const limit = Math.min(rawLimit, MAX_LIMIT);
  return { page, limit, skip: (page - 1) * limit };
}

function extractPaymentIntentId(
  gatewayResponse: Record<string, unknown> | undefined,
  fallbackTransactionId: string,
): string | null {
  const rawIntent = gatewayResponse?.payment_intent;
  if (typeof rawIntent === 'string' && rawIntent.startsWith('pi_')) {
    return rawIntent;
  }
  if (
    rawIntent &&
    typeof rawIntent === 'object' &&
    'id' in rawIntent &&
    typeof (rawIntent as { id?: unknown }).id === 'string'
  ) {
    return (rawIntent as { id: string }).id;
  }
  if (fallbackTransactionId.startsWith('pi_')) {
    return fallbackTransactionId;
  }
  return null;
}

function buildRefundIdempotencyKey(paymentId: string): string {
  return `refund_${paymentId}`;
}

async function refundPayment(paymentId: string): Promise<void> {
  if (!mongoose.Types.ObjectId.isValid(paymentId)) {
    throw new AppError(400, 'Invalid payment ID');
  }

  const payment = await Payment.findById(paymentId);
  if (!payment) {
    throw new AppError(404, 'Payment record not found');
  }

  if (payment.status !== 'paid') {
    throw new AppError(400, 'Payment is not in a refundable state');
  }

  const paymentIntentId = extractPaymentIntentId(
    payment.gatewayResponse,
    payment.transactionId,
  );
  if (!paymentIntentId) {
    throw new AppError(400, 'Payment does not have a refundable Stripe payment intent');
  }

  const order = await Order.findById(payment.orderId).select('_id').lean();
  if (!order) {
    throw new AppError(404, 'Associated order not found');
  }

  // Stripe refunds are an external side effect and cannot be rolled back by a
  // MongoDB transaction. The deterministic idempotency key ensures retries
  // after a failed database update return the same Stripe refund instead of
  // creating a duplicate refund.
  try {
    await stripe.refunds.create(
      {
        payment_intent: paymentIntentId,
        metadata: {
          paymentId: payment._id.toString(),
          orderId: payment.orderId.toString(),
        },
      },
      {
        idempotencyKey: buildRefundIdempotencyKey(payment._id.toString()),
      },
    );
  } catch {
    throw new AppError(503, 'Stripe refund API call failed');
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const paymentUpdate = await Payment.updateOne(
        { _id: payment._id, status: 'paid' },
        { $set: { status: 'refunded' } },
        { session },
      );
      if (paymentUpdate.modifiedCount !== 1) {
        throw new AppError(400, 'Payment is not in a refundable state');
      }

      const orderUpdate = await Order.updateOne(
        { _id: payment.orderId },
        { $set: { paymentStatus: 'refunded', status: 'refunded' } },
        { session },
      );
      if (orderUpdate.matchedCount !== 1) {
        throw new AppError(404, 'Associated order not found');
      }
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(
      503,
      'Stripe refund succeeded but saving the refund status failed. Please retry.',
    );
  } finally {
    await session.endSession();
  }
}

async function getAllPayments(
  query: PaymentQueryParams,
): Promise<PaginatedPaymentsResult> {
  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = {};

  if (query.status) {
    if (!PAYMENT_STATUSES.includes(query.status)) {
      throw new AppError(400, 'Invalid payment status filter');
    }
    filter.status = query.status;
  }

  if (query.from || query.to) {
    const createdAtFilter: Record<string, Date> = {};
    if (query.from) {
      const fromDate = new Date(query.from);
      if (Number.isNaN(fromDate.getTime())) {
        throw new AppError(400, 'Invalid from date');
      }
      createdAtFilter.$gte = fromDate;
    }
    if (query.to) {
      const toDate = new Date(query.to);
      if (Number.isNaN(toDate.getTime())) {
        throw new AppError(400, 'Invalid to date');
      }
      createdAtFilter.$lte = toDate;
    }
    filter.createdAt = createdAtFilter;
  }

  const trimmedSearch = query.search?.trim();
  if (trimmedSearch) {
    const orConditions: Record<string, unknown>[] = [];
    const escaped = trimmedSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    orConditions.push({ transactionId: new RegExp(escaped, 'i') });
    if (mongoose.Types.ObjectId.isValid(trimmedSearch)) {
      orConditions.push({ orderId: new mongoose.Types.ObjectId(trimmedSearch) });
    }
    filter.$or = orConditions;
  }

  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate({
        path: 'orderId',
        select: 'buyerId sellerId listingId status paymentStatus amount',
        populate: [
          { path: 'buyerId', select: 'name email' },
          { path: 'sellerId', select: 'name email' },
        ],
      })
      .lean(),
    Payment.countDocuments(filter),
  ]);

  return {
    payments,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  };
}

async function getMyPayments(buyerId: string): Promise<unknown[]> {
  if (!mongoose.Types.ObjectId.isValid(buyerId)) {
    throw new AppError(401, 'Invalid authenticated user ID');
  }

  const buyerOrders = await Order.find({
    buyerId: new mongoose.Types.ObjectId(buyerId),
  })
    .select('_id')
    .lean();

  if (buyerOrders.length === 0) {
    return [];
  }

  return Payment.find({
    orderId: { $in: buyerOrders.map((o) => o._id) },
  })
    .sort({ createdAt: -1 })
    .populate({
      path: 'orderId',
      select: 'listingId status paymentStatus amount createdAt',
      populate: { path: 'listingId', select: 'title images' },
    })
    .lean();
}

async function getSellerPayments(sellerId: string): Promise<unknown[]> {
  if (!mongoose.Types.ObjectId.isValid(sellerId)) {
    throw new AppError(401, 'Invalid authenticated seller ID');
  }

  const sellerOrders = await Order.find({
    sellerId: new mongoose.Types.ObjectId(sellerId),
  })
    .select('_id')
    .lean();

  if (sellerOrders.length === 0) {
    return [];
  }

  return Payment.find({
    orderId: { $in: sellerOrders.map((o) => o._id) },
  })
    .sort({ createdAt: -1 })
    .populate({
      path: 'orderId',
      select: 'buyerId listingId status paymentStatus amount createdAt',
      populate: [
        { path: 'buyerId', select: 'name email' },
        { path: 'listingId', select: 'title images' },
      ],
    })
    .lean();
}

async function getPaymentById(
  paymentId: string,
  user: AuthenticatedUser,
): Promise<unknown> {
  if (!mongoose.Types.ObjectId.isValid(paymentId)) {
    throw new AppError(400, 'Invalid payment ID');
  }

  const payment = await Payment.findById(paymentId)
    .populate({
      path: 'orderId',
      select: 'buyerId sellerId listingId status paymentStatus amount',
      populate: [
        { path: 'buyerId', select: 'name email' },
        { path: 'sellerId', select: 'name email' },
        { path: 'listingId', select: 'title images' },
      ],
    })
    .lean();

  if (!payment) {
    throw new AppError(404, 'Payment record not found');
  }

  const order = payment.orderId as unknown as {
    buyerId?: { _id?: mongoose.Types.ObjectId } | mongoose.Types.ObjectId;
  } | null;

  const buyerId =
    order?.buyerId && typeof order.buyerId === 'object' && '_id' in order.buyerId
      ? order.buyerId._id?.toString()
      : order?.buyerId
        ? String(order.buyerId)
        : null;

  if (user.role !== 'admin' && buyerId !== user.id) {
    throw new AppError(403, 'Not authorized to view this payment');
  }

  return payment;
}

export const paymentService = {
  createCheckoutSession,
  getCheckoutSessionStatus,
  handleStripeWebhook,
  refundPayment,
  getAllPayments,
  getMyPayments,
  getSellerPayments,
  getPaymentById,
};
