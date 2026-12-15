function createRateLimiter({
  windowMs,
  maxRequests,
  message,
  maxTrackedIps = 10000,
  now = Date.now
}) {
  const hits = new Map();

  function pruneExpired(nowMs) {
    for (const [ip, timestamps] of hits.entries()) {
      const valid = timestamps.filter(timestamp => nowMs - timestamp < windowMs);
      if (valid.length === 0) hits.delete(ip);
      else hits.set(ip, valid);
    }
  }

  const timer = setInterval(() => pruneExpired(now()), 60000);
  timer.unref();

  return (req, res, next) => {
    const nowMs = now();
    const clientKey = req.ip || req.socket.remoteAddress || 'unknown';
    let timestamps = hits.get(clientKey);

    if (!timestamps) {
      if (hits.size >= maxTrackedIps) {
        pruneExpired(nowMs);
        if (hits.size >= maxTrackedIps) {
          const retryAfterSec = Math.max(1, Math.ceil(windowMs / 1000));
          res.setHeader('Retry-After', retryAfterSec);
          return res.status(503).json({
            success: false,
            error: 'Rate limiter capacity reached. Please retry shortly.',
            retryAfter: retryAfterSec
          });
        }
      }
      timestamps = [];
    } else {
      timestamps = timestamps.filter(timestamp => nowMs - timestamp < windowMs);
    }

    if (timestamps.length >= maxRequests) {
      const oldest = timestamps[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
      res.setHeader('Retry-After', retryAfterSec);
      return res.status(429).json({
        success: false,
        error: message || 'Too many requests. Please try again later.',
        retryAfter: retryAfterSec
      });
    }

    timestamps.push(nowMs);
    hits.set(clientKey, timestamps);
    return next();
  };
}

module.exports = { createRateLimiter };
