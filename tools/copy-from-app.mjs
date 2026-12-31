// Copies what the website borrows from the app: its style, its icons, a few
// provider logos, the Bot banner and the real screenshots.
//
//   node tools/copy-from-app.mjs C:\path\to\Lycosa
//
// Check out the RELEASED version in that folder first (git checkout v0.10.1).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const app = process.argv[2];
if (!app || !fs.existsSync(path.join(app, 'desktop-tauri'))) {
  console.error('Give the folder of the Lycosa code: node tools/copy-from-app.mjs C:\\path\\to\\Lycosa');
  process.exit(1);
}
const here = path.join(import.meta.dirname, '..', 'site', 'assets');
const src = path.join(app, 'desktop-tauri', 'src');
const read = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');

// ---------- style: the app's own files, changed only so that they work inside
// a window on a page instead of filling a whole screen
let css = ['app', 'cli', 'settings', 'knowledge', 'bots', 'workflows']
  .map((f) => `/* ===== ${f}.css ===== */\n${read(path.join(src, 'styles', `${f}.css`))}`).join('\n');
css = css
  .replace(/:root\[data-theme="dark"\]/g, ':host([data-theme="dark"])')
  .replace(/:root\b/g, ':host')
  .replace(/html, body, #root \{[^}]*\}/, '')
  .replace(/^body \{/m, '.app-root {')
  .replace(/@media \((max-width|max-height)/g, '@container app ($1')
  .replace(/position: fixed/g, 'position: absolute')
  .replace(/(\d)vw\b/g, '$1cqw').replace(/(\d)vh\b/g, '$1cqh');
fs.writeFileSync(path.join(here, 'app', 'app-ui.css'),
  `/* Made by tools/copy-from-app.mjs from desktop-tauri/src/styles. Don't edit it here. */\n${css}`);

// ---------- icons
const tmp = path.join(here, 'app', '_icons.tmp.mjs');
fs.writeFileSync(tmp, read(path.join(src, 'components', 'solarIcons.ts'))
  .replace(/export interface Shape \{[\s\S]*?\n\}\n/, '')
  .replace(/\} (as const )?satisfies [^;]+;/g, '};')
  .replace(/export type [^;]+;/g, ''));
const { ICONS } = await import(pathToFileURL(tmp));
fs.unlinkSync(tmp);
const draw = (shapes) => shapes.map((s) => {
  const look = (s.fill ? 'fill="currentColor"' : `stroke="currentColor" stroke-width="${s.width ?? 1.5}"`)
    + (s.cap ? ' stroke-linecap="round"' : '') + (s.join ? ' stroke-linejoin="round"' : '') + (s.transform ? ` transform="${s.transform}"` : '');
  if (s.circle) return `<circle cx="${s.circle[0]}" cy="${s.circle[1]}" r="${s.circle[2]}" ${look}/>`;
  if (s.ellipse) return `<ellipse cx="${s.ellipse[0]}" cy="${s.ellipse[1]}" rx="${s.ellipse[2]}" ry="${s.ellipse[3]}" ${look}/>`;
  return `<path d="${s.d}" ${look}/>`;
}).join('');
fs.writeFileSync(path.join(here, 'app', 'app-icons.js'),
  `/* Made by tools/copy-from-app.mjs. Solar Linear Icons by Solar Icons (480 Design), CC BY 4.0. */\nwindow.LYCOSA_ICONS=${JSON.stringify(Object.fromEntries(Object.entries(ICONS).map(([k, v]) => [k, draw(v)])))};\n`);

// ---------- pictures
const copy = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); };
copy(path.join(src, 'features', 'bots', 'banner.webp'), path.join(here, 'app', 'bot-banner.webp'));
for (const logo of ['claude', 'gemini', 'openrouter', 'ollama', 'groq', 'chatgpt'])
  copy(path.join(app, 'desktop-tauri', 'public', 'provider-logos', `${logo}.png`), path.join(here, 'app', 'logos', `${logo}.png`));
for (const shot of ['cli', 'workflows', 'bots', 'knowledge'])
  copy(path.join(app, 'docs', 'assets', 'readme', `screen-${shot}.webp`), path.join(here, 'shots', `${shot}.webp`));
console.log(`Copied: style, ${Object.keys(ICONS).length} icons, 6 logos, the Bot banner and 4 screenshots.`);
console.log('Now run: node tools/check-app.mjs', app);
