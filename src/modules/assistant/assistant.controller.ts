import type { Request, Response } from 'express';
import { assistantService } from './assistant.service.js';
import AppError from '../../errors/AppError.js';
import catchAsync from '../../utils/catchAsync.js';

const chat = catchAsync(async (req: Request, res: Response) => {
  const { message, previousInteractionId } = req.body;

  if (!message || typeof message !== 'string' || message.trim() === '') {
    throw new AppError(400, 'Message is required and must be a non-empty string');
  }

  if (message.length > 2000) {
    throw new AppError(400, 'Message too long (maximum 2000 characters)');
  }

  if (
    previousInteractionId !== undefined &&
    typeof previousInteractionId !== 'string'
  ) {
    throw new AppError(400, 'previousInteractionId must be a string');
  }

  const response = await assistantService.chatWithAssistant({
    message: message.trim(),
    previousInteractionId,
  });

  res.status(200).json({
    success: true,
    data: response,
  });
});

export const assistantController = {
  chat,
};
