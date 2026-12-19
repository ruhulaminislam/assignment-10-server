import mongoose from 'mongoose';
import AppError from '../../errors/AppError.js';
import { User } from './user.model.js';
import type {
  IUser,
  UpdateMyProfilePayload,
  UserProfile,
} from './user.interface.js';

const toUserProfile = (doc: IUser): UserProfile => ({
  _id: doc._id.toString(),
  name: doc.name,
  email: doc.email,
  role: doc.role,
  sellerStatus: doc.sellerStatus ?? null,
  profileImage: doc.profileImage ?? null,
  phone: doc.phone ?? null,
  address: doc.address ?? null,
  isBanned: Boolean(doc.isBanned),
  isSuspended: Boolean(doc.isSuspended),
  businessName: doc.businessName ?? null,
  businessDescription: doc.businessDescription ?? null,
  createdAt:
    doc.createdAt instanceof Date
      ? doc.createdAt.toISOString()
      : new Date(doc.createdAt).toISOString(),
});

const updateMyProfile = async (
  userId: string,
  payload: UpdateMyProfilePayload,
): Promise<UserProfile> => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError(401, 'Invalid authenticated user id');
  }

  // Explicit allowlist: only these fields can ever reach the update document.
  const updates: Partial<
    Pick<IUser, 'name' | 'profileImage' | 'phone' | 'address'>
  > = {};

  if (payload.name !== undefined) {
    updates.name = payload.name;
  }
  if (payload.profileImage !== undefined) {
    updates.profileImage = payload.profileImage;
  }
  if (payload.phone !== undefined) {
    updates.phone = payload.phone;
  }
  if (payload.address !== undefined) {
    updates.address = payload.address;
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError(400, 'At least one field is required');
  }

  try {
    const updated = await User.findByIdAndUpdate(
      new mongoose.Types.ObjectId(userId),
      { $set: updates },
      { new: true, runValidators: true },
    ).lean<IUser>();

    if (!updated) {
      throw new AppError(404, 'User not found');
    }

    return toUserProfile(updated);
  } catch (error) {
    if (
      error instanceof mongoose.Error.ValidationError ||
      error instanceof mongoose.Error.CastError
    ) {
      throw new AppError(400, error.message);
    }
    throw error;
  }
};

export const userService = {
  updateMyProfile,
};
