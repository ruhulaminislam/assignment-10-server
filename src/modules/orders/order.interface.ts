import type { Types } from 'mongoose';

export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_PAYMENT_STATUSES = [
  'unpaid',
  'paid',
  'failed',
  'refunded',
] as const;

export type OrderPaymentStatus = (typeof ORDER_PAYMENT_STATUSES)[number];

export interface IOrderShippingAddress {
  line1: string;
  city: string;
  country: string;
}

export interface IOrder {
  _id: Types.ObjectId;
  buyerId: Types.ObjectId;
  sellerId: Types.ObjectId;
  listingId: Types.ObjectId;
  amount: number;
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  shippingAddress: IOrderShippingAddress;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateOrderPayload {
  listingId: string;
  shippingAddress: IOrderShippingAddress;
}

export interface OrderQueryParams {
  search?: string;
  status?: OrderStatus;
  paymentStatus?: OrderPaymentStatus;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export type UpdatableOrderStatus = 'shipped' | 'delivered' | 'cancelled';

export interface PaginatedOrdersResult {
  orders: unknown[];
  total: number;
  page: number;
  totalPages: number;
}
