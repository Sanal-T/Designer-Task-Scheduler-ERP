import { getEffectiveRunningDelta, getIndianDateString, isBreakActivity, isBreakTask, mergeTimeIntervals, parseUtcDate } from './timeUtils.js';

export function projectName(task) {
  const title = task.title?.trim() || '';
  // Enquiry-generated tasks include the division and design stage in their title.
  return task.project_name?.trim() || title.match(/^\[[^\]]+\] (.+) - Concept Design$/)?.[1] || title || 'Untitled task';
}

export function reportRows(tasks, designers, period, now = Date.now()) {
  if (!period) return [];
  const monthly = period.length === 7;
  const first = monthly ? period + '-01' : period;
  const start = Date.parse(first + 'T00:00:00+05:30');
  const days = monthly ? new Date(Date.UTC(+period.slice(0, 4), +period.slice(5), 0)).getUTCDate() : 1;
  const end = start + days * 86400000;
  const names = new Map(designers.map(d => [String(d.id), d.name]));
  const rows = [];
  for (const task of tasks) {
    if (task.is_break || isBreakTask(task)) continue;
    const owner = String(task.user_id);
    const scheduled = String(task.task_date || '').slice(0, 10);
    const completedAt = parseUtcDate(task.completed_at);
    const completed = task.status === 'completed' && completedAt ? getIndianDateString(completedAt) : '';
    const people = new Map();
    const include = id => {
      if (!people.has(id)) people.set(id, []);
      return people.get(id);
    };
    if (names.has(owner) && (scheduled.startsWith(period) || completed.startsWith(period))) include(owner);
    const logs = task.time_logs || [];
    for (const log of logs) {
      const id = String(log.user_id ?? (task.delegated_by_id ? null : task.user_id));
      if (!names.has(id) || isBreakActivity(log.activity_type)) continue;
      const from = parseUtcDate(log.start_time)?.getTime();
      if (!Number.isFinite(from) || from >= end) continue;
      const running = !log.end_time && task.timer_status === 'running' && id === owner;
      const duration = running ? getEffectiveRunningDelta(new Date(from), now) : Number(log.duration_seconds || 0);
      const to = parseUtcDate(log.end_time)?.getTime() ?? from + duration * 1000;
      if (to > start && to > from) include(id).push([Math.max(start, from), Math.min(end, to)]);
    }
    for (const [id, intervals] of people) {
      // Older tasks can have a saved duration without individual sessions.
      const legacy = !logs.length && scheduled.startsWith(period) ? Number(task.total_active_seconds) || 0 : 0;
      rows.push({ task, project: projectName(task), id, designer: names.get(id), scheduled, completed,
        finished: id === owner && completed.startsWith(period), intervals, legacy,
        seconds: mergeTimeIntervals(intervals) + legacy });
    }
  }
  return rows;
}

export function summarize(rows) {
  const intervals = new Map();
  let seconds = 0;
  for (const row of rows) {
    if (!intervals.has(row.id)) intervals.set(row.id, []);
    intervals.get(row.id).push(...row.intervals);
    seconds += row.legacy;
  }
  for (const sessions of intervals.values()) seconds += mergeTimeIntervals(sessions);
  return {
    tasks: new Set(rows.map(r => r.task.id)).size,
    completed: rows.filter(r => r.finished).length,
    designers: intervals.size,
    projects: new Set(rows.map(r => r.project)).size,
    seconds
  };
}

export function groupReport(rows, by) {
  const groups = new Map();
  for (const row of rows) {
    const key = by === 'designer' ? row.id : row.project;
    if (!groups.has(key)) groups.set(key, { key, name: row[by], rows: [] });
    groups.get(key).rows.push(row);
  }
  return Array.from(groups.values(), group => ({ ...group, ...summarize(group.rows) }))
    .sort((a, b) => b.seconds - a.seconds || a.name.localeCompare(b.name));
}
