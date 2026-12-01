// Runs apps-script/Code.gs in Node with fake Google services (in-memory Sheet),
// and serves web/ so the full app can be tested locally: node test/mock-server.js [port]
const vm = require('vm'), fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto');
const root = path.join(__dirname, '..');

function makeContext() {
  const sheets = {};
  const mkSheet = name => {
    const rows = []; // array of arrays
    const sh = {
      name, rows,
      getLastRow: () => { let n = rows.length; while (n && rows[n - 1].every(v => v === '' || v == null)) n--; return n; },
      getMaxRows: () => Math.max(1000, rows.length),
      setFrozenRows() {},
      getRange(r, c, nr = 1, nc = 1) {
        const rg = {
          getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (rows[r - 1 + i] || [])[c - 1 + j] ?? '')),
          setValues(v) { v.forEach((row, i) => { rows[r - 1 + i] = rows[r - 1 + i] || []; row.forEach((x, j) => (rows[r - 1 + i][c - 1 + j] = x)); }); return rg; },
          setNumberFormat: () => rg, setFontWeight: () => rg,
        };
        return rg;
      },
    };
    return sh;
  };
  const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet(n)) };
  const toBytes = buf => [...buf].map(b => (b > 127 ? b - 256 : b));
  const fromBytes = a => Buffer.from(a.map(b => (b < 0 ? b + 256 : b)));
  const props = {}, cache = {};
  const ctx = {
    console, Date, JSON, Math, Object, String, Number, Array,
    SpreadsheetApp: { getActive: () => ss },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, s) => toBytes(crypto.createHash(alg).update(s, 'utf8').digest()),
      computeHmacSha256Signature: (v, k) => toBytes(crypto.createHmac('sha256', k).update(v).digest()),
      base64Encode: a => fromBytes(a).toString('base64'),
      base64EncodeWebSafe: a => fromBytes(a).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      formatDate: (d, tz, f) => f === 'HH:mm' ? d.toTimeString().slice(0, 5) : d.toISOString().slice(0, 10),
    },
    Session: { getScriptTimeZone: () => 'UTC' },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ s, setMimeType() { return this; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => (cache[k] = v), remove: k => delete cache[k] }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => (props[k] = v) }) },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'apps-script/Code.gs'), 'utf8'), ctx, { filename: 'Code.gs' });
  const call = body => JSON.parse(vm.runInContext('doPost', ctx)({ postData: { contents: JSON.stringify(body) } }).s);
  return { call, sheets };
}
module.exports = { makeContext };

if (require.main === module) {
  const { call, sheets } = makeContext();
  const port = +process.argv[2] || 8787;
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
  http.createServer((req, res) => {
    if (req.method === 'POST' && req.url.startsWith('/api')) {
      let b = ''; req.on('data', c => (b += c)); req.on('end', () => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(call(JSON.parse(b)))); });
      return;
    }
    if (req.url === '/__sheets') { res.end(JSON.stringify(Object.fromEntries(Object.entries(sheets).map(([k, v]) => [k, v.rows])), null, 1)); return; }
    const f = path.join(root, 'web', decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
    fs.readFile(f, (e, d) => { if (e) { res.statusCode = 404; return res.end('nf'); } res.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream'); res.end(d); });
  }).listen(port, () => console.log('listening', port));
}
