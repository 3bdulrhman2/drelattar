// Serves one patient-review image as a real, cacheable image file.
// The images are stored inside the public settings row as data: URIs. The site
// reads them through the clinic_review_image RPC and the browser/CDN caches the
// result, so the settings row itself no longer carries megabytes of base64.
// The "v" query value is a hash of the stored image: when an image is replaced
// in the app, the site gets a new URL and a fresh copy.
export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(405).end();
  }
  const id = String((req.query && req.query.id) || '');
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(400).end();
  }
  try {
    const supaUrl = (process.env.VITE_SUPABASE_URL || '').trim();
    const anon = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();
    if (!supaUrl || !anon) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(500).end();
    }
    const r = await fetch(`${supaUrl}/rest/v1/rpc/clinic_review_image`, {
      method: 'POST',
      headers: { apikey: anon, Authorization: `Bearer ${anon}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_id: id }),
    });
    const uri = r.ok ? await r.json() : null;
    const m = typeof uri === 'string' && /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/.exec(uri);
    if (!m) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(404).end();
    }
    const bytes = Buffer.from(m[2].replace(/\s+/g, ''), 'base64');
    res.setHeader('Content-Type', m[1]);
    res.setHeader('Content-Length', String(bytes.length));
    res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(200).end(req.method === 'HEAD' ? undefined : bytes);
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).end();
  }
}
