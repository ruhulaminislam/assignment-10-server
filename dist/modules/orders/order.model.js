import mongoose, { Schema } from 'mongoose';
import { LISTING_CONDITIONS, LISTING_STATUSES, } from '../listings/listing.interface.js';
import { ORDER_PAYMENT_STATUSES, ORDER_STATUSES, } from './order.interface.js';
const shippingAddressSchema = new Schema({
    line1: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true },
}, { _id: false });
const productSnapshotSchema = new Schema({
    title: { type: String, required: true, trim: true },
    images: { type: [String], required: true },
    description: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    categoryId: {
        type: Schema.Types.ObjectId,
        ref: 'Category',
        required: true,
    },
    condition: {
        type: String,
        enum: LISTING_CONDITIONS,
        required: true,
    },
    location: { type: String, required: true },
    status: {
        type: String,
        enum: LISTING_STATUSES,
        required: false,
    },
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
    productSnapshot: {
        type: productSnapshotSchema,
        required: false,
    },
}, {
    timestamps: true,
});
orderSchema.index({ createdAt: -1 });
const Order = mongoose.models.Order ??
    mongoose.model('Order', orderSchema);
export { Order };
