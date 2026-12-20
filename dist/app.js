import express from 'express';
import cors from 'cors';
import router from './routes/index.js';
import globalErrorHandler from './middlewares/globalErrorHandler.js';
import { paymentController } from './modules/payments/payment.controller.js';
const app = express();
app.use(cors());
// Stripe webhook requires the raw, unparsed request body for signature verification
app.post('/api/v1/payments/webhook', express.raw({ type: 'application/json' }), paymentController.handleWebhook);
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
