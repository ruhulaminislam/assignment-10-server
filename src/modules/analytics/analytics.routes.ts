import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorize } from '../../middlewares/authorize.js';
import { AnalyticsController } from './analytics.controller.js';

const router = Router();

// User (Buyer) dashboard overview - authenticated users only
router.get('/user', authenticate, AnalyticsController.getUserDashboardOverview);

// Seller dashboard overview - approved sellers only (role=seller, sellerStatus=approved)
router.get(
  '/seller',
  authenticate,
  authorize('seller'),
  AnalyticsController.getSellerDashboardOverview,
);

// Admin dashboard overview - admins only (role=admin)
router.get(
  '/admin',
  authenticate,
  authorize('admin'),
  AnalyticsController.getAdminDashboardOverview,
);

export const AnalyticsRoutes = router;
