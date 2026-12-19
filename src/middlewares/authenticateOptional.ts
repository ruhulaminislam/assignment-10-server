import type { RequestHandler } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import mongoose from 'mongoose';

import env from '../config/env.js';
import type { AuthenticatedUser, UserRole, SellerStatus } from './authenticate.js';

interface UserRecord {
  _id: mongoose.Types.ObjectId;
  role: UserRole;
  sellerStatus?: SellerStatus;
  isBanned?: boolean;
  isSuspended?: boolean;
}

const JWKS = createRemoteJWKSet(
  new URL(`${env.BETTER_AUTH_URL}/api/auth/jwks`),
);

/**
 * Optional authentication middleware
 * Attempts to authenticate the user if a token is provided
 * Does not throw errors if authentication fails - simply continues without setting req.user
 * This allows endpoints to work for both authenticated and unauthenticated users
 */
export const authenticateOptional: RequestHandler = async (req, _res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    // If no authorization header, continue without authentication
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next();
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next();
      return;
    }

    // Attempt to verify the token
    let subject: unknown;
    try {
      const { payload } = await jwtVerify(token, JWKS);
      subject = payload.sub;
    } catch {
      // Invalid token - continue without authentication
      next();
      return;
    }

    if (
      typeof subject !== 'string' ||
      !mongoose.Types.ObjectId.isValid(subject)
    ) {
      // Invalid subject - continue without authentication
      next();
      return;
    }

    // Look up the user
    const user = await mongoose.connection
      .collection<UserRecord>('user')
      .findOne({ _id: new mongoose.Types.ObjectId(subject) });

    if (!user) {
      // User not found - continue without authentication
      next();
      return;
    }

    // User found - attach to request
    // Note: We don't check isBanned here because this is optional auth
    // The endpoint can decide how to handle banned users
    req.user = {
      id: user._id.toString(),
      role: user.role,
      sellerStatus: user.sellerStatus ?? null,
      isBanned: Boolean(user.isBanned),
      isSuspended: Boolean(user.isSuspended),
    };

    next();
  } catch (error) {
    // On any unexpected error, continue without authentication
    // This ensures the endpoint remains accessible to unauthenticated users
    next();
  }
};

export default authenticateOptional;
