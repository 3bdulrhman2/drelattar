// Public comment intake. Verifies the Turnstile token here, then calls the
// submit_patient_comment database function. Comments still need staff approval.
import { verifyTurnstile, clientIp, readBody, callRpc } from './_turnstile.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  const body = readBody(req);
  if (!body) return res.status(400).json({ error: 'bad_request' });

  const check = await verifyTurnstile(body.turnstileToken, clientIp(req));
  if (!check.ok) return res.status(check.status).json({ error: check.error });

  const rating = Number(body.rating);
  const result = await callRpc('submit_patient_comment', {
    p_request_id: body.requestId,
    p_name: String(body.name || '').trim(),
    p_comment: String(body.comment || '').trim(),
    p_rating: Number.isFinite(rating) && rating >= 1 && rating <= 5 ? Math.round(rating) : 5,
  });
  if (!result.ok) {
    return res.status(result.status).json({ error: result.error, code: result.code || '', message: result.message || '' });
  }
  return res.status(200).json({ ok: true });
}
