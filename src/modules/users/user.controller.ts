import type { RequestHandler } from 'express';
import catchAsync from '../../utils/catchAsync.js';
import AppError from '../../errors/AppError.js';
import { userService } from './user.service.js';
import {
  UPDATABLE_PROFILE_FIELDS,
  UPDATABLE_SELLER_PROFILE_FIELDS,
  USER_SELLER_STATUSES,
  type UpdateBanStatusPayload,
  type UpdateMyProfilePayload,
  type UpdateSellerProfilePayload,
  type UpdateSellerStatusPayload,
} from './user.interface.js';

const hasOwn = (record: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(record, key);

const isUpdatableField = (key: string): boolean =>
  (UPDATABLE_PROFILE_FIELDS as readonly string[]).includes(key);

const isUpdatableSellerField = (key: string): boolean =>
  (UPDATABLE_SELLER_PROFILE_FIELDS as readonly string[]).includes(key);

const parseProfileUpdatePayload = (
  raw: Record<string, unknown>,
): UpdateMyProfilePayload => {
  const keys = Object.keys(raw);

  if (keys.length === 0) {
    throw new AppError(400, 'At least one field is required');
  }

  for (const key of keys) {
    if (!isUpdatableField(key)) {
      throw new AppError(400, `Field "${key}" cannot be updated`);
    }
  }

  const payload: UpdateMyProfilePayload = {};

  if (hasOwn(raw, 'name')) {
    if (typeof raw.name !== 'string') {
      throw new AppError(400, 'Full name must be a string');
    }
    const name = raw.name.trim();
    if (!name) {
      throw new AppError(400, 'Full name is required');
    }
    if (name.length < 2 || name.length > 100) {
      throw new AppError(
        400,
        'Full name must be between 2 and 100 characters',
      );
    }
    payload.name = name;
  }

  if (hasOwn(raw, 'profileImage')) {
    if (typeof raw.profileImage !== 'string') {
      throw new AppError(400, 'Profile image must be a string');
    }
    const profileImage = raw.profileImage.trim();
    if (!profileImage) {
      throw new AppError(400, 'Profile image URL is required');
    }
    if (profileImage.length > 2048) {
      throw new AppError(400, 'Profile image URL is too long');
    }
    let parsed: URL;
    try {
      parsed = new URL(profileImage);
    } catch {
      throw new AppError(400, 'Profile image must be a valid URL');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new AppError(
        400,
        'Profile image must be an http or https URL',
      );
    }
    payload.profileImage = profileImage;
  }

  if (hasOwn(raw, 'phone')) {
    if (typeof raw.phone !== 'string') {
      throw new AppError(400, 'Phone number must be a string');
    }
    const phone = raw.phone.trim();
    if (phone.length > 30) {
      throw new AppError(400, 'Phone number is too long');
    }
    payload.phone = phone;
  }

  if (hasOwn(raw, 'address')) {
    if (typeof raw.address !== 'string') {
      throw new AppError(400, 'Address must be a string');
    }
    const address = raw.address.trim();
    if (address.length > 500) {
      throw new AppError(400, 'Address is too long');
    }
    payload.address = address;
  }

  return payload;
};

export const updateMyProfile: RequestHandler = catchAsync(
  async (req, res) => {
    if (!req.user) {
      throw new AppError(401, 'Not authenticated');
    }

    const body = req.body;
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      throw new AppError(400, 'Invalid request body');
    }

    const payload = parseProfileUpdatePayload(
      body as Record<string, unknown>,
    );
    const user = await userService.updateMyProfile(req.user.id, payload);

    res.status(200).json({
      success: true,
      message: 'Profile updated',
      data: { user },
    });
  },
);

const parseSellerProfileUpdatePayload = (
  raw: Record<string, unknown>,
): UpdateSellerProfilePayload => {
  const keys = Object.keys(raw);

  if (keys.length === 0) {
    throw new AppError(400, 'At least one field is required');
  }

  for (const key of keys) {
    if (!isUpdatableSellerField(key)) {
      throw new AppError(400, `Field "${key}" cannot be updated`);
    }
  }

  const payload: UpdateSellerProfilePayload = {};

  if (hasOwn(raw, 'businessName')) {
    if (typeof raw.businessName !== 'string') {
      throw new AppError(400, 'Business name must be a string');
    }
    const businessName = raw.businessName.trim();
    if (!businessName) {
      throw new AppError(400, 'Business name is required');
    }
    if (businessName.length < 2 || businessName.length > 200) {
      throw new AppError(
        400,
        'Business name must be between 2 and 200 characters',
      );
    }
    payload.businessName = businessName;
  }

  if (hasOwn(raw, 'businessDescription')) {
    if (typeof raw.businessDescription !== 'string') {
      throw new AppError(400, 'Business description must be a string');
    }
    const businessDescription = raw.businessDescription.trim();
    if (businessDescription.length > 1000) {
      throw new AppError(
        400,
        'Business description cannot exceed 1000 characters',
      );
    }
    payload.businessDescription = businessDescription;
  }

  if (hasOwn(raw, 'profileImage')) {
    if (typeof raw.profileImage !== 'string') {
      throw new AppError(400, 'Profile image must be a string');
    }
    const profileImage = raw.profileImage.trim();
    if (!profileImage) {
      throw new AppError(400, 'Profile image URL is required');
    }
    if (profileImage.length > 2048) {
      throw new AppError(400, 'Profile image URL is too long');
    }
    let parsed: URL;
    try {
      parsed = new URL(profileImage);
    } catch {
      throw new AppError(400, 'Profile image must be a valid URL');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new AppError(
        400,
        'Profile image must be an http or https URL',
      );
    }
    payload.profileImage = profileImage;
  }

  if (hasOwn(raw, 'phone')) {
    if (typeof raw.phone !== 'string') {
      throw new AppError(400, 'Phone number must be a string');
    }
    const phone = raw.phone.trim();
    if (phone.length > 30) {
      throw new AppError(400, 'Phone number is too long');
    }
    payload.phone = phone;
  }

  if (hasOwn(raw, 'address')) {
    if (typeof raw.address !== 'string') {
      throw new AppError(400, 'Address must be a string');
    }
    const address = raw.address.trim();
    if (address.length > 500) {
      throw new AppError(400, 'Address is too long');
    }
    payload.address = address;
  }

  return payload;
};

export const updateSellerProfile: RequestHandler = catchAsync(
  async (req, res) => {
    if (!req.user) {
      throw new AppError(401, 'Not authenticated');
    }

    const body = req.body;
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      throw new AppError(400, 'Invalid request body');
    }

    const payload = parseSellerProfileUpdatePayload(
      body as Record<string, unknown>,
    );
    const user = await userService.updateSellerProfile(req.user.id, payload);

    res.status(200).json({
      success: true,
      message: 'Seller profile updated',
      data: { user },
    });
  },
);

const parseSellerStatusUpdatePayload = (
  body: unknown,
): UpdateSellerStatusPayload => {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new AppError(400, 'Invalid request body');
  }

  const data = body as Record<string, unknown>;
  const keys = Object.keys(data);

  if (keys.length === 0) {
    throw new AppError(400, 'Seller status is required');
  }

  for (const key of keys) {
    if (key !== 'sellerStatus') {
      throw new AppError(400, `Field "${key}" cannot be updated`);
    }
  }

  if (!hasOwn(data, 'sellerStatus')) {
    throw new AppError(400, 'Seller status is required');
  }

  if (typeof data.sellerStatus !== 'string') {
    throw new AppError(400, 'Seller status must be a string');
  }

  const sellerStatus = data.sellerStatus.trim();
  if (
    !(USER_SELLER_STATUSES as readonly string[]).includes(sellerStatus)
  ) {
    throw new AppError(
      400,
      'Seller status must be one of: pending, approved, rejected',
    );
  }

  return {
    sellerStatus: sellerStatus as UpdateSellerStatusPayload['sellerStatus'],
  };
};

export const updateSellerStatus: RequestHandler = catchAsync(
  async (req, res) => {
    const userId = req.params.id;
    if (typeof userId !== 'string' || !userId) {
      throw new AppError(400, 'Invalid user ID');
    }

    const payload = parseSellerStatusUpdatePayload(req.body);
    const user = await userService.updateSellerStatus(userId, payload);

    res.status(200).json({
      success: true,
      message: 'Seller status updated',
      data: { user },
    });
  },
);

const parseBanStatusUpdatePayload = (
  body: unknown,
): UpdateBanStatusPayload => {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new AppError(400, 'Invalid request body');
  }

  const data = body as Record<string, unknown>;
  const keys = Object.keys(data);

  if (keys.length === 0) {
    throw new AppError(400, 'isBanned is required');
  }

  for (const key of keys) {
    if (key !== 'isBanned') {
      throw new AppError(400, `Field "${key}" cannot be updated`);
    }
  }

  if (typeof data.isBanned !== 'boolean') {
    throw new AppError(400, 'isBanned must be a boolean');
  }

  return { isBanned: data.isBanned };
};

export const getUserById: RequestHandler = catchAsync(async (req, res) => {
  const userId = req.params.id;
  if (typeof userId !== 'string' || !userId) {
    throw new AppError(400, 'Invalid user ID');
  }

  const result = await userService.getUserById(userId);

  res.status(200).json({
    success: true,
    data: result,
  });
});

export const updateBanStatus: RequestHandler = catchAsync(
  async (req, res) => {
    const userId = req.params.id;
    if (typeof userId !== 'string' || !userId) {
      throw new AppError(400, 'Invalid user ID');
    }

    const payload = parseBanStatusUpdatePayload(req.body);
    const user = await userService.updateBanStatus(userId, payload);

    res.status(200).json({
      success: true,
      message: 'User ban status updated',
      data: { user },
    });
  },
);

export const promoteUser: RequestHandler = catchAsync(async (req, res) => {
  const userId = req.params.id;
  if (typeof userId !== 'string' || !userId) {
    throw new AppError(400, 'Invalid user ID');
  }

  const user = await userService.promoteUser(userId);

  res.status(200).json({
    success: true,
    message: 'User promoted to seller',
    data: { user },
  });
});

const parseUsersListQuery = (
  query: Record<string, unknown>,
): { search?: string; page: number; limit: number } => {
  const parsed: { search?: string; page: number; limit: number } = {
    page: 1,
    limit: 10,
  };

  if (query.search !== undefined) {
    if (typeof query.search !== 'string') {
      throw new AppError(400, 'Search must be a string');
    }
    const search = query.search.trim();
    if (search) {
      parsed.search = search;
    }
  }

  if (query.page !== undefined) {
    const page = Number(query.page);
    if (!Number.isInteger(page) || page < 1) {
      throw new AppError(400, 'Page must be a positive integer');
    }
    parsed.page = page;
  }

  if (query.limit !== undefined) {
    const limit = Number(query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new AppError(400, 'Limit must be between 1 and 100');
    }
    parsed.limit = limit;
  }

  return parsed;
};

export const getUsersList: RequestHandler = catchAsync(async (req, res) => {
  const query = parseUsersListQuery(req.query as Record<string, unknown>);
  const result = await userService.getUsersList(query);

  res.status(200).json({
    success: true,
    data: result,
  });
});

const parseSellersListQuery = (
  query: Record<string, unknown>,
): { sellerStatus?: string | null; page: number; limit: number } => {
  const parsed: { sellerStatus?: string | null; page: number; limit: number } =
    {
      page: 1,
      limit: 10,
    };

  if (query.sellerStatus !== undefined) {
    if (typeof query.sellerStatus !== 'string') {
      throw new AppError(400, 'Seller status must be a string');
    }
    const status = query.sellerStatus.trim();
    if (status) {
      const validStatuses = ['pending', 'approved', 'rejected'];
      if (!validStatuses.includes(status)) {
        throw new AppError(
          400,
          'Seller status must be one of: pending, approved, rejected',
        );
      }
      parsed.sellerStatus = status;
    }
  }

  if (query.page !== undefined) {
    const page = Number(query.page);
    if (!Number.isInteger(page) || page < 1) {
      throw new AppError(400, 'Page must be a positive integer');
    }
    parsed.page = page;
  }

  if (query.limit !== undefined) {
    const limit = Number(query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new AppError(400, 'Limit must be between 1 and 100');
    }
    parsed.limit = limit;
  }

  return parsed;
};

export const getSellersList: RequestHandler = catchAsync(async (req, res) => {
  const query = parseSellersListQuery(req.query as Record<string, unknown>);
  const result = await userService.getSellersList(query);

  res.status(200).json({
    success: true,
    data: result,
  });
});
