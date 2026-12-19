import type { RequestHandler } from 'express';
import catchAsync from '../../utils/catchAsync.js';
import { categoryService } from './category.service.js';
import AppError from '../../errors/AppError.js';
import type { CreateCategoryPayload, UpdateCategoryPayload } from './category.interface.js';

/**
 * Get categories
 * - Public/non-admin users: only active categories
 * - Authenticated admin users: all categories with listing counts
 */
export const getPublicCategories: RequestHandler = catchAsync(
  async (req, res) => {
    // Check if user is authenticated and is an admin
    const isAdmin = req.user?.role === 'admin';

    // Admin users get all categories with listing counts, others get only active categories
    const categories = isAdmin
      ? await categoryService.getAllCategoriesWithCounts()
      : await categoryService.getActiveCategories();

    res.status(200).json({
      success: true,
      message: 'Categories retrieved successfully',
      data: categories,
    });
  },
);

export const getPopularCategories: RequestHandler = catchAsync(
  async (_req, res) => {
    const categories = await categoryService.getPopularCategories();

    res.status(200).json({
      success: true,
      message: 'Popular categories retrieved successfully',
      data: categories,
    });
  },
);

/**
 * Validate and parse create category request body
 */
const parseCreatePayload = (body: unknown): CreateCategoryPayload => {
  if (!body || typeof body !== 'object') {
    throw new AppError(400, 'Request body is required');
  }

  const data = body as Record<string, unknown>;

  // Validate required fields
  if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
    throw new AppError(400, 'Category name is required');
  }

  if (!data.description || typeof data.description !== 'string' || data.description.trim().length === 0) {
    throw new AppError(400, 'Category description is required');
  }

  if (!data.image || typeof data.image !== 'string' || data.image.trim().length === 0) {
    throw new AppError(400, 'Category image URL is required');
  }

  // Validate optional fields
  let isActive: boolean | undefined = undefined;
  if (data.isActive !== undefined) {
    if (typeof data.isActive !== 'boolean') {
      throw new AppError(400, 'isActive must be a boolean');
    }
    isActive = data.isActive;
  }

  return {
    name: data.name.trim(),
    description: data.description.trim(),
    image: data.image.trim(),
    isActive,
  };
};

/**
 * Validate and parse update category request body
 */
const parseUpdatePayload = (body: unknown): UpdateCategoryPayload => {
  if (!body || typeof body !== 'object') {
    throw new AppError(400, 'Request body is required');
  }

  const data = body as Record<string, unknown>;

  // At least one field must be provided
  if (!data.name && !data.description && !data.image && data.isActive === undefined) {
    throw new AppError(400, 'At least one field (name, description, image, isActive) must be provided');
  }

  const payload: UpdateCategoryPayload = {};

  // Validate optional fields
  if (data.name !== undefined) {
    if (typeof data.name !== 'string' || data.name.trim().length === 0) {
      throw new AppError(400, 'Category name must be a non-empty string');
    }
    payload.name = data.name.trim();
  }

  if (data.description !== undefined) {
    if (typeof data.description !== 'string' || data.description.trim().length === 0) {
      throw new AppError(400, 'Category description must be a non-empty string');
    }
    payload.description = data.description.trim();
  }

  if (data.image !== undefined) {
    if (typeof data.image !== 'string' || data.image.trim().length === 0) {
      throw new AppError(400, 'Category image URL must be a non-empty string');
    }
    payload.image = data.image.trim();
  }

  if (data.isActive !== undefined) {
    if (typeof data.isActive !== 'boolean') {
      throw new AppError(400, 'isActive must be a boolean');
    }
    payload.isActive = data.isActive;
  }

  return payload;
};

/**
 * Create a new category (Admin only)
 */
export const createCategory: RequestHandler = catchAsync(
  async (req, res) => {
    const payload = parseCreatePayload(req.body);

    const category = await categoryService.createCategory(payload);

    res.status(201).json({
      success: true,
      message: 'Category created successfully',
      data: category,
    });
  },
);

/**
 * Update an existing category (Admin only)
 */
export const updateCategory: RequestHandler = catchAsync(
  async (req, res) => {
    const categoryId = req.params.id;
    
    // Validate categoryId type
    if (typeof categoryId !== 'string') {
      throw new AppError(400, 'Invalid category ID');
    }

    const payload = parseUpdatePayload(req.body);

    const category = await categoryService.updateCategory(categoryId, payload);

    res.status(200).json({
      success: true,
      message: 'Category updated successfully',
      data: category,
    });
  },
);

/**
 * Delete a category (Admin only)
 */
export const deleteCategory: RequestHandler = catchAsync(
  async (req, res) => {
    const categoryId = req.params.id;
    
    // Validate categoryId type
    if (typeof categoryId !== 'string') {
      throw new AppError(400, 'Invalid category ID');
    }

    await categoryService.deleteCategory(categoryId);

    res.status(200).json({
      success: true,
      message: 'Category deleted successfully',
      data: null,
    });
  },
);
