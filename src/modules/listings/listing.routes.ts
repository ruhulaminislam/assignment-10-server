import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorize } from '../../middlewares/authorize.js';
import {
  createListing,
  getPublicListings,
  getListingById,
} from './listing.controller.js';

const router = Router();

// Public routes — no authentication or role middleware.
router.get('/', getPublicListings);

// Dynamic route must be registered AFTER static routes to prevent path capture
router.get('/:id', getListingById);

// Seller-only route — requires role "seller" with sellerStatus "approved".
router.post('/', authenticate, authorize('role:seller'), createListing);

export const ListingRoutes = router;
