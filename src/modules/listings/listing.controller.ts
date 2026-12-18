import type { RequestHandler } from 'express';
import catchAsync from '../../utils/catchAsync.js';
import AppError from '../../errors/AppError.js';
import { listingService } from './listing.service.js';
import type {
  ListingBrowseQuery,
  ListingCondition,
  ListingCreatePayload,
  ListingSort,
} from './listing.interface.js';
import { LISTING_CONDITIONS, LISTING_SORTS } from './listing.interface.js';

const parsePositiveInt = (raw: unknown, fallback: number): number => {
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 1
    ? Math.floor(parsed)
    : fallback;
};

const parsePrice = (raw: unknown, label: string): number | undefined => {
  if (raw === undefined || raw === '') {
    return undefined;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new AppError(400, `Invalid ${label} value`);
  }
  return parsed;
};

const parseOptionalString = (raw: unknown): string | undefined =>
  typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : undefined;

export const getPublicListings: RequestHandler = catchAsync(
  async (req, res) => {
    const query = req.query as Record<string, unknown>;

    const conditionRaw = parseOptionalString(query.condition);
    if (
      conditionRaw !== undefined &&
      !LISTING_CONDITIONS.includes(conditionRaw as ListingCondition)
    ) {
      throw new AppError(400, 'Invalid condition value');
    }

    const sortRaw = parseOptionalString(query.sort);
    if (
      sortRaw !== undefined &&
      !LISTING_SORTS.includes(sortRaw as ListingSort)
    ) {
      throw new AppError(400, 'Invalid sort value');
    }

    const browseQuery: ListingBrowseQuery = {
      search: parseOptionalString(query.search),
      category: parseOptionalString(query.category),
      minPrice: parsePrice(query.minPrice, 'minPrice'),
      maxPrice: parsePrice(query.maxPrice, 'maxPrice'),
      condition: conditionRaw as ListingCondition | undefined,
      location: parseOptionalString(query.location),
      sort: sortRaw as ListingSort | undefined,
      page: parsePositiveInt(query.page, 1),
      limit: Math.min(50, parsePositiveInt(query.limit, 10)),
    };

    const result = await listingService.getPublicListings(browseQuery);

    res.status(200).json({
      success: true,
      message: 'Listings retrieved successfully',
      data: result,
    });
  },
);

export const createListing: RequestHandler = catchAsync(async (req, res) => {
  if (!req.user) {
    throw new AppError(401, 'Not authenticated');
  }

  const body = req.body;
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new AppError(400, 'Invalid request body');
  }

  // Only client-writable fields are read from the body. Server-controlled
  // fields (sellerId, status, isFeatured, views) are set by the service.
  const raw = body as Record<string, unknown>;
  const payload: ListingCreatePayload = {
    title: raw.title as string,
    description: raw.description as string,
    images: raw.images as string[],
    price: raw.price as number,
    categoryId: raw.categoryId as string,
    condition: raw.condition as ListingCondition,
    location: raw.location as string,
  };

  const listing = await listingService.createListing(payload, req.user.id);

  res.status(201).json({
    success: true,
    message: 'Listing submitted for approval',
    data: { listing },
  });
});

export const getListingById: RequestHandler = catchAsync(async (req, res) => {
  const { id } = req.params;

  if (!id || typeof id !== 'string') {
    throw new AppError(400, 'Listing ID is required');
  }

  const listing = await listingService.getListingById(id);

  res.status(200).json({
    success: true,
    message: 'Listing retrieved successfully',
    data: { listing },
  });
});
