import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorize } from '../../middlewares/authorize.js';
import {
  createListing,
  getFeaturedListings,
  getMyListings,
  getPublicListings,
  getAdminListings,
  getSellerListings,
  getListingById,
  updateListing,
  updateListingStatus,
  toggleListingFeature,
  deleteListing,
} from './listing.controller.js';

const router = Router();

// Public routes — no authentication or role middleware.
router.get('/', getPublicListings);
router.get('/featured', getFeaturedListings);

// Seller-only route — requires role "seller" with sellerStatus "approved".
// Static route must be registered before the dynamic "/:id" route.
router.get('/my', authenticate, authorize('role:seller'), getMyListings);

// Admin-only route — returns all listings regardless of status.
// Static route must be registered before the dynamic "/:id" route.
router.get('/admin', authenticate, authorize('role:admin'), getAdminListings);

// Admin-only seller listings route — returns all listings for a specific seller.
// Static route must be registered before the dynamic "/:id" route.
router.get(
  '/seller/:sellerId',
  authenticate,
  authorize('role:admin'),
  getSellerListings,
);

// Dynamic route must be registered AFTER static routes to prevent path capture
router.get('/:id', getListingById);

// Seller-only route — requires role "seller" with sellerStatus "approved".
router.post('/', authenticate, authorize('role:seller'), createListing);

// Admin-only moderation routes
router.patch(
  '/:id/status',
  authenticate,
  authorize('role:admin'),
  updateListingStatus,
);
router.patch(
  '/:id/feature',
  authenticate,
  authorize('role:admin'),
  toggleListingFeature,
);

// Seller-only route — ownership is verified in the service against the database.
router.patch('/:id', authenticate, authorize('role:seller'), updateListing);

// Seller (owner, non-sold) or admin — ownership and sold-status checks are
// enforced in the service against the database.
router.delete(
  '/:id',
  authenticate,
  authorize('role:seller', 'role:admin'),
  deleteListing,
);

export const ListingRoutes = router;
