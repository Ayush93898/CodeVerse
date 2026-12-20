import { Router } from 'express';
import { AnalyzeRepositoryRequestSchema } from '@codeverse/shared';
import { analyzeRateLimiter } from '../../middleware/rate-limiter.js';
import { validateBody } from '../../middleware/validate-request.js';
import {
  startDemoAnalysis,
  startRepositoryAnalysis,
} from '../analysis/analysis.service.js';

export const repositoryRouter = Router();

repositoryRouter.post(
  '/analyze',
  analyzeRateLimiter,
  validateBody(AnalyzeRepositoryRequestSchema),
  async (req, res, next) => {
    try {
      const result = await startRepositoryAnalysis(req.body.repositoryUrl);
      res.status(202).json(result);
    } catch (err) {
      next(err);
    }
  }
);

repositoryRouter.post('/demo', analyzeRateLimiter, (_req, res, next) => {
  try {
    const result = startDemoAnalysis();
    res.status(202).json(result);
  } catch (err) {
    next(err);
  }
});
