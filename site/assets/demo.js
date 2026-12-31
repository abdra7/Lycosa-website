// The interactive demo: a copy of the app's pages with the example data of
// LYCOSA.demo (the data block in index.html). It has no backend: nothing runs,
// nothing is saved and nothing is sent. The style and the icons are the app's own
// (assets/app/, made by tools/copy-from-app.mjs).
(() => {
'use strict';
const D = LYCOSA, X = D.demo, host = document.getElementById('demoApp'), frame = document.getElementById('demoWindow');
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, still ? Math.min(ms, 250) : ms));
const copy = (x) => JSON.parse(JSON.stringify(x));
const num = (n) => Number(n).toLocaleString('en-US');

/* ---------- small parts, as in the app ---------- */
const icon = (name, size = 18, cls = '') => `<svg${cls && ` class="${cls}"`} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${LYCOSA_ICONS[name] ?? LYCOSA_ICONS.circle}</svg>`;
/** go: what a click does (see ACT). key: gets the focus back after a redraw. */
const go = (act, ...args) => `data-do="${act}" data-args="${esc(JSON.stringify(args))}" data-key="${esc(act + JSON.stringify(args))}"`;
const btn = (label, act, { v = 'filled', i, off, args = [], label2 } = {}) => `<button type="button" class="btn btn-${v}" ${go(act, ...args)}${off ? ' disabled' : ''}${label2 ? ` aria-label="${esc(label2)}"` : ''}>${i ? icon(i, 18) : ''}${esc(label)}</button>`;
const ibtn = (i, label, act, ...args) => `<button type="button" class="icon-btn" title="${esc(label)}" aria-label="${esc(label)}" ${go(act, ...args)}>${icon(i, 20)}</button>`;
const dot = (c) => `<span class="dot" style="background:${c}"></span>`;
const chip = (html) => `<span class="chip small">${html}</span>`;
const state = (key, label) => `<span class="wf-state ${key}"><i aria-hidden="true"></i>${esc(label)}</span>`;
const card = (title, ic, body, extra = '') => `<section class="card"><div class="card-title">${icon(ic)}<h2>${esc(title)}</h2><span class="spacer"></span>${extra}</div>${body}</section>`;
const seg = (act, now, list) => `<div class="segmented" role="group">${list.map(([v, l, i]) => `<button type="button" aria-pressed="${v === now}" ${go(act, v)}>${i ? icon(i, 16) : ''}${esc(l)}</button>`).join('')}</div>`;
const spin = '<span class="spinner small"></span>';
const field = (label, html, help = '') => `<div class="field"><label>${esc(label)}</label>${html}${help && `<span class="help">${esc(help)}</span>`}</div>`;
const select = (name, now, list, label, off) => `<select class="select" data-field="${name}" data-key="f-${name}" aria-label="${esc(label)}"${off ? ' disabled' : ''}>${list.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${v === now ? ' selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`;
const input = (name, value, label, ph = '', cls = 'input') => `<input class="${cls}" data-field="${name}" data-key="f-${name}" aria-label="${esc(label)}" placeholder="${esc(ph)}" value="${esc(value)}" autocomplete="off" maxlength="300">`;
const area = (name, value, label, rows = 3, ph = '') => `<textarea class="textarea" data-field="${name}" data-key="f-${name}" aria-label="${esc(label)}" rows="${rows}" placeholder="${esc(ph)}" maxlength="2000">${esc(value)}</textarea>`;
const lum = (hex) => [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const color = (c) => c ? `--agent:${c};--agent-line:${c};--agent-ink:${(lum(c) + .05) / (lum('#13294b') + .05) >= 1.05 / (lum(c) + .05) ? '#13294b' : '#ffffff'}` : '--agent:var(--wf-own);--agent-line:var(--wf-own-line);--agent-ink:var(--on-primary)';
const logo = (file, name, size = 20) => `<span class="provider-icon" style="width:${size}px;height:${size}px;font-size:${size * .6}px" aria-hidden="true">${file ? `<img src="assets/app/logos/${file}.png" alt="">` : esc(name[0])}</span>`;
const mode = (id) => X.modes.find((m) => m.id === id);

/* ---------- what is open, and the example data as the visitor changed it ---------- */
const S = {
  page: X.start, sub: null, theme: 'dark', panel: false, menu: null, dialog: null, form: {}, toast: null,
  sessions: copy(X.cli.sessions).map((s, i) => ({ ...s, id: `s${i}`, node: X.nodes[0].name, effort: 'Default', status: s.log.some((l) => l.ask) ? 'wait' : 'idle', draft: '' })),
  chosen: 's0', space: X.cli.workspaces[0],
  bots: copy(X.bots.mine).map((b, i) => ({ ...b, id: `b${i}`, draft: '' })), find: '', all: false, tab: 'chat',
  flow: { run: null, folded: [], sel: null, zoom: null, drafts: {}, agents: copy(X.workflow.agents).map((a) => ({ ...a, state: 'done', said: [[X.workflow.prompt, a.says]] })), last: true },
  kn: { all: copy(X.knowledge), open: 0, find: '', q: X.question, only: true, most: 5, hits: null },
  node: null, view: 'list', scan: null,
  days: 30, measure: 'tokens', by: 'model', pq: '', pOnly: false,
};
let ids = 100;

/* ================= CLI ================= */
const statusWord = (s) => ({ idle: 'idle', run: 'running', wait: 'awaiting approval' })[s.status];
function row(s, l, at) {
  const open = s.status === 'wait' && !l.decided;
  if (l.you) return `<p class="cli-prompt">› ${esc(l.you)}</p>`;
  if (l.call) return `<p class="cli-agent-call small">${icon('play', 12)} ${esc(l.call)} <code>${esc(l.with)}</code></p>`;
  if (l.result) return `<p class="cli-agent-result small" style="color:var(--success-text)">${icon('check', 12)} ${esc(l.result)}: done${l.changed ? `<span class="muted"> · ${esc(l.changed)}</span>` : ''}${l.undo && s.status === 'idle' ? btn('Undo', 'undo', { v: 'text', args: [s.id, at] }) : ''}</p>`;
  if (l.output) return `<div class="cli-agent-result small"><span class="cli-exit ${l.exit ? 'bad' : 'ok'}">exit ${l.exit}</span><div class="cli-command-output"><pre>${esc(l.output)}</pre></div></div>`;
  if (l.says) return `<div class="answer cli-output"><p>${esc(l.says)}</p></div>`;
  if (l.note) return `<p class="small muted">${esc(l.note)}</p>`;
  if (l.ask === 'command') return `<div class="cli-approval" role="group" aria-label="Approve command"><p>${icon('shield', 14)} <strong>Run this command?</strong></p><pre class="cli-command">$ ${esc(l.command)}</pre>
    <p class="small muted">in . · Git Bash. Runs with your account's permissions. Not sandboxed. Can't be undone.</p>${open ? `<div class="row wrap">${btn('Yes', 'yes', { args: [s.id, at] })}${btn(`Yes, and don't ask again for ${l.rule}`, 'yes', { v: 'outlined', args: [s.id, at, true] })}${btn('No…', 'no', { v: 'outlined', args: [s.id, at] })}</div>` : ''}</div>`;
  if (l.ask) return `<div class="cli-approval" role="group" aria-label="Approve ${esc(l.ask)}"><p>${icon('shield', 14)} <strong>Approve ${esc(l.ask)}?</strong> (${esc(l.risk)})</p>
    <dl class="cli-args small">${Object.entries(l.args).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v.includes('\n') || v.length > 80 ? `<pre>${esc(v)}</pre>` : `<code>${esc(v)}</code>`}</dd></div>`).join('')}</dl>
    ${open ? `<div class="row">${btn('Approve', 'yes', { args: [s.id, at] })}${btn('Reject', 'no', { v: 'outlined', args: [s.id, at] })}</div>` : ''}</div>`;
  return '';
}
function tasks(s) {
  if (!s.tasks) return '';
  const done = s.tasks.filter((t) => t[0] === 'done').length, open = !s.folded, now = s.tasks.find((t) => t[0] === 'working');
  return `<section class="cli-tasks" aria-label="Tasks of the agent"><button type="button" class="cli-tasks-head" aria-expanded="${open}" ${go('fold', s.id)}>${icon('list', 13)}<strong>Tasks</strong><span class="ellipsis">· ${done} of ${s.tasks.length} done${!open && now ? ` · ${esc(now[1])}` : ''}</span>${icon('chevron', 13, open ? 'cli-up' : '')}</button>
    ${open ? `<ol>${s.tasks.map(([k, t]) => `<li class="${k}"><i aria-hidden="true">${k === 'done' ? icon('check', 13) : '<b></b>'}</i><span><span class="unseen">${k}: </span>${esc(t)}</span></li>`).join('')}</ol>` : ''}</section>`;
}
function session(s) {
  const tool = s.mode !== 'chat', busy = s.status !== 'idle';
  return `<section class="cli-card ${s.id === S.chosen ? 'selected' : ''}" aria-label="${esc(s.name)}">
    <header class="cli-card-header"><div class="cli-card-title"><button class="cli-session-select" aria-pressed="${s.id === S.chosen}" title="Select ${esc(s.name)}" ${go('choose', s.id)}>${esc(s.name)}</button><span class="cli-token" title="Reported token usage across this session">Tokens ${s.tokens ? num(s.tokens) : '—'}</span>${tool ? chip(`${mode(s.mode).label} · ${statusWord(s)}`) : ''}</div>
      <div class="cli-card-actions"><div class="cli-node-picker"><span class="cli-node-label">${dot('var(--success)')}Node</span>${select(`node:${s.id}`, s.node, X.nodes.filter((n) => n.status === 'online').map((n) => n.name), `Node for ${s.name}`, busy)}</div>
      ${s.status === 'run' ? ibtn('stop', `Stop ${s.name}`, 'stop', s.id) : ''}${ibtn('settings', `Settings for ${s.name}`, 'sessionSettings', s.id)}${ibtn('close', `Delete ${s.name}`, 'deleteSession', s.id)}</div></header>
    ${tasks(s)}
    <div class="cli-terminal" data-log="${s.id}" role="log" aria-label="Transcript for ${esc(s.name)}" tabindex="0"><p class="cli-terminal-label">LYCOSA / ${esc(S.space)}${tool ? ` · ${mode(s.mode).label} in ${esc(X.cli.folder)}` : ''}</p>
      ${s.log.length ? s.log.map((l, i) => row(s, l, i)).join('') : `<p class="cli-welcome">A fresh session. A clear workspace.</p><p>Your conversation starts here. Send an instruction to your connected model.</p><p class="cli-ready">› Ready when you are.</p>`}
      ${s.status === 'run' ? `<p class="cli-task-status">${spin} Working…</p>` : ''}</div>
    <form class="cli-composer" data-send="${s.id}"><div class="cli-input-wrap"><span aria-hidden="true">›</span><input aria-label="Command for ${esc(s.name)}" data-field="draft:${s.id}" data-key="draft:${s.id}" placeholder="${s.status === 'wait' ? 'Waiting for your approval…' : busy ? 'Session is running…' : tool ? 'Tell the agent what to do in the folder…' : 'Ask a question or enter an instruction…'}" value="${esc(s.draft)}" autocomplete="off" maxlength="500"${busy ? ' disabled' : ''}><button type="submit" aria-label="Send to ${esc(s.name)}"${busy ? ' disabled' : ''}>${s.status === 'run' ? spin : icon('send', 15)}</button></div></form>
  </section>`;
}
const cli = () => {
  const list = S.sessions, n = list.length;
  const menu = S.menu === 'space' ? `<div class="menu cli-menu" role="menu"><div class="cli-menu-label">Change workspace</div>${X.cli.workspaces.map((w) => `<button role="menuitem" class="${w === S.space ? 'selected' : ''}" ${go('space', w)}>${icon('folder', 16)}${esc(w)}</button>`).join('')}</div>` : '';
  const more = S.menu === 'more' ? `<div class="menu cli-menu" role="menu"><div class="cli-menu-label">Sessions</div><button role="menuitem" ${go('newSession')}>${icon('add', 16)}New session</button><button role="menuitem" ${go('not', 'Archive sessions')}>${icon('archive', 16)}Archive sessions…</button><button role="menuitem" ${go('not', 'Task history')}>${icon('list', 16)}Task history</button></div>` : '';
  return `<div class="cli-screen"><header class="cli-header"><div class="cli-heading">${icon('grid')}<h1>Active Sessions (${n})</h1><span class="cli-badge">Concurrent view</span></div>
    <div class="cli-controls"><div class="cli-menu-wrap"><button type="button" class="cli-workspace-button" aria-haspopup="menu" aria-expanded="${S.menu === 'space'}" ${go('menu', 'space')}>${dot('var(--success)')}<span>Workspace:</span><strong>${esc(S.space)}</strong>${icon('chevron', 14)}</button>${menu}</div>
    <div class="cli-menu-wrap">${ibtn('chevron', 'Workspace and session actions', 'menu', 'more')}${more}</div></div></header>
    <div class="cli-content" data-scroll="cli"><div class="cli-viewbar"><span>Your workspace, side by side · select a session by its title</span>${btn('New session', 'newSession', { v: 'text', i: 'add' })}</div>
    ${n ? `<div class="cli-grid" style="--cli-columns:${Math.min(n, n === 4 ? 2 : 3)}">${list.map(session).join('')}</div>` : `<div class="cli-empty">${icon('terminal', 38)}<h2>Start your first session</h2><p>Each session keeps its own conversation and execution settings.</p>${btn('New session', 'newSession')}</div>`}</div></div>`;
};
const byId = (id) => S.sessions.find((s) => s.id === id);
/** Plays the example steps one after another, and stops at a question. */
async function play(s, steps) {
  const turn = s.turn = (s.turn ?? 0) + 1;
  s.status = 'run'; draw();
  for (const l of copy(steps)) {
    await wait(l.says ? 900 : 650);
    if (s.turn !== turn || !S.sessions.includes(s)) return;
    s.log.push(l);
    s.tokens += 180 + Math.round(Math.random() * 420);
    if (l.ask) { s.status = 'wait'; draw(); return; }
    draw();
  }
  s.status = 'idle';
  if (s.tasks) { const w = s.tasks.find((t) => t[0] === 'working'), o = s.tasks.find((t) => t[0] === 'open'); if (w) w[0] = 'done'; if (o) o[0] = 'working'; }
  draw();
}

/* ================= Nodes ================= */
const bar = (label, p) => `<div><div class="row small"><span class="grow">${esc(label)}</span><span class="muted">${p == null ? '—' : `${p}%`}</span></div><div class="bar"><div style="width:${p ?? 0}%"></div></div></div>`;
const nodeChip = (n) => chip(`${dot(n.status === 'online' ? 'var(--success)' : 'var(--error)')}${n.status}`);
function nodes() {
  if (S.node !== null) {
    const n = X.nodes[S.node];
    return `<div class="page" data-scroll="node"><div class="page-head">${ibtn('back', 'Back', 'node', null)}<h1>${esc(n.name)}</h1></div><div class="stack-12">
      <section class="card"><div class="row top" style="gap:16px"><div class="center" style="width:44px;height:44px;border-radius:12px;background:var(--primary-light)">${icon('nodes', 24)}</div><div class="grow"><h2>${esc(n.name)}</h2><p class="small muted">lycosa-agent ${esc(D.app.version)}</p></div><div class="col" style="align-items:flex-end;gap:6px">${nodeChip(n)}<span class="small muted">Usage updated ${esc(n.seen)}</span></div></div></section>
      <div class="two-col"><div class="stack-12">${card('Usage', 'pulse', n.cpu == null ? '<p class="muted">No usage data received yet.</p>' : `<div class="stack-8">${bar('CPU', n.cpu)}${bar('RAM', n.ram)}${bar('Disk', n.disk)}<dl class="kv"><dt>Running tasks</dt><dd>${n.tasks}</dd></dl>${n.gpu ? `<p>GPU 0: ${esc(n.gpu.name)}</p>${bar('GPU', n.gpu.used)}${bar('VRAM', n.gpu.vram)}<p>${esc(n.gpu.text)}</p>` : '<p>GPU usage: not reported</p>'}</div>`)}</div>
      <div class="stack-12">${card('Role', 'badge', `<dl class="kv"><dt>Assigned</dt><dd>${esc(n.role)}</dd><dt>Recommended</dt><dd>${esc(n.recommended)}</dd></dl>`)}
      ${card('Installed models', 'memory', n.models.length ? `<ul class="bots-may">${n.models.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : '<p class="muted">The computer is offline.</p>')}</div></div></div></div>`;
  }
  const colors = { ai_compute: '#6d8fd8', hybrid: '#8e7ce6', knowledge: '#2ba8a0' }, glyph = { ai_compute: 'AI', hybrid: 'HY', knowledge: 'KN' };
  const graph = () => { const c = [350, 170]; return `<div class="graph-canvas" style="height:360px"><svg viewBox="0 0 700 360" role="group" aria-label="Node graph">${X.nodes.map((n, i) => { const a = (i / X.nodes.length) * 6.283 - 2.6, x = c[0] + Math.cos(a) * 190, y = c[1] + Math.sin(a) * 105; n.xy = [x, y]; return `<line x1="${c[0]}" y1="${c[1]}" x2="${x}" y2="${y}" stroke="var(--border)" stroke-width="2"/>`; }).join('')}
    <polygon points="${c[0]},${c[1] - 26} ${c[0] + 26},${c[1]} ${c[0]},${c[1] + 26} ${c[0] - 26},${c[1]}" fill="var(--primary)"/><text x="${c[0]}" y="${c[1] + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--on-primary)">C</text><text x="${c[0]}" y="${c[1] + 44}" text-anchor="middle" font-size="12" fill="var(--text-2)">Controller</text>
    ${X.nodes.map((n, i) => `<g style="cursor:pointer" tabindex="0" role="button" aria-label="${esc(n.name)}" ${go('node', i)}><circle cx="${n.xy[0]}" cy="${n.xy[1]}" r="22" fill="${colors[n.role]}" stroke="${n.status === 'online' ? 'var(--success)' : 'var(--error)'}" stroke-width="3"/><text x="${n.xy[0]}" y="${n.xy[1] + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${glyph[n.role]}</text><text x="${n.xy[0]}" y="${n.xy[1] + 40}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--text)">${esc(n.name)}</text>${n.cpu == null ? '' : `<text x="${n.xy[0]}" y="${n.xy[1] + 56}" text-anchor="middle" font-size="10.5" fill="var(--text-2)">CPU ${n.cpu}% · RAM ${n.ram}%</text>`}</g>`).join('')}</svg></div>`; };
  return `<div class="page col" style="min-height:100%;gap:12px"><div class="page-head" style="margin-bottom:0"><h1>Nodes</h1>${seg('view', S.view, [['list', 'List', 'list'], ['graph', 'Graph', 'hub']])}<span class="spacer"></span>${ibtn('refresh', 'Refresh', 'nothing')}${btn('Add node', 'not', { i: 'add', args: ['Add node'] })}</div>
    <div class="grow">${S.view === 'graph' ? graph() : `<div style="overflow-x:auto"><table class="table"><thead><tr><th>Name</th><th>Status</th><th>Role</th><th>Recommended</th><th>Last seen</th><th>CPU</th><th>RAM</th></tr></thead><tbody>${X.nodes.map((n, i) => `<tr class="clickable" tabindex="0" ${go('node', i)}><td>${esc(n.name)}</td><td>${nodeChip(n)}</td><td>${esc(n.role)}</td><td>${esc(n.recommended)}</td><td>${esc(n.seen)}</td><td>${n.cpu == null ? '—' : `${n.cpu}%`}</td><td>${n.ram == null ? '—' : `${n.ram}%`}</td></tr>`).join('')}</tbody></table></div>`}</div>
    <section class="col" style="gap:6px"><div class="row"><h2>Discovered on LAN</h2>${btn('Scan', 'scan', { v: 'outlined', i: 'radar', off: S.scan === 'busy' })}</div>${S.scan === 'busy' ? `<p class="muted">${spin}</p>` : S.scan ? X.nodes.filter((n) => n.status === 'online').map((n) => `<div class="list-item"><span style="color:var(--success-text)">${icon('check')}</span><div class="grow">${esc(n.name)}</div><span class="small muted">registered</span></div>`).join('') : '<p class="muted">Scan finds machines running lycosa-agent with discovery enabled (mDNS, UDP 5353).</p>'}</section></div>`;
}

/* ================= Bot ================= */
const botState = (b) => b.busy ? state('running', 'Working') : b.on ? state('running', 'Running') : state('off', 'Stopped');
const may = (b) => b.mode === 'chat' ? ["It only answers in text. It can't open files, run commands or change anything on a computer."]
  : [`It works with the files in ${X.cli.folder}, and asks you before every change.`, 'A command that only reads runs at once. Every other command asks you first, and so does every tool of your MCP servers.', 'You can undo its changes to files, but not what a command did.'];
function bots() {
  const b = S.sub && S.bots.find((x) => x.id === S.sub);
  if (b) return bot(b);
  const q = S.find.trim().toLowerCase(), found = S.bots.filter((x) => `${x.name}\n${x.about}`.toLowerCase().includes(q)), shown = q || S.all ? found : found.slice(0, 4);
  const mine = shown.length ? `<div class="bots-cards">${shown.map((x) => `<article class="bots-card" aria-label="${esc(x.name)}" style="${color(x.color)}"><header><span class="wf-avatar">${icon(x.icon, 20)}</span>${botState(x)}<span class="spacer"></span><div class="bots-menu">${ibtn('more', `Actions for ${x.name}`, 'menu', x.id)}${S.menu === x.id ? `<div class="menu" role="menu"><button role="menuitem" ${go('bot', x.id)}>${icon('chat', 16)}Open</button><button role="menuitem" ${go('botOn', x.id)}>${icon(x.on ? 'stop' : 'play', 16)}${x.on ? 'Stop' : 'Start'}</button><button role="menuitem" ${go('bot', x.id, 'settings')}>${icon('settings', 16)}Settings</button><button role="menuitem" ${go('botCopy', x.id)}>${icon('copy', 16)}Duplicate</button><button role="menuitem" class="error-text" ${go('botDelete', x.id)}>${icon('delete', 16)}Delete…</button></div>` : ''}</div></header>
      <h3><button type="button" class="bots-name" ${go('bot', x.id)}>${esc(x.name)}</button></h3><p class="bots-about">${esc(x.about || 'No description yet.')}</p>
      <footer>${x.on ? btn('Open', 'bot', { v: 'tonal', i: 'play', args: [x.id], label2: `Open ${x.name}` }) : btn('Start', 'botOn', { v: 'tonal', i: 'play', args: [x.id], label2: `Start ${x.name}` })}${ibtn('settings', `Settings of ${x.name}`, 'bot', x.id, 'settings')}${ibtn('copy', `Duplicate ${x.name}`, 'botCopy', x.id)}</footer></article>`).join('')}</div>`
    : `<div class="bots-empty" role="status"><p class="grow">${q ? `No bot matches “${esc(S.find.trim())}”.` : 'You have no bots yet'}</p>${q ? btn('Clear the search', 'clearFind', { v: 'outlined' }) : btn('New Bot', 'newBot', { i: 'add' })}</div>`;
  const more = (t, act, ...a) => `<button type="button" class="bots-more" ${go(act, ...a)}>${t}${icon('arrow', 16)}</button>`;
  return `<div class="bots"><div class="bots-home"><header class="bots-head">${S.all ? ibtn('back', 'Back', 'botsAll', false) : ''}<span class="wf-avatar bots-tile">${icon('bot', 28)}</span><div class="bots-title"><h1>Bot</h1><p>Create, manage and run powerful AI bots with ease</p></div>
    <div class="bots-tools"><label class="bots-search">${icon('search', 18)}${input('find', S.find, 'Search bots', 'Search bots…', '')}</label>${btn('Templates', 'templates', { v: 'outlined', i: 'grid' })}${btn('New Bot', 'newBot', { i: 'add' })}</div></header>
    <div class="${S.all ? '' : 'bots-body'}"><div class="bots-left">${S.all ? '' : `<section class="bots-banner"><img src="assets/app/bot-banner.webp" alt=""><div><p class="bots-label">${icon('sparkle', 14)}Lycosa Bot Platform</p><h2>Build Your AI Bot</h2><p>Turn your ideas into smart bots that can chat, search, and automate tasks.</p><button type="button" class="btn" ${go('templates')}>Explore Templates${icon('arrow', 16)}</button></div></section>`}
    <section class="bots-section"><header>${icon('bot', 20)}<h2>My Bots</h2><span class="spacer"></span>${S.all ? '' : more('View all', 'botsAll', true)}</header>${mine}</section>
    ${S.all ? '' : `<section class="bots-section"><header>${icon('sparkle', 20)}<h2>Templates</h2><span class="spacer"></span>${more('View all templates', 'templates')}</header><div class="bots-cards bots-five">${X.bots.templates.map((t, i) => `<article class="bots-card bots-template" style="${color(t.color)}"><span class="wf-avatar">${icon(t.icon, 20)}</span><h3>${esc(t.name)}</h3><p class="bots-about">${esc(t.about)}</p>${btn('Use Template', 'newBot', { v: 'tonal', args: [i], label2: `Use Template: ${t.name}` })}</article>`).join('')}</div></section>`}</div>
    ${S.all ? '' : `<section class="bots-create"><span class="bots-spark">${icon('sparkle', 36)}</span><h2>Create Bot</h2><p>Start building your own bot with a simple and powerful interface.</p><ul>${['Add instructions', 'Choose tools', 'Set permissions', 'Run it any time'].map((l) => `<li>${icon('check', 18)}${l}</li>`).join('')}</ul><button type="button" class="btn bots-go" ${go('newBot', null, 'side')}>Create New Bot${icon('arrow', 16)}</button></section>`}</div></div></div>`;
}
function bot(b) {
  const tabs = [['chat', 'Chat'], ['overview', 'Overview'], ['settings', 'Settings']];
  const body = {
    chat: () => `<div class="bots-chat"><nav class="bots-chats" aria-label="Chats">${btn('New chat', 'botClear', { v: 'outlined', i: 'add', args: [b.id] })}<ul>${b.chat.length ? `<li><button type="button" aria-current="true" ${go('nothing')}><span class="ellipsis">${esc(b.chat[0][1])}</span><span class="small muted">just now</span></button></li>` : ''}</ul></nav>
      <section class="bots-talk"><header><h2 class="grow ellipsis">${esc(b.chat[0]?.[1] ?? 'New chat')}</h2></header><div class="wf-log" data-log="bot" role="log" tabindex="0">${b.chat.length ? b.chat.map(([who, t]) => who === 'you' ? `<p class="wf-you">${esc(t)}</p>` : `<div class="wf-answer"><span class="wf-avatar">${icon(b.icon, 16)}</span><div class="grow"><div class="answer wf-text"><p>${esc(t)}</p></div><p class="small muted">${esc(b.model)}</p></div></div>`).join('') : `<div class="bots-hello"><span class="wf-avatar big">${icon(b.icon, 24)}</span><p><strong>${esc(b.name)}</strong></p><p class="muted">${esc(b.about || 'Write your first message below.')}</p></div>`}${b.busy ? `<p class="wf-working">${spin} Working…</p>` : ''}</div>
      ${b.on ? `<form class="wf-composer" data-bot="${b.id}"><textarea aria-label="Message to ${esc(b.name)}" rows="2" maxlength="500" data-field="bot:${b.id}" data-key="bot:${b.id}" placeholder="${b.busy ? 'Working…' : `Write to ${esc(b.name)}…`}"${b.busy ? ' disabled' : ''}>${esc(b.draft)}</textarea><div class="row"><span class="small muted grow">Shift + Enter for a new line.</span><button type="submit" class="wf-send" aria-label="Send"${b.busy ? ' disabled' : ''}>${b.busy ? spin : icon('send', 18)}</button></div></form>` : `<div class="bots-off" role="status"><p class="grow">This bot is off. It takes no messages until you start it.</p>${btn('Start', 'botOn', { i: 'play', args: [b.id, 'low'] })}</div>`}</section></div>`,
    overview: () => `<div class="bots-facts">${card('What it does', 'info', `<p class="bots-text">${esc(b.about || 'It has no instructions yet, so it only knows its name.')}</p>`)}${card('What it may do', 'shield', `<ul class="bots-may">${may(b).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`)}
      ${card('Works with', 'memory', `<dl class="kv"><dt>State</dt><dd>${b.on ? 'On: it takes messages' : 'Off: it takes no messages'}</dd><dt>Model</dt><dd>${esc(b.model)}</dd><dt>Computer</dt><dd>${b.mode === 'chat' ? 'None' : esc(X.nodes[0].name)}</dd><dt>Folder</dt><dd>${b.mode === 'chat' ? 'None' : esc(X.cli.folder)}</dd><dt>Web search</dt><dd>Off</dd><dt>Browser</dt><dd>Off</dd><dt>Knowledge</dt><dd>None</dd></dl>`)}
      ${card('Latest chats', 'chat', b.chat.length ? `<ul class="bots-latest"><li><button type="button" class="link-button ellipsis" ${go('tab', 'chat')}>${esc(b.chat[0][1])}</button><span class="small muted">just now</span></li></ul>` : '<p class="muted">Nobody has written to this bot yet.</p>')}</div>`,
    settings: () => `<div class="bots-settings">${card('About', 'bot', `<form class="stack-12" data-bot-save="${b.id}">${field('Name', input('bName', b.name, 'Name'), 'The bot knows itself by this name.')}${field('Description', area('bAbout', b.about, 'Description', 2, 'One or two sentences for its card.'))}<div class="row"><button type="submit" class="btn btn-filled">Save</button></div></form>`)}
      <div class="stack-12">${card('Model', 'memory', `<dl class="kv"><dt>Model</dt><dd>${esc(b.model)}</dd></dl>${select(`bModel:${b.id}`, b.model, [...new Set([b.model, ...X.models.flatMap((m) => m.models)])], 'Model')}`)}${card('Tools and permissions', 'shield', `${select(`bMode:${b.id}`, b.mode, X.modes.map((m) => [m.id, m.label]), 'Mode')}<ul class="bots-may" style="margin-top:12px">${may(b).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`)}</div></div>`,
  };
  return `<div class="bots"><div class="bots-page" style="${color(b.color)}"><header class="bots-page-head">${ibtn('back', 'All bots', 'bot', null)}<span class="wf-avatar big">${icon(b.icon, 24)}</span><div class="grow"><div class="row"><h1 class="ellipsis">${esc(b.name)}</h1>${botState(b)}</div><p class="small muted ellipsis">${esc(b.about)}</p></div>${b.on ? btn('Stop bot', 'botOn', { v: 'outlined', i: 'stop', args: [b.id] }) : btn('Start', 'botOn', { i: 'play', args: [b.id] })}</header>
    <div class="wf-tabs" role="tablist">${tabs.map(([v, l]) => `<button type="button" role="tab" aria-selected="${S.tab === v}" ${go('tab', v)}>${l}</button>`).join('')}</div><div class="bots-tab-body is-${S.tab}" role="tabpanel" data-scroll="bot-${S.tab}">${body[S.tab]()}</div></div></div>`;
}

/* ================= Workflows (lines and places as in board/layout.ts) ================= */
const CW = 228, FW = 296, CH = 172, FH = 58, GY = 52, GX = 16;
const AG = S.flow.agents;
function rounded(p, radius = 8) {
  p = p.filter((a, i) => !i || a.x !== p[i - 1].x || a.y !== p[i - 1].y);
  let d = `M${p[0].x} ${p[0].y}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]], la = Math.hypot(b.x - a.x, b.y - a.y), lc = Math.hypot(c.x - b.x, c.y - b.y), r = Math.min(radius, la / 2, lc / 2);
    d += ` L${b.x + (a.x - b.x) / la * r} ${b.y + (a.y - b.y) / la * r} Q${b.x} ${b.y} ${b.x + (c.x - b.x) / lc * r} ${b.y + (c.y - b.y) / lc * r}`;
  }
  return `${d} L${p.at(-1).x} ${p.at(-1).y}`;
}
function route(a, b) {
  const start = { x: a.x + a.w / 2, y: a.y + a.h }, end = { x: b.x + b.w / 2, y: b.y };
  if (end.y >= start.y + 24) { const m = Math.max(start.y + 12, end.y - GY / 2); return [rounded([start, { x: start.x, y: m }, { x: end.x, y: m }, end]), end]; }
  const side = end.x > start.x ? Math.max(a.x + a.w, b.x - GX) + GX / 2 - 2 : Math.min(a.x, b.x + b.w + GX) - GX / 2 + 2;
  return [rounded([start, { x: start.x, y: start.y + 14 }, { x: side, y: start.y + 14 }, { x: side, y: end.y - 18 }, { x: end.x, y: end.y - 18 }, end]), end];
}
const depth = (a) => a.after ? 1 + depth(AG.find((x) => x.id === a.after) ?? {}) : 0;
function boxes(narrow) {
  let x = 0, y = 0;
  const at = {};
  for (const a of AG) {
    const w = !a.after && AG.some((k) => k.after === a.id) && !narrow ? FW : CW, h = S.flow.folded.includes(a.id) ? FH : CH;
    at[a.id] = { x, y, w, h };
    if (narrow) y += h + GY; else x += w + 44;
  }
  return at;
}
const WORD = { idle: 'Not started', waiting: 'Waiting', running: 'Running', done: 'Done', stopped: 'Stopped' };
function flow() {
  const F = S.flow, root = host.clientWidth, narrow = root < 760, at = boxes(narrow), all = Object.values(at), running = F.run, sel = AG.find((a) => a.id === F.sel);
  const bw = Math.max(...all.map((b) => b.x + b.w)), bh = Math.max(...all.map((b) => b.y + b.h));
  const cw = root - (root > 720 ? 97 : 85) - (sel && root > 820 ? 348 : 0);
  const zoom = F.zoom ?? Math.min(1, Math.max(.3, (cw - 48) / bw));
  const chh = narrow ? bh * zoom + 90 : 0, count = (k) => AG.filter((a) => a.state === k).length, done = count('done');
  const cards = AG.map((a) => { const b = at[a.id], next = AG.filter((k) => k.after === a.id), fold = F.folded.includes(a.id), first = b.w > CW;
    return `<article class="wf-card ${F.sel === a.id ? 'selected' : ''}" aria-label="${esc(a.name)}" style="${color(a.color)};left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px"><header><span class="wf-avatar">${icon('chat', 18)}</span><div class="wf-title"><button type="button" class="wf-name" ${go('agent', a.id)}>${esc(a.name)}</button><div class="wf-title-row">${state(a.state === 'waiting' || a.state === 'idle' ? '' : a.state, WORD[a.state])}<span class="spacer"></span><button type="button" class="wf-mini" aria-expanded="${!fold}" aria-label="${fold ? 'Open' : 'Fold'} the card of ${esc(a.name)}" ${go('foldCard', a.id)}><span class="${fold ? '' : 'wf-up'}">${icon('chevron', 16)}</span></button><button type="button" class="wf-mini" aria-label="Open ${esc(a.name)}" ${go('agent', a.id, 'more')}>${icon('more', 16)}</button></div></div></header>
      ${fold ? '' : `<p class="wf-purpose">${esc(a.job)}</p><p class="wf-meta">${next.length ? `<span>${icon('agents', 14)}${next.filter((k) => k.state === 'done').length}/${next.length}</span>` : ''}<span class="wf-model">${icon('memory', 14)}<span class="ellipsis">Auto model</span></span>${a.state === 'done' && a.tokens ? `<span>${a.tokens} tok</span>` : ''}</p>
      <form class="wf-prompt" data-ask="${a.id}"><input aria-label="Prompt for ${esc(a.name)}" data-field="ask:${a.id}" data-key="ask:${a.id}" placeholder="${a.state === 'running' ? 'Working…' : first ? 'Enter prompt for this agent…' : 'Enter prompt…'}" value="${esc(F.drafts[a.id] ?? '')}" autocomplete="off" maxlength="300"${a.state === 'running' ? ' disabled' : ''}><button type="submit" aria-label="Send to ${esc(a.name)}"${a.state === 'running' ? ' disabled' : ''}>${a.state === 'running' ? spin : icon('send', 16)}</button></form>`}
      <button type="button" class="wf-port" aria-label="Add an agent after ${esc(a.name)}" ${go('addAgent', a.id)}>${icon('add', 20)}</button></article>`; }).join('');
  const lines = AG.filter((a) => a.after && at[a.after]).map((a) => { const [d, e] = route(at[a.after], at[a.id]); return `<g class="${a.state === 'running' ? 'active' : ''}" style="${color(a.color)}"><path class="wf-line" d="${d}"/><path class="wf-tip" d="M${e.x - 5} ${e.y - 8}L${e.x} ${e.y}L${e.x + 5} ${e.y - 8}Z"/></g>`; }).join('');
  const pills = AG.map((a, i) => ({ a, x: depth(a) * 240, y: 0 })), pw = Math.max(...pills.map((p) => p.x)) + 176;
  const strip = `<div class="wf-flow"><div style="width:${pw}px;height:34px"><svg width="${pw}" height="34" aria-hidden="true">${pills.filter((p) => p.a.after).map((p) => { const from = pills.find((q) => q.a.id === p.a.after); return from ? `<path class="wf-line ${from.a.state === 'done' ? '' : 'waiting'}" style="${color(p.a.color)}" d="M${from.x + 176} 14L${p.x} 14"/>` : ''; }).join('')}</svg>${pills.map((p) => `<button type="button" class="wf-pill is-${p.a.state} ${F.sel === p.a.id ? 'selected' : ''}" style="${color(p.a.color)};left:${p.x}px;top:0;width:176px;height:28px" aria-label="${esc(p.a.name)}: ${WORD[p.a.state]}" ${go('agent', p.a.id, 'pill')}><i aria-hidden="true"></i><span class="ellipsis">${esc(p.a.name)}</span></button>`).join('')}</div></div>`;
  const panel = sel ? `<aside class="wf-panel" aria-label="Agent: ${esc(sel.name)}" style="${color(sel.color)}"><header><span class="wf-avatar big">${icon('chat', 22)}</span><div class="grow"><div class="row"><h2 class="ellipsis">${esc(sel.name)}</h2>${state(sel.state, WORD[sel.state])}</div><p class="small muted wf-two-lines">${esc(sel.job)}</p></div>${ibtn('close', 'Close the panel', 'agent', null)}</header><div class="wf-tab-body" data-scroll="panel"><section class="wf-chat"><div class="wf-log" data-log="agent" role="log" tabindex="0">${sel.said.length ? sel.said.map(([q, t]) => `<p class="wf-you">${esc(q)}</p>${t ? `<div class="wf-answer"><span class="wf-avatar">${icon('chat', 16)}</span><div class="grow wf-text">${esc(t)}</div></div>` : ''}`).join('') : '<p class="muted small wf-empty-chat">Nothing here yet. Write to this agent below, or run the workflow.</p>'}${sel.state === 'running' ? `<p class="wf-working">${spin} Working…</p>` : ''}</div></section></div></aside>` : '';
  return `<div class="wf-screen"><div class="wf-board"><header class="wf-head"><span class="wf-avatar big">${icon('workflows', 22)}</span><div class="wf-head-title"><div class="row"><h1 class="ellipsis">${esc(X.workflow.name)}</h1>${running ? state('running', `Running · ${done} of ${AG.length} finished`) : F.last === 'stopped' ? state('stopped', 'Last run: stopped just now') : state('done', 'Last run: finished just now')}</div><p class="wf-counts small muted"><span>${AG.length} agents</span><span>${count('running')} running</span><span>${done} done</span></p></div>
    <span class="spacer"></span><div class="segmented" role="group"><button type="button" aria-pressed="true" ${go('nothing', 'agents')}>${icon('agents', 16)}Agents</button><button type="button" aria-pressed="false" ${go('not', 'Workflows made of steps')}>${icon('list', 16)}Steps</button></div>${running ? btn('Stop', 'stopFlow', { v: 'outlined', i: 'stop' }) : btn('Run workflow', 'runDialog', { i: 'play' })}${btn('Add block', 'addAgent', { v: 'tonal', i: 'add', args: [null] })}${ibtn('list', 'Runs', 'not', 'The list of runs')}<div class="wf-menu-wrap"><button type="button" class="btn btn-outlined" aria-haspopup="menu" aria-expanded="${S.menu === 'view'}" ${go('menu', 'view')}>View ${icon('chevron', 16)}</button>${S.menu === 'view' ? `<div class="menu" role="menu"><button role="menuitem" ${go('foldTo', false)}>${icon('expand', 16)}Open all cards</button><button role="menuitem" ${go('foldTo', true)}>${icon('collapse', 16)}Fold all cards</button></div>` : ''}</div>${running ? `<div class="wf-progress"><div style="width:${done / AG.length * 100}%"></div></div>` : ''}</header>
    <div class="wf-main ${sel ? 'with-panel' : ''}"><div class="wf-left" data-scroll="board"${narrow ? ' style="overflow-y:auto"' : ''}><div class="wf-canvas" data-canvas style="touch-action:pan-y;${narrow ? `flex:none;height:${chh}px` : ''};background-size:22px 22px"><div class="wf-world" style="transform:translate(${Math.max(16, (cw - bw * zoom) / 2) + (F.pan?.x ?? 0)}px,${narrow ? 62 : `calc(${F.pan?.y ?? 0}px + 64px)`}${narrow ? 'px' : ''}) scale(${zoom})"><svg class="wf-lines" aria-hidden="true">${lines}</svg>${cards}</div>
      <div class="wf-zoom">${ibtn('minus', 'Zoom out', 'zoom', -1)}<button type="button" class="wf-percent" title="Back to 100%" ${go('zoom', 0)}>${Math.round(zoom * 100)}%</button>${ibtn('add', 'Zoom in', 'zoom', 1)}${ibtn('fit', 'Show the whole workflow', 'zoom', null)}</div></div>
      <div class="wf-below"${narrow ? ' style="min-height:0"' : ''}><section class="wf-box grow"><div class="row">${icon('route', 16)}<h3>Dependencies &amp; Flow</h3><span class="spacer"></span>${narrow ? '' : '<span class="wf-legend small muted"><i class="solid"></i> answer given<i class="dashed"></i> waits for the answer</span>'}</div>${strip}</section>
      <section class="wf-box wf-quick" aria-label="Quick actions"><h3>Quick Actions</h3><button type="button" ${go('addAgent', F.sel, 'q')}>${icon('add', 16)}${sel ? 'Add sub-agent' : 'Add agent'}</button><button type="button"${running || !sel ? ' disabled' : ''} ${go('runFrom')}>${icon('play', 16)}Run from selected</button><button type="button"${running ? '' : ' disabled'} ${go('stopFlow', 'q')}>${icon('stop', 16)}Stop all</button><button type="button" ${go('foldAll')}>${icon(F.folded.length ? 'expand' : 'collapse', 16)}${F.folded.length ? 'Open all' : 'Collapse all'}</button></section></div></div>${panel}</div></div></div>`;
}
async function runFlow(text, from) {
  const F = S.flow, mine = F.run = {}, some = from ? AG.slice(AG.findIndex((a) => a.id === from)) : AG;
  F.last = true;
  for (const a of some) a.state = 'waiting';
  draw();
  for (const a of some) {
    a.state = 'running'; a.said = [[text, '']]; draw();
    await wait(1500);
    if (F.run !== mine) return;
    a.said = [[text, a.says ?? 'This is an example answer. In the real app, the model of this agent writes it.']]; a.state = 'done'; a.tokens ||= 40 + Math.round(Math.random() * 60);
    draw();
  }
  await wait(300);
  if (F.run !== mine) return;
  F.run = null; draw();
}
function stopFlow() { S.flow.run = null; S.flow.last = 'stopped'; for (const a of AG) if (a.state === 'running' || a.state === 'waiting') a.state = 'stopped'; }

/* ================= Knowledge ================= */
function hits() {
  const K = S.kn, words = K.q.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? [], out = [];
  for (const c of K.only ? [K.all[K.open]] : K.all) for (const d of c.docs) for (const t of d.text) {
    const has = t.toLowerCase(), n = words.filter((w) => has.includes(w)).length;
    if (n) out.push({ score: n / words.length * .9, t, from: `${c.name}/${d.file}` });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, K.most);
}
function knowledge() {
  const K = S.kn, q = K.find.trim().toLowerCase(), c = K.all[K.open];
  const docs = (n) => `${n} document${n === 1 ? '' : 's'}`;
  return `<div class="kn" data-scroll="kn"><section class="kn-side" aria-label="Collections"><div class="row"><h2 class="grow">Collections</h2>${btn('New collection', 'newCollection', { v: 'outlined', i: 'add' })}</div><div class="kn-find">${icon('search', 18)}${input('knFind', K.find, 'Search collections', 'Search collections…', '')}</div>
    <ul class="kn-list">${K.all.map((x, i) => [x, i]).filter(([x]) => `${x.name} ${x.about}`.toLowerCase().includes(q)).map(([x, i]) => `<li class="kn-item ${i === K.open ? 'open' : ''}">${icon('folder')}<div class="grow"><button type="button" class="kn-open" aria-pressed="${i === K.open}" ${go('collection', i)}>${esc(x.name)}</button><div class="kn-about">${esc([x.about, x.type.toLowerCase()].filter(Boolean).join(' · '))}</div><div class="kn-foot">${chip(docs(x.docs.length))}</div></div></li>`).join('') || '<li class="muted">No collection has these words.</li>'}</ul></section>
    <div class="kn-main" data-scroll="kn-main"><div class="kn-inner"><div class="kn-head"><div class="kn-title"><h1>${esc(c.name)}</h1><dl class="kn-facts"><div><dt>Type</dt><dd>${chip(esc(c.type))}</dd></div><div><dt>Status</dt><dd>${chip(`${dot(c.docs.length ? 'var(--success)' : 'var(--text-2)')}${c.docs.length ? 'Ready' : 'Empty'}`)}</dd></div></dl></div><div class="row">${btn('Upload documents', 'not', { i: 'upload', args: ['Upload documents'] })}</div></div>
    <section class="card kn-card" aria-label="Documents">${c.docs.length ? `<ul class="kn-docs" tabindex="0">${c.docs.map((d) => `<li><span style="color:var(--success)">${icon('check')}</span><div class="grow"><div>${esc(d.file)}</div><div class="small muted">${d.text.length} chunk${d.text.length === 1 ? '' : 's'} · ${d.kb.toFixed(1)} KB</div></div></li>`).join('')}</ul>` : `<div class="kn-empty"><span class="kn-tile">${icon('folder', 28)}</span><h2>No documents in this collection</h2><p class="muted">Upload files, and bots, agents and chats can find what is in them.</p></div>`}</section>
    <section class="card kn-card kn-try"><div class="kn-try-head"><span class="kn-tile small">${icon('search')}</span><div><h2>Retrieval playground</h2><p class="small muted">See which passages a question finds, before a bot or an agent uses them.</p></div></div><form class="stack-12" data-retrieve><div class="kn-find">${icon('search', 18)}${input('knQ', K.q, 'Query', K.only ? `Ask something about ${c.name}…` : 'Ask something about all collections…', '')}</div><div class="kn-try-row"><label class="checkbox"><input type="checkbox" data-field="knOnly" data-key="f-knOnly"${K.only ? ' checked' : ''}>Only in ${esc(c.name)}</label><div class="row">${select('knMost', String(K.most), [['5', 'Up to 5'], ['10', 'Up to 10'], ['20', 'Up to 20']], 'Most results')}<button type="submit" class="btn btn-filled" data-key="retrieve">${icon('search', 18)}Retrieve</button></div></div></form>
    ${K.hits === null ? '<p class="kn-none">The passages appear here.</p>' : K.hits.length ? `<ul class="kn-hits" aria-label="Results">${K.hits.map((x) => `<li><span class="mono">${x.score.toFixed(2)}</span><div class="grow"><div class="kn-text">${esc(x.t)}</div><div class="small muted">${esc(x.from)}</div></div></li>`).join('')}</ul>` : '<p class="kn-none" role="status">No results.</p>'}</section></div></div></div>`;
}

/* ================= Settings: Usage, Appearance, About, Providers ================= */
const big = (m) => m >= 10 ? `${m.toFixed(1)}M` : m >= 1 ? `${m.toFixed(2)}M` : `${Math.round(m * 1000)}K`;
const money = (n) => `$${n.toFixed(2)}`, pct = (a, b) => `${(100 * a / b).toFixed(1)}%`;
function usage() {
  const U = X.usage, f = { 7: .38, 30: 1, 90: 2.1 }[S.days], all = U.models.reduce((s, m) => s + m.tokens, 0) * f, prov = [];
  for (const m of U.models) { let p = prov.find((x) => x.name === m.provider); if (!p) prov.push(p = { name: m.provider, logo: m.logo, tokens: 0, cost: null, note: m.note, word: m.word }); p.tokens += m.tokens * f; if (m.cost !== null) p.cost = (p.cost ?? 0) + m.cost * f; }
  const cost = prov.reduce((s, p) => s + (p.cost ?? 0), 0), priced = prov.filter((p) => p.cost !== null).reduce((s, p) => s + p.tokens, 0);
  const n = S.days, base = Array.from({ length: n }, (_, i) => U.days[(U.days.length * 3 - n + i) % U.days.length]), sum = base.reduce((a, b) => a + b, 0), unit = S.measure === 'cost' ? cost : all;
  const last = new Date(`${D.app.released}T12:00:00Z`), name = (i) => new Date(last - (n - 1 - i) * 864e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const W = 640, H = 240, L = 46, vals = base.map((d) => d / sum * unit), step = [.05, .1, .2, .5, 1, 2, 4, 5, 10].find((s) => Math.max(...vals) / s <= 4) ?? 20, top = Math.ceil(Math.max(...vals) / step) * step;
  const x = (i) => L + i / (n - 1) * (W - L - 6), y = (v) => H - 24 - v / top * (H - 40), series = prov.slice(0, 3);
  let under = vals.map(() => 0);
  const layers = [...series.map((p, i) => ({ share: (S.measure === 'cost' ? (p.cost ?? 0) / cost : p.tokens / all), c: `s${i + 1}` })), { share: S.measure === 'cost' ? 0 : prov.slice(3).reduce((s, p) => s + p.tokens, 0) / all, c: 's4' }].filter((l) => l.share > 0).map((l) => {
    const from = under, to = vals.map((v, i) => from[i] + v * l.share); under = to;
    const up = to.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
    return `<path class="usage-fill ${l.c}" d="${up}${from.map((v, i) => `L${x(n - 1 - i).toFixed(1)} ${y(from[n - 1 - i]).toFixed(1)}`).join('')}Z"${l.c === 's4' ? ' fill="var(--border)"' : ''}/><path class="usage-line ${l.c}" d="${up}"/>`;
  }).join('');
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const chart = `<div class="usage-chart"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${S.measure === 'cost' ? 'Cost' : 'Tokens'} of each day, example numbers">${ticks.map((t) => `<line x1="${L}" x2="${W - 6}" y1="${y(t)}" y2="${y(t)}" stroke="var(--border)"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${S.measure === 'cost' ? `$${+t.toFixed(2)}` : t ? `${+t.toFixed(2)}M` : 0}</text>`).join('')}${layers}<text x="${L}" y="${H - 4}">${name(0)}</text><text x="${(W + L) / 2}" y="${H - 4}" text-anchor="middle">${name(n >> 1)}</text><text x="${W - 6}" y="${H - 4}" text-anchor="end">${name(n - 1)}</text></svg></div>`;
  const src = {}; for (const m of U.models) src[m.source] = (src[m.source] ?? 0) + m.tokens * f;
  const tile = (a, b, c) => `<div><dt>${a}</dt><dd>${b}</dd><dd class="usage-tile-note">${c}</dd></div>`;
  const models = `<table class="table usage-table"><thead><tr><th>Model</th><th class="num">Tokens</th><th class="num">Share</th><th class="num">Cost</th></tr></thead><tbody>${U.models.map((m) => `<tr><td><div class="row">${logo(m.logo, m.provider, 24)}<div class="usage-model"><div>${esc(m.model)}</div><div class="small muted">${esc(m.provider)}</div></div></div></td><td class="num">${big(m.tokens * f)}</td><td class="num muted">${pct(m.tokens * f, all)}</td><td class="num">${m.cost === null ? `<span class="muted">${esc(m.word)}</span>` : money(m.cost * f)}<div class="small muted">${esc(m.note)}</div></td></tr>`).join('')}</tbody></table>`;
  const perDay = `<table class="table usage-table"><thead><tr><th>Day</th><th class="num">Tokens</th><th class="num">Cost</th></tr></thead><tbody>${base.map((d, i) => [d, i]).reverse().slice(0, 10).map(([d, i]) => `<tr><td>${name(i)}</td><td class="num">${d ? big(d / sum * all) : '—'}</td><td class="num">${d ? money(d / sum * cost) : '—'}</td></tr>`).join('')}</tbody></table>`;
  return `<div class="page usage"><div class="page-head"><div><h1>Usage</h1><p class="muted">${name(0)} to ${name(n - 1)}</p></div>${chip(`${icon('info', 14)} Example numbers`)}<span class="spacer"></span>${seg('days', S.days, [[7, '7 days'], [30, '30 days'], [90, '90 days']])}</div>
    <div class="usage-top"><section><h2 class="usage-label">Tokens used</h2><div class="usage-hero">${big(all)}</div><p class="usage-cost">${money(cost)}<span class="muted"> at public API prices *</span></p><p class="small muted">* What ${pct(priced, all)} of these tokens cost with a normal API key. A plan or a free key costs you less.</p><ul class="usage-providers">${prov.map((p) => `<li><div class="row">${logo(p.logo, p.name)}<span class="grow ellipsis">${esc(p.name)}</span><span class="num">${big(p.tokens)}</span></div><div class="usage-bar"><div style="width:${100 * p.tokens / all}%"></div></div><div class="small muted">${pct(p.tokens, all)} of tokens · ${p.cost === null ? esc(p.word) : `${money(p.cost)} ${esc(p.note)}`}</div></li>`).join('')}</ul></section>
    <section class="usage-chart-side"><div class="usage-chart-head"><div class="usage-chart-title"><h2>Each day</h2><p class="small muted">${S.measure === 'cost' ? 'Only the known costs' : `${big(all / base.filter(Boolean).length)} on a day with work`}</p></div>${seg('measure', S.measure, [['tokens', 'Tokens'], ['cost', 'Cost']])}<div class="usage-legend">${series.map((p, i) => `<span><i class="usage-key s${i + 1}"></i>${logo(p.logo, p.name, 16)}${esc(p.name)}</span>`).join('')}${prov.length > 3 ? `<span><i class="usage-key s4"></i>${esc(prov.length === 4 ? prov[3].name : 'Other')}</span>` : ''}</div></div>${chart}</section></div>
    <dl class="usage-tiles">${tile('Requests', num(Math.round(U.requests * f)), `${U.failed} failed, ${U.stopped} stopped`)}${tile('Cached input', U.cached, 'from the cache')}${tile('Output', U.output, `${U.reasoning} of it is reasoning`)}${tile('Really billed', money((prov.find((p) => p.note === 'billed')?.cost) ?? 0), `reported by ${prov.find((p) => p.note === 'billed')?.name ?? '—'}`)}</dl>
    <div class="usage-bottom"><section><div class="usage-section-head"><h2>Breakdown</h2><span class="spacer"></span>${seg('by', S.by, [['model', 'Model'], ['day', 'Day']])}</div><div class="usage-scroll">${S.by === 'model' ? models : perDay}</div></section><section><div class="usage-section-head"><h2>Where the costs come from</h2></div><dl class="usage-sources">${Object.entries(src).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd class="num">${pct(v, all)}</dd></div>`).join('')}</dl><p class="small muted">Share of the tokens. ${esc(U.prices)}</p></section></div></div>`;
}
const appearance = () => `<div class="page stack-12" style="max-width:760px"><h1>Appearance</h1>${card('Theme', 'palette', `<div class="stack-8">${seg('theme', S.theme, [['light', 'Light', 'sun'], ['dark', 'Dark', 'moon']])}<p class="small muted">The button at the top right does the same. The app remembers it on this computer.</p></div>`)}</div>`;
const about = () => `<div class="page stack-12" style="max-width:760px"><h1>About</h1><section class="card"><div class="row" style="gap:14px"><img src="assets/logo.jpg" alt="" width="56" height="56" style="border-radius:12px"><div><h2 style="font-size:20px">Lycosa</h2><p class="muted">Version ${esc(D.app.version)} · controller ${esc(D.app.version)}</p></div></div></section>
  ${card('Links', 'link', `<div class="about-links">${[['github', 'Lycosa on GitHub', 'The code and every release'], ['guide', 'Guide', 'How to set up and use Lycosa'], ['changes', 'What is new', 'The changes of each version'], ['license', 'License', 'MIT'], ['notices', 'The work of others', 'Icons, logos and programs in Lycosa, and their licenses']].map(([k, l, help]) => `<a class="settings-row" style="text-decoration:none" href="${esc(D.links[k])}" target="_blank" rel="noopener"><span class="grow"><span class="settings-name">${l}</span><span class="settings-help">${help}</span></span>${icon('arrow', 16)}</a>`).join('')}</div>`)}</div>`;
function providers() {
  const P = X.providers, q = S.pq.trim().toLowerCase(), on = new Set(P.connected), total = P.groups.reduce((s, g) => s + g.names.split(' | ').length, 0);
  const groups = P.groups.map((g) => { const list = g.names.split(' | ').filter((n) => (!S.pOnly || on.has(n)) && n.toLowerCase().includes(q)).sort((a, b) => on.has(b) - on.has(a) || a.localeCompare(b));
    return list.length ? `<section class="stack-12" aria-label="${esc(g.title)}"><div><h2 style="margin-bottom:2px">${esc(g.title)} <span class="small muted">(${list.length})</span></h2><p class="small muted">${esc(g.help)}</p></div>${list.map((n) => `<section class="card"><div class="row wrap"><h2>${esc(n)}</h2>${chip(esc(g.chip))}<span class="spacer"></span>${btn(on.has(n) ? 'Add account' : 'Connect', 'not', { v: 'text', i: 'link', args: [`Connect ${n}`], label2: `Connect ${n}` })}</div><p class="small muted row" style="margin-top:6px">${on.has(n) ? `${dot('var(--success)')} Connected (example)` : '<span class="dot" style="border:1.5px solid var(--text-2);width:12px;height:12px"></span> Not connected'}</p></section>`).join('')}</section>` : ''; }).join('');
  return `<div class="page stack-12"><div class="page-head" style="margin-bottom:0"><h1>AI Providers</h1></div><p class="small muted">Agents call models through Lycosa's LLM layer; they never see a provider or a key. Keys are encrypted on the controller.</p><div class="card row top">${icon('star')}<div class="grow"><div>${esc(P.default)}</div><div class="small muted">Your default</div></div></div>
    <div class="row wrap" style="gap:12px"><input class="input grow" type="search" data-field="pq" data-key="f-pq" aria-label="Search providers" placeholder="Search ${total} providers" value="${esc(S.pq)}" style="min-width:200px"><label class="row small"><input type="checkbox" data-field="pOnly" data-key="f-pOnly"${S.pOnly ? ' checked' : ''}>Connected only</label></div>${groups || `<p class="small muted">No provider matches “${esc(S.pq.trim())}”.</p>`}</div>`;
}
/** A page of the app that the demo doesn't copy says so. */
const notHere = (id) => { const e = [...X.settings.own, ...X.settings.system, ...X.menu].find((x) => x.id === id); return `<div class="kn-empty" style="padding-top:90px"><span class="kn-tile">${icon(e?.icon ?? 'info', 28)}</span><h2>${esc(e?.label ?? id)}</h2><p class="muted">${esc(e?.help ?? '')}</p><p class="muted">This page isn't in the demo. You find it in the real app.</p></div>`; };

const SCREENS = { nodes, tasks: cli, bots, workflows: flow, knowledge, usage, appearance, about, providers };

/* ================= dialogs ================= */
const models = (r) => X.models.find((m) => m.route === r) ?? X.models[0];
const DIALOGS = {
  newSession: () => ['New session', 430, field('Session name', input('name', S.form.name ?? '', 'Session name', 'e.g. Newsletter')), 'Create'],
  sessionSettings: () => { const F = S.form, m = models(F.route), ag = F.mode !== 'chat';
    return [`Settings · ${byId(F.id)?.name}`, 590, `${field('Session name', input('name', F.name, 'Session name'))}${field('Route', select('route', F.route, X.models.map((x) => x.route), 'Route'))}${field('Mode', select('mode', F.mode, X.modes.map((x) => [x.id, `${x.label}: ${x.help}`]), 'Mode'))}
      ${ag ? `<div class="stack-12 cli-agent-settings">${m.node ? '<p class="error-text small">Agent modes need an account or an LLM route. Choose one above.</p>' : ''}${field('Computer (runs the tools)', select('node', F.node, X.nodes.filter((n) => n.status === 'online').map((n) => n.name), 'Computer'))}${field('Workspace folder', select('folder', X.cli.folder, [X.cli.folder], 'Workspace folder'))}${m.node ? '' : `<label class="row small"><input type="checkbox" checked data-field="consent" data-key="f-consent">This model runs in the cloud. Files the agent reads may be sent to the provider.</label>`}</div>` : ''}
      ${field('Model', select('model', F.model, m.models, 'Model'))}${m.effort ? field('Effort', select('effort', F.effort, m.effort, 'Effort'), 'How much the model thinks before it answers. More is slower, and uses more of your plan or credit.') : ''}`, 'Save settings', ag && m.node]; },
  deleteSession: () => ['Delete session?', 430, `<p>Delete “${esc(byId(S.form.id)?.name)}” from this workspace? This cannot be undone. Executed tasks remain in task history.</p>`, 'Delete session', false, 'danger'],
  botDelete: () => ['Delete this bot?', 430, `<p>“${esc(S.bots.find((b) => b.id === S.form.id)?.name)}” and its chats will be deleted. This cannot be undone.</p>`, 'Delete', false, 'danger'],
  templates: () => ['Templates', 640, `<ul class="bots-templates">${X.bots.templates.map((t, i) => `<li style="${color(t.color)}"><span class="wf-avatar">${icon(t.icon, 18)}</span><div class="grow"><h3>${esc(t.name)}</h3><p class="muted">${esc(t.about)}</p></div>${btn('Use', 'newBot', { v: 'outlined', args: [i, 'list'], label2: `Use ${t.name}` })}</li>`).join('')}</ul>`, null],
  newBot: () => ['New Bot', 560, `${field('Name', input('name', S.form.name ?? '', 'Name', 'e.g. Store Assistant'))}${field('Instructions', area('about', S.form.about ?? '', 'Instructions', 3, 'What should this bot do, and how?'))}${field('Model', select('model', S.form.model ?? X.models[0].models[0], X.models.flatMap((m) => m.models), 'Model'))}${field('Tools and permissions', select('mode', S.form.mode ?? 'chat', X.modes.map((x) => [x.id, `${x.label}: ${x.help}`]), 'Mode'), 'A new bot can only talk until you choose something else.')}`, 'Create bot'],
  runDialog: () => [S.form.from ? `Run from ${AG.find((a) => a.id === S.form.from)?.name}` : 'Run workflow', 480, `${field('What should they do?', area('text', S.form.text ?? X.workflow.prompt, 'What should they do?', 4))}<p class="small muted">${AG.length} agents get this text, their own job, and the answers of the agents before them.</p>`, 'Run'],
  addAgent: () => ['New agent', 480, `${field('Name', input('name', S.form.name ?? '', 'Name', 'e.g. Backend Agent'))}${field('Job', area('job', S.form.job ?? '', 'Job', 3, 'e.g. Implement backend services and APIs.'))}`, 'Create agent'],
  newCollection: () => ['New collection', 420, `${field('Name', input('name', S.form.name ?? '', 'Name', 'product-docs'))}${field('Description (optional)', input('about', S.form.about ?? '', 'Description (optional)'))}`, 'Create'],
};
function dialog() {
  if (!S.dialog) return '';
  const [title, width, body, ok, off, v = 'filled'] = DIALOGS[S.dialog]();
  return `<div class="overlay" data-overlay><form class="dialog" role="dialog" aria-modal="true" aria-label="${esc(title)}" style="max-width:${width}px" data-dialog><div class="dialog-head"><h2>${esc(title)}</h2></div><div class="dialog-body stack-12" data-scroll="dialog">${body}</div><div class="dialog-actions">${btn(ok ? 'Cancel' : 'Close', 'close', { v: 'text' })}${ok ? `<button type="submit" class="btn btn-${v}" data-key="ok"${off ? ' disabled' : ''}>${esc(ok)}</button>` : ''}</div></form></div>`;
}
/** What the button of each dialog does. false: something is missing. */
const DONE = {
  newSession: (f) => { if (!f.name?.trim()) return false; const s = { id: `s${ids++}`, name: f.name.trim(), mode: 'chat', tokens: 0, model: X.models[0].models[0], node: X.nodes[0].name, effort: 'Default', status: 'idle', draft: '', log: [] }; S.sessions.push(s); S.chosen = s.id; },
  sessionSettings: (f) => { const s = byId(f.id); if (!f.name.trim()) return false; Object.assign(s, { name: f.name.trim(), mode: f.mode, model: f.model, effort: f.effort, node: f.node, route: f.route }); s.log.push({ note: `Settings saved: ${mode(f.mode).label}, ${f.model}.` }); },
  deleteSession: (f) => { S.sessions = S.sessions.filter((s) => s.id !== f.id); S.chosen = S.sessions[0]?.id; },
  botDelete: (f) => { S.bots = S.bots.filter((b) => b.id !== f.id); S.sub = null; },
  newBot: (f) => { if (!f.name?.trim()) return false; const t = X.bots.templates[f.t]; const b = { id: `b${ids++}`, name: f.name.trim(), about: f.about?.trim() ?? '', icon: t?.icon ?? 'bot', color: t?.color ?? null, mode: f.mode ?? 'chat', model: f.model ?? X.models[0].models[0], on: true, chat: [], draft: '' }; S.bots.unshift(b); S.sub = b.id; S.tab = 'chat'; },
  runDialog: (f) => { const t = (f.text ?? X.workflow.prompt).trim(); if (!t) return false; void runFlow(t, f.from); },
  addAgent: (f) => { if (!f.name?.trim()) return false; const after = f.after ?? AG.at(-1).id; AG.push({ id: `a${ids++}`, name: f.name.trim(), job: f.job?.trim() || 'No job yet. Open the agent to give it one.', color: ['#5b8def', '#2ba8a0', '#e2725b', '#d9608f'][AG.length % 4], after, state: 'idle', said: [] }); S.flow.zoom = null; },
  newCollection: (f) => { if (!f.name?.trim()) return false; S.kn.all.push({ name: f.name.trim(), about: f.about?.trim() ?? '', type: 'Keyword search', docs: [] }); S.kn.open = S.kn.all.length - 1; S.kn.hits = null; },
};

/* ================= what a click does ================= */
const openDialog = (name, form = {}) => { S.dialog = name; S.form = form; S.menu = null; S.opener = focused(); };
const ACT = {
  nothing() {}, close() { S.dialog = null; },
  not(what) { toast(`${what}: only in the real app. This is a demo.`); S.menu = null; },
  page(id) { S.page = id; S.panel = false; S.menu = null; S.sub = null; S.node = null; S.all = false; },
  settings() { S.panel = !S.panel; if (S.panel) S.focus = '.settings-row'; },
  theme(t) { S.theme = t; }, menu(m) { S.menu = S.menu === m ? null : m; },
  // CLI
  choose(id) { S.chosen = id; }, space(w) { S.space = w; S.menu = null; }, fold(id) { const s = byId(id); s.folded = !s.folded; },
  newSession() { openDialog('newSession'); },
  sessionSettings(id) { const s = byId(id); openDialog('sessionSettings', { id, name: s.name, mode: s.mode, model: s.model, effort: s.effort, node: s.node, route: s.route ?? X.models.find((m) => m.models.includes(s.model))?.route ?? X.models[0].route }); },
  deleteSession(id) { openDialog('deleteSession', { id }); },
  yes(id, at, always) { const s = byId(id), l = s.log[at]; l.decided = true; s.log.push({ note: `Decision: approved${always ? ` · won't ask again for ${l.rule}` : ''}` }); void play(s, X.cli.after[l.then]); },
  no(id, at) { const s = byId(id); s.log[at].decided = true; s.log.push({ note: 'Decision: rejected' }); void play(s, X.cli.after.no); },
  undo(id, at) { const s = byId(id), l = s.log[at]; l.undo = false; const made = /^created/.test(l.changed); s.log.push({ note: made ? 'Undone: restored 0, removed 1' : 'Undone: restored 1, removed 0' }); },
  stop(id) { const s = byId(id); s.turn++; s.status = 'idle'; s.log.push({ note: 'Stopped.' }); },
  // Nodes
  node(i) { S.node = i; }, view(v) { S.view = v; }, async scan() { S.scan = 'busy'; draw(); await wait(1300); S.scan = 'done'; draw(); },
  // Bot
  bot(id, tab) { S.sub = id; S.tab = tab ?? 'chat'; S.menu = null; }, tab(t) { S.tab = t; }, botsAll(v) { S.all = v; }, clearFind() { S.find = ''; },
  botOn(id) { const b = S.bots.find((x) => x.id === id); b.on = !b.on; S.menu = null; toast(`${b.name} is ${b.on ? 'on' : 'off'}`); },
  botCopy(id) { const b = S.bots.find((x) => x.id === id); S.bots.splice(S.bots.indexOf(b) + 1, 0, { ...copy(b), id: `b${ids++}`, name: `${b.name} 2`, chat: [] }); S.menu = null; toast(`${b.name} 2 made`); },
  botDelete(id) { openDialog('botDelete', { id }); }, botClear(id) { S.bots.find((x) => x.id === id).chat = []; },
  templates() { openDialog('templates'); }, newBot(i) { const t = X.bots.templates[i]; openDialog('newBot', t ? { t: i, name: t.name, about: t.about, mode: t.mode } : {}); },
  // Workflows
  agent(id) { S.flow.sel = S.flow.sel === id ? null : id; if (S.flow.sel) S.flow.zoom = null; }, foldCard(id) { const f = S.flow.folded; f.includes(id) ? f.splice(f.indexOf(id), 1) : f.push(id); },
  foldTo(all) { S.flow.folded = all ? AG.map((a) => a.id) : []; S.menu = null; },
  foldAll() { S.flow.folded = S.flow.folded.length ? [] : AG.map((a) => a.id); }, runDialog() { openDialog('runDialog'); }, runFrom() { openDialog('runDialog', { from: S.flow.sel }); }, stopFlow() { stopFlow(); },
  addAgent(after) { openDialog('addAgent', { after }); },
  zoom(d) { const now = +root.querySelector('.wf-percent').textContent.slice(0, -1) / 100; S.flow.zoom = d === null ? null : d === 0 ? 1 : Math.min(1.5, Math.max(.3, now * (d > 0 ? 1.2 : 1 / 1.2))); if (d === null) S.flow.pan = null; },
  // Knowledge
  collection(i) { S.kn.open = i; S.kn.hits = null; }, newCollection() { openDialog('newCollection'); },
  // Usage
  days(d) { S.days = d; }, measure(m) { S.measure = m; }, by(b) { S.by = b; },
};
function toast(text) { S.toast = text; clearTimeout(toast.t); toast.t = setTimeout(() => { S.toast = null; draw(); }, 3200); }

/* ================= the window ================= */
const root = host.attachShadow({ mode: 'open' });
root.innerHTML = `<link rel="stylesheet" href="assets/app/app-ui.css"><style>
  :host{display:block;position:relative;text-align:start;font-weight:400;letter-spacing:normal}
  .app-root{height:100%;position:relative;overflow:hidden;container:app / size}
  .app-root:not(.ready){visibility:hidden}
  .shell{height:100%}
  .cli-grid{grid-auto-rows:minmax(330px,1fr)}
  .btn,.icon-btn,.nav-item{-webkit-tap-highlight-color:transparent}
  .menu{max-width:calc(100cqw - 24px)}
  /* a phone: the app has no window this small. The menu gets narrower, the pages stay. */
  @container app (max-width:520px){
    .shell{grid-template-columns:66px minmax(0,1fr)}
    .nav{padding:8px 3px}.nav-item{font-size:10.5px;padding:10px 0;min-height:52px}
    .nav-settings{bottom:-8px;margin:auto -3px -8px;padding:0 3px 8px}
    .settings-panel{left:8px;width:calc(100cqw - 16px)}
    .cli-card-actions{margin-left:0}.cli-badge{display:none}.cli-content{padding:10px}
    .overlay{padding:10px}.page{padding:12px}
    .bots-home{padding:12px}.bots-banner>div{padding:14px 16px}.bots-banner h2{font-size:22px}
    .wf-head{padding:10px}.wf-head .btn{padding:0 10px;font-size:13px}
    .shell-header .chip{max-width:150px!important}
    .usage{padding:14px 12px}
    .cli-header{padding:10px}.cli-heading{flex:1 1 100%}.cli-controls{margin-left:0;max-width:100%;min-width:0}.cli-workspace-button span:not(.dot){display:none}.cli-workspace-button strong{max-width:110px}.cli-controls{gap:6px}
    .kn-main{padding:12px}.kn-try{padding:14px}.kn-try-row .row{flex-wrap:wrap}
    .bots-section>header,.kn-side>.row,.cli-card-title{flex-wrap:wrap}.cli-session-select{flex:1 1 100%}
  }
  @container app (max-width:900px){.usage-top,.usage-bottom{grid-template-columns:minmax(0,1fr);gap:24px}.usage-tiles{grid-template-columns:1fr 1fr}.usage-tiles>div+div{border-left:0}}
  .usage-tiles{grid-template-columns:repeat(4,minmax(0,1fr))}
</style><div class="app-root"></div>`;
const app = root.querySelector('.app-root');
root.querySelector('link').addEventListener('load', () => { app.classList.add('ready'); draw(); });

const focused = () => root.activeElement?.dataset.key ?? null;
function draw() {
  host.dataset.theme = S.theme;
  frame.dataset.theme = S.theme;
  const key = focused(), at = root.activeElement, sel = at && 'selectionStart' in at && /^(text|search|textarea)$/.test(at.type) ? [at.selectionStart, at.selectionEnd] : null;
  const scroll = Object.fromEntries([...app.querySelectorAll('[data-scroll]')].map((e) => [e.dataset.scroll, e.scrollTop]));
  const mainTop = app.querySelector('.main')?.scrollTop ?? 0, same = draw.page === `${S.page}/${S.sub}/${S.node}`;
  const logs = Object.fromEntries([...app.querySelectorAll('[data-log]')].map((e) => [e.dataset.log, [e.scrollTop, e.childElementCount]]));
  draw.page = `${S.page}/${S.sub}/${S.node}`;
  const inSettings = [...X.settings.own, ...X.settings.system].some((e) => e.id === S.page);
  const line = (e) => `<button type="button" role="menuitem" class="settings-row"${S.page === e.id ? ' aria-current="page"' : ''} ${go('page', e.id)}>${icon(e.icon, 20)}<span class="grow"><span class="settings-name">${esc(e.label)}</span><span class="settings-help">${esc(e.help)}</span></span>${icon('chevron', 16, 'settings-arrow')}</button>`;
  app.innerHTML = `<div class="shell"${S.dialog ? ' inert' : ''}><header class="shell-header"><span class="spacer"></span><button type="button" class="chip" style="cursor:pointer;max-width:280px" ${go('not', 'Account and controllers')}>${icon('person', 16)}<span class="ellipsis">${esc(X.account)}</span></button>${ibtn(S.theme === 'dark' ? 'sun' : 'moon', S.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode', 'theme', S.theme === 'dark' ? 'light' : 'dark')}${ibtn('logout', 'Sign out', 'not', 'Sign out')}</header>
    <nav class="nav" aria-label="Sections of the demo">${X.menu.map((m) => `<button type="button" class="nav-item"${S.page === m.id ? ' aria-current="page"' : ''} ${go('page', m.id)}><span class="pill">${icon(m.icon, 20)}</span>${esc(m.label)}</button>`).join('')}
      <div class="nav-settings"><button type="button" class="nav-item" aria-haspopup="menu" aria-expanded="${S.panel}"${inSettings ? ' aria-current="page"' : ''} ${go('settings')}><span class="pill">${icon('settings', 20)}</span>Settings</button></div></nav>
    <main class="main">${(SCREENS[S.page] ?? (() => notHere(S.page)))()}</main>
    <footer class="statusbar">${dot('var(--success)')}<span>live</span><span class="grow"></span><span class="row" style="gap:6px;margin-right:12px">${dot('var(--success)')}this computer: running</span><span>v${esc(D.app.version)}</span></footer></div>
    ${S.panel ? `<div class="settings-panel" style="z-index:46" data-panel><div class="settings-head"><span class="settings-tile">${icon('settings', 20)}</span><div><h2>Settings</h2><p class="muted">Your usage, your providers and this app</p></div></div><div role="menu" aria-label="Settings">${X.settings.own.map(line).join('')}<div class="settings-group">System &amp; access</div>${X.settings.system.map(line).join('')}</div></div>` : ''}
    ${dialog()}${S.toast ? `<div class="toasts"><div class="toast" role="status">${esc(S.toast)}</div></div>` : ''}`;
  for (const e of app.querySelectorAll('[data-scroll]')) if (same) e.scrollTop = scroll[e.dataset.scroll] ?? 0;
  if (same) app.querySelector('.main').scrollTop = mainTop;
  for (const e of app.querySelectorAll('[data-log]')) { const old = logs[e.dataset.log]; const ask = [...e.querySelectorAll('.cli-approval:has(.btn)')].at(-1); e.scrollTop = old && old[1] === e.childElementCount ? old[0] : ask ? ask.offsetTop - e.offsetTop - 10 : e.scrollHeight; }
  let to = null;
  if (S.focus) { to = app.querySelector(S.focus); S.focus = null; }
  else if (S.dialog && draw.dialog !== S.dialog) to = app.querySelector('[data-dialog] :is(input,textarea,select)') ?? app.querySelector('[data-key="ok"]');
  else if (!S.dialog && draw.dialog) to = find(S.opener);
  else if (key) to = find(key);
  draw.dialog = S.dialog;
  if (to) { to.focus({ preventScroll: true }); if (sel && find(key) === to) try { to.setSelectionRange(...sel); } catch { /* not a text field */ } }
}
const find = (key) => key && [...app.querySelectorAll('[data-key]')].find((e) => e.dataset.key === key);

app.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]');
  if (!b) {
    if (e.target.matches('[data-overlay]')) { S.dialog = null; draw(); }
    else if ((S.menu || S.panel) && !e.target.closest('.menu,[data-panel]')) { S.menu = null; S.panel = false; draw(); }
    return;
  }
  if (S.panel && !b.closest('[data-panel]') && b.dataset.do !== 'settings') S.panel = false;
  if (S.menu && !b.closest('.menu') && b.dataset.do !== 'menu') S.menu = null;
  ACT[b.dataset.do]?.(...JSON.parse(b.dataset.args));
  draw();
});
app.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && (S.dialog || S.menu || S.panel)) { const p = S.panel; S.dialog = null; S.menu = null; S.panel = false; draw(); if (p) find('settings[]')?.focus(); return; }
  if (S.dialog && e.key === 'Tab') { // the focus stays in the dialog
    const all = [...app.querySelectorAll('[data-dialog] :is(button,input,select,textarea):not(:disabled)')], i = all.indexOf(root.activeElement);
    if (e.shiftKey ? i <= 0 : i === all.length - 1) { e.preventDefault(); all.at(e.shiftKey ? -1 : 0)?.focus(); }
    return;
  }
  const list = e.target.closest('[role="menu"],[role="tablist"]'), step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
  if (list && step) { e.preventDefault(); const all = [...list.querySelectorAll('[role="menuitem"],[role="tab"]')]; all.at((all.indexOf(e.target) + step + all.length) % all.length).focus(); return; }
  if (e.key === 'Enter' && e.target.matches('textarea') && e.target.closest('[data-bot]') && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr[data-do],g[data-do]')) { e.preventDefault(); ACT[e.target.dataset.do](...JSON.parse(e.target.dataset.args)); draw(); }
});
app.addEventListener('input', (e) => {
  const f = e.target.dataset.field, v = e.target.value;
  if (!f || e.target.matches('select,[type=checkbox]')) return;
  const [k, id] = f.split(':');
  if (S.dialog) S.form[f] = v;
  else if (k === 'draft') byId(id).draft = v;
  else if (k === 'bot') S.bots.find((b) => b.id === id).draft = v;
  else if (k === 'ask') S.flow.drafts[id] = v;
  else if (k === 'find') { S.find = v; draw(); } else if (k === 'knFind') { S.kn.find = v; draw(); } else if (k === 'pq') { S.pq = v; draw(); }
  else if (k === 'knQ') S.kn.q = v;
});
app.addEventListener('change', (e) => {
  const f = e.target.dataset.field, v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  if (!f || !e.target.matches('select,[type=checkbox]')) return;
  const [k, id] = f.split(':');
  if (S.dialog) { S.form[f] = v; if (f === 'route') { const m = models(v); S.form.model = m.models[0]; S.form.effort = 'Default'; } }
  else if (k === 'node') byId(id).node = v;
  else if (k === 'knOnly') S.kn.only = v; else if (k === 'knMost') S.kn.most = +v; else if (k === 'pOnly') S.pOnly = v;
  else if (k === 'bModel') S.bots.find((b) => b.id === id).model = v; else if (k === 'bMode') S.bots.find((b) => b.id === id).mode = v;
  draw();
});
app.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target.dataset;
  if ('dialog' in f) { const name = S.dialog; if (!name || !DONE[name]) return; if (DONE[name](S.form) === false) { toast('Give it a name first.'); draw(); return; } S.dialog = null; draw(); return; }
  if (f.send) { const s = byId(f.send), t = s.draft.trim(); if (!t || s.status !== 'idle') return; s.draft = ''; s.log.push({ you: t }); S.chosen = s.id; void play(s, X.cli.prompt[s.mode]); return; }
  if (f.bot) { const b = S.bots.find((x) => x.id === f.bot), t = b.draft.trim(); if (!t || b.busy) return; b.draft = ''; b.chat.push(['you', t]); b.busy = true; draw(); await wait(1300); b.busy = false; b.chat.push(['bot', X.bots.answer]); draw(); return; }
  if (f.botSave) { const b = S.bots.find((x) => x.id === f.botSave), n = e.target.querySelector('[data-field="bName"]').value.trim(); if (n) b.name = n; b.about = e.target.querySelector('[data-field="bAbout"]').value.trim(); toast('Saved. It counts from the next message on.'); draw(); return; }
  if (f.ask) { const a = AG.find((x) => x.id === f.ask), t = (S.flow.drafts[a.id] ?? '').trim(); if (!t || a.state === 'running') return; S.flow.drafts[a.id] = ''; a.state = 'running'; a.said.push([t, '']); S.flow.sel = a.id; draw(); await wait(1300); if (a.state !== 'running') return; a.said.at(-1)[1] = 'This is an example answer. In the real app, the model of this agent writes it.'; a.state = 'done'; draw(); return; }
  if ('retrieve' in f) { if (S.kn.q.trim()) { S.kn.hits = hits(); draw(); } }
});
/* the board moves with the mouse; on a phone the page scrolls as usual */
let drag = null;
app.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.target.matches('.wf-canvas,.wf-world,.wf-lines')) drag = { x: e.clientX - (S.flow.pan?.x ?? 0), y: e.clientY - (S.flow.pan?.y ?? 0) }; });
addEventListener('pointermove', (e) => { if (!drag) return; S.flow.pan = { x: e.clientX - drag.x, y: e.clientY - drag.y }; draw(); });
addEventListener('pointerup', () => { drag = null; });
let width = 0;
new ResizeObserver(() => { if (host.clientWidth !== width) { width = host.clientWidth; if (S.page === 'workflows') draw(); } }).observe(host);
})();
