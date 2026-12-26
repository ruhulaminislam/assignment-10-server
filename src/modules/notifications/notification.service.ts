import mongoose from 'mongoose';
import AppError from '../../errors/AppError.js';
import { Notification } from './notification.model.js';
import {
  NOTIFICATION_TYPES,
  type CreateNotificationInput,
  type INotification,
  type MarkAllNotificationsReadResult,
  type NotificationListResult,
  type NotificationType,
  type PublicNotification,
} from './notification.interface.js';

const toPublicNotification = (doc: INotification): PublicNotification => ({
  _id: doc._id.toString(),
  recipientId: doc.recipientId.toString(),
  type: doc.type,
  title: doc.title,
  message: doc.message,
  isRead: Boolean(doc.isRead),
  readAt: doc.readAt ? doc.readAt.toISOString() : null,
  metadata: doc.metadata ?? null,
  createdAt: doc.createdAt.toISOString(),
  updatedAt: doc.updatedAt.toISOString(),
});

const isMongoDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  (error as { code?: unknown }).code === 11000;

const createNotification = async (
  input: CreateNotificationInput,
): Promise<PublicNotification> => {
  if (!mongoose.Types.ObjectId.isValid(input.recipientId)) {
    throw new AppError(400, 'Invalid notification recipient ID');
  }
  if (!NOTIFICATION_TYPES.includes(input.type as NotificationType)) {
    throw new AppError(400, 'Invalid notification type');
  }
  if (typeof input.title !== 'string' || input.title.trim() === '') {
    throw new AppError(400, 'Notification title is required');
  }
  if (typeof input.message !== 'string' || input.message.trim() === '') {
    throw new AppError(400, 'Notification message is required');
  }

  const doc: Partial<INotification> = {
    recipientId: new mongoose.Types.ObjectId(input.recipientId),
    type: input.type,
    title: input.title.trim(),
    message: input.message.trim(),
    isRead: false,
    readAt: null,
    metadata: input.metadata ?? null,
  };

  if (input.dedupeKey) {
    doc.dedupeKey = input.dedupeKey;
  }

  try {
    const created = await Notification.create(doc);
    return toPublicNotification(created.toObject());
  } catch (error) {
    if (input.dedupeKey && isMongoDuplicateKeyError(error)) {
      const existing = await Notification.findOne({
        dedupeKey: input.dedupeKey,
      }).lean<INotification>();
      if (existing) {
        return toPublicNotification(existing);
      }
    }
    throw error;
  }
};

/**
 * Failure-safe notification creation for use inside existing business flows.
 * Notification errors are logged and swallowed so the triggering operation
 * is never rolled back or failed because of a notification problem.
 */
const safeCreateNotification = async (
  input: CreateNotificationInput,
): Promise<PublicNotification | null> => {
  try {
    return await createNotification(input);
  } catch (error) {
    console.error('Failed to create notification:', error);
    return null;
  }
};

const getMyNotifications = async (
  userId: string,
): Promise<NotificationListResult> => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError(401, 'Invalid authenticated user ID');
  }

  const recipientId = new mongoose.Types.ObjectId(userId);

  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ recipientId })
      .sort({ createdAt: -1, _id: -1 })
      .lean<INotification[]>(),
    Notification.countDocuments({ recipientId, isRead: false }),
  ]);

  return {
    notifications: notifications.map(toPublicNotification),
    unreadCount,
  };
};

const markNotificationAsRead = async (
  userId: string,
  notificationId: string,
): Promise<PublicNotification> => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError(401, 'Invalid authenticated user ID');
  }
  if (!mongoose.Types.ObjectId.isValid(notificationId)) {
    throw new AppError(400, 'Invalid notification ID');
  }

  const notification = await Notification.findById(notificationId);
  if (!notification) {
    throw new AppError(404, 'Notification not found');
  }

  if (notification.recipientId.toString() !== userId) {
    throw new AppError(403, 'Not authorized to update this notification');
  }

  if (!notification.isRead) {
    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();
  }

  return toPublicNotification(notification.toObject());
};

const markAllNotificationsAsRead = async (
  userId: string,
): Promise<MarkAllNotificationsReadResult> => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError(401, 'Invalid authenticated user ID');
  }

  const result = await Notification.updateMany(
    {
      recipientId: new mongoose.Types.ObjectId(userId),
      isRead: false,
    },
    {
      $set: { isRead: true, readAt: new Date() },
    },
  );

  return { modifiedCount: result.modifiedCount };
};

export const notificationService = {
  createNotification,
  safeCreateNotification,
  getMyNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
};
