import mongoose, { type PipelineStage } from 'mongoose';
import { Category } from './category.model.js';
import type { ICategory, PublicCategory, AdminCategory, PopularCategory, CreateCategoryPayload, UpdateCategoryPayload } from './category.interface.js';
import { Listing } from '../listings/listing.model.js';
import AppError from '../../errors/AppError.js';

const toPublicCategory = (doc: ICategory): PublicCategory => ({
  _id: doc._id.toString(),
  name: doc.name,
  description: doc.description,
  image: doc.image,
  isActive: Boolean(doc.isActive),
});

const getActiveCategories = async (): Promise<PublicCategory[]> => {
  const docs = await Category.find({ isActive: true }).lean<ICategory[]>();
  return docs.map(toPublicCategory);
};

/**
 * Get all categories (admin only)
 * Returns both active and inactive categories
 */
const getAllCategories = async (): Promise<PublicCategory[]> => {
  const docs = await Category.find({}).lean<ICategory[]>();
  return docs.map(toPublicCategory);
};

/**
 * Get all categories with listing counts (admin only)
 * Returns both active and inactive categories with the count of associated listings
 */
const getAllCategoriesWithCounts = async (): Promise<AdminCategory[]> => {
  interface AggregatedCategory {
    _id: mongoose.Types.ObjectId;
    name: string;
    description: string;
    image: string;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    listingCount: number;
  }

  const pipeline: PipelineStage[] = [
    // Stage 1: Get all categories (no filter for admin)
    {
      $match: {},
    },
    // Stage 2: Lookup listings for this category
    {
      $lookup: {
        from: 'listings',
        localField: '_id',
        foreignField: 'categoryId',
        as: 'listings',
      },
    },
    // Stage 3: Count all listings (not filtered by status for admin)
    {
      $addFields: {
        listingCount: { $size: '$listings' },
      },
    },
    // Stage 4: Sort by name for consistency
    {
      $sort: {
        name: 1,
      },
    },
    // Stage 5: Project only needed fields
    {
      $project: {
        _id: 1,
        name: 1,
        description: 1,
        image: 1,
        isActive: 1,
        listingCount: 1,
      },
    },
  ];

  const results = await Category.aggregate<AggregatedCategory>(pipeline);

  return results.map((doc) => ({
    _id: doc._id.toString(),
    name: doc.name,
    description: doc.description,
    image: doc.image,
    isActive: doc.isActive,
    listingCount: doc.listingCount,
  }));
};

/**
 * Get popular categories with approved listing count
 * Uses MongoDB aggregation pipeline to:
 * 1. Match only active categories
 * 2. Lookup approved listings for each category
 * 3. Count approved listings per category
 * 4. Sort by listing count descending
 * 5. Project the final structure
 */
const getPopularCategories = async (): Promise<PopularCategory[]> => {
  interface AggregatedCategory {
    _id: mongoose.Types.ObjectId;
    name: string;
    description: string;
    image: string;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    listingCount: number;
  }

  const pipeline: PipelineStage[] = [
    // Stage 1: Match only active categories
    {
      $match: {
        isActive: true,
      },
    },
    // Stage 2: Lookup listings for this category
    {
      $lookup: {
        from: 'listings',
        localField: '_id',
        foreignField: 'categoryId',
        as: 'listings',
      },
    },
    // Stage 3: Add field to count only approved listings
    {
      $addFields: {
        listingCount: {
          $size: {
            $filter: {
              input: '$listings',
              as: 'listing',
              cond: { $eq: ['$$listing.status', 'approved'] },
            },
          },
        },
      },
    },
    // Stage 4: Sort by listing count descending (most popular first)
    {
      $sort: {
        listingCount: -1,
        name: 1, // Secondary sort by name for consistency
      },
    },
    // Stage 5: Project only needed fields
    {
      $project: {
        _id: 1,
        name: 1,
        description: 1,
        image: 1,
        isActive: 1,
        listingCount: 1,
      },
    },
  ];

  const results = await Category.aggregate<AggregatedCategory>(pipeline);

  return results.map((doc) => ({
    _id: doc._id.toString(),
    name: doc.name,
    description: doc.description,
    image: doc.image,
    isActive: doc.isActive,
    listingCount: doc.listingCount,
  }));
};

/**
 * Create a new category
 * Validates unique name constraint
 */
const createCategory = async (payload: CreateCategoryPayload): Promise<PublicCategory> => {
  // Check if category name already exists
  const existing = await Category.findOne({ name: payload.name }).lean();
  if (existing) {
    throw new AppError(409, 'Category name already exists');
  }

  const doc = await Category.create({
    name: payload.name,
    description: payload.description,
    image: payload.image,
    isActive: payload.isActive ?? true,
  });

  return toPublicCategory(doc.toObject());
};

/**
 * Update an existing category
 * Validates unique name constraint if name is being changed
 */
const updateCategory = async (categoryId: string, payload: UpdateCategoryPayload): Promise<PublicCategory> => {
  // Validate categoryId format
  if (!mongoose.Types.ObjectId.isValid(categoryId)) {
    throw new AppError(400, 'Invalid category ID');
  }

  // Check if category exists
  const category = await Category.findById(categoryId);
  if (!category) {
    throw new AppError(404, 'Category not found');
  }

  // If name is being updated, check uniqueness
  if (payload.name && payload.name !== category.name) {
    const existing = await Category.findOne({ name: payload.name }).lean();
    if (existing) {
      throw new AppError(409, 'Category name already exists');
    }
  }

  // Update fields
  if (payload.name !== undefined) category.name = payload.name;
  if (payload.description !== undefined) category.description = payload.description;
  if (payload.image !== undefined) category.image = payload.image;
  if (payload.isActive !== undefined) category.isActive = payload.isActive;

  await category.save();

  return toPublicCategory(category.toObject());
};

/**
 * Delete a category
 * Prevents deletion if any listings are attached to this category
 */
const deleteCategory = async (categoryId: string): Promise<void> => {
  // Validate categoryId format
  if (!mongoose.Types.ObjectId.isValid(categoryId)) {
    throw new AppError(400, 'Invalid category ID');
  }

  // Check if category exists
  const category = await Category.findById(categoryId);
  if (!category) {
    throw new AppError(404, 'Category not found');
  }

  // Check if any listings are attached to this category
  const listingCount = await Listing.countDocuments({ categoryId: new mongoose.Types.ObjectId(categoryId) });
  if (listingCount > 0) {
    throw new AppError(400, `Cannot delete category. ${listingCount} listing(s) are attached to this category`);
  }

  await Category.findByIdAndDelete(categoryId);
};

export const categoryService = {
  getActiveCategories,
  getAllCategories,
  getAllCategoriesWithCounts,
  getPopularCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
