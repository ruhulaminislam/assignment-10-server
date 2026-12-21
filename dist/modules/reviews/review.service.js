import mongoose from 'mongoose';
import AppError from '../../errors/AppError.js';
import { Order } from '../orders/order.model.js';
import { Review } from './review.model.js';
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
function isMongoDuplicateKeyError(error) {
    return (typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000);
}
function parsePagination(query) {
    const page = typeof query.page === 'number' && Number.isFinite(query.page) && query.page > 0
        ? Math.floor(query.page)
        : DEFAULT_PAGE;
    const rawLimit = typeof query.limit === 'number' &&
        Number.isFinite(query.limit) &&
        query.limit > 0
        ? Math.floor(query.limit)
        : DEFAULT_LIMIT;
    const limit = Math.min(rawLimit, MAX_LIMIT);
    return { page, limit, skip: (page - 1) * limit };
}
async function submitReview(reviewerId, payload) {
    if (!mongoose.Types.ObjectId.isValid(reviewerId)) {
        throw new AppError(401, 'Invalid authenticated user ID');
    }
    if (!mongoose.Types.ObjectId.isValid(payload.orderId)) {
        throw new AppError(400, 'Invalid order ID');
    }
    const order = await Order.findById(payload.orderId).lean();
    if (!order) {
        throw new AppError(404, 'Order not found');
    }
    if (order.buyerId.toString() !== reviewerId) {
        throw new AppError(403, 'Requesting user is not the buyer of the order');
    }
    if (order.status !== 'delivered') {
        throw new AppError(400, 'Order is not in delivered status');
    }
    const existingReview = await Review.findOne({ orderId: order._id }).lean();
    if (existingReview) {
        throw new AppError(409, 'A review already exists for this order');
    }
    try {
        const review = await Review.create({
            orderId: order._id,
            reviewerId: order.buyerId,
            sellerId: order.sellerId,
            listingId: order.listingId,
            rating: payload.rating,
            comment: payload.comment,
        });
        return review.toObject();
    }
    catch (error) {
        if (isMongoDuplicateKeyError(error)) {
            throw new AppError(409, 'A review already exists for this order');
        }
        if (error instanceof mongoose.Error.ValidationError) {
            throw new AppError(400, error.message);
        }
        throw error;
    }
}
async function getMyReviews(reviewerId) {
    if (!mongoose.Types.ObjectId.isValid(reviewerId)) {
        throw new AppError(401, 'Invalid authenticated user ID');
    }
    return Review.find({
        reviewerId: new mongoose.Types.ObjectId(reviewerId),
    })
        .sort({ createdAt: -1 })
        .lean();
}
async function getSellerReviews(sellerId) {
    if (!mongoose.Types.ObjectId.isValid(sellerId)) {
        throw new AppError(400, 'Invalid seller ID');
    }
    return Review.find({
        sellerId: new mongoose.Types.ObjectId(sellerId),
    })
        .sort({ createdAt: -1 })
        .lean();
}
async function getAllReviews(query) {
    const { page, limit, skip } = parsePagination(query);
    const [reviews, total] = await Promise.all([
        Review.find()
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Review.countDocuments(),
    ]);
    return {
        reviews,
        total,
        page,
        totalPages: Math.ceil(total / limit),
    };
}
async function deleteReview(reviewId) {
    if (!mongoose.Types.ObjectId.isValid(reviewId)) {
        throw new AppError(400, 'Invalid review ID');
    }
    const deletedReview = await Review.findByIdAndDelete(reviewId);
    if (!deletedReview) {
        throw new AppError(404, 'Review not found');
    }
}
async function getPublicTestimonials(query) {
    const { page, limit, skip } = parsePagination(query);
    // Fetch reviews with order status check to only get delivered orders
    // and populate reviewer, seller, and listing data
    const [reviews, total] = await Promise.all([
        Review.aggregate([
            // Join with Order to check status
            {
                $lookup: {
                    from: 'orders',
                    localField: 'orderId',
                    foreignField: '_id',
                    as: 'order',
                },
            },
            // Filter for delivered orders only
            {
                $match: {
                    'order.status': 'delivered',
                },
            },
            // Join with User for reviewer info
            {
                $lookup: {
                    from: 'user',
                    localField: 'reviewerId',
                    foreignField: '_id',
                    as: 'reviewer',
                },
            },
            // Join with User for seller info
            {
                $lookup: {
                    from: 'user',
                    localField: 'sellerId',
                    foreignField: '_id',
                    as: 'seller',
                },
            },
            // Join with Listing for listing info
            {
                $lookup: {
                    from: 'listings',
                    localField: 'listingId',
                    foreignField: '_id',
                    as: 'listing',
                },
            },
            // Sort by most recent first
            {
                $sort: { createdAt: -1 },
            },
            // Project only safe public fields
            {
                $project: {
                    _id: 1,
                    orderId: 1,
                    rating: 1,
                    comment: 1,
                    createdAt: 1,
                    'reviewer.name': 1,
                    'reviewer.profileImage': 1,
                    'seller.name': 1,
                    'listing.title': 1,
                    'listing.images': 1,
                },
            },
            // Skip and limit for pagination
            { $skip: skip },
            { $limit: limit },
        ]),
        // Count total reviews for delivered orders
        Review.aggregate([
            {
                $lookup: {
                    from: 'orders',
                    localField: 'orderId',
                    foreignField: '_id',
                    as: 'order',
                },
            },
            {
                $match: {
                    'order.status': 'delivered',
                },
            },
            {
                $count: 'total',
            },
        ]),
    ]);
    const totalCount = total.length > 0 ? total[0].total : 0;
    return {
        reviews: reviews.map((review) => ({
            _id: review._id,
            orderId: review.orderId,
            rating: review.rating,
            comment: review.comment,
            createdAt: review.createdAt,
            isVerifiedPurchase: true, // All returned reviews are from delivered orders
            reviewer: {
                name: review.reviewer[0]?.name ?? 'Anonymous',
                profileImage: review.reviewer[0]?.profileImage ?? null,
            },
            seller: {
                name: review.seller[0]?.name ?? 'Anonymous',
            },
            listing: {
                title: review.listing[0]?.title ?? 'Product',
                image: review.listing[0]?.images?.[0] ?? null,
            },
        })),
        total: totalCount,
        page,
        totalPages: Math.ceil(totalCount / limit),
    };
}
export const reviewService = {
    submitReview,
    getMyReviews,
    getSellerReviews,
    getAllReviews,
    deleteReview,
    getPublicTestimonials,
};
