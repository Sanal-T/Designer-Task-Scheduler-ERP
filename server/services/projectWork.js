const { randomUUID } = require('node:crypto');
const { promisify } = require('node:util');
const db = require('../database');
const { clampSessionTime } = require('./autoPauseService');
const admins = require('../../client/src/projectAdmins.json');

function projectAdmin(staff) {
  return admins.roles.includes(staff.role) ||
    (staff.role === 'management' && admins.managementIds.includes(Number(staff.id)));
}

function check(ok, message, status = 409) {
  if (!ok) throw Object.assign(new Error(message), { status });
}

// Each transaction needs its own connection. Other requests use the shared
// callback adapter and must never commit or roll back part of a timer switch.
async function transaction(fn) {
  const pg = db.pool;
  const conn = pg ? await pg.connect() : new (require('sqlite3').Database)(db.filename);
  if (!pg) conn.configure('busyTimeout', 5000);
  const query = pg ? async (sql, args = []) => {
    let i = 0;
    return (await conn.query(sql.replace(/\?/g, () => '$' + ++i), args)).rows;
  } : promisify(conn.all.bind(conn));
  try {
    await query(pg ? 'BEGIN' : 'BEGIN IMMEDIATE');
    const result = await fn(query);
    await query('COMMIT');
    return result;
  } catch (err) {
    await query('ROLLBACK');
    throw err;
  } finally {
    if (pg) conn.release();
    else conn.close();
  }
}

const lock = db.pool ? ' FOR UPDATE' : '';
const group = "COALESCE(project_key, 'card-' || CAST(id AS TEXT))";
async function cardsFor(query, id) {
  // Lock the same anchor before reading membership from any designer card.
  if (db.pool) await query(`SELECT id FROM tasks WHERE ${group} =
    (SELECT ${group} FROM tasks WHERE id = ?) ORDER BY id LIMIT 1 FOR UPDATE`, [id]);
  const cards = await query(`SELECT * FROM tasks WHERE ${group} =
    (SELECT ${group} FROM tasks WHERE id = ?) ORDER BY id` + lock, [id]);
  const card = cards.find(t => Number(t.id) === Number(id));
  check(card && !card.is_break, 'Project card unavailable.', 404);
  check(cards.every(t => t.project_key === card.project_key), 'Project changed. Refresh and try again.');
  const anchor = cards.findIndex(t => t.project_key === 'card-' + t.id);
  if (anchor > 0) cards.unshift(...cards.splice(anchor, 1));
  return cards;
}

async function assign(query, data, staff) {
  check(Array.isArray(data.additional_designers || []), 'Choose designers from the list.', 400);
  const ids = [...new Set([data.user_id, ...(data.additional_designers || [])].map(Number))];
  check(ids.length && ids.every(Number.isSafeInteger) && data.title?.trim() && data.task_date, 'Choose designers, a title and date.', 400);
  const cards = data.project_card ? await cardsFor(query, data.project_card) : [];
  check(!cards.length || cards.some(c => c.status !== 'completed'), 'This project has already closed.');
  let key = cards.length ? cards[0].project_key || 'card-' + cards[0].id : null;
  if (cards.length && !cards[0].project_key) await query('UPDATE tasks SET project_key = ? WHERE id = ?', [key, cards[0].id]);
  const created = [];
  const now = new Date().toISOString();
  for (const id of ids) {
    check(!cards.some(t => Number(t.user_id) === id), 'This designer already has a card on this project.');
    const [person] = await query("SELECT id FROM users WHERE id = ? AND role = 'designer'", [id]);
    check(person, 'Select a designer.', 400);
    const [card] = await query(`INSERT INTO tasks (project_key, user_id, assigned_by_id, title, description, priority, task_date, deadline_at, is_midday,
      status, timer_status, total_active_seconds, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'idle', 0, ?, ?) RETURNING id`,
      [key, id, staff.id, cards[0]?.title || data.title.trim(), data.description || '', data.priority || 'medium',
        data.task_date, data.deadline_at || null, data.is_midday ? 1 : 0, now, now]);
    if (!key) {
      key = 'card-' + card.id;
      await query('UPDATE tasks SET project_key = ? WHERE id = ?', [key, card.id]);
    }
    created.push(card.id);
  }
  return created;
}

async function link(query, id, sourceId) {
  const cards = await cardsFor(query, id);
  const source = await cardsFor(query, sourceId);
  check(source.length === 1 && !source[0].project_key && Number(id) !== Number(sourceId), 'Choose a separate, unlinked card.');
  const key = cards[0].project_key || 'card-' + id;
  await query('UPDATE tasks SET project_key = ? WHERE id IN (?, ?)', [key, id, sourceId]);
}

async function closeProject(query, id, staff, admin) {
  const cards = await cardsFor(query, id);
  check(admin || (staff.role === 'designer' && cards.some(t => Number(t.user_id) === staff.id)), 'Only assigned designers or admins can close this project.', 403);
  for (const card of cards) {
    check(card.timer_status !== 'running', 'Finish all running tasks first.');
    if (card.status === 'completed') continue;
    const [state] = await query(`SELECT COUNT(work_completed_at) AS finished,
      COUNT(CASE WHEN work_key IS NOT NULL AND work_completed_at IS NULL THEN 1 END) AS unfinished
      FROM task_time_logs WHERE task_id = ?`, [card.id]);
    check(Number(state.finished) && !Number(state.unfinished) && !['running','paused'].includes(card.timer_status),
      'Finish all tasks on every designer card before completing this project.');
  }
  const now = new Date().toISOString();
  await query(`UPDATE tasks SET status = 'completed', completed_at = ?, timer_status = 'stopped', updated_at = ?
    WHERE ${group} = ? AND COALESCE(status, 'pending') <> 'completed'`, [now, now, cards[0].project_key || 'card-' + id]);
}

async function timer(query, id, staff, data) {
  if (data.action === 'start') {
    await query('SELECT id FROM users WHERE id = ?' + lock, [staff.id]);
    const running = await query("SELECT id, is_break FROM tasks WHERE user_id = ? AND id <> ? AND timer_status = 'running' ORDER BY id" + lock, [staff.id, id]);
    for (const previous of running) {
      check(!previous.is_break, 'End your break before starting work.');
      const [log] = await query('SELECT id FROM task_time_logs WHERE task_id = ? AND user_id = ? ORDER BY id DESC LIMIT 1', [previous.id, staff.id]);
      await timer(query, previous.id, staff, { action: 'pause', timer_status: 'running', last_log_id: log?.id });
    }
  }
  const [card] = await query('SELECT * FROM tasks WHERE id = ?' + lock, [id]);
  check(card && !card.is_break && staff.role === 'designer' && Number(card.user_id) === staff.id, 'Only the assigned designer can use this timer.', 403);
  check(card.status !== 'completed', 'This project is closed.');
  const logs = await query('SELECT * FROM task_time_logs WHERE task_id = ? ORDER BY id', [id]);
  const last = logs.at(-1);
  const now = new Date();
  const iso = now.toISOString();
  const { action, activity_type: name } = data;
  check(['start','pause','complete'].includes(action), 'Unknown timer action.', 400);
  check(String(data.last_log_id || '') === String(logs.filter(l => Number(l.user_id) === staff.id).at(-1)?.id || '') && data.timer_status === card.timer_status,
    'This timer changed. Refresh and try again.');
  // Only the latest active legacy interval has a known unfinished task.
  if (last && !last.work_key && ['running','paused'].includes(card.timer_status)) {
    last.work_key = randomUUID();
    await query('UPDATE task_time_logs SET work_key = ? WHERE id = ?', [last.work_key, last.id]);
  }
  const open = logs.filter(l => l.work_key && !l.work_completed_at);
  const current = open.find(l => !l.end_time) || open.at(-1);
  if (action === 'complete') check(current?.activity_type === data.activity_type, 'Select the current task before completing it.');
  check(action === 'start' || current, 'Select a task before finishing it.');
  if (action === 'start') check(typeof name === 'string' && name.trim() && name.length <= 250, 'Select a task type.', 400);
  for (const log of logs.filter(l => !l.end_time)) {
    const stop = clampSessionTime(log.start_time, now);
    await query('UPDATE task_time_logs SET end_time = ?, duration_seconds = ? WHERE id = ?', [stop.endTimeIso, stop.durationSeconds, log.id]);
  }
  let status = 'paused';
  if (action === 'start') {
    const prior = open.find(l => l.activity_type === name);
    await query(`INSERT INTO task_time_logs (task_id, user_id, start_time, activity_type, work_key, duration_seconds, created_at)
      VALUES (?, ?, ?, ?, ?, 0, ?)`, [id, staff.id, iso, name, prior?.work_key || randomUUID(), iso]);
    status = 'running';
  } else if (action === 'complete') {
    await query('UPDATE task_time_logs SET work_completed_at = ? WHERE task_id = ? AND work_key = ?', [iso, id, current.work_key]);
    status = open.some(l => l.work_key !== current.work_key) ? 'paused' : 'idle';
  }
  await query(`UPDATE tasks SET timer_status = ?, status = 'pending', updated_at = ?, first_started_at = COALESCE(first_started_at, ?),
    total_active_seconds = earlier_seconds + (SELECT COALESCE(SUM(duration_seconds),0) FROM task_time_logs WHERE task_id = ?)
    WHERE id = ?`, [status, iso, iso, id, id]);
}

module.exports = { transaction, cardsFor, assign, link, closeProject, timer, check, projectAdmin };
