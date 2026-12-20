import type { Types } from 'mongoose';

export type UserRole = 'admin' | 'user' | 'seller';
export type UserSellerStatus = 'pending' | 'approved' | 'rejected' | null;

export const USER_ROLES: UserRole[] = ['admin', 'user', 'seller'];
export const USER_SELLER_STATUSES: Array<
  Exclude<UserSellerStatus, null>
> = ['pending', 'approved', 'rejected'];

export const UPDATABLE_PROFILE_FIELDS = [
  'name',
  'profileImage',
  'phone',
  'address',
] as const;

export const UPDATABLE_SELLER_PROFILE_FIELDS = [
  'businessName',
  'businessDescription',
  'phone',
  'address',
  'profileImage',
] as const;

export type UpdatableProfileField =
  (typeof UPDATABLE_PROFILE_FIELDS)[number];

export type UpdatableSellerProfileField =
  (typeof UPDATABLE_SELLER_PROFILE_FIELDS)[number];

export interface IUser {
  _id: Types.ObjectId;
  name: string;
  email: string;
  profileImage?: string | null;
  phone?: string | null;
  address?: string | null;
  role: UserRole;
  sellerStatus?: UserSellerStatus;
  businessName?: string | null;
  businessDescription?: string | null;
  isBanned: boolean;
  isSuspended: boolean;
  wishlist: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

export interface UpdateMyProfilePayload {
  name?: string;
  profileImage?: string;
  phone?: string;
  address?: string;
}

export interface UpdateSellerProfilePayload {
  businessName?: string;
  businessDescription?: string;
  phone?: string;
  address?: string;
  profileImage?: string;
}

export interface UpdateSellerStatusPayload {
  sellerStatus: Exclude<UserSellerStatus, null>;
}

export interface UpdateBanStatusPayload {
  isBanned: boolean;
}

export interface UserRecentOrder {
  _id: string;
  listingId: { _id: string; title: string } | null;
  amount: number;
  status: string;
  paymentStatus: string;
  createdAt: string;
}

export interface UserOrdersSummary {
  totalOrders: number;
  totalSpent: number;
  recentOrders: UserRecentOrder[];
}

export interface AdminUserDetail {
  user: UserProfile;
  ordersSummary: UserOrdersSummary;
}

export interface UserProfile {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  sellerStatus: UserSellerStatus;
  profileImage: string | null;
  phone: string | null;
  address: string | null;
  isBanned: boolean;
  isSuspended: boolean;
  businessName: string | null;
  businessDescription: string | null;
  createdAt: string;
}

export interface UsersListQuery {
  search?: string;
  page: number;
  limit: number;
}

export interface UserListItem {
  _id: string;
  name: string;
  email: string;
  role: string;
  isBanned: boolean;
  createdAt: string;
}

export interface UsersListResult {
  users: UserListItem[];
  total: number;
  page: number;
  totalPages: number;
}

export interface SellersListQuery {
  sellerStatus?: UserSellerStatus;
  page: number;
  limit: number;
}

export interface SellerListItem {
  _id: string;
  name: string;
  email: string;
  sellerStatus: string;
  businessName: string | null;
  isBanned: boolean;
  createdAt: string;
}

export interface SellersListResult {
  sellers: SellerListItem[];
  total: number;
  page: number;
  totalPages: number;
}
