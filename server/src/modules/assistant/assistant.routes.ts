import { Router } from 'express';
import {
  AskRequestSchema,
  ExplainImpactRequestSchema,
  ExplainRequestSchema,
} from '@codeverse/shared';
import { aiRateLimiter } from '../../middleware/rate-limiter.js';
import { validateBody } from '../../middleware/validate-request.js';
import {
  askRepositoryQuestion,
  explainChangeImpact,
  explainNode,
} from './assistant.service.js';

export const assistantRouter = Router();

assistantRouter.post(
  '/:id/explain',
  aiRateLimiter,
  validateBody(ExplainRequestSchema),
  async (req, res, next) => {
    try {
      const result = await explainNode(req.params.id, req.body.nodeId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

assistantRouter.post(
  '/:id/ask',
  aiRateLimiter,
  validateBody(AskRequestSchema),
  async (req, res, next) => {
    try {
      const result = await askRepositoryQuestion(req.params.id, req.body);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

assistantRouter.post(
  '/:id/impact/explain',
  aiRateLimiter,
  validateBody(ExplainImpactRequestSchema),
  async (req, res, next) => {
    try {
      const result = await explainChangeImpact(req.params.id, req.body);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);
