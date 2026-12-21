import { Router } from 'express';
import { assistantController } from './assistant.controller.js';

const router = Router();

router.post('/chat', assistantController.chat);

export const AssistantRoutes = router;
