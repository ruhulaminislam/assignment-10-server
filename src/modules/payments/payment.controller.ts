import type { RequestHandler } from 'express';
import AppError from '../../errors/AppError.js';
import catchAsync from '../../utils/catchAsync.js';
import type { PaymentStatus } from './payment.interface.js';
import { paymentService } from './payment.service.js';

function parseOptionalNumber(raw: unknown): number | undefined {
  if (typeof raw !== 'string' || !raw.trim()) {
    return undefined;
  }
  const num = Number(raw);
  return Number.isFinite(num) ? num : undefined;
}

const createCheckoutSession: RequestHandler = catchAsync(async (req, res) => {
  const buyerId = req.user?.id;
  if (!buyerId) {
    throw new AppError(401, 'Authentication required');
  }

  const rawOrderId = (req.body as { orderId?: unknown } | undefined)?.orderId;
  if (typeof rawOrderId !== 'string' || !rawOrderId.trim()) {
    throw new AppError(400, 'orderId is required');
  }

  const result = await paymentService.createCheckoutSession(
    buyerId,
    {
      orderId: rawOrderId.trim(),
    },
    req.user?.email,
  );

  res.status(200).json({
    success: true,
    message: 'Checkout session created',
    data: result,
  });
});

const getCheckoutSessionStatus: RequestHandler = catchAsync(
  async (req, res) => {
    const buyerId = req.user?.id;
    if (!buyerId) {
      throw new AppError(401, 'Authentication required');
    }

    const sessionId =
      typeof req.params.sessionId === 'string'
        ? req.params.sessionId.trim()
        : '';

    const result = await paymentService.getCheckoutSessionStatus(
      buyerId,
      sessionId,
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  },
);

const handleWebhook: RequestHandler = catchAsync(async (req, res) => {
  const signatureHeader = req.headers['stripe-signature'];
  const signature =
    typeof signatureHeader === 'string' ? signatureHeader.trim() : '';

  if (!signature) {
    throw new AppError(400, 'Missing Stripe-Signature header');
  }

  if (!Buffer.isBuffer(req.body)) {
    throw new AppError(400, 'Webhook requires raw request body');
  }

  const result = await paymentService.handleStripeWebhook(req.body, signature);

  res.status(200).json({
    success: true,
    data: result,
  });
});

const refundPayment: RequestHandler = catchAsync(async (req, res) => {
  const paymentId =
    typeof req.params.id === 'string' ? req.params.id.trim() : '';
  await paymentService.refundPayment(paymentId);

  res.status(200).json({
    success: true,
    message: 'Refund processed successfully',
  });
});

const getAllPayments: RequestHandler = catchAsync(async (req, res) => {
  const result = await paymentService.getAllPayments({
    search:
      typeof req.query.search === 'string' ? req.query.search : undefined,
    status:
      typeof req.query.status === 'string'
        ? (req.query.status as PaymentStatus)
        : undefined,
    from: typeof req.query.from === 'string' ? req.query.from : undefined,
    to: typeof req.query.to === 'string' ? req.query.to : undefined,
    page: parseOptionalNumber(req.query.page),
    limit: parseOptionalNumber(req.query.limit),
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

const getMyPayments: RequestHandler = catchAsync(async (req, res) => {
  const buyerId = req.user?.id;
  if (!buyerId) {
    throw new AppError(401, 'Authentication required');
  }

  const payments = await paymentService.getMyPayments(buyerId);
  res.status(200).json({
    success: true,
    data: payments,
  });
});

const getSellerPayments: RequestHandler = catchAsync(async (req, res) => {
  const sellerId = req.user?.id;
  if (!sellerId) {
    throw new AppError(401, 'Authentication required');
  }

  const payments = await paymentService.getSellerPayments(sellerId);
  res.status(200).json({
    success: true,
    data: payments,
  });
});

const getPaymentById: RequestHandler = catchAsync(async (req, res) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required');
  }

  const paymentId =
    typeof req.params.id === 'string' ? req.params.id.trim() : '';
  const payment = await paymentService.getPaymentById(paymentId, req.user);

  res.status(200).json({
    success: true,
    data: payment,
  });
});

export const paymentController = {
  createCheckoutSession,
  getCheckoutSessionStatus,
  handleWebhook,
  refundPayment,
  getAllPayments,
  getMyPayments,
  getSellerPayments,
  getPaymentById,
};
