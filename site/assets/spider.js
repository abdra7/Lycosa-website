// The spiders. They live behind the page and walk only where nothing is written:
// this file looks for the empty places, finds a way between them, and decides what
// each spider does. A click always goes to the page. The body is drawn either by
// assets/spider/spider3d.js (the 3D spider) or with the pictures in
// assets/spider/sprites (the fallback).
(() => {
'use strict';
const layer = document.getElementById('spiderLayer');
const conf = LYCOSA.spider;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const asked = new URLSearchParams(location.search).get('spider'); // to try it: ?spider=real, ?spider=3d or ?spider=pictures
const want3d = asked ? asked !== 'pictures' : conf.use3d && !navigator.connection?.saveData; // the visitor's phone saves data
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- where the page is empty ----------
   A map of small squares in page coordinates. A square is taken when text, a
   button, a picture or a card is in it. "room" is the distance to the nearest
   taken square. */
const CELL = 20;
let map = null;
const SOLID = '.card,.panel,.osw,.approve,.blurfield,.legcard,.sheet,.manifesto,.strip,.os-switch,.demo-tag,.btn,.badge,.acc-btn,.aurora h2,footer,header,img';
function look() {
  const W = document.documentElement.clientWidth, H = document.documentElement.scrollHeight, cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL);
  const taken = new Uint8Array(cols * rows), top = scrollY;
  const put = (r, pad) => {
    if (r.width < 2 || r.height < 2) return;
    const x0 = Math.max(0, Math.floor((r.left - pad) / CELL)), x1 = Math.min(cols - 1, Math.floor((r.right + pad) / CELL));
    const y0 = Math.max(0, Math.floor((r.top + top - pad) / CELL)), y1 = Math.min(rows - 1, Math.floor((r.bottom + top + pad) / CELL));
    for (let y = y0; y <= y1; y++) taken.fill(1, y * cols + x0, y * cols + x1 + 1);
  };
  for (const e of document.querySelectorAll(SOLID)) if (!layer.contains(e)) put(e.getBoundingClientRect(), 2);
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), range = document.createRange();
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.data.trim() || n.parentElement.closest(`script,style,noscript,#startle,#webpill,.card,.panel,.osw,.blurfield,.manifesto,footer`)) continue;
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) put(r, 4);
  }
  // the header and the status pill stay in the same place while the page scrolls: see roomAt
  const room = new Float32Array(cols * rows); // two passes: a good distance, quickly
  const at = (x, y) => x < 0 || x >= cols || y < 0 || y >= rows ? 0 : room[y * cols + x];
  for (let i = 0; i < room.length; i++) room[i] = taken[i] ? 0 : 1e4;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const i = y * cols + x; if (room[i]) room[i] = Math.min(room[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.41, at(x + 1, y - 1) + 1.41); }
  for (let y = rows - 1; y >= 0; y--) for (let x = cols - 1; x >= 0; x--) { const i = y * cols + x; if (room[i]) room[i] = Math.min(room[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.41, at(x - 1, y + 1) + 1.41); }
  map = { cols, rows, room, W, H };
}
const HEAD = () => scrollY + 116; // below the header and the pill
/** Free room around a point of the page, in pixels. */
const roomAt = (x, y) => {
  const c = Math.floor(x / CELL), r = Math.floor(y / CELL);
  return c < 0 || r < 0 || c >= map.cols || r >= map.rows ? 0 : Math.min((map.room[r * map.cols + c] - 0.5) * CELL, y - HEAD());
};
const inView = (y, pad = 0) => y > scrollY + pad && y < scrollY + innerHeight - pad;
/** An empty place that can be seen now, preferably far from `away` and near `near`. */
function place(radius, away, near) {
  const spots = [];
  const r0 = Math.max(0, Math.floor(HEAD() / CELL)), r1 = Math.min(map.rows, Math.ceil((scrollY + innerHeight) / CELL));
  for (let r = r0; r < r1; r++) for (let c = 0; c < map.cols; c++) {
    const x = (c + 0.5) * CELL, y = (r + 0.5) * CELL;
    if (x < radius * 0.9 || x > map.W - radius * 0.9 || !inView(y, radius) || roomAt(x, y) < radius) continue;
    if (actors.some((a) => a !== place.for && a.on && Math.hypot(a.gx - x, a.gy - y) < a.r + radius)) continue;
    spots.push({ x, y, s: Math.random() * 260 + (away ? Math.min(700, Math.hypot(x - away.x, y - away.y)) : 0) - (near ? Math.hypot(x - near.x, y - near.y) * 0.6 : 0) });
  }
  return spots.sort((a, b) => b.s - a.s)[0] ?? null;
}
/** The way from here to there through the empty squares (A*), or null. */
function way(a, to, radius) {
  const { cols, rows } = map, c0 = Math.floor(clamp(a.x, 0, map.W - 1) / CELL), r0 = Math.floor(a.y / CELL), c1 = Math.floor(to.x / CELL), r1 = Math.floor(to.y / CELL);
  const lo = Math.max(0, Math.min(r0, r1) - 30), hi = Math.min(rows - 1, Math.max(r0, r1) + 30), key = (c, r) => (r - lo) * cols + c;
  const cost = new Float32Array(cols * (hi - lo + 1)).fill(1e9), from = new Int32Array(cost.length).fill(-1), open = [[0, c0, r0]];
  if (r0 < lo || r0 > hi) return null;
  cost[key(c0, r0)] = 0;
  while (open.length) {
    let b = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[b][0]) b = i;
    const [, c, r] = open.splice(b, 1)[0];
    if (c === c1 && r === r1) {
      const path = []; for (let k = key(c, r); k >= 0; k = from[k]) path.push({ x: (k % cols + 0.5) * CELL, y: (Math.floor(k / cols) + lo + 0.5) * CELL });
      path.reverse();
      const out = [path[0]]; // without the squares that lie on a straight line
      for (let i = 1; i < path.length - 1; i++) if (Math.sign(path[i + 1].x - path[i].x) !== Math.sign(path[i].x - path[i - 1].x) || Math.sign(path[i + 1].y - path[i].y) !== Math.sign(path[i].y - path[i - 1].y)) out.push(path[i]);
      return [...out.slice(1), { x: to.x, y: to.y }];
    }
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const cc = c + dc, rr = r + dr;
      if (cc < 0 || cc >= cols || rr < lo || rr > hi) continue;
      const free = roomAt((cc + 0.5) * CELL, (rr + 0.5) * CELL), near = Math.hypot(cc - c0, rr - r0) * CELL < radius * 1.5; // it may always leave the place where it stands
      if (free < radius * 0.92 && !near) continue;
      const g = cost[key(c, r)] + Math.hypot(dc, dr) * (free < radius * 0.92 ? 4 : 1);
      if (g < cost[key(cc, rr)]) { cost[key(cc, rr)] = g; from[key(cc, rr)] = key(c, r); open.push([g + Math.hypot(cc - c1, rr - r1), cc, rr]); }
    }
  }
  return null;
}

/* ---------- the body, as pictures (the fallback) ---------- */
const PIC = (k) => `assets/spider/sprites/${k}.png`;
const pictures = {
  add(a) { a.el = document.createElement('div'); a.el.className = 'sp'; a.el.innerHTML = '<img alt="">'; layer.append(a.el); a.img = a.el.firstChild; },
  draw(a) {
    a.el.style.display = a.on ? '' : 'none';
    if (!a.on) return;
    const moves = a.do === 'walk' || a.do === 'flee', up = Math.abs(Math.sin(a.dir)) > 0.75;
    const pose = moves ? (up || a.do === 'flee' ? 'top' : 'side') : (a.act ?? a.do) === 'look' ? ['three', 'front', 'side'][Math.floor(performance.now() / 700) % 3] : (a.act ?? a.do) === 'groom' ? 'three' : 'front';
    if (a.pose !== pose) a.img.src = PIC(a.pose = pose);
    const w = a.r * (pose === 'top' ? 1.35 : 1.9), turn = pose === 'top' ? a.dir * 57.3 + 90 : 0, flip = pose === 'side' && Math.cos(a.dir) > 0 ? -1 : 1;
    a.el.style.width = `${w}px`;
    a.el.style.transform = `translate(${a.x}px,${a.y - scrollY}px) translate(-50%,-50%) rotate(${turn}deg) scaleX(${flip})`;
    a.el.classList.toggle('run', moves);
  },
  frame() {},
};
let body = pictures;

/* ---------- what a spider decides ---------- */
const actors = [];
const mouse = { x: -1e4, y: -1e4, t: 0 };
const size = () => innerWidth < 700 ? 38 : innerWidth < 1100 ? 58 : 76; // half of its width, in pixels
function spider(scale) {
  const a = { scale, x: 0, y: 0, gx: 0, gy: 0, r: size() * scale, dir: Math.PI / 2, do: 'idle', until: 0, path: null, on: false, speed: 0, fear: 0 };
  actors.push(a);
  return a;
}
/** Sends it to an empty place. false: there is none, or no way there. */
function send(a, how, away) {
  place.for = a;
  a.r = size() * a.scale;
  let to = null;
  for (const f of [1, 0.75, 0.55]) { // less room: a smaller spider
    a.r = size() * a.scale * f;
    if ((to = place(a.r, away, null))) break;
  }
  if (!to) return false;
  const path = way(a, to, a.r);
  if (!path) return false;
  Object.assign(a, { path, gx: to.x, gy: to.y, do: how, until: 0 });
  return true;
}
/** Comes in from the nearer side of the window. */
function enter(a, how = 'walk') {
  place.for = a;
  for (const f of [1, 0.75, 0.55]) {
    a.r = size() * a.scale * f;
    const to = place(a.r, { x: map.W / 2, y: scrollY + innerHeight / 2 }, null);
    if (!to) continue;
    a.x = to.x < map.W / 2 ? -a.r * 1.4 : map.W + a.r * 1.4; a.y = to.y; a.on = true;
    // straight in from the side when that is free, else it isn't seen at all
    const clear = Array.from({ length: 12 }, (_, i) => a.x + (to.x - a.x) * i / 11).every((x) => x < a.r || x > map.W - a.r || roomAt(x, to.y) >= a.r * 0.9);
    if (!clear) continue;
    Object.assign(a, { path: [to], gx: to.x, gy: to.y, do: how });
    return true;
  }
  a.on = false; a.until = performance.now() + 1500;
  return false;
}
function rest(a, now) {
  const roll = Math.random();
  a.do = roll < 0.45 ? 'peek' : roll < 0.75 ? 'look' : 'groom';
  a.until = now + (a.do === 'peek' ? rnd(2600, 5200) : 4000);
  a.path = null;
}
function think(a, now, dt) {
  if (a.do === 'show') return; // the opening
  if (!a.on) { if (now > a.until) enter(a); return; }
  if (a.y < scrollY - a.r * 2 || a.y > scrollY + innerHeight + a.r * 2) { // the page was scrolled away from it
    a.gone = (a.gone ?? 0) + dt;
    if (a.gone > 0.9) { a.gone = 0; enter(a); }
    return;
  }
  a.gone = 0;
  const mx = mouse.x, my = mouse.y + scrollY, d = Math.hypot(a.x - mx, a.y - my);
  if (a.do !== 'flee' && d < a.r + 70 && now - mouse.t < 1500) startle(a, { x: mx, y: my });
  else if (!a.path && roomAt(a.x, a.y) < a.r * 0.8) startle(a, null); // something new stands here
  if (a.path) {
    const to = a.path[0], dx = to.x - a.x, dy = to.y - a.y, far = Math.hypot(dx, dy), top = a.r * (a.do === 'flee' ? 8.5 : 1.15);
    a.speed += (top - a.speed) * Math.min(1, dt * 7);
    const go = Math.min(far, a.speed * dt), want = Math.atan2(dy, dx), turn = Math.atan2(Math.sin(want - a.dir), Math.cos(want - a.dir));
    a.dir += turn * Math.min(1, dt * (a.do === 'flee' ? 16 : 6));
    if (far > 0.01) { a.x += dx / far * go; a.y += dy / far * go; }
    if (far - go < 2) { a.path.shift(); if (!a.path.length) { a.path = null; a.speed = 0; a.do === 'flee' ? (a.do = 'peek', a.until = now + rnd(1800, 3400)) : rest(a, now); } }
  } else if (now > a.until && !(Math.random() < 0.55 && send(a, 'walk'))) rest(a, now);
}
function startle(a, from) {
  if (!send(a, 'flee', from)) { if (from) { a.path = [{ x: a.x < map.W / 2 ? -a.r * 2 : map.W + a.r * 2, y: a.y }]; a.do = 'flee'; a.leaves = true; } else { a.on = false; a.until = performance.now() + 1200; } }
}

/* ---------- a click on a spider: babies, and the counter ---------- */
let count = 0;
const box = document.getElementById('startle'), num = document.getElementById('startleN');
function burst(a) {
  num.textContent = ++count; box.classList.add('show'); clearTimeout(burst.t); burst.t = setTimeout(() => box.classList.remove('show'), 2600);
  for (let i = 0; i < 7 && !still; i++) {
    const b = document.createElement('div'), ang = rnd(0, 6.28), far = rnd(90, 230), w = rnd(20, 34);
    b.className = 'baby'; b.style.width = `${w}px`; b.innerHTML = `<img src="${conf.baby}" alt="">`; layer.append(b);
    const at = `translate(${a.x - w / 2}px,${a.y - scrollY - w / 2}px)`;
    b.animate([{ transform: `${at} rotate(${ang * 57.3 + 90}deg)`, opacity: 1 }, { transform: `${at} translate(${Math.cos(ang) * far}px,${Math.sin(ang) * far}px) rotate(${ang * 57.3 + 90}deg)`, opacity: 0 }], { duration: rnd(900, 1400), easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => b.remove();
  }
}
addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = performance.now(); }, { passive: true });
document.addEventListener('pointerleave', () => { mouse.t = 0; });
addEventListener('pointerdown', (e) => {
  // the page has the click already; the spider only notices it
  if (e.target.closest('a,button,input,select,textarea,.osw,.card,.panel,header,footer')) return;
  for (const a of actors) if (a.on && a.do !== 'show' && Math.hypot(a.x - e.clientX, a.y - scrollY - e.clientY) < a.r * 1.1) {
    burst(a); mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = performance.now(); startle(a, { x: e.clientX, y: e.clientY + scrollY });
    return;
  }
}, { passive: true });

/* ---------- the opening: it stands in front of you for 3 seconds, looks around, rubs its front legs, and runs ---------- */
const root = document.documentElement;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Waits, but counts only the time in which the visitor sees the page. True: the visitor wants to go on already. */
let hurry = false;
async function watch(ms) {
  for (let t = performance.now(); ms > 0 && !hurry;) { await wait(Math.min(40, ms)); const now = performance.now(); if (!document.hidden) ms -= now - t; t = now; }
}
const bigSize = () => Math.min(innerWidth * 0.36, innerHeight * 0.34, 330);
/** The first picture of the opening, until the 3D spider is loaded. */
function firstPicture() {
  const el = document.createElement('div'), w = bigSize() * 2.6;
  el.className = 'first'; el.style.cssText = `width:${w}px;left:${innerWidth / 2 - w / 2}px;top:${innerHeight * 0.55 - w / 2}px`;
  el.innerHTML = `<img src="${conf.first}" alt="">`;
  layer.append(el); layer.classList.add('front');
  return (now) => { if (now) el.remove(); else { el.style.opacity = 0; setTimeout(() => el.remove(), 260); } };
}
async function opening(hero, visible) {
  const go = () => { hurry = true; }, signs = ['wheel', 'touchmove', 'keydown', 'pointerdown'];
  for (const s of signs) addEventListener(s, go, { passive: true, once: true });
  const big = bigSize(), all = conf.stayMs;
  Object.assign(hero, { on: true, do: 'show', x: innerWidth / 2, y: innerHeight * 0.55, r: big, dir: Math.PI / 2 });
  layer.classList.add('front');
  hero.act = 'look'; hero.rate = 0;
  await visible; // the time starts when the spider is really on the screen
  hero.rate = 4000 / (all * 0.58); // the whole look to both sides
  await watch(all * 0.58);
  hero.act = 'groom'; hero.rate = 2050 / (all * 0.38);
  await watch(all * 0.38);
  hero.rate = 0; // it has noticed you
  await watch(all * 0.04);
  hero.act = null;
  for (const s of signs) removeEventListener(s, go);
  // it gets smaller while it runs: from in front of the page onto the page
  const small = size(), t0 = performance.now();
  mouse.t = 0;
  const from = { x: hero.x, y: hero.y };
  hero.r = small;
  if (!send(hero, 'flee', from)) Object.assign(hero, { path: [{ x: innerWidth + small * 2, y: hero.y }], do: 'flee' });
  hero.path = [hero.path.at(-1)];
  hero.shrink = { from: big, t0, ms: 620 };
  hero.speed = small * 9;
  // the words land when it is on its way out, never under its feet
  const off = () => !hero.path || roomAt(hero.x, hero.y) >= small * 0.7 || hero.x < -small || hero.x > innerWidth + small;
  for (let t = 0; t < 2600 && !off(); t += 60) await wait(60);
  if (!off()) { hero.on = false; hero.path = null; hero.shrink = null; hero.until = performance.now() + 1500; } // a very slow computer: it comes back from the side
  layer.classList.remove('front');
  document.body.classList.remove('opening');
}

/* ---------- start ---------- */
let last = performance.now();
function tick(now) {
  requestAnimationFrame(tick);
  if (document.hidden) { last = now; return; }
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  for (const a of actors) {
    think(a, now, dt);
    if (a.leaves && !a.path) { a.leaves = false; a.on = false; a.until = now + 2500; }
    if (a.shrink) { const p = Math.min(1, (now - a.shrink.t0) / a.shrink.ms); a.drawR = a.shrink.from + (a.r - a.shrink.from) * (1 - (1 - p) ** 2); if (p === 1) { a.shrink = null; a.drawR = null; } }
    const r = a.r; if (a.drawR) a.r = a.drawR;
    body.draw(a, mouse, dt); a.r = r;
  }
  body.frame(dt, actors);
}
async function start() {
  const first = !location.hash && scrollY < 40 && !still;
  if (first) document.body.classList.add('opening');
  const three = want3d && window.WebGL2RenderingContext ? import('./spider/spider3d.js').then((m) => m.make(layer, conf.model, conf.fur, { real: 'real', '3d': 'light' }[asked])).catch((e) => { console.info('The 3D spider could not start, so the pictures are shown:', e.message); return null; }) : null;
  // the page never waits long for the spider
  const hide = first && three ? firstPicture() : null;
  const ready = three ? await Promise.race([three, wait(first ? conf.waitMs : 0).then(() => 'late')]) : null;
  look();
  const all = [spider(1)];
  if (innerWidth >= 1000) all.push(spider(0.55), spider(0.45));
  const use = (b) => { for (const a of actors) if (a.el) { a.el.remove(); a.el = null; } body = b; actors.forEach((a) => b.add(a)); };
  if (ready && ready !== 'late') use(ready);
  else if (!three) use(pictures);
  else { hide?.(true); layer.classList.remove('front'); document.body.classList.remove('opening'); three.then((b) => { use(b ?? pictures); all.forEach((a, i) => { a.on = false; a.until = performance.now() + 400 + i * 900; }); }); body = { add() {}, draw() {}, frame() {} }; }
  if (still) { // no movement: one spider sits in an empty place
    if (three && ready === 'late') await three;
    const sit = () => { look(); const a = all[0]; place.for = a; a.r = size(); const p = place(a.r, { x: innerWidth / 2, y: scrollY + innerHeight / 2 }); all.forEach((x) => { x.on = false; }); if (p) Object.assign(a, { x: p.x, y: p.y, on: true, do: 'peek' }); all.forEach((x) => body.draw(x, mouse, 0)); body.frame(0, actors); };
    sit(); let t; for (const n of ['scroll', 'resize']) addEventListener(n, () => { all[0].on = false; body.draw(all[0], mouse, 0); body.frame(0, actors); clearTimeout(t); t = setTimeout(sit, 250); }, { passive: true });
    return;
  }
  all.slice(1).forEach((a, i) => { a.until = performance.now() + 2600 + i * 1700; });
  const visible = new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => { hide?.(!ready); r(); }))));
  if (first && !(three && ready === 'late')) void opening(all[0], visible); else document.body.classList.remove('opening');
  requestAnimationFrame(tick);
  new ResizeObserver(() => { clearTimeout(look.t); look.t = setTimeout(look, 160); }).observe(document.body);
  document.addEventListener('transitionend', (e) => { if (e.propertyName === 'transform' && e.target.classList?.contains('rv')) { clearTimeout(look.t); look.t = setTimeout(look, 60); } }); // a part of the page has moved to its place
  setInterval(() => { if (!document.hidden) look(); }, 2500);
}
start().catch((e) => { document.body.classList.remove('opening'); console.info('Spiders:', e.message); });

/* the thread at the left edge, with a small spider on it */
const thread = document.getElementById('thread'), rider = document.getElementById('threadSpider');
rider.innerHTML = `<img src="${conf.baby}" alt="">`;
const ride = () => { const p = scrollY / (root.scrollHeight - innerHeight || 1); thread.style.height = `${p * innerHeight}px`; rider.style.transform = `translateY(${p * (innerHeight - 44)}px)`; };
addEventListener('scroll', ride, { passive: true }); ride();

/* for tests in the browser's console */
window.LYCOSA_SPIDERS = { actors, look, roomAt, kind: () => body.kind?.() ?? 'pictures' };
})();
