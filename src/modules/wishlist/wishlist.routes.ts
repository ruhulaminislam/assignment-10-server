import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { wishlistController } from './wishlist.controller.js';

const router = Router();

router.get('/', authenticate, wishlistController.getWishlist);
router.post('/:listingId', authenticate, wishlistController.addToWishlist);
router.delete(
  '/:listingId',
  authenticate,
  wishlistController.removeFromWishlist,
);

export const WishlistRoutes = router;
