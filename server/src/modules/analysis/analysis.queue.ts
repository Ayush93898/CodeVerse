import pLimit from 'p-limit';
import { env } from '../../config/env.js';

export const analysisQueue = pLimit(env.MAX_CONCURRENT_JOBS);
