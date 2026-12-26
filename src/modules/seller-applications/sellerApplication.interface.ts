import type { Types } from 'mongoose';

export type SellerApplicationStatus = 'pending' | 'approved' | 'rejected';

export const SELLER_APPLICATION_STATUSES: SellerApplicationStatus[] = [
  'pending',
  'approved',
  'rejected',
];

export interface ISellerApplication {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  businessName: string;
  businessDescription: string;
  nidOrDocument: string;
  status: SellerApplicationStatus;
  reviewedBy?: Types.ObjectId | null;
  reviewedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateSellerApplicationPayload {
  businessName: string;
  businessDescription: string;
  nidOrDocument: string;
}

export interface ReviewSellerApplicationPayload {
  status: 'approved' | 'rejected';
}

export interface PublicSellerApplication {
  _id: string;
  userId: string;
  businessName: string;
  businessDescription: string;
  nidOrDocument: string;
  status: SellerApplicationStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSellerApplication extends PublicSellerApplication {
  applicant: {
    _id: string;
    name: string;
    email: string;
    isBanned: boolean;
  };
}

export interface SellerApplicationsListQuery {
  status?: SellerApplicationStatus;
  page: number;
  limit: number;
}

export interface SellerApplicationsListResult {
  applications: AdminSellerApplication[];
  total: number;
  page: number;
  totalPages: number;
}
