import catchAsync from '../../utils/catchAsync.js';
import { categoryService } from './category.service.js';
import AppError from '../../errors/AppError.js';
/**
 * Get categories
 * - Public/non-admin users: only active categories
 * - Authenticated admin users: all categories with listing counts
 */
export const getPublicCategories = catchAsync(async (req, res) => {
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
});
export const getPopularCategories = catchAsync(async (_req, res) => {
    const categories = await categoryService.getPopularCategories();
    res.status(200).json({
        success: true,
        message: 'Popular categories retrieved successfully',
        data: categories,
    });
});
/**
 * Validate and parse create category request body
 */
const parseCreatePayload = (body) => {
    if (!body || typeof body !== 'object') {
        throw new AppError(400, 'Request body is required');
    }
    const data = body;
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
    let isActive = undefined;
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
const parseUpdatePayload = (body) => {
    if (!body || typeof body !== 'object') {
        throw new AppError(400, 'Request body is required');
    }
    const data = body;
    // At least one field must be provided
    if (!data.name && !data.description && !data.image && data.isActive === undefined) {
        throw new AppError(400, 'At least one field (name, description, image, isActive) must be provided');
    }
    const payload = {};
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
export const createCategory = catchAsync(async (req, res) => {
    const payload = parseCreatePayload(req.body);
    const category = await categoryService.createCategory(payload);
    res.status(201).json({
        success: true,
        message: 'Category created successfully',
        data: category,
    });
});
/**
 * Update an existing category (Admin only)
 */
export const updateCategory = catchAsync(async (req, res) => {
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
});
/**
 * Delete a category (Admin only)
 */
export const deleteCategory = catchAsync(async (req, res) => {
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
});
