import mongoose from 'mongoose';
import AppError from '../../errors/AppError.js';
import { Order } from '../orders/order.model.js';
import {
  type CreateReviewPayload,
  type PaginatedReviewsResult,
  type ReviewQueryParams,
} from './review.interface.js';
import { Review } from './review.model.js';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

function isMongoDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 11000
  );
}

function parsePagination(query: ReviewQueryParams): {
  page: number;
  limit: number;
  skip: number;
} {
  const page =
    typeof query.page === 'number' && Number.isFinite(query.page) && query.page > 0
      ? Math.floor(query.page)
      : DEFAULT_PAGE;
  const rawLimit =
    typeof query.limit === 'number' &&
    Number.isFinite(query.limit) &&
    query.limit > 0
      ? Math.floor(query.limit)
      : DEFAULT_LIMIT;
  const limit = Math.min(rawLimit, MAX_LIMIT);
  return { page, limit, skip: (page - 1) * limit };
}

async function submitReview(
  reviewerId: string,
  payload: CreateReviewPayload,
): Promise<unknown> {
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
  } catch (error) {
    if (isMongoDuplicateKeyError(error)) {
      throw new AppError(409, 'A review already exists for this order');
    }
    if (error instanceof mongoose.Error.ValidationError) {
      throw new AppError(400, error.message);
    }
    throw error;
  }
}

async function getMyReviews(reviewerId: string): Promise<unknown[]> {
  if (!mongoose.Types.ObjectId.isValid(reviewerId)) {
    throw new AppError(401, 'Invalid authenticated user ID');
  }

  return Review.find({
    reviewerId: new mongoose.Types.ObjectId(reviewerId),
  })
    .sort({ createdAt: -1 })
    .lean();
}

async function getSellerReviews(sellerId: string): Promise<unknown[]> {
  if (!mongoose.Types.ObjectId.isValid(sellerId)) {
    throw new AppError(400, 'Invalid seller ID');
  }

  return Review.find({
    sellerId: new mongoose.Types.ObjectId(sellerId),
  })
    .sort({ createdAt: -1 })
    .lean();
}

async function getAllReviews(
  query: ReviewQueryParams,
): Promise<PaginatedReviewsResult> {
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

async function deleteReview(reviewId: string): Promise<void> {
  if (!mongoose.Types.ObjectId.isValid(reviewId)) {
    throw new AppError(400, 'Invalid review ID');
  }

  const deletedReview = await Review.findByIdAndDelete(reviewId);
  if (!deletedReview) {
    throw new AppError(404, 'Review not found');
  }
}

export const reviewService = {
  submitReview,
  getMyReviews,
  getSellerReviews,
  getAllReviews,
  deleteReview,
};
