// Pre-renders the public home page (Arabic at / and English at /en) into the built HTML,
// so crawlers and slow connections get real content before any JavaScript runs.
// The app still mounts normally in the browser and replaces this markup.
// If anything fails, the plain SPA shell is left untouched and the build continues.
import { readFileSync, writeFileSync, copyFileSync, rmSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

// Plain app shell for the other routes (booking, admin, card...), so they never flash home content.
if (existsSync('dist/index.html')) copyFileSync('dist/index.html', 'dist/app-shell.html');
const targets = [
  { file: 'dist/index.html', path: '/' },
  { file: 'dist/en/index.html', path: '/en' },
];

try {
  const { render } = await import(pathToFileURL(resolve('dist-ssr/entry-server.js')).href);
  for (const { file, path } of targets) {
    if (!existsSync(file)) continue;
    const html = readFileSync(file, 'utf8');
    const marker = '<div id="root"></div>';
    if (!html.includes(marker)) throw new Error(`root marker missing in ${file}`);
    const markup = render(path);
    if (markup.length < 2000) throw new Error(`suspiciously small render for ${path}`);
    writeFileSync(file, html.replace(marker, `<div id="root">${markup}</div>`));
    console.log(`[prerender] ${path}: ${markup.length} bytes of HTML`);
  }
} catch (err) {
  console.warn('[prerender] skipped, serving the plain app shell:', err);
} finally {
  rmSync('dist-ssr', { recursive: true, force: true });
}
