const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const express = require('express');
const db = new (require('sqlite3').Database)(':memory:');
const passwords = require('../services/passwords');
const fs = require('node:fs');

process.env.STAFF_SECURITY = 'false';
process.env.SMTP_USER = 'mail@example.invalid';
process.env.SMTP_PASS = 'original';
require.cache[require.resolve('../database')] = { exports: db };
require.cache[require.resolve('dotenv')] = { exports: { config() {} } };
let code;
require.cache[require.resolve('nodemailer')] = { exports: {
  createTransport: config => ({
    async sendMail(message) {
      if (config.auth.pass === 'bad') throw new Error('test failure');
      code = message.subject.match(/\d{6}/)[0];
    }
  })
} };
const access = require('../services/access');
const app = express();
app.use(express.json());
app.use('/api/auth', require('../routes/auth'));
let server;
const sql = query => new Promise((resolve, reject) =>
  db.get(query, (err, row) => err ? reject(err) : resolve(row)));

before(async () => {
  await sql('CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, role TEXT, email TEXT, password TEXT, last_active_at TEXT, last_login_ip TEXT, last_device TEXT)');
  await sql("INSERT INTO users VALUES (2, 'Test', 'employee', 'old@example.invalid', 'original', NULL, NULL, NULL)");
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
});
after(() => { server?.close(); db.close(); });

function session(id, role) {
  const key = String(id).repeat(64);
  access.sessions.set(key, { id, role, name: role, expires: Date.now() + 60000, sockets: new Set() });
  return key;
}
function request(route, body, key) {
  return fetch('http://127.0.0.1:' + server.address().port + '/api/auth/' + route, {
    method: body ? 'POST' : 'GET', body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', cookie: 'erp_dispatch=' + key, 'x-user-role': 'developer' }
  });
}

test('reset binds delivery to the account, consumes the code and revokes sessions', async () => {
  const key = session(2, 'employee');
  const send = () => request('send-otp', { name: 'Test' });
  const reset = () => request('reset-password', { name: 'Test', otp: code, newPassword: 'new password' });
  assert.equal((await send()).status, 200);
  await sql("UPDATE users SET email = 'changed@example.invalid'");
  assert.equal((await reset()).status, 400);
  assert.equal((await sql('SELECT password FROM users')).password, 'original');
  assert.ok(access.sessions.has(key));
  assert.equal((await send()).status, 200);
  assert.equal((await reset()).status, 200);
  assert.equal((await reset()).status, 400);
  const { password } = await sql('SELECT password FROM users');
  assert.notEqual(password, 'new password');
  assert.ok(passwords.verify('new password', password));
  assert.ok(!access.sessions.has(key));
});

test('SMTP settings require a developer and persist only after delivery', async t => {
  const admin = session(1, 'developer');
  const employee = session(2, 'employee');
  assert.equal((await request('smtp-config')).status, 401);
  assert.equal((await request('smtp-config', undefined, employee)).status, 403);
  let staged, saved;
  t.mock.method(fs, 'existsSync', () => true);
  t.mock.method(fs, 'readFileSync', () => 'KEEP=ok\nSMTP_PASS=original\n');
  t.mock.method(fs, 'writeFileSync', (_, content) => { staged = content; });
  t.mock.method(fs, 'renameSync', () => { saved = staged; });
  const change = smtpPass => request('smtp-config', { smtpUser: 'new@example.invalid', smtpPass }, admin);
  assert.equal((await change('bad')).status, 400);
  assert.equal(process.env.SMTP_PASS, 'original');
  assert.equal(staged, undefined);
  assert.equal((await change('good')).status, 200);
  assert.match(saved, /^KEEP=ok\nSMTP_PASS=good\n/);
  assert.equal(process.env.SMTP_PASS, 'good');
});

test('bulk logout keeps the verified caller and disconnects idle users', async () => {
  const admin = session(1, 'developer');
  const employee = session(2, 'employee');
  let disconnected = false;
  access.sessions.get(employee).sockets.add({ disconnect() { disconnected = true; } });
  assert.equal((await request('login-logs?search=x&search=y', undefined, admin)).status, 400);
  assert.equal((await request('force-logout-all', {}, employee)).status, 403);
  const result = await request('force-logout-all', { excludeUserId: 2 }, admin);
  assert.equal(result.status, 200);
  assert.equal((await result.json()).count, 1);
  assert.ok(access.sessions.has(admin));
  assert.ok(!access.sessions.has(employee));
  assert.ok(disconnected);
});
