import catchAsync from '../../utils/catchAsync.js';
import { categoryService } from './category.service.js';
export const getPublicCategories = catchAsync(async (_req, res) => {
    const categories = await categoryService.getActiveCategories();
    res.status(200).json({
        success: true,
        message: 'Categories retrieved successfully',
        data: categories,
    });
});
export const getPopularCategories = catchAsync(async (_req, res) => {
    const categories = await categoryService.getPopularCategories();
    res.status(200).json({
        success: true,
        message: 'Popular categories retrieved successfully',
        data: categories,
    });
});
