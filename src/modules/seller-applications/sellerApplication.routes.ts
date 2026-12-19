import { Router } from 'express';
import {
  createApplication,
  getMyApplication,
  getApplicationsList,
  reviewApplication,
} from './sellerApplication.controller.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorize } from '../../middlewares/authorize.js';

const router = Router();

// User routes - authenticated users only
router.post('/', authenticate, createApplication);
router.get('/my', authenticate, getMyApplication);

// Admin routes - admin role required
router.get('/', authenticate, authorize('role:admin'), getApplicationsList);
router.patch(
  '/:id/review',
  authenticate,
  authorize('role:admin'),
  reviewApplication,
);

export const SellerApplicationRoutes = router;
