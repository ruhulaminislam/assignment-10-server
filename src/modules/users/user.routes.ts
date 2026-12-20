import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorize } from '../../middlewares/authorize.js';
import {
  updateMyProfile,
  updateSellerProfile,
  updateSellerStatus,
  getUserById,
  updateBanStatus,
  promoteUser,
  getUsersList,
  getSellersList,
} from './user.controller.js';

const router = Router();

// Static /me routes must remain registered before any dynamic /:id routes.
// Route ordering per API specification: /me, /me/seller-profile, /sellers, then dynamic routes
router.patch('/me', authenticate, updateMyProfile);
router.patch(
  '/me/seller-profile',
  authenticate,
  authorize('role:seller'),
  updateSellerProfile,
);

// Admin-only users list
router.get('/', authenticate, authorize('role:admin'), getUsersList);

// Admin-only sellers list
router.get('/sellers', authenticate, authorize('role:admin'), getSellersList);

// Admin-only single user detail with order summary.
// Must stay after the static /sellers route so "/sellers" is not captured as an :id.
router.get('/:id', authenticate, authorize('role:admin'), getUserById);

// Admin-only user ban/unban
router.patch(
  '/:id/ban',
  authenticate,
  authorize('role:admin'),
  updateBanStatus,
);

// Admin-only promote user to seller
router.patch(
  '/:id/promote',
  authenticate,
  authorize('role:admin'),
  promoteUser,
);

// Admin-only seller registration status update
router.patch(
  '/:id/seller-status',
  authenticate,
  authorize('role:admin'),
  updateSellerStatus,
);

export const UserRoutes = router;
