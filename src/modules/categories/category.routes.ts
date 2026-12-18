import { Router } from 'express';
import { getPublicCategories } from './category.controller.js';

const router = Router();

// Public route — no authentication or role middleware.
router.get('/', getPublicCategories);

export const CategoryRoutes = router;
