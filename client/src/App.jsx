import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { io } from 'socket.io-client';
import { RotateCcw, ShieldAlert, LogOut } from 'lucide-react';
import Navbar from './components/Navbar';
import LoginScreen from './components/LoginScreen';
import ManagerDashboard from './components/ManagerDashboard';
import DirectorDashboard from './components/DirectorDashboard';
import DesignerPopup, { isSeniorDesigner } from './components/DesignerPopup';
import DeveloperPortal from './components/DeveloperPortal';
import TaskModal from './components/TaskModal';
import AddDesignerModal from './components/AddDesignerModal';
import EditDesignerModal from './components/EditDesignerModal';
import EditManagerModal from './components/EditManagerModal';
import ChangePasswordModal from './components/ChangePasswordModal';
import ReportModal from './components/ReportModal';
import StartupGuideModal from './components/StartupGuideModal';
import FloatingDock from './components/FloatingDock';
import ConfirmModal from './components/ConfirmModal';
import ActionHistoryModal from './components/ActionHistoryModal';
import CommandPalette from './components/CommandPalette';
import KeyboardShortcutsModal from './components/KeyboardShortcutsModal';
import IpSecurityModal from './components/IpSecurityModal';
import AppReloadSplash from './components/AppReloadSplash';
import { exportTasksToCsv } from './utils/exportUtils';
import { getWorkstationIp } from './utils/networkUtils';

const SOCKET_URL = window.location.origin;

// Robust Dual-Storage Session Persistence (localStorage + sessionStorage redundancy)
const SESSION_STORAGE_KEY = 'designer_task_user';

export const getPersistedUserSession = () => {
  try {
    // 1. Try sessionStorage FIRST for strict tab isolation (prevents cross-tab session hijacking)
    const sessionSaved = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (sessionSaved && sessionSaved !== 'undefined' && sessionSaved !== 'null') {
      const parsed = JSON.parse(sessionSaved);
      if (parsed && typeof parsed === 'object' && parsed.id && parsed.role) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('sessionStorage read error, falling back to localStorage:', e);
  }

  try {
    // 2. Fallback to localStorage only if this is a fresh tab without existing session
    const localSaved = localStorage.getItem(SESSION_STORAGE_KEY);
    if (localSaved && localSaved !== 'undefined' && localSaved !== 'null') {
      const parsed = JSON.parse(localSaved);
      if (parsed && typeof parsed === 'object' && parsed.id && parsed.role) {
        // Seed this tab's sessionStorage from localStorage so it becomes isolated
        try { sessionStorage.setItem(SESSION_STORAGE_KEY, localSaved); } catch (e) {}
        return parsed;
      }
    }
  } catch (e) {
    console.warn('localStorage read error:', e);
  }

  return null;
};

export const persistUserSession = (user) => {
  if (!user || !user.id) return;
  const serialized = JSON.stringify(user);
  try { localStorage.setItem(SESSION_STORAGE_KEY, serialized); } catch (e) {}
  try { sessionStorage.setItem(SESSION_STORAGE_KEY, serialized); } catch (e) {}
};

export const clearUserSession = () => {
  try { localStorage.removeItem(SESSION_STORAGE_KEY); } catch (e) {}
  try { sessionStorage.removeItem(SESSION_STORAGE_KEY); } catch (e) {}
  try { localStorage.removeItem('currentUser'); } catch (e) {}
  try { sessionStorage.removeItem('currentUser'); } catch (e) {}
};
export const clearPersistedUserSession = clearUserSession;

export const getDashboardPathForUser = (user) => {
  if (!user) return '/login';
  const role = (user.role || '').toLowerCase();
  if (role === 'director') return '/director';
  if (role === 'manager' || role === 'management') return '/dashboard';
  if (role === 'developer') return '/developer';
  return '/designer';
};

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();

  // Persistent User Session with Dual-Storage and Tab-Isolation
  const [currentUser, setCurrentUser] = useState(() => {
    return getPersistedUserSession();
  });

  // Clean stale/legacy URL query parameters if present (e.g. from old startup shortcuts)
  useEffect(() => {
    if (window.location.search.includes('userId') || window.location.search.includes('role=')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('userId');
      url.searchParams.delete('role');
      window.history.replaceState({}, '', url.pathname + (url.search || ''));
    }
  }, []);

  // Light Mode is Default
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');
  const [isInitialBootReady, setIsInitialBootReady] = useState(false);

  const [designers, setDesigners] = useState([]);
  const [managers, setManagers] = useState([]);
  const [director, setDirector] = useState(null);
  const [developer, setDeveloper] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  // Modal States
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskModalDesignerId, setTaskModalDesignerId] = useState(null);
  const [editingTask, setEditingTask] = useState(null);
  const [isAddDesignerModalOpen, setIsAddDesignerModalOpen] = useState(false);
  const [editDesigner, setEditDesigner] = useState(null);
  const [editManager, setEditManager] = useState(null);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isStartupGuideOpen, setIsStartupGuideOpen] = useState(false);
  const [isIpSecurityModalOpen, setIsIpSecurityModalOpen] = useState(false);
  const [reportTask, setReportTask] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isLiveSyncConnected, setIsLiveSyncConnected] = useState(true);

  // Minimized Floating Items Array
  const [minimizedItems, setMinimizedItems] = useState([]);

  // Alert State for Mid-Day Task Push
  const [newMiddayTaskAlert, setNewMiddayTaskAlert] = useState(false);

  // Work Transfers State
  const [taskTransfers, setTaskTransfers] = useState([]);

  // Undo / Redo System State
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [toastNotice, setToastNotice] = useState(null);
  const [forceLogoutNotice, setForceLogoutNotice] = useState(() => {
    try {
      const saved = sessionStorage.getItem('force_logout_notice');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return null;
  });

  const showToast = (message) => {
    setToastNotice({ message });
    setTimeout(() => setToastNotice(null), 6000);
  };

  const pushUndoAction = (action) => {
    const enrichedAction = {
      ...action,
      id: action.id || `act-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      timestamp: action.timestamp || Date.now(),
      timeStr: action.timeStr || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setUndoStack((prev) => [...prev, enrichedAction]);
    setRedoStack([]);
    if (enrichedAction.label) showToast(enrichedAction.label);
  };

  const handleUndo = async () => {
    if (undoStack.length === 0) return;
    const lastAction = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));

    try {
      if (lastAction.type === 'DELETE_TASK') {
        const res = await fetch('/api/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(lastAction.task),
        });
        if (res.ok) {
          const restoredTask = await res.json();
          setRedoStack((prev) => [...prev, { ...lastAction, restoredTaskId: restoredTask.id }]);
          fetchTasks();
          showToast(`Restored task "${lastAction.task.title}"`);
        }
      } else if (lastAction.type === 'UPDATE_STATUS') {
        await fetch(`/api/tasks/${lastAction.taskId}/status`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: lastAction.prevStatus, reason: lastAction.prevReason }),
        });
        setRedoStack((prev) => [...prev, lastAction]);
        fetchTasks();
        showToast(`Reverted status for "${lastAction.taskTitle}"`);
      } else if (lastAction.type === 'CREATE_TASK') {
        await fetch(`/api/tasks/${lastAction.taskId}`, { method: 'DELETE' });
        setRedoStack((prev) => [...prev, lastAction]);
        fetchTasks();
        showToast(`Undone creation of "${lastAction.taskTitle}"`);
      } else if (lastAction.type === 'UPDATE_TASK') {
        await fetch(`/api/tasks/${lastAction.taskId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(lastAction.prevTask),
        });
        setRedoStack((prev) => [...prev, lastAction]);
        fetchTasks();
        showToast(`Reverted changes to task "${lastAction.taskTitle}"`);
      } else if (lastAction.type === 'DELETE_USER') {
        const res = await fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(lastAction.user),
        });
        if (res.ok) {
          const restoredUser = await res.json();
          if (lastAction.userTasks && lastAction.userTasks.length > 0) {
            for (const t of lastAction.userTasks) {
              await fetch('/api/tasks', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...t, user_id: restoredUser.id }),
              });
            }
          }
          setRedoStack((prev) => [...prev, { ...lastAction, restoredUserId: restoredUser.id }]);
          fetchUsers();
          fetchTasks();
          showToast(`Restored profile "${lastAction.user.name}"`);
        }
      } else if (lastAction.type === 'UPDATE_USER') {
        await fetch(`/api/users/${lastAction.userId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(lastAction.prevData),
        });
        setRedoStack((prev) => [...prev, lastAction]);
        fetchUsers();
        showToast(`Reverted profile changes for "${lastAction.userName}"`);
      } else if (lastAction.type === 'CREATE_USER') {
        await fetch(`/api/users/${lastAction.userId}`, { method: 'DELETE' });
        setRedoStack((prev) => [...prev, lastAction]);
        fetchUsers();
        showToast(`Undone addition of "${lastAction.user.name}"`);
      }
    } catch (err) {
      console.error('Failed to execute undo:', err);
    }
  };

  const handleRedo = async () => {
    if (redoStack.length === 0) return;
    const nextAction = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));

    try {
      if (nextAction.type === 'DELETE_TASK') {
        const idToDelete = nextAction.restoredTaskId || nextAction.task.id;
        await fetch(`/api/tasks/${idToDelete}`, { method: 'DELETE' });
        setUndoStack((prev) => [...prev, nextAction]);
        fetchTasks();
        showToast(`Redone deletion of "${nextAction.task.title}"`);
      } else if (nextAction.type === 'UPDATE_STATUS') {
        await fetch(`/api/tasks/${nextAction.taskId}/status`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: nextAction.newStatus, reason: nextAction.newReason }),
        });
        setUndoStack((prev) => [...prev, nextAction]);
        fetchTasks();
        showToast(`Redone status change for "${nextAction.taskTitle}"`);
      } else if (nextAction.type === 'CREATE_TASK') {
        const res = await fetch('/api/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextAction.taskData),
        });
        if (res.ok) {
          const newTask = await res.json();
          setUndoStack((prev) => [...prev, { ...nextAction, taskId: newTask.id }]);
          fetchTasks();
          showToast(`Redone task creation "${nextAction.taskTitle}"`);
        }
      } else if (nextAction.type === 'UPDATE_TASK') {
        await fetch(`/api/tasks/${nextAction.taskId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextAction.newTaskData),
        });
        setUndoStack((prev) => [...prev, nextAction]);
        fetchTasks();
        showToast(`Redone changes to task "${nextAction.taskTitle}"`);
      } else if (nextAction.type === 'DELETE_USER') {
        const idToDelete = nextAction.restoredUserId || nextAction.user.id;
        await fetch(`/api/users/${idToDelete}`, { method: 'DELETE' });
        setUndoStack((prev) => [...prev, nextAction]);
        fetchUsers();
        fetchTasks();
        showToast(`Redone deletion of profile "${nextAction.user.name}"`);
      } else if (nextAction.type === 'UPDATE_USER') {
        await fetch(`/api/users/${nextAction.userId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextAction.newData),
        });
        setUndoStack((prev) => [...prev, nextAction]);
        fetchUsers();
        showToast(`Redone profile changes for "${nextAction.userName}"`);
      } else if (nextAction.type === 'CREATE_USER') {
        const res = await fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextAction.user),
        });
        if (res.ok) {
          const readded = await res.json();
          setUndoStack((prev) => [...prev, { ...nextAction, userId: readded.id }]);
          fetchUsers();
          showToast(`Redone addition of "${nextAction.user.name}"`);
        }
      }
    } catch (err) {
      console.error('Failed to execute redo:', err);
    }
  };

  // Jump to specific point in Undo / Redo History (Multi-step time-travel)
  const handleJumpToHistory = async (targetIndex, isRedo) => {
    if (!isRedo) {
      const stepsToUndo = undoStack.length - targetIndex;
      if (stepsToUndo <= 0) return;
      for (let i = 0; i < stepsToUndo; i++) {
        await handleUndo();
      }
      showToast(`Reverted ${stepsToUndo} step${stepsToUndo > 1 ? 's' : ''} in history.`);
    } else {
      const stepsToRedo = redoStack.length - targetIndex;
      if (stepsToRedo <= 0) return;
      for (let i = 0; i < stepsToRedo; i++) {
        await handleRedo();
      }
      showToast(`Redone ${stepsToRedo} step${stepsToRedo > 1 ? 's' : ''} in history.`);
    }
  };

  const handleClearHistory = () => {
    setUndoStack([]);
    setRedoStack([]);
    showToast('Undo & redo history cleared.');
  };

  // Production Excel (.xlsx) Export Handler
  const handleExportCsv = () => {
    exportTasksToCsv(tasks, `Production_Schedule_${selectedDate}.xlsx`);
    showToast('Production schedule exported to Excel (.xlsx)!');
  };

  // Global Keyboard Listener for Power-User Shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
      const isInput = tag === 'input' || tag === 'textarea' || document.activeElement.isContentEditable;

      // Command Palette (Ctrl+K)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
        return;
      }

      if (isInput) return;

      // History Drawer (Ctrl+H)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setIsHistoryOpen((prev) => !prev);
        return;
      }

      // Keyboard Shortcuts Cheat Sheet (Ctrl+/ or ?)
      if (((e.ctrlKey || e.metaKey) && e.key === '/') || (e.key === '?' && !e.ctrlKey && !e.metaKey)) {
        e.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
        return;
      }

      // Theme Toggle (Ctrl+D)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        toggleTheme();
        return;
      }

      // Quick New Task (N)
      if (e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (currentUser && (currentUser.role !== 'designer' || isSeniorDesigner(currentUser))) {
          e.preventDefault();
          handleOpenTaskModal();
          return;
        }
      }

      // Undo (Ctrl+Z) & Redo (Ctrl+Y or Ctrl+Shift+Z)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (e.shiftKey) {
          e.preventDefault();
          handleRedo();
        } else {
          e.preventDefault();
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undoStack, redoStack, currentUser, theme]);

  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    localStorage.setItem('theme', nextTheme);
  };

  // Sync theme class to document body and root html
  useEffect(() => {
    document.body.classList.remove('theme-light', 'theme-dark');
    document.body.classList.add(`theme-${theme}`);
    if (theme === 'light') {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
      document.body.style.backgroundColor = '#f8fafc';
      document.body.style.color = '#0f172a';
    } else {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
      document.body.style.backgroundColor = '#0d1117';
      document.body.style.color = '#e6edf3';
    }
  }, [theme]);

  // Fetch Users (Designers, Managers, Director, Developer)
  const fetchUsers = async () => {
    try {
      const res = await fetch('/api/users');
      if (!res.ok) return;
      const data = await res.json();
      if (!Array.isArray(data)) return;
      const designerList = data.filter((u) => u.role === 'designer');
      const managerList = data.filter((u) => u.role === 'manager' || u.role === 'management');
      const dev = data.find((u) => u.role === 'developer');
      const dir = data.find((u) => u.role === 'director');
      
      setDesigners(designerList);
      setManagers(managerList);
      if (dev) setDeveloper(dev);
      if (dir) setDirector(dir);

      if (currentUser && currentUser.id) {
        // STRICT ID-MATCH ONLY: Never match by role, which could reassign identity to another user!
        const match = data.find(u => Number(u.id) === Number(currentUser.id));
        if (match) {
          const updated = { 
            ...currentUser, 
            id: match.id, 
            name: match.name, 
            role: match.role,
            specialization: match.specialization || currentUser.specialization,
            email: match.email || (match.role === 'director' ? 'md@company.com' : currentUser.email) 
          };
          if (updated.email !== currentUser.email || updated.name !== currentUser.name || Number(updated.id) !== Number(currentUser.id) || updated.role !== currentUser.role || updated.specialization !== currentUser.specialization) {
            setCurrentUser(updated);
            persistUserSession(updated);
          }
        } else {
          // If the logged-in user profile was deleted from database, cleanly terminate session
          console.warn('Authenticated user no longer found in system database. Ending session.');
          clearUserSession();
          setCurrentUser(null);
          navigate('/login', { replace: true });
        }
      }
    } catch (err) {
      console.error('Failed to fetch users:', err);
    }
  };

  // Fetch Tasks
  const fetchTasks = async () => {
    try {
      const res = await fetch('/api/tasks');
      const data = await res.json();
      setTasks(data);
    } catch (err) {
      console.error('Failed to fetch tasks:', err);
    }
  };

  // Fetch Task Transfers
  const fetchTransfers = async () => {
    try {
      const res = await fetch('/api/tasks/transfers/all');
      const data = await res.json();
      setTaskTransfers(data);
    } catch (err) {
      console.error('Failed to fetch transfers:', err);
    }
  };

  useEffect(() => {
    Promise.allSettled([
      fetchUsers(),
      fetchTasks(),
      fetchTransfers()
    ]).finally(() => {
      setIsInitialBootReady(true);
    });
  }, []);

  // Socket.io Real-Time Synchronization
  useEffect(() => {
    const socket = io(SOCKET_URL);

    socket.on('connect', () => setIsLiveSyncConnected(true));
    socket.on('disconnect', () => setIsLiveSyncConnected(false));

    socket.on('user_updated', () => fetchUsers());
    socket.on('user_deleted', () => fetchUsers());

    socket.on('task_created', (newTask) => {
      setTasks((prev) => [newTask, ...prev.filter((t) => t.id !== newTask.id)]);
      if (currentUser && currentUser.role === 'designer' && newTask.user_id === currentUser.id && newTask.is_midday === 1) {
        setNewMiddayTaskAlert(true);
        setTimeout(() => setNewMiddayTaskAlert(false), 8000);
      }
    });

    socket.on('task_updated', (updatedTask) => {
      setTasks((prev) => prev.map((t) => (t.id === updatedTask.id ? updatedTask : t)));
    });

    socket.on('task_deleted', ({ id }) => {
      setTasks((prev) => prev.filter((t) => t.id !== Number(id)));
    });

    socket.on('task_transfer_requested', (transferData) => {
      setTaskTransfers((prev) => [transferData, ...prev.filter(t => t.id !== transferData.id)]);
      if (currentUser && ['manager', 'management', 'director', 'developer'].includes(currentUser.role)) {
        showToast(`New Work Transfer Request: ${transferData.from_user_name} → ${transferData.to_user_name}`);
      } else if (currentUser && currentUser.role === 'designer' && transferData.to_user_id === currentUser.id) {
        showToast(`Work Transfer Requested: ${transferData.from_user_name} (Awaiting Management Approval)`);
      }
    });

    socket.on('task_transfer_accepted', (data) => {
      fetchTransfers();
      fetchTasks();
      showToast(`Work Transfer Permitted! Reassigned by ${data?.approver_name || 'Management'}.`);
    });

    socket.on('task_transfer_declined', (data) => {
      fetchTransfers();
      showToast(`Work Transfer Request was declined by ${data?.declined_by_name || 'Management'}.`);
    });

    socket.on('security_login_event', (logEntry) => {
      if (currentUser && (currentUser.name === 'M S Arjun' || currentUser.role === 'developer' || currentUser.role === 'director')) {
        if (logEntry.status === 'failed') {
          showToast(`🚨 Security Intruder Alert: Failed login on "${logEntry.user_name}" from IP ${logEntry.ip_address}`);
        }
      }
    });

    socket.on('force_logout', ({ targetUserId, targetUserName, reason }) => {
      const activeUser = getPersistedUserSession() || currentUser;
      if (activeUser && (Number(activeUser.id) === Number(targetUserId) || activeUser.name === targetUserName)) {
        const notice = {
          reason: reason || 'Your active workstation session was terminated by Developer M S Arjun.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        try { sessionStorage.setItem('force_logout_notice', JSON.stringify(notice)); } catch (e) {}
        setForceLogoutNotice(notice);
        clearUserSession();
        setCurrentUser(null);
        navigate('/login', { replace: true });
      }
    });

    socket.on('force_logout_all', ({ exceptUserId, exceptUserName, reason }) => {
      const activeUser = getPersistedUserSession() || currentUser;
      if (activeUser && Number(activeUser.id) !== Number(exceptUserId) && activeUser.name !== (exceptUserName || 'M S Arjun')) {
        const notice = {
          reason: reason || 'All active workstation sessions were remotely terminated by Developer M S Arjun.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        try { sessionStorage.setItem('force_logout_notice', JSON.stringify(notice)); } catch (e) {}
        setForceLogoutNotice(notice);
        clearUserSession();
        setCurrentUser(null);
        navigate('/login', { replace: true });
      }
    });

    socket.on('active_users_updated', () => {
      fetchUsers();
    });

    return () => {
      socket.disconnect();
    };
  }, [currentUser]);

  // Session Heartbeat Ping - Periodically registers active workstation status & IP
  useEffect(() => {
    const pingSession = async () => {
      const activeUser = getPersistedUserSession() || currentUser;
      if (!activeUser?.id) return;
      const lanIp = await getWorkstationIp();
      try {
        const res = await fetch('/api/auth/session-ping', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: activeUser.id, name: activeUser.name, clientIp: lanIp })
        });
        if (res.status === 401) {
          const data = await res.json();
          if (data.forceLogout) {
            const notice = {
              reason: data.error || 'Your active workstation session was terminated by Developer M S Arjun.',
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            };
            try { sessionStorage.setItem('force_logout_notice', JSON.stringify(notice)); } catch (e) {}
            setForceLogoutNotice(notice);
            clearUserSession();
            setCurrentUser(null);
            navigate('/login', { replace: true });
          }
        }
      } catch (e) {}
    };

    pingSession();
    const interval = setInterval(pingSession, 15000); // Heartbeat every 15s
    return () => clearInterval(interval);
  }, [currentUser?.id]);

  // Request Task Transfer Handler
  const handleRequestTransfer = async (taskId, toUserId, reason) => {
    try {
      const res = await fetch(`/api/tasks/${taskId}/transfer-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to_user_id: toUserId, reason }),
      });
      if (res.ok) {
        const transfer = await res.json();
        setTaskTransfers((prev) => [transfer, ...prev.filter(t => t.id !== transfer.id)]);
        showToast(`Transfer request submitted for Front Office / Management approval!`);
        return { success: true };
      } else {
        const errData = await res.json();
        showToast(errData.error || 'Failed to request task transfer.');
        return { success: false, error: errData.error };
      }
    } catch (err) {
      console.error('Failed to request transfer:', err);
      return { success: false, error: err.message };
    }
  };

  // Respond to Task Transfer Request Handler (Accept / Decline)
  const handleRespondTransfer = async (transferId, action, responseNote = null) => {
    try {
      const res = await fetch(`/api/tasks/transfers/${transferId}/respond`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          action, 
          response_note: responseNote,
          user_id: currentUser?.id,
          user_role: currentUser?.role 
        }),
      });
      if (res.ok) {
        const updated = await res.json();
        setTaskTransfers((prev) => prev.map(t => t.id === updated.id ? updated : t));
        fetchTasks();
        showToast(action === 'accept' ? 'Work transfer permitted & approved! Task reassigned.' : 'Work transfer request declined.');
        return { success: true };
      } else {
        const errData = await res.json();
        showToast(errData.error || 'Failed to respond to transfer request.');
        return { success: false, error: errData.error };
      }
    } catch (err) {
      console.error('Failed to respond to transfer:', err);
      return { success: false, error: 'Network error responding to transfer' };
    }
  };

  // Minimize Modal Handler
  const handleMinimizeModal = (type, title, payload = null) => {
    const id = `${type}-${Date.now()}`;
    setMinimizedItems((prev) => [...prev.filter((item) => item.type !== type), { id, type, title, payload }]);
    if (type === 'task') setIsTaskModalOpen(false);
    if (type === 'addDesigner') setIsAddDesignerModalOpen(false);
    if (type === 'editDesigner') setEditDesigner(null);
    if (type === 'editManager') setEditManager(null);
    if (type === 'changePassword') setIsChangePasswordOpen(false);
    if (type === 'ipSecurity') setIsIpSecurityModalOpen(false);
    if (type === 'startup') setIsStartupGuideOpen(false);
    if (type === 'report') setReportTask(null);
  };

  // Restore Minimized Item Handler
  const handleRestoreItem = (item) => {
    setMinimizedItems((prev) => prev.filter((i) => i.id !== item.id));
    if (item.type === 'task') {
      setTaskModalDesignerId(item.payload?.designerId || null);
      setIsTaskModalOpen(true);
    }
    if (item.type === 'addDesigner') setIsAddDesignerModalOpen(true);
    if (item.type === 'editDesigner') setEditDesigner(item.payload?.designer || null);
    if (item.type === 'editManager') setEditManager(item.payload?.manager || null);
    if (item.type === 'changePassword') setIsChangePasswordOpen(true);
    if (item.type === 'ipSecurity') setIsIpSecurityModalOpen(true);
    if (item.type === 'startup') setIsStartupGuideOpen(true);
    if (item.type === 'report') setReportTask(item.payload?.task || null);
  };

  const handleCloseMinimizedItem = (id) => {
    setMinimizedItems((prev) => prev.filter((item) => item.id !== id));
  };

  // Handlers
  const handleLogin = (user) => {
    setCurrentUser(user);
    persistUserSession(user);
    navigate(getDashboardPathForUser(user), { replace: true });
  };

  const handleLogout = () => {
    clearUserSession();
    setCurrentUser(null);
    navigate('/login', { replace: true });
  };

  const handleOpenTaskModal = (designerId = null, taskToEdit = null) => {
    // If editing a task, verify permissions: managers, directors, developers, senior designers, or the person who assigned the task can edit
    if (taskToEdit && currentUser?.role === 'designer') {
      const isSenior = isSeniorDesigner(currentUser);
      const isAssigner = Number(taskToEdit.assigned_by_id) === Number(currentUser.id);
      if (!isSenior && !isAssigner) {
        showToast('Only Senior Designers or task assigners have permission to edit task specifications.');
        return;
      }
    }
    setTaskModalDesignerId(designerId || null);
    setEditingTask(taskToEdit || null);
    setIsTaskModalOpen(true);
  };

  const handleCreateTask = async (taskData) => {
    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(taskData),
      });
      if (res.ok) {
        const newTask = await res.json();
        setIsTaskModalOpen(false);
        setTaskModalDesignerId(null);
        setEditingTask(null);
        pushUndoAction({
          type: 'CREATE_TASK',
          taskId: newTask.id,
          taskData,
          taskTitle: newTask.title || 'Task',
          label: `Created task "${newTask.title || 'Task'}"`,
        });
        fetchTasks();
      }
    } catch (err) {
      console.error('Failed to create task:', err);
    }
  };

  const handleSaveTask = async (taskData) => {
    if (taskData.id) {
      const prevTask = tasks.find((t) => t.id === taskData.id);
      try {
        const res = await fetch(`/api/tasks/${taskData.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(taskData),
        });
        if (res.ok) {
          setIsTaskModalOpen(false);
          setTaskModalDesignerId(null);
          setEditingTask(null);
          if (prevTask) {
            pushUndoAction({
              type: 'UPDATE_TASK',
              taskId: taskData.id,
              prevTask,
              newTaskData: taskData,
              taskTitle: taskData.title || prevTask.title,
              label: `Updated task "${taskData.title || prevTask.title}"`,
            });
          }
          fetchTasks();
        } else {
          const errData = await res.json();
          showToast(errData.error || 'Failed to update task.');
        }
      } catch (err) {
        console.error('Failed to update task:', err);
      }
    } else {
      await handleCreateTask(taskData);
    }
  };

  const handleUpdateTaskStatus = async (taskId, status, reason = null) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    try {
      const res = await fetch(`/api/tasks/${taskId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reason }),
      });
      if (res.ok) {
        setReportTask(null);
        if (targetTask) {
          pushUndoAction({
            type: 'UPDATE_STATUS',
            taskId,
            prevStatus: targetTask.status,
            prevReason: targetTask.reason,
            newStatus: status,
            newReason: reason,
            taskTitle: targetTask.title,
            label: `Updated "${targetTask.title}" status to ${status}`,
          });
        }
        fetchTasks();
      }
    } catch (err) {
      console.error('Failed to update task status:', err);
    }
  };

  const handleDeleteTask = (taskId) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    if (!targetTask) return;

    setConfirmDialog({
      title: 'Delete Task Confirmation',
      message: `Are you sure you want to delete task "${targetTask.title}"?`,
      subMessage: 'This task will be removed from the schedule. You can restore it anytime with Undo (Ctrl+Z).',
      confirmText: 'Delete Task',
      danger: true,
      onConfirm: async () => {
        setConfirmDialog(null);
        try {
          await fetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
          pushUndoAction({
            type: 'DELETE_TASK',
            task: targetTask,
            label: `Deleted task "${targetTask.title}"`,
          });
          fetchTasks();
        } catch (err) {
          console.error('Failed to delete task:', err);
        }
      },
    });
  };

  const handleAddDesigner = async (employeeData) => {
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(employeeData),
      });
      if (res.ok) {
        const newUser = await res.json();
        setIsAddDesignerModalOpen(false);
        pushUndoAction({
          type: 'CREATE_USER',
          userId: newUser.id,
          user: newUser,
          label: `Added designer "${newUser.name}"`,
        });
        fetchUsers();
      }
    } catch (err) {
      console.error('Failed to add employee profile:', err);
    }
  };

  const handleEditUser = async (id, userData) => {
    const allUsers = [...designers, ...managers];
    if (director) allUsers.push(director);
    if (developer) allUsers.push(developer);
    const prevUser = allUsers.find((u) => u?.id === id);

    try {
      const res = await fetch(`/api/users/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData),
      });
      if (res.ok) {
        const updatedUser = await res.json();
        setEditDesigner(null);
        setEditManager(null);
        if (prevUser) {
          pushUndoAction({
            type: 'UPDATE_USER',
            userId: id,
            prevData: {
              name: prevUser.name,
              specialization: prevUser.specialization,
              email: prevUser.email || '',
              status: prevUser.status || 'active',
              role: prevUser.role,
              ...(prevUser.password ? { password: prevUser.password } : {}),
            },
            newData: userData,
            userName: userData.name || prevUser.name,
            label: `Updated profile for "${userData.name || prevUser.name}"`,
          });
        }
        fetchUsers();
        if (currentUser && Number(currentUser.id) === Number(id)) {
          const syncedUser = { ...currentUser, ...updatedUser };
          setCurrentUser(syncedUser);
          persistUserSession(syncedUser);
        }
      }
    } catch (err) {
      console.error('Failed to update user profile:', err);
    }
  };

  const handleOpenMyProfile = () => {
    if (!currentUser) return;
    if (currentUser.role === 'designer') {
      setEditDesigner(currentUser);
    } else {
      setEditManager(currentUser);
    }
  };

  const handleDeleteUser = (userOrId) => {
    const allUsers = [...designers, ...managers];
    if (director) allUsers.push(director);
    if (developer) allUsers.push(developer);
    const targetUser = typeof userOrId === 'object' && userOrId !== null
      ? userOrId
      : allUsers.find((u) => u?.id === userOrId);
    if (!targetUser) return;

    const userTasks = tasks.filter((t) => t.user_id === targetUser.id);

    setConfirmDialog({
      title: `Delete ${targetUser.role === 'designer' ? 'Designer' : 'Manager'} Profile`,
      message: `Are you sure you want to delete profile for "${targetUser.name}"?`,
      subMessage: userTasks.length > 0
        ? `This will also remove ${userTasks.length} assigned task(s). You can restore this profile and all tasks anytime using Undo (Ctrl+Z).`
        : 'You can restore this profile anytime using Undo (Ctrl+Z).',
      confirmText: 'Delete Profile',
      danger: true,
      onConfirm: async () => {
        setConfirmDialog(null);
        setEditDesigner(null);
        setEditManager(null);
        try {
          const res = await fetch(`/api/users/${targetUser.id}`, { method: 'DELETE' });
          if (res.ok) {
            pushUndoAction({
              type: 'DELETE_USER',
              user: targetUser,
              userTasks,
              label: `Deleted profile "${targetUser.name}"`,
            });
            fetchUsers();
            fetchTasks();
          }
        } catch (err) {
          console.error('Failed to delete user profile:', err);
        }
      },
    });
  };

  return (
    <div class={`min-h-screen flex flex-col transition-colors duration-200 ${
      theme === 'light' ? 'bg-transparent text-slate-900' : 'bg-transparent text-[#e6edf3]'
    }`}>
      {/* High-End Reload & Startup Splash Animation */}
      <AppReloadSplash isReady={isInitialBootReady} theme={theme} />
      
      {/* Top Navbar */}
      {/* Top Navbar */}
      {location.pathname !== '/login' && currentUser && (
        <Navbar
          currentUser={currentUser}
          onLogout={handleLogout}
          onOpenStartupGuide={() => setIsStartupGuideOpen(true)}
          onOpenEditManagerModal={(manager) => setEditManager(manager)}
          onOpenEditProfile={handleOpenMyProfile}
          onOpenChangePasswordModal={() => setIsChangePasswordOpen(true)}
          onOpenIpSecurityModal={() => setIsIpSecurityModalOpen(true)}
          theme={theme}
          toggleTheme={toggleTheme}
          onUndo={handleUndo}
          onRedo={handleRedo}
          canUndo={undoStack.length > 0}
          canRedo={redoStack.length > 0}
          onOpenHistory={() => setIsHistoryOpen(true)}
          historyCount={undoStack.length + redoStack.length}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          onOpenKeyboardShortcuts={() => setIsShortcutsOpen(true)}
          isLiveSyncConnected={isLiveSyncConnected}
        />
      )}

      {/* Main Multi-Page View Routing */}
      <main class="flex-1">
        <Routes>
          {/* Login Route - If already authenticated, redirect immediately to their dashboard */}
          <Route
            path="/login"
            element={
              currentUser ? (
                <Navigate to={getDashboardPathForUser(currentUser)} replace />
              ) : (
                <LoginScreen
                  designers={designers}
                  managers={managers}
                  director={director}
                  developer={developer}
                  onLogin={handleLogin}
                  theme={theme}
                  toggleTheme={toggleTheme}
                  onOpenStartupGuide={() => setIsStartupGuideOpen(true)}
                />
              )
            }
          />

          {/* Director Executive Route */}
          <Route
            path="/director"
            element={
              !currentUser ? (
                <Navigate to="/login" replace />
              ) : (currentUser.role === 'director' || currentUser.role === 'manager' || currentUser.role === 'management' || currentUser.role === 'developer') ? (
                <DirectorDashboard
                  currentUser={currentUser}
                  designers={designers}
                  managers={managers}
                  tasks={tasks}
                  taskTransfers={taskTransfers}
                  onOpenTaskModal={handleOpenTaskModal}
                  onOpenAddDesignerModal={() => setIsAddDesignerModalOpen(true)}
                  onOpenEditDesignerModal={(designer) => setEditDesigner(designer)}
                  onOpenEditManagerModal={(manager) => setEditManager(manager)}
                  selectedDate={selectedDate}
                  setSelectedDate={setSelectedDate}
                  theme={theme}
                  onUpdateTaskStatus={handleUpdateTaskStatus}
                  onRespondTransfer={handleRespondTransfer}
                  onExportCsv={handleExportCsv}
                />
              ) : (
                <Navigate to={getDashboardPathForUser(currentUser)} replace />
              )
            }
          />

          {/* Manager Operations Dashboard Route */}
          <Route
            path="/dashboard"
            element={
              !currentUser ? (
                <Navigate to="/login" replace />
              ) : (currentUser.role === 'manager' || currentUser.role === 'management' || currentUser.role === 'developer' || currentUser.role === 'director') ? (
                <ManagerDashboard
                  currentUser={currentUser}
                  designers={designers}
                  managers={managers}
                  tasks={tasks}
                  taskTransfers={taskTransfers}
                  onOpenTaskModal={handleOpenTaskModal}
                  onOpenAddDesignerModal={() => setIsAddDesignerModalOpen(true)}
                  onOpenEditDesignerModal={(designer) => setEditDesigner(designer)}
                  onOpenEditManagerModal={(manager) => setEditManager(manager)}
                  onDeleteTask={handleDeleteTask}
                  selectedDate={selectedDate}
                  setSelectedDate={setSelectedDate}
                  theme={theme}
                  onUpdateTaskStatus={handleUpdateTaskStatus}
                  onRespondTransfer={handleRespondTransfer}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  canUndo={undoStack.length > 0}
                  canRedo={redoStack.length > 0}
                  onOpenHistory={() => setIsHistoryOpen(true)}
                  historyCount={undoStack.length + redoStack.length}
                  onExportCsv={handleExportCsv}
                />
              ) : (
                <Navigate to={getDashboardPathForUser(currentUser)} replace />
              )
            }
          />

          {/* Designer Workstation Route */}
          <Route
            path="/designer"
            element={
              !currentUser ? (
                <Navigate to="/login" replace />
              ) : (
                <DesignerPopup
                  designer={currentUser}
                  designers={designers}
                  tasks={tasks}
                  taskTransfers={taskTransfers}
                  onUpdateTaskStatus={handleUpdateTaskStatus}
                  onRequestTransfer={handleRequestTransfer}
                  onRespondTransfer={handleRespondTransfer}
                  onOpenReportModal={(task) => setReportTask(task)}
                  onOpenTaskModal={handleOpenTaskModal}
                  newMiddayTaskAlert={newMiddayTaskAlert}
                  theme={theme}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  canUndo={undoStack.length > 0}
                  canRedo={redoStack.length > 0}
                  onOpenHistory={() => setIsHistoryOpen(true)}
                  historyCount={undoStack.length + redoStack.length}
                />
              )
            }
          />

          {/* Developer Portal Route (Restricted strictly to Developer role only) */}
          <Route
            path="/developer"
            element={
              !currentUser ? (
                <Navigate to="/login" replace />
              ) : currentUser.role === 'developer' ? (
                <DeveloperPortal
                  currentUser={currentUser}
                  designers={designers}
                  managers={managers}
                  director={director}
                  developer={developer}
                  tasks={tasks}
                  onOpenEditDesignerModal={(designer) => setEditDesigner(designer)}
                  onOpenEditManagerModal={(manager) => setEditManager(manager)}
                  onOpenAddDesignerModal={() => setIsAddDesignerModalOpen(true)}
                  theme={theme}
                />
              ) : (
                <Navigate to={getDashboardPathForUser(currentUser)} replace />
              )
            }
          />

          {/* Fallback Catch-All Route */}
          <Route
            path="*"
            element={
              !currentUser ? (
                <Navigate to="/login" replace />
              ) : (
                <Navigate to={getDashboardPathForUser(currentUser)} replace />
              )
            }
          />
        </Routes>
      </main>

      {/* Floating Dock for Minimized Popups */}
      <FloatingDock
        minimizedItems={minimizedItems}
        onRestoreItem={handleRestoreItem}
        onCloseItem={handleCloseMinimizedItem}
        theme={theme}
      />

      {/* Modals */}
      {isTaskModalOpen && (
        <TaskModal
          designers={designers}
          initialDesignerId={taskModalDesignerId}
          editingTask={editingTask}
          currentUser={currentUser}
          onClose={() => {
            setIsTaskModalOpen(false);
            setTaskModalDesignerId(null);
            setEditingTask(null);
          }}
          onMinimize={() => handleMinimizeModal('task', editingTask ? `Edit: ${editingTask.title}` : 'Assign Task Draft', { designerId: taskModalDesignerId, editingTask })}
          onSubmit={handleSaveTask}
          theme={theme}
        />
      )}

      {isAddDesignerModalOpen && (
        <AddDesignerModal
          onClose={() => setIsAddDesignerModalOpen(false)}
          onMinimize={() => handleMinimizeModal('addDesigner', 'Add Designer Form')}
          onSubmit={handleAddDesigner}
          theme={theme}
        />
      )}

      {editDesigner && (
        <EditDesignerModal
          designer={editDesigner}
          currentUser={currentUser}
          onClose={() => setEditDesigner(null)}
          onMinimize={() => handleMinimizeModal('editDesigner', `Edit Profile: ${editDesigner.name}`, { designer: editDesigner })}
          onSubmit={handleEditUser}
          onDelete={handleDeleteUser}
          theme={theme}
        />
      )}

      {editManager && (
        <EditManagerModal
          manager={editManager}
          currentUser={currentUser}
          onClose={() => setEditManager(null)}
          onMinimize={() => handleMinimizeModal('editManager', `Edit Profile: ${editManager.name}`, { manager: editManager })}
          onSubmit={handleEditUser}
          onDelete={handleDeleteUser}
          theme={theme}
        />
      )}

      {isChangePasswordOpen && currentUser && (
        <ChangePasswordModal
          currentUser={currentUser}
          onClose={() => setIsChangePasswordOpen(false)}
          onMinimize={() => handleMinimizeModal('changePassword', `Change Password: ${currentUser.name}`)}
          theme={theme}
        />
      )}

      {reportTask && (
        <ReportModal
          task={reportTask}
          onClose={() => setReportTask(null)}
          onMinimize={() => handleMinimizeModal('report', `Report: ${reportTask.title}`, { task: reportTask })}
          onSubmit={(taskId, reason) => handleUpdateTaskStatus(taskId, 'incomplete', reason)}
          theme={theme}
        />
      )}

      {isStartupGuideOpen && (
        <StartupGuideModal
          designers={designers}
          onClose={() => setIsStartupGuideOpen(false)}
          onMinimize={() => handleMinimizeModal('startup', 'Auto-Start Guide')}
          theme={theme}
        />
      )}

      {/* System IP & Login Security Audit Modal */}
      {isIpSecurityModalOpen && (
        <IpSecurityModal
          onClose={() => setIsIpSecurityModalOpen(false)}
          currentUser={currentUser}
          theme={theme}
          onMinimize={() => handleMinimizeModal('ipSecurity', 'IP Security Audit')}
        />
      )}

      {/* Universal In-System Confirmation Modal */}
      {confirmDialog && (
        <ConfirmModal
          isOpen={Boolean(confirmDialog)}
          title={confirmDialog.title}
          message={confirmDialog.message}
          subMessage={confirmDialog.subMessage}
          confirmText={confirmDialog.confirmText}
          cancelText={confirmDialog.cancelText || 'Cancel'}
          isDanger={confirmDialog.danger !== false}
          icon={confirmDialog.icon}
          onConfirm={confirmDialog.onConfirm}
          onClose={() => setConfirmDialog(null)}
          theme={theme}
        />
      )}

      {/* Universal Action & Change History Modal */}
      {isHistoryOpen && (
        <ActionHistoryModal
          isOpen={isHistoryOpen}
          onClose={() => setIsHistoryOpen(false)}
          undoStack={undoStack}
          redoStack={redoStack}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onJumpToHistory={handleJumpToHistory}
          onClearHistory={handleClearHistory}
          theme={theme}
        />
      )}

      {/* Global Command Palette / Quick Search (Ctrl+K) */}
      {isCommandPaletteOpen && (
        <CommandPalette
          isOpen={isCommandPaletteOpen}
          onClose={() => setIsCommandPaletteOpen(false)}
          tasks={tasks}
          designers={designers}
          managers={managers}
          director={director}
          developer={developer}
          currentUser={currentUser}
          onOpenTaskModal={() => handleOpenTaskModal()}
          onOpenActionHistory={() => setIsHistoryOpen(true)}
          onOpenKeyboardShortcuts={() => setIsShortcutsOpen(true)}
          onOpenStartupGuide={() => setIsStartupGuideOpen(true)}
          onExportCsv={handleExportCsv}
          onSelectTask={(task) => {
            if (currentUser?.role === 'designer') {
              navigate('/designer');
            } else {
              handleOpenTaskModal(null, task);
            }
          }}
          onSelectUser={(user) => {
            if (user.role === 'designer') {
              setEditDesigner(user);
            } else if (user.role === 'director') {
              if (currentUser?.role === 'director') {
                navigate('/director');
              } else {
                setEditManager(user);
              }
            } else if (user.role === 'developer') {
              if (currentUser?.role === 'developer') {
                navigate('/developer');
              } else {
                setEditManager(user);
              }
            } else {
              setEditManager(user);
            }
          }}
          onNavigate={(path) => navigate(path)}
          toggleTheme={toggleTheme}
          theme={theme}
        />
      )}

      {/* Keyboard Shortcuts Cheat Sheet Modal */}
      {isShortcutsOpen && (
        <KeyboardShortcutsModal
          isOpen={isShortcutsOpen}
          onClose={() => setIsShortcutsOpen(false)}
          theme={theme}
        />
      )}

      {/* Universal Floating Toast Notification with 1-Click Undo */}
      {toastNotice && (
        <div class={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl border shadow-2xl flex items-center space-x-3 transition-all ${
          theme === 'light' 
            ? 'bg-slate-900 text-white border-slate-800' 
            : 'bg-[#161b22] text-[#e6edf3] border-[#30363d]'
        }`}>
          <span class="text-xs font-bold">{toastNotice.message}</span>
          {undoStack.length > 0 && (
            <button
              onClick={handleUndo}
              class="px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold rounded-xl shadow transition active:scale-95 flex items-center space-x-1"
            >
              <RotateCcw class="w-3.5 h-3.5 shrink-0" />
              <span>Undo</span>
              <span class="text-[10px] opacity-75 font-mono">(Ctrl+Z)</span>
            </button>
          )}
        </div>
      )}

      {/* Professional In-App Workstation Session Terminated Security Modal */}
      {forceLogoutNotice && (
        <div class="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md animate-backdrop-fade">
          <div class={`border rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl relative animate-modal-enter ${
            theme === 'light' 
              ? 'bg-white border-slate-200 text-slate-900 shadow-slate-900/10' 
              : 'bg-[#161b22] border-[#30363d] text-[#e6edf3] shadow-black/40'
          }`}>
            <div class="text-center">
              <div class="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-500 flex items-center justify-center mx-auto mb-3.5 shadow-lg shadow-rose-500/10">
                <ShieldAlert class="w-7 h-7 animate-pulse" />
              </div>

              <div class="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 mb-2">
                <span>Security Notice</span>
              </div>

              <h3 class={`text-lg font-heading font-extrabold tracking-tight ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>
                Workstation Session Terminated
              </h3>

              <p class={`text-xs font-semibold mt-2 leading-relaxed px-2 ${theme === 'light' ? 'text-slate-600' : 'text-[#8b949e]'}`}>
                {forceLogoutNotice.reason || 'Your active workstation session was terminated by Developer M S Arjun.'}
              </p>

              <div class={`mt-4 p-3.5 rounded-2xl border text-[11px] text-left space-y-1.5 ${
                theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-[#0d1117] border-[#30363d] text-slate-400'
              }`}>
                <div class="font-bold flex items-center justify-between text-slate-700 dark:text-slate-300">
                  <span>Workstation Status:</span>
                  <span class="text-rose-500 font-bold">Session Revoked</span>
                </div>
                <div class="text-[10px] leading-relaxed">
                  All active workstation credentials and session storage have been safely purged. If you require access, please log in again with your credentials.
                </div>
              </div>

              <button
                onClick={() => {
                  setForceLogoutNotice(null);
                  try { sessionStorage.removeItem('force_logout_notice'); } catch (e) {}
                  navigate('/login', { replace: true });
                }}
                class="w-full mt-5 py-2.5 px-4 rounded-xl text-xs font-extrabold text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 shadow-md shadow-purple-600/20 active:scale-95 transition"
                autoFocus
              >
                Acknowledge & Sign In
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
