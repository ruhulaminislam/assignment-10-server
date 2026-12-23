import type {} from './types/express.js';

import express from 'express';
import cors from 'cors';
import router from './routes/index.js';
import globalErrorHandler from './middlewares/globalErrorHandler.js';
import { paymentController } from './modules/payments/payment.controller.js';
import connectDB from './config/db.js';
import type { RequestHandler } from 'express';

const ensureDatabaseConnection: RequestHandler = async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    next(error);
  }
};

const app = express();
app.use(cors());
app.use('/api/v1', ensureDatabaseConnection);
// Stripe webhook requires the raw, unparsed request body for signature verification
app.post(
  '/api/v1/payments/webhook',
  express.raw({ type: 'application/json' }),
  paymentController.handleWebhook,
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Express TypeScript API is running',
  });
});
// Register all application routes
app.use('/api/v1', router);
// Global error handler
app.use(globalErrorHandler);
export default app;
