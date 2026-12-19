import mongoose, { Schema, type Model } from 'mongoose';
import type { ISellerApplication } from './sellerApplication.interface.js';
import { SELLER_APPLICATION_STATUSES } from './sellerApplication.interface.js';

const sellerApplicationSchema = new Schema<ISellerApplication>(
  {
    userId: { type: Schema.Types.ObjectId, required: true, index: true, unique: true },
    businessName: { type: String, required: true, trim: true },
    businessDescription: { type: String, required: true },
    nidOrDocument: { type: String, required: true },
    status: {
      type: String,
      enum: SELLER_APPLICATION_STATUSES,
      default: 'pending',
      index: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Index for admin queries
sellerApplicationSchema.index({ status: 1, createdAt: -1 });

const SellerApplication: Model<ISellerApplication> =
  (mongoose.models.SellerApplication as Model<ISellerApplication> | undefined) ??
  mongoose.model<ISellerApplication>('SellerApplication', sellerApplicationSchema);

export { SellerApplication };
