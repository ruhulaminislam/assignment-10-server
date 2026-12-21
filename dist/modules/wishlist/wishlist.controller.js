import AppError from '../../errors/AppError.js';
import catchAsync from '../../utils/catchAsync.js';
import { wishlistService } from './wishlist.service.js';
const getWishlist = catchAsync(async (req, res) => {
    const userId = req.user?.id;
    if (!userId) {
        throw new AppError(401, 'Authentication required');
    }
    const result = await wishlistService.getWishlist(userId);
    res.status(200).json({
        success: true,
        data: result,
    });
});
const addToWishlist = catchAsync(async (req, res) => {
    const userId = req.user?.id;
    if (!userId) {
        throw new AppError(401, 'Authentication required');
    }
    const listingId = typeof req.params.listingId === 'string' ? req.params.listingId.trim() : '';
    if (!listingId) {
        throw new AppError(400, 'Listing ID is required');
    }
    await wishlistService.addToWishlist(userId, listingId);
    res.status(200).json({
        success: true,
        message: 'Added to wishlist',
    });
});
const removeFromWishlist = catchAsync(async (req, res) => {
    const userId = req.user?.id;
    if (!userId) {
        throw new AppError(401, 'Authentication required');
    }
    const listingId = typeof req.params.listingId === 'string' ? req.params.listingId.trim() : '';
    if (!listingId) {
        throw new AppError(400, 'Listing ID is required');
    }
    await wishlistService.removeFromWishlist(userId, listingId);
    res.status(200).json({
        success: true,
        message: 'Removed from wishlist',
    });
});
export const wishlistController = {
    getWishlist,
    addToWishlist,
    removeFromWishlist,
};
