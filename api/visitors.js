// Staff-only visitor counts for the admin Overview card.
// Reads Vercel Web Analytics server-side. The token lives only in the Vercel
// environment variable VERCEL_ANALYTICS_TOKEN and never reaches the browser.
const TEAM_ID = 'team_imJ5f1dVLN9duvFe9yROeCWz';
const PROJECT_ID = 'prj_bO3yjD3GsSyuPJ6r9ELC3H6h0KGM';

function cairoDate(daysBack) {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' });
  const [y, m, d] = fmt.format(new Date()).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - daysBack)).toISOString().slice(0, 10);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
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

    // One daily query for the last 30 days. Week and month are sums of daily unique visitors.
    const qs = new URLSearchParams({
      teamId: TEAM_ID,
      projectId: PROJECT_ID,
      since: cairoDate(29),
      until: cairoDate(0),
      by: 'day',
    });
    const r = await fetch(`https://api.vercel.com/v1/query/web-analytics/visits/aggregate?${qs}`, {
      headers: { Authorization: `Bearer ${vercelToken}` },
    });
    if (!r.ok) return res.status(502).json({ error: 'upstream', status: r.status });
    const j = await r.json();
    const rows = (Array.isArray(j?.data) ? j.data : []).map((x) => ({
      day: String(x.timestamp || '').slice(0, 10),
      visitors: Number(x.visitors) || 0,
      pageviews: Number(x.pageviews) || 0,
    }));
    const sum = (from) =>
      rows.filter((x) => x.day >= from).reduce(
        (a, x) => ({ visitors: a.visitors + x.visitors, pageviews: a.pageviews + x.pageviews }),
        { visitors: 0, pageviews: 0 }
      );
    const out = { today: sum(cairoDate(0)), week: sum(cairoDate(6)), month: sum(cairoDate(29)) };
    return res.status(200).json(out);
  } catch {
    return res.status(500).json({ error: 'failed' });
  }
}
