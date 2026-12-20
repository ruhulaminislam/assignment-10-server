import type { Types } from 'mongoose';

export interface IReview {
  _id: Types.ObjectId;
  orderId: Types.ObjectId;
  reviewerId: Types.ObjectId;
  sellerId: Types.ObjectId;
  listingId: Types.ObjectId;
  rating: number;
  comment: string;
  createdAt: Date;
}

export interface CreateReviewPayload {
  orderId: string;
  rating: number;
  comment: string;
}

export interface ReviewQueryParams {
  page?: number;
  limit?: number;
}

export interface PaginatedReviewsResult {
  reviews: unknown[];
  total: number;
  page: number;
  totalPages: number;
}
