import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  ShieldCheck, Search, X, Mail, Phone, 
  Download, Briefcase, Building2, Layers, 
  LayoutGrid, Table as TableIcon, ChevronRight
} from 'lucide-react';
import { useScrollLock } from '../utils/scrollLock';
import { useEscapeKey } from '../utils/escapeStack';
import { exportAoaToExcel } from '../utils/excelExport';
import { isBreakTask } from '../utils/timeUtils';

function getInitials(name) {
  if (!name) return 'MG';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function ManagementStaffsModal({
  isOpen,
  onClose,
  managers = [],
  tasks = [],
  onOpenProfileModal,
  theme = 'light'
}) {
  const isLight = theme === 'light';
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('all'); // 'all' | 'front_office' | 'project' | 'executive'
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'table'

  // Scroll lock and Escape key handling
  useScrollLock(isOpen);
  useEscapeKey(onClose, isOpen);

  // Compute tasks dispatched statistics for each manager
  const managerStatsMap = useMemo(() => {
    const map = new Map();
    
    (managers || []).forEach(m => {
      map.set(Number(m.id), { total: 0, active: 0, completed: 0 });
    });

    (tasks || []).forEach(t => {
      if (isBreakTask(t)) return;
      
      const assignedId = Number(t.assigned_by_id);
      let matchedManagerId = null;

      if (assignedId && map.has(assignedId)) {
        matchedManagerId = assignedId;
      } else if (t.assigned_by_name) {
        const found = (managers || []).find(
          m => (m.name || '').trim().toLowerCase() === t.assigned_by_name.trim().toLowerCase()
        );
        if (found) matchedManagerId = Number(found.id);
      }

      if (matchedManagerId && map.has(matchedManagerId)) {
        const st = map.get(matchedManagerId);
        st.total += 1;
        if (t.status === 'completed') {
          st.completed += 1;
        } else if (t.status === 'in_progress' || t.status === 'pending') {
          st.active += 1;
        }
      }
    });

    return map;
  }, [managers, tasks]);

  // Overall counts for category tabs
  const categoryCounts = useMemo(() => {
    let fo = 0;
    let pm = 0;
    let exec = 0;

    (managers || []).forEach(m => {
      const spec = (m.specialization || '').toLowerCase();
      const dept = (m.department || '').toLowerCase();
      if (spec.includes('front office') || spec.includes('fo ') || dept.includes('front office')) {
        fo++;
      } else if (spec.includes('project') || dept.includes('project')) {
        pm++;
      } else {
        exec++;
      }
    });

    return { total: (managers || []).length, fo, pm, exec };
  }, [managers]);

  // Filtered managers list
  const filteredManagers = useMemo(() => {
    return (managers || []).filter(m => {
      const spec = (m.specialization || '').toLowerCase();
      const dept = (m.department || '').toLowerCase();

      // Category filter
      if (filterCategory === 'front_office') {
        const isFO = spec.includes('front office') || spec.includes('fo ') || dept.includes('front office');
        if (!isFO) return false;
      } else if (filterCategory === 'project') {
        const isPM = spec.includes('project') || dept.includes('project');
        if (!isPM) return false;
      } else if (filterCategory === 'executive') {
        const isOther = !(spec.includes('front office') || spec.includes('fo ') || dept.includes('front office') || spec.includes('project') || dept.includes('project'));
        if (!isOther) return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = (m.name || '').toLowerCase().includes(q);
        const matchSpec = (m.specialization || '').toLowerCase().includes(q);
        const matchDept = (m.department || '').toLowerCase().includes(q);
        const matchEmail = (m.email || '').toLowerCase().includes(q);
        const matchPhone = (m.phone || '').toLowerCase().includes(q);
        if (!matchName && !matchSpec && !matchDept && !matchEmail && !matchPhone) {
          return false;
        }
      }

      return true;
    });
  }, [managers, filterCategory, searchQuery]);

  // Export to Excel
  const handleExportExcel = () => {
    const headers = [
      'Staff ID',
      'Full Name',
      'Designation / Specialization',
      'Department',
      'System Role',
      'Email',
      'Phone',
      'Status',
      'Total Assigned Tasks',
      'Active Assignments',
      'Completed Assignments'
    ];

    const rows = filteredManagers.map((m, idx) => {
      const stats = managerStatsMap.get(Number(m.id)) || { total: 0, active: 0, completed: 0 };
      return [
        `#M${String(idx + 1).padStart(2, '0')}`,
        m.name || 'N/A',
        m.specialization || 'Management Staff',
        m.department || 'Executive Management',
        m.role || 'manager',
        m.email || 'N/A',
        m.phone || 'N/A',
        m.status || 'active',
        stats.total,
        stats.active,
        stats.completed
      ];
    });

    const exportData = [headers, ...rows];
    exportAoaToExcel(`Management_Staffs_Roster_${new Date().toISOString().split('T')[0]}`, 'Management Staffs', exportData);
  };

  if (!isOpen) return null;

  const modalContent = (
    <div 
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 modal-backdrop-overlay overscroll-contain modal-scroll-lock animate-backdrop-fade"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-4xl rounded-3xl shadow-2xl relative flex flex-col max-h-[90vh] overflow-hidden overscroll-contain modal-scroll-lock ring-1 ring-black/10 dark:ring-white/10 animate-modal-enter ${
          isLight
            ? 'bg-white border border-slate-200 text-slate-900 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.22)]'
            : 'bg-[#161b22] border border-[#30363d] text-[#e6edf3] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.7)]'
        }`}
      >
        {/* ================================================================= */}
        {/* CLEAN, MINIMAL HEADER                                             */}
        {/* ================================================================= */}
        <div className={`px-5 py-4 sm:px-6 border-b shrink-0 flex items-center justify-between gap-4 ${
          isLight ? 'bg-slate-50/70 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-2">
                <h2 className={`text-lg sm:text-xl font-heading font-black tracking-tight ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}>
                  Management Staffs
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                  {managers.length}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Executive management team overseeing operations & task assignments
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-2 shrink-0">
            <button
              type="button"
              onClick={handleExportExcel}
              className={`hidden sm:inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                isLight 
                  ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700 hover:text-amber-600 shadow-2xs' 
                  : 'bg-[#0d1117] hover:bg-[#21262d] border-[#30363d] text-slate-300 hover:text-amber-400'
              }`}
              title="Export roster to Excel (.xlsx)"
            >
              <Download className="w-3.5 h-3.5 text-amber-500" />
              <span>Export</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`p-1.5 rounded-xl transition ${
                isLight 
                  ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/60' 
                  : 'text-slate-400 hover:text-white hover:bg-[#21262d]'
              }`}
              title="Close (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ================================================================= */}
        {/* COMPACT SEARCH & FILTER CONTROLS STRIP                            */}
        {/* ================================================================= */}
        <div className={`px-5 py-2.5 sm:px-6 border-b flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0 ${
          isLight ? 'bg-white border-slate-100' : 'bg-[#0d1117] border-[#30363d]'
        }`}>
          {/* Search Bar */}
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by name, designation, email..."
              className={`w-full pl-8 pr-7 py-1.5 rounded-xl text-xs font-medium border transition focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                isLight 
                  ? 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400' 
                  : 'bg-[#161b22] border-[#30363d] text-white placeholder:text-slate-500'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Filter Pills & View Switcher */}
          <div className="flex items-center space-x-2">
            <div className={`inline-flex items-center p-0.5 rounded-xl border ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              <button
                type="button"
                onClick={() => setFilterCategory('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  filterCategory === 'all'
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-2xs'
                    : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                }`}
              >
                All ({categoryCounts.total})
              </button>
              <button
                type="button"
                onClick={() => setFilterCategory('front_office')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  filterCategory === 'front_office'
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-2xs'
                    : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                }`}
              >
                Front Office ({categoryCounts.fo})
              </button>
              <button
                type="button"
                onClick={() => setFilterCategory('project')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  filterCategory === 'project'
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-2xs'
                    : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                }`}
              >
                Project ({categoryCounts.pm})
              </button>
              <button
                type="button"
                onClick={() => setFilterCategory('executive')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  filterCategory === 'executive'
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-2xs'
                    : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                }`}
              >
                Other ({categoryCounts.exec})
              </button>
            </div>

            {/* View Mode Toggle */}
            <div className={`inline-flex items-center p-0.5 rounded-xl border ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1 rounded-lg transition ${
                  viewMode === 'grid'
                    ? 'bg-amber-500 text-slate-950'
                    : isLight ? 'text-slate-400 hover:text-slate-700' : 'text-slate-400 hover:text-white'
                }`}
                title="Grid View"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1 rounded-lg transition ${
                  viewMode === 'table'
                    ? 'bg-amber-500 text-slate-950'
                    : isLight ? 'text-slate-400 hover:text-slate-700' : 'text-slate-400 hover:text-white'
                }`}
                title="Table View"
              >
                <TableIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* MAIN BODY: SLEEK CARDS OR TABLE                                   */}
        {/* ================================================================= */}
        <div className="flex-1 overflow-y-auto overscroll-contain modal-scroll-lock p-5 sm:p-6">
          {filteredManagers.length === 0 ? (
            <div className="py-12 text-center">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mb-2.5">
                <Search className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                No matching staff found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                No results for "{searchQuery}".
              </p>
              <button
                type="button"
                onClick={() => { setSearchQuery(''); setFilterCategory('all'); }}
                className="mt-3 px-3 py-1 rounded-lg text-xs font-semibold bg-amber-500 text-slate-950 hover:bg-amber-400 transition"
              >
                Reset Filter
              </button>
            </div>
          ) : viewMode === 'grid' ? (
            /* ============================================================= */
            /* CLEAN & COMPACT 3x3 CARDS GRID                                */
            /* ============================================================= */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredManagers.map((m, idx) => {
                const stats = managerStatsMap.get(Number(m.id)) || { total: 0, active: 0, completed: 0 };
                const isFO = (m.specialization || '').toLowerCase().includes('front office') || (m.department || '').toLowerCase().includes('front office');
                const initials = getInitials(m.name);

                return (
                  <div
                    key={m.id}
                    onClick={() => onOpenProfileModal && onOpenProfileModal(m)}
                    className={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col justify-between group hover:-translate-y-0.5 select-none ${
                      isLight
                        ? 'bg-white hover:bg-slate-50/90 border-slate-200/90 hover:border-amber-400/90 hover:shadow-md'
                        : 'bg-[#161b22] hover:bg-[#1c2128] border-[#30363d] hover:border-amber-500/60 hover:shadow-lg'
                    }`}
                  >
                    {/* Top Identity Block */}
                    <div className="flex items-start gap-3">
                      {/* Avatar */}
                      <div className="relative shrink-0">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold font-heading text-xs border ${
                          isFO
                            ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
                            : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                        }`}>
                          {initials}
                        </div>
                        <span 
                          className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-[#161b22]"
                          title="Active"
                        />
                      </div>

                      {/* Name, Designation & Department */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <h4 className="text-sm font-bold font-heading text-slate-900 dark:text-white truncate group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                            {m.name}
                          </h4>
                          <span className="text-[10px] font-mono text-slate-400">
                            #M{String(idx + 1).padStart(2, '0')}
                          </span>
                        </div>

                        <div className="text-xs font-semibold text-amber-600 dark:text-amber-400 truncate mt-0.5">
                          {m.specialization || 'Management Staff'}
                        </div>

                        <div className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5">
                          {m.department || (isFO ? 'Front Office Operations' : 'Executive Management')}
                        </div>
                      </div>
                    </div>

                    {/* Bottom Strip: Compact Contact & Profile Trigger */}
                    <div className="mt-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                      {/* Left: Contact Icons & Dispatches */}
                      <div className="flex items-center space-x-1.5 min-w-0">
                        {m.email && (
                          <a
                            href={`mailto:${m.email}`}
                            onClick={(e) => e.stopPropagation()}
                            className="p-1 rounded-md text-slate-400 hover:text-amber-600 hover:bg-amber-500/10 transition"
                            title={`Email: ${m.email}`}
                          >
                            <Mail className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {m.phone && (
                          <a
                            href={`tel:${m.phone}`}
                            onClick={(e) => e.stopPropagation()}
                            className="p-1 rounded-md text-slate-400 hover:text-amber-600 hover:bg-amber-500/10 transition"
                            title={`Call: ${m.phone}`}
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {stats.total > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[#0d1117] px-2 py-0.5 rounded-md border border-slate-200 dark:border-[#30363d]">
                            <Layers className="w-3 h-3 text-amber-500" />
                            <span>{stats.total} tasks</span>
                          </span>
                        )}
                      </div>

                      {/* Right: Sleek Profile link */}
                      <div className="flex items-center text-[11px] font-bold text-amber-600 dark:text-amber-400 group-hover:translate-x-0.5 transition-transform shrink-0">
                        <span>Profile</span>
                        <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* ============================================================= */
            /* TABLE VIEW                                                    */
            /* ============================================================= */
            <div className={`rounded-2xl border overflow-hidden ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className={`border-b text-[10px] uppercase tracking-wider font-extrabold ${
                      isLight ? 'bg-slate-50/80 border-slate-200 text-slate-500' : 'bg-[#0d1117] border-[#30363d] text-slate-400'
                    }`}>
                      <th className="py-2.5 px-4">Staff Member</th>
                      <th className="py-2.5 px-4">Designation</th>
                      <th className="py-2.5 px-4">Department</th>
                      <th className="py-2.5 px-4">Contact</th>
                      <th className="py-2.5 px-4 text-center">Tasks</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {filteredManagers.map((m, idx) => {
                      const stats = managerStatsMap.get(Number(m.id)) || { total: 0, active: 0, completed: 0 };
                      const isFO = (m.specialization || '').toLowerCase().includes('front office') || (m.department || '').toLowerCase().includes('front office');
                      const initials = getInitials(m.name);

                      return (
                        <tr 
                          key={m.id}
                          onClick={() => onOpenProfileModal && onOpenProfileModal(m)}
                          className={`transition-colors cursor-pointer ${
                            isLight ? 'hover:bg-amber-50/20' : 'hover:bg-[#1c2128]'
                          }`}
                        >
                          <td className="py-2.5 px-4">
                            <div className="flex items-center space-x-2.5">
                              <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs border ${
                                isFO
                                  ? 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                                  : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                              }`}>
                                {initials}
                              </div>
                              <div className="font-semibold text-slate-900 dark:text-white">
                                {m.name}
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-4 font-medium text-amber-600 dark:text-amber-400">
                            {m.specialization || 'Management Staff'}
                          </td>
                          <td className="py-2.5 px-4 text-slate-500">
                            {m.department || (isFO ? 'Front Office' : 'Management')}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                            {m.email || m.phone || '—'}
                          </td>
                          <td className="py-2.5 px-4 text-center font-mono">
                            {stats.total > 0 ? `${stats.total} (${stats.active} active)` : '—'}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <span className="text-amber-600 font-bold hover:underline">
                              Profile →
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* ================================================================= */}
        {/* SLIM FOOTER BAR                                                   */}
        {/* ================================================================= */}
        <div className={`px-5 py-3 sm:px-6 border-t flex items-center justify-between text-xs shrink-0 ${
          isLight ? 'bg-slate-50/90 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
        }`}>
          <span className="text-slate-500 dark:text-slate-400">
            Showing <strong className="text-slate-900 dark:text-white">{filteredManagers.length}</strong> of{' '}
            <strong className="text-slate-900 dark:text-white">{managers.length}</strong> Staff Members
          </span>

          <button
            type="button"
            onClick={onClose}
            className={`px-3 py-1 rounded-xl text-xs font-semibold border transition ${
              isLight 
                ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700 shadow-2xs' 
                : 'bg-[#161b22] hover:bg-[#21262d] border-[#30363d] text-slate-300'
            }`}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
