// Hidden preview copy of the site served at /new (noindex, not linked anywhere).
// The new site is live at the real paths. /new only redirects (vercel.json).
export const PREVIEW_BASE = '';

export const isPreviewPath = (pathname: string): boolean => {
  const p = pathname.toLowerCase();
  return p === '/new' || p.startsWith('/new/');
};

/** New home sections, diet and review pages and the menu item: on everywhere except the English site. */
export const isNewSite = (): boolean =>
  typeof window !== 'undefined' && !/^\/en(\/|$)/i.test(window.location.pathname);

export const isPreviewMode = (): boolean =>
  typeof window !== 'undefined' && isPreviewPath(window.location.pathname);
