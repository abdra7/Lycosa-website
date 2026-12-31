// Builds the page from LYCOSA (the data block in index.html) and draws the
// window of the chosen system. No app facts in this file.
(() => {
'use strict';
const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const D = LYCOSA;

/* ---------- the page from the data ---------- */
for (const el of $$('[data-version]')) el.textContent = D.app.version;
for (const el of $$('[data-link]')) if (D.links[el.dataset.link]) el.href = D.links[el.dataset.link];
for (const el of $$('[data-shot]')) Object.assign(el, D.shots[el.dataset.shot]);

$('#numbers').innerHTML = D.numbers.map((n) => `<div><div class="n" data-count="${n.value}">0</div><div class="l">${esc(n.label)}</div></div>`).join('');

$('#featureCards').innerHTML = D.features.map((f) => {
  const demo = f.shot ? `<div class="demo"><img src="${D.shots[f.shot].src}" alt="${esc(D.shots[f.shot].alt)}" width="1904" height="1190" loading="lazy"></div>`
    : `<div class="demo mini">${(f.rows ?? []).map(([a, b]) => `<div class="line"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('')}${
      (f.bars ?? []).map(([a, b, w], i) => `<div class="line"${i ? ' style="margin-top:14px"' : ''}><span>${esc(a)}</span><b>${esc(b)}</b></div><div class="bar"><i style="width:${w}%"></i></div>`).join('')}</div>`;
  return `<div class="card rv"><h3>${esc(f.title)}</h3><p>${esc(f.text)}</p>${demo}</div>`;
}).join('');

const day = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
$('#releaseCards').innerHTML = D.releases.map((r) => `<div class="change rv"><h3>${esc(r.title)}</h3><p>${esc(r.text)}</p><div class="d">v${esc(r.version)} · ${day(r.date)}</div></div>`).join('');

$('#acc').innerHTML = D.faq.map((f, i) => `<div class="acc-item${i ? '' : ' open'}"><button class="acc-btn" aria-expanded="${!i}" aria-controls="faq${i}">${esc(f.q)}<span class="pm" aria-hidden="true">${i ? '+' : '−'}</span></button>
  <div class="acc-body" id="faq${i}"><p>${f.a}</p></div></div>`).join('');

/* ---------- the window: Windows, macOS, Linux ----------
   The app uses the system's own window frame, so only the frame changes. */
const SYSTEMS = [['windows', 'Windows'], ['macos', 'macOS'], ['linux', 'Linux']];
const line = (d) => `<svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" aria-hidden="true"><path d="${d}"/></svg>`;
const BUTTONS = {
  windows: `<i>${line('M0 5.5h10')}</i><i>${line('M.5 .5h9v9h-9z')}</i><i>${line('M.5 .5l9 9M9.5 .5l-9 9')}</i>`,
  macos: '<i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i>',
  linux: `<i>${line('M1 7.5h8')}</i><i>${line('M1.5 1.5h7v7h-7z')}</i><i>${line('M1.5 1.5l7 7M8.5 1.5l-7 7')}</i>`,
};
function visitorSystem() {
  const ua = navigator.userAgent, p = navigator.userAgentData?.platform ?? navigator.platform ?? '';
  const phone = navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Mac/.test(p) && navigator.maxTouchPoints > 1);
  if (phone) return 'windows';
  if (/Mac/i.test(p)) return 'macos';
  if (/Linux|CrOS|X11|Chrome ?OS/i.test(p) || /Linux|CrOS/.test(ua)) return 'linux';
  return 'windows';
}
const windows = $$('[data-os-window]');
for (const w of windows) w.insertAdjacentHTML('afterbegin', '<div class="osw-bar" aria-hidden="true"><img class="osw-icon" src="assets/logo.jpg" alt=""><span>Lycosa</span><span class="osw-btns"></span></div>');
const switches = $$('[data-os-switch]');
for (const s of switches) {
  s.className = 'os-switch';
  s.setAttribute('role', 'radiogroup');
  s.setAttribute('aria-label', 'Show the window as on');
  s.innerHTML = SYSTEMS.map(([id, name]) => `<button type="button" role="radio" data-os="${id}">${name}</button>`).join('');
  s.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setSystem(b.dataset.os); });
  s.addEventListener('keydown', (e) => {
    const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    const all = SYSTEMS.map(([id]) => id);
    setSystem(all[(all.indexOf(system) + move + all.length) % all.length]);
    $('[aria-checked="true"]', s).focus();
  });
}
let system;
function setSystem(id) {
  system = id;
  for (const w of windows) { w.dataset.os = id; $('.osw-btns', w).innerHTML = BUTTONS[id]; }
  for (const b of $$('[data-os-switch] button')) {
    b.setAttribute('aria-checked', String(b.dataset.os === id));
    b.tabIndex = b.dataset.os === id ? 0 : -1;
  }
}
setSystem(visitorSystem());

/* ---------- what the page did before ---------- */
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 });
$$('.rv').forEach((el) => io.observe(el));
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const cio = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return;
  cio.unobserve(e.target);
  const end = +e.target.dataset.count, t0 = performance.now();
  if (still) { e.target.textContent = end; return; }
  (function tick(t) {
    const p = Math.min(Math.max(t - t0, 0) / 1200, 1);
    e.target.textContent = Math.round(end * (1 - (1 - p) ** 3));
    if (p < 1) requestAnimationFrame(tick);
  })(t0);
}), { threshold: 0.5 });
$$('[data-count]').forEach((el) => cio.observe(el));

const msg = $('#approveMsg'), ab = $('#approveBtn'), ub = $('#undoBtn'), nc = $('#needCount');
ab.onclick = () => { ab.disabled = true; ab.textContent = 'Approved ✓'; ub.disabled = false; nc.textContent = '0'; msg.textContent = 'Change applied. The previous version is saved, and Undo is right there.'; };
ub.onclick = () => { ub.disabled = true; ab.disabled = false; ab.textContent = 'Approve'; nc.textContent = '1'; msg.textContent = 'Undone. The file is exactly as it was. That is the whole point.'; };

$('#acc').addEventListener('click', (e) => {
  const button = e.target.closest('.acc-btn');
  if (!button) return;
  const item = button.parentElement, open = item.classList.contains('open');
  for (const i of $$('.acc-item')) {
    const on = i === item && !open;
    i.classList.toggle('open', on);
    $('.acc-btn', i).setAttribute('aria-expanded', String(on));
    $('.pm', i).textContent = on ? '−' : '+';
  }
});

/* the status pill makes room for the demo */
new IntersectionObserver(([e]) => $('#webpill').classList.toggle('away', e.isIntersecting), { rootMargin: '-60px 0px -80% 0px' }).observe($('#demoWindow'));

/* the web in the background */
const cv = $('#webCanvas'), ctx = cv.getContext('2d');
let W, H, nodes;
const size = () => {
  W = cv.width = innerWidth; H = cv.height = innerHeight;
  const cx = W / 2, cy = Math.min(H * 0.42, 430);
  nodes = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2 - Math.PI / 2, r = Math.min(W, H) * 0.46; return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }; });
  if (still) web(0);
};
function web(t) {
  ctx.clearRect(0, 0, W, H);
  const cx = W / 2, cy = Math.min(H * 0.42, 430);
  ctx.strokeStyle = 'rgba(127,176,255,.20)'; ctx.lineWidth = 1; ctx.fillStyle = 'rgba(168,199,250,.75)';
  nodes.forEach((n, i) => {
    const sway = Math.sin(t / 1400 + i) * 5;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo((cx + n.x) / 2 + sway, (cy + n.y) / 2 + sway, n.x, n.y); ctx.stroke();
    ctx.beginPath(); ctx.arc(n.x, n.y, 2.4, 0, 7); ctx.fill();
  });
  ctx.strokeStyle = 'rgba(167,139,250,.13)';
  for (const f of [0.3, 0.55, 0.8]) {
    ctx.beginPath();
    nodes.forEach((n, i) => { const x = cx + (n.x - cx) * f, y = cy + (n.y - cy) * f + Math.sin(t / 1600 + i) * 3; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.closePath(); ctx.stroke();
  }
  if (!still) requestAnimationFrame(web);
}
size(); addEventListener('resize', size);
if (!still) requestAnimationFrame(web);
})();
