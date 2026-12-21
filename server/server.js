// ZaRul'em — сервер: Node.js + Express + PostgreSQL.
// Отдаёт сайт (index.html, css, js, assets) и REST API /api/... для работы с базой данных.
// Запуск: npm start (настройки подключения — в файле .env).
import express from 'express';
import pg from 'pg';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seedData } from '../js/db.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DB_NAME = process.env.PGDATABASE || 'zarulem';
const PORT = Number(process.env.PORT) || 3000;
const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// Порядок важен: сначала таблицы без внешних ключей, потом зависимые.
const TABLES = ['users', 'branches', 'cars', 'routes', 'bookings', 'payments', 'reviews', 'notifications', 'favorites'];

pg.types.setTypeParser(1082, v => v);             // DATE -> 'YYYY-MM-DD'
pg.types.setTypeParser(1700, v => parseFloat(v)); // NUMERIC -> число
const pool = new pg.Pool({ database: DB_NAME });

// ---------- Имена полей: camelCase на сайте <-> snake_case в базе ----------
const RENAME = { desc: 'description', from: 'date_from', to: 'date_to' };
const BACK = Object.fromEntries(Object.entries(RENAME).map(([a, b]) => [b, a]));
const toCol = k => RENAME[k] || k.replace(/[A-Z]/g, c => '_' + c.toLowerCase());
const toKey = c => BACK[c] || c.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase());
const q = c => `"${c}"`;

let COLS = {}; // table -> { column: data_type }
async function loadColumns() {
  const r = await pool.query(`SELECT table_name, column_name, data_type FROM information_schema.columns WHERE table_schema = 'public'`);
  COLS = {};
  for (const x of r.rows) (COLS[x.table_name] ||= {})[x.column_name] = x.data_type;
}

function toRow(table, obj) {
  const cols = COLS[table], out = {};
  for (let [k, v] of Object.entries(obj)) {
    const c = toCol(k);
    if (!(c in cols) || v === undefined) continue;
    if (v === '' && cols[c] !== 'text') v = null;
    out[c] = cols[c] === 'jsonb' ? JSON.stringify(v ?? null) : v;
  }
  return out;
}

function fromRow(row) {
  const out = {};
  for (const [c, v] of Object.entries(row)) {
    if (c === 'pass_hash') continue; // хэш пароля не уходит в браузер
    out[toKey(c)] = v instanceof Date ? v.toISOString() : v;
  }
  return out;
}

async function insertRow(db, table, obj) {
  const row = toRow(table, obj), cols = Object.keys(row);
  const sql = `INSERT INTO ${table} (${cols.map(q).join(', ')}) VALUES (${cols.map((_, i) => '$' + (i + 1)).join(', ')}) RETURNING *`;
  return (await db.query(sql, Object.values(row))).rows[0];
}

async function updateRow(table, id, patch) {
  const row = toRow(table, patch), cols = Object.keys(row).filter(c => c !== 'id');
  if (!cols.length) return null;
  const sql = `UPDATE ${table} SET ${cols.map((c, i) => `${q(c)} = $${i + 1}`).join(', ')} WHERE id = $${cols.length + 1} RETURNING *`;
  return (await pool.query(sql, [...cols.map(c => row[c]), id])).rows[0];
}

async function getRow(table, id) {
  const r = await pool.query(`SELECT * FROM ${table} WHERE id = $1`, [id]);
  return r.rows[0] ? fromRow(r.rows[0]) : null;
}

// ---------- Стартовые данные ----------
async function seed() {
  const data = await seedData();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`TRUNCATE ${TABLES.join(', ')} CASCADE`);
    for (const t of TABLES) for (const r of data[t]) await insertRow(client, t, r);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

// ---------- Авторизация: подписанный токен + роль из базы ----------
const sha = pw => crypto.createHash('sha256').update('zarulem::' + pw).digest('hex');
const sign = id => id + '.' + crypto.createHmac('sha256', SECRET).update(id).digest('hex').slice(0, 40);

async function currentUser(req) {
  const tok = (req.get('authorization') || '').replace(/^Bearer\s+/, '');
  const id = tok.split('.')[0];
  if (!id) return null;
  const a = Buffer.from(tok), b = Buffer.from(sign(id));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const r = await pool.query('SELECT id, role, blocked FROM users WHERE id = $1', [id]);
  const u = r.rows[0];
  return u && !u.blocked ? u : null;
}

const isStaff = u => !!u && (u.role === 'admin' || u.role === 'manager');
const SELF_FIELDS = ['name', 'phone', 'city', 'bio', 'avatar'];

// Ролевой доступ на сервере (дублирует проверки в интерфейсе).
function allowed(u, op, table, row, data) {
  if (!u) return false;
  if (u.role === 'admin') return true;
  const own = (row || data).userId === u.id && (!data || data.userId === undefined || data.userId === u.id);
  const keys = Object.keys(data || {});
  switch (table) {
    case 'users': return op === 'update' && row.id === u.id && keys.every(k => SELF_FIELDS.includes(k));
    case 'cars': case 'branches': case 'routes': return isStaff(u) && op !== 'delete';
    case 'bookings': case 'payments': return op !== 'delete' && (own || isStaff(u));
    case 'reviews': return op === 'insert' ? own : op === 'delete' && isStaff(u);
    case 'notifications': return op === 'insert' || (op === 'update' && own && keys.every(k => k === 'read'));
    case 'favorites': return op !== 'update' && own;
    default: return false;
  }
}

// ---------- HTTP ----------
const app = express();
app.use(express.json({ limit: '6mb' })); // аватары и фото машин приходят как data URL

const table = (req, res, next) => (TABLES.includes(req.params.table) ? next() : res.status(404).json({ error: 'Unknown table' }));
const log = (...a) => console.log(new Date().toLocaleTimeString(), ...a);

// Вся база одним запросом: сайт держит копию в памяти и пишет изменения обратно через API.
app.get('/api/db', async (req, res) => {
  const out = { version: 1, seq: 100, source: 'postgres' };
  for (const t of TABLES) {
    const r = await pool.query(`SELECT * FROM ${t} ORDER BY length(id), id`);
    out[t] = r.rows.map(fromRow);
    for (const x of r.rows) out.seq = Math.max(out.seq, parseInt(String(x.id).replace(/^\D+/, ''), 10) || 0);
  }
  res.json(out);
});

app.post('/api/login', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const u = (await pool.query('SELECT * FROM users WHERE lower(email) = $1', [email])).rows[0];
  if (!u || u.pass_hash !== sha(String(req.body.password || ''))) return res.status(401).json({ error: 'errLogin' });
  if (u.blocked) return res.status(403).json({ error: 'errBlocked' });
  log('LOGIN', u.email, `(${u.role})`);
  res.json({ token: sign(u.id), user: fromRow(u) });
});

app.post('/api/register', async (req, res) => {
  const { id, notificationId, name, phone, password } = req.body;
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!/^u\d+$/.test(id || '') || !String(name || '').trim() || String(password || '').length < 6) return res.status(400).json({ error: 'Bad request' });
  if ((await pool.query('SELECT 1 FROM users WHERE lower(email) = $1', [email])).rowCount) return res.status(409).json({ error: 'errEmailTaken' });
  const user = await insertRow(pool, 'users', { id, name: name.trim(), email, phone: String(phone || '').trim(), city: 'Алматы', bio: '', avatar: '', role: 'user', passHash: sha(password) });
  const n = await insertRow(pool, 'notifications', { id: notificationId, userId: id, key: 'n_welcome', vars: {}, read: false });
  log('REGISTER', email);
  res.json({ token: sign(id), user: fromRow(user), notification: fromRow(n) });
});

app.post('/api/password', async (req, res) => {
  const u = await currentUser(req);
  if (!u) return res.status(401).json({ error: 'Unauthorized' });
  const row = (await pool.query('SELECT pass_hash FROM users WHERE id = $1', [u.id])).rows[0];
  if (row.pass_hash !== sha(String(req.body.oldPassword || ''))) return res.status(400).json({ error: 'errOldPassword' });
  await pool.query('UPDATE users SET pass_hash = $1 WHERE id = $2', [sha(String(req.body.newPassword)), u.id]);
  log('PASSWORD', u.id);
  res.json({ ok: true });
});

app.post('/api/reset', async (req, res) => {
  const u = await currentUser(req);
  if (u?.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
  await seed();
  log('RESET demo data');
  res.json({ ok: true });
});

app.post('/api/:table', table, async (req, res) => {
  const u = await currentUser(req), t = req.params.table, data = req.body;
  if (!allowed(u, 'insert', t, null, data)) return res.status(403).json({ error: 'Forbidden' });
  if (t === 'users' && data.password) data.passHash = sha(data.password);
  const row = await insertRow(pool, t, data);
  log('INSERT', t, row.id);
  res.status(201).json(fromRow(row));
});

app.patch('/api/:table/:id', table, async (req, res) => {
  const u = await currentUser(req), t = req.params.table;
  const row = await getRow(t, req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  if (!allowed(u, 'update', t, row, req.body)) return res.status(403).json({ error: 'Forbidden' });
  const updated = await updateRow(t, req.params.id, req.body);
  log('UPDATE', t, req.params.id, Object.keys(req.body).join(','));
  res.json(updated ? fromRow(updated) : row);
});

app.delete('/api/:table/:id', table, async (req, res) => {
  const u = await currentUser(req), t = req.params.table;
  const row = await getRow(t, req.params.id);
  if (!row) return res.json({ ok: true });
  if (!allowed(u, 'delete', t, row, null)) return res.status(403).json({ error: 'Forbidden' });
  await pool.query(`DELETE FROM ${t} WHERE id = $1`, [req.params.id]);
  log('DELETE', t, req.params.id);
  res.json({ ok: true });
});

// Ошибки базы (нарушение ключей, CHECK и т.п.) — понятным ответом, а не падением сервера.
app.use('/api', (err, req, res, next) => {
  log('ERROR', req.method, req.path, err.message);
  res.status(400).json({ error: err.message });
});

// Статические файлы сайта (только нужные папки: .env и server/ наружу не отдаются).
for (const d of ['css', 'js', 'assets']) app.use('/' + d, express.static(path.join(ROOT, d)));
app.get('/', (req, res) => res.sendFile(path.join(ROOT, 'index.html')));

// ---------- Запуск ----------
async function ensureDatabase() {
  const admin = new pg.Client({ database: 'postgres' });
  await admin.connect();
  const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [DB_NAME]);
  if (!exists.rowCount) {
    await admin.query(`CREATE DATABASE ${q(DB_NAME.replace(/"/g, ''))}`);
    log('Created database', DB_NAME);
  }
  await admin.end();
}

await ensureDatabase();
await pool.query(fs.readFileSync(path.join(ROOT, 'server', 'schema.sql'), 'utf8'));
await loadColumns();
if (!(await pool.query('SELECT count(*)::int AS n FROM users')).rows[0].n) {
  await seed();
  log('Database filled with demo data');
}
app.listen(PORT, () => log(`ZaRul'em: http://localhost:${PORT}  ·  PostgreSQL database "${DB_NAME}"`));
