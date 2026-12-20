import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';

const app = createApp();
const HOST = '0.0.0.0';

const server = app.listen(env.PORT, HOST, () => {
  logger.info(`CodeVerse server listening on http://${HOST}:${env.PORT}`, {
    nodeEnv: env.NODE_ENV,
    groqConfigured: Boolean(env.GROQ_API_KEY && env.GROQ_MODEL),
    maxConcurrentJobs: env.MAX_CONCURRENT_JOBS,
    maxStoredJobs: env.MAX_STORED_JOBS,
  });
});

let shuttingDown = false;
function gracefulShutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`Received ${signal}, shutting down gracefully...`);

  const forceExit = setTimeout(() => {
    logger.error('Graceful shutdown timed out, forcing exit');
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  server.close((err) => {
    clearTimeout(forceExit);
    if (err) {
      logger.error('Error closing HTTP server', { error: err.message });
      process.exit(1);
    }
    logger.info('HTTP server closed cleanly');
    process.exit(0);
  });
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
