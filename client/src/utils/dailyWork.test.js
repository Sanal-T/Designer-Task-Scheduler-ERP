import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyWork } from './dailyWork.js';

test('daily PDF supports multiple designers, dates and pages', async () => {
  const { createDailyReportPdf } = await import('./projectReportPdf.js');
  const entries = Array.from({ length: 40 }, (_, i) => ({
    taskTitle: 'Hall ' + i, clientName: 'Example', activityType: '3D Design',
    startTime: '10:00 AM', endTime: '10:01 AM', durationStr: '1m 00s', status: 'paused'
  }));
  const sections = ['A', 'B'].map((designer, i) => ({
    designer, date: '2027-01-0' + (i + 1), seconds: 2400, entries
  }));
  const pdf = await createDailyReportPdf({ period: 'All dates', sections, seconds: 4800, search: 'Hall' }).getBuffer();
  assert.equal(pdf.subarray(0, 4).toString(), '%PDF');
  assert.ok(pdf.toString('latin1').match(/\/Type \/Page\b/g).length > 1);
});

const day = '2027-01-01';
const now = new Date(day + 'T11:00:00').getTime();
const session = { user_id: 8, start_time: new Date(day + 'T10:00:00').toISOString(),
  end_time: new Date(day + 'T10:30:00').toISOString(), duration_seconds: 1800 };

test('daily rows need time on that date and follow the person who worked', () => {
  const rows = dailyWork([
    { id:1, task_date:day }, { id:2, task_date:'2026-12-30', status:'pending' },
    { id:3, completed_at:day, time_logs:[{...session, duration_seconds:0}] },
    { id:4, user_id:9, time_logs:[session, {...session,user_id:9,start_time:'2026-12-29T10:00:00Z',end_time:'2026-12-29T10:30:00Z'}] },
    { id:5, title:'Lunch Break', is_break:true, time_logs:[session] },
    { id:6, title:'Workshop', is_break:true, time_logs:[session] },
    { id:7, timer_status:'running', time_logs:[{...session,end_time:null,duration_seconds:0}] }
  ], [], day, now);
  assert.deepEqual(rows.map(r => [r.id,r.user_id,r.time_logs.length]), [[4,8,1],[6,8,1],[7,8,1]]);
});

test('work crossing midnight contributes only the time inside the selected day', () => {
  const card = { time_logs:[{user_id:8, start_time:new Date('2026-12-31T23:50:00').toISOString(),
    end_time:new Date(day + 'T00:20:00').toISOString(),duration_seconds:1800}] };
  assert.equal(dailyWork([card], [], day, now)[0].total_active_seconds, 1200);
  assert.equal(dailyWork([card], [], '2026-12-31', now)[0].total_active_seconds, 600);
});
