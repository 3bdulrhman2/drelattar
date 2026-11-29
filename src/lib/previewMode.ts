// Hidden preview copy of the site served at /new (noindex, not linked anywhere).
export const PREVIEW_BASE = '/new';

export const isPreviewPath = (pathname: string): boolean => {
  const p = pathname.toLowerCase();
  return p === PREVIEW_BASE || p.startsWith(PREVIEW_BASE + '/');
};

export const isPreviewMode = (): boolean =>
  typeof window !== 'undefined' && isPreviewPath(window.location.pathname);
