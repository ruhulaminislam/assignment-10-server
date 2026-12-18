import AppError from '../errors/AppError.js';
const getRequiredRole = (guard) => guard.startsWith('role:') ? guard.slice('role:'.length) : guard;
export const authorize = (guard) => {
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
