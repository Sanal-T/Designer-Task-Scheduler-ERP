const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { once } = require('node:events');
process.env.STAFF_SECURITY = 'true';
process.env.STAFF_ORIGINS = 'http://localhost';
const access = require('../services/access');
const { hash, verify } = require('../services/passwords');
const user = { id: 7, role: 'designer', name: 'Fixture', password: hash('fixture'), status: 'active' };
const db = {
  get: (_, params, cb) => cb(null, user),
  all: (_, params, cb) => cb(null, [user]),
  run: (_, params, cb) => cb(null),
  prepare: () => ({run() {}, finalize() {}})
};
require.cache[require.resolve('../database')] = { exports: db };
require.cache[require.resolve('dotenv')] = { exports: {config() {}} };

test('new secrets use distinct hashes and legacy credentials remain readable', () => {
  assert.notEqual(hash('fixture'), user.password);
  assert.ok(verify('fixture', user.password));
  assert.ok(verify('legacy', 'legacy'));
  assert.ok(!verify('bad', user.password));
  assert.ok(!verify('fixture', 'scrypt$malformed'));
});

test('session, role checks, uploads, socket revocation and login limits', async t => {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', require('../services/authLimit'));
  app.use('/api', access.authorize);
  app.use('/api/users', require('../routes/users'));
  app.use('/api/auth', require('../routes/auth'));
  app.use('/uploads', access.requireStaff, access.files);
  app.use((req,res) => res.json({ id: req.headers['x-user-id'], role: req.headers['x-user-role'] }));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  let cookie = '';
  const request = (path, body) => fetch(base + path, {
    headers: { cookie, 'content-type': 'application/json', 'x-user-id': '1', 'x-user-role': 'developer' },
    method: body ? 'POST' : 'GET', body: JSON.stringify(body)
  });
  assert.equal((await request('/api/tasks')).status, 401);
  assert.equal((await request('/uploads/a')).status, 401);
  assert.equal((await request('/api/users')).status, 200);
  const login = await request('/api/auth/login', {name: user.name, password: 'fixture'});
  assert.equal(login.status, 200);
  cookie = login.headers.getSetCookie().at(-1).split(';')[0];
  assert.deepEqual(await (await request('/api/tasks')).json(), {id:'7',role:'designer'});
  assert.equal((await request('/uploads/a')).status, 200);
  for (const path of ['/api/accounts/purchases','/api/auth/smtp-config','/api/auth/login-logs','/api/tasks/logs/4']) {
    assert.equal((await request(path)).status, 403);
  }
  assert.equal((await request('/api/users', {role:'developer'})).status, 403);
  let disconnected = false;
  assert.equal((await request('/uploads/employees/emp_8_cv.pdf')).status, 403);
  assert.equal((await request('/uploads/employees/emp_7_cv.pdf')).status, 200);
  assert.equal((await request('/uploads/work_confirmed/invoice.pdf')).status, 403);
  const rooms = new Set();
  const socket = {join(room) {rooms.add(room);},request:{headers:{cookie}},data:{},once(_,fn){this.cleanup=fn;},disconnect(){disconnected=true;this.cleanup();}};
  access.socketAuth(socket, err => assert.ifError(err));
  assert.equal(socket.data.staffId, 7);
  assert.ok(!rooms.has('accounts') && !rooms.has('security-admins') && rooms.has('enquiries'));
  await request('/api/auth/dispatch-logout', {});
  assert.ok(disconnected);
  assert.equal((await request('/api/tasks')).status, 401);
  for (let i=0;i<10;i++) await request('/api/auth/send-otp', {});
  assert.equal((await request('/api/auth/send-otp', {})).status, 429);
});
