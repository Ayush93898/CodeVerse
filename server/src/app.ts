import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { corsOptions } from './config/cors.js';
import { env } from './config/env.js';
import { apiRateLimiter } from './middleware/rate-limiter.js';
import { errorHandler } from './middleware/error-handler.js';
import { logger } from './utils/logger.js';
import { repositoryRouter } from './modules/repository/repository.routes.js';
import { analysisRouter } from './modules/analysis/analysis.routes.js';
import { assistantRouter } from './modules/assistant/assistant.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST_DIR = path.resolve(__dirname, '../../client/dist');

export function createApp() {
  const app = express();

  // Required behind Render's reverse proxy so express-rate-limit uses real client IPs
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'"],
          workerSrc: ["'self'", 'blob:'],
        },
      },
    })
  );

  // Request ID & lightweight structured access log (no secrets or bodies logged)
  app.use((req, res, next) => {
    const incomingId = req.header('x-request-id');
    const requestId =
      incomingId && incomingId.length <= 64 ? incomingId : crypto.randomUUID();
    res.setHeader('X-Request-Id', requestId);
    const start = Date.now();
    res.on('finish', () => {
      if (req.path === '/api/health') return;
      logger.info('HTTP request', {
        requestId,
        method: req.method,
        path: req.path,
        status: res.statusCode,
        durationMs: Date.now() - start,
      });
    });
    next();
  });

  app.use('/api', cors(corsOptions));
  app.use(express.json({ limit: '64kb' }));
  app.use('/api', apiRateLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'codeverse-server',
      groqConfigured: Boolean(env.GROQ_API_KEY && env.GROQ_MODEL),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/repositories', repositoryRouter);
  app.use('/api/analyses', analysisRouter);
  app.use('/api/analyses', assistantRouter);

  // Unknown API routes return structured 404 JSON
  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'API route not found',
      },
    });
  });

  // Serve built React frontend on the same origin when client/dist is available
  const indexHtmlPath = path.join(CLIENT_DIST_DIR, 'index.html');
  if (fs.existsSync(indexHtmlPath)) {
    app.use(express.static(CLIENT_DIST_DIR, { maxAge: '1h', index: false }));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(indexHtmlPath);
    });
  } else {
    app.use((_req, res) => {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'API route not found',
        },
      });
    });
  }

  app.use(errorHandler);

  return app;
}
