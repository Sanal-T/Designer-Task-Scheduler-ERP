import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  Users, Plus, Calendar, CheckCircle2, Clock, AlertTriangle, 
  Trash2, UserPlus, Flame, Search, Layers, TrendingUp,
  LayoutGrid, Kanban, ShieldCheck, Edit3, Settings, Mail
} from 'lucide-react';

export default function ManagerDashboard({ 
  designers, tasks, onOpenTaskModal, onOpenAddDesignerModal, onOpenEditDesignerModal, onDeleteTask, selectedDate, setSelectedDate, theme, onUpdateTaskStatus 
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const viewMode = searchParams.get('tab') || 'roster';

  const setViewMode = (modeName) => {
    setSearchParams({ tab: modeName }, { replace: true });
  };
  const [selectedDesignerFilter, setSelectedDesignerFilter] = useState('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const isLight = theme === 'light';
  const todayStr = new Date().toISOString().split('T')[0];

  // Filter tasks
  const filteredTasks = tasks.filter((t) => {
    if (selectedDate && t.task_date !== selectedDate) return false;
    if (selectedDesignerFilter !== 'all' && t.user_id !== Number(selectedDesignerFilter)) return false;
    if (selectedStatusFilter !== 'all' && t.status !== selectedStatusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = t.title.toLowerCase().includes(q);
      const matchDesc = (t.description || '').toLowerCase().includes(q);
      const matchDesigner = (t.user_name || '').toLowerCase().includes(q);
      if (!matchTitle && !matchDesc && !matchDesigner) return false;
    }
    return true;
  });

  // Statistics for selected date
  const dateTasks = tasks.filter(t => !selectedDate || t.task_date === selectedDate);
  const totalCount = dateTasks.length;
  const completedCount = dateTasks.filter(t => t.status === 'completed').length;
  const pendingCount = dateTasks.filter(t => t.status === 'pending').length;
  const incompleteCount = dateTasks.filter(t => t.status === 'incomplete').length;

  const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Kanban Lists
  const pendingTasksList = filteredTasks.filter(t => t.status === 'pending');
  const completedTasksList = filteredTasks.filter(t => t.status === 'completed');
  const incompleteTasksList = filteredTasks.filter(t => t.status === 'incomplete');

  const getPriorityBadge = (priority) => {
    switch (priority) {
      case 'high':
        return (
          <span class={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
            isLight 
              ? 'bg-rose-50 text-rose-700 border-rose-200' 
              : 'bg-[#231517] text-rose-300 border-rose-800/40'
          }`}>
            <Flame class="w-3.5 h-3.5 text-rose-500" />
            <span>High Priority</span>
          </span>
        );
      case 'medium':
        return (
          <span class={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
            isLight 
              ? 'bg-amber-50 text-amber-700 border-amber-200' 
              : 'bg-[#1e1910] text-amber-300 border-amber-800/40'
          }`}>
            <span>Medium Priority</span>
          </span>
        );
      default:
        return (
          <span class={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
            isLight 
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
              : 'bg-[#121d17] text-emerald-300 border-emerald-800/40'
          }`}>
            <span>Low Priority</span>
          </span>
        );
    }
  };

  return (
    <div class="w-full px-6 lg:px-10 py-6 space-y-6">
      
      {/* Top Banner Control Section */}
      <div class={`rounded-2xl p-6 lg:p-8 border shadow-sm transition-colors ${
        isLight
          ? 'bg-white text-slate-900 border-slate-200'
          : 'bg-[#161b22] text-[#e6edf3] border-[#30363d]'
      }`}>
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div class={`inline-flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-semibold mb-3 border ${
              isLight
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-[#21262d] text-blue-400 border-[#30363d]'
            }`}>
              <ShieldCheck class="w-3.5 h-3.5 text-blue-500" />
              <span>Front Office Team Management & Dispatch</span>
            </div>
            <h2 class={`text-2xl lg:text-3xl font-extrabold tracking-tight ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
              Designer Roster & Task Management
            </h2>
            <p class={`text-xs sm:text-sm mt-1 max-w-2xl font-medium leading-relaxed ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
              Manage designer profiles under your team (add, edit, delete), assign daily tasks, push mid-day emergency jobs, and track progress.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={onOpenAddDesignerModal}
              class={`px-4 py-2.5 text-xs font-semibold rounded-xl transition border flex items-center space-x-2 shadow-sm active:scale-95 ${
                isLight
                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                  : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-[#c9d1d9]'
              }`}
            >
              <UserPlus class="w-4 h-4 text-blue-500" />
              <span>Add New Designer</span>
            </button>

            <button
              onClick={() => onOpenTaskModal()}
              class="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow-sm flex items-center space-x-2 transition active:scale-95"
            >
              <Plus class="w-4 h-4" />
              <span>Assign New Task</span>
            </button>
          </div>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        
        {/* Total Tasks */}
        <div class={`rounded-2xl p-5 border transition-all duration-200 card-interactive ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div class="flex items-center justify-between">
            <span class={`text-xs font-bold tracking-wide ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Total Scheduled</span>
            <div class={`h-10 w-10 rounded-xl flex items-center justify-center border ${
              isLight ? 'bg-blue-50 text-blue-600 border-blue-100' : 'bg-[#21262d] text-blue-400 border-[#30363d]'
            }`}>
              <Layers class="w-5 h-5" />
            </div>
          </div>
          <div class="mt-3 flex items-baseline justify-between">
            <div class={`text-3xl font-extrabold ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>{totalCount}</div>
            <span class="text-xs font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1">
              <TrendingUp class="w-3.5 h-3.5" />
              {completionPct}% Done
            </span>
          </div>
          <div class={`w-full h-2 rounded-full mt-3 overflow-hidden ${isLight ? 'bg-slate-100' : 'bg-[#21262d]'}`}>
            <div class="bg-blue-600 h-full rounded-full transition-all duration-500" style={{ width: `${completionPct}%` }}></div>
          </div>
        </div>

        {/* Completed */}
        <div class={`rounded-2xl p-5 border transition-all duration-200 card-interactive ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-emerald-600 dark:text-emerald-400 tracking-wide">Completed Tasks</span>
            <div class={`h-10 w-10 rounded-xl flex items-center justify-center border ${
              isLight ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-[#121d17] text-emerald-400 border-emerald-800/40'
            }`}>
              <CheckCircle2 class="w-5 h-5" />
            </div>
          </div>
          <div class="mt-3 flex items-baseline justify-between">
            <div class="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">{completedCount}</div>
            <span class="text-xs font-bold text-emerald-700 dark:text-emerald-300">Finished Today</span>
          </div>
          <p class={`text-xs font-medium mt-3 ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Checked off by designers</p>
        </div>

        {/* Pending */}
        <div class={`rounded-2xl p-5 border transition-all duration-200 card-interactive ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-amber-600 dark:text-amber-400 tracking-wide">Pending Tasks</span>
            <div class={`h-10 w-10 rounded-xl flex items-center justify-center border ${
              isLight ? 'bg-amber-50 text-amber-600 border-amber-100' : 'bg-[#1e1910] text-amber-400 border-amber-800/40'
            }`}>
              <Clock class="w-5 h-5" />
            </div>
          </div>
          <div class="mt-3 flex items-baseline justify-between">
            <div class="text-3xl font-extrabold text-amber-600 dark:text-amber-400">{pendingCount}</div>
            <span class="text-xs font-bold text-amber-700 dark:text-amber-300">In Progress</span>
          </div>
          <p class={`text-xs font-medium mt-3 ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Awaiting designer completion</p>
        </div>

        {/* Incomplete / Blocked */}
        <div class={`rounded-2xl p-5 border transition-all duration-200 card-interactive ${
          incompleteCount > 0 
            ? (isLight ? 'bg-rose-50/70 border-rose-200' : 'border-rose-800/40 bg-[#231517]')
            : (isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]')
        }`}>
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-rose-600 dark:text-rose-400 tracking-wide">Incomplete / Blocked</span>
            <div class={`h-10 w-10 rounded-xl flex items-center justify-center border ${
              isLight ? 'bg-rose-50 text-rose-600 border-rose-100' : 'bg-[#231517] text-rose-400 border-rose-800/40'
            }`}>
              <AlertTriangle class="w-5 h-5" />
            </div>
          </div>
          <div class="mt-3 flex items-baseline justify-between">
            <div class="text-3xl font-extrabold text-rose-600 dark:text-rose-400">{incompleteCount}</div>
            <span class="text-xs font-bold text-rose-600 dark:text-rose-400">Needs Attention</span>
          </div>
          <p class={`text-xs font-semibold mt-3 ${incompleteCount > 0 ? 'text-rose-700 dark:text-rose-300' : (isLight ? 'text-slate-500' : 'text-[#8b949e]')}`}>
            {incompleteCount > 0 ? `${incompleteCount} issues reported by team` : 'No reported blockers'}
          </p>
        </div>

      </div>

      {/* View Switcher Toolbar */}
      <div class={`border rounded-2xl p-4 flex flex-col lg:flex-row items-center justify-between gap-4 transition-all shadow-sm ${
        isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
      }`}>
        
        <div class="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          
          {/* View Mode Switcher Pills */}
          <div class={`p-1 rounded-xl border flex items-center space-x-1 ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
          }`}>
            <button
              onClick={() => setViewMode('roster')}
              class={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === 'roster'
                  ? 'bg-blue-600 text-white shadow-sm font-bold'
                  : isLight ? 'text-slate-600 hover:bg-slate-200' : 'text-[#8b949e] hover:bg-[#30363d]'
              }`}
            >
              <Users class="w-3.5 h-3.5" />
              <span>Designer Roster & Profiles</span>
            </button>

            <button
              onClick={() => setViewMode('grid')}
              class={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === 'grid'
                  ? 'bg-blue-600 text-white shadow-sm font-bold'
                  : isLight ? 'text-slate-600 hover:bg-slate-200' : 'text-[#8b949e] hover:bg-[#30363d]'
              }`}
            >
              <LayoutGrid class="w-3.5 h-3.5" />
              <span>Grid View</span>
            </button>

            <button
              onClick={() => setViewMode('pipeline')}
              class={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === 'pipeline' || viewMode === 'kanban'
                  ? 'bg-blue-600 text-white shadow-sm font-bold'
                  : isLight ? 'text-slate-600 hover:bg-slate-200' : 'text-[#8b949e] hover:bg-[#30363d]'
              }`}
            >
              <Layers class="w-3.5 h-3.5" />
              <span>Task Pipeline</span>
            </button>
          </div>

          {/* Date Picker */}
          <div class={`flex items-center space-x-2 border px-3.5 py-1.5 rounded-xl ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
          }`}>
            <Calendar class="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              class={`bg-transparent text-xs font-semibold focus:outline-none ${
                isLight ? 'text-slate-900' : 'text-[#e6edf3]'
              }`}
            />
            {selectedDate !== todayStr && (
              <button
                onClick={() => setSelectedDate(todayStr)}
                class="text-[11px] text-blue-600 hover:text-blue-700 dark:text-blue-400 font-bold ml-1"
              >
                Today
              </button>
            )}
          </div>

          {/* Designer Filter */}
          <div class={`flex items-center space-x-2 border px-3.5 py-1.5 rounded-xl ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
          }`}>
            <Users class="w-4 h-4 text-slate-500 dark:text-[#8b949e]" />
            <select
              value={selectedDesignerFilter}
              onChange={(e) => setSelectedDesignerFilter(e.target.value)}
              class={`bg-transparent text-xs font-semibold focus:outline-none cursor-pointer ${
                isLight ? 'text-slate-800' : 'text-[#c9d1d9]'
              }`}
            >
              <option value="all" class={isLight ? 'bg-white text-slate-800' : 'bg-[#161b22] text-[#e6edf3]'}>All Designers</option>
              {designers.map((d) => (
                <option key={d.id} value={d.id} class={isLight ? 'bg-white text-slate-800' : 'bg-[#161b22] text-[#e6edf3]'}>{d.name}</option>
              ))}
            </select>
          </div>

        </div>

        {/* Search Input */}
        <div class="relative w-full lg:w-72">
          <Search class={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${isLight ? 'text-slate-400' : 'text-[#8b949e]'}`} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search designer or task..."
            class={`w-full border rounded-xl pl-9 pr-3.5 py-2 text-xs font-medium focus:outline-none transition ${
              isLight 
                ? 'bg-slate-50 border-slate-200 text-slate-800 placeholder-slate-400 focus:border-blue-500' 
                : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-blue-500'
            }`}
          />
        </div>

      </div>

      {/* VIEWS */}

      {/* 1. DESIGNER ROSTER & PROFILE MANAGEMENT VIEW */}
      {viewMode === 'roster' && (
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {designers.map(designer => {
            const dTasks = tasks.filter(t => t.user_id === designer.id && (!selectedDate || t.task_date === selectedDate));
            const dDone = dTasks.filter(t => t.status === 'completed').length;
            const dPending = dTasks.filter(t => t.status === 'pending').length;
            const dBlocked = dTasks.filter(t => t.status === 'incomplete').length;
            const dPct = dTasks.length > 0 ? Math.round((dDone / dTasks.length) * 100) : 0;

            const isOnline = designer.status !== 'on_leave' && designer.status !== 'inactive';

            return (
              <div key={designer.id} class={`p-6 rounded-2xl border shadow-sm transition-all card-interactive flex flex-col justify-between ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`}>
                <div>
                  
                  {/* Designer Header with Edit Button */}
                  <div class="flex items-start justify-between mb-4">
                    <div class="flex items-center space-x-3">
                      <div class="relative">
                        <div class={`h-12 w-12 rounded-xl flex items-center justify-center font-extrabold text-base border ${
                          isLight ? 'bg-blue-50 text-blue-600 border-blue-100' : 'bg-[#21262d] text-blue-400 border-[#30363d]'
                        }`}>
                          {designer.name.charAt(0)}
                        </div>
                        <span class={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 ${
                          isLight ? 'border-white' : 'border-[#161b22]'
                        } ${isOnline ? 'bg-emerald-500 dot-online' : 'bg-amber-500'}`}></span>
                      </div>

                      <div>
                        <h4 class={`font-extrabold text-base ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>{designer.name}</h4>
                        <p class="text-xs text-slate-500 dark:text-[#8b949e] font-semibold">{designer.specialization || 'Graphic Designer'}</p>
                        {designer.email && (
                          <p class="text-[11px] text-slate-400 dark:text-[#8b949e] font-medium flex items-center gap-1 mt-0.5">
                            <Mail class="w-3 h-3 text-slate-400 dark:text-[#8b949e]" />
                            <span>{designer.email}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Edit Profile Button */}
                    <button
                      onClick={() => onOpenEditDesignerModal(designer)}
                      class={`p-2 rounded-xl border text-xs font-semibold transition flex items-center space-x-1 ${
                        isLight 
                          ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700' 
                          : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-[#c9d1d9]'
                      }`}
                      title="Edit Designer Profile"
                    >
                      <Edit3 class="w-4 h-4 text-blue-500" />
                      <span class="hidden sm:inline">Edit</span>
                    </button>
                  </div>

                  {/* Workload Progress Bar */}
                  <div class="space-y-1.5 mb-4">
                    <div class="flex items-center justify-between text-xs font-semibold">
                      <span class="text-slate-400 dark:text-[#8b949e]">Daily Workload</span>
                      <span class="text-blue-600 dark:text-blue-400 font-extrabold">{dPct}% Done ({dDone}/{dTasks.length})</span>
                    </div>
                    <div class={`w-full h-2.5 rounded-full overflow-hidden ${isLight ? 'bg-slate-100' : 'bg-[#21262d]'}`}>
                      <div class="bg-blue-600 h-full rounded-full transition-all duration-500" style={{ width: `${dPct}%` }}></div>
                    </div>
                  </div>

                  {/* Quick Stat Pill Grid */}
                  <div class="grid grid-cols-3 gap-2.5 text-center text-xs mb-4">
                    <div class={`p-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}>
                      <div class="font-extrabold text-amber-600 dark:text-amber-400 text-sm">{dPending}</div>
                      <div class="text-slate-500 dark:text-[#8b949e] font-semibold text-[11px]">Pending</div>
                    </div>
                    <div class={`p-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}>
                      <div class="font-extrabold text-emerald-600 dark:text-emerald-400 text-sm">{dDone}</div>
                      <div class="text-slate-500 dark:text-[#8b949e] font-semibold text-[11px]">Completed</div>
                    </div>
                    <div class={`p-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}>
                      <div class="font-extrabold text-rose-600 dark:text-rose-400 text-sm">{dBlocked}</div>
                      <div class="text-slate-500 dark:text-[#8b949e] font-semibold text-[11px]">Blocked</div>
                    </div>
                  </div>

                </div>

                {/* Manager Action Buttons per Designer */}
                <div class="pt-3 border-t border-slate-200 dark:border-[#30363d] flex items-center space-x-2">
                  <button
                    onClick={() => onOpenTaskModal(designer.id)}
                    class="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition shadow-sm flex items-center justify-center space-x-1.5 active:scale-95"
                  >
                    <Plus class="w-3.5 h-3.5" />
                    <span>Assign Task</span>
                  </button>

                  <button
                    onClick={() => onOpenEditDesignerModal(designer)}
                    class={`p-2 rounded-xl border text-xs font-semibold transition ${
                      isLight 
                        ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700' 
                        : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-[#c9d1d9]'
                    }`}
                    title="Manage Profile Settings"
                  >
                    <Settings class="w-4 h-4" />
                  </button>
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* 2. TASK PIPELINE */}
      {(viewMode === 'pipeline' || viewMode === 'kanban') && (
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div class={`rounded-2xl p-5 border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
            <div class="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-[#30363d]">
              <span class="font-bold text-amber-600 dark:text-amber-400 text-xs uppercase tracking-wider">Pending ({pendingTasksList.length})</span>
              <span class="w-2 h-2 rounded-full bg-amber-500"></span>
            </div>
            <div class="space-y-3">
              {pendingTasksList.map(task => (
                <div key={task.id} class={`p-4 rounded-xl border shadow-sm space-y-2 card-interactive ${
                  isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}>
                  <div class="flex items-center justify-between text-xs font-bold">
                    <span class="text-blue-600 dark:text-blue-400">{task.user_name}</span>
                    {getPriorityBadge(task.priority)}
                  </div>
                  <h4 class={`font-bold text-sm ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>{task.title}</h4>
                  <div class="flex items-center justify-between pt-2 text-[11px] text-slate-400 dark:text-[#8b949e] font-medium">
                    <span>{task.task_date}</span>
                    <button onClick={() => onUpdateTaskStatus(task.id, 'completed')} class="px-2.5 py-1 bg-emerald-50 text-emerald-700 dark:bg-[#121d17] dark:text-emerald-300 rounded-lg font-bold hover:bg-emerald-600 hover:text-white transition">Complete ✓</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div class={`rounded-2xl p-5 border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
            <div class="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-[#30363d]">
              <span class="font-bold text-emerald-600 dark:text-emerald-400 text-xs uppercase tracking-wider">Completed ({completedTasksList.length})</span>
              <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
            </div>
            <div class="space-y-3">
              {completedTasksList.map(task => (
                <div key={task.id} class={`p-4 rounded-xl border shadow-sm space-y-2 card-interactive ${
                  isLight ? 'bg-emerald-50/50 border-emerald-200' : 'bg-[#121d17] border-emerald-800/40'
                }`}>
                  <div class="flex items-center justify-between text-xs font-bold">
                    <span class="text-emerald-700 dark:text-emerald-300">{task.user_name}</span>
                    {getPriorityBadge(task.priority)}
                  </div>
                  <h4 class="font-bold text-sm line-through text-slate-400 dark:text-[#8b949e]">{task.title}</h4>
                </div>
              ))}
            </div>
          </div>

          <div class={`rounded-2xl p-5 border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
            <div class="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-[#30363d]">
              <span class="font-bold text-rose-600 dark:text-rose-400 text-xs uppercase tracking-wider">Blocked / Incomplete ({incompleteTasksList.length})</span>
              <span class="w-2 h-2 rounded-full bg-rose-500"></span>
            </div>
            <div class="space-y-3">
              {incompleteTasksList.map(task => (
                <div key={task.id} class={`p-4 rounded-xl border shadow-sm space-y-2 card-interactive ${
                  isLight ? 'bg-rose-50/70 border-rose-200' : 'bg-[#231517] border-rose-800/40'
                }`}>
                  <div class="flex items-center justify-between text-xs font-bold">
                    <span class="text-rose-700 dark:text-rose-300">{task.user_name}</span>
                    {getPriorityBadge(task.priority)}
                  </div>
                  <h4 class="font-bold text-sm text-rose-900 dark:text-rose-200">{task.title}</h4>
                  {task.reason && <p class="text-xs italic text-rose-800 dark:text-rose-300">"{task.reason}"</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. GRID CARDS VIEW */}
      {viewMode === 'grid' && (
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredTasks.length === 0 ? (
            <div class={`col-span-full border rounded-2xl p-16 text-center ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              <Clock class="w-10 h-10 text-slate-400 dark:text-[#8b949e] mx-auto mb-3" />
              <h3 class={`text-base font-bold ${isLight ? 'text-slate-800' : 'text-[#e6edf3]'}`}>No tasks found for this view</h3>
              <p class="text-xs text-slate-400 dark:text-[#8b949e] mt-1 max-w-sm mx-auto">
                Click "Assign New Task" above to add new work for your designers.
              </p>
            </div>
          ) : (
            filteredTasks.map((task) => {
              const isCompleted = task.status === 'completed';
              const isIncomplete = task.status === 'incomplete';

              return (
                <div
                  key={task.id}
                  class={`rounded-2xl p-5 border transition-all duration-200 shadow-sm flex flex-col justify-between card-interactive ${
                    isCompleted
                      ? (isLight ? 'bg-emerald-50/50 border-emerald-200' : 'border-emerald-800/40 bg-[#121d17]')
                      : isIncomplete
                      ? (isLight ? 'bg-rose-50/70 border-rose-200' : 'border-rose-800/40 bg-[#231517]')
                      : task.is_midday
                      ? (isLight ? 'bg-amber-50/60 border-amber-200' : 'border-amber-800/40 bg-[#161b22]')
                      : (isLight ? 'bg-white border-slate-200 hover:border-slate-300' : 'bg-[#161b22] border-[#30363d] hover:border-[#8b949e]')
                  }`}
                >
                  <div class="space-y-3">
                    
                    {/* Designer & Badges */}
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <span class={`px-3 py-1 border text-xs font-bold rounded-lg flex items-center space-x-1.5 ${
                        isLight 
                          ? 'bg-slate-50 border-slate-200 text-slate-700' 
                          : 'bg-[#21262d] border-[#30363d] text-[#c9d1d9]'
                      }`}>
                        <Users class="w-3.5 h-3.5 text-blue-500" />
                        <span>{task.user_name}</span>
                      </span>

                      {getPriorityBadge(task.priority)}
                    </div>

                    {/* Title & Description */}
                    <div>
                      <h3 class={`text-base font-bold leading-snug ${
                        isCompleted 
                          ? 'line-through text-slate-400 dark:text-[#8b949e]' 
                          : (isLight ? 'text-slate-900' : 'text-[#e6edf3]')
                      }`}>
                        {task.title}
                      </h3>

                      {task.description && (
                        <p class={`text-xs mt-2.5 p-3 rounded-xl border leading-relaxed font-medium ${
                          isLight 
                            ? 'bg-slate-50 border-slate-200 text-slate-600' 
                            : 'bg-[#21262d] border-[#30363d] text-[#c9d1d9]'
                        }`}>
                          {task.description}
                        </p>
                      )}
                    </div>

                    {/* Reported Reason Callout */}
                    {isIncomplete && task.reason && (
                      <div class={`border rounded-xl p-3 text-xs space-y-1 ${
                        isLight 
                          ? 'bg-rose-50 border-rose-200 text-rose-900' 
                          : 'bg-[#231517] border-rose-800/40 text-rose-300'
                      }`}>
                        <div class="font-bold flex items-center space-x-1.5 text-rose-700 dark:text-rose-400">
                          <AlertTriangle class="w-4 h-4" />
                          <span>Designer Non-Completion Reason:</span>
                        </div>
                        <p class={`italic font-semibold text-xs ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                          "{task.reason}"
                        </p>
                      </div>
                    )}

                  </div>

                  {/* Footer Bar */}
                  <div class="mt-4 pt-3.5 border-t border-slate-200 dark:border-[#30363d] flex items-center justify-between">
                    <div class="flex items-center space-x-2">
                      {task.is_midday === 1 && (
                        <span class="px-2.5 py-0.5 rounded text-[10px] font-bold bg-amber-500 text-amber-950 uppercase tracking-wider">
                          Mid-Day Push
                        </span>
                      )}
                      <span class={`text-xs font-medium ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
                        {task.task_date}
                      </span>
                    </div>

                    <div class="flex items-center space-x-2">
                      {isCompleted && (
                        <span class="px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-[#121d17] dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40 text-xs font-bold flex items-center space-x-1">
                          <CheckCircle2 class="w-3.5 h-3.5" />
                          <span>Completed</span>
                        </span>
                      )}

                      {isIncomplete && (
                        <span class="px-3 py-1 rounded-lg bg-rose-50 text-rose-700 dark:bg-[#231517] dark:text-rose-300 border border-rose-200 dark:border-rose-800/40 text-xs font-bold flex items-center space-x-1">
                          <AlertTriangle class="w-3.5 h-3.5" />
                          <span>Blocked</span>
                        </span>
                      )}

                      {task.status === 'pending' && (
                        <span class="px-3 py-1 rounded-lg bg-amber-50 text-amber-700 dark:bg-[#1e1910] dark:text-amber-300 border border-amber-200 dark:border-amber-800/40 text-xs font-bold flex items-center space-x-1">
                          <Clock class="w-3.5 h-3.5" />
                          <span>Pending</span>
                        </span>
                      )}

                      <button
                        onClick={() => onDeleteTask(task.id)}
                        class={`p-1.5 rounded-lg transition ${
                          isLight 
                            ? 'text-slate-400 hover:text-rose-600 hover:bg-slate-100' 
                            : 'text-[#8b949e] hover:text-rose-400 hover:bg-[#21262d]'
                        }`}
                        title="Delete Task"
                      >
                        <Trash2 class="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                </div>
              );
            })
          )}
        </div>
      )}

    </div>
  );
}
