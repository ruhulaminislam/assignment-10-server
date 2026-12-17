import type { TestResponse } from './test.interface.js';

const getTest = (): TestResponse => {
  return {
    success: true,
    message: 'API is working',
  };
};

export const testService = {
  getTest,
};
