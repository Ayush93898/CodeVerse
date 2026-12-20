import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { analysisStore } from '../modules/analysis/analysis.store.js';

const app = createApp();

describe('CodeVerse REST API Integration', () => {
  beforeEach(() => {
    analysisStore.clear();
  });

  it('GET /api/health returns service status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('codeverse-server');
  });

  it('POST /api/repositories/analyze rejects invalid URLs with 400', async () => {
    const res = await request(app)
      .post('/api/repositories/analyze')
      .send({ repositoryUrl: 'https://gitlab.com/foo/bar' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/analyses/:id returns 404 for unknown or expired analysis IDs', async () => {
    const res = await request(app).get('/api/analyses/nonexistent-id');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ANALYSIS_NOT_FOUND');
  });

  it('runs demo analysis end-to-end and returns graph, summary, file details, and flows', async () => {
    const demoRes = await request(app).post('/api/repositories/demo');
    expect(demoRes.status).toBe(202);
    expect(demoRes.body.analysisId).toMatch(/^demo-/);

    const id = demoRes.body.analysisId;

    const statusRes = await request(app).get(`/api/analyses/${id}`);
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.status).toBe('completed');
    expect(statusRes.body.progress).toBe(100);

    const graphRes = await request(app).get(`/api/analyses/${id}/graph`);
    expect(graphRes.status).toBe(200);
    expect(graphRes.body.repository.isDemo).toBe(true);
    expect(graphRes.body.nodes.length).toBeGreaterThan(10);

    const summaryRes = await request(app).get(`/api/analyses/${id}/summary`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.statistics.analyzedFiles).toBe(14);

    const fileNode = graphRes.body.nodes.find(
      (n: { path: string }) => n.path === 'src/services/auth.service.ts'
    );
    expect(fileNode).toBeDefined();

    const fileRes = await request(app).get(
      `/api/analyses/${id}/files/${encodeURIComponent(fileNode.id)}`
    );
    expect(fileRes.status).toBe(200);
    expect(fileRes.body.sourceCode).toContain('loginUser');
    expect(fileRes.body.incomingDependencies.length).toBeGreaterThan(0);

    const flowsRes = await request(app).get(`/api/analyses/${id}/flows`);
    expect(flowsRes.status).toBe(200);
    expect(flowsRes.body.label).toBe('Static analysis · inferred flow');
    expect(flowsRes.body.flows.length).toBeGreaterThan(0);
  });

  it('returns clear configuration error when GROQ_API_KEY is not set', async () => {
    const demoRes = await request(app).post('/api/repositories/demo');
    const id = demoRes.body.analysisId;

    const askRes = await request(app)
      .post(`/api/analyses/${id}/ask`)
      .send({ question: 'How does authentication work?' });

    // If no GROQ_API_KEY in test environment, expect 503 GROQ_KEY_MISSING
    if (!process.env.GROQ_API_KEY) {
      expect(askRes.status).toBe(503);
      expect(askRes.body.error.code).toBe('GROQ_KEY_MISSING');
    } else {
      expect(askRes.status).toBe(200);
    }
  });
});
