import React, { useState } from 'react';
import { 
  CheckCircle2, Clock, AlertTriangle, Calendar, 
  CheckSquare, Bell, Flame, Trophy
} from 'lucide-react';

export default function DesignerPopup({ designer, tasks, onUpdateTaskStatus, onOpenReportModal, newMiddayTaskAlert, theme }) {
  const [activeTab, setActiveTab] = useState('today'); // 'today', 'upcoming', 'completed'

  const isLight = theme === 'light';
  const todayStr = new Date().toISOString().split('T')[0];

  const designerTasks = tasks.filter(t => t.user_id === designer.id);

  const todayTasks = designerTasks.filter(t => t.task_date === todayStr);
  const pendingToday = todayTasks.filter(t => t.status === 'pending');
  const completedToday = todayTasks.filter(t => t.status === 'completed');

  const upcomingTasks = designerTasks.filter(t => t.task_date > todayStr);
  const pastCompleted = designerTasks.filter(t => t.status === 'completed');

  const completionPct = todayTasks.length > 0 ? Math.round((completedToday.length / todayTasks.length) * 100) : 0;

  const displayedTasks = activeTab === 'today' 
    ? todayTasks 
    : (activeTab === 'upcoming' ? upcomingTasks : pastCompleted);

  const getPriorityBadge = (priority) => {
    switch (priority) {
      case 'high':
        return (
          <span class={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
            isLight 
              ? 'bg-rose-50 text-rose-700 border-rose-200' 
              : 'bg-rose-950/40 text-rose-400 border-rose-800/60'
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
              : 'bg-amber-950/40 text-amber-400 border-amber-800/60'
          }`}>
            <span>Medium Priority</span>
          </span>
        );
      default:
        return (
          <span class={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
            isLight 
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
              : 'bg-emerald-950/40 text-emerald-400 border-emerald-800/60'
          }`}>
            <span>Low Priority</span>
          </span>
        );
    }
  };

  return (
    <div class="w-full px-6 lg:px-10 py-6 space-y-6">
      
      {/* Midday New Task Push Notification Banner */}
      {newMiddayTaskAlert && (
        <div class="bg-amber-500 rounded-2xl p-4 text-amber-950 shadow-lg flex items-center justify-between animate-bounce border border-amber-600">
          <div class="flex items-center space-x-3">
            <div class="p-2 bg-amber-600 text-white rounded-xl">
              <Bell class="w-5 h-5" />
            </div>
            <div>
              <h4 class="font-extrabold text-sm">New Mid-Day Task Assigned!</h4>
              <p class="text-xs font-medium text-amber-900">
                The Front Office Manager has just pushed a new task to your workstation.
              </p>
            </div>
          </div>
          <span class="px-3 py-1 bg-amber-950 text-amber-100 text-xs font-extrabold rounded-lg uppercase tracking-wider">
            Urgent Update
          </span>
        </div>
      )}

      {/* Designer Hero Header (Dynamic Light & Dark Theme) */}
      <div class={`rounded-2xl p-6 lg:p-8 border shadow-sm transition-colors ${
        isLight
          ? 'bg-white text-slate-900 border-slate-200'
          : 'bg-slate-900 text-white border-slate-800'
      }`}>
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <div class={`inline-flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-semibold mb-3 border ${
              isLight
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-slate-800 text-slate-300 border-slate-700'
            }`}>
              <Calendar class="w-3.5 h-3.5 text-blue-500" />
              <span>Designer Morning Workstation</span>
            </div>
            <h2 class={`text-2xl lg:text-3xl font-extrabold tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Welcome back, <span class="text-blue-600 dark:text-blue-400">{designer?.name}</span>
            </h2>
            <p class={`text-xs sm:text-sm mt-1 font-medium flex items-center gap-2 ${isLight ? 'text-slate-500' : 'text-slate-300'}`}>
              <span>{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
            </p>
          </div>

          {/* Progress Pill Counter */}
          <div class={`flex items-center gap-4 border px-5 py-3.5 rounded-xl shrink-0 ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/80 border-slate-700'
          }`}>
            <div>
              <div class={`text-xs font-semibold ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Today's Progress</div>
              <div class={`text-2xl font-extrabold ${isLight ? 'text-slate-900' : 'text-white'}`}>{completionPct}% Complete</div>
              <div class={`text-[11px] font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>{completedToday.length} of {todayTasks.length} tasks done</div>
            </div>
            <div class="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center font-extrabold text-xs text-blue-600 dark:text-blue-400">
              {completionPct === 100 ? <Trophy class="w-6 h-6 text-amber-500" /> : `${completionPct}%`}
            </div>
          </div>
        </div>
      </div>

      {/* Filter Tabs Bar */}
      <div class={`flex items-center justify-between border-b pb-3.5 ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
        <div class="flex items-center space-x-2">
          <button
            onClick={() => setActiveTab('today')}
            class={`px-4 py-2 rounded-xl text-xs font-semibold transition flex items-center space-x-2 ${
              activeTab === 'today'
                ? 'bg-blue-600 text-white shadow-sm font-bold'
                : isLight
                ? 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
                : 'bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700'
            }`}
          >
            <Clock class="w-4 h-4" />
            <span>Today's Tasks ({todayTasks.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('upcoming')}
            class={`px-4 py-2 rounded-xl text-xs font-semibold transition flex items-center space-x-2 ${
              activeTab === 'upcoming'
                ? 'bg-blue-600 text-white shadow-sm font-bold'
                : isLight
                ? 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
                : 'bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700'
            }`}
          >
            <Calendar class="w-4 h-4" />
            <span>Upcoming ({upcomingTasks.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('completed')}
            class={`px-4 py-2 rounded-xl text-xs font-semibold transition flex items-center space-x-2 ${
              activeTab === 'completed'
                ? 'bg-blue-600 text-white shadow-sm font-bold'
                : isLight
                ? 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
                : 'bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700'
            }`}
          >
            <CheckCircle2 class="w-4 h-4" />
            <span>Completed History</span>
          </button>
        </div>
      </div>

      {/* Task Grid */}
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {displayedTasks.length === 0 ? (
          <div class={`col-span-full border rounded-2xl p-16 text-center ${
            isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'
          }`}>
            <div class="h-12 w-12 rounded-xl bg-blue-50 dark:bg-slate-800 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-3">
              <CheckSquare class="w-6 h-6" />
            </div>
            <h3 class={`text-base font-bold ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>No tasks in this view</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto font-medium">
              {activeTab === 'today'
                ? "You have no tasks assigned for today yet. Your front office manager will add tasks if needed."
                : "No upcoming or completed tasks found."}
            </p>
          </div>
        ) : (
          displayedTasks.map((task) => {
            const isCompleted = task.status === 'completed';
            const isIncomplete = task.status === 'incomplete';

            return (
              <div
                key={task.id}
                class={`rounded-2xl p-5 border transition-all duration-200 shadow-sm flex flex-col justify-between card-interactive ${
                  isCompleted
                    ? (isLight ? 'bg-emerald-50/50 border-emerald-200' : 'border-emerald-800/40 bg-emerald-950/20')
                    : isIncomplete
                    ? (isLight ? 'bg-rose-50/70 border-rose-200' : 'border-rose-800/60 bg-rose-950/20')
                    : task.is_midday
                    ? (isLight ? 'bg-amber-50/60 border-amber-200' : 'border-amber-800/50 bg-slate-900')
                    : (isLight ? 'bg-white border-slate-200 hover:border-slate-300' : 'bg-slate-900 border-slate-800 hover:border-slate-700')
                }`}
              >
                <div class="space-y-3">
                  
                  {/* Priority & Mid-day Tag */}
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    {getPriorityBadge(task.priority)}

                    {task.is_midday === 1 && (
                      <span class="px-2.5 py-0.5 rounded text-[11px] font-bold bg-amber-500 text-amber-950 uppercase tracking-wider">
                        Mid-Day Push
                      </span>
                    )}

                    <span class={`text-xs font-medium flex items-center gap-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      <Calendar class="w-3.5 h-3.5" />
                      {task.task_date}
                    </span>
                  </div>

                  {/* Title & Specs */}
                  <div>
                    <h3 class={`text-base font-bold leading-snug ${
                      isCompleted 
                        ? 'line-through text-slate-400' 
                        : (isLight ? 'text-slate-900' : 'text-slate-100')
                    }`}>
                      {task.title}
                    </h3>

                    {task.description && (
                      <p class={`text-xs mt-2.5 leading-relaxed rounded-xl p-3 border font-medium ${
                        isLight 
                          ? 'bg-slate-50 border-slate-200 text-slate-600' 
                          : 'bg-slate-950 border-slate-800 text-slate-300'
                      }`}>
                        {task.description}
                      </p>
                    )}
                  </div>

                  {/* Non-Completion Reason Box */}
                  {isIncomplete && task.reason && (
                    <div class={`border rounded-xl p-3 text-xs space-y-1 ${
                      isLight 
                        ? 'bg-rose-50 border-rose-200 text-rose-900' 
                        : 'bg-rose-950/40 border-rose-800/60 text-rose-300'
                    }`}>
                      <div class="font-bold flex items-center space-x-1 text-rose-700 dark:text-rose-400">
                        <AlertTriangle class="w-4 h-4" />
                        <span>Reported Issue / Reason:</span>
                      </div>
                      <p class={`italic text-xs font-medium ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                        "{task.reason}"
                      </p>
                    </div>
                  )}

                </div>

                {/* Designer Action Buttons */}
                <div class="mt-5 pt-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
                  
                  {/* Mark Complete Checkbox Button */}
                  <button
                    onClick={() => onUpdateTaskStatus(task.id, isCompleted ? 'pending' : 'completed')}
                    class={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 flex-1 active:scale-95 ${
                      isCompleted
                        ? 'bg-emerald-600 text-white shadow-sm hover:bg-emerald-700'
                        : isLight
                        ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white border border-emerald-200'
                        : 'bg-emerald-950/40 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-800/60'
                    }`}
                  >
                    <CheckCircle2 class="w-4 h-4" />
                    <span>{isCompleted ? 'Completed ✓' : 'Mark Done'}</span>
                  </button>

                  {/* Report Incomplete Button */}
                  {!isCompleted && (
                    <button
                      onClick={() => onOpenReportModal(task)}
                      class={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 flex-1 active:scale-95 ${
                        isIncomplete
                          ? 'bg-rose-600 text-white shadow-sm hover:bg-rose-700'
                          : isLight
                          ? 'bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white border border-rose-200'
                          : 'bg-rose-950/40 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-800/60'
                      }`}
                    >
                      <AlertTriangle class="w-4 h-4" />
                      <span>{isIncomplete ? 'Update Reason' : 'Report Issue'}</span>
                    </button>
                  )}

                </div>

              </div>
            );
          })
        )}
      </div>

    </div>
  );
}
