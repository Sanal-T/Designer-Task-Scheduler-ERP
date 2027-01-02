import React, { useEffect, useState } from 'react';
import AnimatedModal from './AnimatedModal';
import { Search } from 'lucide-react';
import { useEscapeKey } from '../utils/escapeStack';
import { completeProject, projectChoices, projectRequest, projectSummary } from '../utils/projectWork';
import { formatDurationExact as duration } from '../utils/timeUtils';

function ProjectSearch({ cards, value, onSelect, linking = false, children }) {
  const listId = React.useId();
  const [query, setQuery] = useState(null);
  const [index, setIndex] = useState(0);
  const open = query !== null;
  const label = linking ? 'Search cards by title, designer, date or ID' : 'Search projects by name or ID';
  const describe = t => linking
    ? [t.title, t.user_name, t.task_date, '#' + t.id].filter(Boolean).join(' · ')
    : `${t.title} · #${t.id} · ${t.closed ? 'Completed' : 'Open'}`;
  const selected = cards.find(t => String(t.id) === value);
  const terms = query?.trim().toLowerCase().split(/\s+/);
  const matches = open ? cards.filter(t => {
    const text = describe(t).toLowerCase();
    return terms.every(term => text.includes(term));
  }) : [];
  const active = matches[index];
  const close = () => { setQuery(null); setIndex(0); };
  useEscapeKey(close, open);
  function search(text) {
    setQuery(text);
    setIndex(0);
    if (linking && value) onSelect('');
  }
  function choose(card) {
    onSelect(String(card.id));
    close();
  }
  function navigate(e) {
    if (e.key === 'Enter' && active) {
      e.preventDefault();
      choose(active);
    } else if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      if (!open) return search('');
      const next = Math.max(0, Math.min(matches.length - 1, index + (e.key === 'ArrowDown' ? 1 : -1)));
      setIndex(next);
      document.getElementById(listId + '-' + next)?.scrollIntoView({ block: 'nearest' });
    }
  }
  return <div>
    <div className="flex gap-2">
      <div className="relative min-w-0 flex-1">
        <Search aria-hidden="true" className="absolute left-3 top-3 h-4 w-4 text-slate-400 pointer-events-none" />
        <input type="search" role="combobox" aria-label={label} placeholder={label} autoComplete="off"
          className="w-full rounded-lg bg-white dark:bg-slate-900 border border-slate-400/40 py-2 pl-9 pr-3 text-sm focus:ring-2 focus:ring-amber-500"
          aria-expanded={open} aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={active ? listId + '-' + index : undefined}
          value={query ?? (selected ? describe(selected) : '')}
          onFocus={() => setQuery('')} onClick={() => { if (!open) setQuery(''); }}
          onBlur={close} onChange={e => search(e.target.value)} onKeyDown={navigate} />
      </div>
      {children}
    </div>
    {open && <div id={listId} role="listbox" aria-label={label} onWheel={e => e.stopPropagation()}
      className="mt-1 max-h-56 overflow-y-auto rounded-lg border border-slate-400/30 text-sm">
      {matches.map((card, i) => <div key={card.id} id={listId + '-' + i} role="option" aria-selected={i === index}
        className={'cursor-pointer px-3 py-2 hover:bg-amber-500/15 ' + (i === index ? 'bg-amber-500/20' : '')}
        onMouseDown={e => e.preventDefault()} onClick={() => choose(card)}>{describe(card)}</div>)}
      {!matches.length && <div className="p-3" role="status">{linking ? 'No matching unlinked cards' : 'No matching projects'}</div>}
    </div>}
  </div>;
}

export default function ProjectDashboard({ tasks, theme, onClose }) {
  const [id, setId] = useState('');
  const [source, setSource] = useState('');
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [revision, refresh] = useState(0);
  const choices = projectChoices(tasks);
  const selected = choices.find(t => String(t.id) === id);
  const button = 'rounded-lg px-3 py-2 text-xs font-bold border border-slate-400/40 hover:bg-slate-500/10 disabled:opacity-40';

  useEffect(() => {
    let active = true;
    setError('');
    setReport(null);
    if (id) projectRequest('/' + id + '/report').then(data => {
      if (active) setReport(projectSummary(data));
    }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [id, revision]);

  async function link() {
    if (!window.confirm('Link this card and all its recorded time to the selected project?')) return;
    try {
      await projectRequest('/' + id + '/link', { source_id: Number(source) });
      setSource('');
      refresh(n => n+1);
    } catch (e) { setError(e.message); }
  }

  async function download(format) {
    try {
      const { exportWork } = await import('../utils/exportWork');
      await exportWork(report, format, id);
    } catch (e) { setError('Export failed. ' + e.message); }
  }

  return <AnimatedModal theme={theme} onClose={onClose} maxWidth="max-w-4xl">
    <div className="space-y-5 text-slate-900 dark:text-slate-100">
      <h2 className="text-xl font-extrabold">Project reports</h2>
      <ProjectSearch cards={choices} value={id} onSelect={next => { setId(next); setSource(''); }}>
        <button className={button} disabled={!id} onClick={() => refresh(n => n+1)}>Refresh</button>
      </ProjectSearch>
      {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
      {report && selected && <>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div><h3 className="text-lg font-bold">{report.title}</h3>
            <p className="text-xs opacity-75">All dates · Updated {new Date(report.asOf).toLocaleString()}</p></div>
          <div className="flex gap-2">
            <button className={button} onClick={() => download('pdf')}>Export PDF</button>
            <button className={button} onClick={() => download('xlsx')}>Export Excel</button>
          </div>
        </div>
        <div className="overflow-auto rounded-xl border border-slate-500/30">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-500/10"><tr>{['Designer','Task','Status','Duration'].map(h => <th className="p-3" key={h}>{h}</th>)}</tr></thead>
            {report.designers.map(person => <tbody key={person.rows[0].id}>
              {person.rows.map(r => <tr key={r.id} className="border-t border-slate-400/20">
                <td className="p-3">{person.name}</td><td className="p-3">{r.name}</td><td className="p-3">{r.status}</td>
                <td className="p-3 font-mono whitespace-nowrap">{duration(r.seconds)}</td>
              </tr>)}
              <tr className="bg-slate-400/10 font-semibold"><td colSpan={3} className="p-3">{person.name} total</td><td className="p-3">{duration(person.seconds)}</td></tr>
            </tbody>)}
            <tfoot className="bg-emerald-700 text-white font-bold"><tr><td colSpan={3} className="p-3">Project total</td><td className="p-3">{duration(report.seconds)}</td></tr></tfoot>
          </table>
        </div>
        <details className="text-sm"><summary className="cursor-pointer font-bold">Link an existing card</summary>
          <ProjectSearch linking value={source} onSelect={setSource}
            cards={tasks.filter(t => !t.project_key && !t.is_break && String(t.id) !== id)}>
            <button className={button} disabled={!source} onClick={link}>Link card</button>
          </ProjectSearch>
        </details>
        {!selected.closed && <button className="rounded-lg bg-emerald-700 text-white font-bold px-4 py-2 text-sm" onClick={async () => {
          if (await completeProject(id)) refresh(n => n+1);
        }}>Complete Project</button>}
      </>}
    </div>
  </AnimatedModal>;
}
