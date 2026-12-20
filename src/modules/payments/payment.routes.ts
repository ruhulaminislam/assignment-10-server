import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorize } from '../../middlewares/authorize.js';
import { paymentController } from './payment.controller.js';

const router = Router();

router.get('/', authenticate, authorize('admin'), paymentController.getAllPayments);
router.get('/my', authenticate, paymentController.getMyPayments);
router.get(
  '/sales',
  authenticate,
  authorize('seller'),
  paymentController.getSellerPayments,
);
router.post(
  '/create-checkout-session',
  authenticate,
  paymentController.createCheckoutSession,
);
router.get(
  '/checkout-session/:sessionId',
  authenticate,
  paymentController.getCheckoutSessionStatus,
);
router.post(
  '/:id/refund',
  authenticate,
  authorize('admin'),
  paymentController.refundPayment,
);
router.get('/:id', authenticate, paymentController.getPaymentById);

export const PaymentRoutes = router;
