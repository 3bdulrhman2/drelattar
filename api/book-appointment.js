// Public booking intake. Verifies the Turnstile token here, then calls the
// book_appointment database function. The browser never inserts a row itself.
import { verifyTurnstile, clientIp, readBody, callRpc } from './_turnstile.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  const body = readBody(req);
  if (!body) return res.status(400).json({ error: 'bad_request' });

  const check = await verifyTurnstile(body.turnstileToken, clientIp(req));
  if (!check.ok) return res.status(check.status).json({ error: check.error });

  const result = await callRpc('book_appointment', {
    p_request_id: body.requestId,
    p_patient_name: String(body.patientName || '').trim(),
    p_patient_phone: String(body.patientPhone || '').trim(),
    p_date: body.date,
    p_time: body.time,
    p_booking_type: body.bookingType || 'consultation',
  });
  if (!result.ok) {
    return res.status(result.status).json({ error: result.error, code: result.code || '', message: result.message || '' });
  }
  const row = Array.isArray(result.data) ? result.data[0] : result.data;
  if (!row || !row.booking_id) return res.status(502).json({ error: 'no_receipt' });
  return res.status(200).json({ booking_id: row.booking_id, created_at: row.created_at });
}
