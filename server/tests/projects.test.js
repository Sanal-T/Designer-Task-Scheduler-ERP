const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { once } = require('node:events');
const { promisify } = require('node:util');
const express = require('express');
const access = require('../services/access');

test('project assignments, independent timers, reports and closure', async t => {
  const pg = process.env.DTS_TEST_PG;
  const dir = fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'dts-test-'));
  const db = pg ? { pool: new (require('pg').Pool)({connectionString: pg}) }
    : new (require('sqlite3').Database)(dir + '/test.db');
  t.after(async () => {
    if (pg) await db.pool.end();
    else await promisify(db.close.bind(db))();
    fs.rmSync(dir, {recursive:true});
  });
  require.cache[require.resolve('../database')] = { exports: db };
  const run = pg ? sql => db.pool.query(sql) : promisify(db.exec.bind(db));
  const migrate = pg ? () => run(fs.readFileSync(require.resolve('../migrations/006_project_tasks.sql'),'utf8'))
    : promisify(require('../migrations/sqliteProjects')).bind(null, db);
  const key = pg ? 'SERIAL PRIMARY KEY' : 'INTEGER PRIMARY KEY';
  await run(`CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, role TEXT);
    INSERT INTO users VALUES (1,'A','designer'), (2,'B','designer'), (3,'C','designer'), (4,'D','developer');
    CREATE TABLE tasks(id ${key}, user_id INTEGER, assigned_by_id INTEGER, title TEXT, description TEXT,
      priority TEXT, task_date TEXT, deadline_at TEXT, is_midday INTEGER, status TEXT,
      timer_status TEXT, created_at TEXT, updated_at TEXT, first_started_at TEXT, completed_at TEXT, total_active_seconds INTEGER DEFAULT 0);
    CREATE TABLE task_time_logs(id ${key}, task_id INTEGER, user_id INTEGER, activity_type TEXT,
      start_time TEXT, end_time TEXT, created_at TEXT, duration_seconds INTEGER);
    INSERT INTO tasks(user_id,title,total_active_seconds,status) VALUES (1,'Hall',120,'completed');`);
  await migrate();
  await migrate();
  const app = express();
  app.use(express.json());
  app.use('/projects', require('../routes/projects'));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const request = async (user, path, data, code = 200) => {
    const token = String(user).padStart(64,'0');
    const role = [4,18].includes(user) ? 'developer' : [92,93].includes(user) ? 'management' : 'designer';
    access.sessions.set(token, {id:user,role,expires:Date.now()+60000});
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/projects' + path, {
      method: data ? path ? 'PUT' : 'POST' : 'GET',
      headers: {cookie:'erp_dispatch=' + token, 'Content-Type':'application/json'}, body: JSON.stringify(data)
    });
    const result = await res.json();
    assert.ok([code].flat().includes(res.status),res.status + JSON.stringify(result));
    return result;
  };
  const assignment = {user_id:1,additional_designers:[2],title:'Hall',task_date:'2027-01-02'};
  await request(1,'',assignment,403);
  const [a,b] = await request(4,'',assignment);
  const report = () => request(4,'/' + a + '/report');
  assert.equal((await report()).cards.length,2);
  assert.ok((await report()).cards.every(c => c.status === 'pending' && c.timer_status === 'idle'));
  await request(1,'/' + a + '/report',undefined,403);
  await request(93,'/' + a + '/report',undefined,403);
  await request(92,'/' + a + '/report');
  await request(18,'/' + a + '/report');
  await request(1,'/' + a + '/link',{source_id:1},403);
  await request(92,'/' + a + '/link',{source_id:1});
  assert.equal(Number((await report()).cards.find(t => t.id === 1).earlier_seconds),120);
  const [c] = await request(4,'',{...assignment,project_card:a,user_id:3,additional_designers:[]});
  async function timer(user,id,action,name,code) {
    const card = (await report()).cards.find(t => t.id === id);
    return request(user,'/' + id + '/timer',{action,activity_type:name || card.time_logs.filter(l => !l.work_completed_at).at(-1)?.activity_type,timer_status:card.timer_status,
      last_log_id:card.time_logs.at(-1)?.id},code);
  }
  await request(9,'/' + a + '/complete',{},403);
  await timer(2,a,'start','3D',403);
  await timer(1,a,'start','3D');
  const [other] = await request(4,'',{ ...assignment,additional_designers:[] });
  await request(1,'/' + other + '/timer',{action:'start',activity_type:'Correction',timer_status:'idle'});
  assert.equal((await report()).cards.find(t => t.id === a).timer_status,'paused');
  await timer(1,a,'start','3D');
  assert.equal((await request(4,'/' + other + '/report')).cards[0].timer_status,'paused');
  await timer(2,b,'start','2D');
  await request(1,'/' + a + '/timer',{action:'start',activity_type:'2D',timer_status:'idle'},409);
  await timer(1,a,'start','2D');
  assert.equal((await report()).cards.filter(t => t.timer_status === 'running').length,2);
  await timer(1,a,'complete');
  await timer(2,b,'complete');
  await timer(3,c,'start','3D');
  await timer(3,c,'pause');
  await timer(3,c,'complete');
  await request(1,'/' + a + '/complete',{},409);
  await timer(1,a,'start','3D');
  await timer(1,a,'complete');
  await timer(1,a,'start','3D');
  const logs = (await report()).cards.find(t => t.id === a).time_logs;
  assert.equal(logs[0].work_key,logs[1].work_key);
  assert.equal(logs[0].work_key,logs[3].work_key);
  assert.notEqual(logs[3].work_key,logs[4].work_key);
  assert.ok(logs[3].work_completed_at && !logs[4].end_time);
  await timer(1,a,'complete');
  const last = (await report()).cards.find(t => t.id === a).time_logs.at(-1);
  const race = await Promise.all([
    request(2,'/' + b + '/complete',{},[200,409]),
    request(1,'/' + a + '/timer',{action:'start',activity_type:'New',timer_status:'idle',last_log_id:last.id},[200,409])
  ]);
  assert.equal(race.filter(r => r.ok).length,1);
  if (race[1].ok) {
    await timer(1,a,'complete');
    await request(2,'/' + b + '/complete',{});
  }
  assert.ok((await report()).cards.every(t => t.status === 'completed'));
  await timer(1,a,'start','3D',409);
});
