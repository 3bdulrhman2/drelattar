import React, { useEffect, useState } from 'react';
import { useContent } from '../../context/ContentContext';
import { useLang } from '../../i18n';
import { getCairoTodayString, isDateClosed } from '../../lib/cairoTime';

// Clinic hours (Cairo time), same as the site header: Sat-Thu 1:00 PM to 9:00 PM, Fri 4:00 PM to 10:00 PM.
const HOURS: Record<string, [number, number]> = {
  Sat: [13 * 60, 21 * 60], Sun: [13 * 60, 21 * 60], Mon: [13 * 60, 21 * 60], Tue: [13 * 60, 21 * 60],
  Wed: [13 * 60, 21 * 60], Thu: [13 * 60, 21 * 60], Fri: [16 * 60, 22 * 60],
};

export type PresenceState = { inClinic: boolean; source: 'manual' | 'closed' | 'hours' };

export function computePresence(
  now: Date,
  override?: { mode: 'auto' | 'in' | 'out'; date: string },
  closedToday?: boolean,
): PresenceState {
  const wd = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', weekday: 'short' }).format(now);
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now);
  const mins = Number(p.find((x) => x.type === 'hour')!.value) % 24 * 60 + Number(p.find((x) => x.type === 'minute')!.value);
  const today = getCairoTodayString();
  // A manual choice only counts for the day it was made, so a forgotten toggle never lingers.
  // Booking closed for today (closed date, holiday, closed-today switch or non-working weekday) always wins, even over a manual choice.
  if (closedToday) return { inClinic: false, source: 'closed' };
  if (override && override.mode !== 'auto' && override.date === today) return { inClinic: override.mode === 'in', source: 'manual' };
  const h = HOURS[wd];
  return { inClinic: !!h && mins >= h[0] && mins < h[1], source: 'hours' };
}

export const DoctorPresence: React.FC = () => {
  const { data, isBackendSynced } = useContent();
  const { isEn } = useLang();
  const [now, setNow] = useState(() => new Date());
  // Hidden (nothing rendered, no reserved space) until the real settings have loaded from the database.
  // Once loaded it stays, so a later background refresh never hides it again.
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(id); }, []);
  useEffect(() => { if (isBackendSynced) setLoaded(true); }, [isBackendSynced]);
  useEffect(() => {
    if (!loaded) return;
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setOpen(true)); });
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
  }, [loaded]);
  if (!loaded) return null;
  const st = computePresence(now, (data.visibility as any)?.presence, !!data.bookingSettings && isDateClosed(getCairoTodayString(), data.bookingSettings as any).isClosed);
  return (
    <div
      className="bg-brand-bg"
      style={{ display: 'grid', gridTemplateRows: open ? '1fr' : '0fr', opacity: open ? 1 : 0, transition: 'grid-template-rows 500ms ease, opacity 500ms ease' }}
      data-testid="doctor-presence"
    >
      <div style={{ overflow: 'hidden', minHeight: 0 }}>
        <div className="flex justify-center px-4 pt-3 pb-1" dir="rtl">
          <span className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold border ${st.inClinic ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
            <span className={`w-2.5 h-2.5 rounded-full ${st.inClinic ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
            {st.inClinic ? (isEn ? 'The doctor is in the clinic now' : 'الدكتور في العيادة الآن') : (isEn ? 'The doctor is not in the clinic right now' : 'الدكتور غير موجود بالعيادة حالياً')}
          </span>
        </div>
      </div>
    </div>
  );
};
