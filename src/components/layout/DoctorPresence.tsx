import React, { useEffect, useState } from 'react';
import { useContent } from '../../context/ContentContext';
import { useLang } from '../../i18n';
import { getCairoTodayString } from '../../lib/cairoTime';

// Clinic hours (Cairo time), same as the site header: Sat-Thu 1:00 PM to 9:00 PM, Fri 4:00 PM to 10:00 PM.
const HOURS: Record<string, [number, number]> = {
  Sat: [13 * 60, 21 * 60], Sun: [13 * 60, 21 * 60], Mon: [13 * 60, 21 * 60], Tue: [13 * 60, 21 * 60],
  Wed: [13 * 60, 21 * 60], Thu: [13 * 60, 21 * 60], Fri: [16 * 60, 22 * 60],
};

export type PresenceState = { inClinic: boolean; source: 'manual' | 'closed' | 'hours' | 'gps' };

// GPS updates older than this are ignored and the schedule takes over, so a
// dead phone never leaves the badge stuck on a stale state.
export const GPS_STALE_MS = 3 * 60 * 60 * 1000;

export function computePresence(
  now: Date,
  override?: { mode: 'auto' | 'in' | 'out' | 'gps'; date: string; gps?: { in: boolean; at: string } },
  closedToday?: boolean,
): PresenceState {
  const wd = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', weekday: 'short' }).format(now);
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now);
  const mins = Number(p.find((x) => x.type === 'hour')!.value) % 24 * 60 + Number(p.find((x) => x.type === 'minute')!.value);
  const today = getCairoTodayString();
  // A closed day always wins, in every mode.
  if (closedToday) return { inClinic: false, source: 'closed' };
  // A manual choice only counts for the day it was made, so a forgotten toggle never lingers.
  if (override && (override.mode === 'in' || override.mode === 'out') && override.date === today) return { inClinic: override.mode === 'in', source: 'manual' };
  // GPS mode: trust the flag while it is fresh; otherwise fall back to the schedule.
  if (override && override.mode === 'gps' && override.gps && override.gps.at) {
    const age = now.getTime() - new Date(override.gps.at).getTime();
    if (age >= 0 && age <= GPS_STALE_MS) return { inClinic: !!override.gps.in, source: 'gps' };
  }
  const h = HOURS[wd];
  return { inClinic: !!h && mins >= h[0] && mins < h[1], source: 'hours' };
}

export const DoctorPresence: React.FC = () => {
  const { data } = useContent();
  const { isEn } = useLang();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(id); }, []);
  const st = computePresence(now, (data.visibility as any)?.presence, data.bookingSettings?.isClosedToday);
  return (
    <div className="flex justify-center px-4 pt-3 pb-1 bg-brand-bg" dir="rtl" data-testid="doctor-presence">
      <span className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold border ${st.inClinic ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
        <span className={`w-2.5 h-2.5 rounded-full ${st.inClinic ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
        {st.inClinic ? (isEn ? 'The doctor is in the clinic now' : 'الدكتور في العيادة الآن') : (isEn ? 'The doctor is not in the clinic right now' : 'الدكتور غير موجود بالعيادة حالياً')}
      </span>
    </div>
  );
};
