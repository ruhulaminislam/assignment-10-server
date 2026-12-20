import type { Types } from 'mongoose';

export const PAYMENT_METHODS = ['stripe'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = [
  'pending',
  'paid',
  'failed',
  'refunded',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface IPayment {
  _id: Types.ObjectId;
  orderId: Types.ObjectId;
  transactionId: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  gatewayResponse: Record<string, unknown>;
  createdAt: Date;
}

export interface StripeWebhookResult {
  received: true;
  eventType: string;
  processed: boolean;
  transactionId?: string;
  orderId?: string;
}

export interface CreateCheckoutSessionPayload {
  orderId: string;
}

export interface PaymentQueryParams {
  search?: string;
  status?: PaymentStatus;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedPaymentsResult {
  payments: unknown[];
  total: number;
  page: number;
  totalPages: number;
}

export interface CreateCheckoutSessionResult {
  checkoutUrl: string;
  sessionId: string;
}

export interface CheckoutSessionStatusResult {
  sessionId: string;
  status: string | null;
  paymentStatus: string;
  customerEmail: string | null;
  amountTotal: number | null;
  currency: string | null;
  listingId: string | null;
  listingTitle: string | null;
}
