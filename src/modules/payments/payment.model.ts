import mongoose, { Schema, type Model } from 'mongoose';
import {
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  type IPayment,
} from './payment.interface.js';

const paymentSchema = new Schema<IPayment>(
  {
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
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

const Payment: Model<IPayment> =
  (mongoose.models.Payment as Model<IPayment> | undefined) ??
  mongoose.model<IPayment>('Payment', paymentSchema);

export { Payment };
