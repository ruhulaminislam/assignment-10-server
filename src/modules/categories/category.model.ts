import mongoose, { Schema, type Model } from 'mongoose';
import type { ICategory } from './category.interface.js';

const categorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, required: true },
    image: { type: String, required: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

const Category: Model<ICategory> =
  (mongoose.models.Category as Model<ICategory> | undefined) ??
  mongoose.model<ICategory>('Category', categorySchema);

export { Category };
