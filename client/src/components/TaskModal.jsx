import React, { useState, useEffect, useMemo } from 'react';
import { Plus, AlertCircle, Edit3, Clock, Calendar, Zap, Sparkles, ChevronDown, RotateCcw, User, Users, Search, X } from 'lucide-react';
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

export default function TaskModal({ 
  designers = [], 
  managers = [], 
  accountsStaff = [], 
  employees = [],
  allEmployees = [],
  initialDesignerId, 
  editingTask = null, 
  currentUser, 
  onClose, 
  onMinimize, 
  onSubmit, 
  theme, 
  isManagementOnly = false 
}) {
  const isLight = theme === 'light';
  const isEditing = Boolean(editingTask);
  const isReopening = Boolean(editingTask?._isReopen);

  const allStaffList = useMemo(() => {
    if (allEmployees && allEmployees.length > 0) return allEmployees;
    return [...(managers || []), ...(designers || []), ...(accountsStaff || []), ...(employees || [])];
  }, [allEmployees, managers, designers, accountsStaff, employees]);

  const [assigneeSearchQuery, setAssigneeSearchQuery] = useState('');

  const categorizedAssignees = useMemo(() => {
    const sortByName = (arr) => [...arr].sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));

    const management = [];
    const accounts = [];
    const signage = [];
    const interior = [];
    const otherDesigners = [];
    const welding = [];
    const technicians = [];
    const fleet = [];
    const supervisors = [];
    const facility = [];
    const generalStaff = [];

    allStaffList.forEach(u => {
      if (!u || u.role === 'developer' || u.role === 'director') return;
      const r = (u.role || '').toLowerCase();
      const s = (u.specialization || '').toLowerCase();
      const d = (u.department || '').toLowerCase();

      if (r === 'management' || r === 'manager' || s.includes('manager') || s.includes('director') || s.includes('executive')) {
        management.push(u);
      } else if (r === 'accounts' || d.includes('accounts') || d.includes('finance')) {
        accounts.push(u);
      } else if (r === 'designer' || s.includes('designer')) {
        if (d.includes('interior') || d.includes('exterior') || s.includes('interior') || s.includes('exterior') || s.includes('3d')) {
          interior.push(u);
        } else if (d.includes('signage') || s.includes('signage') || s.includes('graphic')) {
          signage.push(u);
        } else {
          otherDesigners.push(u);
        }
      } else if (s.includes('welder') || d.includes('welding') || d.includes('fabrication')) {
        welding.push(u);
      } else if (s.includes('technician') || s.includes('operator') || s.includes('cnc') || d.includes('production')) {
        technicians.push(u);
      } else if (s.includes('driver') || d.includes('fleet') || d.includes('transport')) {
        fleet.push(u);
      } else if (s.includes('supervisor') || s.includes('site') || d.includes('site')) {
        supervisors.push(u);
      } else if (s.includes('house keeping') || s.includes('housekeeping') || d.includes('maintenance')) {
        facility.push(u);
      } else {
        generalStaff.push(u);
      }
    });

    return {
      management: sortByName(management),
      accounts: sortByName(accounts),
      signage: sortByName(signage),
      interior: sortByName(interior),
      otherDesigners: sortByName(otherDesigners),
      welding: sortByName(welding),
      technicians: sortByName(technicians),
      fleet: sortByName(fleet),
      supervisors: sortByName(supervisors),
      facility: sortByName(facility),
      generalStaff: sortByName(generalStaff),
    };
  }, [allStaffList]);

  const filteredCategorizedAssignees = useMemo(() => {
    const q = assigneeSearchQuery.trim().toLowerCase();
    if (!q) return categorizedAssignees;

    const filterList = (arr) => arr.filter(u => {
      const name = (u.name || '').toLowerCase();
      const spec = (u.specialization || '').toLowerCase();
      const dept = (u.department || '').toLowerCase();
      const role = (u.role || '').toLowerCase();
      return name.includes(q) || spec.includes(q) || dept.includes(q) || role.includes(q);
    });

    return {
      management: filterList(categorizedAssignees.management),
      accounts: filterList(categorizedAssignees.accounts),
      signage: filterList(categorizedAssignees.signage),
      interior: filterList(categorizedAssignees.interior),
      otherDesigners: filterList(categorizedAssignees.otherDesigners),
      welding: filterList(categorizedAssignees.welding),
      technicians: filterList(categorizedAssignees.technicians),
      fleet: filterList(categorizedAssignees.fleet),
      supervisors: filterList(categorizedAssignees.supervisors),
      facility: filterList(categorizedAssignees.facility),
      generalStaff: filterList(categorizedAssignees.generalStaff),
    };
  }, [categorizedAssignees, assigneeSearchQuery]);

  const managementStaff = useMemo(() => {
    return (managers || []).filter(m => {
      if (!m) return false;
      const role = (m.role || '').toLowerCase();
      const spec = (m.specialization || '').toLowerCase();
      return role === 'management' || (spec.includes('manager') && !spec.includes('front office'));
    }).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [managers]);

  const sortedAccountsStaff = useMemo(() => {
    return [...(accountsStaff || [])].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [accountsStaff]);

  const todayStr = getLocalDateString();
  const tomorrowStr = getTomorrowDateString();
  const getDefaultDeadlineTime = () => `${todayStr}T18:00`;

  const [taskMode, setTaskMode] = useState(() => {
    if (editingTask && currentUser && Number(editingTask.user_id) === Number(currentUser.id)) return 'self';
    if (!editingTask && initialDesignerId && currentUser && Number(initialDesignerId) === Number(currentUser.id)) return 'self';
    return 'assign';
  });
  const [userId, setUserId] = useState(() => {
    if (editingTask?.user_id) return String(editingTask.user_id);
    if (initialDesignerId) return String(initialDesignerId);
    return '';
  });
  const [title, setTitle] = useState(editingTask?.title || '');
  const [description, setDescription] = useState(editingTask?.description || '');
  const [priority, setPriority] = useState(editingTask?.priority || 'medium');
  const [taskDate, setTaskDate] = useState(editingTask?.task_date || todayStr);
  const [deadlineAt, setDeadlineAt] = useState(() => editingTask ? (editingTask.deadline_at || '') : getDefaultDeadlineTime());
  const [isMidday, setIsMidday] = useState(Boolean(editingTask?.is_midday));
  const [reopenReason, setReopenReason] = useState(() => editingTask?._reopenReason || 'Client requested edits / continuation');
  const [error, setError] = useState('');

  // Exclusive permission check: Only M S Arjun can override active duration
  const isArjun = Boolean(
    currentUser && (
      currentUser.name === 'M S Arjun' ||
      currentUser.email === 'arjunmstdpa@gmail.com' ||
      currentUser.role === 'developer' ||
      Number(currentUser.id) === 18
    )
  );

  const isShyamMurali = Boolean(currentUser && (currentUser.name || '').trim().toLowerCase() === 'shyam murali');
  const isGeorgeThomas = Boolean(
    currentUser && (
      Number(currentUser.id) === 13 ||
      (currentUser.name || '').trim().toLowerCase().includes('george')
    )
  );
  const isShahana = Boolean(
    currentUser && (
      Number(currentUser.id) === 10 ||
      (currentUser.name || '').trim().toLowerCase().includes('shahana')
    )
  );
  const isAkhil = Boolean(
    currentUser && (
      Number(currentUser.id) === 8 ||
      (currentUser.name || '').trim().toLowerCase().includes('akhil')
    )
  );
  const isSeniorDesignerUser = Boolean(
    isGeorgeThomas || isShahana || isAkhil ||
    (currentUser && (
      [8, 10, 13].includes(Number(currentUser.id)) ||
      (currentUser.specialization || '').toLowerCase().includes('senior') ||
      (currentUser.role || '').toLowerCase().includes('senior')
    ))
  );
  const isOnlyInterior = isShyamMurali || isGeorgeThomas;

  const [overrideHours, setOverrideHours] = useState(() => editingTask ? Math.floor((editingTask.total_active_seconds || 0) / 3600) : 0);
  const [overrideMinutes, setOverrideMinutes] = useState(() => editingTask ? Math.floor(((editingTask.total_active_seconds || 0) % 3600) / 60) : 0);

  useEffect(() => {
    if (editingTask) {
      setUserId(editingTask.user_id ? String(editingTask.user_id) : (initialDesignerId ? String(initialDesignerId) : ''));
      setTitle(editingTask.title || '');
      setDescription(editingTask.description || '');
      setPriority(editingTask.priority || 'medium');
      const targetDate = editingTask.task_date && editingTask.task_date >= todayStr ? editingTask.task_date : todayStr;
      setTaskDate(targetDate);

      // Smart deadline handling: if deadline is empty or in the past, update date portion to targetDate
      let targetDeadline = editingTask.deadline_at || '';
      if (targetDeadline) {
        const parts = targetDeadline.split('T');
        if (parts.length === 2 && parts[0] < todayStr) {
          targetDeadline = `${targetDate}T${parts[1]}`;
        }
      } else {
        targetDeadline = `${targetDate}T18:00`;
      }
      setDeadlineAt(targetDeadline);
      setIsMidday(Boolean(editingTask.is_midday));
      setOverrideHours(Math.floor((editingTask.total_active_seconds || 0) / 3600));
      setOverrideMinutes(Math.floor(((editingTask.total_active_seconds || 0) % 3600) / 60));
      setReopenReason(editingTask._reopenReason || 'Client requested edits / continuation');
    } else {
      setUserId(initialDesignerId ? String(initialDesignerId) : '');
      setTitle('');
      setDescription('');
      setPriority('medium');
      setTaskDate(todayStr);
      setDeadlineAt(getDefaultDeadlineTime());
      setIsMidday(false);
      setOverrideHours(0);
      setOverrideMinutes(0);
      setReopenReason('Client requested edits / continuation');
    }
    setError('');
  }, [editingTask, initialDesignerId]);

  const getDispatchSubtitle = () => {
    if (isManagementOnly) {
      if (isReopening) return `Reactivate Directive #${editingTask?.id} for executive execution`;
      if (isEditing) return `Modify executive directives and deliverables for Directive #${editingTask?.id}`;
      return 'Executive Allocation by Managing Director';
    }
    if (isReopening) return `Modify deadline & specs to reopen Task #${editingTask.id} for client continuation`;
    if (isEditing) return `Modify specs for Task #${editingTask.id}`;
    if (!currentUser) return 'Task Assignment';
    if (currentUser.role === 'director') return 'Managing Director Assignment';
    if (currentUser.role === 'developer') return 'Operations Assignment';
    if (currentUser.role === 'manager') {
      const spec = `${currentUser.specialization || ''} ${currentUser.name || ''}`.toLowerCase();
      if (spec.includes('project')) return 'Project Manager Assignment';
      return 'Front Office Manager Assignment';
    }
    if (userId) {
      const targetAcc = sortedAccountsStaff.find(a => Number(a.id) === Number(userId));
      if (targetAcc) return `Accounts & Finance Delegation (${targetAcc.name})`;
    }
    if (currentUser.role === 'designer') {
      return `Senior Designer Delegation (${currentUser.name})`;
    }
    return 'Operations Task Assignment';
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const targetUserId = taskMode === 'self' && !isEditing ? (currentUser ? currentUser.id : userId) : userId;
    if (!targetUserId) {
      setError(taskMode === 'self' ? 'Could not identify current user' : 'Please select an assignee / team member');
      return;
    }
    if (!title.trim()) {
      setError('Please enter a task title');
      return;
    }
    if (isReopening && !reopenReason.trim()) {
      setError('Please provide a reason for reopening this task');
      return;
    }

    // If M S Arjun modified the active duration, sync it to the backend immediately
    if (isEditing && isArjun) {
      const targetSecs = (Math.max(0, parseInt(overrideHours, 10) || 0) * 3600) + (Math.max(0, parseInt(overrideMinutes, 10) || 0) * 60);
      if (targetSecs !== (editingTask.total_active_seconds || 0)) {
        fetch(`/api/tasks/${editingTask.id}/duration`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'x-user-name': currentUser?.name || 'M S Arjun',
            'x-user-role': currentUser?.role || 'developer'
          },
          body: JSON.stringify({
            total_active_seconds: targetSecs,
            reason: 'Task Edit Modal override by M S Arjun',
            editor_name: currentUser?.name || 'M S Arjun',
            editor_role: currentUser?.role || 'developer'
          })
        }).catch(err => console.error('Error overriding duration:', err));
      }
    }

    const isCurrentUserSenior = isSeniorDesignerUser || isGeorgeThomas || [8, 10, 13].includes(Number(currentUser?.id));
    let delegatedById = editingTask?.delegated_by_id || null;
    let assignedById = editingTask?.assigned_by_id || currentUser?.id || null;

    if (isEditing && isCurrentUserSenior) {
      // If task was assigned by someone else (e.g. Pratheesh K S or Management) and senior designer is delegating/transferring it to a colleague
      if (assignedById && Number(assignedById) !== Number(currentUser?.id)) {
        delegatedById = currentUser?.id;
      }
    }

    onSubmit({
      ...(editingTask ? { id: editingTask.id } : {}),
      user_id: Number(targetUserId),
      assigned_by_id: assignedById,
      delegated_by_id: delegatedById,
      title: title.trim(),
      description: description.trim(),
      priority,
      task_date: taskDate,
      deadline_at: deadlineAt || null,
      is_midday: isMidday ? 1 : 0,
      _isReopen: isReopening,
      reopen_reason: reopenReason.trim() || 'Client requested edits / continuation'
    });
  };

  return (
    <AnimatedModal onClose={onClose} onMinimize={onMinimize} maxWidth="max-w-lg" theme={theme} zIndex="z-[10005]">
      {({ handleClose }) => (
        <>
          <div class="flex items-center space-x-3.5 mb-6">
            <div class="h-11 w-11 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              {isReopening ? <RotateCcw class="w-6 h-6" /> : isEditing ? <Edit3 class="w-6 h-6" /> : <Plus class="w-6 h-6" />}
            </div>
            <div>
              <h3 class={`font-extrabold text-xl ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                {isReopening 
                  ? (isManagementOnly ? 'Reopen Management Directive' : 'Reopen Task (Continuation)') 
                  : isEditing 
                    ? (isManagementOnly ? 'Edit Management Directive' : 'Edit Task Details') 
                    : (taskMode === 'self'
                        ? 'Add Self Task'
                        : (isManagementOnly ? 'Assign Management Directive' : 'Assign Task'))}
              </h3>
              <p class={`text-xs font-medium ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
                {taskMode === 'self' && !isEditing ? `Personal Task for ${currentUser?.name || 'Self'}` : getDispatchSubtitle()}
              </p>
            </div>
          </div>

          {/* Mode Switcher: Self Task vs Assign to Others */}
          {!isEditing && !isReopening && (
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-[#21262d] border border-slate-200 dark:border-[#30363d] text-xs font-bold gap-1 mb-4">
              <button
                type="button"
                onClick={() => {
                  setTaskMode('self');
                  if (currentUser) setUserId(String(currentUser.id));
                  setError('');
                }}
                className={`py-2 px-3 rounded-lg flex items-center justify-center space-x-1.5 transition cursor-pointer ${
                  taskMode === 'self'
                    ? 'bg-amber-500 text-white shadow-xs font-black'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <User className="w-4 h-4" />
                <span>Self Task (My Task)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTaskMode('assign');
                  setError('');
                }}
                className={`py-2 px-3 rounded-lg flex items-center justify-center space-x-1.5 transition cursor-pointer ${
                  taskMode === 'assign'
                    ? 'btn-premium-primary text-white shadow-xs font-black'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Assign to Others</span>
              </button>
            </div>
          )}

          {error && (
            <div class="mb-5 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 text-xs text-rose-600 dark:text-rose-400 font-bold flex items-center space-x-2">
              <AlertCircle class="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} class="space-y-4">
            
            {/* Select Assignee */}
            {taskMode === 'self' && !isEditing ? (
              <div className={`p-3 rounded-xl border flex items-center justify-between ${
                isLight ? 'bg-amber-50/70 border-amber-200 text-amber-950' : 'bg-amber-950/20 border-amber-500/30 text-amber-200'
              }`}>
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-black text-xs">
                    {currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <div>
                    <div className="text-xs font-extrabold flex items-center gap-1.5">
                      <span>{currentUser?.name || 'Self'}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded font-bold uppercase bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">Self</span>
                    </div>
                    <div className="text-[10px] opacity-75 font-medium">{currentUser?.specialization || currentUser?.role || 'Team Member'}</div>
                  </div>
                </div>
                <span className="text-[10px] font-bold opacity-80 italic">Assigned to you</span>
              </div>
            ) : (
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                {isManagementOnly ? 'Management Executive / Staff' : 'Assignee / Team Member'} <span class="text-amber-600 dark:text-amber-400">*</span>
              </label>

              {/* Instant Search Filter for 75+ Employees */}
              {!isManagementOnly && (
                <div className="relative mb-2">
                  <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${isLight ? 'text-slate-400' : 'text-[#8b949e]'}`} />
                  <input
                    type="text"
                    value={assigneeSearchQuery}
                    onChange={(e) => setAssigneeSearchQuery(e.target.value)}
                    placeholder="Search 75+ employees (welder, driver, technician, name...)"
                    className={`w-full pl-8 pr-8 py-1.5 text-xs font-semibold rounded-lg border focus:outline-none transition ${
                      isLight
                        ? 'bg-slate-50 border-slate-300 text-slate-800 focus:bg-white focus:border-amber-500'
                        : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500'
                    }`}
                  />
                  {assigneeSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setAssigneeSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}

              <div class="relative">
                <select
                  value={userId}
                  onChange={(e) => {
                    setUserId(e.target.value);
                    setError('');
                  }}
                  class={`w-full border rounded-xl px-4 py-3 text-sm font-semibold focus:outline-none transition appearance-none cursor-pointer pr-10 ${
                    !userId
                      ? isLight
                        ? 'bg-slate-50 border-slate-300 text-slate-400 focus:border-amber-500 focus:bg-white'
                        : 'bg-[#21262d] border-[#30363d] text-slate-500 focus:border-amber-500'
                      : isLight
                        ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500 focus:bg-white'
                        : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500'
                  }`}
                >
                  {isManagementOnly ? (
                    <>
                      <option value="" disabled class="text-slate-400">
                        -- Select Management Staff --
                      </option>
                      <optgroup label="Executive & Operations Management Staff" class={isLight ? 'bg-amber-100/90 text-amber-950 font-black' : 'bg-[#2a1c0d] text-amber-300 font-black'}>
                        {managementStaff.map((m) => (
                          <option key={m.id} value={m.id} class={isLight ? 'bg-white text-slate-900 font-semibold' : 'bg-[#161b22] text-[#e6edf3] font-semibold'}>
                            {m.name} ({m.specialization || 'Management Executive'})
                          </option>
                        ))}
                      </optgroup>
                    </>
                  ) : (
                    <>
                      <option value="" disabled class="text-slate-400">
                        -- Select Assignee --
                      </option>

                      {/* 1. Executive & Operations Management */}
                      {filteredCategorizedAssignees.management.length > 0 && !isOnlyInterior && (
                        <optgroup label={`Executive & Operations Management (${filteredCategorizedAssignees.management.length})`} class={isLight ? 'bg-amber-100/90 text-amber-950 font-black' : 'bg-[#2a1c0d] text-amber-300 font-black'}>
                          {filteredCategorizedAssignees.management.map((m) => (
                            <option key={m.id} value={m.id} class={isLight ? 'bg-white text-slate-900 font-semibold' : 'bg-[#161b22] text-[#e6edf3] font-semibold'}>
                              {m.name} ({m.specialization || 'Management Executive'})
                            </option>
                          ))}
                        </optgroup>
                      )}

                      {/* 2. Accounts & Finance Department */}
                      {filteredCategorizedAssignees.accounts.length > 0 && !isOnlyInterior && (
                        <optgroup label={`Accounts & Finance Department (${filteredCategorizedAssignees.accounts.length})`} class={isLight ? 'bg-rose-100/90 text-rose-950 font-black' : 'bg-[#2d0e14] text-rose-300 font-black'}>
                          {filteredCategorizedAssignees.accounts.map((acc) => (
                            <option key={acc.id} value={acc.id} class={isLight ? 'bg-white text-slate-900 font-semibold' : 'bg-[#161b22] text-[#e6edf3] font-semibold'}>
                              {acc.name} ({acc.specialization || 'Accounts & Finance'})
                            </option>
                          ))}
                        </optgroup>
                      )}

                      {/* 3. Signage Department (Signage & Graphics) */}
                      {!isOnlyInterior && filteredCategorizedAssignees.signage.length > 0 && (
                        <optgroup label={`Signage Department (Signage & Graphics) (${filteredCategorizedAssignees.signage.length})`} class={isLight ? 'bg-amber-100/90 text-amber-900 font-bold' : 'bg-[#1c2128] text-amber-400 font-bold'}>
                          {filteredCategorizedAssignees.signage.map((d) => (
                            <option key={d.id} value={d.id} class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
                              {d.name} ({d.specialization || 'Signage Designer'})
                            </option>
                          ))}
                        </optgroup>
                      )}

                      {/* 4. Interior & Exterior Department */}
                      {filteredCategorizedAssignees.interior.length > 0 && (
                        <optgroup label={`Interior & Exterior Department (3D & Architectural) (${filteredCategorizedAssignees.interior.length})`} class={isLight ? 'bg-purple-100/90 text-purple-900 font-bold' : 'bg-[#1c2128] text-purple-400 font-bold'}>
                          {filteredCategorizedAssignees.interior.map((d) => (
                            <option key={d.id} value={d.id} class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
                              {d.name} ({d.specialization || 'Interior & Exterior Designer'})
                            </option>
                          ))}
                        </optgroup>
                      )}

                      {/* 5. Fabrication & Welding (Welders) */}
                      {!isOnlyInterior && filteredCategorizedAssignees.welding.length > 0 && (
                        <optgroup label={`Fabrication & Welding Department (Welders) (${filteredCategorizedAssignees.welding.length})`} class={isLight ? 'bg-orange-100/90 text-orange-950 font-black' : 'bg-[#2d1b0c] text-orange-300 font-black'}>
                          {filteredCategorizedAssignees.welding.map((w) => (
                            <option key={w.id} value={w.id} class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
                              {w.name} ({w.specialization || 'Welder'})
                            </option>
                          ))}
                        </optgroup>
                      )}

                      {/* 6. Production & Technical Operations */}
                      {!isOnlyInterior && filteredCategorizedAssignees.technicians.length > 0 && (
                        <optgroup label={`Production & Technical Operations (Sign Technicians & CNC) (${filteredCategorizedAssignees.technicians.length})`} class={isLight ? 'bg-cyan-100/90 text-cyan-950 font-black' : 'bg-[#0d222a] text-cyan-300 font-black'}>
                          {filteredCategorizedAssignees.technicians.map((t) => (
                            <option key={t.id} value={t.id} class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
                              {t.name} ({t.specialization || 'Sign Technician'})
                            </option>
                          ))}
                        </optgroup>
                      )}

                      {/* 7. Fleet & Logistics Drivers */}
                      {!isOnlyInterior && filteredCategorizedAssignees.fleet.length > 0 && (
                        <optgroup label={`Sourcing, Logistics & Fleet (Drivers) (${filteredCategorizedAssignees.fleet.length})`} class={isLight ? 'bg-emerald-100/90 text-emerald-950 font-black' : 'bg-[#0c2918] text-emerald-300 font-black'}>
                          {filteredCategorizedAssignees.fleet.map((fl) => (
                            <option key={fl.id} value={fl.id} class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
                              {fl.name} ({fl.specialization || 'Fleet Driver'})
                            </option>
                          ))}
                        </optgroup>
                      )}

                      {/* 8. Site Supervisors & Field Operations */}
                      {!isOnlyInterior && filteredCategorizedAssignees.supervisors.length > 0 && (
                        <optgroup label={`Site Supervisors & Field Operations (${filteredCategorizedAssignees.supervisors.length})`} class={isLight ? 'bg-blue-100/90 text-blue-950 font-black' : 'bg-[#0e2136] text-blue-300 font-black'}>
                          {filteredCategorizedAssignees.supervisors.map((s) => (
                            <option key={s.id} value={s.id} class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
                              {s.name} ({s.specialization || 'Site Supervisor'})
                            </option>
                          ))}
                        </optgroup>
                      )}

                      {/* 9. Facility Maintenance & Housekeeping */}
                      {!isOnlyInterior && filteredCategorizedAssignees.facility.length > 0 && (
                        <optgroup label={`Facility Maintenance & Housekeeping (${filteredCategorizedAssignees.facility.length})`} class={isLight ? 'bg-teal-100/90 text-teal-950 font-black' : 'bg-[#0a2624] text-teal-300 font-black'}>
                          {filteredCategorizedAssignees.facility.map((fac) => (
                            <option key={fac.id} value={fac.id} class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
                              {fac.name} ({fac.specialization || 'Maintenance / Housekeeping'})
                            </option>
                          ))}
                        </optgroup>
                      )}

                      {/* 10. General Operations & Support Staff */}
                      {!isOnlyInterior && (filteredCategorizedAssignees.generalStaff.length > 0 || filteredCategorizedAssignees.otherDesigners.length > 0) && (
                        <optgroup label={`Other Operations & Support Staff (${filteredCategorizedAssignees.otherDesigners.length + filteredCategorizedAssignees.generalStaff.length})`} class={isLight ? 'bg-slate-100 text-slate-900 font-bold' : 'bg-[#1c2128] text-slate-300 font-bold'}>
                          {[...filteredCategorizedAssignees.otherDesigners, ...filteredCategorizedAssignees.generalStaff].map((st) => (
                            <option key={st.id} value={st.id} class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
                              {st.name} ({st.specialization || st.role || 'Staff'})
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </>
                  )}
                </select>
                <ChevronDown class="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5 pointer-events-none" />
              </div>
            </div>
            )}

            {/* Task Title */}
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                {isManagementOnly ? 'Directive Title / Strategic Goal' : 'Task Title'} <span class="text-amber-600 dark:text-amber-400">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={isManagementOnly ? "e.g. Q4 Budget Review & Strategic Vendor Audit" : "e.g. Design 3 Banner Ads for Summer Campaign"}
                class={`w-full border rounded-xl px-4 py-3 text-sm font-medium focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-amber-500 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-amber-500'
                }`}
                autoFocus
              />
            </div>

            {/* Task Description */}
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                {isManagementOnly ? 'Executive Directives & Deliverables' : 'Specifications / Instructions'}
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={isManagementOnly ? "Provide key directives, deliverables, milestone requirements, or strategic guidelines..." : "Provide dimension requirements, asset links, or specific instructions..."}
                class={`w-full border rounded-xl px-4 py-3 text-sm font-medium focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-amber-500 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-amber-500'
                }`}
              />
            </div>

            {/* Reopening Reason (Visible when reopening for client continuation) */}
            {isReopening && (
              <div className={`p-4 rounded-2xl border space-y-2 ${
                isLight 
                  ? 'bg-amber-50/80 border-amber-300 text-amber-950' 
                  : 'bg-amber-950/30 border-amber-500/40 text-amber-200'
              }`}>
                <div className="flex items-center justify-between">
                  <label className="flex items-center space-x-2 text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reason for Reopening <span className="text-red-500">*</span></span>
                  </label>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300">
                    Notifies Management Live
                  </span>
                </div>
                <textarea
                  rows={2}
                  required
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  placeholder="Specify client revision requirements or reason for reopening..."
                  className={`w-full border rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-500 transition ${
                    isLight
                      ? 'bg-white border-amber-300 text-slate-900 placeholder-slate-400'
                      : 'bg-[#161b22] border-amber-600/40 text-[#e6edf3] placeholder-[#8b949e]'
                  }`}
                />
                <p className="text-[11px] opacity-80 leading-tight">
                  This reason will be instantly notified to Management with a live alert notification.
                </p>
              </div>
            )}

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
                      ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500 focus:bg-white'
                      : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500'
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
                        if (!deadlineAt) setDeadlineAt(`${todayStr}T18:00`);
                      }}
                      class={`px-2.5 py-0.5 rounded-md text-[11px] transition-all font-semibold ${
                        taskDate === todayStr
                          ? isLight
                            ? 'bg-white text-amber-600 shadow-sm font-bold'
                            : 'bg-[#2b303b] text-amber-400 shadow-sm font-bold'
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
                        if (!deadlineAt) setDeadlineAt(`${tomorrowStr}T18:00`);
                      }}
                      class={`px-2.5 py-0.5 rounded-md text-[11px] transition-all font-semibold ${
                        taskDate === tomorrowStr
                          ? isLight
                            ? 'bg-white text-amber-600 shadow-sm font-bold'
                            : 'bg-[#2b303b] text-amber-400 shadow-sm font-bold'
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
                    if (d && !deadlineAt) setDeadlineAt(`${d}T18:00`);
                  }}
                  class={`w-full border rounded-xl px-3.5 py-3 text-sm font-semibold focus:outline-none transition ${
                    isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500 focus:bg-white'
                      : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500'
                  }`}
                />
              </div>

            </div>

            {/* Deadline Date & Time Input & Quick Practical Presets */}
            <div>
              <div class="flex items-center justify-between mb-1.5">
                <label class={`block text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                  Work Deadline (Date & Time) <span class="text-slate-400 font-normal text-[11px] lowercase">(optional)</span>
                </label>
                {deadlineAt ? (
                  <button
                    type="button"
                    onClick={() => setDeadlineAt('')}
                    class="text-[11px] text-rose-500 hover:text-rose-600 font-bold transition flex items-center space-x-1 cursor-pointer"
                  >
                    <span>Clear Deadline</span>
                  </button>
                ) : (
                  <span class="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                    No Deadline (stays in profile until completed)
                  </span>
                )}
              </div>

              {/* Practical Preset Quick Options for Standard 9 AM - 6 PM Shift */}
              <div class="flex items-center flex-wrap gap-1.5 mb-2.5">
                <button
                  type="button"
                  onClick={() => {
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
                    setDeadlineAt(`${todayStr}T18:00`);
                  }}
                  class={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center space-x-1 ${
                    deadlineAt === `${todayStr}T18:00`
                      ? 'bg-amber-600 text-white border-amber-700 shadow-sm'
                      : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border-[#30363d]'
                  }`}
                  title="Standard Shift End Delivery (6:00 PM today)"
                >
                  <Clock class="w-3 h-3 text-amber-500" />
                  <span>Today 6:00 PM (Shift End)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDeadlineAt(`${tomorrowStr}T13:30`);
                  }}
                  class={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center space-x-1 ${
                    deadlineAt === `${tomorrowStr}T13:30`
                      ? 'bg-amber-600 text-white border-amber-700 shadow-sm'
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
                    setDeadlineAt(`${tomorrowStr}T18:00`);
                  }}
                  class={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center space-x-1 ${
                    deadlineAt === `${tomorrowStr}T18:00`
                      ? 'bg-amber-600 text-white border-amber-700 shadow-sm'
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
                    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500'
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
                  <span class="text-xs font-extrabold block">
                    {isManagementOnly ? 'Executive Priority Flag' : 'Mid-Day Urgent Push'}
                  </span>
                  <span class="text-[11px] font-medium block opacity-90">
                    {isManagementOnly 
                      ? 'Flags as top executive priority & alerts management executive' 
                      : 'Triggers immediate pop-up sound & alert badge on designer screen'}
                  </span>
                </div>
              </label>
            </div>

            {/* M S Arjun Exclusive Active Duration Override Field */}
            {isEditing && isArjun && (
              <div class={`p-3.5 rounded-xl border space-y-2.5 ${
                isLight ? 'bg-amber-50/80 border-amber-300' : 'bg-[#1e1910] border-amber-800/50'
              }`}>
                <div class="flex items-center justify-between">
                  <span class="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center space-x-1.5">
                    <Sparkles class="w-3.5 h-3.5 text-amber-500" />
                    <span>Active Work Duration (M S Arjun Exclusive)</span>
                  </span>
                  <span class="px-2 py-0.5 rounded text-[9px] font-mono font-extrabold bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                    Developer Control
                  </span>
                </div>
                <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  Directly modify cumulative logged time for this task to resolve runaway timers or adjust working hours.
                </p>
                <div class="grid grid-cols-2 gap-3 pt-0.5">
                  <div>
                    <label class="text-[10px] font-extrabold uppercase text-slate-400 block mb-1">Hours (HH)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={overrideHours}
                      onChange={(e) => setOverrideHours(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      class={`w-full px-3 py-1.5 rounded-xl border text-sm font-mono font-bold ${
                        isLight ? 'bg-white border-amber-200 text-slate-900 focus:ring-amber-500' : 'bg-[#0d1117] border-[#30363d] text-white focus:ring-amber-400'
                      }`}
                    />
                  </div>
                  <div>
                    <label class="text-[10px] font-extrabold uppercase text-slate-400 block mb-1">Minutes (MM)</label>
                    <input
                      type="number"
                      min="0"
                      max="59"
                      value={overrideMinutes}
                      onChange={(e) => setOverrideMinutes(Math.max(0, Math.min(59, parseInt(e.target.value, 10) || 0)))}
                      class={`w-full px-3 py-1.5 rounded-xl border text-sm font-mono font-bold ${
                        isLight ? 'bg-white border-amber-200 text-slate-900 focus:ring-amber-500' : 'bg-[#0d1117] border-[#30363d] text-white focus:ring-amber-400'
                      }`}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className={`flex flex-wrap sm:flex-nowrap items-center justify-end gap-2 sm:gap-3 pt-5 mt-6 border-t ${
              isLight ? 'border-slate-200' : 'border-[#30363d]'
            }`}>
              <button
                type="button"
                onClick={handleClose}
                className={`px-4 py-2.5 text-xs font-bold rounded-xl transition ios-btn-spring cursor-pointer ${
                  isLight
                    ? 'text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200'
                    : 'text-[#c9d1d9] hover:text-white bg-[#21262d] hover:bg-[#30363d]'
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`px-5 py-2.5 text-xs font-bold text-white rounded-xl shadow-md flex items-center space-x-2 transition cursor-pointer ios-btn-spring select-none ${
                  isReopening
                    ? 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 shadow-amber-500/25 ring-1 ring-amber-400/50'
                    : 'btn-premium-primary'
                }`}
              >
                {isReopening ? <RotateCcw className="w-4 h-4" /> : isEditing ? <Edit3 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                <span>{isReopening ? 'Reopen & Save Changes' : isEditing ? 'Save Changes' : (taskMode === 'self' ? 'Add Self Task' : (isManagementOnly ? 'Assign Management Directive' : 'Assign Task'))}</span>
              </button>
            </div>

          </form>
        </>
      )}
    </AnimatedModal>
  );
}
