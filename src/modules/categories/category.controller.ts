import type { RequestHandler } from 'express';
import catchAsync from '../../utils/catchAsync.js';
import { categoryService } from './category.service.js';

export const getPublicCategories: RequestHandler = catchAsync(
  async (_req, res) => {
    const categories = await categoryService.getActiveCategories();

    res.status(200).json({
      success: true,
      message: 'Categories retrieved successfully',
      data: categories,
    });
  },
);
