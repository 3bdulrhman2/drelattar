// Cloudflare Turnstile widget. The token it produces is only useful to the
// server: /api/book-appointment and /api/patient-comment verify it before any
// row is written, so a script that skips the widget gets nothing.
import { useEffect, useRef } from 'react';

export const TURNSTILE_SITE_KEY = String(import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim();
export const isTurnstileConfigured = TURNSTILE_SITE_KEY.length > 10;

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
};
declare global {
  interface Window { turnstile?: TurnstileApi }
}

let loader: Promise<TurnstileApi | null> | null = null;

export function loadTurnstile(): Promise<TurnstileApi | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (loader) return loader;
  loader = new Promise<TurnstileApi | null>((resolve) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.defer = true;
    s.onload = () => resolve(window.turnstile || null);
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });
  return loader;
}

interface Props {
  onToken: (token: string) => void;
  onExpire?: () => void;
  className?: string;
}

export function TurnstileWidget({ onToken, onExpire, className }: Props) {
  const host = useRef<HTMLDivElement | null>(null);
  const widgetId = useRef<string>('');

  useEffect(() => {
    let cancelled = false;
    if (!isTurnstileConfigured) return;
    loadTurnstile().then((api) => {
      if (cancelled || !api || !host.current) return;
      widgetId.current = api.render(host.current, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: 'light',
        language: 'ar',
        callback: (token: string) => onToken(token),
        'expired-callback': () => { onToken(''); if (onExpire) onExpire(); },
        'error-callback': () => { onToken(''); },
      });
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!isTurnstileConfigured) return null;
  return <div ref={host} className={className} />;
}
