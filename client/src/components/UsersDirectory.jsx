import React, { useState, useMemo } from 'react';
import { 
  Users, UserCheck, ShieldCheck, Mail, Phone, Briefcase, Search, 
  Filter, Plus, Download, RefreshCw, LayoutGrid, Table as TableIcon,
  CheckCircle2, Clock, Eye, Edit3, Sparkles, Truck, Wrench, Layers, 
  ExternalLink, Copy, Check, ChevronRight, UserPlus, AlertCircle,
  ArrowDownAZ, ArrowUpZA
} from 'lucide-react';
import { matchAccount, scoreAccountMatch } from '../utils/searchMatcher';
import { exportAoaToExcel } from '../utils/excelExport';


export default function UsersDirectory({
  allEmployees = [],
  designers = [],
  managers = [],
  employees = [],
  tasks = [],
  currentUser = null,
  onOpenAddDesignerModal,
  onOpenEditDesignerModal,
  onOpenEditManagerModal,
  onOpenProfileModal,
  onAllocateWork,
  initialCategory = 'all',
  theme = 'light'
}) {
  const isLight = theme === 'light';

  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory); // 'all' | 'management' | 'designer' | 'fabrication' | 'technician' | 'fleet' | 'accounts' | 'facility' | 'tech'

  // Sync selectedCategory whenever initialCategory prop changes (e.g. from URL query params)
  React.useEffect(() => {
    if (initialCategory) {
      setSelectedCategory(initialCategory);
    }
  }, [initialCategory]);
  const [viewMode, setViewMode] = useState(() => {
    try {
      return localStorage.getItem('users_directory_view_mode') || 'table';
    } catch {
      return 'table';
    }
  }); // Dense table view as default
  const [sortDirection, setSortDirection] = useState('asc'); // 'asc' (A to Z) | 'desc' (Z to A)
  const [copiedField, setCopiedField] = useState(null);

  const handleViewModeChange = (mode) => {
    setViewMode(mode);
    try {
      localStorage.setItem('users_directory_view_mode', mode);
    } catch {}
  };

  // Consolidated Full User List
  const fullList = useMemo(() => {
    if (allEmployees && allEmployees.length > 0) return allEmployees;
    return [...managers, ...designers, ...employees];
  }, [allEmployees, managers, designers, employees]);

  // Copy helper
  const handleCopy = (text, fieldKey) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(fieldKey);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Categorize accounts
  const counts = useMemo(() => {
    let mgmt = 0;
    let des = 0;
    let fab = 0;
    let tech = 0;
    let fleet = 0;
    let acc = 0;
    let maint = 0;
    let dev = 0;

    fullList.forEach(u => {
      const r = (u.role || '').toLowerCase();
      const s = (u.specialization || '').toLowerCase();
      const d = (u.department || '').toLowerCase();

      if (r === 'accounts' || d.includes('accounts') || d.includes('finance')) acc++;
      else if (r === 'management' || r === 'manager' || r === 'director' || s.includes('manager') || s.includes('director') || s.includes('executive')) mgmt++;
      else if (r === 'designer' || s.includes('designer')) des++;
      else if (s.includes('welder') || d.includes('welding') || d.includes('fabrication')) fab++;
      else if (s.includes('technician') || s.includes('operator') || d.includes('production') || s.includes('cnc')) tech++;
      else if (s.includes('driver') || d.includes('fleet') || d.includes('transport')) fleet++;
      else if (s.includes('house keeping') || d.includes('maintenance')) maint++;
      else if (r === 'developer' || s.includes('developer') || d.includes('engineering')) dev++;
    });

    return { total: fullList.length, mgmt, des, fab, tech, fleet, acc, maint, dev };
  }, [fullList]);

  // Filter & Search
  const filteredUsers = useMemo(() => {
    let list = fullList;

    // Category Filter
    if (selectedCategory !== 'all') {
      list = list.filter(u => {
        const r = (u.role || '').toLowerCase();
        const s = (u.specialization || '').toLowerCase();
        const d = (u.department || '').toLowerCase();

        switch (selectedCategory) {
          case 'management':
            return (r === 'management' || r === 'manager' || r === 'director' || s.includes('manager') || s.includes('director') || s.includes('executive')) && !(r === 'accounts' || d.includes('accounts') || d.includes('finance'));
          case 'designer':
            return r === 'designer' || s.includes('designer');
          case 'fabrication':
            return s.includes('welder') || d.includes('welding') || d.includes('fabrication');
          case 'technician':
            return s.includes('technician') || s.includes('operator') || d.includes('production') || s.includes('cnc');
          case 'fleet':
            return s.includes('driver') || d.includes('fleet') || d.includes('transport');
          case 'accounts':
            return r === 'accounts' || d.includes('accounts') || d.includes('finance');
          case 'facility':
            return s.includes('house keeping') || d.includes('maintenance');
          case 'tech':
            return r === 'developer' || s.includes('developer') || d.includes('engineering');
          default:
            return true;
        }
      });
    }

    // Primary alphabetical sort by Name
    list = [...list].sort((a, b) => {
      const nameA = (a.name || '').trim();
      const nameB = (b.name || '').trim();
      const cmp = nameA.localeCompare(nameB, undefined, { sensitivity: 'base' });
      return sortDirection === 'desc' ? -cmp : cmp;
    });

    // Search query: rank by match relevance, with alphabetical order as tie-breaker
    if (searchQuery.trim()) {
      list = list
        .filter(u => matchAccount(u, searchQuery))
        .sort((a, b) => {
          const scoreDiff = scoreAccountMatch(b, searchQuery) - scoreAccountMatch(a, searchQuery);
          if (scoreDiff !== 0) return scoreDiff;
          const nameA = (a.name || '').trim();
          const nameB = (b.name || '').trim();
          const cmp = nameA.localeCompare(nameB, undefined, { sensitivity: 'base' });
          return sortDirection === 'desc' ? -cmp : cmp;
        });
    }

    return list;
  }, [fullList, selectedCategory, searchQuery, sortDirection]);

  // Stable Universal Alphabetical ID Map (strictly 1 to 76 in A -> Z order across entire company)
  const alphabeticalIdMap = useMemo(() => {
    const sorted = [...fullList].sort((a, b) => {
      const nameA = (a.name || '').trim();
      const nameB = (b.name || '').trim();
      return nameA.localeCompare(nameB, undefined, { sensitivity: 'base' });
    });
    const map = new Map();
    sorted.forEach((u, idx) => {
      map.set(u.id, idx + 1);
    });
    return map;
  }, [fullList]);

  // Export Directory to Excel
  const handleExportExcel = () => {
    const headers = ['User ID', 'Full Name', 'Designation / Specialization', 'Department', 'System Role', 'Email', 'Phone', 'Status', 'Last Active'];
    const rows = filteredUsers.map(u => [
      `#${alphabeticalIdMap.get(u.id) || u.display_id || u.id}`,
      u.name || '',
      u.specialization || 'Staff',
      u.department || 'Operations',
      u.role || 'employee',
      u.email || 'N/A',
      u.phone || 'N/A',
      u.status || 'active',
      u.last_login_at || 'Never'
    ]);

    exportAoaToExcel([headers, ...rows], `InterExt_Users_Directory_${selectedCategory}`);
  };

  // Helper badge color
  const getDeptColor = (u) => {
    const s = (u.specialization || '').toLowerCase();
    const d = (u.department || '').toLowerCase();
    const r = (u.role || '').toLowerCase();

    if (r === 'director' || s.includes('director')) return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
    if (r === 'management' || r === 'manager' || s.includes('manager')) return 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30';
    if (r === 'designer' || s.includes('designer')) return 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30';
    if (s.includes('welder') || d.includes('welding')) return 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30';
    if (s.includes('technician') || s.includes('operator')) return 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30';
    if (s.includes('driver')) return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    if (r === 'accounts' || d.includes('accounts')) return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
    return 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30';
  };

  return (
    <div className="space-y-6 animate-fade-slide">
      
      {/* 1. DIRECTORY HEADER & PRIMARY ACTIONS */}
      <div className={`p-6 sm:p-8 rounded-[28px] border transition-all ${
        isLight ? 'bg-white border-slate-200/90 shadow-sm' : 'bg-[#161b22] border-[#30363d] shadow-md'
      }`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center space-x-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-lg shadow-amber-500/25 shrink-0">
              <Users className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center space-x-2.5">
                <h2 className="text-2xl font-heading font-black text-slate-900 dark:text-white tracking-tight">
                  Users & Staff Directory
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-extrabold bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                  {fullList.length} Verified Accounts
                </span>
              </div>
              <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
                Unified corporate roster of all organization employees, executive managers, active designers, production technicians, fabrication welders, fleet drivers, and accounts personnel.
              </p>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex items-center space-x-2.5 shrink-0 self-start lg:self-auto">
            {onOpenAddDesignerModal && (
              <button
                type="button"
                onClick={onOpenAddDesignerModal}
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-95 text-slate-950 font-extrabold text-xs transition shadow-md shadow-amber-500/20 flex items-center space-x-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Add User Profile</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportExcel}
              className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold transition flex items-center space-x-2 cursor-pointer active:scale-95 ${
                isLight ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700' : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-200'
              }`}
              title="Download entire directory as Excel spreadsheet"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Export Excel</span>
            </button>
          </div>
        </div>

        {/* STATS OVERVIEW RIBBON */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 mt-6 pt-6 border-t border-slate-200/80 dark:border-slate-800">
          <div 
            onClick={() => setSelectedCategory('all')}
            className={`p-3 rounded-2xl border cursor-pointer transition-all ${
              selectedCategory === 'all'
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-400 font-black ring-1 ring-amber-500/30'
                : isLight ? 'bg-slate-50 border-slate-200/80 hover:bg-slate-100/80 text-slate-600' : 'bg-[#1c2128] border-slate-800 hover:bg-[#21262d] text-slate-300'
            }`}
          >
            <div className="text-[11px] font-bold uppercase tracking-wider opacity-70">Total Staff</div>
            <div className="text-xl font-black font-mono mt-0.5">{counts.total}</div>
          </div>

          <div 
            onClick={() => setSelectedCategory('management')}
            className={`p-3 rounded-2xl border cursor-pointer transition-all ${
              selectedCategory === 'management'
                ? 'bg-blue-500/15 border-blue-500/40 text-blue-600 dark:text-blue-400 font-black ring-1 ring-blue-500/30'
                : isLight ? 'bg-slate-50 border-slate-200/80 hover:bg-slate-100/80 text-slate-600' : 'bg-[#1c2128] border-slate-800 hover:bg-[#21262d] text-slate-300'
            }`}
          >
            <div className="text-[11px] font-bold uppercase tracking-wider opacity-70">Management</div>
            <div className="text-xl font-black font-mono mt-0.5">{counts.mgmt}</div>
          </div>

          <div 
            onClick={() => setSelectedCategory('designer')}
            className={`p-3 rounded-2xl border cursor-pointer transition-all ${
              selectedCategory === 'designer'
                ? 'bg-purple-500/15 border-purple-500/40 text-purple-600 dark:text-purple-400 font-black ring-1 ring-purple-500/30'
                : isLight ? 'bg-slate-50 border-slate-200/80 hover:bg-slate-100/80 text-slate-600' : 'bg-[#1c2128] border-slate-800 hover:bg-[#21262d] text-slate-300'
            }`}
          >
            <div className="text-[11px] font-bold uppercase tracking-wider opacity-70">Designers</div>
            <div className="text-xl font-black font-mono mt-0.5">{counts.des}</div>
          </div>

          <div 
            onClick={() => setSelectedCategory('fabrication')}
            className={`p-3 rounded-2xl border cursor-pointer transition-all ${
              selectedCategory === 'fabrication'
                ? 'bg-orange-500/15 border-orange-500/40 text-orange-600 dark:text-orange-400 font-black ring-1 ring-orange-500/30'
                : isLight ? 'bg-slate-50 border-slate-200/80 hover:bg-slate-100/80 text-slate-600' : 'bg-[#1c2128] border-slate-800 hover:bg-[#21262d] text-slate-300'
            }`}
          >
            <div className="text-[11px] font-bold uppercase tracking-wider opacity-70">Welders</div>
            <div className="text-xl font-black font-mono mt-0.5">{counts.fab}</div>
          </div>

          <div 
            onClick={() => setSelectedCategory('technician')}
            className={`p-3 rounded-2xl border cursor-pointer transition-all ${
              selectedCategory === 'technician'
                ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-600 dark:text-cyan-400 font-black ring-1 ring-cyan-500/30'
                : isLight ? 'bg-slate-50 border-slate-200/80 hover:bg-slate-100/80 text-slate-600' : 'bg-[#1c2128] border-slate-800 hover:bg-[#21262d] text-slate-300'
            }`}
          >
            <div className="text-[11px] font-bold uppercase tracking-wider opacity-70">Technicians</div>
            <div className="text-xl font-black font-mono mt-0.5">{counts.tech}</div>
          </div>

          <div 
            onClick={() => setSelectedCategory('fleet')}
            className={`p-3 rounded-2xl border cursor-pointer transition-all ${
              selectedCategory === 'fleet'
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 font-black ring-1 ring-emerald-500/30'
                : isLight ? 'bg-slate-50 border-slate-200/80 hover:bg-slate-100/80 text-slate-600' : 'bg-[#1c2128] border-slate-800 hover:bg-[#21262d] text-slate-300'
            }`}
          >
            <div className="text-[11px] font-bold uppercase tracking-wider opacity-70">Fleet Drivers</div>
            <div className="text-xl font-black font-mono mt-0.5">{counts.fleet}</div>
          </div>

          <div 
            onClick={() => setSelectedCategory('accounts')}
            className={`p-3 rounded-2xl border cursor-pointer transition-all ${
              selectedCategory === 'accounts'
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-400 font-black ring-1 ring-rose-500/30'
                : isLight ? 'bg-slate-50 border-slate-200/80 hover:bg-slate-100/80 text-slate-600' : 'bg-[#1c2128] border-slate-800 hover:bg-[#21262d] text-slate-300'
            }`}
          >
            <div className="text-[11px] font-bold uppercase tracking-wider opacity-70">Accounts</div>
            <div className="text-xl font-black font-mono mt-0.5">{counts.acc}</div>
          </div>

          <div 
            onClick={() => setSelectedCategory('facility')}
            className={`p-3 rounded-2xl border cursor-pointer transition-all ${
              selectedCategory === 'facility'
                ? 'bg-teal-500/15 border-teal-500/40 text-teal-600 dark:text-teal-400 font-black ring-1 ring-teal-500/30'
                : isLight ? 'bg-slate-50 border-slate-200/80 hover:bg-slate-100/80 text-slate-600' : 'bg-[#1c2128] border-slate-800 hover:bg-[#21262d] text-slate-300'
            }`}
          >
            <div className="text-[11px] font-bold uppercase tracking-wider opacity-70">Maintenance</div>
            <div className="text-xl font-black font-mono mt-0.5">{counts.maint}</div>
          </div>
        </div>
      </div>

      {/* 2. SEARCH, CATEGORY PILLS & VIEW CONTROLS */}
      <div className={`p-4 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
        isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d]'
      }`}>
        
        {/* Instant Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, role, welder, driver, phone, email..."
            className={`w-full pl-9 pr-9 py-2.5 rounded-xl border text-xs font-bold transition focus:outline-none focus:ring-2 focus:ring-amber-500 ${
              isLight
                ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e]'
            }`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white"
            >
              ✕
            </button>
          )}
        </div>

        {/* View Controls & Match Count */}
        <div className="flex items-center justify-between md:justify-end gap-2.5 sm:gap-3 shrink-0">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
            Showing <strong className="text-slate-900 dark:text-white">{filteredUsers.length}</strong> of {fullList.length} users
          </span>

          {/* Alphabetical Sort Toggle */}
          <button
            type="button"
            onClick={() => setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition select-none cursor-pointer ${
              isLight 
                ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700' 
                : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-[#e6edf3]'
            }`}
            title={`Sort alphabetically: currently ${sortDirection === 'asc' ? 'A to Z' : 'Z to A'}. Click to reverse.`}
          >
            {sortDirection === 'asc' ? (
              <>
                <ArrowDownAZ className="w-3.5 h-3.5 text-amber-500" />
                <span>A → Z</span>
              </>
            ) : (
              <>
                <ArrowUpZA className="w-3.5 h-3.5 text-amber-500" />
                <span>Z → A</span>
              </>
            )}
          </button>

          <div className={`flex items-center p-1 rounded-xl border ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
          }`}>
            <button
              type="button"
              onClick={() => handleViewModeChange('grid')}
              className={`p-1.5 rounded-lg transition ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-[#30363d] text-amber-600 dark:text-amber-400 shadow-xs'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-white'
              }`}
              title="Grid Card View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleViewModeChange('table')}
              className={`p-1.5 rounded-lg transition ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-[#30363d] text-amber-600 dark:text-amber-400 shadow-xs'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-white'
              }`}
              title="Dense Table View"
            >
              <TableIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 3. USERS DISPLAY (GRID OR TABLE) */}
      {filteredUsers.length === 0 ? (
        <div className={`p-12 text-center rounded-3xl border ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div className="w-14 h-14 mx-auto mb-3 rounded-3xl bg-slate-100 dark:bg-[#21262d] flex items-center justify-center text-slate-400">
            <Users className="w-7 h-7" />
          </div>
          <h4 className="text-sm font-extrabold text-slate-800 dark:text-white">No Employees Found</h4>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            No employee records match "{searchQuery}" under the selected category.
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        /* GRID VIEW (Full Screen Responsive 4-Column Layout) */
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-4 gap-4 sm:gap-5">
          {filteredUsers.map(u => {
            const isManager = u.role === 'manager' || u.role === 'management' || u.role === 'director';
            const isDesigner = u.role === 'designer';
            const badgeCls = getDeptColor(u);

            return (
              <div 
                key={u.id}
                className={`p-5 rounded-2xl border transition-all duration-200 relative group flex flex-col justify-between hover:shadow-lg ${
                  isLight 
                    ? 'bg-white border-slate-200 hover:border-amber-400' 
                    : 'bg-[#161b22] border-[#30363d] hover:border-amber-500/80 shadow-md'
                }`}
              >
                <div>
                  {/* Top: Avatar, Name & Designation */}
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 font-black text-sm flex items-center justify-center shrink-0 shadow-xs">
                        {u.name ? u.name.charAt(0) : 'U'}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center space-x-2">
                          <h4 className="font-extrabold text-sm text-slate-900 dark:text-white truncate">
                            {u.name}
                          </h4>
                          <span className="text-[10px] font-mono text-slate-400 font-bold shrink-0">
                            #{alphabeticalIdMap.get(u.id) || u.display_id || u.id}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-amber-600 dark:text-amber-400 truncate mt-0.5">
                          {u.specialization || u.role || 'Staff Member'}
                        </div>
                      </div>
                    </div>

                    {/* Department Tag */}
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border uppercase tracking-wider shrink-0 ${badgeCls}`}>
                      {u.department || (isDesigner ? 'Design' : isManager ? 'Management' : 'Operations')}
                    </span>
                  </div>

                  {/* Contact Strip */}
                  <div className="space-y-1.5 py-3 border-y border-slate-100 dark:border-slate-800/80 text-xs">
                    {/* Email */}
                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                      <div className="flex items-center space-x-2 min-w-0 pr-2">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate font-mono text-[11px] select-all">
                          {u.email || 'No email registered'}
                        </span>
                      </div>
                      {u.email && (
                        <button
                          type="button"
                          onClick={() => handleCopy(u.email, `email-${u.id}`)}
                          className="text-slate-400 hover:text-amber-500 p-1 rounded-md transition"
                          title="Copy email"
                        >
                          {copiedField === `email-${u.id}` ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>

                    {/* Phone */}
                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                      <div className="flex items-center space-x-2 min-w-0 pr-2">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="font-mono text-[11px] select-all">
                          {u.phone || <span className="text-slate-400 italic">No phone set</span>}
                        </span>
                      </div>
                      {u.phone && (
                        <div className="flex items-center space-x-1">
                          <button
                            type="button"
                            onClick={() => handleCopy(u.phone, `phone-${u.id}`)}
                            className="text-slate-400 hover:text-amber-500 p-1 rounded-md transition"
                            title="Copy phone"
                          >
                            {copiedField === `phone-${u.id}` ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                          <a
                            href={`tel:${u.phone}`}
                            className="text-emerald-500 hover:text-emerald-600 p-1 rounded-md transition"
                            title="Call phone"
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Footer Buttons */}
                <div className="mt-4 pt-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenProfileModal && onOpenProfileModal(u)}
                    className={`flex-1 py-1.5 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center space-x-1.5 active:scale-95 cursor-pointer ${
                      isLight 
                        ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800' 
                        : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-200'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5 text-amber-500" />
                    <span>View Profile</span>
                  </button>

                  {/* Allocate Work Shortcut */}
                  {onAllocateWork && (
                    <button
                      type="button"
                      onClick={() => onAllocateWork(u)}
                      className="p-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/20 transition active:scale-95 cursor-pointer"
                      title="Allocate Work / Task to this employee"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  )}

                  {/* Edit Profile Button */}
                  {((isDesigner && onOpenEditDesignerModal) || (onOpenEditManagerModal)) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isDesigner && onOpenEditDesignerModal) onOpenEditDesignerModal(u);
                        else if (onOpenEditManagerModal) onOpenEditManagerModal(u);
                      }}
                      className="p-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition active:scale-95 cursor-pointer"
                      title="Edit Profile, Designation & Contact"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <div className={`rounded-2xl border overflow-x-auto ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className={`border-b font-extrabold uppercase tracking-wider text-[11px] ${
                isLight ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-[#1c2128] border-slate-800 text-slate-400'
              }`}>
                <th 
                  className="py-3.5 px-4 cursor-pointer hover:text-amber-500 transition select-none"
                  onClick={() => setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc')}
                  title={`Sort by Employee Name (${sortDirection === 'asc' ? 'A → Z' : 'Z → A'})`}
                >
                  <div className="flex items-center space-x-1.5">
                    <span>Employee</span>
                    {sortDirection === 'asc' ? (
                      <ArrowDownAZ className="w-3.5 h-3.5 text-amber-500" />
                    ) : (
                      <ArrowUpZA className="w-3.5 h-3.5 text-amber-500" />
                    )}
                  </div>
                </th>
                <th className="py-3.5 px-4">Designation</th>
                <th className="py-3.5 px-4">Department</th>
                <th className="py-3.5 px-4">Contact Details</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredUsers.map(u => {
                const isManager = u.role === 'manager' || u.role === 'management' || u.role === 'director';
                const isDesigner = u.role === 'designer';
                const badgeCls = getDeptColor(u);

                return (
                  <tr key={u.id} className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center space-x-2.5">
                        <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 font-extrabold text-xs flex items-center justify-center shrink-0">
                          {u.name ? u.name.charAt(0) : 'U'}
                        </div>
                        <div>
                          <div className="font-extrabold text-slate-900 dark:text-white">
                            {u.name}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">
                            ID: #{alphabeticalIdMap.get(u.id) || u.display_id || u.id}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {u.specialization || u.role || 'Staff'}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border uppercase tracking-wider ${badgeCls}`}>
                        {u.department || (isDesigner ? 'Design' : isManager ? 'Management' : 'Operations')}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px]">
                      <div>{u.email || <span className="text-slate-400 font-sans italic">No email</span>}</div>
                      {u.phone && <div className="text-slate-400 text-[10px]">{u.phone}</div>}
                    </td>

                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        u.status === 'active' 
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' 
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}>
                        {u.status || 'active'}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end space-x-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenProfileModal && onOpenProfileModal(u)}
                          className="px-2.5 py-1 rounded-lg border text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                        >
                          Profile
                        </button>
                        {onAllocateWork && (
                          <button
                            type="button"
                            onClick={() => onAllocateWork(u)}
                            className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-extrabold shadow-xs transition hover:bg-amber-600"
                          >
                            Allocate
                          </button>
                        )}
                        {((isDesigner && onOpenEditDesignerModal) || (onOpenEditManagerModal)) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (isDesigner && onOpenEditDesignerModal) onOpenEditDesignerModal(u);
                              else if (onOpenEditManagerModal) onOpenEditManagerModal(u);
                            }}
                            className="p-1 rounded-lg border text-slate-400 hover:text-slate-600 dark:hover:text-white"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

    </div>
  );
}
