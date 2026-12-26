import mongoose, { type PipelineStage } from 'mongoose';
import { Listing } from './listing.model.js';
import { Category } from '../categories/category.model.js';
import { User } from '../users/user.model.js';
import { notificationService } from '../notifications/notification.service.js';
import AppError from '../../errors/AppError.js';
import type { UserRole } from '../../middlewares/authenticate.js';
import type {
  IListing,
  ListingAdminQuery,
  ListingBrowseQuery,
  ListingCreatePayload,
  ListingMyQuery,
  ListingSort,
  ListingStatus,
  ListingUpdatePayload,
  PublicListing,
  PublicListingsResult,
} from './listing.interface.js';
import {
  LISTING_CONDITIONS,
  LISTING_SORTS,
  LISTING_STATUSES,
} from './listing.interface.js';

const PUBLIC_STATUSES = ['approved', 'active'];

const ALLOWED_ADMIN_STATUS_TRANSITIONS: Record<
  ListingStatus,
  ListingStatus[]
> = {
  pending: ['approved', 'active', 'rejected'],
  approved: ['rejected'],
  active: ['rejected'],
  rejected: ['approved'],
  sold: [],
};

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

const buildCommonFilter = (query: {
  search?: string;
  category?: string;
}): ListingFilter => {
  const filter: ListingFilter = {};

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

  return filter;
};

const buildFilter = (query: ListingBrowseQuery): ListingFilter => {
  const filter: ListingFilter = {
    ...buildCommonFilter(query),
    status: { $in: PUBLIC_STATUSES },
  };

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

const runPaginatedAggregation = async (
  filter: ListingFilter,
  sort: Record<string, 1 | -1>,
  page: number,
  limit: number,
): Promise<PublicListingsResult> => {
  const skip = (page - 1) * limit;

  const pipeline: PipelineStage[] = [
    { $match: filter },
    ...JOIN_STAGES,
    {
      $facet: {
        listings: [{ $sort: sort }, { $skip: skip }, { $limit: limit }],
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
    page,
    totalPages: Math.ceil(total / limit),
  };
};

const getPublicListings = async (
  query: ListingBrowseQuery,
): Promise<PublicListingsResult> => {
  if (query.sort !== undefined && !LISTING_SORTS.includes(query.sort)) {
    throw new AppError(400, 'Invalid sort value');
  }

  const filter = buildFilter(query);
  const sort = SORT_MAP[query.sort ?? 'newest'];

  return runPaginatedAggregation(filter, sort, query.page, query.limit);
};

const getFeaturedListings = async (): Promise<PublicListing[]> => {
  const pipeline: PipelineStage[] = [
    { $match: { isFeatured: true, status: 'approved' } },
    ...JOIN_STAGES,
    { $sort: { createdAt: -1 } },
  ];

  const listings = await Listing.aggregate<AggregatedListing>(pipeline);

  return listings.map(toPublicListing);
};

const getAdminListings = async (
  query: ListingAdminQuery,
): Promise<PublicListingsResult> => {
  if (query.sort !== undefined && !LISTING_SORTS.includes(query.sort)) {
    throw new AppError(400, 'Invalid sort value');
  }
  if (query.status !== undefined && !LISTING_STATUSES.includes(query.status)) {
    throw new AppError(400, 'Invalid status value');
  }

  const filter = buildCommonFilter(query);
  if (query.status !== undefined) {
    filter.status = query.status;
  }

  const sort = SORT_MAP[query.sort ?? 'newest'];

  return runPaginatedAggregation(filter, sort, query.page, query.limit);
};

const querySellerListings = async (
  sellerId: string,
  query: ListingMyQuery,
): Promise<PublicListingsResult> => {
  const filter: ListingFilter = {
    sellerId: new mongoose.Types.ObjectId(sellerId),
  };
  if (query.status !== undefined) {
    filter.status = query.status;
  }

  const skip = (query.page - 1) * query.limit;

  const pipeline: PipelineStage[] = [
    { $match: filter },
    ...JOIN_STAGES,
    {
      $facet: {
        listings: [
          { $sort: { createdAt: -1 } },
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

const getMyListings = async (
  sellerId: string,
  query: ListingMyQuery,
): Promise<PublicListingsResult> => {
  if (!mongoose.Types.ObjectId.isValid(sellerId)) {
    throw new AppError(401, 'Invalid authenticated seller id');
  }

  return querySellerListings(sellerId, query);
};

const getSellerListings = async (
  sellerId: string,
  query: ListingMyQuery,
): Promise<PublicListingsResult> => {
  if (!mongoose.Types.ObjectId.isValid(sellerId)) {
    throw new AppError(400, 'Invalid seller ID');
  }

  const seller = await User.findById(sellerId)
    .select('role')
    .lean<{ role?: string }>();
  if (!seller || seller.role !== 'seller') {
    throw new AppError(404, 'Seller not found');
  }

  return querySellerListings(sellerId, query);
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

const validateUpdatePayload = async (
  payload: ListingUpdatePayload,
): Promise<void> => {
  if (payload.title !== undefined) {
    if (typeof payload.title !== 'string' || payload.title.trim() === '') {
      throw new AppError(400, 'Invalid title value');
    }
  }
  if (payload.description !== undefined) {
    if (
      typeof payload.description !== 'string' ||
      payload.description.trim() === ''
    ) {
      throw new AppError(400, 'Invalid description value');
    }
  }
  if (payload.location !== undefined) {
    if (
      typeof payload.location !== 'string' ||
      payload.location.trim() === ''
    ) {
      throw new AppError(400, 'Invalid location value');
    }
  }
  if (payload.images !== undefined) {
    if (
      !Array.isArray(payload.images) ||
      payload.images.length === 0 ||
      payload.images.some(
        (image) => typeof image !== 'string' || image.trim() === '',
      )
    ) {
      throw new AppError(400, 'Invalid images value');
    }
  }
  if (payload.price !== undefined) {
    if (
      typeof payload.price !== 'number' ||
      !Number.isFinite(payload.price) ||
      payload.price <= 0
    ) {
      throw new AppError(400, 'Invalid price value');
    }
  }
  if (payload.condition !== undefined) {
    if (!LISTING_CONDITIONS.includes(payload.condition)) {
      throw new AppError(400, 'Invalid condition value');
    }
  }
  if (payload.categoryId !== undefined) {
    if (
      typeof payload.categoryId !== 'string' ||
      !mongoose.Types.ObjectId.isValid(payload.categoryId)
    ) {
      throw new AppError(400, 'Invalid categoryId');
    }
    const category = await Category.findById(payload.categoryId);
    if (!category || !category.isActive) {
      throw new AppError(400, 'Category not found or inactive');
    }
  }
};

const updateListing = async (
  listingId: string,
  sellerId: string,
  payload: ListingUpdatePayload,
): Promise<PublicListing> => {
  if (!mongoose.Types.ObjectId.isValid(listingId)) {
    throw new AppError(400, 'Invalid listing ID');
  }
  if (!mongoose.Types.ObjectId.isValid(sellerId)) {
    throw new AppError(401, 'Invalid authenticated seller id');
  }

  const hasWritableField = Object.values(payload).some(
    (value) => value !== undefined,
  );
  if (!hasWritableField) {
    throw new AppError(400, 'No valid fields provided for update');
  }

  await validateUpdatePayload(payload);

  try {
    const listing = await Listing.findById(listingId);
    if (!listing) {
      throw new AppError(404, 'Listing not found');
    }
    if (listing.sellerId.toString() !== sellerId) {
      throw new AppError(403, 'Not authorized to update this listing');
    }

    if (payload.title !== undefined) listing.title = payload.title;
    if (payload.description !== undefined) {
      listing.description = payload.description;
    }
    if (payload.images !== undefined) listing.images = payload.images;
    if (payload.price !== undefined) listing.price = payload.price;
    if (payload.categoryId !== undefined) {
      listing.categoryId = new mongoose.Types.ObjectId(payload.categoryId);
    }
    if (payload.condition !== undefined) {
      listing.condition = payload.condition;
    }
    if (payload.location !== undefined) listing.location = payload.location;

    await listing.save();

    const [joined] = await Listing.aggregate<AggregatedListing>([
      { $match: { _id: listing._id } },
      ...JOIN_STAGES,
    ]);

    if (!joined) {
      throw new AppError(404, 'Listing not found');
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

const deleteListing = async (
  listingId: string,
  userId: string,
  userRole: UserRole,
): Promise<void> => {
  if (!mongoose.Types.ObjectId.isValid(listingId)) {
    throw new AppError(400, 'Invalid listing ID');
  }
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError(401, 'Invalid authenticated user id');
  }

  const listing = await Listing.findById(listingId);
  if (!listing) {
    throw new AppError(404, 'Listing not found');
  }

  if (userRole !== 'admin') {
    if (listing.sellerId.toString() !== userId) {
      throw new AppError(403, 'Not authorized to delete this listing');
    }
    if (listing.status === 'sold') {
      throw new AppError(400, 'Sold listings cannot be deleted by seller');
    }
  }

  // Delete only the listing document; any historical orders referencing this
  // listingId remain untouched.
  await Listing.findByIdAndDelete(listingId);
};

const updateListingStatus = async (
  listingId: string,
  status: ListingStatus,
): Promise<PublicListing> => {
  if (!mongoose.Types.ObjectId.isValid(listingId)) {
    throw new AppError(400, 'Invalid listing ID');
  }
  if (!LISTING_STATUSES.includes(status)) {
    throw new AppError(400, 'Invalid status value');
  }

  const listing = await Listing.findById(listingId);
  if (!listing) {
    throw new AppError(404, 'Listing not found');
  }

  const allowedTargets = ALLOWED_ADMIN_STATUS_TRANSITIONS[listing.status];
  if (!allowedTargets.includes(status)) {
    throw new AppError(
      400,
      `Cannot transition listing status from '${listing.status}' to '${status}'`,
    );
  }

  listing.status = status;
  await listing.save();

  const [joined] = await Listing.aggregate<AggregatedListing>([
    { $match: { _id: listing._id } },
    ...JOIN_STAGES,
  ]);

  if (!joined) {
    throw new AppError(404, 'Listing not found');
  }

  const isApproved = status === 'approved' || status === 'active';
  await notificationService.safeCreateNotification({
    recipientId: listing.sellerId.toString(),
    type: isApproved ? 'listing_approved' : 'listing_rejected',
    title: isApproved ? 'Listing approved' : 'Listing rejected',
    message: isApproved
      ? `Your listing "${listing.title}" has been approved.`
      : `Your listing "${listing.title}" has been rejected.`,
    metadata: {
      listingId: listing._id.toString(),
      status,
    },
  });

  return toPublicListing(joined);
};

const toggleListingFeature = async (
  listingId: string,
  isFeatured: boolean,
): Promise<PublicListing> => {
  if (!mongoose.Types.ObjectId.isValid(listingId)) {
    throw new AppError(400, 'Invalid listing ID');
  }
  if (typeof isFeatured !== 'boolean') {
    throw new AppError(400, 'isFeatured must be a boolean');
  }

  const listing = await Listing.findById(listingId);
  if (!listing) {
    throw new AppError(404, 'Listing not found');
  }

  listing.isFeatured = isFeatured;
  await listing.save();

  const [joined] = await Listing.aggregate<AggregatedListing>([
    { $match: { _id: listing._id } },
    ...JOIN_STAGES,
  ]);

  if (!joined) {
    throw new AppError(404, 'Listing not found');
  }

  return toPublicListing(joined);
};

export const listingService = {
  getPublicListings,
  getFeaturedListings,
  getAdminListings,
  getMyListings,
  getSellerListings,
  createListing,
  updateListing,
  updateListingStatus,
  toggleListingFeature,
  deleteListing,
  getListingById,
};
