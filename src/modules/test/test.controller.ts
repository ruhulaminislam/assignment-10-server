import type { RequestHandler } from 'express';

import { testService } from './test.service.js';

export const getTest: RequestHandler = (req, res) => {
  const result = testService.getTest();
  res.status(200).json(result);
};
