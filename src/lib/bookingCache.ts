import { useEffect, useMemo, useRef, useState } from 'react';
import { useSiteContent, useLang } from '../i18n';
import { initialClinicData } from '../data/clinicData';
import { publicContent } from './clinicSecurity';
import type { AppContentState } from '../types';

// Speed-only cache for the public booking form. Nothing here decides whether a
// booking is accepted: the database function still checks every request on submit.
// The cached values are shown first and are always replaced by a fresh read.

const SETTINGS_KEY = 'drelattar_booking_settings_v1_';
const BOOKED_KEY = 'drelattar_booked_slots_v1';
const SETTINGS_MAX_AGE = 7 * 24 * 3600 * 1000;
const BOOKED_MAX_AGE = 6 * 3600 * 1000;

type Slice = Pick<AppContentState, 'doctor' | 'clinic' | 'bookingSettings'>;

const readJson = (key: string): any => {
  try { return typeof localStorage === 'undefined' ? null : JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
};
const writeJson = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage may be disabled */ }
};

const readSettings = (lang: string): Slice | null => {
  const c = readJson(SETTINGS_KEY + lang);
  if (!c || !c.v || Date.now() - c.t > SETTINGS_MAX_AGE || !c.v.bookingSettings) return null;
  return c.v;
};

export const readBooked = (): Record<string, string[]> => {
  const c = readJson(BOOKED_KEY);
  const out: Record<string, string[]> = {};
  if (!c || typeof c !== 'object') return out;
  for (const [date, e] of Object.entries<any>(c)) {
    if (e && Array.isArray(e.v) && Date.now() - e.t < BOOKED_MAX_AGE) out[date] = e.v;
  }
  return out;
};
export const writeBooked = (date: string, times: string[]) => {
  const all = readJson(BOOKED_KEY) || {};
  const now = Date.now();
  for (const k of Object.keys(all)) if (!all[k] || now - all[k].t > BOOKED_MAX_AGE) delete all[k];
  all[date] = { t: now, v: times };
  writeJson(BOOKED_KEY, all);
};

// Reads started by a tiny script in index.html before the app bundle loads.
export const takeEarlyBooked = (date: string): Promise<{ appointment_time: string }[] | null> | null => {
  const e = (typeof window !== 'undefined' ? (window as any).__early : null);
  if (!e || e.date !== date || !e.booked) return null;
  const p = e.booked; e.booked = null;
  return p;
};

/**
 * Same as useSiteContent, but until the live settings arrive the booking form
 * uses the last settings this browser saw (or the early read), so it can render at once.
 */
export const useBookingContent = () => {
  const content = useSiteContent();
  const { lang } = useLang();
  const everSynced = useRef(false);
  if (content.isBackendSynced) everSynced.current = true;
  const [cached] = useState<Slice | null>(() => readSettings(lang));
  const [early, setEarly] = useState<Slice | null>(null);
  const { doctor, clinic, bookingSettings } = content.data;

  useEffect(() => {
    if (content.isBackendSynced) writeJson(SETTINGS_KEY + lang, { t: Date.now(), v: { doctor, clinic, bookingSettings } });
  }, [content.isBackendSynced, lang, doctor, clinic, bookingSettings]);

  useEffect(() => {
    const p = typeof window !== 'undefined' ? (window as any).__early?.settings : null;
    if (cached || lang !== 'ar' || !p) return;
    let alive = true;
    p.then((rows: any) => {
      const c = rows?.[0]?.content;
      if (!alive || !c) return;
      const safe = publicContent(c);
      setEarly({
        doctor: { ...initialClinicData.doctor, ...safe.doctor },
        clinic: { ...initialClinicData.clinic, ...safe.clinic },
        bookingSettings: { ...initialClinicData.bookingSettings, ...safe.bookingSettings },
      } as Slice);
    });
    return () => { alive = false; };
  }, [cached, lang]);

  const fallback = content.isBackendSynced || everSynced.current ? null : (cached || early);
  const data = useMemo<AppContentState>(() => fallback ? {
    ...content.data,
    doctor: { ...content.data.doctor, ...fallback.doctor },
    clinic: { ...content.data.clinic, ...fallback.clinic },
    bookingSettings: { ...content.data.bookingSettings, ...fallback.bookingSettings },
  } : content.data, [content.data, fallback]);
  return { ...content, data, isBackendSynced: content.isBackendSynced || !!fallback };
};
