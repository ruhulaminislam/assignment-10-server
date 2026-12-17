import { Router } from 'express';

import { getTest } from './test.controller.js';

const router = Router();

router.get('/', getTest);

export const TestRoutes = router;
