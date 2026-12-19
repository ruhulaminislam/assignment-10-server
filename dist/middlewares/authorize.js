import AppError from '../errors/AppError.js';
const getRequiredRole = (guard) => guard.startsWith('role:') ? guard.slice('role:'.length) : guard;
const isRoleAuthorized = (user, requiredRole) => {
    if (requiredRole === 'seller') {
        return user.role === 'seller' && user.sellerStatus === 'approved';
    }
    return user.role === requiredRole;
};
export const authorize = (...guards) => {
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
