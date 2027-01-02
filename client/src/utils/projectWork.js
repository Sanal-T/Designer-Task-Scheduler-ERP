import { getEffectiveRunningDelta, isBreakActivity } from './timeUtils.js';

import admins from '../projectAdmins.json' with { type: 'json' };

export const projectAdmin = user => admins.roles.includes(user?.role) ||
  (user?.role === 'management' && admins.managementIds.includes(Number(user.id)));

export function projectChoices(tasks) {
  const projects = new Map();
  for (const card of [...tasks].sort((a,b) => a.id - b.id)) {
    if (card.is_break) continue;
    const key = card.project_key || 'card-' + card.id;
    if (!projects.has(key) || key === 'card-' + card.id) projects.set(key, { ...card, closed: projects.get(key)?.closed ?? true });
    if (card.status !== 'completed') projects.get(key).closed = false;
  }
  return [...projects.values()].sort((a,b) => b.id - a.id);
}

export async function projectRequest(path, body) {
  const res = await fetch('/api/projects' + path, body ? {
    method: path ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  } : { cache: 'no-store' });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error || 'Project request failed.');
  if (body) window.dispatchEvent(new Event('projects-changed'));
  return result;
}

export async function completeProject(id) {
  if (!window.confirm('Complete the entire project for all assigned designers?')) return false;
  try {
    await projectRequest('/' + id + '/complete', {});
    return true;
  } catch (err) {
    window.alert(err.message);
    return false;
  }
}

export function workRows(card, now = Date.now()) {
  const logs = card.time_logs || [];
  const rows = new Map();
  const earlier = Number(card.earlier_seconds || (!logs.length && card.total_active_seconds) || 0);
  if (earlier) rows.set('earlier', { id: 'earlier', name: 'Earlier work', designer: card.user_name,
    userId: card.user_id, seconds: earlier, status: 'Earlier' });
  for (const log of logs) {
    if (!log.work_key && isBreakActivity(log.activity_type)) continue;
    const live = !log.end_time && card.timer_status === 'running';
    const legacyActive = log === logs.at(-1) && ['running','paused'].includes(card.timer_status) && !log.work_key;
    const id = (log.work_key || 'old-' + log.id) + ':' + log.user_id;
    const row = rows.get(id) || { id, userId: log.user_id, designer: log.user_name || card.user_name,
      name: log.activity_type || 'Earlier work', seconds: 0 };
    row.seconds += live ? getEffectiveRunningDelta(log.start_time, now) : Number(log.duration_seconds || 0);
    row.status = log.work_completed_at ? 'Completed' : live ? 'Working' :
      log.work_key || legacyActive ? 'Paused' : 'Earlier';
    rows.delete(id);
    rows.set(id, row);
  }
  const handoff = [];
  for (const name of card.handoff_tasks || []) {
    if (![...rows.values()].some(row => row.name === name && row.status === 'Paused')) {
      handoff.push({ id: 'handoff-' + name, name, status: 'Paused', userId: card.user_id, seconds: 0 });
    }
  }
  return [...handoff, ...rows.values()];
}

export function projectSummary({cards, asOf}) {
  const people = new Map();
  for (const card of cards) {
    for (const row of workRows(card, asOf)) {
      const person = people.get(row.userId) || { name: row.designer, seconds: 0, rows: [] };
      person.rows.push(row);
      person.seconds += row.seconds;
      people.set(row.userId, person);
    }
  }
  const designers = [...people.values()];
  for (const person of designers) {
    const counts = new Map();
    for (const row of person.rows) counts.set(row.name, (counts.get(row.name) || 0) + 1);
    const seen = new Map();
    for (const row of person.rows) {
      if (counts.get(row.name) < 2) continue;
      const round = (seen.get(row.name) || 0) + 1;
      seen.set(row.name, round);
      row.name += ' #' + round;
    }
  }
  return { title: cards[0].title, designers, seconds: designers.reduce((n,p) => n+p.seconds,0), asOf };
}
