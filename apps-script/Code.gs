/**
 * Habit Tracker — Google Apps Script backend.
 *
 * The Google Sheet this script is attached to is the database. Deploy it as a
 * Web App (Execute as: Me, Who has access: Anyone) and paste the /exec URL into
 * the app. See README.md for step-by-step instructions.
 *
 * Tabs (created automatically): Persons, Habits, Logs, Schedule, Checks.
 */

const VERSION = 2;
const TOKEN_DAYS = 90;          // how long a device stays logged in
const MAX_FAILED_LOGINS = 5;    // per name, then locked for 5 minutes
const MAX_CELL = 500;           // max characters stored per cell

const TABLES = {
  Persons:  ['id', 'name', 'role', 'color', 'pin_salt', 'pin_hash', 'created_at', 'updated_at', 'deleted'],
  Habits:   ['id', 'person_id', 'name', 'icon', 'type', 'target', 'unit', 'days', 'color', 'sort', 'created_at', 'updated_at', 'deleted', 'remind'],
  Logs:     ['id', 'person_id', 'habit_id', 'date', 'value', 'updated_at', 'deleted'],
  Schedule: ['id', 'person_id', 'title', 'category', 'color', 'start', 'end', 'date', 'days', 'start_date', 'skip', 'note', 'updated_at', 'deleted', 'habit_id', 'remind'],
  Checks:   ['id', 'person_id', 'schedule_id', 'date', 'done', 'updated_at', 'deleted'],
};
const SYNC_TABLES = ['Habits', 'Logs', 'Schedule', 'Checks'];
const CLIENT_KEY = { Habits: 'habits', Logs: 'logs', Schedule: 'schedule', Checks: 'checks' };

/* ------------------------------------------------------------------ */
/* HTTP entry points                                                   */
/* ------------------------------------------------------------------ */

function doGet() {
  return out_({ ok: true, app: 'habit-tracker', version: VERSION });
}

function doPost(e) {
  let res;
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    res = route_(req);
  } catch (err) {
    res = { ok: false, error: String((err && err.message) || err) };
  }
  return out_(res);
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function route_(req) {
  const action = req.action;
  if (action === 'status') return { ok: true, version: VERSION, hasAdmin: hasAdmin_() };
  if (action === 'setup') return withLock_(() => setup_(req));
  if (action === 'login') return login_(req);

  const me = auth_(req.token);
  switch (action) {
    case 'pull': return pull_(me);
    case 'sync': return withLock_(() => sync_(me, req.ops || []));
    case 'savePerson': return withLock_(() => savePerson_(me, req.person || {}));
    case 'deletePerson': return withLock_(() => deletePerson_(me, req.id));
  }
  throw new Error('Unknown action: ' + action);
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { return fn(); } finally { lock.releaseLock(); }
}

/** Run this once from the editor (optional) to create all tabs. */
function initSheets() {
  Object.keys(TABLES).forEach(name => sheet_(name));
}

/* ------------------------------------------------------------------ */
/* Accounts                                                            */
/* ------------------------------------------------------------------ */

function hasAdmin_() {
  return new Table_('Persons').live().some(p => p.role === 'admin');
}

function setup_(req) {
  initSheets();
  const P = new Table_('Persons');
  if (P.live().some(p => p.role === 'admin')) throw new Error('An admin already exists. Please log in.');
  const now = new Date().toISOString();
  const person = { id: Utilities.getUuid(), name: cleanName_(req.name), role: 'admin', color: req.color || '#6366f1', created_at: now, updated_at: now, deleted: '' };
  setPin_(person, req.pin);
  P.upsert(person, true);
  return { ok: true, token: makeToken_(person), person: public_(person) };
}

function login_(req) {
  const name = cleanName_(req.name);
  const cache = CacheService.getScriptCache();
  const failKey = 'fail_' + name.toLowerCase();
  const fails = Number(cache.get(failKey) || 0);
  if (fails >= MAX_FAILED_LOGINS) throw new Error('Too many wrong attempts. Try again in 5 minutes.');

  const P = new Table_('Persons');
  const person = P.live().filter(p => p.name.toLowerCase() === name.toLowerCase())[0];
  if (!person || hash_(person.pin_salt, String(req.pin || '')) !== person.pin_hash) {
    cache.put(failKey, String(fails + 1), 300);
    throw new Error('Wrong name or PIN');
  }
  cache.remove(failKey);
  return { ok: true, token: makeToken_(person), person: public_(person) };
}

function savePerson_(me, p) {
  const P = new Table_('Persons');
  const admin = me.role === 'admin';
  const now = new Date().toISOString();
  let cur = p.id ? P.get(p.id) : null;
  if (cur && cur.deleted === '1') cur = null;

  if (!admin && (!cur || cur.id !== me.id)) throw new Error('Only an admin can do that');
  if (!cur) {
    if (!p.pin) throw new Error('A PIN is required for a new person');
    cur = { id: Utilities.getUuid(), role: 'member', color: '#0ea5e9', created_at: now, deleted: '' };
  } else {
    cur = Object.assign({}, cur);
  }

  if (p.name != null) {
    const name = cleanName_(p.name);
    const clash = P.live().some(x => x.id !== cur.id && x.name.toLowerCase() === name.toLowerCase());
    if (clash) throw new Error('Someone with that name already exists');
    cur.name = name;
  }
  if (p.color) cur.color = String(p.color).slice(0, 20);
  if (admin && p.role && p.role !== cur.role) {
    if (p.role !== 'admin' && p.role !== 'member') throw new Error('Invalid role');
    const admins = P.live().filter(x => x.role === 'admin');
    if (cur.role === 'admin' && admins.length <= 1) throw new Error('There must be at least one admin');
    cur.role = p.role;
  }
  if (p.pin) setPin_(cur, p.pin);
  cur.updated_at = now;
  P.upsert(cur, true);

  const res = { ok: true, person: public_(cur) };
  if (cur.id === me.id) res.token = makeToken_(cur); // PIN change invalidates old tokens
  return res;
}

function deletePerson_(me, id) {
  if (me.role !== 'admin') throw new Error('Only an admin can do that');
  if (id === me.id) throw new Error('You cannot delete yourself');
  const P = new Table_('Persons');
  const cur = P.get(id);
  if (!cur) return { ok: true };
  P.upsert(Object.assign({}, cur, { deleted: '1', updated_at: new Date().toISOString() }), true);
  return { ok: true };
}

function cleanName_(name) {
  const n = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  if (!n) throw new Error('Name is required');
  return n;
}

function setPin_(person, pin) {
  pin = String(pin || '');
  if (pin.length < 4 || pin.length > 20) throw new Error('PIN must be 4–20 characters');
  person.pin_salt = Utilities.getUuid();
  person.pin_hash = hash_(person.pin_salt, pin);
}

function hash_(salt, pin) {
  let h = salt + ':' + pin;
  for (let i = 0; i < 200; i++) {
    h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + salt, Utilities.Charset.UTF_8));
  }
  return h;
}

function public_(p) {
  return { id: p.id, name: p.name, role: p.role, color: p.color, created_at: p.created_at, updated_at: p.updated_at };
}

/* ------------------------------------------------------------------ */
/* Tokens (stateless, HMAC-signed)                                     */
/* ------------------------------------------------------------------ */

function secret_() {
  const props = PropertiesService.getScriptProperties();
  let s = props.getProperty('TOKEN_SECRET');
  if (!s) {
    s = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('TOKEN_SECRET', s);
  }
  return s;
}

function sign_(payload, pinHash) {
  const sig = Utilities.computeHmacSha256Signature(payload + '|' + pinHash, secret_());
  return Utilities.base64EncodeWebSafe(sig).replace(/=+$/, '');
}

function makeToken_(person) {
  const payload = person.id + '.' + (Date.now() + TOKEN_DAYS * 864e5);
  return payload + '.' + sign_(payload, person.pin_hash);
}

function auth_(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new Error('auth');
  const id = parts[0], exp = parts[1], sig = parts[2];
  if (Number(exp) < Date.now()) throw new Error('auth');
  const person = new Table_('Persons').get(id);
  if (!person || person.deleted === '1') throw new Error('auth');
  if (sign_(id + '.' + exp, person.pin_hash) !== sig) throw new Error('auth');
  return person;
}

/* ------------------------------------------------------------------ */
/* Data                                                                */
/* ------------------------------------------------------------------ */

function canAccess_(me, personId) {
  return me.role === 'admin' || personId === me.id;
}

/** Everything the logged-in person may see. Admins get everyone's data. */
function pull_(me) {
  const res = { ok: true, version: VERSION, me: public_(me) };
  const persons = new Table_('Persons').live();
  res.persons = persons.filter(p => canAccess_(me, p.id)).map(public_);
  SYNC_TABLES.forEach(t => {
    res[CLIENT_KEY[t]] = new Table_(t).live().filter(r => canAccess_(me, r.person_id));
  });
  return res;
}

/** Apply a batch of upserts from a device. Newer updated_at wins. */
function sync_(me, ops) {
  const tables = {};
  let applied = 0, rejected = 0;
  ops.forEach(op => {
    const t = op && op.table;
    const row = (op && op.row) || {};
    if (SYNC_TABLES.indexOf(t) < 0 || !row.id || !row.person_id) { rejected++; return; }
    if (!canAccess_(me, String(row.person_id))) { rejected++; return; }
    const T = tables[t] || (tables[t] = new Table_(t));
    const cur = T.get(String(row.id));
    if (cur && !canAccess_(me, cur.person_id)) { rejected++; return; }
    const clean = {};
    TABLES[t].forEach(c => { if (row[c] !== undefined && row[c] !== null) clean[c] = String(row[c]).slice(0, MAX_CELL); });
    if (T.upsert(clean)) applied++;
  });
  return { ok: true, applied: applied, rejected: rejected };
}

/* ------------------------------------------------------------------ */
/* Sheet helpers                                                       */
/* ------------------------------------------------------------------ */

function sheet_(name) {
  const cols = TABLES[name];
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  const header = sh.getLastRow() > 0 ? sh.getRange(1, 1, 1, cols.length).getValues()[0] : [];
  if (header.join('|') !== cols.join('|')) {
    // Plain-text format stops Sheets turning dates/times into Date objects.
    sh.getRange(1, 1, sh.getMaxRows(), cols.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function cell_(v, col) {
  if (v instanceof Date) {
    const tz = Session.getScriptTimeZone();
    if (col === 'date' || col === 'start_date') return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
    if (col === 'start' || col === 'end') return Utilities.formatDate(v, tz, 'HH:mm');
    return v.toISOString();
  }
  return v === undefined || v === null ? '' : String(v);
}

class Table_ {
  constructor(name) {
    this.cols = TABLES[name];
    this.sh = sheet_(name);
    const last = this.sh.getLastRow();
    const values = last > 1 ? this.sh.getRange(2, 1, last - 1, this.cols.length).getValues() : [];
    this.rows = values.map(r => this.obj_(r));
    this.idx = {};
    this.rows.forEach((o, i) => { if (o.id) this.idx[o.id] = i; });
  }
  obj_(r) {
    const o = {};
    this.cols.forEach((c, i) => { o[c] = cell_(r[i], c); });
    return o;
  }
  get(id) {
    const i = this.idx[id];
    return i === undefined ? null : this.rows[i];
  }
  live() {
    return this.rows.filter(o => o.id && o.deleted !== '1');
  }
  /** Insert or update by id. Skips stale writes unless force is true. */
  upsert(o, force) {
    const i = this.idx[o.id];
    const cur = i === undefined ? null : this.rows[i];
    if (cur && !force && String(cur.updated_at) > String(o.updated_at || '')) return false;
    const merged = Object.assign({}, cur || {}, o);
    const row = this.cols.map(c => (merged[c] === undefined || merged[c] === null ? '' : String(merged[c])));
    const r = i === undefined ? this.rows.length + 2 : i + 2;
    this.sh.getRange(r, 1, 1, row.length).setNumberFormat('@').setValues([row]);
    if (i === undefined) {
      this.idx[o.id] = this.rows.length;
      this.rows.push(this.obj_(row));
    } else {
      this.rows[i] = this.obj_(row);
    }
    return true;
  }
}
