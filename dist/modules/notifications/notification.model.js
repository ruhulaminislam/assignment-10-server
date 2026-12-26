import mongoose, { Schema } from 'mongoose';
import { NOTIFICATION_TYPES, } from './notification.interface.js';
const notificationSchema = new Schema({
    recipientId: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },
    type: {
        type: String,
        enum: NOTIFICATION_TYPES,
        required: true,
        index: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },
    metadata: { type: Schema.Types.Mixed, default: null },
    dedupeKey: { type: String, unique: true, sparse: true },
}, { timestamps: true });
notificationSchema.index({ recipientId: 1, createdAt: -1 });
notificationSchema.index({ recipientId: 1, isRead: 1 });
const Notification = mongoose.models.Notification ??
    mongoose.model('Notification', notificationSchema);
export { Notification };
