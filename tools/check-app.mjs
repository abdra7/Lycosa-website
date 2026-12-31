// Compares the data block of the website with the code of the app, and says what differs.
//
//   node tools/check-app.mjs C:\path\to\Lycosa
//
// Check out the RELEASED version in that folder first (git checkout v0.10.1).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';

const app = process.argv[2];
if (!app || !fs.existsSync(path.join(app, 'desktop-tauri'))) {
  console.error('Give the folder of the Lycosa code: node tools/check-app.mjs C:\\path\\to\\Lycosa');
  process.exit(1);
}
const site = path.join(import.meta.dirname, '..', 'site');
const read = (...p) => fs.readFileSync(path.join(app, ...p), 'utf8').replace(/\r\n/g, '\n');
const html = fs.readFileSync(path.join(site, 'index.html'), 'utf8');
const block = /const LYCOSA = \{[\s\S]*?\n\};/.exec(html)?.[0];
if (!block) { console.error('The data block "const LYCOSA = {…};" is not in site/index.html'); process.exit(1); }
const D = vm.runInNewContext(`${block.replace('const LYCOSA', 'globalThis.LYCOSA')} LYCOSA`, {});

let bad = 0;
const same = (what, web, code) => {
  const a = JSON.stringify(web), b = JSON.stringify(code);
  if (a === b) return console.log(`  ok    ${what}`);
  bad++;
  console.log(`  DIFF  ${what}\n          website: ${a}\n          app:     ${b}`);
};
const pairs = (text, first, second) => [...text.matchAll(new RegExp(`${first}: "([^"]+)"[^}]*?${second}: "([^"]+)"`, 'g'))].map((m) => [m[1], m[2]]);

console.log('Release');
const version = JSON.parse(read('desktop-tauri', 'src-tauri', 'tauri.conf.json')).version;
same('version', D.app.version, version);
same('matchedTo', D.app.matchedTo, version);
try {
  const tags = execFileSync('git', ['-C', app, 'tag', '--points-at', 'HEAD'], { encoding: 'utf8' }).split('\n');
  if (tags.includes(`v${version}`)) console.log(`  ok    this code is the released v${version}`);
  else { bad++; console.log(`  DIFF  this code is not the tag v${version}. Only released versions belong on the website: git checkout v${version}`); }
} catch { console.log('  ?     git is not there, so the tag was not checked'); }
const log = [...read('CHANGELOG.md').matchAll(/^## \[(\d+\.\d+\.\d+)\] - (\d{4}-\d\d-\d\d)/gm)].map((m) => [m[1], m[2]]);
same('the newest four release cards', D.releases.map((r) => [r.version, r.date]), log.slice(0, 4));
same('released on', D.app.released, log[0][1]);

console.log('Numbers');
const n = Object.fromEntries(D.numbers.map((x) => [x.id, x.value]));
same('releases', n.releases, log.length);
const yml = read('backend', 'config', 'llm_providers.yml').split(/\n(?= *- id:)/).slice(1)
  .map((p) => ({ name: /\n\s+display_name:\s*["']?(.+?)["']?\s*(?:#.*)?\n/.exec(p)?.[1], group: /\n\s+group:\s*["']?(\w+)/.exec(p)?.[1] }));
same('providers', n.providers, yml.length);
const modes = pairs(/AGENT_MODES = \[([\s\S]*?)\] as const/.exec(read('desktop-tauri', 'src', 'features', 'tasks', 'AgentTimeline.tsx'))[1], 'value', 'label');
same('permission modes', n.modes, modes.length);
const local = /<h3>(\d+)<\/h3><sub>local model programs/.exec(read('README.md'))?.[1];
if (local) same('local model programs', n.localPrograms, +local);

console.log('Demo');
const shell = read('desktop-tauri', 'src', 'features', 'shell', 'Shell.tsx');
same('left menu', D.demo.menu.map((m) => [m.id, m.label, m.icon]), [...(/const SECTIONS[\s\S]*?= \[([\s\S]*?)\];/.exec(shell)[1]).matchAll(/id: "(\w+)", label: "([^"]+)", icon: "(\w+)"/g)].map((m) => m.slice(1)));
const menu = read('desktop-tauri', 'src', 'features', 'settings', 'SettingsMenu.tsx');
for (const [key, name] of [['own', 'OWN'], ['system', 'SYSTEM']])
  same(`settings (${key})`, D.demo.settings[key].map((m) => [m.id, m.label, m.help, m.icon]), [...(new RegExp(`const ${name}: Entry\\[\\] = \\[([\\s\\S]*?)\\];`).exec(menu)[1]).matchAll(/id: "(\w+)", label: "([^"]+)", help: "([^"]+)", icon: "(\w+)"/g)].map((m) => m.slice(1)));
same('modes', D.demo.modes.map((m) => [m.id, m.label]), modes);
same('bot templates', D.demo.bots.templates.map((t) => [t.name, t.about]), pairs(read('desktop-tauri', 'src', 'features', 'bots', 'templates.ts'), 'name', 'description'));
const sorted = (l) => [...l].sort((a, b) => a.localeCompare(b));
['cloud', 'network', 'plans'].forEach((g, i) => same(`provider names: ${D.demo.providers.groups[i].title}`, sorted(D.demo.providers.groups[i].names.split(' | ')), sorted(yml.filter((p) => p.group === g).map((p) => p.name))));

console.log('Pictures');
for (const s of ['cli', 'workflows', 'bots', 'knowledge'])
  same(`screenshot ${s}.webp`, fs.readFileSync(path.join(site, 'assets', 'shots', `${s}.webp`)).equals(fs.readFileSync(path.join(app, 'docs', 'assets', 'readme', `screen-${s}.webp`))) ? 'the same' : 'older', 'the same');

console.log(bad ? `\n${bad} difference(s). WEBSITE_SYNC.md says where to change each one.` : '\nThe website matches this version of the app.');
process.exitCode = bad ? 1 : 0;
