import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorize } from '../../middlewares/authorize.js';
import { orderController } from './order.controller.js';

const router = Router();

router.post('/', authenticate, orderController.createOrder);
router.get('/', authenticate, authorize('admin'), orderController.getAllOrders);
router.get('/my', authenticate, orderController.getMyOrders);
router.get(
  '/sales',
  authenticate,
  authorize('seller'),
  orderController.getSellerOrders,
);
router.get(
  '/seller/:sellerId',
  authenticate,
  authorize('admin'),
  orderController.getSellerSales,
);
router.get('/:id', authenticate, orderController.getOrderById);
router.patch('/:id/status', authenticate, orderController.updateOrderStatus);

export const OrderRoutes = router;
