import { Router } from 'express';
import { getPublicCategories, getPopularCategories } from './category.controller.js';

const router = Router();

// Public routes — no authentication or role middleware.
router.get('/popular', getPopularCategories);
router.get('/', getPublicCategories);

export const CategoryRoutes = router;
