import { parseUtcDate, getEffectiveRunningDelta } from './timeUtils.js';

// Workshop, meetings and site visits count as work in the daily tracker.
export function personalBreak(activity, title) {
  return [activity, title].some(name => /^(?:lunch(?: ?break)?|(?:tea|coffee|meal|rest) break|break)$/i.test(name?.trim() || ''));
}

// Build the daily report from work sessions. A card can change hands between sessions.
export function dailyWork(tasks, designers, date, now = Date.now()) {
  const people = new Map(designers.map(d => [Number(d.id), d]));
  const from = date ? new Date(date + 'T00:00:00').getTime() : 0;
  const until = new Date(from);
  until.setDate(until.getDate() + 1);
  const rows = [];
  for (const task of tasks) {
    if (personalBreak(null, task.title)) continue;
    const byPerson = new Map();
    for (const log of task.time_logs || []) {
      if (!log?.start_time || personalBreak(log.activity_type)) continue;
      const userId = Number(log.user_id ?? (task.delegated_by_id ? null : task.user_id));
      const start = parseUtcDate(log.start_time)?.getTime();
      if (!userId || !Number.isFinite(start) || start >= now || (date && start >= until)) continue;
      const live = !log.end_time && task.timer_status === 'running';
      const recordedEnd = parseUtcDate(log.end_time)?.getTime();
      const seconds = live ? getEffectiveRunningDelta(new Date(start), now)
        : Number(log.duration_seconds ?? Math.floor((recordedEnd - start) / 1000));
      if (!Number.isFinite(seconds) || seconds < 1) continue;
      const end = Math.min(now, recordedEnd ?? start + seconds * 1000);
      const limit = date ? Math.min(end, until.getTime()) : end;
      for (let cursor = Math.max(start, from); cursor < limit;) {
        const midnight = new Date(cursor);
        midnight.setHours(24, 0, 0, 0);
        const stop = Math.min(midnight.getTime(), limit);
        const duration = Math.floor((stop - cursor) / 1000);
        if (duration > 0) {
          const running = live && stop === end && now - end < 1000 && (!date || now < until);
          if (!byPerson.has(userId)) {
            const person = people.get(userId);
            byPerson.set(userId, {
              ...task, user_id: userId, user_name: person?.name || log.user_name || task.user_name,
              user_specialization: person?.specialization || log.user_specialization || task.user_specialization,
              timer_status: 'paused', time_logs: [], total_active_seconds: 0
            });
          }
          const row = byPerson.get(userId);
          row.time_logs.push({ ...log, user_id: userId, start_time: new Date(cursor).toISOString(),
            end_time: running ? null : new Date(stop).toISOString(),
            duration_seconds: running ? 0 : (cursor === start && stop === end ? seconds : duration) });
          if (running) {
            row.timer_status = 'running';
            row.updated_at = new Date(cursor).toISOString();
          } else row.total_active_seconds += duration;
        }
        cursor = stop;
      }
    }
    rows.push(...byPerson.values());
  }
  return rows;
}
