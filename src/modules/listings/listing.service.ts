import mongoose, { type PipelineStage } from 'mongoose';
import { Listing } from './listing.model.js';
import AppError from '../../errors/AppError.js';
import type {
  IListing,
  ListingBrowseQuery,
  ListingCreatePayload,
  ListingSort,
  PublicListing,
  PublicListingsResult,
} from './listing.interface.js';
import { LISTING_SORTS } from './listing.interface.js';

const PUBLIC_STATUSES = ['approved', 'active'];

type ListingFilter = PipelineStage.Match['$match'];

const SORT_MAP: Record<ListingSort, Record<string, 1 | -1>> = {
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  newest: { createdAt: -1 },
  popular: { views: -1 },
};

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const JOIN_STAGES: PipelineStage[] = [
  {
    $lookup: {
      from: 'user',
      localField: 'sellerId',
      foreignField: '_id',
      as: 'sellerDocs',
    },
  },
  {
    $lookup: {
      from: 'categories',
      localField: 'categoryId',
      foreignField: '_id',
      as: 'categoryDocs',
    },
  },
  {
    $addFields: {
      seller: { $arrayElemAt: ['$sellerDocs', 0] },
      category: { $arrayElemAt: ['$categoryDocs', 0] },
    },
  },
  {
    $project: {
      title: 1,
      description: 1,
      images: 1,
      price: 1,
      condition: 1,
      location: 1,
      status: 1,
      isFeatured: 1,
      views: 1,
      createdAt: 1,
      category: 1,
      seller: 1,
    },
  },
];

interface JoinedRef {
  _id: mongoose.Types.ObjectId;
  name: string;
  profileImage?: string | null;
}

interface AggregatedListing {
  _id: mongoose.Types.ObjectId;
  title: string;
  description: string;
  images: string[];
  price: number;
  condition: IListing['condition'];
  location: string;
  status: IListing['status'];
  isFeatured: boolean;
  views: number;
  createdAt: Date;
  category: JoinedRef | null;
  seller: JoinedRef | null;
}

interface AggregatedFacetResult {
  listings: AggregatedListing[];
  totalCount: { count: number }[];
}

const toPublicListing = (doc: AggregatedListing): PublicListing => ({
  _id: doc._id.toString(),
  title: doc.title,
  description: doc.description,
  images: doc.images,
  price: doc.price,
  category: doc.category
    ? {
        _id: doc.category._id.toString(),
        name: doc.category.name,
        description: (doc.category as any).description || undefined,
        image: (doc.category as any).image || undefined,
      }
    : null,
  condition: doc.condition,
  location: doc.location,
  seller: doc.seller
    ? {
        _id: doc.seller._id.toString(),
        name: doc.seller.name,
        profileImage: doc.seller.profileImage ?? null,
        businessName: (doc.seller as any).businessName || null,
        businessDescription: (doc.seller as any).businessDescription || null,
      }
    : null,
  status: doc.status,
  isFeatured: doc.isFeatured,
  views: doc.views,
  createdAt: doc.createdAt.toISOString(),
});

const buildFilter = (query: ListingBrowseQuery): ListingFilter => {
  const filter: ListingFilter = {
    status: { $in: PUBLIC_STATUSES },
  };

  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ title: pattern }, { description: pattern }];
  }

  if (query.category) {
    if (!mongoose.Types.ObjectId.isValid(query.category)) {
      throw new AppError(400, 'Invalid category id');
    }
    filter.categoryId = new mongoose.Types.ObjectId(query.category);
  }

  if (query.condition) {
    filter.condition = query.condition;
  }

  if (query.location) {
    filter.location = query.location;
  }

  const priceFilter: Record<string, number> = {};
  if (query.minPrice !== undefined) {
    priceFilter.$gte = query.minPrice;
  }
  if (query.maxPrice !== undefined) {
    priceFilter.$lte = query.maxPrice;
  }
  if (Object.keys(priceFilter).length > 0) {
    filter.price = priceFilter;
  }

  return filter;
};

const getPublicListings = async (
  query: ListingBrowseQuery,
): Promise<PublicListingsResult> => {
  if (query.sort !== undefined && !LISTING_SORTS.includes(query.sort)) {
    throw new AppError(400, 'Invalid sort value');
  }

  const filter = buildFilter(query);
  const sort = SORT_MAP[query.sort ?? 'newest'];
  const skip = (query.page - 1) * query.limit;

  const pipeline: PipelineStage[] = [
    { $match: filter },
    ...JOIN_STAGES,
    {
      $facet: {
        listings: [
          { $sort: sort },
          { $skip: skip },
          { $limit: query.limit },
        ],
        totalCount: [{ $count: 'count' }],
      },
    },
  ];

  const [result] = await Listing.aggregate<AggregatedFacetResult>(pipeline);

  const listings = result?.listings ?? [];
  const total = result?.totalCount?.[0]?.count ?? 0;

  return {
    listings: listings.map(toPublicListing),
    total,
    page: query.page,
    totalPages: Math.ceil(total / query.limit),
  };
};

const createListing = async (
  payload: ListingCreatePayload,
  sellerId: string,
): Promise<PublicListing> => {
  if (!mongoose.Types.ObjectId.isValid(payload.categoryId)) {
    throw new AppError(400, 'Invalid categoryId');
  }
  if (!mongoose.Types.ObjectId.isValid(sellerId)) {
    throw new AppError(401, 'Invalid authenticated seller id');
  }

  try {
    const created = await Listing.create({
      title: payload.title,
      description: payload.description,
      images: payload.images,
      price: payload.price,
      categoryId: new mongoose.Types.ObjectId(payload.categoryId),
      condition: payload.condition,
      location: payload.location,
      sellerId: new mongoose.Types.ObjectId(sellerId),
      status: 'pending',
      isFeatured: false,
      views: 0,
    });

    const [joined] = await Listing.aggregate<AggregatedListing>([
      { $match: { _id: created._id } },
      ...JOIN_STAGES,
    ]);

    if (!joined) {
      throw new AppError(500, 'Created listing could not be read back');
    }

    return toPublicListing(joined);
  } catch (error) {
    if (
      error instanceof mongoose.Error.ValidationError ||
      error instanceof mongoose.Error.CastError
    ) {
      throw new AppError(400, error.message);
    }
    throw error;
  }
};

const getListingById = async (listingId: string): Promise<PublicListing> => {
  if (!mongoose.Types.ObjectId.isValid(listingId)) {
    throw new AppError(400, 'Invalid listing ID');
  }

  const objectId = new mongoose.Types.ObjectId(listingId);

  // Increment views counter
  await Listing.updateOne({ _id: objectId }, { $inc: { views: 1 } });

  // Fetch listing with joined category and seller data
  const [listing] = await Listing.aggregate<AggregatedListing>([
    { $match: { _id: objectId } },
    ...JOIN_STAGES,
  ]);

  if (!listing) {
    throw new AppError(404, 'Listing not found');
  }

  // Check if listing is publicly visible (approved or active status)
  if (!PUBLIC_STATUSES.includes(listing.status)) {
    throw new AppError(404, 'Listing not found');
  }

  return toPublicListing(listing);
};

export const listingService = {
  getPublicListings,
  createListing,
  getListingById,
};
