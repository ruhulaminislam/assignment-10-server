import mongoose, { type PipelineStage } from 'mongoose';
import { Category } from './category.model.js';
import type { ICategory, PublicCategory, PopularCategory } from './category.interface.js';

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

export const categoryService = {
  getActiveCategories,
  getPopularCategories,
};
