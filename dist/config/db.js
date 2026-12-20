import mongoose from 'mongoose';
import env from './env.js';
import { Listing } from '../modules/listings/listing.model.js';
import { Order } from '../modules/orders/order.model.js';
import { Payment } from '../modules/payments/payment.model.js';
import { Review } from '../modules/reviews/review.model.js';
const connectDB = async () => {
    try {
        await mongoose.connect(env.DATABASE_URL);
        await Promise.all([
            Listing.init(),
            Order.init(),
            Payment.init(),
            Review.init(),
        ]);
        console.log('MongoDB connected successfully');
    }
    catch (error) {
        console.error('MongoDB connection failed:', error);
        throw error;
    }
};
export default connectDB;
