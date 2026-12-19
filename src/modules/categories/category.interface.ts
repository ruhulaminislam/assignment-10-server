import type { Types } from 'mongoose';

export interface ICategory {
  _id: Types.ObjectId;
  name: string;
  description: string;
  image: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicCategory {
  _id: string;
  name: string;
  description: string;
  image: string;
  isActive: boolean;
}

export interface AdminCategory extends PublicCategory {
  listingCount: number;
}

export interface PopularCategory extends PublicCategory {
  listingCount: number;
}

export interface CreateCategoryPayload {
  name: string;
  description: string;
  image: string;
  isActive?: boolean;
}

export interface UpdateCategoryPayload {
  name?: string;
  description?: string;
  image?: string;
  isActive?: boolean;
}
