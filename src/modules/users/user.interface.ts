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

export type UpdatableProfileField =
  (typeof UPDATABLE_PROFILE_FIELDS)[number];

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
