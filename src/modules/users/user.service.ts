import mongoose from 'mongoose';
import AppError from '../../errors/AppError.js';
import '../listings/listing.model.js';
import { Order } from '../orders/order.model.js';
import { User } from './user.model.js';
import type {
  AdminUserDetail,
  IUser,
  UpdateBanStatusPayload,
  UpdateMyProfilePayload,
  UpdateSellerProfilePayload,
  UpdateSellerStatusPayload,
  UserOrdersSummary,
  UserProfile,
  UserRecentOrder,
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

const updateSellerProfile = async (
  userId: string,
  payload: UpdateSellerProfilePayload,
): Promise<UserProfile> => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError(401, 'Invalid authenticated user id');
  }

  // Explicit allowlist: only seller-specific fields can be updated here
  const updates: Partial<
    Pick<
      IUser,
      | 'businessName'
      | 'businessDescription'
      | 'phone'
      | 'address'
      | 'profileImage'
    >
  > = {};

  if (payload.businessName !== undefined) {
    updates.businessName = payload.businessName;
  }
  if (payload.businessDescription !== undefined) {
    updates.businessDescription = payload.businessDescription;
  }
  if (payload.phone !== undefined) {
    updates.phone = payload.phone;
  }
  if (payload.address !== undefined) {
    updates.address = payload.address;
  }
  if (payload.profileImage !== undefined) {
    updates.profileImage = payload.profileImage;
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

const updateSellerStatus = async (
  userId: string,
  payload: UpdateSellerStatusPayload,
): Promise<UserProfile> => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError(400, 'Invalid user ID');
  }

  // Explicit allowlist: only sellerStatus can ever reach the update document.
  try {
    const updated = await User.findByIdAndUpdate(
      new mongoose.Types.ObjectId(userId),
      { $set: { sellerStatus: payload.sellerStatus } },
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

const RECENT_ORDERS_LIMIT = 10;

const getOrdersSummary = async (userId: string): Promise<UserOrdersSummary> => {
  const buyerObjectId = new mongoose.Types.ObjectId(userId);

  const [stats] = await Order.aggregate<{
    totalOrders: number;
    totalSpent: number;
  }>([
    { $match: { buyerId: buyerObjectId } },
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        totalSpent: {
          $sum: {
            $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$amount', 0],
          },
        },
      },
    },
  ]);

  const recentOrderDocs = await Order.find({ buyerId: buyerObjectId })
    .sort({ createdAt: -1 })
    .limit(RECENT_ORDERS_LIMIT)
    .populate('listingId', 'title')
    .lean();

  const recentOrders: UserRecentOrder[] = recentOrderDocs.map((order) => {
    const listing = order.listingId as
      | { _id: mongoose.Types.ObjectId; title?: string }
      | mongoose.Types.ObjectId
      | null;
    const listingSummary =
      listing && typeof listing === 'object' && 'title' in listing
        ? {
            _id: listing._id.toString(),
            title: typeof listing.title === 'string' ? listing.title : '',
          }
        : null;

    return {
      _id: order._id.toString(),
      listingId: listingSummary,
      amount: order.amount,
      status: order.status,
      paymentStatus: order.paymentStatus,
      createdAt:
        order.createdAt instanceof Date
          ? order.createdAt.toISOString()
          : new Date(order.createdAt).toISOString(),
    };
  });

  return {
    totalOrders: stats?.totalOrders ?? 0,
    totalSpent: stats?.totalSpent ?? 0,
    recentOrders,
  };
};

const getUserById = async (userId: string): Promise<AdminUserDetail> => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError(400, 'Invalid user ID');
  }

  const user = await User.findById(userId).lean<IUser>();
  if (!user) {
    throw new AppError(404, 'User not found');
  }

  const ordersSummary = await getOrdersSummary(userId);

  return {
    user: toUserProfile(user),
    ordersSummary,
  };
};

const updateBanStatus = async (
  userId: string,
  payload: UpdateBanStatusPayload,
): Promise<UserProfile> => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError(400, 'Invalid user ID');
  }

  const existing = await User.findById(userId)
    .select('role')
    .lean<{ role: IUser['role'] }>();
  if (!existing) {
    throw new AppError(404, 'User not found');
  }

  if (payload.isBanned && existing.role === 'admin') {
    throw new AppError(400, 'Cannot ban an admin account');
  }

  try {
    const updated = await User.findByIdAndUpdate(
      new mongoose.Types.ObjectId(userId),
      { $set: { isBanned: payload.isBanned } },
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

const promoteUser = async (userId: string): Promise<UserProfile> => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError(400, 'Invalid user ID');
  }

  const existing = await User.findById(userId)
    .select('role')
    .lean<{ role: IUser['role'] }>();
  if (!existing) {
    throw new AppError(404, 'User not found');
  }

  if (existing.role === 'seller') {
    throw new AppError(400, 'User is already a seller');
  }

  try {
    const updated = await User.findByIdAndUpdate(
      new mongoose.Types.ObjectId(userId),
      { $set: { role: 'seller', sellerStatus: 'approved' } },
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

const getUsersList = async (query: {
  search?: string;
  page: number;
  limit: number;
}): Promise<{
  users: Array<{
    _id: string;
    name: string;
    email: string;
    role: string;
    isBanned: boolean;
    createdAt: string;
  }>;
  total: number;
  page: number;
  totalPages: number;
}> => {
  const filter: Record<string, unknown> = { role: 'user' };

  if (query.search) {
    const search = query.search.trim();
    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: escapedSearch, $options: 'i' } },
        { email: { $regex: escapedSearch, $options: 'i' } },
      ];
    }
  }

  const skip = (query.page - 1) * query.limit;

  const [results] = await User.aggregate<{
    users: Array<{
      _id: mongoose.Types.ObjectId;
      name: string;
      email: string;
      role: string;
      isBanned: boolean;
      createdAt: Date;
    }>;
    totalCount: Array<{ count: number }>;
  }>([
    { $match: filter },
    {
      $facet: {
        users: [
          { $sort: { createdAt: -1 } },
          { $skip: skip },
          { $limit: query.limit },
          {
            $project: {
              _id: 1,
              name: 1,
              email: 1,
              role: 1,
              isBanned: 1,
              createdAt: 1,
            },
          },
        ],
        totalCount: [{ $count: 'count' }],
      },
    },
  ]);

  const total = results.totalCount[0]?.count ?? 0;
  const users = results.users.map((user) => ({
    _id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isBanned: Boolean(user.isBanned),
    createdAt:
      user.createdAt instanceof Date
        ? user.createdAt.toISOString()
        : new Date(user.createdAt).toISOString(),
  }));

  return {
    users,
    total,
    page: query.page,
    totalPages: Math.ceil(total / query.limit),
  };
};

const getSellersList = async (query: {
  sellerStatus?: string | null;
  page: number;
  limit: number;
}): Promise<{
  sellers: Array<{
    _id: string;
    name: string;
    email: string;
    sellerStatus: string;
    businessName: string | null;
    isBanned: boolean;
    createdAt: string;
  }>;
  total: number;
  page: number;
  totalPages: number;
}> => {
  const filter: Record<string, unknown> = { role: 'seller' };

  if (query.sellerStatus) {
    filter.sellerStatus = query.sellerStatus;
  }

  const skip = (query.page - 1) * query.limit;

  const [results] = await User.aggregate<{
    sellers: Array<{
      _id: mongoose.Types.ObjectId;
      name: string;
      email: string;
      sellerStatus: string;
      businessName: string | null;
      isBanned: boolean;
      createdAt: Date;
    }>;
    totalCount: Array<{ count: number }>;
  }>([
    { $match: filter },
    {
      $facet: {
        sellers: [
          { $sort: { createdAt: -1 } },
          { $skip: skip },
          { $limit: query.limit },
          {
            $project: {
              _id: 1,
              name: 1,
              email: 1,
              sellerStatus: 1,
              businessName: 1,
              isBanned: 1,
              createdAt: 1,
            },
          },
        ],
        totalCount: [{ $count: 'count' }],
      },
    },
  ]);

  const total = results.totalCount[0]?.count ?? 0;
  const sellers = results.sellers.map((seller) => ({
    _id: seller._id.toString(),
    name: seller.name,
    email: seller.email,
    sellerStatus: seller.sellerStatus,
    businessName: seller.businessName ?? null,
    isBanned: Boolean(seller.isBanned),
    createdAt:
      seller.createdAt instanceof Date
        ? seller.createdAt.toISOString()
        : new Date(seller.createdAt).toISOString(),
  }));

  return {
    sellers,
    total,
    page: query.page,
    totalPages: Math.ceil(total / query.limit),
  };
};

export const userService = {
  updateMyProfile,
  updateSellerProfile,
  updateSellerStatus,
  getUserById,
  updateBanStatus,
  promoteUser,
  getUsersList,
  getSellersList,
};
