import type { Types } from 'mongoose';

export const NOTIFICATION_TYPES = [
  'listing_approved',
  'listing_rejected',
  'seller_application_approved',
  'seller_application_rejected',
  'order_placed',
  'payment_success',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface INotification {
  _id: Types.ObjectId;
  recipientId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  readAt?: Date | null;
  metadata?: Record<string, unknown> | null;
  dedupeKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicNotification {
  _id: string;
  recipientId: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  readAt: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateNotificationInput {
  recipientId: string;
  type: NotificationType;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
  dedupeKey?: string;
}

export interface NotificationListResult {
  notifications: PublicNotification[];
  unreadCount: number;
}

export interface MarkAllNotificationsReadResult {
  modifiedCount: number;
}
