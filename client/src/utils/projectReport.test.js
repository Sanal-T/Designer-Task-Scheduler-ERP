import test from 'node:test';
import assert from 'node:assert/strict';
import { groupReport, reportRows, summarize } from './projectReport.js';

const designers = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }];
const task = {
  id: 5, title: '[Signage] Lobby - Concept Design', task_date: '2026-11-30',
  user_id: 2, status: 'completed', completed_at: '2026-12-01T08:00:00Z',
  time_logs: [
    { user_id: 1, start_time: '2026-11-30T18:00:00Z', end_time: '2026-11-30T19:00:00Z' },
    { user_id: 2, start_time: '2026-12-01T07:00:00Z', end_time: '2026-12-01T08:00:00Z' }
  ]
};

test('IST month boundary splits sessions and credits each designer once', () => {
  assert.equal(summarize(reportRows([task], designers, '2026-11')).seconds, 1800);
  const rows = reportRows([task], designers, '2026-12-01');
  assert.deepEqual(summarize(rows), { tasks: 1, completed: 1, designers: 2, projects: 1, seconds: 5400 });
  assert.equal(groupReport(rows, 'project')[0].name, 'Lobby');
  assert.deepEqual(groupReport(rows, 'designer').map(g => [g.name, g.seconds, g.completed]), [['B', 3600, 1], ['A', 1800, 0]]);
});

test('monthly totals merge overlapping work, exclude breaks and include scheduled tasks', () => {
  const extra = { ...task, id: 6, title: 'Reception', status: 'pending', time_logs: [task.time_logs[1]] };
  const tasks = [task, extra, { ...extra, id: 7, title: 'Lunch Break' },
    { ...extra, id: 8, title: 'Lobby', task_date: '2026-12-31', time_logs: [] }];
  assert.deepEqual(summarize(reportRows(tasks, designers, '2026-12')),
    { tasks: 3, completed: 1, designers: 2, projects: 2, seconds: 5400 });
  assert.equal(reportRows(tasks, designers, '2027-01').length, 0);
});
