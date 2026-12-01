const assert = require('assert');
const { makeContext } = require('./mock-server');
const { call, sheets } = makeContext();
const ok = r => { assert.strictEqual(r.ok, true, JSON.stringify(r)); return r; };
const fail = (r, msg) => { assert.strictEqual(r.ok, false); if (msg) assert.match(r.error, msg); return r; };

assert.strictEqual(ok(call({ action: 'status' })).hasAdmin, false);
const a = ok(call({ action: 'setup', name: 'Mom', pin: '1234' }));
assert.strictEqual(a.person.role, 'admin');
assert(!('pin_hash' in a.person));
fail(call({ action: 'setup', name: 'X', pin: '1234' }), /already exists/);
fail(call({ action: 'login', name: 'mom', pin: '9999' }), /Wrong/);
const login = ok(call({ action: 'login', name: 'mom', pin: '1234' }));
const T = login.token;
fail(call({ action: 'pull', token: 'bad.1.2' }), /^auth$/);

// admin adds a member
const kid = ok(call({ action: 'savePerson', token: T, person: { name: 'Sam', pin: '5555' } })).person;
assert.strictEqual(kid.role, 'member');
fail(call({ action: 'savePerson', token: T, person: { name: 'sam', pin: '5555' } }), /already exists/);
const K = ok(call({ action: 'login', name: 'Sam', pin: '5555' })).token;

// sync data
const now = new Date().toISOString();
ok(call({ action: 'sync', token: T, ops: [
  { table: 'Habits', row: { id: 'h1', person_id: a.person.id, name: 'Water', type: 'count', target: '8', days: '0123456', updated_at: now } },
  { table: 'Habits', row: { id: 'h2', person_id: kid.id, name: 'Read', type: 'duration', target: '30', updated_at: now } },
  { table: 'Logs', row: { id: 'h1|2026-12-01', person_id: a.person.id, habit_id: 'h1', date: '2026-12-01', value: '3', updated_at: now } },
] }));
// member cannot write admin's data
const r = ok(call({ action: 'sync', token: K, ops: [{ table: 'Habits', row: { id: 'h1', person_id: kid.id, name: 'hijack', updated_at: now + 'z' } }, { table: 'Persons', row: { id: 'x', person_id: kid.id } }] }));
assert.strictEqual(r.rejected, 2);
// stale write ignored
ok(call({ action: 'sync', token: T, ops: [{ table: 'Logs', row: { id: 'h1|2026-12-01', person_id: a.person.id, habit_id: 'h1', date: '2026-12-01', value: '1', updated_at: '2000-01-01' } }] }));

const pa = ok(call({ action: 'pull', token: T }));
assert.strictEqual(pa.persons.length, 2); assert.strictEqual(pa.habits.length, 2);
assert.strictEqual(pa.logs[0].value, '3');
assert.strictEqual(pa.habits.find(h => h.id === 'h1').name, 'Water');
const pk = ok(call({ action: 'pull', token: K }));
assert.strictEqual(pk.persons.length, 1); assert.deepStrictEqual(pk.habits.map(h => h.id), ['h2']);

// member can't change role or others; PIN change invalidates old token
fail(call({ action: 'savePerson', token: K, person: { id: a.person.id, name: 'Hax' } }), /admin/);
const k2 = ok(call({ action: 'savePerson', token: K, person: { id: kid.id, pin: '7777', role: 'admin' } }));
assert.strictEqual(k2.person.role, 'member');
fail(call({ action: 'pull', token: K }), /^auth$/);
ok(call({ action: 'pull', token: k2.token }));
// last admin protected, delete member
fail(call({ action: 'savePerson', token: T, person: { id: a.person.id, role: 'member' } }), /at least one admin/);
ok(call({ action: 'deletePerson', token: T, id: kid.id }));
fail(call({ action: 'login', name: 'Sam', pin: '7777' }), /Wrong/);
// v2 columns: reminders and habit links survive a round trip
ok(call({ action: 'sync', token: T, ops: [
  { table: 'Habits', row: { id: 'h1', person_id: a.person.id, name: 'Water', type: 'count', target: '8', remind: '08:00,14:00', updated_at: new Date(Date.now() + 5).toISOString() } },
  { table: 'Schedule', row: { id: 's1', person_id: a.person.id, title: 'Gym', start: '18:00', end: '19:00', days: '12345', habit_id: 'h1', remind: '10', updated_at: now } },
] }));
const p2 = ok(call({ action: 'pull', token: T }));
assert.strictEqual(p2.version, 2);
assert.strictEqual(p2.habits.find(h => h.id === 'h1').remind, '08:00,14:00');
assert.deepStrictEqual([p2.schedule[0].habit_id, p2.schedule[0].remind], ['h1', '10']);
// rate limit
for (let i = 0; i < 5; i++) call({ action: 'login', name: 'Mom', pin: '0000' });
fail(call({ action: 'login', name: 'Mom', pin: '1234' }), /Too many/);

assert.deepStrictEqual(Object.keys(sheets).sort(), ['Checks', 'Habits', 'Logs', 'Persons', 'Schedule']);
console.log('backend tests passed');

// upgrading an old Sheet: v1 header gains the new columns at the end, existing rows stay aligned
{
  const { call: call2, sheets: sh2 } = makeContext();
  ok(call2({ action: 'setup', name: 'A', pin: '1234' }));
  const tk = ok(call2({ action: 'login', name: 'A', pin: '1234' })).token;
  const v1 = ['id', 'person_id', 'name', 'icon', 'type', 'target', 'unit', 'days', 'color', 'sort', 'created_at', 'updated_at', 'deleted'];
  const pid = ok(call2({ action: 'pull', token: tk })).me.id;
  const rows = sh2.Habits.rows; rows.length = 0; // replace the tab with a v1-format one
  rows.push(v1, ['old', pid, 'Stretch', '', 'check', '1', '', '0123456', '', '0', '2026-01-01', '2026-01-01', '']);
  const got = ok(call2({ action: 'pull', token: tk })).habits;
  assert.strictEqual(got.length, 1); assert.strictEqual(got[0].name, 'Stretch'); assert.strictEqual(got[0].remind, '');
  assert.strictEqual(sh2.Habits.rows[0].at(-1), 'remind');
  console.log('upgrade test passed');
}
