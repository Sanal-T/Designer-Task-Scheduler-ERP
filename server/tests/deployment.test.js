const { test } = require('node:test');
const assert = require('node:assert/strict');

// Keep route tests independent of office credentials and databases.
const row = { id: 7, name: 'Test', password: 'private', email: 'test@example.invalid' };
const db = { get: (_, params, callback) => callback(null, row) };
require.cache[require.resolve('../database')] = { exports: db };
require.cache[require.resolve('dotenv')] = { exports: { config() {} } };
const users = require('../routes/users');
const auth = require('../routes/auth');

function handler(router, method, path) {
  return router.stack.find(layer => layer.route?.path === path && layer.route.methods[method]).route.stack[0].handle;
}

test('profile edits preserve passwords and omit credentials from HTTP and socket updates', () => {
  const results = [];
  db.run = (sql, params, done) => {
    assert.doesNotMatch(sql, /password/i);
    done(null);
  };
  const io = { emit: (_, value) => results.push(value) };
  handler(users, 'put', '/:id')({
    params: { id: 7 }, body: { name: 'Test' }, app: { get: () => io }
  }, { json: value => results.push(value) });
  assert.equal(results.length, 2);
  for (const value of results) {
    assert.equal(value.id, 7);
    assert.ok(!('password' in value));
  }
  assert.equal(row.password, 'private');
});

test('SMTP settings never return the app password or its prefix', () => {
  process.env.SMTP_PASS = 'xyz-private';
  handler(auth, 'get', '/smtp-config')({}, { json(value) {
    assert.ok(!('smtpPass' in value));
    assert.doesNotMatch(JSON.stringify(value), /xyz/);
  } });
});

test('missing SMTP cannot produce a successful reset delivery', async () => {
  process.env.SMTP_PASS = '';
  let status;
  await handler(auth, 'post', '/send-otp')({ body: { name: row.name } }, {
    status(code) { status = code; return this; }, json() {}
  });
  assert.equal(status, 503);
});

test('readiness checks the users table without exposing database errors', () => {
  const ready = require('../services/readiness');
  for (const error of [null, new Error('private database details')]) {
    let status = 200;
    db.get = (sql, params, done) => {
      assert.match(sql, /FROM users/);
      done(error);
    };
    ready({}, {
      status(value) { status = value; return this; },
      json(body) { assert.deepEqual(body, { status: error ? 'unavailable' : 'ready' }); }
    });
    assert.equal(status, error ? 503 : 200);
  }
});

function usePostgresDeployment(t) {
  const previous = process.env.REQUIRE_POSTGRES;
  t.after(() => {
    if (previous === undefined) delete process.env.REQUIRE_POSTGRES;
    else process.env.REQUIRE_POSTGRES = previous;
  });
  process.env.REQUIRE_POSTGRES = 'true';
}

test('PostgreSQL deployment imports registers without creating or seeding tables', t => {
  usePostgresDeployment(t);
  require('../routes/enquiries');
  require('../routes/complaints');
});

test('enquiry assignments reach the dashboard and reuse the task without changing its timer', async t => {
  usePostgresDeployment(t);
  const sqlite = require('sqlite3');
  const { promisify } = require('node:util');
  const filename = require('node:path').join(require('node:os').tmpdir(), require('node:crypto').randomUUID() + '.sqlite');
  const storage = new sqlite.Database(filename);
  const get = promisify(storage.get.bind(storage));
  const exec = promisify(storage.exec.bind(storage));
  db.pool = null;
  db.filename = filename;
  db.all = storage.all.bind(storage);
  t.mock.method(db, 'get', storage.get.bind(storage));
  t.after(async () => {
    delete db.pool;
    delete db.filename;
    delete db.all;
    await promisify(storage.close.bind(storage))();
    require('node:fs').unlinkSync(filename);
  });
  await exec(`
    CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, specialization TEXT, role TEXT);
    INSERT INTO users VALUES (11, 'First', NULL, 'designer'), (12, 'Second', NULL, 'designer');
    CREATE TABLE enquiries_register (id INTEGER PRIMARY KEY, sl_no INTEGER, project_name TEXT, department TEXT,
      designer_id INTEGER, designer_name TEXT, linked_task_id INTEGER, linked_task_title TEXT, status TEXT,
      design_assigned_date TEXT, drop_reason TEXT, updated_at TEXT, sub_category TEXT, client_name TEXT,
      client_phone TEXT, client_email TEXT, site_location TEXT, reference TEXT, start_date TEXT, target_date TEXT,
      design_advance_status TEXT, design_advance_amount REAL, site_visit_date TEXT, site_supervisor_id INTEGER,
      site_supervisor_name TEXT, remarks TEXT, follow_up_date TEXT, follow_up_notes TEXT, priority TEXT,
      created_by_id INTEGER, created_by_name TEXT);
    INSERT INTO enquiries_register (id, sl_no, project_name, department, status) VALUES (42, 42, 'Lobby', 'Signage', 'Enquiry');
    CREATE TABLE tasks (id INTEGER PRIMARY KEY, user_id INTEGER, title TEXT, description TEXT, task_date TEXT,
      status TEXT, timer_status TEXT DEFAULT 'idle', total_active_seconds INTEGER DEFAULT 0, deadline_at TEXT, priority TEXT, updated_at TEXT,
      assigned_by_id INTEGER, delegated_by_id INTEGER);
    CREATE TABLE task_time_logs (id INTEGER PRIMARY KEY, user_id INTEGER, task_id INTEGER);
  `);
  const events = new Map();
  const io = { emit: (event, payload) => events.set(event, payload) };
  const router = require('../routes/enquiries');
  const assign = async (method, path, designer_id, id = '42') => {
    const result = await new Promise(resolve => handler(router, method, path)({
      params: { id }, body: { designer_id, ...(path === '/' && { project_name: 'Reception' }) }, app: { get: () => io }
    }, { status() { return this; }, json: resolve }));
    await new Promise(resolve => storage.wait(resolve));
    return result;
  };
  const saved = await assign('put', '/:id', 11);
  const task = events.get('task_created');
  assert.equal(saved.linked_task_id, task.id);
  assert.equal(task.title, '[Signage] Lobby');
  assert.equal(task.user_id, 11);
  assert.equal(task.timer_status, 'idle');
  assert.deepEqual(task.time_logs, []);
  await exec("UPDATE tasks SET timer_status = 'running'; INSERT INTO task_time_logs VALUES (1, 11, 1)");
  const reassigned = await assign('post', '/:id/assign-design-task', 12);
  assert.equal(reassigned.taskId, task.id);
  await assign('put', '/:id', 12);
  assert.equal((await get('SELECT COUNT(*) AS count FROM tasks')).count, 1);
  const updated = events.get('task_updated');
  assert.equal(updated.id, task.id);
  assert.equal(updated.user_id, 12);
  assert.equal(updated.timer_status, 'running');
  assert.equal(updated.time_logs[0].user_id, 11);
  assert.equal((await get('SELECT designer_id FROM enquiries_register')).designer_id, 12);
  const rejected = await assign('put', '/:id', 99);
  assert.equal(rejected.error, 'Designer not found');
  assert.equal((await get('SELECT designer_id FROM enquiries_register')).designer_id, 12);
  const created = await assign('post', '/', 11);
  assert.equal(created.linked_task_id, events.get('task_created').id);
  assert.equal(events.get('task_created').title, '[Signage] Reception');
  assert.equal(events.get('task_created').timer_status, 'idle');
});
