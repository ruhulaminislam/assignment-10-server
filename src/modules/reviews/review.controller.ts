import type { RequestHandler } from 'express';
import AppError from '../../errors/AppError.js';
import catchAsync from '../../utils/catchAsync.js';
import type { CreateReviewPayload } from './review.interface.js';
import { reviewService } from './review.service.js';

function parseOptionalNumber(raw: unknown): number | undefined {
  if (typeof raw !== 'string' || !raw.trim()) {
    return undefined;
  }
  const num = Number(raw);
  return Number.isFinite(num) ? num : undefined;
}

function parseCreatePayload(body: unknown): CreateReviewPayload {
  if (!body || typeof body !== 'object') {
    throw new AppError(400, 'Request body is required');
  }

  const data = body as Record<string, unknown>;

  const orderId = typeof data.orderId === 'string' ? data.orderId.trim() : '';
  if (!orderId) {
    throw new AppError(400, 'orderId is required');
  }

  if (
    typeof data.rating !== 'number' ||
    !Number.isInteger(data.rating) ||
    data.rating < 1 ||
    data.rating > 5
  ) {
    throw new AppError(400, 'rating must be an integer between 1 and 5');
  }

  const comment = typeof data.comment === 'string' ? data.comment.trim() : '';
  if (!comment) {
    throw new AppError(400, 'comment is required');
  }

  return { orderId, rating: data.rating, comment };
}

const submitReview: RequestHandler = catchAsync(async (req, res) => {
  const reviewerId = req.user?.id;
  if (!reviewerId) {
    throw new AppError(401, 'Authentication required');
  }

  const payload = parseCreatePayload(req.body);
  const review = await reviewService.submitReview(reviewerId, payload);

  res.status(201).json({
    success: true,
    message: 'Review submitted',
    data: review,
  });
});

const getMyReviews: RequestHandler = catchAsync(async (req, res) => {
  const reviewerId = req.user?.id;
  if (!reviewerId) {
    throw new AppError(401, 'Authentication required');
  }

  const reviews = await reviewService.getMyReviews(reviewerId);

  res.status(200).json({
    success: true,
    data: reviews,
  });
});

const getSellerReviews: RequestHandler = catchAsync(async (req, res) => {
  const sellerId =
    typeof req.params.sellerId === 'string' ? req.params.sellerId.trim() : '';
  const reviews = await reviewService.getSellerReviews(sellerId);

  res.status(200).json({
    success: true,
    data: reviews,
  });
});

const getAllReviews: RequestHandler = catchAsync(async (req, res) => {
  const result = await reviewService.getAllReviews({
    page: parseOptionalNumber(req.query.page),
    limit: parseOptionalNumber(req.query.limit),
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

const deleteReview: RequestHandler = catchAsync(async (req, res) => {
  const reviewId =
    typeof req.params.id === 'string' ? req.params.id.trim() : '';
  await reviewService.deleteReview(reviewId);

  res.status(200).json({
    success: true,
    message: 'Review removed',
  });
});

const getPublicTestimonials: RequestHandler = catchAsync(async (req, res) => {
  const result = await reviewService.getPublicTestimonials({
    page: parseOptionalNumber(req.query.page),
    limit: parseOptionalNumber(req.query.limit),
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

export const reviewController = {
  submitReview,
  getMyReviews,
  getSellerReviews,
  getAllReviews,
  deleteReview,
  getPublicTestimonials,
};
