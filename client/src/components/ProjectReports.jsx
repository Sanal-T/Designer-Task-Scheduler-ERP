import React, { useMemo, useState } from 'react';
import { ChevronRight, FileText } from 'lucide-react';
import AnimatedModal from './AnimatedModal';
import { formatDurationExact as duration, getIndianDateString } from '../utils/timeUtils';
import { groupReport, reportRows, summarize } from '../utils/projectReport';

export default function ProjectReports({ tasks, designers, initialDate, initialBy = 'project', theme, onClose }) {
  const [date, setDate] = useState(initialDate || getIndianDateString());
  const [monthly, setMonthly] = useState(false);
  const [by, setBy] = useState(initialBy);
  const [designer, setDesigner] = useState('');
  const [project, setProject] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const period = monthly ? date.slice(0, 7) : date;
  const entries = useMemo(() => reportRows(tasks, designers, period), [tasks, designers, period]);
  const projects = [...new Set(entries.map(r => r.project))].sort((a, b) => a.localeCompare(b));
  const rows = entries.filter(r => (!designer || designer === r.id) && (!project || project === r.project));
  const totals = summarize(rows);
  const groups = groupReport(rows, by);
  const byProject = by === 'project';
  const onlyDesigner = designers.length === 1 ? designers[0] : null;
  const input = 'block w-full min-w-0 mt-1 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#10151c] p-2 text-sm font-medium';
  const tab = active => 'rounded-lg px-3 py-2 text-xs font-bold ' + (active ? 'bg-amber-400 text-slate-950' : 'hover:bg-slate-500/10');

  async function download() {
    setExporting(true);
    setExportError('');
    try {
      const { downloadProjectReport } = await import('../utils/projectReportPdf');
      await downloadProjectReport({
        period, monthly, project: project || 'All projects',
        designer: onlyDesigner?.name || rows.find(r => r.id === designer)?.designer || 'All designers',
        rows, totals, groups, by
      });
    } catch {
      setExportError('Could not export the PDF. Try again.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <AnimatedModal theme={theme} onClose={onClose} maxWidth="max-w-5xl">
      <div className="space-y-5 text-slate-900 dark:text-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-3 pr-10">
          <div>
            <h2 className="text-xl font-extrabold">Design work reports</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Tasks scheduled, worked on or completed in the selected period (IST).</p>
          </div>
          <button type="button" onClick={download} disabled={!rows.length || exporting} className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-40">
            <FileText size={16} /> {exporting ? 'Exporting PDF…' : 'Export PDF'}
          </button>
        </div>
        {exportError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{exportError}</p>}
        <div className="grid items-end gap-3 text-xs font-semibold sm:grid-cols-2 lg:grid-cols-[auto_1fr_1.5fr_1.2fr]">
          <div className="flex rounded-xl border border-slate-500/25 p-1">
            {[false, true].map(m => <button key={String(m)} aria-pressed={monthly === m} className={tab(monthly === m)}
              onClick={() => { setMonthly(m); setProject(''); }}>{m ? 'Monthly' : 'Daily'}</button>)}
          </div>
          <label>{monthly ? 'Month' : 'Date'}
            <input type={monthly ? 'month' : 'date'} className={input} value={period}
              onChange={e => { const value = e.target.value; setDate(monthly && value ? value + '-01' : value); setProject(''); }} />
          </label>
          <label className="min-w-0">Project
            <select className={input} value={project} onChange={e => setProject(e.target.value)}>
              <option value="">All projects</option>
              {projects.map(name => <option key={name}>{name}</option>)}
            </select>
          </label>
          {onlyDesigner ? (
            <div className="min-w-0">Designer
              <div className="mt-1 break-words rounded-lg bg-slate-500/10 p-2 text-sm">{onlyDesigner.name}</div>
            </div>
          ) : (
            <label className="min-w-0">Designer
              <select className={input} value={designer} onChange={e => setDesigner(e.target.value)}>
                <option value="">All designers</option>
                {designers.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </label>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {Object.entries({ Projects: totals.projects, Designers: totals.designers, Tasks: totals.tasks,
            'Completed in period': totals.completed, 'Work time': duration(totals.seconds) }).map(([label, value]) =>
            <div key={label} className="rounded-xl border border-slate-500/20 bg-slate-500/5 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
              <div className="mt-1 font-bold tabular-nums">{value}</div>
            </div>)}
        </div>
        <div className="flex gap-2">
          <button aria-pressed={byProject} className={tab(byProject)} onClick={() => setBy('project')}>By project</button>
          <button aria-pressed={!byProject} className={tab(!byProject)} onClick={() => setBy('designer')}>By designer</button>
        </div>
        {!groups.length ? <p className="py-6 text-center text-sm">No matching tasks. Try another period or filter.</p> : (
          <div className="overflow-x-auto rounded-xl border border-slate-500/25">
            <table className="w-full min-w-[620px] text-right text-sm tabular-nums">
              <thead className="bg-slate-500/10 text-xs">
                <tr><th className="p-3 text-left">{byProject ? 'Project' : 'Designer'}</th>
                  <th>{byProject ? 'Designers' : 'Projects'}</th><th>Tasks</th><th>Completed</th><th className="pr-3">Work time</th></tr>
              </thead>
              <tbody>
                {groups.map(g => <ReportGroup key={by + g.key} group={g} byProject={byProject} />)}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
          Expand a row for task details. Tasks without a project name use their title. Shared tasks count once in totals.
          Overlapping time counts once per designer. Older tasks without logs use saved time on the scheduled date.
        </p>
      </div>
    </AnimatedModal>
  );
}

function ReportGroup({ group, byProject }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <tr className="border-t border-slate-500/20 hover:bg-slate-500/5">
        <td className="w-[40%] p-3 text-left">
          <button aria-expanded={open} onClick={() => setOpen(!open)} className="flex items-center gap-2 text-left font-semibold [overflow-wrap:anywhere]">
            <ChevronRight size={15} className={'shrink-0 text-amber-500 ' + (open ? 'rotate-90' : '')} />{group.name}
          </button>
        </td>
        <td>{byProject ? group.designers : group.projects}</td><td>{group.tasks}</td><td>{group.completed}</td>
        <td className="pr-3 font-semibold">{duration(group.seconds)}</td>
      </tr>
      {open && group.rows.map(r => (
        <tr key={r.task.id + '-' + r.id} className="border-t border-slate-500/10 bg-slate-500/5 text-xs">
          <td colSpan={2} className="p-3 pl-9 text-left">
            <strong>{byProject ? r.designer : r.project}</strong>
            <div className="mt-1 break-words">#{r.task.id} · {r.task.title}</div>
          </td>
          <td colSpan={2} className="capitalize">{r.task.status}<br />{r.completed ? 'Completed ' + r.completed : 'Scheduled ' + r.scheduled}</td>
          <td className="pr-3">{duration(r.seconds)}</td>
        </tr>
      ))}
    </>
  );
}
