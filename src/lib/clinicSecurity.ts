import type { AppContentState, BookingAppointment } from '../types';

// This is a public document. Never add credentials, staff records or bookings here.
export const PUBLIC_CONTENT_KEYS = [
  'doctor', 'clinic', 'services', 'equipment', 'faq', 'social', 'bookingSettings',
  'visibility', 'googlePlacesApiKey', 'googlePlaceId', 'socialReviewImages',
] as const;
export function publicContent(value: Partial<AppContentState>): Partial<AppContentState> {
  return Object.fromEntries(PUBLIC_CONTENT_KEYS.filter(k => value[k] !== undefined)
    .map(k => [k, structuredClone(value[k])])) as Partial<AppContentState>;
}
export function assertBackendTarget(mode: string, url: string): void {
  if (mode !== 'isolated' || !url) return;
  const parsed = new URL(url);
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname)) {
    throw new Error('ISOLATION_GUARD: isolated builds refuse non-loopback backends');
  }
}
export interface BookingReceipt { id: string; createdAt: string; status: 'pending' }
export type BookingInput = Omit<BookingAppointment, 'id' | 'createdAt' | 'status'>;
export interface RpcClient { rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{data: any; error: any}> }
const UNCERTAIN_BOOKING_MESSAGE = 'لم نتأكد من حفظ الطلب. أعد المحاولة بنفس البيانات باستخدام هذه الصفحة.';
const VALIDATION_MESSAGES: Record<string, string> = {
  'Booking closed': 'الحجز الإلكتروني مغلق حالياً. لم يتم حفظ الطلب.',
  'Clinic closed on this date': 'هذا اليوم غير متاح للحجز حسب إعدادات العيادة. لم يتم حفظ الطلب.',
  'Outside booking window': 'الموعد خارج فترة الحجز المتاحة أو أقرب من المهلة المطلوبة قبل الموعد. لم يتم حفظ الطلب.',
  'Invalid appointment time': 'هذا التوقيت غير متاح حسب مواعيد العيادة وفاصل الحجز. لم يتم حفظ الطلب.',
  'Invalid interval': 'تعذر الحجز بسبب إعداد فاصل المواعيد. يرجى التواصل مع العيادة.',
  'Invalid booking input': 'راجع الاسم ورقم الموبايل والموعد. لم يتم حفظ الطلب.',
  'Request ID reused with different details': 'هذا الطلب مرتبط ببيانات سابقة. راجع العيادة للتحقق قبل إنشاء طلب مختلف.',
};
export async function persistBooking(client: RpcClient | null, input: BookingInput, requestId: string, turnstileToken = ''): Promise<BookingReceipt> {
  if (!client) throw new Error('الحجز الإلكتروني غير متصل حالياً. لم يتم حفظ الطلب.');
  // Production goes through the serverless intake, which verifies the captcha
  // before anything is written. `vite dev` has no /api, so it keeps using the RPC.
  if (!import.meta.env.DEV) {
    let res: Response;
    try {
      res = await fetch('/api/book-appointment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId, turnstileToken,
          patientName: input.patientName.trim(), patientPhone: input.patientPhone.trim(),
          date: input.appointmentDate, time: input.appointmentTime,
          bookingType: input.bookingType || 'consultation',
        }),
      });
    } catch { throw new Error(UNCERTAIN_BOOKING_MESSAGE); }
    let payload: any = null;
    try { payload = await res.json(); } catch { payload = null; }
    if (!res.ok || !payload || !payload.booking_id) {
      const err = String(payload?.error || '');
      const message = String(payload?.message || '');
      const code = String(payload?.code || '');
      if (err === 'captcha_missing' || err === 'captcha_failed') throw new Error('تعذر التحقق من أنك إنسان. أعد تحميل الصفحة وحاول تاني.');
      if (err === 'captcha_not_configured' || err === 'not_configured' || err === 'captcha_unavailable') throw new Error('الحجز الإلكتروني غير متاح حالياً. حاول بعد قليل أو اتصل بالعيادة.');
      if (message && VALIDATION_MESSAGES[message]) throw new Error(VALIDATION_MESSAGES[message]);
      if (code === '23505') throw new Error('هذا الموعد حُجز للتو أو اكتمل عدد حجوزات اليوم. اختر موعداً آخر.');
      throw new Error(UNCERTAIN_BOOKING_MESSAGE);
    }
    const receipt = { booking_id: String(payload.booking_id), created_at: String(payload.created_at || '') };
    let shownId: string = receipt.booking_id;
    try {
      const looked = await client.rpc('get_booking_no', { p_id: receipt.booking_id });
      const n = Array.isArray(looked?.data) ? looked.data[0] : looked?.data;
      if (typeof n === 'number' && n >= 100000 && n <= 999999) shownId = String(n);
    } catch { /* the long id still identifies the booking */ }
    return { id: shownId, createdAt: receipt.created_at, status: 'pending' };
  }
  let result: {data: any; error: any};
  try { result = await client.rpc('book_appointment', {
    p_request_id: requestId, p_patient_name: input.patientName.trim(),
    p_patient_phone: input.patientPhone.trim(), p_date: input.appointmentDate,
    p_time: input.appointmentTime, p_booking_type: input.bookingType || 'consultation',
  }); } catch { throw new Error(UNCERTAIN_BOOKING_MESSAGE); }
  const {data, error} = result;
  if (error) {
    if (error.code === '22023') {
      throw new Error(VALIDATION_MESSAGES[error.message] || 'رفض الخادم بيانات هذه المحاولة. راجع البيانات وإعدادات الحجز.');
    }
    if (error.code === '23505' && error.message === 'Daily capacity reached') {
      throw new Error('اكتمل عدد الحجوزات المتاح لهذا اليوم. لم يتم حفظ الطلب.');
    }
    if (error.code === '23505' && error.message === 'Appointment slot already occupied') {
      throw new Error('هذا الموعد حُجز للتو. اختر موعداً آخر.');
    }
    throw new Error(UNCERTAIN_BOOKING_MESSAGE);
  }
  const receipt = Array.isArray(data) ? data[0] : data;
  if (!receipt?.booking_id || !receipt?.created_at) throw new Error('لم يصل تأكيد حفظ الطلب. أعد المحاولة بنفس البيانات.');
  // Show the short 6-digit booking number; fall back to the long id if the lookup fails.
  let shownId: string = receipt.booking_id;
  try {
    const looked = await client.rpc('get_booking_no', { p_id: receipt.booking_id });
    const n = Array.isArray(looked?.data) ? looked.data[0] : looked?.data;
    if (typeof n === 'number' && n >= 100000 && n <= 999999) shownId = String(n);
  } catch { /* keep the long id */ }
  return { id: shownId, createdAt: receipt.created_at, status: 'pending' };
}
