import mongoose, { Schema, type Model } from 'mongoose';
import type { IListing } from './listing.interface.js';
import { LISTING_CONDITIONS, LISTING_STATUSES } from './listing.interface.js';

const listingSchema = new Schema<IListing>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    images: {
      type: [String],
      required: true,
      validate: {
        validator: (value: string[]) => value.length > 0,
        message: 'At least one image is required',
      },
    },
    price: {
      type: Number,
      required: true,
      validate: {
        validator: (value: number) => value > 0,
        message: 'Price must be greater than 0',
      },
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true,
    },
    condition: {
      type: String,
      enum: LISTING_CONDITIONS,
      required: true,
    },
    location: { type: String, required: true },
    sellerId: { type: Schema.Types.ObjectId, required: true, index: true },
    status: {
      type: String,
      enum: LISTING_STATUSES,
      default: 'pending',
      index: true,
    },
    isFeatured: { type: Boolean, default: false, index: true },
    views: { type: Number, default: 0, index: true },
  },
  { timestamps: true },
);

listingSchema.index({ title: 'text', description: 'text' });
listingSchema.index({ createdAt: 1 });
listingSchema.index({ status: 1, categoryId: 1 });

const Listing: Model<IListing> =
  (mongoose.models.Listing as Model<IListing> | undefined) ??
  mongoose.model<IListing>('Listing', listingSchema);

export { Listing };
