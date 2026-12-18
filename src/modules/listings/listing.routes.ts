import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorize } from '../../middlewares/authorize.js';
import {
  createListing,
  getPublicListings,
} from './listing.controller.js';

const router = Router();

// Public route — no authentication or role middleware.
router.get('/', getPublicListings);

// Seller-only route — requires role "seller" with sellerStatus "approved".
router.post('/', authenticate, authorize('role:seller'), createListing);

export const ListingRoutes = router;
