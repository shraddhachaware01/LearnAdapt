// Run from backend/: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const { createRateLimiter } = require('../rateLimit');

function fakeExchange(ip = '203.0.113.1') {
  const req = { ip, path: '/api/auth/register', baseUrl: '' };
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    set(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  return { req, res };
}

test('allows requests up to the limit, then returns 429', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, max: 3 });
  let nextCalls = 0;
  const next = () => {
    nextCalls += 1;
  };

  for (let i = 0; i < 3; i++) {
    const { req, res } = fakeExchange();
    limiter(req, res, next);
    assert.equal(res.statusCode, 200);
  }
  assert.equal(nextCalls, 3);

  const { req, res } = fakeExchange();
  limiter(req, res, next);
  assert.equal(res.statusCode, 429);
  assert.equal(res.body.success, false);
  assert.ok(Number(res.headers['Retry-After']) > 0);
  assert.equal(nextCalls, 3, 'blocked request must not reach handler');
});

test('different IPs are counted separately', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, max: 1 });
  const next = () => {};

  let ex = fakeExchange('203.0.113.1');
  limiter(ex.req, ex.res, next);
  assert.equal(ex.res.statusCode, 200);

  ex = fakeExchange('203.0.113.2');
  limiter(ex.req, ex.res, next);
  assert.equal(ex.res.statusCode, 200);
});
