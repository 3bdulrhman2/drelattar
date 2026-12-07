// Server-side Cloudflare Turnstile check. Nothing reaches the database unless
// this passes: enabling Turnstile in Supabase settings alone would not verify
// anything, because the browser talks to the API directly.
const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export function clientIp(req) {
  const raw = req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || '';
  return String(raw).split(',')[0].trim();
}

export async function verifyTurnstile(token, remoteIp) {
  const secret = String(process.env.TURNSTILE_SECRET || '').trim();
  if (!secret) return { ok: false, status: 503, error: 'captcha_not_configured' };
  if (!token || typeof token !== 'string' || token.length > 2048) {
    return { ok: false, status: 400, error: 'captcha_missing' };
  }
  const form = new URLSearchParams({ secret, response: token });
  if (remoteIp) form.set('remoteip', remoteIp);
  let data = null;
  try {
    const r = await fetch(VERIFY_URL, { method: 'POST', body: form });
    data = await r.json();
  } catch {
    return { ok: false, status: 502, error: 'captcha_unavailable' };
  }
  if (!data || data.success !== true) return { ok: false, status: 403, error: 'captcha_failed' };
  return { ok: true };
}

// The public intake functions raise these messages themselves. They describe the
// booking rules and never name a table, column or grant, so they are safe to pass on.
export const SAFE_RPC_MESSAGES = new Set([
  'Booking closed',
  'Clinic closed on this date',
  'Outside booking window',
  'Invalid appointment time',
  'Invalid interval',
  'Invalid booking input',
  'Request ID reused with different details',
  'Daily capacity reached',
  'Appointment slot already occupied',
  'Comment rejected',
  'Invalid comment input',
]);

export function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return null; }
  }
  return null;
}

export async function callRpc(fn, args) {
  const url = String(process.env.VITE_SUPABASE_URL || '').trim();
  const anon = String(process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  // The intake functions are not callable by anon once this ships, so the
  // serverless function is the only caller and it uses the server-only key.
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim() || anon;
  if (!url || !key) return { ok: false, status: 503, error: 'not_configured' };
  const r = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const text = await r.text();
  let payload = null;
  try { payload = text ? JSON.parse(text) : null; } catch { payload = null; }
  if (!r.ok) {
    const message = payload && typeof payload.message === 'string' ? payload.message : '';
    const code = payload && typeof payload.code === 'string' ? payload.code : '';
    return {
      ok: false,
      status: 400,
      error: 'rejected',
      code,
      message: SAFE_RPC_MESSAGES.has(message) ? message : '',
    };
  }
  return { ok: true, data: payload };
}
