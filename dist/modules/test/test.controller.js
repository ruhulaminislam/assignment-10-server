import { testService } from './test.service.js';
export const getTest = (req, res) => {
    const result = testService.getTest();
    res.status(200).json(result);
};
