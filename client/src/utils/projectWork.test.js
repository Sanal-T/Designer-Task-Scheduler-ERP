import test from 'node:test';
import assert from 'node:assert/strict';
import { projectSummary, projectChoices } from './projectWork.js';
import { buildWorkExport } from './exportWork.js';
import * as XLSX from 'xlsx';

test('same titles remain separate until explicitly linked, even with an older source card', () => {
  const cards = [{id:1,title:'Hall'}, {id:2,title:'Hall'}];
  assert.equal(projectChoices(cards).length,2);
  assert.deepEqual(projectChoices(cards.map(t => ({...t,project_key:'card-2'}))).map(t=>t.id), [2]);
});

test('project report credits individual sessions and repeats, with consistent export totals', async () => {
  const session = (work_key, activity_type, duration_seconds, user_id = 1) => ({
    work_key, activity_type, duration_seconds, user_id, user_name: user_id === 1 ? 'A' : 'B',
    end_time:'2027-01-02T09:00:00Z', work_completed_at:'2027-01-02T09:00:00Z'
  });
  const report = projectSummary({asOf: Date.parse('2027-01-02T10:00:00Z'), cards:[
    {title:'Hall',time_logs:[session('first','3D',7200),session('second','2D',1800),
      session('first','3D',900),session('third','3D',0),session(null,'Lunch Break',1800)]},
    {title:'Hall',timer_status:'running',time_logs:[
      {work_key:'fourth',activity_type:'3D',user_id:2,user_name:'B',start_time:'2027-01-02T09:00:00Z'}]}
  ]});
  assert.equal(report.seconds,13500);
  assert.deepEqual(report.designers.map(p => p.seconds),[9900,3600]);
  assert.deepEqual(report.designers[0].rows.map(r => r.seconds),[1800,8100,0]);
  assert.deepEqual(report.designers[0].rows.map(r => r.name),['2D','3D #1','3D #2']);
  const book = await buildWorkExport(report,'xlsx');
  const sheet = XLSX.read(XLSX.write(book,{bookType:'xlsx',type:'buffer'})).Sheets['Project hours'];
  assert.equal(sheet.D9.v * 86400,report.seconds);
  const pdf = await buildWorkExport(report,'pdf');
  const bytes = await pdf.getBuffer();
  assert.equal(bytes.subarray(0,4).toString(),'%PDF');
});
