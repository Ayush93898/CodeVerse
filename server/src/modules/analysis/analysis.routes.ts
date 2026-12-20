import { Router } from 'express';
import { ImpactRequestSchema } from '@codeverse/shared';
import {
  getAnalysisFlows,
  getAnalysisGraph,
  getAnalysisStatus,
  getFileDetails,
} from './analysis.service.js';
import { getOrGenerateOverview } from '../assistant/assistant.service.js';
import { buildOnboardingBundle } from '../graph/onboarding.builder.js';
import { computeChangeImpact } from '../graph/impact.engine.js';
import { validateBody } from '../../middleware/validate-request.js';
import { aiRateLimiter } from '../../middleware/rate-limiter.js';
import { analysisStore } from './analysis.store.js';

export const analysisRouter = Router();

analysisRouter.get('/:id', (req, res, next) => {
  try {
    res.json(getAnalysisStatus(req.params.id));
  } catch (err) {
    next(err);
  }
});

analysisRouter.get('/:id/graph', (req, res, next) => {
  try {
    res.json(getAnalysisGraph(req.params.id));
  } catch (err) {
    next(err);
  }
});

analysisRouter.get('/:id/summary', aiRateLimiter, async (req, res, next) => {
  try {
    const graph = getAnalysisGraph(req.params.id);
    const job = analysisStore.get(req.params.id);
    const { overview, generatedByAi } = await getOrGenerateOverview(req.params.id);
    const onboarding = buildOnboardingBundle(job);
    res.json({
      analysisId: req.params.id,
      repository: graph.repository,
      statistics: graph.statistics,
      overview,
      overviewGeneratedByAi: generatedByAi,
      ...onboarding,
    });
  } catch (err) {
    next(err);
  }
});

analysisRouter.get('/:id/files/:nodeId', (req, res, next) => {
  try {
    res.json(getFileDetails(req.params.id, req.params.nodeId));
  } catch (err) {
    next(err);
  }
});

analysisRouter.get('/:id/flows', (req, res, next) => {
  try {
    res.json(getAnalysisFlows(req.params.id));
  } catch (err) {
    next(err);
  }
});

analysisRouter.post(
  '/:id/impact',
  validateBody(ImpactRequestSchema),
  (req, res, next) => {
    try {
      const graph = getAnalysisGraph(req.params.id);
      const result = computeChangeImpact(
        graph,
        req.body.nodeId,
        req.body.maxDepth,
        req.body.relationshipTypes
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);
