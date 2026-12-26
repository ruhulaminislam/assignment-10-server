import mongoose from 'mongoose';
import env from './env.js';
import { Listing } from '../modules/listings/listing.model.js';
import { Order } from '../modules/orders/order.model.js';
import { Payment } from '../modules/payments/payment.model.js';
import { Review } from '../modules/reviews/review.model.js';
import { Notification } from '../modules/notifications/notification.model.js';
let connectionPromise = null;
let modelsInitialized = false;
const initializeModels = async () => {
    if (modelsInitialized) {
        return;
    }
    await Promise.all([
        Listing.init(),
        Order.init(),
        Payment.init(),
        Review.init(),
        Notification.init(),
    ]);
    modelsInitialized = true;
};
const connectDB = async () => {
    if (mongoose.connection.readyState === 1) {
        await initializeModels();
        return;
    }
    if (!connectionPromise) {
        connectionPromise = mongoose
            .connect(env.DATABASE_URL)
            .then(async (connection) => {
            await initializeModels();
            console.log('MongoDB connected successfully');
            return connection;
        })
            .catch((error) => {
            connectionPromise = null;
            console.error('MongoDB connection failed:', error);
            throw error;
        });
    }
    await connectionPromise;
};
export default connectDB;
