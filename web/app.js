'use strict';
/* Tend: habits and day plans for the whole family. Vanilla JS PWA; backend is a Google Sheet via Apps Script. */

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
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS1 = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
function niceDate(s) {
  const t = today();
  if (s === t) return 'Today';
  if (s === addDays(t, -1)) return 'Yesterday';
  if (s === addDays(t, 1)) return 'Tomorrow';
  return parseYmd(s).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

/* ================= brand & color =================
   Habit/person colors are stored as light-mode hex; they render through the
   validated categorical slots (--s1..--s8) so dark mode gets its own steps. */
const SWATCH = { s1: '#257de0', s2: '#f47230', s3: '#00b894', s4: '#f2a600', s5: '#ee7fac', s6: '#008a17', s7: '#6a4ce2', s8: '#ec4647' };
const COLORS = Object.values(SWATCH);
const LEGACY = { '#6366f1': 's7', '#0ea5e9': 's1', '#14b8a6': 's3', '#22c55e': 's6', '#eab308': 's4', '#f97316': 's2', '#ef4444': 's8', '#ec4899': 's5', '#8b5cf6': 's7', '#64748b': 's0', '#a16207': 's4', '#94a3b8': 's0', '#f59e0b': 's2' };
function col(hex) {
  const h = String(hex || '').toLowerCase();
  const slot = Object.keys(SWATCH).find(k => SWATCH[k] === h) || LEGACY[h];
  return slot ? `var(--${slot})` : (h ? esc(h) : 'var(--s0)');
}
/* Planner categories in fixed slot order (color follows the category, never its rank). */
const CATS = {
  work: ['Work', 's1'], meal: ['Meals', 's2'], exercise: ['Exercise', 's3'], errands: ['Errands', 's4'],
  family: ['Family', 's5'], personal: ['Me time', 's6'], sleep: ['Sleep', 's7'], study: ['Study', 's8'], other: ['Other', 's0'],
};
const CAT_ALIAS = { chores: 'errands', commute: 'errands', leisure: 'personal' };
const TEMPLATES = [
  { name: 'Drink water', icon: '💧', type: 'count', target: 8, unit: 'glasses', color: SWATCH.s1 },
  { name: 'Read', icon: '📖', type: 'duration', target: 30, unit: 'min', color: SWATCH.s7 },
  { name: 'Exercise', icon: '🏃', type: 'duration', target: 30, unit: 'min', color: SWATCH.s3 },
  { name: 'Meditate', icon: '🧘', type: 'check', target: 1, unit: '', color: SWATCH.s6 },
  { name: 'Walk', icon: '🚶', type: 'count', target: 8000, unit: 'steps', color: SWATCH.s2 },
  { name: 'No junk food', icon: '🥗', type: 'check', target: 1, unit: '', color: SWATCH.s8 },
];
const EMOJI = ['💧', '📖', '🏃', '🧘', '🚶', '🥗', '😴', '💊', '🎸', '✍️', '🧹', '🙏', '💪', '🍎', '📵', '🌅'];
const THEMES = { pine: ['Pine', '#133B30', '#1F6B4F'], dusk: ['Dusk', '#241F5C', '#4B3FB8'], lagoon: ['Lagoon', '#0C3A47', '#0F6E86'] };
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

/** The Tend mark: the day ring, a marigold sun at sunrise, a leaf growing in the middle. */
const logo = (cls = '') => `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true"><path d="M39.41 31.18A17 17 0 1 1 39.41 16.82" fill="none" stroke="var(--brand)" stroke-width="5" stroke-linecap="round"/><circle cx="41" cy="24" r="5.5" fill="var(--sun)"/><path d="M24 33C16.5 28.5 16.5 18.5 24 13.5C31.5 18.5 31.5 28.5 24 33Z" fill="var(--brand)"/><path d="M24 30V19" stroke="var(--surface)" stroke-width="1.8" stroke-linecap="round"/></svg>`;
const wordmark = () => `<span class="wordmark">${logo()}tend</span>`;
/* ================= state ================= */
const KEY = 'habit-tracker.v1';
const defaults = () => ({ mode: null, apiUrl: '', token: '', meId: '', viewPersonId: '', persons: [], habits: [], logs: [], schedule: [], checks: [], outbox: [], lastSync: 0, theme: { mode: 'system', accent: 'pine' } });
const S = (() => { try { return Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return defaults(); } })();
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { console.warn(e); } }

const ui = { date: today(), planDate: today(), range: 30, auth: '', authErr: '', sync: 'idle', syncMsg: '', just: null, introUntil: 0, introDone: false };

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
const catKey = b => CAT_ALIAS[b.category] || (CATS[b.category] ? b.category : 'other');
const catOf = b => CATS[catKey(b)];
const catVar = k => `var(--${CATS[k][1]})`;
const blockColor = b => catVar(catKey(b));
function blocksOn(pid, d) {
  const wd = String(parseYmd(d).getDay());
  return live(S.schedule).filter(b => b.person_id === pid && (b.date
    ? b.date === d
    : (b.days || '').includes(wd) && (!b.start_date || b.start_date <= d) && !(b.skip || '').split(',').includes(d)));
}
/** Pieces of the day, including activities that spill over from yesterday (e.g. sleep). */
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
/** Minutes per category in fixed category order, plus unplanned time. */
function minutesByCat(segs) {
  const m = {};
  for (const s of segs) { const k = catKey(s.b); m[k] = (m[k] || 0) + (s.e - s.s); }
  let covered = 0, end = 0;
  for (const s of [...segs].sort((a, b) => a.s - b.s)) { const st = Math.max(s.s, end); if (s.e > st) { covered += s.e - st; end = s.e; } }
  return { m, free: 1440 - covered, order: Object.keys(CATS).filter(k => m[k]) };
}
function repeatLabel(b) {
  if (b.date) return 'One time';
  const d = b.days || '';
  if (d === '0123456') return 'Every day';
  if (d === '12345') return 'Weekdays';
  if (d === '06') return 'Weekends';
  return [...d].map(x => DAYS[x]).join(', ');
}
const blockTime = b => `${fmtMin(toMin(b.start))}–${fmtMin(toMin(b.end))}`;

/* ================= small components ================= */
const avatar = (p, big) => `<span class="av ${big ? 'big' : ''}" style="--c:${col(p?.color)}" aria-hidden="true">${esc((p?.name || '?').trim()[0]?.toUpperCase() || '?')}</span>`;

/** The day dial: 24h ring of activities (midnight at top, clockwise) + habit progress arc. */
function dialArc(r, a0, a1) {
  const A = m => m / 1440 * 2 * Math.PI - Math.PI / 2;
  const P = m => [100 + r * Math.cos(A(m)), 100 + r * Math.sin(A(m))];
  const [x0, y0] = P(a0), [x1, y1] = P(a1);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${a1 - a0 > 720 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
function dialSvg(segs, { now = null, p = null, label = '', sub = '', intro = false, hours = true, aria = '', k = '' } = {}) {
  const R = 84, W = 15, gap = 1440 * 2.5 / (2 * Math.PI * R);
  const paths = segs.map((s, i) => {
    const a0 = s.s + gap / 2; let a1 = Math.min(s.e, s.s + 1439) - gap / 2; if (a1 <= a0) a1 = a0 + .5;
    return `<path class="seg" pathLength="1" d="${dialArc(R, a0, a1)}" stroke-width="${W}" style="--c:${blockColor(s.b)};--i:${i}" data-tip="${esc(s.b.title)}, ${blockTime(s.b)}"/>`;
  }).join('');
  const A = m => m / 1440 * 2 * Math.PI - Math.PI / 2;
  const ticks = Array.from({ length: 24 }, (_, h) => {
    const a = A(h * 60), r1 = R - W / 2 - 4, r2 = r1 - (h % 6 ? 3 : 7);
    return `<line class="tickm" x1="${(100 + r1 * Math.cos(a)).toFixed(1)}" y1="${(100 + r1 * Math.sin(a)).toFixed(1)}" x2="${(100 + r2 * Math.cos(a)).toFixed(1)}" y2="${(100 + r2 * Math.sin(a)).toFixed(1)}"/>`;
  }).join('');
  const hl = hours ? [0, 6, 12, 18].map(h => { const a = A(h * 60), r = R - W / 2 - 17; return `<text class="hl" x="${(100 + r * Math.cos(a)).toFixed(1)}" y="${(100 + r * Math.sin(a)).toFixed(1)}" text-anchor="middle" dominant-baseline="central">${pad(h)}</text>`; }).join('') : '';
  const nowDot = now != null ? (() => { const a = A(now); return `<circle class="nowdot" cx="${(100 + R * Math.cos(a)).toFixed(1)}" cy="${(100 + R * Math.sin(a)).toFixed(1)}" r="8" data-tip="Now, ${fmtMin(now)}"/>`; })() : '';
  const prog = p != null ? `<circle class="ptrack" cx="100" cy="100" r="44" stroke-width="7"/><circle class="prog" cx="100" cy="100" r="44" stroke-width="7" pathLength="1" transform="rotate(-90 100 100)" ${k ? `data-k="${k}"` : ''} style="--p:${Math.min(1, p)}"/>` : '';
  return `<svg class="dial ${intro ? 'intro' : ''}" viewBox="0 0 200 200" role="img" aria-label="${esc(aria)}">
    <circle class="track" cx="100" cy="100" r="${R}" stroke-width="${W}"/>${paths}${ticks}${hl}${prog}
    ${label ? `<text class="center ${label.length > 4 ? 'sm' : ''}" x="100" y="${sub ? 96 : 100}" text-anchor="middle" dominant-baseline="central">${esc(label)}</text>` : ''}
    ${sub ? `<text class="sub" x="100" y="121" text-anchor="middle">${esc(sub)}</text>` : ''}${nowDot}</svg>`;
}
function dial(pid, d, opts = {}) {
  const segs = segmentsOn(pid, d);
  const sum = segs.length ? `${segs.length} planned activities` : 'Nothing planned';
  return dialSvg(segs, { now: d === today() ? nowMin() : null, aria: `Day plan for ${niceDate(d)}: ${sum}. ${opts.aria || ''}`, ...opts });
}
function dateNav(d, act) {
  return `<div class="datenav">
    <button class="icon-btn" data-act="${act}" data-v="-1" aria-label="Previous day">${I.left}</button>
    <button class="datelabel" data-act="${act}" data-v="0" aria-label="Go to today"><strong>${niceDate(d)}</strong><small>${parseYmd(d).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</small></button>
    <button class="icon-btn" data-act="${act}" data-v="1" aria-label="Next day">${I.right}</button></div>`;
}
function dayBar(pid, d) {
  const segs = segmentsOn(pid, d);
  const now = d === today() ? nowMin() : null;
  return `<div class="daybar big">${segs.map(s => `<button class="seg" style="left:${s.s / 14.4}%;width:${(s.e - s.s) / 14.4}%;--c:${blockColor(s.b)}" data-act="editBlock" data-id="${s.b.id}" data-d="${s.date}" data-tip="${esc(s.b.title)}, ${blockTime(s.b)}" aria-label="${esc(s.b.title)}, ${blockTime(s.b)}"><span>${esc(s.b.title)}</span></button>`).join('')}${now != null ? `<i class="now" style="left:${now / 14.4}%"></i>` : ''}</div>
    <div class="ticks" aria-hidden="true">${[0, 3, 6, 9, 12, 15, 18, 21, 24].map(h => `<span style="left:${h / 24 * 100}%">${h === 24 ? '' : pad(h)}</span>`).join('')}</div>`;
}
function empty(title, text, btn) {
  return `<div class="empty"><h3>${title}</h3><p>${text}</p>${btn || ''}</div>`;
}
const templateChips = () => `<div class="templates">${TEMPLATES.map((t, i) => `<button class="chip" data-act="useTemplate" data-v="${i}">${t.icon} ${t.name}</button>`).join('')}</div>`;
function greeting() { const h = new Date().getHours(); return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }

/* ================= views: auth ================= */
const DEMO = [['sleep', 0, 390], ['meal', 420, 450], ['work', 540, 1020], ['exercise', 1080, 1140], ['family', 1170, 1260], ['sleep', 1350, 1440]]
  .map(([category, s, e]) => ({ b: { title: CATS[category][0], category, start: fmtMin(s), end: fmtMin(e % 1440) }, s, e }));
function vWelcome() {
  return `<div class="auth"><div class="welcome">
    <div class="welcome-copy">
      ${wordmark()}
      <h1>Grow good days, together.</h1>
      <p>Track habits, plan each day around the clock, and see how everyone in the family is doing.</p>
      <button class="choice primary" data-act="authStep" data-v="connect"><strong>Connect your Google Sheet</strong><span>Sync across phones, tablets, computers and TVs. Your data stays in your Google Drive.</span></button>
      <button class="choice" data-act="useLocal"><strong>Use on this device only</strong><span>Start now without setup. Data stays in this browser.</span></button>
    </div>
    <div class="welcome-art hero">${dialSvg(DEMO, { now: 8 * 60 + 15, p: .6, label: '3/5', sub: 'habits done', intro: !reduced(), aria: 'Example day dial' })}
      <p>Your day on one dial. Activities circle the clock and the centre fills as habits get done.</p></div>
  </div></div>`;
}
function vConnect() {
  return `<div class="auth"><form class="auth-card" data-form="connect">
    <button type="button" class="link back" data-act="authStep" data-v="">${I.left} Back</button>
    <h1>Connect your Google Sheet</h1>
    <p>Paste the Web App URL from your Apps Script deployment. It ends with <code>/exec</code>. The README shows where to find it.</p>
    <label>Web App URL<input name="url" type="url" required placeholder="https://script.google.com/macros/s/…/exec" value="${esc(S.apiUrl)}" autofocus></label>
    ${ui.authErr ? `<p class="err" role="alert">${esc(ui.authErr)}</p>` : ''}
    <button class="btn primary block">Connect</button>
  </form></div>`;
}
function vCreateAdmin() {
  return `<div class="auth"><form class="auth-card" data-form="createAdmin">
    <button type="button" class="link back" data-act="resetMode">${I.left} Back</button>
    ${wordmark()}
    <h1>Create the admin account</h1>
    <p>The admin adds family members, manages everyone's habits and sees everyone's progress.</p>
    <label>Your name<input name="name" required maxlength="40" autocomplete="name" autofocus></label>
    <label>PIN or password<input name="pin" type="password" required minlength="4" autocomplete="new-password"></label>
    <label>Repeat PIN<input name="pin2" type="password" required minlength="4" autocomplete="new-password"></label>
    ${ui.authErr ? `<p class="err" role="alert">${esc(ui.authErr)}</p>` : ''}
    <button class="btn primary block">Create account</button>
  </form></div>`;
}
function vLogin() {
  const local = S.mode === 'local' ? people() : [];
  return `<div class="auth"><form class="auth-card" data-form="login">
    ${wordmark()}
    <h1>Welcome back</h1>
    ${local.length ? `<div class="pick">${local.map(p => `<button type="button" class="chip" data-act="pickName" data-v="${esc(p.name)}">${avatar(p)}${esc(p.name)}</button>`).join('')}</div>` : ''}
    <label>Name<input name="name" required autocomplete="username" autofocus></label>
    <label>PIN<input name="pin" type="password" required autocomplete="current-password"></label>
    ${ui.authErr ? `<p class="err" role="alert">${esc(ui.authErr)}</p>` : ''}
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
      <div class="brand">${wordmark()}</div>
      ${tabs.map(([k, [label, icon]]) => `<a href="#${k}" class="tab ${k === r ? 'on' : ''}" ${k === r ? 'aria-current="page"' : ''}>${k === r ? '<span class="pill"></span>' : ''}${icon}<span>${label}</span></a>`).join('')}
    </nav>
    <div class="main">
      <header class="top">
        <button class="who" data-act="switchPerson" ${admin ? '' : 'disabled'} aria-label="Showing ${esc(p.name)}${admin ? '. Switch person' : ''}">${avatar(p)}<span>${esc(p.name)}</span>${admin ? I.down : ''}</button>
        <h1 class="page-title">${ROUTES[r][0]}</h1>
        ${syncBadge()}
      </header>
      <main id="view" class="view">${ROUTES[r][2]()}</main>
    </div>
  </div>`;
}

function vFamily() {
  const L = buildLogs(), t = today(), n = nowMin();
  const cards = people().map(p => {
    const sc = dayScore(p.id, t, L);
    const segs = segmentsOn(p.id, t);
    const nowSeg = segs.find(s => s.s <= n && s.e > n);
    const hs = habitsOf(p.id);
    const best = hs.reduce((m, h) => Math.max(m, streaks(h, L).cur), 0);
    return `<article class="person">
      ${dial(p.id, t, { p: sc.total ? sc.done / sc.total : 0, label: sc.total ? `${sc.done}/${sc.total}` : '–', hours: false, k: 'fam-' + p.id, aria: `${sc.done} of ${sc.total} habits done` })}
      <div class="person-b">
        <h3>${esc(p.name)} ${p.role === 'admin' ? '<span class="role">Admin</span>' : ''}</h3>
        <p>Now: <b>${nowSeg ? esc(nowSeg.b.title) : 'free time'}</b></p>
        <p>${I.flame} Best streak <b>${plural(best, 'day')}</b></p>
        <p>${plural(hs.length, 'habit')}</p>
      </div>
      <div class="person-actions"><button class="btn primary sm" data-act="viewPerson" data-id="${p.id}">Open ${esc(p.name)}'s day</button><button class="icon-btn" data-act="editPerson" data-id="${p.id}" aria-label="Edit ${esc(p.name)}">${I.edit}</button></div>
    </article>`;
  }).join('');
  return `<div class="sec-h"><p class="muted">Everyone's day so far.</p><button class="btn primary" data-act="editPerson">${I.plus} Add person</button></div>
    <div class="grid cards">${cards}</div>`;
}

function vToday() {
  const p = viewP(), d = ui.date, L = buildLogs();
  const hs = habitsOf(p.id), on = hs.filter(h => scheduledOn(h, d)), off = hs.filter(h => !scheduledOn(h, d));
  const done = on.filter(h => isDone(h, d, L)).length, left = on.length - done;
  const segs = segmentsOn(p.id, d), n = nowMin(), isToday = d === today();
  const best = hs.reduce((m, h) => Math.max(m, streaks(h, L).cur), 0);
  const intro = isToday && !ui.introDone && !reduced();
  if (intro) { ui.introDone = true; ui.introUntil = Date.now() + 1500; }
  const self = p.id === S.meId, first = esc(p.name.split(' ')[0]);
  const title = isToday ? (self ? `${greeting()}, ${first}` : `${first}'s day`) : niceDate(d);
  const lede = on.length ? (left ? `${plural(left, 'habit')} left${isToday ? ' today' : ''}.` : 'Every habit is done. Nicely tended.') : 'No habits scheduled for this day.';
  let nowNext = '';
  if (isToday) {
    const cur = segs.find(s => s.s <= n && s.e > n), next = segs.find(s => s.s > n);
    nowNext = `<div class="nownext">
      <div><small>Now</small><strong>${cur ? `<i style="--c:${blockColor(cur.b)}"></i>${esc(cur.b.title)}` : 'Free time'}</strong><small>${cur ? `until ${fmtMin(cur.e % 1440)}` : '&nbsp;'}</small></div>
      <div><small>Next</small><strong>${next ? `<i style="--c:${blockColor(next.b)}"></i>${esc(next.b.title)}` : 'Nothing else'}</strong><small>${next ? `at ${fmtMin(next.s)}` : '&nbsp;'}</small></div></div>`;
  }
  return `${dateNav(d, 'shiftDate')}
  <section class="hero" aria-label="Day overview">
    ${dial(p.id, d, { p: on.length ? done / on.length : 0, label: on.length ? `${done}/${on.length}` : '–', sub: on.length ? 'habits done' : '', intro, k: 'dial', aria: `${done} of ${on.length} habits done` })}
    <div class="hero-copy">
      <div class="stack-sm"><h2>${title}</h2><p class="lede">${lede}</p></div>
      <span class="streak-line">${I.flame} Best active streak <b>${plural(best, 'day')}</b></span>
      ${nowNext}
      <a class="btn sm" href="#planner" data-act="planFromToday">${I.cal} ${segs.length ? 'Open planner' : 'Plan this day'}</a>
    </div>
  </section>
  <section>
    <div class="sec-h"><h2>Habits</h2><button class="btn sm" data-act="editHabit">${I.plus} New habit</button></div>
    ${hs.length ? `<div class="hlist ${on.length > 3 ? 'cols' : ''}">${on.map(h => habitRow(h, d, L)).join('') || '<div class="hrow"><p class="muted">Nothing scheduled for this day.</p></div>'}</div>`
      : empty('Start your first habit', 'Pick one to begin, or create your own from scratch.', templateChips())}
    ${off.length ? `<details class="off"><summary>Not scheduled on ${DAYS[parseYmd(d).getDay()]} (${off.length})</summary><div class="hlist">${off.map(h => habitRow(h, d, L)).join('')}</div></details>` : ''}
  </section>`;
}

function habitRow(h, d, L) {
  const v = val(h, d, L), t = target(h), ok = v >= t, st = streaks(h, L);
  const streak = `<span class="streak ${st.cur ? 'hot' : ''}" aria-label="${plural(st.cur, 'day')} streak">${I.flame}${st.cur}</span>`;
  let ctl, meta;
  if (h.type === 'check') {
    meta = ok ? 'Done' : 'Not done yet';
    ctl = `<button class="tick ${ok ? 'on' : ''}" data-act="toggleHabit" data-id="${h.id}" aria-pressed="${ok}" aria-label="${esc(h.name)}: mark ${ok ? 'not done' : 'done'}">${I.tick}</button>`;
  } else {
    meta = `<span><strong>${fmtVal(h, v)}</strong> of ${fmtVal(h, t)}${h.type === 'count' && h.unit ? ' ' + esc(h.unit) : ''}</span>`;
    ctl = `<div class="stepper">
      <button class="icon-btn" data-act="stepHabit" data-id="${h.id}" data-v="-1" aria-label="${esc(h.name)}: decrease" ${v <= 0 ? 'disabled' : ''}>${I.minus}</button>
      <button class="stepval" data-act="enterValue" data-id="${h.id}" aria-label="${esc(h.name)}: ${fmtVal(h, v)}. Enter an amount">${fmtVal(h, v)}</button>
      <button class="icon-btn add" data-act="stepHabit" data-id="${h.id}" data-v="1" aria-label="${esc(h.name)}: add ${fmtVal(h, stepOf(h))}">${I.plus}</button></div>`;
  }
  return `<div class="hrow ${ok ? 'done' : ''} ${ui.just === h.id ? 'just' : ''}" style="--c:${col(h.color)}">
    <div class="hicon" aria-hidden="true">${esc(h.icon || '•')}</div>
    <div style="min-width:0"><div class="hname">${esc(h.name)}</div><div class="hmeta">${meta} ${streak}</div>
      <div class="hbar"><i data-k="hb-${h.id}" style="--p:${Math.min(1, v / t)}"></i></div></div>
    <div>${ctl}</div></div>`;
}

const HP = 54; // timeline px per hour
function vPlanner() {
  const p = viewP(), d = ui.planDate, segs = segmentsOn(p.id, d);
  const { m, free, order } = minutesByCat(segs);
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
    const h = Math.max(26, (s.e - s.s) / 60 * HP - 2);
    return `<div class="blk ${done ? 'done' : ''} ${h < 44 ? 'thin' : ''}" role="button" tabindex="0" data-act="editBlock" data-id="${s.b.id}" data-d="${s.date}" aria-label="${esc(s.b.title)}, ${blockTime(s.b)}. Edit"
      style="top:${s.s / 60 * HP + 1}px;height:${h}px;left:calc(var(--gut) + (100% - var(--gut)) * ${s.lane / s.n});width:calc((100% - var(--gut)) / ${s.n} - 6px);--c:${blockColor(s.b)}">
      <button class="blk-tick" data-act="toggleCheck" data-id="${s.b.id}" data-d="${s.date}" aria-pressed="${done}" aria-label="${esc(s.b.title)}: mark ${done ? 'not done' : 'done'}">${done ? I.tick : ''}</button>
      <div class="blk-t"><strong>${esc(s.b.title)}</strong><small>${blockTime(s.b)}${s.b.date ? '' : ', ' + repeatLabel(s.b).toLowerCase()}</small></div></div>`;
  }).join('');
  return `${dateNav(d, 'shiftPlan')}
  <section class="panel">
    <div class="panel-h"><h2>24 hours</h2><button class="btn primary sm" data-act="newBlock">${I.plus} Add activity</button></div>
    ${dayBar(p.id, d)}
    <div class="legend">${order.map(k => `<div class="lg" style="--c:${catVar(k)}"><i></i><span>${CATS[k][0]}</span><b>${fmtHrs(m[k])}</b><span class="lgbar"><em data-k="lg-${k}" style="--p:${m[k] / 1440}"></em></span></div>`).join('')}
      <div class="lg"><i class="free"></i><span>Unplanned</span><b>${fmtHrs(free)}</b><span class="lgbar"><em class="free" data-k="lg-free" style="--p:${free / 1440}"></em></span></div></div>
  </section>
  <section class="panel">
    <div class="panel-h"><h2>Schedule</h2><span class="muted small">Tap an empty slot to add an activity</span></div>
    <div class="tlwrap" id="tlwrap"><div class="tl" data-act="tlClick" style="height:${24 * HP}px">
      ${Array.from({ length: 24 }, (_, h) => `<div class="hr" style="top:${h * HP}px"><span>${pad(h)}:00</span></div>`).join('')}
      ${d === today() ? `<div class="tl-now" style="top:${n / 60 * HP}px"></div>` : ''}
      ${blocks}
    </div></div>
  </section>`;
}

/* ---------- charts (dataviz skill: thin marks, 4px data-ends, 2px gaps, tooltips, legends, table view) ---------- */
function barChart(items, { fmt, target: tg, top: forceTop, label }) {
  const top = forceTop || Math.max(tg || 0, ...items.map(i => i.v || 0)) || 1;
  const step = Math.ceil(items.length / 8);
  return `<div class="chart" role="img" aria-label="${esc(label)}">
    <div class="plot"><div class="yax" aria-hidden="true"><span style="bottom:100%">${fmt(top)}</span><span style="bottom:50%">${fmt(top / 2)}</span><span style="bottom:0">0</span></div>
      <div class="bars"><div class="grid-l" style="bottom:50%"></div><div class="grid-l" style="bottom:100%"></div>
        ${items.map(i => `<div class="bar" data-tip="${esc(i.tip)}"><i class="${tg && i.v != null && i.v < tg ? 'below' : ''}" style="--p:${i.v == null ? 0 : Math.max(i.v > 0 ? .02 : 0, i.v / top)}"></i></div>`).join('')}
        ${tg ? `<div class="tline" style="bottom:${tg / top * 100}%"><span>Goal ${fmt(tg)}</span></div>` : ''}</div></div>
    <div class="xax" aria-hidden="true"><span></span><div>${items.map((i, k) => `<span>${(items.length - 1 - k) % step === 0 ? parseYmd(i.d).getDate() : ''}</span>`).join('')}</div></div></div>`;
}
function tableView(head, rows) {
  return `<details class="table-view"><summary>Show as table</summary><div class="table-wrap"><table><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
}

function vProgress() {
  const p = viewP(), L = buildLogs(), hs = habitsOf(p.id), t = today(), R = ui.range;
  const from = addDays(t, -(R - 1));
  const days = Array.from({ length: R }, (_, i) => addDays(from, i));
  const agg = (a, b) => { let k = 0, n = 0; for (let d = a; d <= b; d = addDays(d, 1)) { const s = dayScore(p.id, d, L); k += s.done; n += d === t ? s.done : s.total; } return n ? k / n : null; };
  const wk = agg(addDays(t, -6), t), pw = agg(addDays(t, -13), addDays(t, -7));
  const td = dayScore(p.id, t, L);
  const bestCur = hs.reduce((m, h) => Math.max(m, streaks(h, L).cur), 0);
  const bestEver = hs.reduce((m, h) => Math.max(m, streaks(h, L).best), 0);
  const delta = wk != null && pw != null ? Math.round((wk - pw) * 100) : null;
  const stats = `<div class="stats">
    <div class="stat"><small>Today</small><strong>${td.total ? `${td.done}/${td.total}` : '–'}</strong><span class="unit">habits done</span></div>
    <div class="stat"><small>Last 7 days</small><strong>${wk == null ? '–' : pct(wk)}</strong>${delta != null ? `<span class="delta ${delta >= 0 ? 'up' : 'down'}">${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)} points on the week before</span>` : '<span class="unit">completed</span>'}</div>
    <div class="stat"><small>Active streak</small><strong>${bestCur}</strong><span class="unit">${bestCur === 1 ? 'day' : 'days'}</span></div>
    <div class="stat"><small>Longest streak</small><strong>${bestEver}</strong><span class="unit">${bestEver === 1 ? 'day' : 'days'}</span></div></div>`;
  const daily = days.map(d => { const s = dayScore(p.id, d, L); return { d, s, v: s.total ? s.done / s.total : null, tip: `${niceDate(d)}: ${s.done} of ${s.total} done` }; });
  const rangeSel = `<div class="seg-ctl" role="group" aria-label="Date range">${[7, 30, 90].map(r => `<button class="${r === R ? 'on' : ''}" data-act="setRange" data-v="${r}" aria-pressed="${r === R}">${r} days</button>`).join('')}</div>`;

  // planned time, last 7 days (stacked by category, fixed order)
  const tuDays = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6));
  const tu = tuDays.map(d => ({ d, ...minutesByCat(segmentsOn(p.id, d)) }));
  const used = Object.keys(CATS).filter(k => tu.some(x => x.m[k]));
  const timeUse = used.length ? `<section class="panel"><h2>Planned time, last 7 days</h2>
    <div class="stackc" role="img" aria-label="Planned hours per category for each of the last 7 days">${tu.map(x => `<div class="stack-col">${used.filter(k => x.m[k]).map(k => `<i style="--c:${catVar(k)};--p:${x.m[k] / 1440}" data-tip="${esc(niceDate(x.d))}, ${CATS[k][0]}: ${fmtHrs(x.m[k])}"></i>`).join('')}</div>`).join('')}</div>
    <div class="stack-x" aria-hidden="true">${tu.map(x => `<span>${DAYS[parseYmd(x.d).getDay()]}</span>`).join('')}</div>
    <div class="legend inline">${used.map(k => `<div class="lg" style="--c:${catVar(k)}"><i></i><span>${CATS[k][0]}</span><b>${fmtHrs(tu.reduce((s, x) => s + (x.m[k] || 0), 0) / 7)} a day</b></div>`).join('')}</div>
    ${tableView(['Day', ...used.map(k => CATS[k][0])], tu.map(x => [niceDate(x.d), ...used.map(k => x.m[k] ? fmtHrs(x.m[k]) : '–')]))}</section>` : '';

  return `<div class="sec-h"><p class="muted">${p.id === S.meId ? 'How your habits are growing.' : `How ${esc(p.name)}'s habits are growing.`}</p>${rangeSel}</div>
  ${stats}
  <section class="panel"><div class="panel-h"><h2>Daily completion</h2></div>
    ${barChart(daily, { fmt: v => pct(v), top: 1, label: `Share of habits completed each day over the last ${R} days` })}
    ${tableView(['Date', 'Done', 'Scheduled'], [...daily].reverse().filter(x => x.s.total).map(x => [niceDate(x.d), x.s.done, x.s.total]))}</section>
  ${hs.length ? `<div class="grid two">${hs.map(h => habitStats(h, L, days, from)).join('')}</div>` : empty('No habits yet', 'Add a habit and its progress will show up here.', `<a class="btn primary" href="#habits">Add a habit</a>`)}
  ${timeUse}`;
}

function habitStats(h, L, days, from) {
  const st = streaks(h, L), r = rate(h, L, from, today());
  const vals = days.filter(d => scheduledOn(h, d) && d >= hStart(h, L)).map(d => val(h, d, L));
  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  const end = today(), start = addDays(end, -(17 * 7 + parseYmd(end).getDay()));
  const cells = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const v = val(h, d, L), lvl = v <= 0 ? 0 : Math.min(4, Math.ceil(v / target(h) * 4));
    cells.push(`<i class="l${lvl} ${scheduledOn(h, d) ? '' : 'rest'}" data-tip="${esc(niceDate(d))}: ${h.type === 'check' ? (v ? 'done' : 'not done') : fmtVal(h, v)}"></i>`);
  }
  const goal = h.type === 'check' ? 'Yes or no' : `Goal ${fmtVal(h, target(h))}${h.type === 'count' && h.unit ? ' ' + esc(h.unit) : ''} a day`;
  return `<article class="panel hstat" style="--c:${col(h.color)}">
    <div class="hhead"><span class="hicon" aria-hidden="true">${esc(h.icon || '•')}</span><div><h3>${esc(h.name)}</h3><small class="muted">${goal}, ${repeatLabel({ days: h.days || '0123456' }).toLowerCase()}</small></div></div>
    <div class="minis"><div><strong>${st.cur}</strong><small>current streak</small></div><div><strong>${st.best}</strong><small>best streak</small></div>
      <div><strong>${r == null ? '–' : pct(r)}</strong><small>success rate</small></div>
      ${h.type !== 'check' ? `<div><strong>${fmtVal(h, Math.round(avg * 10) / 10)}</strong><small>daily average</small></div>` : ''}</div>
    <div class="heat" role="img" aria-label="${esc(h.name)} over the last 18 weeks">${cells.join('')}</div>
    <div class="heatkey" aria-hidden="true">Less <i class="l0" style="background:var(--surface-2)"></i>${[1, 2, 3, 4].map(l => `<i style="background:color-mix(in oklab, var(--c) ${[28, 52, 76, 100][l - 1]}%, var(--surface))"></i>`).join('')} More</div>
    ${h.type !== 'check' ? `${barChart(days.map(d => ({ d, v: d >= hStart(h, L) ? val(h, d, L) : null, tip: `${niceDate(d)}: ${fmtVal(h, val(h, d, L))}` })), { fmt: v => fmtVal(h, Math.round(v)), target: target(h), label: `${h.name} per day` })}
      <div class="key"><span><i></i>Goal met</span><span><i class="below"></i>Below goal</span><span><i class="goal"></i>Daily goal</span></div>` : ''}
  </article>`;
}

function vHabits() {
  const p = viewP(), hs = habitsOf(p.id), L = buildLogs();
  return `<div class="sec-h"><p class="muted">${p.id === S.meId ? 'Your habits.' : `${esc(p.name)}'s habits.`} Use the arrows to change their order.</p><button class="btn primary" data-act="editHabit">${I.plus} New habit</button></div>
  ${hs.length ? `<div class="list">${hs.map((h, i) => `<div class="li" style="--c:${col(h.color)}">
      <span class="hicon" aria-hidden="true">${esc(h.icon || '•')}</span>
      <div class="grow"><strong>${esc(h.name)}</strong><small class="muted">${h.type === 'check' ? 'Yes or no' : h.type === 'count' ? `${fmtNum(target(h))} ${esc(h.unit || '')}` : fmtHrs(target(h))}, ${repeatLabel({ days: h.days || '0123456' }).toLowerCase()}</small></div>
      <button class="icon-btn" data-act="moveHabit" data-id="${h.id}" data-v="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move ${esc(h.name)} up">${I.up}</button>
      <button class="icon-btn" data-act="moveHabit" data-id="${h.id}" data-v="1" ${i === hs.length - 1 ? 'disabled' : ''} aria-label="Move ${esc(h.name)} down">${I.down}</button>
      <button class="icon-btn" data-act="editHabit" data-id="${h.id}" aria-label="Edit ${esc(h.name)}">${I.edit}</button></div>`).join('')}</div>` : ''}
  <section class="panel"><h2>Ideas to start with</h2>${templateChips()}</section>`;
}

function vSettings() {
  const m = me(), th = S.theme || {};
  const invite = S.mode === 'server' ? `${location.origin}${location.pathname}?api=${encodeURIComponent(S.apiUrl)}` : '';
  return `<div class="grid two">
  <section class="panel"><h2>Your account</h2>
    <div class="row">${avatar(m, true)}<div><strong>${esc(m.name)}</strong><br><small class="muted">${m.role === 'admin' ? 'Admin' : 'Member'}</small></div></div>
    <div class="row wrap"><button class="btn" data-act="editPerson" data-id="${m.id}">Edit profile and PIN</button><button class="btn danger" data-act="logout">Log out</button></div>
  </section>
  <section class="panel"><h2>Appearance</h2>
    <div class="seg-ctl" role="group" aria-label="Light or dark">${[['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => `<button class="${(th.mode || 'system') === v ? 'on' : ''}" data-act="setMode" data-v="${v}" aria-pressed="${(th.mode || 'system') === v}">${l}</button>`).join('')}</div>
    <fieldset><legend>Color theme</legend><div class="themes">${Object.entries(THEMES).map(([k, [l, a, b]]) => `<label class="theme-opt"><input type="radio" name="accent" value="${k}" data-act="setAccent" data-v="${k}" ${(th.accent || 'pine') === k ? 'checked' : ''}><span style="--t1:${a};--t2:${b}"><em></em>${l}</span></label>`).join('')}</div></fieldset>
  </section>
  <section class="panel"><h2>Data and sync</h2>
    ${S.mode === 'server' ? `<dl class="kv"><dt>Stored in</dt><dd>Your Google Sheet</dd><dt>Last sync</dt><dd>${S.lastSync ? new Date(S.lastSync).toLocaleString() : 'Never'}</dd><dt>Waiting to sync</dt><dd>${plural(S.outbox.length, 'change')}</dd>${ui.syncMsg ? `<dt>Last error</dt><dd class="err">${esc(ui.syncMsg)}</dd>` : ''}</dl>
      <div class="row wrap"><button class="btn primary" data-act="syncNow">${I.sync} Sync now</button>${isAdmin() ? `<button class="btn" data-act="copyInvite">Copy invite link</button>` : ''}</div>
      ${isAdmin() ? `<p class="muted small">Send the invite link to family members. It opens Tend already connected to your Sheet, so they only need their name and PIN.</p><input readonly class="mono-in" value="${esc(invite)}" aria-label="Invite link">` : ''}`
    : `<p class="muted">Data is saved in this browser only. To sync across devices, set up a Google Sheet (see the README) and connect it.</p>
      <div class="row wrap"><button class="btn" data-act="exportJson">Download a backup</button><button class="btn danger" data-act="wipeLocal">Erase data on this device</button></div>`}
  </section>
  <section class="panel"><h2>Install Tend</h2>
    <ul class="install"><li><strong>iPhone and iPad:</strong> open in Safari, tap Share, then Add to Home Screen.</li>
    <li><strong>Android:</strong> open in Chrome, tap the menu, then Install app.</li>
    <li><strong>Windows and Mac:</strong> in Chrome or Edge, select the install icon in the address bar.</li>
    <li><strong>TV:</strong> open the link in the TV's browser and move around with the arrow keys and OK.</li></ul>
    ${deferredInstall ? `<button class="btn primary" data-act="install">Install Tend</button>` : ''}
  </section></div>`;
}

/* ================= modals ================= */
let askRes = null;
function modal(title, body) {
  $('#modal').innerHTML = `<div class="overlay" data-act="closeModal"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="sheet-h"><h2>${esc(title)}</h2><button class="icon-btn" data-act="closeModal" aria-label="Close">${I.x}</button></div>${body}</div></div>`;
  setTimeout(() => ($('#modal [autofocus]') || $('#modal .sheet input, #modal .sheet button'))?.focus(), 40);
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
const colorPick = (name, cur) => {
  const curHex = Object.keys(SWATCH).includes(LEGACY[String(cur).toLowerCase()]) ? SWATCH[LEGACY[String(cur).toLowerCase()]] : cur;
  return `<div class="swatches" role="radiogroup" aria-label="Color">${Object.entries(SWATCH).map(([k, c], i) => `<label class="sw" style="--c:var(--${k})"><input type="radio" name="${name}" value="${c}" ${c === curHex ? 'checked' : ''} aria-label="Color ${i + 1}"><span></span></label>`).join('')}</div>`;
};
const dayPick = days => `<div class="days" role="group" aria-label="Days">${DAYS.map((d, i) => `<label class="dayt"><input type="checkbox" name="days" value="${i}" ${days.includes(String(i)) ? 'checked' : ''} aria-label="${d}"><span aria-hidden="true">${DAYS1[i]}</span></label>`).join('')}</div>`;

function habitModal(h, tpl) {
  const isNew = !h;
  h = h || { name: '', icon: '✅', type: 'check', target: 1, unit: '', days: '0123456', color: COLORS[habitsOf(viewP().id).length % COLORS.length], ...(tpl || {}) };
  modal(isNew ? 'New habit' : 'Edit habit', `<form data-form="habit" data-type="${h.type}" data-id="${isNew ? '' : h.id}">
    <div class="row"><label class="emoji">Icon<input name="icon" value="${esc(h.icon)}" maxlength="4"></label><label class="grow">Name<input name="name" required maxlength="60" value="${esc(h.name)}" placeholder="Drink water" autofocus></label></div>
    <div class="emojis">${EMOJI.map(e => `<button type="button" class="emo" data-act="pickEmoji" data-v="${e}" aria-label="Use ${e}">${e}</button>`).join('')}</div>
    <fieldset><legend>How do you track it?</legend><div class="seg-ctl">
      ${[['check', 'Yes or no'], ['count', 'Amount'], ['duration', 'Time']].map(([v, l]) => `<label><input type="radio" name="type" value="${v}" ${h.type === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></fieldset>
    <div class="row f-target"><label class="grow">Daily goal<input name="target" type="number" min="1" step="any" value="${esc(h.target)}"></label>
      <label class="grow f-unit">Unit<input name="unit" maxlength="20" value="${esc(h.type === 'duration' ? '' : h.unit)}" placeholder="glasses, pages, steps"></label><span class="f-min muted">minutes</span></div>
    <fieldset><legend>Repeat on</legend>${dayPick(h.days || '0123456')}</fieldset>
    <fieldset><legend>Color</legend>${colorPick('color', h.color)}</fieldset>
    <p class="err" role="alert" hidden></p>
    <div class="row between">${isNew ? '<span></span>' : `<button type="button" class="btn danger" data-act="deleteHabit" data-id="${h.id}">Delete habit</button>`}<button class="btn primary">${isNew ? 'Add habit' : 'Save changes'}</button></div>
  </form>`);
}

function blockModal(b, d, startMin) {
  const isNew = !b;
  const s = startMin ?? Math.min(23 * 60, Math.ceil(nowMin() / 30) * 30);
  b = b || { title: '', category: 'personal', start: fmtMin(s), end: fmtMin(Math.min(s + 60, 1439)), date: d, days: '' };
  const rep = b.date ? 'once' : b.days === '0123456' ? 'daily' : b.days === '12345' ? 'weekdays' : b.days === '06' ? 'weekends' : 'custom';
  const done = !isNew && isChecked(b, d);
  const ck = catKey(b);
  modal(isNew ? 'New activity' : 'Edit activity', `<form data-form="block" data-id="${isNew ? '' : b.id}" data-d="${d}" data-rep="${rep}">
    <label>What are you doing?<input name="title" required maxlength="60" value="${esc(b.title)}" placeholder="Morning run" autofocus></label>
    <fieldset><legend>Category</legend><div class="cats">${Object.entries(CATS).map(([k, [l]]) => `<label class="cat" style="--c:${catVar(k)}"><input type="radio" name="category" value="${k}" ${ck === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></fieldset>
    <div class="row"><label class="grow">Starts<input name="start" type="time" required value="${esc(b.start)}"></label><label class="grow">Ends<input name="end" type="time" required value="${esc(b.end)}"></label></div>
    <p class="muted small">An end time earlier than the start, like sleep from 22:30 to 06:30, runs into the next morning.</p>
    <label>Repeat<select name="repeat">${[['once', `Only ${niceDate(d).toLowerCase() === 'today' ? 'today' : niceDate(d)}`], ['daily', 'Every day'], ['weekdays', 'Weekdays (Mon–Fri)'], ['weekends', 'Weekends'], ['custom', 'Choose days']].map(([v, l]) => `<option value="${v}" ${rep === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <fieldset class="f-days"><legend>Days</legend>${dayPick(b.days || String(parseYmd(d).getDay()))}</fieldset>
    <label>Note<input name="note" maxlength="200" value="${esc(b.note || '')}" placeholder="Optional"></label>
    ${isNew ? '' : `<label class="check"><input type="checkbox" name="done" ${done ? 'checked' : ''}> Done on ${niceDate(d).toLowerCase() === 'today' ? 'today' : niceDate(d)}</label>`}
    <p class="err" role="alert" hidden></p>
    <div class="row between">${isNew ? '<span></span>' : `<button type="button" class="btn danger" data-act="deleteBlock" data-id="${b.id}" data-d="${d}">Delete</button>`}<button class="btn primary">${isNew ? 'Add activity' : 'Save changes'}</button></div>
  </form>`);
}

function personModal(p) {
  const isNew = !p, self = p && p.id === S.meId;
  p = p || { name: '', role: 'member', color: COLORS[people().length % COLORS.length] };
  modal(isNew ? 'Add person' : self ? 'Your profile' : `Edit ${p.name}`, `<form data-form="person" data-id="${isNew ? '' : p.id}">
    <label>Name<input name="name" required maxlength="40" value="${esc(p.name)}" autofocus></label>
    <label>${isNew ? 'PIN' : 'New PIN'}<input name="pin" type="password" ${isNew ? 'required' : ''} minlength="4" autocomplete="new-password" placeholder="${isNew ? 'At least 4 characters' : 'Leave empty to keep the current PIN'}"></label>
    ${isAdmin() ? `<label>Role<select name="role"><option value="member" ${p.role === 'member' ? 'selected' : ''}>Member: sees only their own day</option><option value="admin" ${p.role === 'admin' ? 'selected' : ''}>Admin: manages everyone</option></select></label>` : ''}
    <fieldset><legend>Color</legend>${colorPick('color', p.color)}</fieldset>
    <p class="err" role="alert" hidden></p>
    <div class="row between">${!isNew && !self && isAdmin() ? `<button type="button" class="btn danger" data-act="deletePerson" data-id="${p.id}">Remove person</button>` : '<span></span>'}<button class="btn primary">${isNew ? 'Add person' : 'Save changes'}</button></div>
  </form>`);
}

/* ================= motion helpers ================= */
function withVT(fn) {
  if (!document.startViewTransition || reduced()) return fn();
  const vt = document.startViewTransition(fn);
  // a newer transition can interrupt this one; that's expected, not an error
  for (const p of [vt.ready, vt.finished, vt.updateCallbackDone]) p?.catch(() => {});
}
/** Burst of leaves from a control when a goal is reached. */
function burst(rect, color) {
  if (!rect || reduced()) return;
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
  const colors = [color, 'var(--sun)', 'var(--brand)'];
  for (let i = 0; i < 14; i++) {
    const s = document.createElement('i');
    s.className = 'spark';
    s.style.cssText = `left:${cx}px;top:${cy}px;--c:${colors[i % 3]}`;
    document.body.append(s);
    const a = (i / 14) * Math.PI * 2 + Math.random() * .4, dist = 40 + Math.random() * 46;
    s.animate([
      { transform: 'translate(-50%,-50%) rotate(0deg) scale(.4)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * dist}px), calc(-50% + ${Math.sin(a) * dist}px)) rotate(${200 + Math.random() * 200}deg) scale(1)`, opacity: 1, offset: .6 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * dist * 1.2}px), calc(-50% + ${Math.sin(a) * dist * 1.2 + 24}px)) rotate(420deg) scale(.6)`, opacity: 0 },
    ], { duration: 820 + Math.random() * 260, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => s.remove();
  }
}

/* ================= actions ================= */
function setDate(v) { ui.date = v ? addDays(ui.date, v) : today(); }
const ACTIONS = {
  authStep: el => { ui.auth = el.dataset.v; ui.authErr = ''; withVT(render); },
  useLocal: () => { S.mode = 'local'; save(); ui.auth = live(S.persons).some(p => p.role === 'admin') ? 'login' : 'createAdmin'; withVT(render); },
  resetMode: () => { const keep = { theme: S.theme, ...(S.mode === 'local' ? { persons: S.persons, habits: S.habits, logs: S.logs, schedule: S.schedule, checks: S.checks } : {}) }; Object.assign(S, defaults(), keep); S.mode = null; save(); ui.auth = ''; ui.authErr = ''; withVT(render); },
  pickName: el => { $('input[name=name]').value = el.dataset.v; $('input[name=pin]').focus(); },
  logout: async () => {
    if (S.outbox.length && (await ask('Log out?', `${plural(S.outbox.length, 'change')} haven't synced yet and will be lost.`, [['Cancel', ''], ['Log out anyway', 'ok', 'danger']])) !== 'ok') return;
    logout();
  },
  syncNow: () => { if (S.mode === 'server') { syncNow(); toast('Syncing'); } },
  switchPerson: () => {
    if (!isAdmin()) return;
    modal('Show the day for', `<div class="list">${people().map(p => `<button class="li btnli" data-act="viewPerson" data-id="${p.id}">${avatar(p)}<span class="grow">${esc(p.name)}${p.id === S.meId ? ' (you)' : ''}</span>${p.id === viewP().id ? I.tick : ''}</button>`).join('')}</div>
      <button class="btn block" data-act="editPerson">${I.plus} Add person</button>`);
  },
  viewPerson: el => { S.viewPersonId = el.dataset.id; save(); closeModal(); if (route() === 'family') location.hash = 'today'; else withVT(render); },
  editPerson: el => personModal(el.dataset.id ? S.persons.find(p => p.id === el.dataset.id) : null),
  deletePerson: async el => {
    const p = S.persons.find(x => x.id === el.dataset.id);
    if ((await ask(`Remove ${p.name}?`, 'They will no longer be able to log in. Their history stays in the Sheet.', [['Cancel', ''], ['Remove person', 'ok', 'danger']])) !== 'ok') return;
    try { await deletePerson(p.id); toast(`Removed ${p.name}`); render(); } catch (e) { toast(e.message); }
  },
  shiftDate: el => withVT(() => { setDate(+el.dataset.v); render(); }),
  shiftPlan: el => withVT(() => { const v = +el.dataset.v; ui.planDate = v ? addDays(ui.planDate, v) : today(); render(); }),
  planFromToday: () => { ui.planDate = ui.date; },
  setRange: el => withVT(() => { ui.range = +el.dataset.v; render(); }),
  toggleHabit: el => {
    const h = S.habits.find(x => x.id === el.dataset.id), L = buildLogs(), was = isDone(h, ui.date, L), rect = el.getBoundingClientRect();
    setVal(h, ui.date, was ? 0 : 1);
    ui.just = was ? null : h.id; render(); ui.just = null;
    if (!was) { burst(rect, col(h.color)); navigator.vibrate?.(12); }
  },
  stepHabit: el => {
    const h = S.habits.find(x => x.id === el.dataset.id), L = buildLogs(), rect = el.getBoundingClientRect();
    const before = val(h, ui.date, L), after = Math.max(0, before + stepOf(h) * +el.dataset.v);
    setVal(h, ui.date, after);
    ui.just = h.id; render(); ui.just = null;
    if (before < target(h) && after >= target(h)) { burst(rect, col(h.color)); navigator.vibrate?.(12); toast(`${h.name}: goal reached`); }
  },
  enterValue: el => {
    const h = S.habits.find(x => x.id === el.dataset.id), v = val(h, ui.date, buildLogs());
    modal(h.name, `<form data-form="value" data-id="${h.id}"><label>${h.type === 'duration' ? 'Minutes' : esc(h.unit) || 'Amount'} on ${niceDate(ui.date).toLowerCase() === 'today' ? 'today' : niceDate(ui.date)}<input name="v" type="number" min="0" step="any" inputmode="decimal" value="${v}" autofocus></label>
      <div class="row end"><button class="btn primary">Save</button></div></form>`);
  },
  editHabit: el => habitModal(el.dataset.id ? S.habits.find(h => h.id === el.dataset.id) : null),
  useTemplate: el => habitModal(null, TEMPLATES[+el.dataset.v]),
  pickEmoji: el => { $('#modal input[name=icon]').value = el.dataset.v; },
  deleteHabit: async el => {
    const h = S.habits.find(x => x.id === el.dataset.id);
    if ((await ask(`Delete ${h.name}?`, 'The habit disappears from every screen. Past entries stay in the Sheet.', [['Cancel', ''], ['Delete habit', 'ok', 'danger']])) !== 'ok') return;
    remove('habits', h.id); render(); toast(`Deleted ${h.name}`);
  },
  moveHabit: el => {
    const hs = habitsOf(viewP().id), i = hs.findIndex(h => h.id === el.dataset.id), j = i + +el.dataset.v;
    if (j < 0 || j >= hs.length) return;
    [hs[i], hs[j]] = [hs[j], hs[i]];
    hs.forEach((h, k) => { if (Number(h.sort) !== k) put('habits', { ...h, sort: String(k) }); });
    withVT(render);
  },
  newBlock: () => blockModal(null, ui.planDate),
  editBlock: el => blockModal(S.schedule.find(b => b.id === el.dataset.id), el.dataset.d || ui.planDate),
  tlClick: (el, e) => {
    if (e.target !== el && !e.target.classList.contains('hr')) return;
    const y = e.clientY - el.getBoundingClientRect().top;
    blockModal(null, ui.planDate, Math.max(0, Math.min(23 * 60 + 30, Math.floor(y / HP * 2) * 30)));
  },
  toggleCheck: el => {
    const b = S.schedule.find(x => x.id === el.dataset.id), d = el.dataset.d, was = isChecked(b, d), rect = el.getBoundingClientRect();
    put('checks', { id: checkId(b, d), person_id: b.person_id, schedule_id: b.id, date: d, done: was ? '' : '1' });
    render();
    if (!was) burst(rect, blockColor(b));
  },
  deleteBlock: async el => {
    const b = S.schedule.find(x => x.id === el.dataset.id), d = el.dataset.d;
    let v = 'all';
    if (!b.date) v = await ask('Delete a repeating activity', `${b.title} repeats: ${repeatLabel(b).toLowerCase()}.`, [['Cancel', ''], [`Only ${niceDate(d).toLowerCase() === 'today' ? 'today' : niceDate(d)}`, 'one'], ['Every day it repeats', 'all', 'danger']]);
    else if ((await ask(`Delete ${b.title}?`, 'This removes it from the plan.', [['Cancel', ''], ['Delete', 'all', 'danger']])) !== 'all') v = '';
    if (v === 'one') put('schedule', { ...b, skip: [...(b.skip || '').split(',').filter(Boolean), d].join(',') });
    else if (v === 'all') remove('schedule', b.id);
    else return;
    closeModal(); render();
  },
  askAns: el => { const r = askRes; askRes = null; closeModal(); r && r(el.dataset.v); },
  closeModal: (el, e) => { if (el.classList.contains('overlay') && e.target !== el) return; closeModal(); },
  setMode: el => { S.theme = { ...S.theme, mode: el.dataset.v }; save(); withVT(() => { applyTheme(); render(); }); },
  setAccent: el => { S.theme = { ...S.theme, accent: el.dataset.v }; save(); withVT(() => { applyTheme(); render(); }); },
  copyInvite: async () => {
    const link = `${location.origin}${location.pathname}?api=${encodeURIComponent(S.apiUrl)}`;
    try { await navigator.clipboard.writeText(link); toast('Invite link copied'); } catch { toast('Copy failed. Select the link and copy it.'); }
  },
  exportJson: () => {
    const blob = new Blob([JSON.stringify({ persons: S.persons.map(({ pin_salt, pin_hash, ...p }) => p), habits: S.habits, logs: S.logs, schedule: S.schedule, checks: S.checks }, null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `tend-backup-${today()}.json` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  wipeLocal: async () => {
    if ((await ask('Erase everything on this device?', 'Every person, habit and plan saved in this browser will be deleted.', [['Cancel', ''], ['Erase data', 'ok', 'danger']])) !== 'ok') return;
    Object.assign(S, defaults(), { theme: S.theme }); save(); ui.auth = ''; render();
  },
  install: async () => { if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; render(); } },
};

function formErr(f, msg) { const p = $('.err', f); if (p) { p.textContent = msg; p.hidden = !msg; } else { ui.authErr = msg; render(); } }
const FORMS = {
  connect: async (f, v) => {
    const url = v.url.trim();
    if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) throw new Error('That isn\'t an Apps Script Web App URL. It should start with https://script.google.com/');
    S.apiUrl = url;
    const r = await api('status');
    S.mode = 'server'; save();
    ui.auth = r.hasAdmin ? 'login' : 'createAdmin';
    ui.authErr = ''; withVT(render);
  },
  createAdmin: async (f, v) => {
    if (v.pin !== v.pin2) throw new Error('The two PINs are different. Type the same PIN twice.');
    await createAdmin(v.name.trim(), v.pin);
    ui.authErr = ''; location.hash = 'today'; withVT(render);
  },
  login: async (f, v) => { await login(v.name.trim(), v.pin); ui.authErr = ''; location.hash = isAdmin() && people().length > 1 ? 'family' : 'today'; withVT(render); },
  value: (f, v) => {
    const h = S.habits.find(x => x.id === f.dataset.id), before = val(h, ui.date, buildLogs()), after = Number(v.v) || 0;
    setVal(h, ui.date, after); closeModal(); ui.just = h.id; render(); ui.just = null;
    if (before < target(h) && after >= target(h)) toast(`${h.name}: goal reached`);
  },
  habit: (f, v, fd) => {
    const id = f.dataset.id, cur = id ? S.habits.find(h => h.id === id) : null;
    const days = fd.getAll('days').join('');
    if (!days) throw new Error('Choose at least one day.');
    const type = v.type;
    put('habits', {
      ...(cur || { id: uid(), person_id: viewP().id, created_at: nowIso(), sort: String(habitsOf(viewP().id).length) }),
      name: v.name.trim(), icon: v.icon.trim() || '•', type,
      target: type === 'check' ? '1' : String(Math.max(1, Number(v.target) || 1)),
      unit: type === 'duration' ? 'min' : type === 'count' ? v.unit.trim() : '',
      days, color: v.color || COLORS[0],
    });
    closeModal(); render(); toast(cur ? 'Changes saved' : `Added ${v.name.trim()}`);
  },
  block: (f, v, fd) => {
    const id = f.dataset.id, d = f.dataset.d, cur = id ? S.schedule.find(b => b.id === id) : null;
    if (v.start === v.end) throw new Error('Start and end are the same time. Change one of them.');
    const days = { once: '', daily: '0123456', weekdays: '12345', weekends: '06', custom: fd.getAll('days').join('') }[v.repeat];
    if (v.repeat === 'custom' && !days) throw new Error('Choose at least one day.');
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
    closeModal(); toast(id ? 'Changes saved' : `Added ${p.name}. Send them the invite link from Settings.`); render();
  },
};

/* ================= theme ================= */
const darkMQ = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const t = S.theme || {}, r = document.documentElement;
  r.dataset.scheme = t.mode === 'dark' || (t.mode !== 'light' && darkMQ.matches) ? 'dark' : 'light';
  r.dataset.accent = THEMES[t.accent] ? t.accent : 'pine';
  const meta = $('meta[name=theme-color]');
  if (meta) meta.content = getComputedStyle(r).getPropertyValue('--paper').trim();
}
darkMQ.addEventListener?.('change', () => { applyTheme(); render(); });

/* ================= rendering & events ================= */
function render() {
  const app = $('#app');
  const focusKey = keyOf(document.activeElement);
  const scroll = $('#tlwrap')?.scrollTop;
  const prev = new Map($$('[data-k]').map(e => [e.dataset.k, parseFloat(e.style.getPropertyValue('--p'))]));
  if (!S.mode) app.innerHTML = ui.auth === 'connect' ? vConnect() : vWelcome();
  else if (!me()) app.innerHTML = ui.auth === 'createAdmin' ? vCreateAdmin() : vLogin();
  else app.innerHTML = shell(route());
  document.title = me() ? `${ROUTES[route()][0]}, Tend` : 'Tend';
  const tl = $('#tlwrap');
  if (tl) tl.scrollTop = scroll ?? Math.max(0, (ui.planDate === today() ? nowMin() / 60 - 2 : 6) * HP);
  if (focusKey) { const el = $$('[data-act]').find(x => keyOf(x) === focusKey); el?.focus({ preventScroll: true }); }
  // morph progress values that changed (bars, rings) instead of jumping
  if (!reduced()) for (const e of $$('[data-k]')) {
    const o = prev.get(e.dataset.k), n = parseFloat(e.style.getPropertyValue('--p'));
    if (o != null && !isNaN(o) && Math.abs(o - n) > .001) e.animate([{ '--p': o }, { '--p': n }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
}
/** Background re-render that never clobbers typing or the intro animation. */
function renderSoft() {
  const a = document.activeElement;
  if (a && /INPUT|SELECT|TEXTAREA/.test(a.tagName) && $('#app').contains(a)) return;
  if (Date.now() < ui.introUntil) { setTimeout(renderSoft, ui.introUntil - Date.now() + 50); return; }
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
window.addEventListener('hashchange', () => withVT(() => { render(); window.scrollTo(0, 0); }));

/* chart & dial tooltips (hover, focus, tap) */
let tipFor = null;
function showTip(el, x, y) {
  const t = $('#tip'); if (!t) return;
  tipFor = el; t.textContent = el.dataset.tip;
  const w = t.offsetWidth / 2 + 8;
  t.style.left = Math.min(innerWidth - w, Math.max(w, x)) + 'px';
  t.style.top = Math.max(40, y) + 'px';
  t.classList.add('on');
}
function hideTip() { tipFor = null; $('#tip')?.classList.remove('on'); }
document.addEventListener('pointermove', e => {
  const el = e.target.closest?.('[data-tip]');
  if (el) showTip(el, e.clientX, e.clientY); else if (tipFor) hideTip();
});
document.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { const el = e.target.closest?.('[data-tip]'); if (el) { showTip(el, e.clientX, e.clientY); setTimeout(hideTip, 1800); } } });
document.addEventListener('focusin', e => { const el = e.target.closest?.('[data-tip]'); if (el) { const r = el.getBoundingClientRect(); showTip(el, r.left + r.width / 2, r.top); } });
document.addEventListener('focusout', hideTip);
addEventListener('scroll', hideTip, { passive: true });

let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600);
}

let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });

/* ================= start ================= */
(async function init() {
  applyTheme();
  const params = new URLSearchParams(location.search);
  const invite = params.get('api');
  if (invite) {
    history.replaceState(null, '', location.pathname + location.hash);
    if (!S.token && /^https:\/\/script\.google/.test(invite)) { Object.assign(S, defaults(), { mode: 'server', apiUrl: invite, theme: S.theme }); save(); }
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
    if (ui.date === addDays(today(), -1)) ui.date = today();
    syncNow();
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
