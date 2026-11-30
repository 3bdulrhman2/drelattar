// Staff-only visitor counts for the admin Overview card.
// Reads Vercel Web Analytics server-side. The token lives only in the Vercel
// environment variable VERCEL_ANALYTICS_TOKEN and never reaches the browser.
const TEAM_ID = 'team_imJ5f1dVLN9duvFe9yROeCWz';
const PROJECT_ID = 'prj_bO3yjD3GsSyuPJ6r9ELC3H6h0KGM';

function cairoMidnight(daysBack) {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' });
  const [y, m, d] = fmt.format(new Date()).split('-').map(Number);
  const base = new Date(Date.UTC(y, m - 1, d - daysBack));
  const day = base.toISOString().slice(0, 10);
  for (const off of ['+02:00', '+03:00']) {
    const t = new Date(`${day}T00:00:00${off}`);
    const hour = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', hour12: false }).format(t);
    if (fmt.format(t) === day && Number(hour) % 24 === 0) return t;
  }
  return new Date(`${day}T00:00:00+02:00`);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, max-age=60');
  if (req.method !== 'GET') return res.status(405).json({ error: 'method' });
  try {
    const supaUrl = (process.env.VITE_SUPABASE_URL || '').trim();
    const anon = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();
    const vercelToken = process.env.VERCEL_ANALYTICS_TOKEN;
    const auth = String(req.headers.authorization || '');
    if (!supaUrl || !anon || !vercelToken) return res.status(500).json({ error: 'not configured' });
    if (!/^Bearer\s+\S+/.test(auth)) return res.status(401).json({ error: 'auth' });

    // 1) Real signed-in user, 2) active clinic staff (same rule the admin login uses).
    const userRes = await fetch(`${supaUrl}/auth/v1/user`, { headers: { apikey: anon, Authorization: auth } });
    if (!userRes.ok) return res.status(401).json({ error: 'auth' });
    const user = await userRes.json();
    if (!user || !user.id) return res.status(401).json({ error: 'auth' });
    const staffRes = await fetch(
      `${supaUrl}/rest/v1/clinic_staff?select=role,is_active&user_id=eq.${encodeURIComponent(user.id)}&is_active=eq.true`,
      { headers: { apikey: anon, Authorization: auth } }
    );
    const staff = staffRes.ok ? await staffRes.json() : [];
    if (!Array.isArray(staff) || !staff[0] || !['admin', 'secretary'].includes(staff[0].role)) {
      return res.status(403).json({ error: 'forbidden' });
    }

    const now = new Date();
    const ranges = {
      today: cairoMidnight(0),
      week: cairoMidnight(6),
      month: cairoMidnight(29),
    };
    const out = {};
    for (const [key, since] of Object.entries(ranges)) {
      const qs = new URLSearchParams({
        teamId: TEAM_ID,
        projectId: PROJECT_ID,
        since: since.toISOString(),
        until: now.toISOString(),
      });
      const r = await fetch(`https://api.vercel.com/v1/query/web-analytics/visits/count?${qs}`, {
        headers: { Authorization: `Bearer ${vercelToken}` },
      });
      if (!r.ok) return res.status(502).json({ error: 'upstream', status: r.status });
      const j = await r.json();
      out[key] = {
        visitors: Number(j?.data?.visitors) || 0,
        pageviews: Number(j?.data?.pageviews) || 0,
        since: j?.query?.since || null,
      };
    }
    return res.status(200).json(out);
  } catch {
    return res.status(500).json({ error: 'failed' });
  }
}
