import type { RequestHandler } from 'express';

import AppError from '../errors/AppError.js';
import type { AuthenticatedUser, UserRole } from './authenticate.js';

type RoleGuard = UserRole | `role:${UserRole}`;

const getRequiredRole = (guard: RoleGuard): UserRole =>
  guard.startsWith('role:') ? (guard.slice('role:'.length) as UserRole) : (guard as UserRole);

const isRoleAuthorized = (
  user: AuthenticatedUser,
  requiredRole: UserRole,
): boolean => {
  if (requiredRole === 'seller') {
    return user.role === 'seller' && user.sellerStatus === 'approved';
  }
  return user.role === requiredRole;
};

export const authorize = (...guards: RoleGuard[]): RequestHandler => {
  const requiredRoles = guards.map(getRequiredRole);

  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Not authenticated'));
    }

    const user = req.user;
    if (requiredRoles.some((role) => isRoleAuthorized(user, role))) {
      return next();
    }

    if (requiredRoles.length === 1 && requiredRoles[0] === 'seller') {
      return next(new AppError(403, 'Seller account not approved'));
    }

    return next(new AppError(403, 'Access denied'));
  };
};

export default authorize;
