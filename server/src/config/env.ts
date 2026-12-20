import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  PORT: Number(process.env.PORT || 5000),
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  GROQ_API_KEY: process.env.GROQ_API_KEY || '',
  GROQ_MODEL: process.env.GROQ_MODEL || '',
  GITHUB_TOKEN: process.env.GITHUB_TOKEN || '',
  NODE_ENV: process.env.NODE_ENV || 'development',

  // Resource limits for repository analysis (tuned safely for single Render Free instance)
  MAX_ANALYZED_FILES: Number(process.env.MAX_ANALYZED_FILES || 500),
  MAX_FILE_SIZE_BYTES: Number(process.env.MAX_FILE_SIZE_BYTES || 256 * 1024), // 256 KB
  MAX_TOTAL_SOURCE_BYTES: Number(process.env.MAX_TOTAL_SOURCE_BYTES || 8 * 1024 * 1024), // 8 MB
  DOWNLOAD_CONCURRENCY: Number(process.env.DOWNLOAD_CONCURRENCY || 6),
  ANALYSIS_TIMEOUT_MS: Number(process.env.ANALYSIS_TIMEOUT_MS || 90_000),
  ANALYSIS_TTL_MS: Number(process.env.ANALYSIS_TTL_MS || 20 * 60 * 1000), // 20 mins
  MAX_CONCURRENT_JOBS: Number(process.env.MAX_CONCURRENT_JOBS || 2),
  MAX_STORED_JOBS: Number(process.env.MAX_STORED_JOBS || 12),
};
