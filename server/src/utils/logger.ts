const REDACTED_KEYS = ['GROQ_API_KEY', 'GITHUB_TOKEN', 'authorization', 'apiKey', 'token'];

function sanitizeMeta(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (REDACTED_KEYS.some((rk) => key.toLowerCase().includes(rk.toLowerCase()))) {
      clean[key] = '[REDACTED]';
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

export const logger = {
  info(message: string, meta?: Record<string, unknown>) {
    const payload = sanitizeMeta(meta);
    if (payload) {
      console.info(`[INFO] ${message}`, JSON.stringify(payload));
    } else {
      console.info(`[INFO] ${message}`);
    }
  },
  warn(message: string, meta?: Record<string, unknown>) {
    const payload = sanitizeMeta(meta);
    if (payload) {
      console.warn(`[WARN] ${message}`, JSON.stringify(payload));
    } else {
      console.warn(`[WARN] ${message}`);
    }
  },
  error(message: string, meta?: Record<string, unknown>) {
    const payload = sanitizeMeta(meta);
    if (payload) {
      console.error(`[ERROR] ${message}`, JSON.stringify(payload));
    } else {
      console.error(`[ERROR] ${message}`);
    }
  },
};
