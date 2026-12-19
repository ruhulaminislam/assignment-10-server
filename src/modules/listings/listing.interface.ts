import type { Types } from 'mongoose';

export type ListingStatus =
  | 'pending'
  | 'approved'
  | 'active'
  | 'rejected'
  | 'sold';

export type ListingCondition = 'new' | 'like-new' | 'used' | 'refurbished';

export type ListingSort = 'price_asc' | 'price_desc' | 'newest' | 'popular';

export const LISTING_STATUSES: ListingStatus[] = [
  'pending',
  'approved',
  'active',
  'rejected',
  'sold',
];

export const LISTING_CONDITIONS: ListingCondition[] = [
  'new',
  'like-new',
  'used',
  'refurbished',
];

export const LISTING_SORTS: ListingSort[] = [
  'price_asc',
  'price_desc',
  'newest',
  'popular',
];

export interface IListing {
  _id: Types.ObjectId;
  title: string;
  description: string;
  images: string[];
  price: number;
  categoryId: Types.ObjectId;
  condition: ListingCondition;
  location: string;
  sellerId: Types.ObjectId;
  status: ListingStatus;
  isFeatured: boolean;
  views: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListingBrowseQuery {
  search?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  condition?: ListingCondition;
  location?: string;
  sort?: ListingSort;
  page: number;
  limit: number;
}

export interface ListingMyQuery {
  status?: ListingStatus;
  page: number;
  limit: number;
}

export interface ListingAdminQuery {
  search?: string;
  status?: ListingStatus;
  category?: string;
  sort?: ListingSort;
  page: number;
  limit: number;
}

export interface ListingCreatePayload {
  title: string;
  description: string;
  images: string[];
  price: number;
  categoryId: string;
  condition: ListingCondition;
  location: string;
}

export interface ListingUpdatePayload {
  title?: string;
  description?: string;
  images?: string[];
  price?: number;
  categoryId?: string;
  condition?: ListingCondition;
  location?: string;
}

export interface PublicListingCategory {
  _id: string;
  name: string;
  description?: string;
  image?: string;
}

export interface PublicListingSeller {
  _id: string;
  name: string;
  profileImage: string | null;
  businessName?: string | null;
  businessDescription?: string | null;
}

export interface PublicListing {
  _id: string;
  title: string;
  description: string;
  images: string[];
  price: number;
  category: PublicListingCategory | null;
  condition: ListingCondition;
  location: string;
  seller: PublicListingSeller | null;
  status: ListingStatus;
  isFeatured: boolean;
  views: number;
  createdAt: string;
}

export interface PublicListingsResult {
  listings: PublicListing[];
  total: number;
  page: number;
  totalPages: number;
}
