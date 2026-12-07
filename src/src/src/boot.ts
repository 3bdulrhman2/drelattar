// Runs before the app bundle. Kept in its own file so the page needs no inline
// scripts and the Content-Security-Policy can stay free of 'unsafe-inline'.
// Speed only: the database still validates every booking.

// Vercel Web Analytics: anonymous visitor counts, no cookies. Skips /admin and /new.
declare global {
  interface Window {
    va?: (...args: unknown[]) => void;
    vaq?: unknown[];
    __early?: { settings?: Promise<unknown>; date?: string; booked?: Promise<unknown> };
  }
}

window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
window.va('beforeSend', function (ev: { url: string }) {
  try {
    const u = new URL(ev.url);
    if (/^\/(admin|new)(\/|$)/i.test(u.pathname) || /admin/i.test(u.hash)) return null;
  } catch { /* keep the event */ }
  return ev;
});

// Starts the public reads before the app bundle loads, so the booking form can
// render sooner. Falls back to the plain table read if the function is missing.
(function () {
  try {
    if (/^\/admin/.test(location.pathname)) return;
    const u = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
    const k = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
    if (u.indexOf('https://') !== 0 || k.length < 20) return;
    const h = { apikey: k, Authorization: 'Bearer ' + k };
    const e: NonNullable<Window['__early']> = (window.__early = {});
    e.settings = fetch(u + '/rest/v1/rpc/clinic_public_content', {
      method: 'POST',
      headers: { apikey: k, Authorization: 'Bearer ' + k, 'Content-Type': 'application/json' },
      body: '{}',
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (c) {
        if (c && typeof c === 'object') return [{ content: c }];
        return fetch(u + '/rest/v1/clinic_settings?select=content&key=eq.main_settings', { headers: h })
          .then(function (r) { return r.ok ? r.json() : null; });
      })
      .catch(function () { return null; });
    e.date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
    e.booked = fetch(u + '/rest/v1/rpc/get_booked_slots', {
      method: 'POST',
      headers: { apikey: k, Authorization: 'Bearer ' + k, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_date: e.date }),
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  } catch { /* early reads are an optimisation only */ }
})();

export {};
