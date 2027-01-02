import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { io } from 'socket.io-client';
import { createPortal } from 'react-dom';
import { useEscapeKey } from '../utils/escapeStack';
import {
  Calendar as CalendarIcon,
  Clock,
  Users,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  Trash2,
  Edit2,
  X,
  MapPin,
  Briefcase,
  Layers,
  Sparkles,
  User,
  Shield,
  ArrowRight,
  Check,
  CalendarDays,
  ListTodo,
  TrendingUp,
  RefreshCw,
  Eye,
  Info,
  Clock3,
  CalendarCheck2,
  GripVertical,
  Undo2
} from 'lucide-react';
import { exportAoaToExcel } from '../utils/excelExport';

// Priority Badges with high-contrast text in both light and dark mode
const PRIORITY_BADGES = {
  urgent: 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300 font-black',
  high: 'bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-300 font-black',
  medium: 'bg-blue-500/15 border-blue-500/40 text-blue-800 dark:text-blue-300 font-bold',
  low: 'bg-slate-500/15 border-slate-500/40 text-slate-700 dark:text-slate-300 font-bold'
};

// Schedule Type Icons & Colors
const TYPE_CONFIG = {
  task: { label: 'Task Assignment', color: 'bg-amber-500 text-slate-950', dot: 'bg-amber-500' },
  shift: { label: 'Shift / Roster', color: 'bg-emerald-500 text-slate-950', dot: 'bg-emerald-500' },
  meeting: { label: 'Client / Team Meeting', color: 'bg-blue-500 text-white', dot: 'bg-blue-500' },
  site_visit: { label: 'Site Inspection / Visit', color: 'bg-purple-500 text-white', dot: 'bg-purple-500' },
  review: { label: 'Design Review / QA', color: 'bg-indigo-500 text-white', dot: 'bg-indigo-500' },
  leave: { label: 'Leave / Day Off', color: 'bg-slate-500 text-white', dot: 'bg-slate-400' },
  deadline: { label: 'Project Deadline', color: 'bg-rose-500 text-white', dot: 'bg-rose-500' }
};

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

import MonthYearQuickPicker from './MonthYearQuickPicker';
import { isSajithaUser, isSinoUser } from '../App';

export default function CompanyScheduleCalendar({
  currentUser,
  theme = 'dark',
  initialPersonId = 'all',
  initialDepartment = 'all',
  hideHeader = false,
  onAssignTask
}) {
  const isLight = theme === 'light';

  // Navigation & Mode
  const [activeView, setActiveView] = useState('monthly'); // 'monthly' | 'daily'
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(() => {
    const d = new Date();
    return d.toISOString().split('T')[0];
  });

  // Role-based visibility: designers only see their individual schedule
  const userRole = (currentUser?.role || '').toLowerCase();
  const isManagementOrDirector = ['director', 'manager', 'management', 'developer', 'admin', 'accounts'].includes(userRole) || isSajithaUser(currentUser);
  const isIndividualOnly = Boolean(currentUser && !isManagementOrDirector);

  const isSenior = (user) => {
    if (!user) return false;
    const name = (user.name || '').toLowerCase();
    const spec = (user.specialization || '').toLowerCase();
    return spec.includes('senior') || name.includes('shahana') || name.includes('akhil') || name.includes('george');
  };

  const canAssignTask = Boolean(isManagementOrDirector || (currentUser?.role === 'designer' && isSenior(currentUser)));
  const isSino = isSinoUser(currentUser);
  const isAjeesh = Boolean(currentUser && (Number(currentUser.id) === 34 || (currentUser.name || '').trim().toLowerCase().includes('ajeesh')));
  const ajeeshStaffIds = useMemo(() => [34, 88, 41, 59, 63, 77], []);

  // Filters & Search
  const [selectedPersonId, setSelectedPersonId] = useState(() => {
    if (isIndividualOnly && currentUser?.id) {
      return String(currentUser.id);
    }
    return initialPersonId || 'all';
  });
  const [selectedDepartment, setSelectedDepartment] = useState(() => initialDepartment || 'all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (initialDepartment && initialDepartment !== 'all') {
      setSelectedDepartment(initialDepartment);
    }
  }, [initialDepartment]);

  // Lock to individual designer whenever currentUser is present
  useEffect(() => {
    if (isIndividualOnly && currentUser?.id) {
      setSelectedPersonId(String(currentUser.id));
      setSelectedDepartment('all');
    }
  }, [isIndividualOnly, currentUser?.id]);

  // Data
  const [users, setUsers] = useState([]);
  const [schedulesData, setSchedulesData] = useState({ items: [], total: 0, date_counts: {} });
  const [dailyRoster, setDailyRoster] = useState(null);
  const [loading, setLoading] = useState(true);

  // Modals & Interactive Viewers
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDetailDrawer, setShowDetailDrawer] = useState(false);
  const [activeDetailItem, setActiveDetailItem] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [modalInitialDate, setModalInitialDate] = useState(selectedDay);

  // Universal Escape key dismissal for modals (LIFO stack)
  useEscapeKey(() => {
    if (showAddModal) {
      setShowAddModal(false);
      setEditingItem(null);
    } else if (activeDetailItem) {
      setActiveDetailItem(null);
    }
  }, Boolean(showAddModal || activeDetailItem));

  // Premium Drag & Drop and Floating Toast States
  const [draggedItem, setDraggedItem] = useState(null);
  const [dragOverDate, setDragOverDate] = useState(null);
  const [dragOverUserId, setDragOverUserId] = useState(null);
  const [toastNotification, setToastNotification] = useState(null);

  const showToast = useCallback((message, undoFn = null) => {
    setToastNotification({ message, undoFn, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toastNotification) return;
    const timer = setTimeout(() => {
      setToastNotification(null);
    }, 5000);
    return () => clearTimeout(timer);
  }, [toastNotification]);

  // Global Drag-and-Drop safety listener: immediately clears any faded/dragged item state on release
  useEffect(() => {
    const handleGlobalDragEnd = () => {
      setDraggedItem(null);
      setDragOverDate(null);
      setDragOverUserId(null);
    };
    window.addEventListener('dragend', handleGlobalDragEnd);
    window.addEventListener('drop', handleGlobalDragEnd);
    return () => {
      window.removeEventListener('dragend', handleGlobalDragEnd);
      window.removeEventListener('drop', handleGlobalDragEnd);
    };
  }, []);

  // Form State for Add / Edit
  const [formData, setFormData] = useState({
    user_id: '',
    schedule_date: selectedDay,
    start_time: '09:30',
    end_time: '18:00',
    is_full_day: true,
    title: '',
    description: '',
    schedule_type: 'task',
    priority: 'medium',
    status: 'scheduled',
    location: '',
    shift_name: 'Regular Shift',
    notes: '',
    also_create_task: false
  });

  // Calculate year and month strings
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth(); // 0-11
  const yearMonthStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;

  // Fetch Users
  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch('/api/schedules/users');
      if (res.ok) {
        const data = await res.json();
        setUsers(data || []);
      }
    } catch (e) {
      console.error('Error fetching users for schedule:', e);
    }
  }, []);

  // Fetch Schedules for Current Month & Filters
  const fetchSchedules = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.set('month', yearMonthStr);

      const targetUserId = isIndividualOnly && currentUser?.id
        ? String(currentUser.id)
        : (selectedPersonId && selectedPersonId !== 'all' ? selectedPersonId : null);

      if (targetUserId) {
        params.set('user_id', targetUserId);
      }
      if (!isIndividualOnly && !isAjeesh && selectedDepartment && selectedDepartment !== 'all') {
        params.set('role', selectedDepartment);
      }
      if (searchTerm) {
        params.set('search', searchTerm);
      }

      const res = await fetch(`/api/schedules?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setSchedulesData(data);
      }
    } catch (e) {
      console.error('Error fetching schedules:', e);
    } finally {
      setLoading(false);
    }
  }, [yearMonthStr, selectedPersonId, selectedDepartment, searchTerm, isIndividualOnly, isAjeesh, currentUser?.id]);

  // Fetch Company-Wide Daily Roster
  const fetchDailyRoster = useCallback(async (date) => {
    try {
      const targetDate = date || selectedDay;
      const params = new URLSearchParams();
      params.set('date', targetDate);

      const targetUserId = isIndividualOnly && currentUser?.id
        ? String(currentUser.id)
        : (selectedPersonId && selectedPersonId !== 'all' ? selectedPersonId : null);

      if (targetUserId) {
        params.set('user_id', targetUserId);
      }
      if (!isIndividualOnly && !isAjeesh && selectedDepartment && selectedDepartment !== 'all') {
        params.set('role', selectedDepartment);
      }
      if (searchTerm) {
        params.set('search', searchTerm);
      }

      const res = await fetch(`/api/schedules/daily?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setDailyRoster(data);
      }
    } catch (e) {
      console.error('Error fetching daily roster:', e);
    }
  }, [selectedDay, selectedPersonId, selectedDepartment, searchTerm, isIndividualOnly, isAjeesh, currentUser?.id]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    fetchSchedules();
  }, [fetchSchedules]);

  useEffect(() => {
    if (activeView === 'daily') {
      fetchDailyRoster(selectedDay);
    }
  }, [activeView, selectedDay, fetchDailyRoster]);

  // Real-time live synchronization for tasks & schedules
  useEffect(() => {
    const socket = io();
    const handleRefresh = () => {
      fetchSchedules();
      if (activeView === 'daily') {
        fetchDailyRoster(selectedDay);
      }
    };
    socket.on('task_created', handleRefresh);
    socket.on('task_updated', handleRefresh);
    socket.on('projects_changed', handleRefresh);
    socket.on('task_deleted', handleRefresh);
    socket.on('schedule_created', handleRefresh);
    socket.on('schedule_updated', handleRefresh);
    socket.on('schedule_deleted', handleRefresh);
    return () => {
      socket.disconnect();
    };
  }, [fetchSchedules, fetchDailyRoster, activeView, selectedDay]);

  // Month Navigation
  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentYear, currentMonth - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentYear, currentMonth + 1, 1));
  };

  const handleToday = () => {
    const now = new Date();
    setCurrentDate(now);
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const todayStr = `${y}-${m}-${d}`;
    setSelectedDay(todayStr);
  };

  // Build Calendar Matrix (Weeks x 7 Days)
  const calendarMatrix = useMemo(() => {
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1);
    const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0);

    // Sunday-based index: 0 = Sun, 1 = Mon, ..., 6 = Sat
    const startDayOfWeek = firstDayOfMonth.getDay();

    const daysInMonth = lastDayOfMonth.getDate();
    const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();

    const weeks = [];
    let currentWeek = [];

    // Previous month padding days
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      const prevMonth = currentMonth === 0 ? 12 : currentMonth;
      const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;
      const dateStr = `${prevYear}-${String(prevMonth).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      currentWeek.push({
        dayNum,
        dateStr,
        isCurrentMonth: false,
        isPrevMonth: true
      });
    }

    // Current month days
    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      currentWeek.push({
        dayNum,
        dateStr,
        isCurrentMonth: true
      });

      if (currentWeek.length === 7) {
        weeks.push(currentWeek);
        currentWeek = [];
      }
    }

    // Next month padding days
    if (currentWeek.length > 0) {
      let nextDayNum = 1;
      while (currentWeek.length < 7) {
        const nextMonth = currentMonth === 11 ? 1 : currentMonth + 2;
        const nextYear = currentMonth === 11 ? currentYear + 1 : currentYear;
        const dateStr = `${nextYear}-${String(nextMonth).padStart(2, '0')}-${String(nextDayNum).padStart(2, '0')}`;
        currentWeek.push({
          dayNum: nextDayNum,
          dateStr,
          isCurrentMonth: false,
          isNextMonth: true
        });
        nextDayNum++;
      }
      weeks.push(currentWeek);
    }

    return weeks;
  }, [currentYear, currentMonth]);

  // Map schedules by date (with seamless deduplication)
  const schedulesByDate = useMemo(() => {
    const map = {};
    const seen = new Set();
    (schedulesData.items || []).forEach(item => {
      if (isIndividualOnly && currentUser?.id && Number(item.user_id) !== Number(currentUser.id)) {
        return; // Guard: never show other staff entries to individual designers
      }
      if (isAjeesh && !ajeeshStaffIds.includes(Number(item.user_id))) {
        return; // Guard: for Ajeesh, only show his schedules, Sreeja's schedules, and Drivers schedules
      }
      // Deduplicate key by date, user_id, and title to prevent duplicate visual rendering
      const dedupKey = `${item.schedule_date}_${item.user_id}_${(item.title || '').trim().toLowerCase()}`;
      if (seen.has(dedupKey)) {
        return;
      }
      seen.add(dedupKey);

      if (!map[item.schedule_date]) map[item.schedule_date] = [];
      map[item.schedule_date].push(item);
    });
    return map;
  }, [schedulesData, isIndividualOnly, isAjeesh, ajeeshStaffIds, currentUser?.id]);

  // Selected Day Items
  const selectedDayItems = useMemo(() => {
    return schedulesByDate[selectedDay] || [];
  }, [schedulesByDate, selectedDay]);

  // Selected Person Object
  const selectedPersonObj = useMemo(() => {
    if (selectedPersonId === 'all') return null;
    return users.find(u => String(u.id) === String(selectedPersonId)) || null;
  }, [users, selectedPersonId]);

  // Quick Date Helpers for Modal
  const getOffsetDate = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  };

  const getNextMonday = () => {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() + (day === 0 ? 1 : 8 - day);
    const nextMon = new Date(d.setDate(diff));
    return nextMon.toISOString().split('T')[0];
  };

  // Open Standard Edit Task / Directive Modal
  const handleOpenEditModal = (item) => {
    if (onAssignTask) {
      onAssignTask(item.user_id, item);
      return;
    }
    window.dispatchEvent(new CustomEvent('open-task-modal', {
      detail: { userId: item?.user_id, task: item }
    }));
  };

  // Drag & Drop Handlers
  const handleDragStart = (e, item) => {
    if (isIndividualOnly && Number(item.user_id) !== Number(currentUser?.id)) {
      e.preventDefault();
      return;
    }
    setDraggedItem(item);
    try {
      e.dataTransfer.setData('text/plain', JSON.stringify({
        id: item.id,
        source: item.source,
        task_id: item.task_id,
        schedule_id: item.schedule_id,
        title: item.title,
        schedule_date: item.schedule_date,
        user_id: item.user_id
      }));
      e.dataTransfer.effectAllowed = 'move';
    } catch (err) {}
  };

  const handleDragEnd = () => {
    setDraggedItem(null);
    setDragOverDate(null);
    setDragOverUserId(null);
  };

  const handleDragOverCell = (e, dateStr) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverDate !== dateStr) {
      setDragOverDate(dateStr);
    }
  };

  const handleDragLeaveCell = (e, dateStr) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    if (dragOverDate === dateStr) {
      setDragOverDate(null);
    }
  };

  const handleDropOnCell = async (e, targetDate) => {
    e.preventDefault();
    setDragOverDate(null);
    const item = draggedItem;
    setDraggedItem(null);
    if (!item) return;
    if (item.schedule_date === targetDate) return;

    const originalDate = item.schedule_date;
    const formattedTarget = new Date(targetDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    // Optimistic UI state update
    setSchedulesData(prev => ({
      ...prev,
      items: (prev.items || []).map(entry => 
        (entry.id === item.id || (entry.task_id && entry.task_id === item.task_id) || (entry.schedule_id && entry.schedule_id === item.schedule_id))
          ? { ...entry, schedule_date: targetDate }
          : entry
      )
    }));

    if (activeDetailItem && activeDetailItem.id === item.id) {
      setActiveDetailItem(prev => prev ? { ...prev, schedule_date: targetDate } : null);
    }

    try {
      const res = await fetch('/api/schedules/reschedule', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          source: item.source,
          task_id: item.task_id,
          schedule_id: item.schedule_id,
          new_date: targetDate
        })
      });

      if (!res.ok) throw new Error('Reschedule failed');

      fetchSchedules();
      if (activeView === 'daily') fetchDailyRoster(selectedDay);

      showToast(`Rescheduled "${item.title}" to ${formattedTarget}`, async () => {
        await fetch('/api/schedules/reschedule', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: item.id,
            source: item.source,
            task_id: item.task_id,
            schedule_id: item.schedule_id,
            new_date: originalDate
          })
        });
        await fetchSchedules();
        if (activeView === 'daily') await fetchDailyRoster(selectedDay);
      });
    } catch (err) {
      await fetchSchedules();
      alert('Could not move task: ' + err.message);
    }
  };

  const handleDropOnStaff = async (e, targetUser) => {
    e.preventDefault();
    setDragOverUserId(null);
    const item = draggedItem;
    setDraggedItem(null);
    if (!item) return;
    if (Number(item.user_id) === Number(targetUser.id)) return;

    const originalUserId = item.user_id;

    // Optimistic update
    setSchedulesData(prev => ({
      ...prev,
      items: (prev.items || []).map(entry => 
        (entry.id === item.id || (entry.task_id && entry.task_id === item.task_id) || (entry.schedule_id && entry.schedule_id === item.schedule_id))
          ? { ...entry, user_id: targetUser.id, user_name: targetUser.name, user_specialization: targetUser.specialization, user_role: targetUser.role }
          : entry
      )
    }));

    try {
      const res = await fetch('/api/schedules/reschedule', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          source: item.source,
          task_id: item.task_id,
          schedule_id: item.schedule_id,
          new_user_id: targetUser.id
        })
      });

      if (!res.ok) throw new Error('Reassignment failed');

      fetchSchedules();
      if (activeView === 'daily') fetchDailyRoster(selectedDay);

      showToast(`Reassigned "${item.title}" to ${targetUser.name}`, async () => {
        await fetch('/api/schedules/reschedule', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: item.id,
            source: item.source,
            task_id: item.task_id,
            schedule_id: item.schedule_id,
            new_user_id: originalUserId
          })
        });
        await fetchSchedules();
        if (activeView === 'daily') await fetchDailyRoster(selectedDay);
      });
    } catch (err) {
      await fetchSchedules();
      alert('Could not reassign task: ' + err.message);
    }
  };

  // Submit Schedule Entry (Create or Update)
  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        start_time: formData.is_full_day ? null : formData.start_time,
        end_time: formData.is_full_day ? null : formData.end_time,
        created_by_id: currentUser?.id,
        source: editingItem?.source,
        task_id: editingItem?.task_id,
        schedule_id: editingItem?.schedule_id
      };

      const targetId = editingItem ? (editingItem.task_id || editingItem.schedule_id || editingItem.id) : null;
      const url = editingItem ? `/api/schedules/${targetId}` : '/api/schedules';
      const method = editingItem ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        setShowAddModal(false);
        const actionLabel = editingItem ? 'Updated task' : 'Scheduled task';
        showToast(`${actionLabel} "${formData.title}" successfully`);
        setEditingItem(null);
        await fetchSchedules();
        if (activeView === 'daily') await fetchDailyRoster(selectedDay);
      } else {
        const err = await res.json();
        alert('Failed to save schedule: ' + (err.error || 'Server error'));
      }
    } catch (err) {
      alert('Error submitting schedule: ' + err.message);
    }
  };

  // Toggle or Update Status of an Item
  const handleUpdateStatus = async (item, newStatus) => {
    try {
      if (item.source === 'task' || item.task_id) {
        const taskId = item.task_id || item.id;
        const res = await fetch(`/api/tasks/${taskId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: newStatus })
        });
        if (res.ok) {
          if (activeDetailItem) {
            setActiveDetailItem(prev => prev ? { ...prev, status: newStatus } : null);
          }
          showToast(`Status updated to ${newStatus}`);
          await fetchSchedules();
          if (activeView === 'daily') await fetchDailyRoster(selectedDay);
        }
      } else {
        const scheduleId = item.schedule_id || item.id;
        const res = await fetch(`/api/schedules/${scheduleId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: newStatus })
        });
        if (res.ok) {
          if (activeDetailItem) {
            setActiveDetailItem(prev => prev ? { ...prev, status: newStatus } : null);
          }
          showToast(`Status updated to ${newStatus}`);
          await fetchSchedules();
          if (activeView === 'daily') await fetchDailyRoster(selectedDay);
        }
      }
    } catch (err) {
      console.error('Error updating status:', err);
    }
  };

  // Delete Schedule Entry
  const handleDeleteSchedule = async (id, source = 'schedule') => {
    if (!window.confirm('Are you sure you want to remove this entry?')) return;
    try {
      const res = await fetch(`/api/schedules/${id}?source=${source}`, { 
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source })
      });
      if (res.ok) {
        setActiveDetailItem(null);
        showToast('Entry removed from schedule');
        await fetchSchedules();
        if (activeView === 'daily') await fetchDailyRoster(selectedDay);
      }
    } catch (err) {
      alert('Error deleting schedule: ' + err.message);
    }
  };

  // Open Standard Assign Task Modal for a specific day and/or user
  const handleAssignTask = (dateStr = null, userId = null) => {
    const targetUserId = (isIndividualOnly || isSino) && currentUser?.id
      ? currentUser.id
      : (userId || (selectedPersonId !== 'all' ? selectedPersonId : null));
    const targetDate = dateStr || selectedDay;

    if (onAssignTask) {
      onAssignTask(targetUserId, null, null, targetDate);
    } else {
      window.dispatchEvent(new CustomEvent('open-task-modal', {
        detail: { userId: targetUserId, date: targetDate }
      }));
    }
  };

  const handleOpenAddForDay = (dateStr, userId = null) => handleAssignTask(dateStr, userId);

  // Export Month to Excel
  const handleExportMonthToExcel = () => {
    const monthName = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });
    const headers = [
      'Date', 'Employee Name', 'Designation / Role', 'Department', 'Type', 'Title',
      'Start Time', 'End Time', 'Priority', 'Status', 'Location / Shift', 'Notes', 'Source'
    ];

    const rows = (schedulesData.items || []).map(item => [
      item.schedule_date,
      item.user_name,
      item.user_specialization || item.user_role,
      item.user_department || item.user_role,
      item.schedule_type?.toUpperCase(),
      item.title,
      item.start_time || 'Full Day',
      item.end_time || '—',
      item.priority?.toUpperCase(),
      item.status?.toUpperCase(),
      item.location || item.shift_name || '',
      item.notes || item.description || '',
      item.source === 'task' ? 'Task Assignment' : 'Calendar Schedule'
    ]);

    const personLabel = selectedPersonObj ? `_${selectedPersonObj.name.replace(/\s+/g, '_')}` : '_All_Company';
    exportAoaToExcel(`Company_Schedule_${monthName.replace(/\s+/g, '_')}${personLabel}.xlsx`, 'Company Schedule', [headers, ...rows]);
  };

  // Dynamic department counts based on full user list
  const departmentCounts = useMemo(() => {
    const counts = { 
      all: users.length, 
      signage: 0, 
      interior_exterior: 0, 
      management: 0, 
      accounts: 0, 
      operations: 0 
    };
    users.forEach(u => {
      const r = (u.role || '').toLowerCase();
      const dept = (u.department || '').toLowerCase();
      const spec = (u.specialization || '').toLowerCase();
      if (r === 'designer') {
        if (dept.includes('interior') || spec.includes('interior')) {
          counts.interior_exterior++;
        } else {
          counts.signage++;
        }
      } else if (['management', 'manager', 'director', 'developer'].includes(r)) {
        counts.management++;
      } else if (['accounts', 'accountant'].includes(r)) {
        counts.accounts++;
      } else {
        counts.operations++;
      }
    });
    return counts;
  }, [users]);

  // Filter users in dropdown when department is picked
  const filteredUsersForSelect = useMemo(() => {
    if (isAjeesh) {
      return users.filter(u => ajeeshStaffIds.includes(Number(u.id))).sort((a, b) => {
        if (Number(a.id) === 34) return -1;
        if (Number(b.id) === 34) return 1;
        if (Number(a.id) === 88) return -1;
        if (Number(b.id) === 88) return 1;
        return (a.name || '').localeCompare(b.name || '');
      });
    }
    if (selectedDepartment === 'all') return users;
    return users.filter(u => {
      const r = (u.role || '').toLowerCase();
      const dept = (u.department || '').toLowerCase();
      const spec = (u.specialization || '').toLowerCase();
      if (selectedDepartment === 'signage') {
        return r === 'designer' && (dept.includes('signage') || spec.includes('signage') || (!dept.includes('interior') && !spec.includes('interior')));
      }
      if (selectedDepartment === 'interior_exterior') {
        return r === 'designer' && (dept.includes('interior') || spec.includes('interior'));
      }
      if (selectedDepartment === 'designer') return r === 'designer';
      if (selectedDepartment === 'management') return ['management', 'manager', 'director', 'developer'].includes(r);
      if (selectedDepartment === 'accounts') return ['accounts', 'accountant'].includes(r) || dept.includes('account') || dept.includes('finance') || dept.includes('office') || spec.includes('office') || spec.includes('account');
      if (selectedDepartment === 'operations') return !['designer', 'management', 'manager', 'director', 'developer', 'accounts', 'accountant'].includes(r);
      return true;
    });
  }, [users, isAjeesh, ajeeshStaffIds, selectedDepartment]);

  // Filter daily roster staff by department and user on client side too
  const filteredDailyStaff = useMemo(() => {
    if (!dailyRoster?.staff) return [];
    return dailyRoster.staff.filter(({ user }) => {
      if (isIndividualOnly && currentUser?.id) {
        return Number(user.id) === Number(currentUser.id);
      }
      if (isAjeesh && !ajeeshStaffIds.includes(Number(user.id))) {
        return false;
      }
      if (selectedPersonId !== 'all' && String(user.id) !== String(selectedPersonId)) {
        return false;
      }
      if (!isAjeesh && selectedDepartment !== 'all') {
        const r = (user.role || '').toLowerCase();
        const dept = (user.department || '').toLowerCase();
        const spec = (user.specialization || '').toLowerCase();
        if (selectedDepartment === 'signage') {
          if (r !== 'designer' || (!dept.includes('signage') && !spec.includes('signage') && (dept.includes('interior') || spec.includes('interior')))) return false;
        } else if (selectedDepartment === 'interior_exterior') {
          if (r !== 'designer' || (!dept.includes('interior') && !spec.includes('interior'))) return false;
        } else if (selectedDepartment === 'designer' && r !== 'designer') {
          return false;
        } else if (selectedDepartment === 'management' && !['management', 'manager', 'director', 'developer'].includes(r)) {
          return false;
        } else if (selectedDepartment === 'accounts' && !['accounts', 'accountant'].includes(r) && !dept.includes('account') && !dept.includes('finance') && !dept.includes('office') && !spec.includes('office') && !spec.includes('account')) {
          return false;
        } else if (selectedDepartment === 'operations' && ['designer', 'management', 'manager', 'director', 'developer', 'accounts', 'accountant'].includes(r)) {
          return false;
        }
      }
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchName = (user.name || '').toLowerCase().includes(term);
        const matchSpec = (user.specialization || '').toLowerCase().includes(term);
        const matchDept = (user.department || '').toLowerCase().includes(term);
        if (!matchName && !matchSpec && !matchDept) return false;
      }
      return true;
    });
  }, [dailyRoster, selectedPersonId, selectedDepartment, searchTerm, isIndividualOnly, isAjeesh, ajeeshStaffIds, currentUser?.id]);

  const todayStr = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  return (
    <div className="space-y-4 animate-fade-slide">
      {/* ========================================================================= */}
      {/* 1. TOP EXECUTIVE HEADER & CONTROLS TOOLBAR                                */}
      {/* ========================================================================= */}
      <div className={`p-4 sm:p-5 rounded-3xl border shadow-lg relative overflow-visible z-20 transition-all ${
        isLight
          ? 'bg-white border-slate-200/90 shadow-slate-200/50'
          : 'bg-[#161b22] border-[#30363d] shadow-black/40 text-white'
      }`}>
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          
          {/* Header title (Hidden if parent page already shows header) */}
          {!hideHeader ? (
            <div>
              <div className="flex items-center space-x-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
                  <CalendarDays className="w-5 h-5 stroke-[2.2]" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h2 className="font-heading font-black text-lg sm:text-xl text-slate-900 dark:text-white">
                      Company Schedule &amp; Master Calendar
                    </h2>
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full font-mono font-extrabold uppercase tracking-wide bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                      Live Unified Roster
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Universal company-wide schedule, daily agendas, and day-by-day monthly planning for all 76 staff.
                  </p>
                </div>
              </div>
            </div>
          ) : isIndividualOnly ? (
            <div className="flex items-center space-x-2">
              <span className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center space-x-1.5">
                <CalendarDays className="w-4 h-4" />
                <span>My Individual Schedule</span>
              </span>
            </div>
          ) : (
            <div className="flex items-center space-x-2">
              <span className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center space-x-1.5">
                <CalendarDays className="w-4 h-4" />
                <span>Executive Schedule Workspace</span>
              </span>
            </div>
          )}

          {/* Luxury Switcher & Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {/* View Toggle: Monthly vs Daily */}
            <div className={`p-1 rounded-2xl border flex items-center space-x-1 ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
            }`}>
              <button
                type="button"
                onClick={() => setActiveView('monthly')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer ${
                  activeView === 'monthly'
                    ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-950 hover:bg-slate-200/60'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <CalendarIcon className="w-3.5 h-3.5" />
                <span>Monthly Calendar</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveView('daily')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer ${
                  activeView === 'daily'
                    ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-950 hover:bg-slate-200/60'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Daily Schedule</span>
              </button>
            </div>

            {/* Standard '+ Assign Task' / '+ Add Self Task' Button */}
            {canAssignTask && (
              <button
                type="button"
                onClick={() => handleAssignTask(selectedDay)}
                className="px-4 py-2 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs font-black flex items-center space-x-1.5 shadow-sm shadow-amber-500/25 cursor-pointer active:scale-95 transition"
                title={isSino ? "Add Self Task" : "Assign Task"}
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>{isSino ? 'Add Self Task' : 'Assign Task'}</span>
              </button>
            )}

            {/* Export to Excel */}
            <button
              type="button"
              onClick={handleExportMonthToExcel}
              className={`p-2 rounded-2xl border text-xs font-bold flex items-center space-x-1 hover:border-emerald-500 text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition cursor-pointer ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`}
              title="Export Full Schedule to Excel (.xlsx)"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
            </button>
          </div>
        </div>

        {/* Month Navigation & Filter Bar */}
        <div className="mt-4 pt-4 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-col md:flex-row md:items-center justify-between gap-3">
          
          {/* Month Navigator */}
          <div className="flex items-center space-x-1 sm:space-x-1.5">
            {/* Previous Year (-1 Year) */}
            <button
              type="button"
              onClick={() => {
                const newD = new Date(currentYear - 1, currentMonth, 1);
                setCurrentDate(newD);
                setSelectedDay(newD.toISOString().split('T')[0]);
              }}
              className={`p-2 rounded-xl border hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer transition ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`}
              title="Previous Year (-1 Year)"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>

            {/* Previous Month (-1 Month) */}
            <button
              type="button"
              onClick={handlePrevMonth}
              className={`p-2 rounded-xl border hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-amber-500 cursor-pointer transition ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`}
              title="Previous Month (-1 Month)"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Direct Month & Year Quick Picker Popover */}
            <div className={`rounded-xl border relative z-30 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
            }`}>
              <MonthYearQuickPicker
                currentDate={currentDate}
                onChange={(newDate) => {
                  setCurrentDate(newDate);
                  setSelectedDay(newDate.toISOString().split('T')[0]);
                }}
                isLight={isLight}
              />
            </div>

            {/* Next Month (+1 Month) */}
            <button
              type="button"
              onClick={handleNextMonth}
              className={`p-2 rounded-xl border hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-amber-500 cursor-pointer transition ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`}
              title="Next Month (+1 Month)"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Next Year (+1 Year) */}
            <button
              type="button"
              onClick={() => {
                const newD = new Date(currentYear + 1, currentMonth, 1);
                setCurrentDate(newD);
                setSelectedDay(newD.toISOString().split('T')[0]);
              }}
              className={`p-2 rounded-xl border hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer transition ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`}
              title="Next Year (+1 Year)"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleToday}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold hover:border-amber-500 text-slate-700 dark:text-slate-300 hover:text-amber-500 cursor-pointer transition ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`}
            >
              Today
            </button>
          </div>

          {/* Interactive Filters: Staff Member & Department */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Real-time search filter */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Filter by name / task..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className={`pl-8 pr-3 py-1.5 rounded-xl text-xs font-bold border focus:outline-none focus:border-amber-500 w-36 sm:w-44 ${
                  isLight ? 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400' : 'bg-[#161b22] border-[#30363d] text-white placeholder:text-slate-500'
                }`}
              />
            </div>

            {/* Staff Selector (Management) vs Personal Schedule Badge (Designers) */}
            {isIndividualOnly ? (
              <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-400 font-black text-xs shadow-2xs select-none">
                <User className="w-3.5 h-3.5 text-amber-500" />
                <span>My Schedule: {currentUser?.name}</span>
              </div>
            ) : (
              <div className="flex items-center space-x-1.5">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap flex items-center space-x-1">
                  <User className="w-3.5 h-3.5 text-amber-500" />
                  <span className="hidden sm:inline">Staff:</span>
                </span>
                <select
                  value={selectedPersonId}
                  onChange={(e) => setSelectedPersonId(e.target.value)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer focus:outline-none focus:border-amber-500 max-w-[200px] sm:max-w-[240px] truncate ${
                    isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
                  }`}
                >
                  <option value="all">★ {isAjeesh ? 'Purchase, Fleet & Drivers' : 'All Staff'} ({filteredUsersForSelect.length})</option>
                  {filteredUsersForSelect.map(u => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.specialization || u.role})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Department Filter Dropdown (Hidden for individual designers) */}
            {!isIndividualOnly && !isAjeesh && (
              <select
                value={selectedDepartment}
                onChange={(e) => {
                  setSelectedDepartment(e.target.value);
                  setSelectedPersonId('all'); // Reset individual filter when department switches
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer focus:outline-none focus:border-amber-500 ${
                  isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
                }`}
              >
                <option value="all">All Departments ({departmentCounts.all})</option>
                <option value="signage">Signage Designers ({departmentCounts.signage})</option>
                <option value="interior_exterior">Interior and Exterior Designers ({departmentCounts.interior_exterior})</option>
                <option value="management">Management &amp; Admin ({departmentCounts.management})</option>
                <option value="accounts">Accounts &amp; Finance ({departmentCounts.accounts})</option>
                <option value="operations">Workshop &amp; Operations ({departmentCounts.operations})</option>
              </select>
            )}
          </div>
        </div>

        {/* Person Highlight Banner (Only for Management when inspecting a specific person) */}
        {!isIndividualOnly && selectedPersonObj && (
          <div className="mt-3 px-3.5 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between text-xs animate-fade-slide">
            <div className="flex items-center space-x-2.5">
              <div className="w-7 h-7 rounded-full bg-amber-500 text-slate-950 font-black text-xs flex items-center justify-center shadow-sm">
                {selectedPersonObj.name.charAt(0)}
              </div>
              <div>
                <span className="font-extrabold text-slate-900 dark:text-white">
                  Viewing Dedicated Schedule for {selectedPersonObj.name}
                </span>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 ml-1.5">
                  • {selectedPersonObj.specialization || selectedPersonObj.role} {selectedPersonObj.department ? `(${selectedPersonObj.department})` : ''}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedPersonId('all')}
              className="text-xs font-black text-amber-600 dark:text-amber-400 hover:underline cursor-pointer flex items-center space-x-1"
            >
              <span>View All Staff</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 2. MAIN VIEW SWITCHER: MONTHLY CALENDAR vs DAILY SCHEDULE ROSTER          */}
      {/* ========================================================================= */}
      {activeView === 'monthly' ? (
        /* ======================== MONTHLY CALENDAR VIEW ======================== */
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          
          {/* Main 7-Column Calendar Grid (Span 3 Cols) */}
          <div className={`lg:col-span-3 p-4 sm:p-5 rounded-3xl border shadow-lg space-y-3 ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            {/* Days of Week Header */}
            <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center text-xs font-black uppercase tracking-wider border-b pb-2.5 border-slate-200 dark:border-slate-800">
              {DAYS_OF_WEEK.map((d, idx) => (
                <div key={d} className={(idx === 0 || idx === 6) ? 'text-amber-500 font-black' : isLight ? 'text-slate-800' : 'text-slate-300'}>
                  {d}
                </div>
              ))}
            </div>

            {/* Weeks Matrix */}
            <div className="space-y-1.5 sm:space-y-2">
              {calendarMatrix.map((week, wIdx) => (
                <div key={wIdx} className="grid grid-cols-7 gap-1.5 sm:gap-2">
                  {week.map((cell) => {
                    const isToday = cell.dateStr === todayStr;
                    const isSelected = cell.dateStr === selectedDay;
                    const isDragTarget = dragOverDate === cell.dateStr;
                    const dayItems = schedulesByDate[cell.dateStr] || [];
                    const hasUrgent = dayItems.some(i => i.priority === 'urgent');

                    return (
                      <div
                        key={cell.dateStr}
                        onClick={() => {
                          setSelectedDay(cell.dateStr);
                          setShowDetailDrawer(true);
                        }}
                        onDoubleClick={() => handleAssignTask(cell.dateStr)}
                        onDragOver={(e) => handleDragOverCell(e, cell.dateStr)}
                        onDragLeave={(e) => handleDragLeaveCell(e, cell.dateStr)}
                        onDrop={(e) => handleDropOnCell(e, cell.dateStr)}
                        className={`min-h-[100px] sm:min-h-[116px] p-2 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between group relative select-none ${
                          isDragTarget
                            ? 'ring-2 ring-amber-500 border-amber-500 bg-amber-500/20 scale-[1.03] shadow-xl z-20'
                            : !cell.isCurrentMonth
                            ? isLight ? 'bg-slate-100/60 border-slate-200/50 opacity-40' : 'bg-[#0d1117]/40 border-slate-800/40 opacity-40'
                            : isSelected
                            ? isLight 
                              ? 'ring-1 ring-amber-500/40 border-amber-500/50 bg-amber-500/[0.04] shadow-xs'
                              : 'ring-1 ring-amber-500/40 border-amber-500/50 bg-amber-500/[0.04] shadow-xs'
                            : isToday
                            ? isLight
                              ? 'border-amber-400/60 bg-amber-50/40 shadow-xs'
                              : 'border-amber-500/40 bg-amber-500/[0.03] shadow-xs'
                            : isLight
                            ? 'bg-slate-50/90 border-slate-200 hover:border-slate-300 hover:bg-white shadow-2xs'
                            : 'bg-[#0d1117]/80 border-[#30363d]/80 hover:border-slate-600 hover:bg-[#161b22]'
                        }`}
                      >
                        {/* Day Header Row */}
                        <div className="flex items-center justify-between">
                          <span className={`text-xs font-mono w-6 h-6 rounded-full flex items-center justify-center ${
                            isToday
                              ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-bold'
                              : isSelected
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 font-bold'
                              : isLight
                              ? 'text-slate-800 font-bold'
                              : 'text-slate-200 font-bold'
                          }`}>
                            {cell.dayNum}
                          </span>

                          <div className="flex items-center space-x-1">
                            {hasUrgent && (
                              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" title="Urgent Task / Schedule" />
                            )}
                            {dayItems.length > 0 && (
                              <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-white/[0.08]">
                                {dayItems.length}
                              </span>
                            )}
                            {canAssignTask && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleAssignTask(cell.dateStr);
                                }}
                                className="opacity-0 group-hover:opacity-100 p-0.5 rounded-md hover:bg-amber-500 hover:text-slate-950 text-slate-400 transition cursor-pointer"
                                title={`Assign Task on ${cell.dateStr}`}
                              >
                                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Scheduled Items Badges (Draggable interactive chips) */}
                        <div className="space-y-1 my-1 overflow-hidden">
                          {dayItems.slice(0, 2).map((item) => (
                            <div
                              key={item.id}
                              draggable={true}
                              onDragStart={(e) => handleDragStart(e, item)}
                              onDragEnd={handleDragEnd}
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveDetailItem(item);
                              }}
                              className={`text-[10px] px-1.5 py-0.5 rounded-lg font-medium truncate flex items-center space-x-1 border cursor-grab active:cursor-grabbing hover:scale-[1.01] transition shadow-2xs ${
                                draggedItem?.id === item.id ? 'opacity-35 scale-95 border-amber-400 border-dashed' : ''
                              } ${
                                item.priority === 'urgent'
                                  ? isLight ? 'bg-rose-50 border-rose-200 text-rose-800 font-bold' : 'bg-rose-500/10 border-rose-500/30 text-rose-300 font-bold'
                                  : isLight
                                  ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
                                  : 'bg-[#161b22] hover:bg-[#1c2129] border-[#30363d] text-slate-200'
                              }`}
                              title={`Drag to reschedule, or click to edit: ${item.user_name} - ${item.title}`}
                            >
                              <GripVertical className="w-2.5 h-2.5 text-slate-400 opacity-0 group-hover:opacity-100 shrink-0" />
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                item.status === 'completed' 
                                  ? 'bg-emerald-400' 
                                  : item.priority === 'urgent' 
                                  ? 'bg-rose-400' 
                                  : item.schedule_type === 'meeting'
                                  ? 'bg-blue-400'
                                  : 'bg-slate-400 dark:bg-slate-500'
                              }`} />
                              <span className="truncate">
                                {(!isIndividualOnly && selectedPersonId === 'all') ? `${item.user_name?.split(' ')[0]}: ` : ''}
                                {item.title}
                              </span>
                            </div>
                          ))}
                          {dayItems.length > 2 && (
                            <div className="text-[9px] font-mono font-medium text-slate-500 dark:text-slate-400 hover:text-amber-500 pl-1">
                              +{dayItems.length - 2} more entries
                            </div>
                          )}
                        </div>

                        {/* Drag Target Helper Pill */}
                        {isDragTarget && (
                          <div className="absolute inset-x-1 bottom-1 py-0.5 text-center rounded-lg bg-amber-500 text-slate-950 font-black text-[9px] shadow-sm animate-pulse z-30">
                            Drop to Reschedule
                          </div>
                        )}

                        {/* Bottom subtle progress indicator */}
                        <div className="h-0.5 w-full rounded-full overflow-hidden bg-slate-100 dark:bg-white/[0.04]">
                          {dayItems.length > 0 && (
                            <div
                              className={`h-full ${hasUrgent ? 'bg-rose-500/60' : 'bg-slate-300 dark:bg-slate-600'}`}
                              style={{ width: `${Math.min(100, dayItems.length * 25)}%` }}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Side Panel: Selected Day Schedule Agenda */}
          <div className={`p-4 sm:p-5 rounded-3xl border shadow-lg space-y-4 flex flex-col justify-between ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    {isIndividualOnly ? 'My Day Agenda & Deliverables' : 'Day Agenda & Personnel'}
                  </span>
                  <h3 className="font-heading font-black text-base text-slate-900 dark:text-white">
                    {new Date(selectedDay).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                  </h3>
                </div>
                {canAssignTask && (
                  <button
                    type="button"
                    onClick={() => handleAssignTask(selectedDay)}
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs font-black flex items-center space-x-1 cursor-pointer shadow-xs transition active:scale-95"
                    title={isSino ? "Add Self Task for this day" : "Assign Task for this day"}
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>{isSino ? 'Add Self Task' : 'Assign Task'}</span>
                  </button>
                )}
              </div>

              {/* Day Agenda Items List */}
              <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
                {selectedDayItems.length === 0 ? (
                  <div className="p-8 text-center border border-dashed rounded-2xl border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 space-y-2.5">
                    <CalendarIcon className="w-8 h-8 mx-auto text-slate-400/70" />
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300">No entries scheduled for this day</p>
                    {canAssignTask && (
                      <button
                        type="button"
                        onClick={() => handleAssignTask(selectedDay)}
                        className="px-3.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-400 text-xs font-black cursor-pointer border border-amber-500/30"
                      >
                        {isSino ? 'Add Self Task' : 'Assign Task'}
                      </button>
                    )}
                  </div>
                ) : (
                  selectedDayItems.map((item) => (
                    <div
                      key={item.id}
                      draggable={true}
                      onDragStart={(e) => handleDragStart(e, item)}
                      onDragEnd={handleDragEnd}
                      onClick={() => setActiveDetailItem(item)}
                      className={`p-3 rounded-2xl border space-y-2 transition relative group cursor-grab active:cursor-grabbing hover:border-amber-400 hover:shadow-md select-none ${
                        draggedItem?.id === item.id ? 'opacity-35 scale-95 border-amber-400 border-dashed' : ''
                      } ${
                        item.status === 'completed'
                          ? isLight ? 'bg-emerald-50/70 border-emerald-300/80' : 'bg-emerald-950/20 border-emerald-800/40'
                          : item.priority === 'urgent'
                          ? isLight ? 'bg-rose-50/70 border-rose-300/80' : 'bg-rose-950/20 border-rose-800/40'
                          : isLight
                          ? 'bg-slate-50 border-slate-200'
                          : 'bg-[#0d1117] border-[#30363d]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex items-start space-x-1.5">
                          <GripVertical className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-500 shrink-0 mt-0.5 cursor-grab" />
                          <div className="min-w-0">
                            <div className="flex items-center space-x-1.5">
                              <span className={`w-2 h-2 rounded-full shrink-0 ${
                                item.status === 'completed' ? 'bg-emerald-500' : TYPE_CONFIG[item.schedule_type]?.dot || 'bg-amber-500'
                              }`} />
                              <h4 className="font-heading font-black text-xs text-slate-900 dark:text-white truncate">
                                {item.title}
                              </h4>
                            </div>
                            <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400 mt-0.5">
                              {item.user_name}
                              <span className="text-slate-500 dark:text-slate-400 font-normal"> • {item.user_specialization || item.user_role}</span>
                            </p>
                          </div>
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center space-x-1 shrink-0 opacity-0 group-hover:opacity-100 transition" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(item)}
                            className="p-1 rounded-lg hover:bg-amber-500/20 text-slate-500 hover:text-amber-500 cursor-pointer transition"
                            title="Edit Task / Schedule Entry"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSchedule(item.task_id || item.schedule_id || item.id, item.source)}
                            className="p-1 rounded-lg hover:bg-rose-500/20 text-slate-500 hover:text-rose-500 cursor-pointer transition"
                            title="Delete Entry"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {item.description && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 italic">
                          "{item.description}"
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between text-[10px] font-bold text-slate-500 dark:text-slate-400 pt-1.5 border-t border-slate-200/60 dark:border-slate-800/60">
                        <div className="flex items-center space-x-2">
                          <span className="flex items-center space-x-1">
                            <Clock className="w-3 h-3 text-amber-500" />
                            <span>{item.start_time ? `${item.start_time} - ${item.end_time || ''}` : 'Full Day'}</span>
                          </span>
                          {item.location && (
                            <span className="flex items-center space-x-1">
                              <MapPin className="w-3 h-3 text-purple-400" />
                              <span>{item.location}</span>
                            </span>
                          )}
                        </div>

                        <span className={`px-2 py-0.5 rounded-full uppercase font-black border ${
                          item.status === 'completed'
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                            : PRIORITY_BADGES[item.priority] || PRIORITY_BADGES.medium
                        }`}>
                          {item.status === 'completed' ? 'Completed' : item.priority}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Quick Summary Box */}
            <div className={`p-3.5 rounded-2xl border text-xs space-y-1.5 ${
              isLight ? 'bg-amber-50/70 border-amber-200 text-slate-800' : 'bg-amber-950/20 border-amber-800/40 text-slate-200'
            }`}>
              <div className="flex items-center justify-between font-bold">
                <span className="text-slate-500 dark:text-slate-400">
                  {isIndividualOnly ? 'Your Tasks / Entries:' : 'Total Entries for Day:'}
                </span>
                <span className="font-mono text-amber-600 dark:text-amber-400 font-black">{selectedDayItems.length}</span>
              </div>
              {!isIndividualOnly && (
                <div className="flex items-center justify-between font-bold">
                  <span className="text-slate-500 dark:text-slate-400">Scheduled Personnel:</span>
                  <span className="font-mono text-slate-900 dark:text-white font-black">
                    {new Set(selectedDayItems.map(i => i.user_id)).size} Staff
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* ======================== DAILY SCHEDULE COMPANY ROSTER VIEW ======================== */
        <div className="space-y-4">
          
          {/* Daily Date Selector & Stats */}
          <div className={`p-4 rounded-3xl border flex flex-col md:flex-row md:items-center justify-between gap-3 ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div className="flex items-center space-x-3">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Select Date:</span>
              <input
                type="date"
                value={selectedDay}
                onChange={(e) => setSelectedDay(e.target.value)}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border cursor-pointer ${
                  isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                }`}
              />
              <span className="text-xs font-black text-amber-600 dark:text-amber-400">
                {new Date(selectedDay).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
              </span>
            </div>

            {dailyRoster?.summary && (
              <div className="flex items-center space-x-3 text-xs font-mono font-bold">
                {isIndividualOnly ? (
                  <div className="px-2.5 py-1 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                    Your Scheduled Work: {filteredDailyStaff[0]?.total_items || 0} item{(filteredDailyStaff[0]?.total_items || 0) !== 1 ? 's' : ''}
                  </div>
                ) : isAjeesh ? (
                  <div className="px-2.5 py-1 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                    {filteredDailyStaff.filter(s => s.total_items > 0).length} / {filteredDailyStaff.length} Fleet Staff Scheduled
                  </div>
                ) : (
                  <div className="px-2.5 py-1 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                    {dailyRoster.summary.scheduled_staff} / {dailyRoster.summary.total_staff} Staff Scheduled
                  </div>
                )}
                <div className="px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                  {dailyRoster.summary.completed_items} Completed
                </div>
                {dailyRoster.summary.urgent_items > 0 && (
                  <div className="px-2.5 py-1 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30 animate-pulse">
                    {dailyRoster.summary.urgent_items} Urgent
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Company-Wide Personnel Schedule Grid (Clean, High Contrast, Zero washed-out opacity) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDailyStaff.map(({ user, schedules, tasks, total_items, has_urgent, is_active_working }) => (
              <div
                key={user.id}
                className={`p-4 rounded-3xl border flex flex-col justify-between space-y-3 transition-all ${
                  is_active_working
                    ? 'ring-2 ring-emerald-500/60 border-emerald-500/80 bg-emerald-500/5 shadow-md'
                    : has_urgent
                    ? 'ring-1 ring-rose-500/50 border-rose-500/60 bg-rose-500/5'
                    : total_items > 0
                    ? isLight ? 'bg-white border-slate-200/90 shadow-xs' : 'bg-[#161b22] border-[#30363d]'
                    : isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#161b22]/70 border-[#30363d]/70'
                }`}
              >
                {/* Person Header */}
                <div className="flex items-start justify-between gap-2 border-b pb-2.5 border-slate-200 dark:border-slate-800">
                  <div 
                    onClick={() => {
                      setSelectedPersonId(String(user.id));
                      setActiveView('monthly');
                    }}
                    className="flex items-center space-x-2.5 min-w-0 cursor-pointer group"
                    title={`Click to view ${user.name}'s dedicated monthly calendar`}
                  >
                    <div className="w-9 h-9 rounded-2xl bg-amber-500 text-slate-950 font-black text-xs flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition">
                      {user.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-heading font-black text-xs text-slate-900 dark:text-white truncate group-hover:text-amber-500 transition">
                        {user.name}
                      </h4>
                      <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 truncate">
                        {user.specialization || user.role} {user.department ? `• ${user.department}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-1 shrink-0">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-black ${
                      total_items > 0 ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300' : 'bg-slate-500/10 text-slate-500 dark:text-slate-400'
                    }`}>
                      {total_items} item{total_items !== 1 ? 's' : ''}
                    </span>
                    {canAssignTask && (!isSino || Number(user.id) === Number(currentUser?.id)) && (
                      <button
                        type="button"
                        onClick={() => handleAssignTask(selectedDay, user.id)}
                        className="p-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 cursor-pointer transition shadow-2xs"
                        title={isSino ? "Add self task" : `Assign task for ${user.name}`}
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Day's Agenda for this Person */}
                <div className="space-y-1.5 min-h-[80px]">
                  {total_items === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400 font-semibold py-4">
                      <span>No tasks or entries for this day</span>
                      {canAssignTask && (!isSino || Number(user.id) === Number(currentUser?.id)) && (
                        <button
                          type="button"
                          onClick={() => handleAssignTask(selectedDay, user.id)}
                          className="text-[11px] text-amber-600 dark:text-amber-400 hover:underline font-bold mt-1 cursor-pointer"
                        >
                          {isSino ? '+ Add self task' : '+ Assign task'}
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      {/* Custom Schedules */}
                      {schedules.map(s => (
                        <div
                          key={`s-${s.id}`}
                          onClick={() => setActiveDetailItem({ ...s, user_name: user.name, user_specialization: user.specialization, user_role: user.role })}
                          className={`px-2.5 py-1.5 rounded-xl border text-[11px] flex items-center justify-between cursor-pointer hover:border-amber-400 transition shadow-2xs ${
                            s.status === 'completed'
                              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-800 dark:text-emerald-300 font-bold'
                              : isLight
                              ? 'bg-slate-100/90 border-slate-200 text-slate-900 font-bold'
                              : 'bg-[#0d1117] border-slate-800 text-slate-200 font-bold'
                          }`}
                          title="Click to view details"
                        >
                          <span className="truncate pr-1">
                            {s.title}
                          </span>
                          <span className="text-[9px] font-mono font-extrabold text-amber-600 dark:text-amber-400 shrink-0">
                            {s.start_time || 'Full Day'}
                          </span>
                        </div>
                      ))}

                      {/* Allocated Tasks (Interactive clickable chips with vivid high-contrast badges) */}
                      {tasks.filter(t => !t.is_break && t.title !== 'Lunch Break' && t.title !== 'Workshop').map(t => (
                        <div
                          key={`t-${t.id}`}
                          onClick={() => setActiveDetailItem({ ...t, user_name: user.name, user_specialization: user.specialization, user_role: user.role })}
                          className={`px-2.5 py-1.5 rounded-xl border text-[11px] flex items-center justify-between cursor-pointer hover:border-amber-400 transition shadow-2xs ${
                            t.status === 'completed'
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300 font-black'
                              : t.priority === 'urgent'
                              ? 'bg-rose-500/15 border-rose-500/40 text-rose-800 dark:text-rose-300 font-black'
                              : t.priority === 'high'
                              ? 'bg-amber-500/15 border-amber-500/40 text-amber-900 dark:text-amber-300 font-black'
                              : isLight
                              ? 'bg-blue-50 border-blue-200/80 text-blue-900 font-bold'
                              : 'bg-blue-950/20 border-blue-800/40 text-blue-200 font-bold'
                          }`}
                          title="Click to view task details"
                        >
                          <span className="truncate pr-1">{t.title}</span>
                          <span className={`text-[9px] uppercase font-mono font-black shrink-0 px-1.5 py-0.2 rounded-md ${
                            t.status === 'completed'
                              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                              : t.priority === 'urgent'
                              ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                              : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                          }`}>
                            {t.status === 'completed' ? 'Done' : t.priority}
                          </span>
                        </div>
                      ))}
                    </>
                  )}
                </div>

                {/* Bottom Quick Switch to Person's Month Calendar */}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPersonId(String(user.id));
                    setActiveView('monthly');
                  }}
                  className={`w-full py-2 text-center text-xs font-black transition cursor-pointer pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-center space-x-1 ${
                    isLight ? 'text-amber-700 hover:text-amber-800' : 'text-amber-400 hover:text-amber-300'
                  }`}
                >
                  <span>View Full Monthly Calendar</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. MODAL: INTERACTIVE TASK & SCHEDULE DETAIL VIEWER                       */}
      {/* ========================================================================= */}
      {activeDetailItem && createPortal(
        <div 
          onClick={() => setActiveDetailItem(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in cursor-pointer"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-3xl border shadow-2xl overflow-hidden p-6 space-y-4 animate-scale-up cursor-default ${
            isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
          }`}>
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  {activeDetailItem.source === 'task' ? 'Live System Task' : 'Calendar Schedule Entry'}
                </span>
                <h3 className="font-heading font-black text-lg text-slate-900 dark:text-white mt-0.5 break-words">
                  {activeDetailItem.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveDetailItem(null)}
                className="p-1.5 rounded-xl border hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Staff Card */}
            <div className={`p-3.5 rounded-2xl border flex items-center space-x-3 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
            }`}>
              <div className="w-10 h-10 rounded-2xl bg-amber-500 text-slate-950 font-black text-sm flex items-center justify-center shrink-0">
                {activeDetailItem.user_name?.charAt(0) || 'U'}
              </div>
              <div className="min-w-0">
                <h4 className="font-heading font-black text-xs text-slate-900 dark:text-white truncate">
                  {activeDetailItem.user_name}
                </h4>
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">
                  {activeDetailItem.user_specialization || activeDetailItem.user_role}
                </p>
              </div>
            </div>

            {/* Date, Time & Priority Details */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className={`p-3 rounded-2xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'}`}>
                <span className="text-[10px] text-slate-400 font-bold block">Scheduled Date</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {activeDetailItem.schedule_date || activeDetailItem.task_date || selectedDay}
                </span>
              </div>
              <div className={`p-3 rounded-2xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'}`}>
                <span className="text-[10px] text-slate-400 font-bold block">Time Slot</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {activeDetailItem.start_time ? `${activeDetailItem.start_time} - ${activeDetailItem.end_time || ''}` : 'Full Day'}
                </span>
              </div>
            </div>

            {/* Description / Instructions */}
            {activeDetailItem.description && (
              <div className={`p-3.5 rounded-2xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'}`}>
                <span className="text-[10px] text-slate-400 font-bold block mb-1">Description / Notes</span>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {activeDetailItem.description}
                </p>
              </div>
            )}

            {/* Status Quick Changer */}
            <div className="space-y-2 pt-2">
              <span className="text-xs font-bold text-slate-400 block">Status:</span>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleUpdateStatus(activeDetailItem, 'scheduled')}
                  className={`py-2 px-2.5 rounded-xl text-xs font-black border transition cursor-pointer ${
                    activeDetailItem.status === 'scheduled' || activeDetailItem.status === 'pending'
                      ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm'
                      : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300'
                  }`}
                >
                  Scheduled
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateStatus(activeDetailItem, 'in_progress')}
                  className={`py-2 px-2.5 rounded-xl text-xs font-black border transition cursor-pointer ${
                    activeDetailItem.status === 'in_progress'
                      ? 'bg-blue-500 text-white border-blue-500 shadow-sm'
                      : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300'
                  }`}
                >
                  In Progress
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateStatus(activeDetailItem, 'completed')}
                  className={`py-2 px-2.5 rounded-xl text-xs font-black border transition cursor-pointer ${
                    activeDetailItem.status === 'completed'
                      ? 'bg-emerald-500 text-slate-950 border-emerald-500 shadow-sm'
                      : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300'
                  }`}
                >
                  Completed
                </button>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleDeleteSchedule(activeDetailItem.task_id || activeDetailItem.schedule_id || activeDetailItem.id, activeDetailItem.source)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-500 hover:bg-rose-500/10 cursor-pointer flex items-center space-x-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    const item = activeDetailItem;
                    setActiveDetailItem(null);
                    handleOpenEditModal(item);
                  }}
                  className="px-3.5 py-1.5 rounded-xl border text-xs font-bold hover:bg-amber-500/15 hover:border-amber-500/40 text-amber-700 dark:text-amber-400 cursor-pointer flex items-center space-x-1 transition"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Edit Task / Entry</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDetailItem(null)}
                  className="px-4 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs cursor-pointer hover:bg-amber-600"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Floating Toast Notification Bar with Undo Action */}
      {toastNotification && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-fade-slide">
          <div className="flex items-center space-x-3 px-4 py-2.5 rounded-2xl bg-slate-950/95 text-white border border-amber-500/50 shadow-2xl backdrop-blur-md text-xs font-bold ring-1 ring-black/10">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="max-w-[300px] sm:max-w-md truncate">{toastNotification.message}</span>
            {toastNotification.undoFn && (
              <button
                type="button"
                onClick={() => {
                  toastNotification.undoFn();
                  setToastNotification(null);
                }}
                className="ml-2 px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] flex items-center space-x-1 cursor-pointer transition shadow-xs"
              >
                <Undo2 className="w-3 h-3 stroke-[2.5]" />
                <span>Undo</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setToastNotification(null)}
              className="text-slate-400 hover:text-white p-0.5 rounded-lg cursor-pointer transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
