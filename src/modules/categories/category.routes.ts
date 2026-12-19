import { Router } from 'express';
import { getPublicCategories, getPopularCategories, createCategory, updateCategory, deleteCategory } from './category.controller.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authenticateOptional } from '../../middlewares/authenticateOptional.js';
import { authorize } from '../../middlewares/authorize.js';

const router = Router();

// Public routes — no authentication or role middleware.
router.get('/popular', getPopularCategories);

// Optional authentication route - works for both authenticated and unauthenticated users
// Admin users get all categories, others get only active categories
router.get('/', authenticateOptional, getPublicCategories);

// Protected routes — Admin only
router.post('/', authenticate, authorize('role:admin'), createCategory);
router.patch('/:id', authenticate, authorize('role:admin'), updateCategory);
router.delete('/:id', authenticate, authorize('role:admin'), deleteCategory);

export const CategoryRoutes = router;
