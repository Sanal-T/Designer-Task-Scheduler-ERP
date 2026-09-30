import React, { useState } from 'react';
import { Plus, AlertCircle, Edit3, Clock, Calendar, Zap, Sparkles } from 'lucide-react';
import AnimatedModal from './AnimatedModal';

function getLocalDateString(d = new Date()) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getTomorrowDateString() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return getLocalDateString(d);
}

function getDesignerDepartment(user) {
  if (!user) return 'signage';
  if (user.department) {
    const d = user.department.toLowerCase();
    if (d.includes('interior') || d.includes('exterior')) return 'interior';
    if (d.includes('signage') || d.includes('graphic')) return 'signage';
  }
  const spec = (user.specialization || '').toLowerCase();
  if (spec.includes('interior') || spec.includes('exterior') || spec.includes('3d') || spec.includes('architect')) {
    return 'interior';
  }
  return 'signage';
}

export default function TaskModal({ designers, initialDesignerId, editingTask = null, currentUser, onClose, onMinimize, onSubmit, theme }) {
  const isLight = theme === 'light';
  const isEditing = Boolean(editingTask);

  const todayStr = getLocalDateString();
  const tomorrowStr = getTomorrowDateString();
  const getDefaultDeadlineTime = () => `${todayStr}T18:00`;

  const [userId, setUserId] = useState(editingTask?.user_id || initialDesignerId || (designers[0]?.id || ''));
  const [title, setTitle] = useState(editingTask?.title || '');
  const [description, setDescription] = useState(editingTask?.description || '');
  const [priority, setPriority] = useState(editingTask?.priority || 'medium');
  const [taskDate, setTaskDate] = useState(editingTask?.task_date || todayStr);
  const [deadlineAt, setDeadlineAt] = useState(editingTask?.deadline_at || getDefaultDeadlineTime);
  const [isMidday, setIsMidday] = useState(Boolean(editingTask?.is_midday));
  const [error, setError] = useState('');

  const getDispatchSubtitle = () => {
    if (isEditing) return `Modify specs for Task #${editingTask.id}`;
    if (!currentUser) return 'Task Assignment & Dispatch';
    if (currentUser.role === 'director') return 'Managing Director Dispatch';
    if (currentUser.role === 'developer') return 'Operations Dispatch';
    if (currentUser.role === 'manager') {
      const spec = `${currentUser.specialization || ''} ${currentUser.name || ''}`.toLowerCase();
      if (spec.includes('project')) return 'Project Manager Dispatch';
      return 'Front Office Manager Dispatch';
    }
    if (currentUser.role === 'designer') {
      return `Senior Designer Delegation (${currentUser.name})`;
    }
    return 'Operations Task Dispatch';
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!userId) {
      setError('Please select a designer');
      return;
    }
    if (!title.trim()) {
      setError('Please enter a task title');
      return;
    }
    onSubmit({
      ...(editingTask ? { id: editingTask.id } : {}),
      user_id: Number(userId),
      assigned_by_id: editingTask ? editingTask.assigned_by_id : (currentUser?.id || null),
      title: title.trim(),
      description: description.trim(),
      priority,
      task_date: taskDate,
      deadline_at: deadlineAt || null,
      is_midday: isMidday ? 1 : 0
    });
  };

  return (
    <AnimatedModal onClose={onClose} onMinimize={onMinimize} maxWidth="max-w-lg" theme={theme}>
      {({ handleClose }) => (
        <>
          <div class="flex items-center space-x-3.5 mb-6">
            <div class="h-11 w-11 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              {isEditing ? <Edit3 class="w-6 h-6" /> : <Plus class="w-6 h-6" />}
            </div>
            <div>
              <h3 class={`font-extrabold text-xl ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                {isEditing ? 'Edit Task Details' : currentUser?.role === 'designer' ? 'Assign Task to Colleague' : 'Assign Task to Designer'}
              </h3>
              <p class={`text-xs font-medium ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
                {getDispatchSubtitle()}
              </p>
            </div>
          </div>

          {error && (
            <div class="mb-5 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 text-xs text-rose-600 dark:text-rose-400 font-bold flex items-center space-x-2">
              <AlertCircle class="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} class="space-y-4">
            
            {/* Select Designer */}
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Select Designer <span class="text-blue-600 dark:text-blue-400">*</span>
              </label>
              <select
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                class={`w-full border rounded-xl px-3.5 py-3 text-sm font-semibold focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-blue-600 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-blue-500'
                }`}
              >
                <option value="" disabled class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>-- Choose Employee --</option>
                <optgroup label="Signage Department (Signage & Graphics)" class={isLight ? 'bg-slate-100 text-blue-900 font-bold' : 'bg-[#1c2128] text-blue-400 font-bold'}>
                  {designers
                    .filter(d => getDesignerDepartment(d) === 'signage')
                    .map((d) => (
                      <option key={d.id} value={d.id} class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
                        {d.name} ({d.specialization || 'Signage Designer'})
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Interior & Exterior Department (3D & Architectural)" class={isLight ? 'bg-slate-100 text-amber-900 font-bold' : 'bg-[#1c2128] text-amber-400 font-bold'}>
                  {designers
                    .filter(d => getDesignerDepartment(d) === 'interior')
                    .map((d) => (
                      <option key={d.id} value={d.id} class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
                        {d.name} ({d.specialization || 'Interior & Exterior Designer'})
                      </option>
                    ))}
                </optgroup>
              </select>
            </div>

            {/* Task Title */}
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Task Title <span class="text-blue-600 dark:text-blue-400">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Design 3 Banner Ads for Summer Campaign"
                class={`w-full border rounded-xl px-4 py-3 text-sm font-medium focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-blue-500'
                }`}
                autoFocus
              />
            </div>

            {/* Task Description */}
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Specifications / Instructions
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Provide dimension requirements, asset links, or specific instructions..."
                class={`w-full border rounded-xl px-4 py-3 text-sm font-medium focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-blue-500'
                }`}
              />
            </div>

            {/* Priority & Date Grid */}
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              {/* Priority */}
              <div>
                <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                  Priority Level
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  class={`w-full border rounded-xl px-3.5 py-3 text-sm font-semibold focus:outline-none transition ${
                    isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-blue-600 focus:bg-white'
                      : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-blue-500'
                  }`}
                >
                  <option value="low" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Low Priority</option>
                  <option value="medium" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Medium Priority</option>
                  <option value="high" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>High Priority / Urgent</option>
                </select>
              </div>

              {/* Scheduled Date */}
              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <label class={`block text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                    Scheduled Date
                  </label>
                  <div class={`inline-flex items-center p-0.5 rounded-lg border text-xs font-semibold ${
                    isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                  }`}>
                    <button
                      type="button"
                      onClick={() => {
                        setTaskDate(todayStr);
                        setDeadlineAt(`${todayStr}T18:00`);
                      }}
                      class={`px-2.5 py-0.5 rounded-md text-[11px] transition-all font-semibold ${
                        taskDate === todayStr
                          ? isLight
                            ? 'bg-white text-blue-600 shadow-sm font-bold'
                            : 'bg-[#2b303b] text-blue-400 shadow-sm font-bold'
                          : isLight
                            ? 'text-slate-500 hover:text-slate-800'
                            : 'text-[#8b949e] hover:text-[#e6edf3]'
                      }`}
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTaskDate(tomorrowStr);
                        setDeadlineAt(`${tomorrowStr}T18:00`);
                      }}
                      class={`px-2.5 py-0.5 rounded-md text-[11px] transition-all font-semibold ${
                        taskDate === tomorrowStr
                          ? isLight
                            ? 'bg-white text-blue-600 shadow-sm font-bold'
                            : 'bg-[#2b303b] text-blue-400 shadow-sm font-bold'
                          : isLight
                            ? 'text-slate-500 hover:text-slate-800'
                            : 'text-[#8b949e] hover:text-[#e6edf3]'
                      }`}
                    >
                      Tomorrow
                    </button>
                  </div>
                </div>
                <input
                  type="date"
                  value={taskDate}
                  onChange={(e) => {
                    const d = e.target.value;
                    setTaskDate(d);
                    if (d) setDeadlineAt(`${d}T18:00`);
                  }}
                  class={`w-full border rounded-xl px-3.5 py-3 text-sm font-semibold focus:outline-none transition ${
                    isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-blue-600 focus:bg-white'
                      : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-blue-500'
                  }`}
                />
              </div>

            </div>

            {/* Deadline Date & Time Input & Quick Practical Presets */}
            <div>
              <div class="flex items-center justify-between mb-1.5">
                <label class={`block text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                  Work Deadline (Date & Time) <span class="text-rose-500 font-extrabold">*</span>
                </label>
                {deadlineAt && (
                  <button
                    type="button"
                    onClick={() => setDeadlineAt('')}
                    class="text-[11px] text-slate-400 hover:text-rose-500 font-medium transition"
                  >
                    Clear Deadline
                  </button>
                )}
              </div>

              {/* Practical Preset Quick Options for Standard 9 AM - 6 PM Shift */}
              <div class="flex items-center flex-wrap gap-1.5 mb-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setTaskDate(todayStr);
                    setDeadlineAt(`${todayStr}T13:30`);
                    setIsMidday(true);
                  }}
                  class={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center space-x-1 ${
                    deadlineAt === `${todayStr}T13:30`
                      ? 'bg-amber-500 text-amber-950 border-amber-600 shadow-sm'
                      : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border-[#30363d]'
                  }`}
                  title="Mid-day Delivery (1:30 PM today)"
                >
                  <Zap class="w-3 h-3 text-amber-500" />
                  <span>Today 1:30 PM (Mid-day)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTaskDate(todayStr);
                    setDeadlineAt(`${todayStr}T18:00`);
                  }}
                  class={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center space-x-1 ${
                    deadlineAt === `${todayStr}T18:00`
                      ? 'bg-blue-600 text-white border-blue-700 shadow-sm'
                      : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border-[#30363d]'
                  }`}
                  title="Standard Shift End Delivery (6:00 PM today)"
                >
                  <Clock class="w-3 h-3 text-blue-500" />
                  <span>Today 6:00 PM (Shift End)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTaskDate(todayStr);
                    setDeadlineAt(`${todayStr}T20:00`);
                  }}
                  class={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center space-x-1 ${
                    deadlineAt === `${todayStr}T20:00`
                      ? 'bg-blue-600 text-white border-blue-700 shadow-sm'
                      : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border-[#30363d]'
                  }`}
                  title="Overtime / Late Delivery (8:00 PM today)"
                >
                  <Clock class="w-3 h-3 text-indigo-400" />
                  <span>Today 8:00 PM (Late/OT)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTaskDate(tomorrowStr);
                    setDeadlineAt(`${tomorrowStr}T13:30`);
                  }}
                  class={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center space-x-1 ${
                    deadlineAt === `${tomorrowStr}T13:30`
                      ? 'bg-blue-600 text-white border-blue-700 shadow-sm'
                      : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border-[#30363d]'
                  }`}
                  title="Tomorrow Mid-day Delivery (1:30 PM)"
                >
                  <Calendar class="w-3 h-3 text-emerald-500" />
                  <span>Tomorrow 1:30 PM</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTaskDate(tomorrowStr);
                    setDeadlineAt(`${tomorrowStr}T18:00`);
                  }}
                  class={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center space-x-1 ${
                    deadlineAt === `${tomorrowStr}T18:00`
                      ? 'bg-blue-600 text-white border-blue-700 shadow-sm'
                      : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border-[#30363d]'
                  }`}
                  title="Tomorrow Shift End Delivery (6:00 PM)"
                >
                  <Calendar class="w-3 h-3 text-emerald-500" />
                  <span>Tomorrow 6:00 PM (Shift End)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    now.setHours(now.getHours() + 2);
                    const y = now.getFullYear();
                    const m = String(now.getMonth() + 1).padStart(2, '0');
                    const d = String(now.getDate()).padStart(2, '0');
                    const hh = String(now.getHours()).padStart(2, '0');
                    const mm = String(now.getMinutes()).padStart(2, '0');
                    setTaskDate(`${y}-${m}-${d}`);
                    setDeadlineAt(`${y}-${m}-${d}T${hh}:${mm}`);
                    setIsMidday(true);
                  }}
                  class={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center space-x-1 ${
                    isLight ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200' : 'bg-rose-950/40 hover:bg-rose-900/50 text-rose-300 border-rose-800/40'
                  }`}
                  title="2 Hours from now (Urgent Push)"
                >
                  <Zap class="w-3 h-3 text-rose-500" />
                  <span>+2 Hrs (Urgent)</span>
                </button>
              </div>

              <input
                type="datetime-local"
                value={deadlineAt}
                onChange={(e) => setDeadlineAt(e.target.value)}
                class={`w-full border rounded-xl px-4 py-2.5 text-sm font-semibold focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-blue-600 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-blue-500'
                }`}
              />
              <p class="text-[11px] font-medium text-slate-400 mt-1">
                Standard Shift: 9:00 AM – 6:00 PM. Choose a practical preset above or customize date & delivery time.
              </p>
            </div>

            {/* Mid-day Urgent Flag Checkbox */}
            <div class="pt-1">
              <label class={`flex items-center space-x-3 cursor-pointer p-3.5 rounded-xl border ${
                isLight
                  ? 'bg-amber-50 border-amber-200 text-amber-950'
                  : 'bg-[#1e1910] border-amber-800/40 text-amber-300'
              }`}>
                <input
                  type="checkbox"
                  checked={isMidday}
                  onChange={(e) => setIsMidday(e.target.checked)}
                  class="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 border-slate-300 cursor-pointer"
                />
                <div>
                  <span class="text-xs font-extrabold block">Mid-Day Urgent Push</span>
                  <span class="text-[11px] font-medium block opacity-90">Triggers immediate pop-up sound & alert badge on designer screen</span>
                </div>
              </label>
            </div>

            {/* Action Buttons */}
            <div class={`sticky bottom-0 -mx-6 sm:-mx-8 px-6 sm:px-8 py-4 -mb-6 sm:-mb-8 mt-6 border-t backdrop-blur-md z-10 flex items-center justify-end space-x-3 ${
              isLight 
                ? 'bg-white/95 border-slate-200 shadow-[0_-4px_12px_rgba(0,0,0,0.05)]' 
                : 'bg-[#161b22]/95 border-[#30363d] shadow-[0_-4px_12px_rgba(0,0,0,0.3)]'
            }`}>
              <button
                type="button"
                onClick={handleClose}
                class={`px-4 py-2.5 text-xs font-bold rounded-xl transition ${
                  isLight
                    ? 'text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200'
                    : 'text-[#c9d1d9] hover:text-white bg-[#21262d] hover:bg-[#30363d]'
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                class="px-5 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-xl shadow-md flex items-center space-x-2 transition active:scale-95"
              >
                {isEditing ? <Edit3 class="w-4 h-4" /> : <Plus class="w-4 h-4" />}
                <span>{isEditing ? 'Save Changes' : 'Assign & Dispatch Task'}</span>
              </button>
            </div>

          </form>
        </>
      )}
    </AnimatedModal>
  );
}
