// Build-time only: minimal browser globals so the public page can be rendered to HTML.
const g = globalThis as any;
if (typeof g.window === 'undefined') {
  g.window = g;
  g.location = { pathname: '/', hash: '', search: '', href: 'https://www.elattar.site/', origin: 'https://www.elattar.site' };
  g.addEventListener = () => {};
  g.removeEventListener = () => {};
  g.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  g.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  g.sessionStorage = g.localStorage;
}
