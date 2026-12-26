import catchAsync from '../../utils/catchAsync.js';
import AppError from '../../errors/AppError.js';
import { listingService } from './listing.service.js';
import { LISTING_CONDITIONS, LISTING_SORTS, LISTING_STATUSES, } from './listing.interface.js';
const parsePositiveInt = (raw, fallback) => {
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 1
        ? Math.floor(parsed)
        : fallback;
};
const parsePrice = (raw, label) => {
    if (raw === undefined || raw === '') {
        return undefined;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
        throw new AppError(400, `Invalid ${label} value`);
    }
    return parsed;
};
const parseOptionalString = (raw) => typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : undefined;
const parseUpdateString = (raw, label) => {
    if (typeof raw !== 'string' || raw.trim() === '') {
        throw new AppError(400, `Invalid ${label} value`);
    }
    return raw;
};
const parseUpdateImages = (raw) => {
    if (!Array.isArray(raw) ||
        raw.length === 0 ||
        raw.some((image) => typeof image !== 'string' || image.trim() === '')) {
        throw new AppError(400, 'Invalid images value');
    }
    return raw;
};
const parseUpdatePrice = (raw) => {
    if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) {
        throw new AppError(400, 'Invalid price value');
    }
    return raw;
};
export const getPublicListings = catchAsync(async (req, res) => {
    const query = req.query;
    const conditionRaw = parseOptionalString(query.condition);
    if (conditionRaw !== undefined &&
        !LISTING_CONDITIONS.includes(conditionRaw)) {
        throw new AppError(400, 'Invalid condition value');
    }
    const sortRaw = parseOptionalString(query.sort);
    if (sortRaw !== undefined &&
        !LISTING_SORTS.includes(sortRaw)) {
        throw new AppError(400, 'Invalid sort value');
    }
    const browseQuery = {
        search: parseOptionalString(query.search),
        category: parseOptionalString(query.category),
        minPrice: parsePrice(query.minPrice, 'minPrice'),
        maxPrice: parsePrice(query.maxPrice, 'maxPrice'),
        condition: conditionRaw,
        location: parseOptionalString(query.location),
        sort: sortRaw,
        page: parsePositiveInt(query.page, 1),
        limit: Math.min(50, parsePositiveInt(query.limit, 10)),
    };
    const result = await listingService.getPublicListings(browseQuery);
    res.status(200).json({
        success: true,
        message: 'Listings retrieved successfully',
        data: result,
    });
});
export const getFeaturedListings = catchAsync(async (_req, res) => {
    const listings = await listingService.getFeaturedListings();
    res.status(200).json({
        success: true,
        message: 'Featured listings retrieved successfully',
        data: listings,
    });
});
export const getMyListings = catchAsync(async (req, res) => {
    if (!req.user) {
        throw new AppError(401, 'Not authenticated');
    }
    const query = req.query;
    const statusRaw = parseOptionalString(query.status);
    if (statusRaw !== undefined &&
        !LISTING_STATUSES.includes(statusRaw)) {
        throw new AppError(400, 'Invalid status value');
    }
    const myQuery = {
        status: statusRaw,
        page: parsePositiveInt(query.page, 1),
        limit: Math.min(50, parsePositiveInt(query.limit, 10)),
    };
    const result = await listingService.getMyListings(req.user.id, myQuery);
    res.status(200).json({
        success: true,
        message: 'Listings retrieved successfully',
        data: result,
    });
});
export const getSellerListings = catchAsync(async (req, res) => {
    const sellerId = req.params.sellerId;
    if (!sellerId || typeof sellerId !== 'string') {
        throw new AppError(400, 'Invalid seller ID');
    }
    const query = req.query;
    const statusRaw = parseOptionalString(query.status);
    if (statusRaw !== undefined &&
        !LISTING_STATUSES.includes(statusRaw)) {
        throw new AppError(400, 'Invalid status value');
    }
    const sellerQuery = {
        status: statusRaw,
        page: parsePositiveInt(query.page, 1),
        limit: Math.min(50, parsePositiveInt(query.limit, 10)),
    };
    const result = await listingService.getSellerListings(sellerId, sellerQuery);
    res.status(200).json({
        success: true,
        message: 'Listings retrieved successfully',
        data: result,
    });
});
export const createListing = catchAsync(async (req, res) => {
    if (!req.user) {
        throw new AppError(401, 'Not authenticated');
    }
    const body = req.body;
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        throw new AppError(400, 'Invalid request body');
    }
    // Only client-writable fields are read from the body. Server-controlled
    // fields (sellerId, status, isFeatured, views) are set by the service.
    const raw = body;
    const payload = {
        title: raw.title,
        description: raw.description,
        images: raw.images,
        price: raw.price,
        categoryId: raw.categoryId,
        condition: raw.condition,
        location: raw.location,
    };
    const listing = await listingService.createListing(payload, req.user.id);
    res.status(201).json({
        success: true,
        message: 'Listing submitted for approval',
        data: { listing },
    });
});
export const getListingById = catchAsync(async (req, res) => {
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
export const updateListing = catchAsync(async (req, res) => {
    if (!req.user) {
        throw new AppError(401, 'Not authenticated');
    }
    const { id } = req.params;
    if (!id || typeof id !== 'string') {
        throw new AppError(400, 'Listing ID is required');
    }
    const body = req.body;
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        throw new AppError(400, 'Invalid request body');
    }
    // Only client-writable fields are read from the body. Server-controlled
    // fields (sellerId, status, isFeatured, views) are never applied.
    const raw = body;
    const payload = {};
    if (raw.title !== undefined) {
        payload.title = parseUpdateString(raw.title, 'title');
    }
    if (raw.description !== undefined) {
        payload.description = parseUpdateString(raw.description, 'description');
    }
    if (raw.images !== undefined) {
        payload.images = parseUpdateImages(raw.images);
    }
    if (raw.price !== undefined) {
        payload.price = parseUpdatePrice(raw.price);
    }
    if (raw.categoryId !== undefined) {
        if (typeof raw.categoryId !== 'string' || raw.categoryId.trim() === '') {
            throw new AppError(400, 'Invalid categoryId');
        }
        payload.categoryId = raw.categoryId.trim();
    }
    if (raw.condition !== undefined) {
        if (typeof raw.condition !== 'string' ||
            !LISTING_CONDITIONS.includes(raw.condition)) {
            throw new AppError(400, 'Invalid condition value');
        }
        payload.condition = raw.condition;
    }
    if (raw.location !== undefined) {
        payload.location = parseUpdateString(raw.location, 'location');
    }
    if (Object.keys(payload).length === 0) {
        throw new AppError(400, 'No valid fields provided for update');
    }
    const listing = await listingService.updateListing(id, req.user.id, payload);
    res.status(200).json({
        success: true,
        message: 'Listing updated successfully',
        data: { listing },
    });
});
export const deleteListing = catchAsync(async (req, res) => {
    if (!req.user) {
        throw new AppError(401, 'Not authenticated');
    }
    const { id } = req.params;
    if (!id || typeof id !== 'string') {
        throw new AppError(400, 'Listing ID is required');
    }
    await listingService.deleteListing(id, req.user.id, req.user.role);
    res.status(200).json({
        success: true,
        message: 'Listing deleted',
        data: null,
    });
});
export const getAdminListings = catchAsync(async (req, res) => {
    const query = req.query;
    const statusRaw = parseOptionalString(query.status);
    if (statusRaw !== undefined &&
        !LISTING_STATUSES.includes(statusRaw)) {
        throw new AppError(400, 'Invalid status value');
    }
    const sortRaw = parseOptionalString(query.sort);
    if (sortRaw !== undefined &&
        !LISTING_SORTS.includes(sortRaw)) {
        throw new AppError(400, 'Invalid sort value');
    }
    const adminQuery = {
        search: parseOptionalString(query.search),
        status: statusRaw,
        category: parseOptionalString(query.category),
        sort: sortRaw,
        page: parsePositiveInt(query.page, 1),
        limit: Math.min(50, parsePositiveInt(query.limit, 10)),
    };
    const result = await listingService.getAdminListings(adminQuery);
    res.status(200).json({
        success: true,
        message: 'Listings retrieved successfully',
        data: result,
    });
});
export const updateListingStatus = catchAsync(async (req, res) => {
    const { id } = req.params;
    if (!id || typeof id !== 'string') {
        throw new AppError(400, 'Listing ID is required');
    }
    const body = req.body;
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        throw new AppError(400, 'Invalid request body');
    }
    const raw = body;
    if (typeof raw.status !== 'string' ||
        !LISTING_STATUSES.includes(raw.status)) {
        throw new AppError(400, 'Invalid status value');
    }
    const listing = await listingService.updateListingStatus(id, raw.status);
    res.status(200).json({
        success: true,
        message: 'Listing status updated',
        data: { listing },
    });
});
export const toggleListingFeature = catchAsync(async (req, res) => {
    const { id } = req.params;
    if (!id || typeof id !== 'string') {
        throw new AppError(400, 'Listing ID is required');
    }
    const body = req.body;
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        throw new AppError(400, 'Invalid request body');
    }
    const raw = body;
    if (typeof raw.isFeatured !== 'boolean') {
        throw new AppError(400, 'isFeatured must be a boolean');
    }
    const listing = await listingService.toggleListingFeature(id, raw.isFeatured);
    res.status(200).json({
        success: true,
        message: 'Listing featured status updated',
        data: { listing },
    });
});
