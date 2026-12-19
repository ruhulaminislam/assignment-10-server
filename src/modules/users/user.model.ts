import mongoose, { Schema, type Model } from 'mongoose';
import type { IUser } from './user.interface.js';
import {
  USER_ROLES,
  USER_SELLER_STATUSES,
} from './user.interface.js';

// BetterAuth owns the existing "user" collection (singular), so this model
// maps onto that collection instead of registering a duplicate one.
const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, trim: true },
    profileImage: { type: String, default: null },
    phone: { type: String, default: null },
    address: { type: String, default: null },
    role: {
      type: String,
      enum: USER_ROLES,
      default: 'user',
      index: true,
    },
    sellerStatus: {
      type: String,
      enum: USER_SELLER_STATUSES,
      default: null,
      index: true,
    },
    businessName: { type: String, default: null },
    businessDescription: { type: String, default: null },
    isBanned: { type: Boolean, default: false },
    isSuspended: { type: Boolean, default: false },
    wishlist: [{ type: Schema.Types.ObjectId, ref: 'Listing' }],
  },
  { timestamps: true, collection: 'user' },
);

const User: Model<IUser> =
  (mongoose.models.User as Model<IUser> | undefined) ??
  mongoose.model<IUser>('User', userSchema);

export { User };
