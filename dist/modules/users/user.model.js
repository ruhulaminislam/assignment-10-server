import mongoose, { Schema } from 'mongoose';
import { USER_ROLES, USER_SELLER_STATUSES, } from './user.interface.js';
// BetterAuth owns the existing "user" collection (singular), so this model
// maps onto that collection instead of registering a duplicate one.
const userSchema = new Schema({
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
}, { timestamps: true, collection: 'user' });
const User = mongoose.models.User ??
    mongoose.model('User', userSchema);
export { User };
