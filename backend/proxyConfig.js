// Trust-proxy configuration for rate limiting behind Render.
//
// Why: on Render the app sits behind one proxy hop. Without
// `trust proxy`, Express sees the proxy's address as req.ip for every
// visitor, so the per-IP register/login rate limits would be shared
// by ALL users (10 registrations/hour total, not per person).
// Trusting exactly 1 hop makes req.ip the real client address from
// X-Forwarded-For. Trusting more hops (or `true`) would let clients
// spoof their address, so we never do that.
//
// Rules:
// - TRUST_PROXY_HEADERS=true  -> trust 1 hop (explicit opt-in)
// - TRUST_PROXY_HEADERS=false -> trust none (explicit opt-out)
// - TRUST_PROXY_HEADERS=<n>   -> trust n hops (integer, capped at 5)
// - unset + RENDER=true (Render sets this automatically) -> 1 hop
// - unset elsewhere (local dev) -> none, X-Forwarded-For ignored

function parseTrustProxy(env = process.env) {
  const raw = env.TRUST_PROXY_HEADERS;

  if (raw !== undefined && String(raw).trim() !== '') {
    const value = String(raw).trim().toLowerCase();
    if (value === 'true') return 1;
    if (value === 'false') return false;
    const hops = Number.parseInt(value, 10);
    if (Number.isInteger(hops) && hops > 0) return Math.min(hops, 5);
    return false;
  }

  if (env.RENDER === 'true') return 1;
  return false;
}

module.exports = { parseTrustProxy };
