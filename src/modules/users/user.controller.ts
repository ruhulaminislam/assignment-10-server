import type { RequestHandler } from 'express';
import catchAsync from '../../utils/catchAsync.js';
import AppError from '../../errors/AppError.js';
import { userService } from './user.service.js';
import {
  UPDATABLE_PROFILE_FIELDS,
  type UpdateMyProfilePayload,
} from './user.interface.js';

const hasOwn = (record: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(record, key);

const isUpdatableField = (key: string): boolean =>
  (UPDATABLE_PROFILE_FIELDS as readonly string[]).includes(key);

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
