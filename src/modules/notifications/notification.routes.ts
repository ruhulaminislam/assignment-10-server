import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { notificationController } from './notification.controller.js';

const router = Router();

// Authenticated users can access only their own notifications.
router.get('/', authenticate, notificationController.getMyNotifications);

// Static route must be registered before dynamic parameter routes.
router.patch(
  '/read-all',
  authenticate,
  notificationController.markAllNotificationsAsRead,
);
router.patch(
  '/:id/read',
  authenticate,
  notificationController.markNotificationAsRead,
);

export const NotificationRoutes = router;
