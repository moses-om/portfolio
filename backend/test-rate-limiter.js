const assert = require('assert');
const { createRateLimiter } = require('./utils/rateLimiter');

function createResponse() {
  return {
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

function runRequest(limiter, ip) {
  const res = createResponse();
  let nextCalled = false;
  limiter({ ip, socket: {} }, res, () => {
    nextCalled = true;
  });
  return { res, nextCalled };
}

let nowMs = 0;
const limiter = createRateLimiter({
  windowMs: 1000,
  maxRequests: 2,
  maxTrackedIps: 2,
  now: () => nowMs,
  message: 'Too many test requests.'
});

assert.strictEqual(runRequest(limiter, '192.0.2.1').nextCalled, true);
assert.strictEqual(runRequest(limiter, '192.0.2.1').nextCalled, true);
const rateLimited = runRequest(limiter, '192.0.2.1');
assert.strictEqual(rateLimited.nextCalled, false);
assert.strictEqual(rateLimited.res.statusCode, 429);
assert.strictEqual(rateLimited.res.body.error, 'Too many test requests.');
console.log('[PASS] existing sliding-window limit still returns 429');

assert.strictEqual(runRequest(limiter, '192.0.2.2').nextCalled, true);
const atCapacity = runRequest(limiter, '192.0.2.3');
assert.strictEqual(atCapacity.nextCalled, false);
assert.strictEqual(atCapacity.res.statusCode, 503);
assert.strictEqual(atCapacity.res.headers['Retry-After'], 1);
assert.match(atCapacity.res.body.error, /capacity reached/i);
console.log('[PASS] new clients are rejected explicitly at the tracking cap');

nowMs = 1000;
const afterExpiry = runRequest(limiter, '192.0.2.3');
assert.strictEqual(afterExpiry.nextCalled, true);
console.log('[PASS] expired client entries are pruned when capacity is reached');

console.log('SUMMARY: 3 / 3 rate limiter tests passed');
