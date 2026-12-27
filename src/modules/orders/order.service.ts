import mongoose from 'mongoose';
import AppError from '../../errors/AppError.js';
import type { AuthenticatedUser } from '../../middlewares/authenticate.js';
import type { IListing } from '../listings/listing.interface.js';
import { Listing } from '../listings/listing.model.js';
import { User } from '../users/user.model.js';
import { notificationService } from '../notifications/notification.service.js';
import {
  ORDER_PAYMENT_STATUSES,
  ORDER_STATUSES,
  type CreateOrderPayload,
  type IOrder,
  type IOrderProductSnapshot,
  type OrderQueryParams,
  type PaginatedOrdersResult,
  type UpdatableOrderStatus,
} from './order.interface.js';
import { Order } from './order.model.js';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
const ORDER_LIVE_LISTING_FIELDS =
  'title price images description categoryId condition location status';

type LiveOrderListing = Pick<
  IListing,
  | '_id'
  | 'title'
  | 'price'
  | 'images'
  | 'description'
  | 'categoryId'
  | 'condition'
  | 'location'
  | 'status'
>;

interface OrderListingReference {
  listingId: mongoose.Types.ObjectId;
  productSnapshot?: IOrderProductSnapshot;
}

type OrderWithListingReference = Record<string, unknown> &
  OrderListingReference;

function toOrderListingResponse(
  listingId: mongoose.Types.ObjectId,
  productSnapshot: IOrderProductSnapshot | undefined,
  liveListing: LiveOrderListing | undefined,
): Record<string, unknown> | null {
  if (!productSnapshot && !liveListing) {
    return null;
  }

  return {
    _id: listingId,
    title: productSnapshot?.title ?? liveListing?.title,
    price: productSnapshot?.price ?? liveListing?.price,
    images: productSnapshot?.images ?? liveListing?.images,
    status: liveListing?.status ?? productSnapshot?.status,
    description: productSnapshot?.description ?? liveListing?.description,
    categoryId: productSnapshot?.categoryId ?? liveListing?.categoryId,
    condition: productSnapshot?.condition ?? liveListing?.condition,
    location: productSnapshot?.location ?? liveListing?.location,
  };
}

async function hydrateOrderListings(
  orders: OrderWithListingReference[],
): Promise<Array<Record<string, unknown>>> {
  if (orders.length === 0) {
    return [];
  }

  const listingIds = orders.map((order) => order.listingId);
  const listings = await Listing.find({ _id: { $in: listingIds } })
    .select(ORDER_LIVE_LISTING_FIELDS)
    .lean<LiveOrderListing[]>();
  const listingsById = new Map(
    listings.map((listing) => [listing._id.toString(), listing]),
  );

  return orders.map((order) => ({
    ...order,
    listingId: toOrderListingResponse(
      order.listingId,
      order.productSnapshot,
      listingsById.get(order.listingId.toString()),
    ),
  }));
}

function parsePagination(query: OrderQueryParams): {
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

/**
 * Creates a new order using the authoritative listing price and seller from MongoDB.
 */
async function createOrder(
  buyerId: string,
  payload: CreateOrderPayload,
): Promise<IOrder> {
  if (!mongoose.Types.ObjectId.isValid(payload.listingId)) {
    throw new AppError(400, 'Invalid listing ID');
  }

  if (!mongoose.Types.ObjectId.isValid(buyerId)) {
    throw new AppError(401, 'Invalid authenticated buyer ID');
  }

  const listing = await Listing.findById(payload.listingId).lean();
  if (!listing) {
    throw new AppError(404, 'Listing not found');
  }

  if (listing.status !== 'approved' && listing.status !== 'active') {
    throw new AppError(400, 'Listing is not available for purchase');
  }

  if (listing.sellerId.toString() === buyerId) {
    throw new AppError(403, 'Sellers cannot purchase their own listings');
  }

  if (!Number.isFinite(listing.price) || listing.price <= 0) {
    throw new AppError(400, 'Listing has an invalid price');
  }

  const order = await Order.create({
    buyerId: new mongoose.Types.ObjectId(buyerId),
    sellerId: listing.sellerId,
    listingId: listing._id,
    amount: listing.price,
    status: 'pending',
    paymentStatus: 'unpaid',
    shippingAddress: {
      line1: payload.shippingAddress.line1.trim(),
      city: payload.shippingAddress.city.trim(),
      country: payload.shippingAddress.country.trim(),
    },
    productSnapshot: {
      title: listing.title,
      images: [...listing.images],
      description: listing.description,
      price: listing.price,
      categoryId: listing.categoryId,
      condition: listing.condition,
      location: listing.location,
      status: listing.status,
    },
  });

  await notificationService.safeCreateNotification({
    recipientId: listing.sellerId.toString(),
    type: 'order_placed',
    title: 'New order placed',
    message: `You have a new order for "${listing.title}".`,
    metadata: {
      orderId: order._id.toString(),
      listingId: listing._id.toString(),
      amount: listing.price,
    },
    dedupeKey: `order-placed:${order._id.toString()}`,
  });

  return order.toObject();
}

async function getAllOrders(
  query: OrderQueryParams,
): Promise<PaginatedOrdersResult> {
  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = {};

  if (query.status) {
    if (!ORDER_STATUSES.includes(query.status)) {
      throw new AppError(400, 'Invalid order status filter');
    }
    filter.status = query.status;
  }

  if (query.paymentStatus) {
    if (!ORDER_PAYMENT_STATUSES.includes(query.paymentStatus)) {
      throw new AppError(400, 'Invalid payment status filter');
    }
    filter.paymentStatus = query.paymentStatus;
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
    if (mongoose.Types.ObjectId.isValid(trimmedSearch)) {
      orConditions.push({ _id: new mongoose.Types.ObjectId(trimmedSearch) });
    }

    const escaped = trimmedSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    const matchingUsers = await User.find({
      $or: [{ name: regex }, { email: regex }],
    })
      .select('_id')
      .lean();

    if (matchingUsers.length > 0) {
      const userIds = matchingUsers.map((u) => u._id);
      orConditions.push(
        { buyerId: { $in: userIds } },
        { sellerId: { $in: userIds } },
      );
    }

    if (orConditions.length === 0) {
      return { orders: [], total: 0, page, totalPages: 0 };
    }

    filter.$or = orConditions;
  }

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('buyerId', 'name email')
      .populate('sellerId', 'name email')
      .lean(),
    Order.countDocuments(filter),
  ]);
  const hydratedOrders = await hydrateOrderListings(
    orders as unknown as OrderWithListingReference[],
  );

  return {
    orders: hydratedOrders,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  };
}

async function getMyOrders(
  buyerId: string,
  query: OrderQueryParams,
): Promise<PaginatedOrdersResult> {
  if (!mongoose.Types.ObjectId.isValid(buyerId)) {
    throw new AppError(401, 'Invalid authenticated user ID');
  }

  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = {
    buyerId: new mongoose.Types.ObjectId(buyerId),
  };

  if (query.status) {
    if (!ORDER_STATUSES.includes(query.status)) {
      throw new AppError(400, 'Invalid order status filter');
    }
    filter.status = query.status;
  }

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('buyerId', 'name email')
      .populate('sellerId', 'name email')
      .lean(),
    Order.countDocuments(filter),
  ]);
  const hydratedOrders = await hydrateOrderListings(
    orders as unknown as OrderWithListingReference[],
  );

  return {
    orders: hydratedOrders,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  };
}

async function querySellerOrders(
  sellerId: string,
  query: OrderQueryParams,
): Promise<PaginatedOrdersResult> {
  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = {
    sellerId: new mongoose.Types.ObjectId(sellerId),
  };

  if (query.status) {
    if (!ORDER_STATUSES.includes(query.status)) {
      throw new AppError(400, 'Invalid order status filter');
    }
    filter.status = query.status;
  }

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('buyerId', 'name email')
      .lean(),
    Order.countDocuments(filter),
  ]);
  const hydratedOrders = await hydrateOrderListings(
    orders as unknown as OrderWithListingReference[],
  );

  return {
    orders: hydratedOrders,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  };
}

async function getSellerOrders(
  sellerId: string,
  query: OrderQueryParams,
): Promise<PaginatedOrdersResult> {
  if (!mongoose.Types.ObjectId.isValid(sellerId)) {
    throw new AppError(401, 'Invalid authenticated seller ID');
  }

  return querySellerOrders(sellerId, query);
}

async function getSellerSales(
  sellerId: string,
  query: OrderQueryParams,
): Promise<PaginatedOrdersResult> {
  if (!mongoose.Types.ObjectId.isValid(sellerId)) {
    throw new AppError(400, 'Invalid seller ID');
  }

  const seller = await User.findById(sellerId)
    .select('role')
    .lean<{ role?: string }>();
  if (!seller || seller.role !== 'seller') {
    throw new AppError(404, 'Seller not found');
  }

  return querySellerOrders(sellerId, query);
}

async function getOrderById(
  orderId: string,
  user: AuthenticatedUser,
): Promise<unknown> {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new AppError(400, 'Invalid order ID');
  }

  const order = await Order.findById(orderId)
    .populate('buyerId', 'name email')
    .populate('sellerId', 'name email')
    .lean();

  if (!order) {
    throw new AppError(404, 'Order not found');
  }

  const buyerObjId =
    order.buyerId && typeof order.buyerId === 'object' && '_id' in order.buyerId
      ? (order.buyerId as { _id: mongoose.Types.ObjectId })._id.toString()
      : String(order.buyerId);
  const sellerObjId =
    order.sellerId &&
    typeof order.sellerId === 'object' &&
    '_id' in order.sellerId
      ? (order.sellerId as { _id: mongoose.Types.ObjectId })._id.toString()
      : String(order.sellerId);

  const isAuthorized =
    user.role === 'admin' || buyerObjId === user.id || sellerObjId === user.id;

  if (!isAuthorized) {
    throw new AppError(403, 'Not authorized to view this order');
  }

  const [hydratedOrder] = await hydrateOrderListings([
    order as unknown as OrderWithListingReference,
  ]);

  return hydratedOrder;
}

async function updateOrderStatus(
  orderId: string,
  user: AuthenticatedUser,
  nextStatus: UpdatableOrderStatus,
): Promise<IOrder> {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new AppError(400, 'Invalid order ID');
  }

  const order = await Order.findById(orderId);
  if (!order) {
    throw new AppError(404, 'Order not found');
  }

  if (nextStatus === 'shipped') {
    if (user.role !== 'seller' || user.sellerStatus !== 'approved') {
      throw new AppError(403, 'Only approved sellers can mark orders as shipped');
    }
    if (order.sellerId.toString() !== user.id) {
      throw new AppError(403, 'Not authorized to ship this order');
    }
    if (order.status !== 'confirmed') {
      throw new AppError(
        400,
        'Order must be confirmed before it can be marked as shipped',
      );
    }
  } else if (nextStatus === 'delivered') {
    if (order.buyerId.toString() !== user.id) {
      throw new AppError(
        403,
        'Only the buyer of this order can mark it as delivered',
      );
    }
    if (order.status !== 'shipped') {
      throw new AppError(
        400,
        'Order must be shipped before it can be marked as delivered',
      );
    }
  } else if (nextStatus === 'cancelled') {
    if (user.role !== 'admin') {
      throw new AppError(403, 'Only admins can cancel orders');
    }
    if (order.status !== 'pending' && order.status !== 'confirmed') {
      throw new AppError(
        400,
        'Only pending or confirmed orders can be cancelled',
      );
    }
  } else {
    throw new AppError(400, 'Invalid order status transition');
  }

  order.status = nextStatus;
  await order.save();
  return order.toObject();
}

export const orderService = {
  createOrder,
  getAllOrders,
  getMyOrders,
  getSellerOrders,
  getSellerSales,
  getOrderById,
  updateOrderStatus,
};
