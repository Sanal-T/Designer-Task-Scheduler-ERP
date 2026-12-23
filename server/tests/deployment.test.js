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

test('PostgreSQL deployment imports registers without creating or seeding tables', t => {
  const previous = process.env.REQUIRE_POSTGRES;
  t.after(() => {
    if (previous === undefined) delete process.env.REQUIRE_POSTGRES;
    else process.env.REQUIRE_POSTGRES = previous;
  });
  process.env.REQUIRE_POSTGRES = 'true';
  require('../routes/enquiries');
  require('../routes/complaints');
});
