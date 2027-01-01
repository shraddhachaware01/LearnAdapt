// Run from backend/: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseTrustProxy } = require('../proxyConfig');

test('local dev default: trust no proxy, forwarded headers ignored', () => {
  assert.equal(parseTrustProxy({}), false);
});

test('on Render (RENDER=true) trust exactly one proxy hop', () => {
  assert.equal(parseTrustProxy({ RENDER: 'true' }), 1);
});

test('explicit TRUST_PROXY_HEADERS=true trusts one hop anywhere', () => {
  assert.equal(parseTrustProxy({ TRUST_PROXY_HEADERS: 'true' }), 1);
});

test('explicit false overrides Render auto-detection', () => {
  assert.equal(
    parseTrustProxy({ TRUST_PROXY_HEADERS: 'false', RENDER: 'true' }),
    false
  );
});

test('numeric value sets hop count, capped, garbage means none', () => {
  assert.equal(parseTrustProxy({ TRUST_PROXY_HEADERS: '2' }), 2);
  assert.equal(parseTrustProxy({ TRUST_PROXY_HEADERS: '99' }), 5);
  assert.equal(parseTrustProxy({ TRUST_PROXY_HEADERS: 'yes-please' }), false);
  assert.equal(parseTrustProxy({ TRUST_PROXY_HEADERS: '0' }), false);
});
