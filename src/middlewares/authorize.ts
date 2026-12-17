import type { RequestHandler } from 'express';

import AppError from '../errors/AppError.js';
import type { UserRole } from './authenticate.js';

type RoleGuard = UserRole | `role:${UserRole}`;

const getRequiredRole = (guard: RoleGuard): UserRole =>
  guard.startsWith('role:') ? (guard.slice('role:'.length) as UserRole) : (guard as UserRole);

export const authorize = (guard: RoleGuard): RequestHandler => {
  const requiredRole = getRequiredRole(guard);

  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Not authenticated'));
    }

    if (requiredRole === 'seller') {
      if (req.user.role !== 'seller' || req.user.sellerStatus !== 'approved') {
        return next(new AppError(403, 'Seller account not approved'));
      }
      return next();
    }

    if (req.user.role !== requiredRole) {
      return next(new AppError(403, 'Access denied'));
    }

    next();
  };
};

export default authorize;
