import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { updateMyProfile } from './user.controller.js';

const router = Router();

// Static /me route must remain registered before any dynamic /:id routes.
router.patch('/me', authenticate, updateMyProfile);

export const UserRoutes = router;
