// Middleware: request logging, rate limiting, centralized error handling.

import rateLimit from 'express-rate-limit';

export function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';
    console[level](
      `[req] ${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)}ms ${req.ip || '-'}`,
    );
  });
  next();
}

const defaultLimit = Number(process.env.RATE_LIMIT_DEFAULT) || 120;
const strictLimit = Number(process.env.RATE_LIMIT_STRICT) || 20;

const defaultLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: defaultLimit,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many requests, please slow down' },
});

const strictLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: strictLimit,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again in a minute' },
});

export { defaultLimiter, strictLimiter };

export function notFound(_req, res) {
  res.status(404).json({ error: 'Not found' });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  console.error('[error]', err?.message || err);
  res.status(500).json({ error: 'Internal server error' });
}
