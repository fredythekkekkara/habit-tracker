'use strict';
/* Habit Tracker PWA — vanilla JS, no build step. Backend: Google Sheet via Apps Script. */

/* ================= utilities ================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
const today = () => ymd(new Date());
const nowIso = () => new Date().toISOString();
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const toMin = t => { const [h, m] = String(t || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const fmtMin = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const fmtHrs = m => { const h = Math.floor(m / 60), r = Math.round(m % 60); return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`; };
const pct = x => `${Math.round(x * 100)}%`;
const fmtNum = n => Number(n).toLocaleString();
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS1 = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
function niceDate(s) {
  const t = today();
  if (s === t) return 'Today';
  if (s === addDays(t, -1)) return 'Yesterday';
  if (s === addDays(t, 1)) return 'Tomorrow';
  return parseYmd(s).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

const COLORS = ['#6366f1', '#0ea5e9', '#14b8a6', '#22c55e', '#eab308', '#f97316', '#ef4444', '#ec4899', '#8b5cf6', '#64748b'];
const CATS = {
  sleep: ['Sleep', '#6366f1'], work: ['Work', '#0ea5e9'], study: ['Study', '#8b5cf6'],
  exercise: ['Exercise', '#22c55e'], meal: ['Meals', '#f59e0b'], family: ['Family', '#ec4899'],
  personal: ['Personal', '#14b8a6'], commute: ['Commute', '#64748b'], chores: ['Chores', '#a16207'],
  leisure: ['Leisure', '#ef4444'], other: ['Other', '#94a3b8'],
};
const TEMPLATES = [
  { name: 'Drink water', icon: '💧', type: 'count', target: 8, unit: 'glasses', color: '#0ea5e9' },
  { name: 'Read', icon: '📖', type: 'duration', target: 30, unit: 'min', color: '#8b5cf6' },
  { name: 'Exercise', icon: '🏃', type: 'duration', target: 30, unit: 'min', color: '#22c55e' },
  { name: 'Meditate', icon: '🧘', type: 'check', target: 1, unit: '', color: '#14b8a6' },
  { name: 'Walk', icon: '🚶', type: 'count', target: 8000, unit: 'steps', color: '#f97316' },
  { name: 'No junk food', icon: '🥗', type: 'check', target: 1, unit: '', color: '#ef4444' },
];
const EMOJI = ['💧', '📖', '🏃', '🧘', '🚶', '🥗', '😴', '💊', '🎸', '✍️', '🧹', '🙏', '💪', '🍎', '📵', '🌅'];
const TABLE = { habits: 'Habits', logs: 'Logs', schedule: 'Schedule', checks: 'Checks' };

const I = (() => {
  const s = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  return {
    users: s('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),
    sun: s('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    cal: s('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
    chart: s('<path d="M18 20V10M12 20V4M6 20v-6"/>'),
    check: s('<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>'),
    gear: s('<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>'),
    plus: s('<path d="M12 5v14M5 12h14"/>'),
    minus: s('<path d="M5 12h14"/>'),
    left: s('<path d="M15 18l-6-6 6-6"/>'),
    right: s('<path d="M9 18l6-6-6-6"/>'),
    x: s('<path d="M18 6L6 18M6 6l12 12"/>'),
    tick: s('<path d="M20 6L9 17l-5-5"/>'),
    edit: s('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    up: s('<path d="M18 15l-6-6-6 6"/>'),
    down: s('<path d="M6 9l6 6 6-6"/>'),
    sync: s('<path d="M21 2v6h-6"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M3 22v-6h6"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/>'),
    flame: s('<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>'),
  };
})();

/* ================= state ================= */
const KEY = 'habit-tracker.v1';
const defaults = () => ({ mode: null, apiUrl: '', token: '', meId: '', viewPersonId: '', persons: [], habits: [], logs: [], schedule: [], checks: [], outbox: [], lastSync: 0 });
const S = (() => { try { return Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return defaults(); } })();
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { console.warn(e); } }

const ui = { date: today(), planDate: today(), range: 30, auth: '', authErr: '', sync: 'idle', syncMsg: '' };

const live = a => a.filter(r => r.deleted !== '1');
const me = () => S.persons.find(p => p.id === S.meId && p.deleted !== '1');
const isAdmin = () => me()?.role === 'admin';
const people = () => live(S.persons).sort((a, b) => (a.role === 'admin' ? -1 : 0) - (b.role === 'admin' ? -1 : 0) || a.name.localeCompare(b.name));
function viewP() {
  const m = me();
  if (!m) return null;
  return (m.role === 'admin' && S.persons.find(p => p.id === S.viewPersonId && p.deleted !== '1')) || m;
}

/** Local write + queue for the server. All rows carry a client-made id, so replays are safe. */
function put(key, row) {
  row = { ...row, updated_at: nowIso() };
  const arr = S[key];
  const i = arr.findIndex(r => r.id === row.id);
  if (i >= 0) arr[i] = { ...arr[i], ...row }; else arr.push(row);
  const full = { ...(i >= 0 ? arr[i] : row) };
  if (S.mode === 'server') {
    if (!syncing) S.outbox = S.outbox.filter(op => !(op.table === TABLE[key] && op.row.id === row.id));
    S.outbox.push({ op: uid(), table: TABLE[key], row: full });
    queueSync();
  }
  save();
  return full;
}
const remove = (key, id) => { const r = S[key].find(x => x.id === id); if (r) put(key, { ...r, deleted: '1' }); };

/* ================= server sync ================= */
async function api(action, data = {}) {
  let res;
  try {
    res = await fetch(S.apiUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, token: S.token, ...data }) });
  } catch { throw new Error(navigator.onLine ? 'Could not reach the server' : 'You are offline'); }
  if (!res.ok) throw new Error('Server error ' + res.status);
  let j;
  try { j = await res.json(); } catch { throw new Error('Unexpected reply. Is the Web App URL correct and shared with "Anyone"?'); }
  if (!j.ok) {
    if (j.error === 'auth' && S.token) { logout(true); toast('Session expired, please log in again'); }
    throw new Error(j.error || 'Request failed');
  }
  return j;
}

let syncTimer = null, syncing = false, syncAgain = false;
function queueSync(ms = 700) { if (S.mode !== 'server') return; clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, ms); }
async function syncNow() {
  if (S.mode !== 'server' || !S.token) return;
  if (syncing) { syncAgain = true; return; }
  syncing = true; setSync('busy');
  try {
    while (S.outbox.length) {
      const batch = S.outbox.slice(0, 80);
      await api('sync', { ops: batch.map(({ table, row }) => ({ table, row })) });
      const sent = new Set(batch.map(o => o.op));
      S.outbox = S.outbox.filter(o => !sent.has(o.op));
      save();
    }
    merge(await api('pull'));
    S.lastSync = Date.now(); save();
    setSync('ok');
    renderSoft();
  } catch (e) {
    setSync(navigator.onLine ? 'error' : 'offline', e.message);
  } finally {
    syncing = false;
    if (syncAgain) { syncAgain = false; queueSync(100); }
  }
}
function merge(d) {
  S.persons = d.persons || [];
  if (d.me && !S.persons.some(p => p.id === d.me.id)) S.persons.push(d.me);
  for (const key of Object.keys(TABLE)) {
    const map = new Map((d[key] || []).map(r => [r.id, r]));
    for (const op of S.outbox) if (op.table === TABLE[key]) map.set(op.row.id, op.row); // unsent local edits win
    S[key] = [...map.values()];
  }
}
function setSync(state, msg = '') {
  ui.sync = state; ui.syncMsg = msg;
  const el = $('#sync'); if (el) el.outerHTML = syncBadge();
}
function syncBadge() {
  if (S.mode !== 'server') return `<span id="sync" class="sync" title="Data is stored on this device only">Device only</span>`;
  const n = S.outbox.length;
  const map = { busy: ['Syncing…', 'busy'], ok: [n ? `${n} pending` : 'Synced', n ? 'warn' : 'ok'], error: ['Sync error', 'err'], offline: ['Offline', 'warn'], idle: [n ? `${n} pending` : 'Synced', n ? 'warn' : 'ok'] };
  const [label, cls] = map[ui.sync] || map.idle;
  return `<button id="sync" class="sync ${cls}" data-act="syncNow" title="${esc(ui.syncMsg || 'Tap to sync now')}">${I.sync}<span>${label}</span></button>`;
}

/* ================= auth & people ================= */
async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return btoa(String.fromCharCode(...new Uint8Array(b)));
}
function checkPin(pin) { if (String(pin).length < 4) throw new Error('PIN must be at least 4 characters'); }

async function createAdmin(name, pin) {
  checkPin(pin);
  if (S.mode === 'server') {
    const r = await api('setup', { name, pin });
    S.token = r.token; S.meId = r.person.id; S.persons = [r.person]; save();
    await syncNow();
  } else {
    const p = await savePerson({ name, pin, role: 'admin', color: COLORS[0] }, true);
    S.meId = p.id; save();
  }
}
async function login(name, pin) {
  if (S.mode === 'server') {
    const r = await api('login', { name, pin });
    S.token = r.token; S.meId = r.person.id; S.viewPersonId = ''; S.persons = [r.person]; save();
    await syncNow();
  } else {
    const p = live(S.persons).find(x => x.name.toLowerCase() === String(name).trim().toLowerCase());
    if (!p || (await sha(p.pin_salt + ':' + pin)) !== p.pin_hash) throw new Error('Wrong name or PIN');
    S.meId = p.id; S.viewPersonId = ''; save();
  }
}
function logout(silent) {
  if (S.mode === 'server') Object.assign(S, { token: '', meId: '', viewPersonId: '', persons: [], habits: [], logs: [], schedule: [], checks: [], outbox: [] });
  else Object.assign(S, { meId: '', viewPersonId: '' });
  save(); ui.auth = 'login';
  if (!silent) render();
}
async function savePerson(p, bootstrap) {
  if (S.mode === 'server') {
    const r = await api('savePerson', { person: p });
    if (r.token) S.token = r.token;
    const i = S.persons.findIndex(x => x.id === r.person.id);
    if (i >= 0) S.persons[i] = r.person; else S.persons.push(r.person);
    save(); syncNow();
    return r.person;
  }
  // device-only mode
  const name = String(p.name ?? '').trim();
  let cur = p.id ? S.persons.find(x => x.id === p.id) : null;
  if (!bootstrap && !isAdmin() && cur?.id !== S.meId) throw new Error('Only an admin can do that');
  if (p.name != null && !name) throw new Error('Name is required');
  if (p.name != null && live(S.persons).some(x => x.id !== cur?.id && x.name.toLowerCase() === name.toLowerCase())) throw new Error('Someone with that name already exists');
  if (!cur) { if (!p.pin) throw new Error('A PIN is required'); cur = { id: uid(), role: 'member', created_at: nowIso() }; S.persons.push(cur); }
  if (p.name != null) cur.name = name;
  if (p.color) cur.color = p.color;
  if (p.role && (isAdmin() || bootstrap)) {
    if (cur.role === 'admin' && p.role !== 'admin' && live(S.persons).filter(x => x.role === 'admin').length <= 1) throw new Error('There must be at least one admin');
    cur.role = p.role;
  }
  if (p.pin) { checkPin(p.pin); cur.pin_salt = uid(); cur.pin_hash = await sha(cur.pin_salt + ':' + p.pin); }
  cur.updated_at = nowIso(); save();
  return cur;
}
async function deletePerson(id) {
  if (S.mode === 'server') { await api('deletePerson', { id }); }
  const p = S.persons.find(x => x.id === id); if (p) p.deleted = '1';
  if (S.viewPersonId === id) S.viewPersonId = '';
  save();
}

/* ================= habit math ================= */
const habitsOf = pid => live(S.habits).filter(h => h.person_id === pid).sort((a, b) => (Number(a.sort) || 0) - (Number(b.sort) || 0) || String(a.created_at).localeCompare(String(b.created_at)));
const scheduledOn = (h, d) => (h.days || '0123456').includes(String(parseYmd(d).getDay()));
const target = h => (h.type === 'check' ? 1 : Math.max(1, Number(h.target) || 1));
function buildLogs() {
  const v = new Map(), first = new Map();
  for (const l of S.logs) {
    if (l.deleted === '1') continue;
    const n = Number(l.value) || 0;
    v.set(l.habit_id + '|' + l.date, n);
    if (n > 0) { const f = first.get(l.habit_id); if (!f || l.date < f) first.set(l.habit_id, l.date); }
  }
  return { v, first };
}
const val = (h, d, L) => L.v.get(h.id + '|' + d) || 0;
const isDone = (h, d, L) => val(h, d, L) >= target(h);
function hStart(h, L) {
  let s = h.created_at ? ymd(new Date(h.created_at)) : today();
  const f = L.first.get(h.id); if (f && f < s) s = f;
  const min = addDays(today(), -730);
  return s < min ? min : s;
}
function streaks(h, L) {
  const t = today(); let run = 0, best = 0;
  for (let d = hStart(h, L); d <= t; d = addDays(d, 1)) {
    if (!scheduledOn(h, d)) continue;
    if (isDone(h, d, L)) { run++; if (run > best) best = run; } else if (d !== t) run = 0;
  }
  return { cur: run, best };
}
/** Share of scheduled days completed between two dates. Today only counts once done. */
function rate(h, L, from, to) {
  let n = 0, k = 0; const s = hStart(h, L), t = today();
  for (let d = from < s ? s : from; d <= to && d <= t; d = addDays(d, 1)) {
    if (!scheduledOn(h, d)) continue;
    const ok = isDone(h, d, L);
    if (d === t && !ok) continue;
    n++; if (ok) k++;
  }
  return n ? k / n : null;
}
function dayScore(pid, d, L) {
  const hs = habitsOf(pid).filter(h => hStart(h, L) <= d && scheduledOn(h, d));
  return { done: hs.filter(h => isDone(h, d, L)).length, total: hs.length };
}
function stepOf(h) {
  if (h.type === 'duration') return target(h) >= 60 ? 15 : 5;
  const t = target(h);
  return t >= 1000 ? Math.pow(10, Math.floor(Math.log10(t)) - 1) : t >= 50 ? 5 : 1;
}
const fmtVal = (h, v) => (h.type === 'duration' ? fmtHrs(v) : fmtNum(v));
function setVal(h, d, v) {
  put('logs', { id: h.id + '|' + d, person_id: h.person_id, habit_id: h.id, date: d, value: String(Math.max(0, Math.round(v * 100) / 100)) });
}

/* ================= planner math ================= */
const catOf = b => CATS[b.category] || CATS.other;
const blockColor = b => b.color || catOf(b)[1];
function blocksOn(pid, d) {
  const wd = String(parseYmd(d).getDay());
  return live(S.schedule).filter(b => b.person_id === pid && (b.date
    ? b.date === d
    : (b.days || '').includes(wd) && (!b.start_date || b.start_date <= d) && !(b.skip || '').split(',').includes(d)));
}
/** Pieces of the day's 24h bar, including activities that spill over from yesterday (e.g. sleep). */
function segmentsOn(pid, d) {
  const out = [];
  for (const b of blocksOn(pid, d)) {
    const s = toMin(b.start); let e = toMin(b.end); if (e <= s) e += 1440;
    out.push({ b, s, e: Math.min(e, 1440), date: d });
  }
  const y = addDays(d, -1);
  for (const b of blocksOn(pid, y)) {
    const s = toMin(b.start), e = toMin(b.end);
    if (e < s && e > 0) out.push({ b, s: 0, e, date: y, cont: true });
  }
  return out.sort((a, b) => a.s - b.s || b.e - a.e);
}
const checkId = (b, d) => b.id + '|' + d;
const isChecked = (b, d) => S.checks.some(c => c.id === checkId(b, d) && c.deleted !== '1' && c.done === '1');
function minutesByCat(segs) {
  const m = {};
  for (const s of segs) m[s.b.category || 'other'] = (m[s.b.category || 'other'] || 0) + (s.e - s.s);
  let covered = 0, end = 0;
  for (const s of [...segs].sort((a, b) => a.s - b.s)) { const st = Math.max(s.s, end); if (s.e > st) { covered += s.e - st; end = s.e; } }
  return { m, free: 1440 - covered };
}
function repeatLabel(b) {
  if (b.date) return 'One time';
  const d = b.days || '';
  if (d === '0123456') return 'Every day';
  if (d === '12345') return 'Weekdays';
  if (d === '06') return 'Weekends';
  return [...d].map(x => DAYS[x]).join(', ');
}

/* ================= small components ================= */
const avatar = (p, big) => `<span class="av ${big ? 'big' : ''}" style="--c:${esc(p?.color || '#64748b')}">${esc((p?.name || '?').trim()[0]?.toUpperCase() || '?')}</span>`;
function ring(x, size = 64, label) {
  const r = size / 2 - 6, c = 2 * Math.PI * r;
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${pct(x)} complete">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-bg"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-fg" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(1, x))}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
    <text x="50%" y="50%" dominant-baseline="central" text-anchor="middle">${label ?? pct(x)}</text></svg>`;
}
function dateNav(d, act) {
  return `<div class="datenav">
    <button class="icon-btn" data-act="${act}" data-v="-1" aria-label="Previous day">${I.left}</button>
    <button class="datelabel" data-act="${act}" data-v="0" title="Jump to today"><strong>${niceDate(d)}</strong><small>${parseYmd(d).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</small></button>
    <button class="icon-btn" data-act="${act}" data-v="1" aria-label="Next day">${I.right}</button></div>`;
}
function dayBar(pid, d, big) {
  const segs = segmentsOn(pid, d);
  const now = d === today() ? nowMin() : null;
  const seg = s => {
    const label = `${s.b.title} · ${fmtMin(toMin(s.b.start))}–${fmtMin(toMin(s.b.end))}`;
    const style = `left:${s.s / 14.4}%;width:${(s.e - s.s) / 14.4}%;--c:${esc(blockColor(s.b))}`;
    return big
      ? `<button class="seg" style="${style}" data-act="editBlock" data-id="${s.b.id}" data-d="${s.date}" title="${esc(label)}"><span>${esc(s.b.title)}</span></button>`
      : `<span class="seg" style="${style}" title="${esc(label)}"></span>`;
  };
  return `<div class="daybar ${big ? 'big' : ''}">${segs.map(seg).join('')}${now != null ? `<i class="now" style="left:${now / 14.4}%"></i>` : ''}</div>
    <div class="ticks">${[0, 3, 6, 9, 12, 15, 18, 21, 24].map(h => `<span style="left:${h / 24 * 100}%">${h === 24 ? '' : pad(h)}</span>`).join('')}</div>`;
}
function empty(icon, title, text, btn) {
  return `<div class="empty"><div class="empty-i">${icon}</div><h3>${title}</h3><p>${text}</p>${btn || ''}</div>`;
}

/* ================= views: auth ================= */
function vWelcome() {
  return `<div class="auth"><div class="auth-card">
    <div class="logo">${I.check}</div>
    <h1>Habit Tracker</h1>
    <p class="muted">Track habits, plan your day and watch your progress, for you and your family.</p>
    <button class="choice" data-act="authStep" data-v="connect"><strong>Connect my Google Sheet</strong><span>Sync across phone, tablet, PC and TV. Your data stays in your Google Drive.</span></button>
    <button class="choice" data-act="useLocal"><strong>Try it on this device</strong><span>No setup. Data is saved in this browser only.</span></button>
  </div></div>`;
}
function vConnect() {
  return `<div class="auth"><form class="auth-card" data-form="connect">
    <button type="button" class="link back" data-act="authStep" data-v="">${I.left} Back</button>
    <h1>Connect Google Sheet</h1>
    <p class="muted">Paste the Web App URL from your Apps Script deployment. It ends with <code>/exec</code>. The README explains how to get it.</p>
    <label>Web App URL<input name="url" type="url" required placeholder="https://script.google.com/macros/s/…/exec" value="${esc(S.apiUrl)}" autofocus></label>
    ${ui.authErr ? `<p class="err">${esc(ui.authErr)}</p>` : ''}
    <button class="btn primary block">Connect</button>
  </form></div>`;
}
function vCreateAdmin() {
  return `<div class="auth"><form class="auth-card" data-form="createAdmin">
    <button type="button" class="link back" data-act="resetMode">${I.left} Back</button>
    <h1>Create the admin account</h1>
    <p class="muted">The admin can add family members, manage everyone's habits and see everyone's progress.</p>
    <label>Your name<input name="name" required maxlength="40" autocomplete="name" autofocus></label>
    <label>PIN or password<input name="pin" type="password" required minlength="4" autocomplete="new-password"></label>
    <label>Repeat PIN<input name="pin2" type="password" required minlength="4" autocomplete="new-password"></label>
    ${ui.authErr ? `<p class="err">${esc(ui.authErr)}</p>` : ''}
    <button class="btn primary block">Create account</button>
  </form></div>`;
}
function vLogin() {
  const local = S.mode === 'local' ? people() : [];
  return `<div class="auth"><form class="auth-card" data-form="login">
    <div class="logo">${I.check}</div>
    <h1>Welcome back</h1>
    ${local.length ? `<div class="pick">${local.map(p => `<button type="button" class="chip" data-act="pickName" data-v="${esc(p.name)}">${avatar(p)}${esc(p.name)}</button>`).join('')}</div>` : ''}
    <label>Name<input name="name" required autocomplete="username" autofocus></label>
    <label>PIN<input name="pin" type="password" required autocomplete="current-password"></label>
    ${ui.authErr ? `<p class="err">${esc(ui.authErr)}</p>` : ''}
    <button class="btn primary block">Log in</button>
    <button type="button" class="link" data-act="resetMode">${S.mode === 'server' ? 'Use a different Google Sheet' : 'Switch to Google Sheet sync'}</button>
  </form></div>`;
}

/* ================= views: app ================= */
const ROUTES = {
  family: ['Family', I.users, () => vFamily(), true],
  today: ['Today', I.sun, () => vToday()],
  planner: ['Planner', I.cal, () => vPlanner()],
  progress: ['Progress', I.chart, () => vProgress()],
  habits: ['Habits', I.check, () => vHabits()],
  settings: ['Settings', I.gear, () => vSettings()],
};
function route() {
  const r = location.hash.slice(1);
  if (ROUTES[r] && (!ROUTES[r][3] || isAdmin())) return r;
  return 'today';
}
function shell(r) {
  const p = viewP(), admin = isAdmin();
  const tabs = Object.entries(ROUTES).filter(([, v]) => !v[3] || admin);
  return `<div class="shell">
    <nav class="nav" aria-label="Main">
      <div class="brand"><span class="logo sm">${I.check}</span>Habit Tracker</div>
      ${tabs.map(([k, [label, icon]]) => `<a href="#${k}" class="tab ${k === r ? 'on' : ''}" ${k === r ? 'aria-current="page"' : ''}>${icon}<span>${label}</span></a>`).join('')}
    </nav>
    <div class="main">
      <header class="top">
        <button class="who" data-act="switchPerson" ${admin ? '' : 'disabled'} aria-label="Viewing ${esc(p.name)}${admin ? ', tap to switch person' : ''}">${avatar(p)}<span>${esc(p.name)}</span>${admin ? I.down : ''}</button>
        <h1 class="page-title">${ROUTES[r][0]}</h1>
        ${syncBadge()}
      </header>
      <main id="view" class="view">${ROUTES[r][2]()}</main>
    </div>
  </div>`;
}

function vFamily() {
  const L = buildLogs(), t = today();
  const cards = people().map(p => {
    const sc = dayScore(p.id, t, L);
    const segs = segmentsOn(p.id, t), n = nowMin();
    const nowSeg = segs.find(s => s.s <= n && s.e > n);
    const hs = habitsOf(p.id);
    const best = hs.reduce((m, h) => Math.max(m, streaks(h, L).cur), 0);
    return `<article class="card person">
      <div class="person-h">${avatar(p, true)}<div><h3>${esc(p.name)}</h3><small class="muted">${p.role === 'admin' ? 'Admin' : 'Member'} · ${hs.length} habit${hs.length === 1 ? '' : 's'}</small></div>
        <button class="icon-btn" data-act="editPerson" data-id="${p.id}" aria-label="Edit ${esc(p.name)}">${I.edit}</button></div>
      <div class="person-b">${ring(sc.total ? sc.done / sc.total : 0, 72, sc.total ? `${sc.done}/${sc.total}` : '–')}
        <div class="person-s"><div><span class="muted">Now</span> ${nowSeg ? `<strong>${esc(nowSeg.b.title)}</strong>` : '<span class="muted">Free time</span>'}</div>
        <div>${I.flame}<strong>${best}</strong> <span class="muted">day${best === 1 ? '' : 's'}: best active streak</span></div></div></div>
      ${dayBar(p.id, t)}
      <button class="btn block" data-act="viewPerson" data-id="${p.id}">Open dashboard</button>
    </article>`;
  }).join('');
  return `<div class="row between wrap"><p class="muted">Everyone's progress today.</p><button class="btn primary" data-act="editPerson">${I.plus} Add person</button></div>
    <div class="grid cards">${cards}</div>`;
}

function vToday() {
  const p = viewP(), d = ui.date, L = buildLogs();
  const hs = habitsOf(p.id), on = hs.filter(h => scheduledOn(h, d)), off = hs.filter(h => !scheduledOn(h, d));
  const done = on.filter(h => isDone(h, d, L)).length;
  const segs = segmentsOn(p.id, d), n = nowMin();
  let nowTxt = '';
  if (d === today()) {
    const cur = segs.find(s => s.s <= n && s.e > n);
    const next = segs.find(s => s.s > n);
    nowTxt = `<div class="nownext">
      <div><small class="muted">Now</small><strong>${cur ? esc(cur.b.title) : 'Free time'}</strong>${cur ? `<small class="muted">until ${fmtMin(cur.e % 1440)}</small>` : ''}</div>
      <div><small class="muted">Next</small><strong>${next ? esc(next.b.title) : '—'}</strong>${next ? `<small class="muted">at ${fmtMin(next.s)}</small>` : ''}</div></div>`;
  }
  const best = hs.reduce((m, h) => Math.max(m, streaks(h, L).cur), 0);
  return `${dateNav(d, 'shiftDate')}
  <div class="grid two">
    <section class="card summary">
      ${ring(on.length ? done / on.length : 0, 84, on.length ? `${done}/${on.length}` : '–')}
      <div><h2>${on.length ? (done === on.length ? 'All done. Great work!' : `${on.length - done} habit${on.length - done === 1 ? '' : 's'} to go`) : 'No habits scheduled'}</h2>
      <p class="muted">${I.flame} Best active streak: <strong>${best}</strong> day${best === 1 ? '' : 's'}</p></div>
    </section>
    <section class="card">
      <div class="row between"><h2>Day plan</h2><a class="link" href="#planner" data-act="planFromToday">Open planner ${I.right}</a></div>
      ${segs.length ? dayBar(p.id, d) : '<p class="muted">Nothing planned. Add activities in the planner.</p>'}
      ${nowTxt}
    </section>
  </div>
  <section>
    <div class="row between"><h2 class="sec">Habits</h2><button class="btn sm" data-act="editHabit">${I.plus} New habit</button></div>
    ${hs.length ? `<div class="grid habits">${on.map(h => habitCard(h, d, L)).join('')}</div>` : empty('✨', 'Start your first habit', 'Pick a template or create your own.', `<div class="templates">${TEMPLATES.map((t, i) => `<button class="chip" data-act="useTemplate" data-v="${i}">${t.icon} ${t.name}</button>`).join('')}</div>`)}
    ${off.length ? `<details class="off"><summary>Not scheduled on ${DAYS[parseYmd(d).getDay()]} (${off.length})</summary><div class="grid habits">${off.map(h => habitCard(h, d, L)).join('')}</div></details>` : ''}
  </section>`;
}

function habitCard(h, d, L) {
  const v = val(h, d, L), t = target(h), ok = v >= t, st = streaks(h, L);
  const streak = `<span class="streak ${st.cur ? 'hot' : ''}">${I.flame}${st.cur}</span>`;
  let ctl, meta;
  if (h.type === 'check') {
    meta = ok ? 'Done' : 'Not yet';
    ctl = `<button class="tick ${ok ? 'on' : ''}" data-act="toggleHabit" data-id="${h.id}" aria-pressed="${ok}" aria-label="Mark ${esc(h.name)} ${ok ? 'not done' : 'done'}">${I.tick}</button>`;
  } else {
    meta = `<strong>${fmtVal(h, v)}</strong> / ${fmtVal(h, t)}${h.type === 'count' && h.unit ? ' ' + esc(h.unit) : ''}`;
    ctl = `<div class="stepper">
      <button class="icon-btn" data-act="stepHabit" data-id="${h.id}" data-v="-1" aria-label="Decrease ${esc(h.name)}" ${v <= 0 ? 'disabled' : ''}>${I.minus}</button>
      <button class="stepval" data-act="enterValue" data-id="${h.id}" aria-label="Enter amount for ${esc(h.name)}">${fmtVal(h, v)}</button>
      <button class="icon-btn add" data-act="stepHabit" data-id="${h.id}" data-v="1" aria-label="Increase ${esc(h.name)} by ${fmtVal(h, stepOf(h))}">${I.plus}</button></div>`;
  }
  return `<article class="hcard ${ok ? 'done' : ''}" style="--c:${esc(h.color || '#6366f1')}">
    <div class="hicon">${esc(h.icon || '•')}</div>
    <div class="hmain"><div class="hname">${esc(h.name)}</div><div class="hmeta">${meta} ${streak}</div>
      <div class="hbar"><i style="width:${Math.min(1, v / t) * 100}%"></i></div></div>
    <div class="hctl">${ctl}</div></article>`;
}

const HP = 52; // timeline px per hour
function vPlanner() {
  const p = viewP(), d = ui.planDate, segs = segmentsOn(p.id, d);
  const { m, free } = minutesByCat(segs);
  const cats = Object.entries(m).sort((a, b) => b[1] - a[1]);
  // lane layout so overlapping activities sit side by side
  const placed = []; let cluster = [], clusterEnd = -1;
  const flush = () => { const n = Math.max(1, ...cluster.map(c => c.lane + 1)); cluster.forEach(c => (c.n = n)); cluster = []; };
  for (const s of segs) {
    if (s.s >= clusterEnd) { flush(); clusterEnd = -1; }
    const used = new Set(cluster.filter(c => c.e > s.s).map(c => c.lane));
    let lane = 0; while (used.has(lane)) lane++;
    const item = { ...s, lane }; cluster.push(item); placed.push(item);
    clusterEnd = Math.max(clusterEnd, s.e);
  }
  flush();
  const n = nowMin();
  const blocks = placed.map(s => {
    const done = isChecked(s.b, s.date);
    const h = Math.max(24, (s.e - s.s) / 60 * HP - 2);
    return `<div class="blk ${done ? 'done' : ''} ${h < 40 ? 'thin' : ''}" role="button" tabindex="0" data-act="editBlock" data-id="${s.b.id}" data-d="${s.date}"
      style="top:${s.s / 60 * HP + 1}px;height:${h}px;left:calc(var(--gut) + (100% - var(--gut)) * ${s.lane / s.n});width:calc((100% - var(--gut)) / ${s.n} - 4px);--c:${esc(blockColor(s.b))}">
      <button class="blk-tick" data-act="toggleCheck" data-id="${s.b.id}" data-d="${s.date}" aria-pressed="${done}" aria-label="Mark ${esc(s.b.title)} ${done ? 'not done' : 'done'}">${done ? I.tick : ''}</button>
      <div class="blk-t"><strong>${esc(s.b.title)}</strong><small>${fmtMin(toMin(s.b.start))}–${fmtMin(toMin(s.b.end))}${s.b.date ? '' : ' · ' + repeatLabel(s.b)}</small></div></div>`;
  }).join('');
  return `${dateNav(d, 'shiftPlan')}
  <section class="card">
    <div class="row between"><h2>24-hour view</h2><button class="btn primary sm" data-act="newBlock">${I.plus} Add activity</button></div>
    ${dayBar(p.id, d, true)}
    <div class="legend">${cats.map(([c, mins]) => `<div class="lg"><i style="background:${(CATS[c] || CATS.other)[1]}"></i><span>${(CATS[c] || CATS.other)[0]}</span><b>${fmtHrs(mins)}</b><span class="lgbar"><em style="width:${mins / 14.4}%;background:${(CATS[c] || CATS.other)[1]}"></em></span></div>`).join('')}
      <div class="lg"><i class="free"></i><span>Unplanned</span><b>${fmtHrs(free)}</b><span class="lgbar"><em style="width:${free / 14.4}%" class="free"></em></span></div></div>
  </section>
  <section class="card">
    <div class="row between"><h2>Schedule</h2><span class="muted small">Tap an empty slot to add</span></div>
    <div class="tlwrap" id="tlwrap"><div class="tl" data-act="tlClick" style="height:${24 * HP}px">
      ${Array.from({ length: 24 }, (_, h) => `<div class="hr" style="top:${h * HP}px"><span>${pad(h)}:00</span></div>`).join('')}
      ${d === today() ? `<div class="tl-now" style="top:${n / 60 * HP}px"></div>` : ''}
      ${blocks}
    </div></div>
  </section>`;
}

function vProgress() {
  const p = viewP(), L = buildLogs(), hs = habitsOf(p.id), t = today(), R = ui.range;
  const from = addDays(t, -(R - 1));
  const days = Array.from({ length: R }, (_, i) => addDays(from, i));
  const wkFrom = addDays(t, -6), pwFrom = addDays(t, -13), pwTo = addDays(t, -7);
  const agg = (a, b) => { let k = 0, n = 0; for (let d = a; d <= b; d = addDays(d, 1)) { const s = dayScore(p.id, d, L); if (d === t) { k += s.done; n += s.done; } else { k += s.done; n += s.total; } } return n ? k / n : null; };
  const wk = agg(wkFrom, t), pw = agg(pwFrom, pwTo);
  const td = dayScore(p.id, t, L);
  const bestCur = hs.reduce((m, h) => Math.max(m, streaks(h, L).cur), 0);
  const bestEver = hs.reduce((m, h) => Math.max(m, streaks(h, L).best), 0);
  const delta = wk != null && pw != null ? Math.round((wk - pw) * 100) : null;
  const tiles = `<div class="tiles">
    <div class="tile"><small>Today</small><strong>${td.total ? `${td.done}/${td.total}` : '–'}</strong></div>
    <div class="tile"><small>Last 7 days</small><strong>${wk == null ? '–' : pct(wk)}</strong>${delta != null ? `<span class="delta ${delta >= 0 ? 'up' : 'down'}">${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)} pts vs prior week</span>` : ''}</div>
    <div class="tile"><small>Active streak</small><strong>${bestCur}</strong><span class="muted">day${bestCur === 1 ? '' : 's'}</span></div>
    <div class="tile"><small>Longest streak</small><strong>${bestEver}</strong><span class="muted">day${bestEver === 1 ? '' : 's'}</span></div></div>`;
  const daily = days.map(d => { const s = dayScore(p.id, d, L); return { d, v: s.total ? s.done / s.total : null, label: `${niceDate(d)}: ${s.done}/${s.total}` }; });
  const rangeSel = `<div class="seg-ctl" role="group" aria-label="Range">${[7, 30, 90].map(r => `<button class="${r === R ? 'on' : ''}" data-act="setRange" data-v="${r}" aria-pressed="${r === R}">${r}d</button>`).join('')}</div>`;

  // time use (planned) last 7 days
  const tuDays = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6));
  const tu = tuDays.map(d => ({ d, ...minutesByCat(segmentsOn(p.id, d)) }));
  const usedCats = [...new Set(tu.flatMap(x => Object.keys(x.m)))];
  const timeUse = usedCats.length ? `<section class="card"><h2>Planned time, last 7 days</h2>
    <div class="stack">${tu.map(x => `<div class="stack-col" title="${esc(niceDate(x.d))}">${usedCats.map(c => x.m[c] ? `<i style="height:${x.m[c] / 14.4}%;background:${(CATS[c] || CATS.other)[1]}" title="${(CATS[c] || CATS.other)[0]}: ${fmtHrs(x.m[c])}"></i>` : '').join('')}</div>`).join('')}</div>
    <div class="stack-x">${tu.map(x => `<span>${DAYS[parseYmd(x.d).getDay()]}</span>`).join('')}</div>
    <div class="legend inline">${usedCats.map(c => { const tot = tu.reduce((s, x) => s + (x.m[c] || 0), 0); return `<div class="lg"><i style="background:${(CATS[c] || CATS.other)[1]}"></i><span>${(CATS[c] || CATS.other)[0]}</span><b>${fmtHrs(tot / 7)}/day</b></div>`; }).join('')}</div></section>` : '';

  return `<div class="row between wrap"><p class="muted">How ${esc(p.id === S.meId ? 'you are' : p.name + ' is')} doing.</p>${rangeSel}</div>
  ${tiles}
  <section class="card"><h2>Daily completion</h2>${bars(daily, { max: 1, fmt: v => pct(v), color: 'var(--accent)' })}</section>
  ${hs.length ? `<div class="grid two">${hs.map(h => habitStats(h, L, days, from)).join('')}</div>` : empty('📈', 'No habits yet', 'Add a habit to start seeing progress.', `<a class="btn primary" href="#habits">Add a habit</a>`)}
  ${timeUse}`;
}

function bars(items, { max, fmt, color, target: tgt }) {
  const top = Math.max(max || 0, tgt || 0, ...items.map(i => i.v || 0)) || 1;
  const step = Math.ceil(items.length / 7);
  return `<div class="bars-wrap"><div class="bars">${items.map(i => `<div class="bar" title="${esc(i.label)}"><i style="height:${i.v == null ? 0 : Math.max(2, i.v / top * 100)}%;background:${i.v != null && tgt && i.v >= tgt ? color : color}" class="${i.v == null ? 'na' : ''} ${tgt && i.v < tgt ? 'below' : ''}"></i></div>`).join('')}
    ${tgt ? `<div class="tline" style="bottom:${tgt / top * 100}%"><span>${fmt(tgt)}</span></div>` : ''}</div>
    <div class="bars-x">${items.map((i, k) => `<span>${k % step === 0 ? parseYmd(i.d).getDate() : ''}</span>`).join('')}</div></div>`;
}

function habitStats(h, L, days, from) {
  const st = streaks(h, L), r = rate(h, L, from, today());
  const vals = days.filter(d => scheduledOn(h, d) && d >= hStart(h, L)).map(d => val(h, d, L));
  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  // heatmap: last 18 weeks aligned to Sunday
  const end = today(), start = addDays(end, -(17 * 7 + parseYmd(end).getDay()));
  const cells = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const v = val(h, d, L), lvl = v <= 0 ? 0 : Math.min(4, Math.ceil(v / target(h) * 4));
    cells.push(`<i class="l${lvl} ${scheduledOn(h, d) ? '' : 'rest'}" title="${esc(niceDate(d))}: ${fmtVal(h, v)}"></i>`);
  }
  return `<article class="card hstat" style="--c:${esc(h.color || '#6366f1')}">
    <div class="row"><span class="hicon">${esc(h.icon || '•')}</span><div><h3>${esc(h.name)}</h3><small class="muted">${h.type === 'check' ? 'Yes / no' : `Goal ${fmtVal(h, target(h))}${h.type === 'count' && h.unit ? ' ' + esc(h.unit) : ''}`} · ${repeatLabel({ days: h.days || '0123456' })}</small></div></div>
    <div class="minis"><div><strong>${st.cur}</strong><small>current streak</small></div><div><strong>${st.best}</strong><small>best streak</small></div>
      <div><strong>${r == null ? '–' : pct(r)}</strong><small>success rate</small></div>
      ${h.type !== 'check' ? `<div><strong>${fmtVal(h, Math.round(avg * 10) / 10)}</strong><small>daily avg</small></div>` : ''}</div>
    <div class="heat" aria-label="Last 18 weeks">${cells.join('')}</div>
    ${h.type !== 'check' ? bars(days.map(d => ({ d, v: d >= hStart(h, L) ? val(h, d, L) : null, label: `${niceDate(d)}: ${fmtVal(h, val(h, d, L))}` })), { fmt: v => fmtVal(h, v), color: 'var(--c)', target: target(h) }) : ''}
  </article>`;
}

function vHabits() {
  const p = viewP(), hs = habitsOf(p.id), L = buildLogs();
  return `<div class="row between wrap"><p class="muted">Habits for ${esc(p.name)}. Reorder them with the arrows.</p><button class="btn primary" data-act="editHabit">${I.plus} New habit</button></div>
  ${hs.length ? `<div class="list">${hs.map((h, i) => `<div class="li" style="--c:${esc(h.color)}">
      <span class="hicon">${esc(h.icon || '•')}</span>
      <div class="grow"><strong>${esc(h.name)}</strong><small class="muted">${h.type === 'check' ? 'Yes / no' : h.type === 'count' ? `${fmtNum(target(h))} ${esc(h.unit || '')}` : `${fmtHrs(target(h))}`} · ${repeatLabel({ days: h.days || '0123456' })} · ${I.flame}${streaks(h, L).cur}</small></div>
      <button class="icon-btn" data-act="moveHabit" data-id="${h.id}" data-v="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up">${I.up}</button>
      <button class="icon-btn" data-act="moveHabit" data-id="${h.id}" data-v="1" ${i === hs.length - 1 ? 'disabled' : ''} aria-label="Move down">${I.down}</button>
      <button class="icon-btn" data-act="editHabit" data-id="${h.id}" aria-label="Edit ${esc(h.name)}">${I.edit}</button></div>`).join('')}</div>` : ''}
  <section class="card"><h2>Quick add</h2><div class="templates">${TEMPLATES.map((t, i) => `<button class="chip" data-act="useTemplate" data-v="${i}">${t.icon} ${t.name}</button>`).join('')}</div></section>`;
}

function vSettings() {
  const m = me();
  const invite = S.mode === 'server' ? `${location.origin}${location.pathname}?api=${encodeURIComponent(S.apiUrl)}` : '';
  return `<div class="grid two">
  <section class="card"><h2>My account</h2>
    <div class="row">${avatar(m, true)}<div><strong>${esc(m.name)}</strong><br><small class="muted">${m.role === 'admin' ? 'Admin' : 'Member'}</small></div></div>
    <div class="row wrap"><button class="btn" data-act="editPerson" data-id="${m.id}">Edit profile & PIN</button><button class="btn" data-act="logout">Log out</button></div>
  </section>
  <section class="card"><h2>Data & sync</h2>
    ${S.mode === 'server' ? `<dl class="kv"><dt>Storage</dt><dd>Google Sheet</dd><dt>Last sync</dt><dd>${S.lastSync ? new Date(S.lastSync).toLocaleString() : 'Never'}</dd><dt>Unsynced changes</dt><dd>${S.outbox.length}</dd>${ui.syncMsg ? `<dt>Last error</dt><dd class="err">${esc(ui.syncMsg)}</dd>` : ''}</dl>
      <div class="row wrap"><button class="btn primary" data-act="syncNow">${I.sync} Sync now</button>${isAdmin() ? `<button class="btn" data-act="copyInvite">Copy invite link</button>` : ''}</div>
      ${isAdmin() ? `<p class="muted small">Send the invite link to family members. It opens the app already connected to your Sheet, so they only need their name and PIN.</p><input readonly class="mono" value="${esc(invite)}" aria-label="Invite link">` : ''}`
    : `<p class="muted">Data is saved in this browser only. To sync across devices, set up a Google Sheet (see README) and connect it.</p>
      <div class="row wrap"><button class="btn" data-act="exportJson">Download backup</button><button class="btn danger" data-act="wipeLocal">Erase this device's data</button></div>`}
  </section>
  <section class="card"><h2>Install the app</h2>
    <ul class="install"><li><strong>iPhone / iPad:</strong> open in Safari, tap Share, then <em>Add to Home Screen</em>.</li>
    <li><strong>Android:</strong> open in Chrome, tap ⋮, then <em>Install app</em>.</li>
    <li><strong>Windows / Mac:</strong> in Chrome or Edge, click the install icon in the address bar.</li>
    <li><strong>TV:</strong> open the link in the TV's browser. Use the remote's arrow keys and OK to move around.</li></ul>
    ${deferredInstall ? `<button class="btn primary" data-act="install">Install now</button>` : ''}
  </section></div>`;
}

/* ================= modals ================= */
let askRes = null;
function modal(title, body) {
  $('#modal').innerHTML = `<div class="overlay" data-act="closeModal"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="sheet-h"><h2>${esc(title)}</h2><button class="icon-btn" data-act="closeModal" aria-label="Close">${I.x}</button></div>${body}</div></div>`;
  setTimeout(() => ($('#modal [autofocus]') || $('#modal .sheet input, #modal .sheet button'))?.focus(), 30);
}
function closeModal() {
  $('#modal').innerHTML = '';
  if (askRes) { const r = askRes; askRes = null; r(''); }
}
function ask(title, msg, btns = [['Cancel', ''], ['OK', 'ok', 'primary']]) {
  return new Promise(res => {
    modal(title, `<p>${esc(msg)}</p><div class="row end wrap">${btns.map(([l, v, c]) => `<button class="btn ${c || ''}" data-act="askAns" data-v="${v}">${esc(l)}</button>`).join('')}</div>`);
    askRes = res;
  });
}
const colorPick = (name, cur) => `<div class="swatches" role="radiogroup" aria-label="Color">${COLORS.map(c => `<label class="sw" style="--c:${c}"><input type="radio" name="${name}" value="${c}" ${c === cur ? 'checked' : ''} aria-label="${c}"><span></span></label>`).join('')}</div>`;
const dayPick = (days) => `<div class="days" role="group" aria-label="Days">${DAYS.map((d, i) => `<label class="dayt"><input type="checkbox" name="days" value="${i}" ${days.includes(String(i)) ? 'checked' : ''}><span title="${d}">${DAYS1[i]}</span></label>`).join('')}</div>`;

function habitModal(h, tpl) {
  const isNew = !h;
  h = h || { name: '', icon: '✅', type: 'check', target: 1, unit: '', days: '0123456', color: COLORS[(habitsOf(viewP().id).length) % COLORS.length], ...(tpl || {}) };
  modal(isNew ? 'New habit' : 'Edit habit', `<form data-form="habit" data-type="${h.type}" data-id="${isNew ? '' : h.id}">
    <div class="row"><label class="emoji">Icon<input name="icon" value="${esc(h.icon)}" maxlength="4"></label><label class="grow">Name<input name="name" required maxlength="60" value="${esc(h.name)}" placeholder="e.g. Drink water" autofocus></label></div>
    <div class="emojis">${EMOJI.map(e => `<button type="button" class="emo" data-act="pickEmoji" data-v="${e}">${e}</button>`).join('')}</div>
    <fieldset><legend>Type</legend><div class="seg-ctl">
      ${[['check', 'Yes / no'], ['count', 'Amount'], ['duration', 'Time']].map(([v, l]) => `<label><input type="radio" name="type" value="${v}" ${h.type === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></fieldset>
    <div class="row f-target"><label class="grow">Daily goal<input name="target" type="number" min="1" step="any" value="${esc(h.target)}"></label>
      <label class="grow f-unit">Unit<input name="unit" maxlength="20" value="${esc(h.type === 'duration' ? '' : h.unit)}" placeholder="glasses, pages, steps"></label><span class="f-min muted">minutes</span></div>
    <fieldset><legend>Repeat on</legend>${dayPick(h.days || '0123456')}</fieldset>
    <fieldset><legend>Color</legend>${colorPick('color', h.color)}</fieldset>
    <p class="err" hidden></p>
    <div class="row between">${isNew ? '<span></span>' : `<button type="button" class="btn danger" data-act="deleteHabit" data-id="${h.id}">Delete</button>`}<button class="btn primary">${isNew ? 'Add habit' : 'Save'}</button></div>
  </form>`);
}

function blockModal(b, d, startMin) {
  const isNew = !b;
  const s = startMin ?? Math.min(23 * 60, Math.ceil(nowMin() / 30) * 30);
  b = b || { title: '', category: 'personal', start: fmtMin(s), end: fmtMin(Math.min(s + 60, 1439)), date: d, days: '' };
  const rep = b.date ? 'once' : b.days === '0123456' ? 'daily' : b.days === '12345' ? 'weekdays' : b.days === '06' ? 'weekends' : 'custom';
  const done = !isNew && isChecked(b, d);
  modal(isNew ? 'New activity' : 'Edit activity', `<form data-form="block" data-id="${isNew ? '' : b.id}" data-d="${d}" data-rep="${rep}">
    <label>What<input name="title" required maxlength="60" value="${esc(b.title)}" placeholder="e.g. Morning run" autofocus></label>
    <fieldset><legend>Category</legend><div class="cats">${Object.entries(CATS).map(([k, [l, c]]) => `<label class="cat" style="--c:${c}"><input type="radio" name="category" value="${k}" ${b.category === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></fieldset>
    <div class="row"><label class="grow">Start<input name="start" type="time" required value="${esc(b.start)}"></label><label class="grow">End<input name="end" type="time" required value="${esc(b.end)}"></label></div>
    <p class="muted small">An end time earlier than the start (e.g. sleep 22:30–06:30) runs into the next morning.</p>
    <label>Repeat<select name="repeat">${[['once', `Only ${niceDate(d)}`], ['daily', 'Every day'], ['weekdays', 'Weekdays (Mon–Fri)'], ['weekends', 'Weekends'], ['custom', 'Custom days']].map(([v, l]) => `<option value="${v}" ${rep === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <fieldset class="f-days"><legend>Days</legend>${dayPick(b.days || String(parseYmd(d).getDay()))}</fieldset>
    <label>Note<input name="note" maxlength="200" value="${esc(b.note || '')}" placeholder="Optional"></label>
    ${isNew ? '' : `<label class="check"><input type="checkbox" name="done" ${done ? 'checked' : ''}> Done on ${niceDate(d)}</label>`}
    <p class="err" hidden></p>
    <div class="row between">${isNew ? '<span></span>' : `<button type="button" class="btn danger" data-act="deleteBlock" data-id="${b.id}" data-d="${d}">Delete</button>`}<button class="btn primary">${isNew ? 'Add' : 'Save'}</button></div>
  </form>`);
}

function personModal(p) {
  const isNew = !p, self = p && p.id === S.meId;
  p = p || { name: '', role: 'member', color: COLORS[people().length % COLORS.length] };
  modal(isNew ? 'Add person' : self ? 'My profile' : `Edit ${p.name}`, `<form data-form="person" data-id="${isNew ? '' : p.id}">
    <label>Name<input name="name" required maxlength="40" value="${esc(p.name)}" autofocus></label>
    <label>${isNew ? 'PIN' : 'New PIN'}<input name="pin" type="password" ${isNew ? 'required' : ''} minlength="4" autocomplete="new-password" placeholder="${isNew ? 'At least 4 characters' : 'Leave blank to keep the current PIN'}"></label>
    ${isAdmin() ? `<label>Role<select name="role"><option value="member" ${p.role === 'member' ? 'selected' : ''}>Member: sees only their own data</option><option value="admin" ${p.role === 'admin' ? 'selected' : ''}>Admin: manages everyone</option></select></label>` : ''}
    <fieldset><legend>Color</legend>${colorPick('color', p.color)}</fieldset>
    <p class="err" hidden></p>
    <div class="row between">${!isNew && !self && isAdmin() ? `<button type="button" class="btn danger" data-act="deletePerson" data-id="${p.id}">Remove</button>` : '<span></span>'}<button class="btn primary">${isNew ? 'Add person' : 'Save'}</button></div>
  </form>`);
}

/* ================= actions ================= */
const ACTIONS = {
  authStep: el => { ui.auth = el.dataset.v; ui.authErr = ''; render(); },
  useLocal: () => { S.mode = 'local'; save(); ui.auth = live(S.persons).some(p => p.role === 'admin') ? 'login' : 'createAdmin'; render(); },
  resetMode: () => { Object.assign(S, defaults(), S.mode === 'local' ? { persons: S.persons, habits: S.habits, logs: S.logs, schedule: S.schedule, checks: S.checks } : {}); S.mode = null; save(); ui.auth = ''; ui.authErr = ''; render(); },
  pickName: el => { $('input[name=name]').value = el.dataset.v; $('input[name=pin]').focus(); },
  logout: async () => {
    if (S.outbox.length && (await ask('Log out?', `${S.outbox.length} change(s) have not synced yet and will be lost.`, [['Cancel', ''], ['Log out anyway', 'ok', 'danger']])) !== 'ok') return;
    logout();
  },
  syncNow: () => { if (S.mode === 'server') { syncNow(); toast('Syncing…'); } },
  switchPerson: () => {
    if (!isAdmin()) return;
    modal('Switch person', `<div class="list">${people().map(p => `<button class="li btnli" data-act="viewPerson" data-id="${p.id}">${avatar(p)}<span class="grow">${esc(p.name)}${p.id === S.meId ? ' (you)' : ''}</span>${p.id === viewP().id ? I.tick : ''}</button>`).join('')}</div>
      <button class="btn block" data-act="editPerson">${I.plus} Add person</button>`);
  },
  viewPerson: el => { S.viewPersonId = el.dataset.id; save(); closeModal(); if (route() === 'family') location.hash = 'today'; else render(); },
  editPerson: el => personModal(el.dataset.id ? S.persons.find(p => p.id === el.dataset.id) : null),
  deletePerson: async el => {
    const p = S.persons.find(x => x.id === el.dataset.id);
    if ((await ask(`Remove ${p.name}?`, 'They will no longer be able to log in. Their habit history stays in the Sheet.', [['Cancel', ''], ['Remove', 'ok', 'danger']])) !== 'ok') return;
    try { await deletePerson(p.id); toast(`${p.name} removed`); render(); } catch (e) { toast(e.message); }
  },
  shiftDate: el => { const v = +el.dataset.v; ui.date = v ? addDays(ui.date, v) : today(); render(); },
  shiftPlan: el => { const v = +el.dataset.v; ui.planDate = v ? addDays(ui.planDate, v) : today(); render(); },
  planFromToday: () => { ui.planDate = ui.date; },
  setRange: el => { ui.range = +el.dataset.v; render(); },
  toggleHabit: el => { const h = S.habits.find(x => x.id === el.dataset.id), L = buildLogs(); setVal(h, ui.date, isDone(h, ui.date, L) ? 0 : 1); render(); },
  stepHabit: el => {
    const h = S.habits.find(x => x.id === el.dataset.id), L = buildLogs();
    const before = val(h, ui.date, L), after = Math.max(0, before + stepOf(h) * +el.dataset.v);
    setVal(h, ui.date, after); render();
    if (before < target(h) && after >= target(h)) toast(`🎉 ${h.name}: goal reached!`);
  },
  enterValue: el => {
    const h = S.habits.find(x => x.id === el.dataset.id), v = val(h, ui.date, buildLogs());
    modal(h.name, `<form data-form="value" data-id="${h.id}"><label>${h.type === 'duration' ? 'Minutes' : h.unit || 'Amount'} on ${niceDate(ui.date)}<input name="v" type="number" min="0" step="any" inputmode="decimal" value="${v}" autofocus></label>
      <div class="row end"><button class="btn primary">Save</button></div></form>`);
  },
  editHabit: el => habitModal(el.dataset.id ? S.habits.find(h => h.id === el.dataset.id) : null),
  useTemplate: el => habitModal(null, TEMPLATES[+el.dataset.v]),
  pickEmoji: el => { $('#modal input[name=icon]').value = el.dataset.v; },
  deleteHabit: async el => {
    const h = S.habits.find(x => x.id === el.dataset.id);
    if ((await ask(`Delete “${h.name}”?`, 'The habit and its place on the dashboard will be removed.', [['Cancel', ''], ['Delete', 'ok', 'danger']])) !== 'ok') return;
    remove('habits', h.id); render();
  },
  moveHabit: el => {
    const hs = habitsOf(viewP().id), i = hs.findIndex(h => h.id === el.dataset.id), j = i + +el.dataset.v;
    if (j < 0 || j >= hs.length) return;
    [hs[i], hs[j]] = [hs[j], hs[i]];
    hs.forEach((h, k) => { if (Number(h.sort) !== k) put('habits', { ...h, sort: String(k) }); });
    render();
  },
  newBlock: () => blockModal(null, ui.planDate),
  editBlock: el => blockModal(S.schedule.find(b => b.id === el.dataset.id), el.dataset.d || ui.planDate),
  tlClick: (el, e) => {
    if (e.target !== el && !e.target.classList.contains('hr')) return;
    const y = e.clientY - el.getBoundingClientRect().top;
    blockModal(null, ui.planDate, Math.max(0, Math.min(23 * 60 + 30, Math.floor(y / HP * 2) * 30)));
  },
  toggleCheck: el => {
    const b = S.schedule.find(x => x.id === el.dataset.id), d = el.dataset.d;
    put('checks', { id: checkId(b, d), person_id: b.person_id, schedule_id: b.id, date: d, done: isChecked(b, d) ? '' : '1' });
    render();
  },
  deleteBlock: async el => {
    const b = S.schedule.find(x => x.id === el.dataset.id), d = el.dataset.d;
    let v = 'all';
    if (!b.date) v = await ask('Delete repeating activity', `“${b.title}” repeats (${repeatLabel(b)}).`, [['Cancel', ''], [`Only ${niceDate(d)}`, 'one'], ['All days', 'all', 'danger']]);
    else if ((await ask(`Delete “${b.title}”?`, 'This cannot be undone.', [['Cancel', ''], ['Delete', 'all', 'danger']])) !== 'all') v = '';
    if (v === 'one') put('schedule', { ...b, skip: [...(b.skip || '').split(',').filter(Boolean), d].join(',') });
    else if (v === 'all') remove('schedule', b.id);
    else return;
    closeModal(); render();
  },
  askAns: el => { const r = askRes; askRes = null; closeModal(); r && r(el.dataset.v); },
  closeModal: (el, e) => { if (el.classList.contains('overlay') && e.target !== el) return; closeModal(); },
  copyInvite: async () => {
    const link = `${location.origin}${location.pathname}?api=${encodeURIComponent(S.apiUrl)}`;
    try { await navigator.clipboard.writeText(link); toast('Invite link copied'); } catch { toast('Copy failed. Select the link and copy it.'); }
  },
  exportJson: () => {
    const blob = new Blob([JSON.stringify({ persons: S.persons.map(({ pin_salt, pin_hash, ...p }) => p), habits: S.habits, logs: S.logs, schedule: S.schedule, checks: S.checks }, null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `habit-tracker-${today()}.json` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  wipeLocal: async () => {
    if ((await ask('Erase all data?', 'Every person, habit and plan on this device will be deleted.', [['Cancel', ''], ['Erase', 'ok', 'danger']])) !== 'ok') return;
    Object.assign(S, defaults()); save(); ui.auth = ''; render();
  },
  install: async () => { if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; render(); } },
};

function formErr(f, msg) { const p = $('.err', f); if (p) { p.textContent = msg; p.hidden = !msg; } else { ui.authErr = msg; render(); } }
const FORMS = {
  connect: async (f, v) => {
    const url = v.url.trim();
    if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) throw new Error('That does not look like an Apps Script Web App URL');
    S.apiUrl = url;
    const r = await api('status');
    S.mode = 'server'; save();
    ui.auth = r.hasAdmin ? 'login' : 'createAdmin';
    ui.authErr = ''; render();
  },
  createAdmin: async (f, v) => {
    if (v.pin !== v.pin2) throw new Error('The PINs do not match');
    await createAdmin(v.name.trim(), v.pin);
    ui.authErr = ''; location.hash = 'today'; render();
  },
  login: async (f, v) => { await login(v.name.trim(), v.pin); ui.authErr = ''; location.hash = isAdmin() && people().length > 1 ? 'family' : 'today'; render(); },
  value: (f, v) => { setVal(S.habits.find(h => h.id === f.dataset.id), ui.date, Number(v.v) || 0); closeModal(); render(); },
  habit: (f, v, fd) => {
    const id = f.dataset.id, cur = id ? S.habits.find(h => h.id === id) : null;
    const days = fd.getAll('days').join('');
    if (!days) throw new Error('Pick at least one day');
    const type = v.type;
    put('habits', {
      ...(cur || { id: uid(), person_id: viewP().id, created_at: nowIso(), sort: String(habitsOf(viewP().id).length) }),
      name: v.name.trim(), icon: v.icon.trim() || '•', type,
      target: type === 'check' ? '1' : String(Math.max(1, Number(v.target) || 1)),
      unit: type === 'duration' ? 'min' : type === 'count' ? v.unit.trim() : '',
      days, color: v.color || COLORS[0],
    });
    closeModal(); render();
  },
  block: (f, v, fd) => {
    const id = f.dataset.id, d = f.dataset.d, cur = id ? S.schedule.find(b => b.id === id) : null;
    if (v.start === v.end) throw new Error('Start and end cannot be the same');
    const days = { once: '', daily: '0123456', weekdays: '12345', weekends: '06', custom: fd.getAll('days').join('') }[v.repeat];
    if (v.repeat === 'custom' && !days) throw new Error('Pick at least one day');
    const row = put('schedule', {
      ...(cur || { id: uid(), person_id: viewP().id }),
      title: v.title.trim(), category: v.category || 'other', color: '', start: v.start, end: v.end, note: v.note.trim(),
      date: v.repeat === 'once' ? (cur?.date || d) : '', days,
      start_date: v.repeat === 'once' ? '' : (cur && !cur.date && cur.start_date ? (cur.start_date < d ? cur.start_date : d) : d),
    });
    if (cur && !!v.done !== isChecked(row, d)) put('checks', { id: checkId(row, d), person_id: row.person_id, schedule_id: row.id, date: d, done: v.done ? '1' : '' });
    closeModal(); render();
  },
  person: async (f, v) => {
    const id = f.dataset.id;
    const p = await savePerson({ id: id || undefined, name: v.name, pin: v.pin || undefined, role: v.role, color: v.color });
    closeModal(); toast(id ? 'Saved' : `${p.name} added. Share the invite link so they can log in.`); render();
  },
};

/* ================= rendering & events ================= */
function render() {
  const app = $('#app');
  const focusKey = keyOf(document.activeElement);
  const scroll = $('#tlwrap')?.scrollTop;
  if (!S.mode) app.innerHTML = ui.auth === 'connect' ? vConnect() : vWelcome();
  else if (!me()) app.innerHTML = ui.auth === 'createAdmin' ? vCreateAdmin() : vLogin();
  else app.innerHTML = shell(route());
  document.title = me() ? `${ROUTES[route()][0]} · Habit Tracker` : 'Habit Tracker';
  const tl = $('#tlwrap');
  if (tl) tl.scrollTop = scroll ?? Math.max(0, (ui.planDate === today() ? nowMin() / 60 - 2 : 6) * HP);
  if (focusKey) { const el = $$('[data-act]').find(x => keyOf(x) === focusKey); el?.focus({ preventScroll: true }); }
}
/** Re-render unless the user is typing in the page (avoids clobbering inputs during background sync). */
function renderSoft() {
  const a = document.activeElement;
  if (a && /INPUT|SELECT|TEXTAREA/.test(a.tagName) && $('#app').contains(a)) return;
  render();
}
const keyOf = el => (el && el.dataset && el.dataset.act ? `${el.dataset.act}|${el.dataset.id || ''}|${el.dataset.v || ''}|${el.dataset.d || ''}` : '');

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.act];
  if (fn) { if (el.tagName === 'A' && el.dataset.act !== 'planFromToday') e.preventDefault(); fn(el, e); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#modal').innerHTML) closeModal();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button][data-act]')) { e.preventDefault(); e.target.click(); }
});
document.addEventListener('change', e => {
  const f = e.target.form;
  if (!f) return;
  if (e.target.name === 'type') f.dataset.type = e.target.value;
  if (e.target.name === 'repeat') f.dataset.rep = e.target.value;
});
document.addEventListener('submit', async e => {
  const f = e.target, fn = FORMS[f.dataset.form];
  if (!fn) return;
  e.preventDefault();
  const fd = new FormData(f), btn = $('button:not([type=button])', f);
  if (btn) btn.disabled = true;
  try { await fn(f, Object.fromEntries(fd), fd); }
  catch (err) { formErr(f, err.message); }
  finally { if (btn && btn.isConnected) btn.disabled = false; }
});
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600);
}

let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });

/* ================= start ================= */
(async function init() {
  const params = new URLSearchParams(location.search);
  const invite = params.get('api');
  if (invite) {
    history.replaceState(null, '', location.pathname + location.hash);
    if (!S.token && /^https:\/\/script\.google/.test(invite)) { Object.assign(S, defaults(), { mode: 'server', apiUrl: invite }); save(); }
  }
  if (S.mode === 'local' && !me()) ui.auth = live(S.persons).some(p => p.role === 'admin') ? 'login' : 'createAdmin';
  if (S.mode === 'server' && !me()) ui.auth = 'login';
  render();
  if (S.mode === 'server' && !me()) {
    api('status').then(r => { if (!r.hasAdmin) { ui.auth = 'createAdmin'; render(); } }).catch(() => {});
  }
  if (S.mode === 'server' && S.token) syncNow();
  setInterval(() => { if (document.visibilityState === 'visible') { if (S.mode === 'server' && S.token) syncNow(); else renderSoft(); } }, 60000);
  window.addEventListener('online', () => syncNow());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (ui.date < today() && ui.date === addDays(today(), -1)) ui.date = today();
    syncNow();
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
