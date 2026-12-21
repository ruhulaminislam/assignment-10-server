import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorize } from '../../middlewares/authorize.js';
import { reviewController } from './review.controller.js';

const router = Router();

// Public endpoint - no authentication required
router.get('/testimonials', reviewController.getPublicTestimonials);

router.post('/', authenticate, reviewController.submitReview);
router.get('/my', authenticate, reviewController.getMyReviews);
router.get('/seller/:sellerId', reviewController.getSellerReviews);
router.get('/', authenticate, authorize('admin'), reviewController.getAllReviews);
router.delete(
  '/:id',
  authenticate,
  authorize('admin'),
  reviewController.deleteReview,
);
//
export const ReviewRoutes = router;
