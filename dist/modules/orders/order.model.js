import mongoose, { Schema } from 'mongoose';
import { ORDER_PAYMENT_STATUSES, ORDER_STATUSES, } from './order.interface.js';
const shippingAddressSchema = new Schema({
    line1: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true },
}, { _id: false });
const orderSchema = new Schema({
    buyerId: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },
    sellerId: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },
    listingId: {
        type: Schema.Types.ObjectId,
        ref: 'Listing',
        required: true,
        index: true,
    },
    amount: {
        type: Number,
        required: true,
        min: 0,
    },
    status: {
        type: String,
        enum: ORDER_STATUSES,
        default: 'pending',
        index: true,
    },
    paymentStatus: {
        type: String,
        enum: ORDER_PAYMENT_STATUSES,
        default: 'unpaid',
        index: true,
    },
    shippingAddress: {
        type: shippingAddressSchema,
        required: true,
    },
}, {
    timestamps: true,
});
orderSchema.index({ createdAt: -1 });
const Order = mongoose.models.Order ??
    mongoose.model('Order', orderSchema);
export { Order };
