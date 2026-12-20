import type { RequestHandler } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import mongoose from 'mongoose';

import env from '../config/env.js';
import AppError from '../errors/AppError.js';

export type UserRole = 'admin' | 'user' | 'seller';
export type SellerStatus = 'pending' | 'approved' | 'rejected' | null;

export interface AuthenticatedUser {
  id: string;
  email?: string;
  role: UserRole;
  sellerStatus: SellerStatus;
  isBanned: boolean;
  isSuspended: boolean;
}

interface UserRecord {
  _id: mongoose.Types.ObjectId;
  email?: string;
  role: UserRole;
  sellerStatus?: SellerStatus;
  isBanned?: boolean;
  isSuspended?: boolean;
}

const JWKS = createRemoteJWKSet(
  new URL(`${env.BETTER_AUTH_URL}/api/auth/jwks`),
);

export const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new AppError(401, 'No token provided');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new AppError(401, 'No token provided');
    }

    let subject: unknown;
    try {
      const { payload } = await jwtVerify(token, JWKS);
      subject = payload.sub;
    } catch {
      throw new AppError(401, 'Invalid or expired token');
    }

    if (
      typeof subject !== 'string' ||
      !mongoose.Types.ObjectId.isValid(subject)
    ) {
      throw new AppError(401, 'Invalid token');
    }

    const user = await mongoose.connection
      .collection<UserRecord>('user')
      .findOne({ _id: new mongoose.Types.ObjectId(subject) });

    if (!user) {
      throw new AppError(401, 'User not found');
    }

    if (user.isBanned) {
      throw new AppError(403, 'Account is banned');
    }

    req.user = {
      id: user._id.toString(),
      email:
        typeof user.email === 'string' && user.email.trim()
          ? user.email.trim()
          : undefined,
      role: user.role,
      sellerStatus: user.sellerStatus ?? null,
      isBanned: Boolean(user.isBanned),
      isSuspended: Boolean(user.isSuspended),
    };

    next();
  } catch (error) {
    next(error);
  }
};

export default authenticate;
