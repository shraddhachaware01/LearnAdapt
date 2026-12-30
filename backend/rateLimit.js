// Simple in-memory rate limiter (no extra dependencies).
//
// Good enough for the free-tier single instance: counts reset when the
// service restarts/sleeps, and each instance counts separately. That is
// stated honestly — this stops casual abuse, it is not a distributed
// quota system.

function createRateLimiter({ windowMs, max, message }) {
  const hits = new Map(); // key -> { count, resetAt }

  return function rateLimit(req, res, next) {
    const now = Date.now();
    const identity = req.user?._id?.toString() || req.ip || 'unknown';
    const key = `${req.baseUrl || ''}${req.path}:${identity}`;

    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;

    if (entry.count > max) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((entry.resetAt - now) / 1000)
      );
      res.set('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        success: false,
        message:
          message || 'Too many requests. Please try again later.',
      });
    }

    return next();
  };
}

module.exports = { createRateLimiter };
