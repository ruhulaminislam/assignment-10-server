import mongoose, { Schema } from 'mongoose';
import { PAYMENT_METHODS, PAYMENT_STATUSES, } from './payment.interface.js';
const paymentSchema = new Schema({
    orderId: {
        type: Schema.Types.ObjectId,
        ref: 'Order',
        required: true,
        index: true,
    },
    transactionId: {
        type: String,
        required: true,
        unique: true,
        trim: true,
    },
    amount: {
        type: Number,
        required: true,
        min: 0,
    },
    method: {
        type: String,
        enum: PAYMENT_METHODS,
        default: 'stripe',
        required: true,
    },
    status: {
        type: String,
        enum: PAYMENT_STATUSES,
        default: 'pending',
        required: true,
        index: true,
    },
    gatewayResponse: {
        type: Schema.Types.Mixed,
        required: true,
    },
}, {
    timestamps: { createdAt: true, updatedAt: false },
});
const Payment = mongoose.models.Payment ??
    mongoose.model('Payment', paymentSchema);
export { Payment };
