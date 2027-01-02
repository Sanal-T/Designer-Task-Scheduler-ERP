import { projectRequest } from './utils/projectWork';
import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { io } from 'socket.io-client';
import { RotateCcw, ShieldAlert, LogOut } from 'lucide-react';
import Navbar from './components/Navbar';
import LoginScreen from './components/LoginScreen';
import ManagerDashboard from './components/ManagerDashboard';
import DirectorDashboard from './components/DirectorDashboard';
import DesignerPopup, { isSeniorDesigner, canReopenCompletedTask, canDeleteTask } from './components/DesignerPopup';
import ShahanaSignageHub from './components/ShahanaSignageHub';
import DeveloperPortal from './components/DeveloperPortal';
import AccountsDashboard from './components/AccountsDashboard';
import ManagementDashboard from './components/ManagementDashboard';
import MaterialSourcingDashboard from './components/MaterialSourcingDashboard';
import EmployeeWorkstation from './components/EmployeeWorkstation';
import SchedulePage from './components/SchedulePage';
import ComplaintsRegister from './components/ComplaintsRegister';
import EnquiryRegister from './components/EnquiryRegister';
import EmployeeProfileModal from './components/EmployeeProfileModal';
import UsersPage from './components/UsersPage';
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
import TaskDetailsModal from './components/TaskDetailsModal';
import KeyboardShortcutsModal from './components/KeyboardShortcutsModal';
import IpSecurityModal from './components/IpSecurityModal';
import DesignTimeTrackerDailyReportModal from './components/DesignTimeTrackerDailyReportModal';
import AppReloadSplash from './components/AppReloadSplash';
import NotificationBannerPopup from './components/NotificationBannerPopup';
import { exportTasksToCsv } from './utils/exportUtils';
import { getWorkstationIp } from './utils/networkUtils';
import {
  isNotificationSupported,
  getNotificationPermission,
  requestNotificationPermission,
  registerServiceWorker,
  sendSystemNotification,
  playNotificationChime
} from './utils/notificationUtils';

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
  fetch('/api/auth/dispatch-logout', { method: 'POST', keepalive: true }).catch(() => {});
  try { localStorage.removeItem(SESSION_STORAGE_KEY); } catch (e) {}
  try { sessionStorage.removeItem(SESSION_STORAGE_KEY); } catch (e) {}
  try { localStorage.removeItem('currentUser'); } catch (e) {}
  try { sessionStorage.removeItem('currentUser'); } catch (e) {}
};
export const clearPersistedUserSession = clearUserSession;

export const isAccountsUser = (user) => {
  if (!user) return false;
  const role = (user.role || '').toLowerCase();
  const spec = (user.specialization || '').toLowerCase();
  const dept = (user.department || '').toLowerCase();
  if (role === 'accounts' || role === 'accountant' || role === 'finance') return true;
  if (spec.includes('account') || spec.includes('finance')) return true;
  if (dept.includes('account') || dept.includes('finance')) return true;
  return false;
};

export const isSreejaUser = (user) => {
  if (!user) return false;
  const id = Number(user.id);
  const name = (user.name || '').toLowerCase();
  return id === 88 || name.includes('sreeja');
};

export const isSinoUser = (user) => {
  if (!user) return false;
  const id = Number(user.id);
  const name = (user.name || '').toLowerCase();
  return id === 29 || name.includes('sino');
};

export const isSajithaUser = (user) => {
  if (!user) return false;
  const id = Number(user.id);
  const name = (user.name || '').toLowerCase();
  return id === 32 || name.includes('sajitha');
};

export const isRebeeshUser = (user) => {
  if (!user) return false;
  const id = Number(user.id);
  const name = (user.name || '').toLowerCase();
  return id === 30 || name.includes('rebeesh');
};

export const isSourcingUser = (user) => {
  if (!user) return false;
  const id = Number(user.id);
  const spec = (user.specialization || '').toLowerCase();
  const name = (user.name || '').toLowerCase();
  return id === 88 || name.includes('sreeja') || spec.includes('sourcing') || spec.includes('purchase') || name.includes('ajeesh');
};

export const isAjeeshUser = (user) => {
  if (!user) return false;
  const id = Number(user.id);
  const name = (user.name || '').toLowerCase();
  return id === 34 || name.includes('ajeesh');
};

export const isComplaintsAllowedUser = (user) => {
  if (!user) return false;
  const id = Number(user.id);
  const name = (user.name || '').toLowerCase();
  const role = (user.role || '').toLowerCase();

  // Manoj P M (Managing Director)
  if (role === 'director' || id === 19 || name.includes('manoj')) return true;
  // Developer
  if (role === 'developer') return true;
  // Anish Kumar (General Manager)
  if (id === 25 || name.includes('anish')) return true;
  // Front Office Managers: Neethu Vijayan & Sreelakshmi R
  if (id === 17 || name.includes('neethu') || id === 16 || name.includes('sreelakshmi')) return true;
  // Pratheesh K S (Project Head - Interior & Exterior)
  if (id === 21 || name.includes('pratheesh')) return true;
  // Shinod N T (Project Head - Signage)
  if (id === 33 || name.includes('shinod')) return true;

  return false;
};

export const getDashboardPathForUser = (user) => {
  if (!user) return '/login';
  const role = (user.role || '').toLowerCase();
  if (isSreejaUser(user)) return '/accounts/purchases';
  if (isAccountsUser(user)) return '/accounts/daily-tasks';
  if (isSourcingUser(user)) return '/sourcing/allocations';
  if (role === 'director') return '/director';
  if (role === 'developer') return '/developer';
  if (role === 'management') return '/management/executives';
  if (role === 'manager' || role === 'admin') return '/dashboard';
  if (role === 'employee') return '/workstation';
  return '/designer';
};

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const enquiryAfterLogin = new URLSearchParams(location.state?.enquirySearch).get('enquiry');
  const returnToEnquiry = /^\d+$/.test(enquiryAfterLogin || '')
    ? `/enquiries?enquiry=${enquiryAfterLogin}`
    : null;
  const accountsReturnPath = location.state?.accountsReturnPath;
  const returnToAccounts = typeof accountsReturnPath === 'string' &&
    /^\/accounts\/(purchases|work-confirmed)\?record=\d+$/.test(accountsReturnPath)
    ? accountsReturnPath
    : null;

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
  const [accountsStaff, setAccountsStaff] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [allEmployees, setAllEmployees] = useState([]);
  const [director, setDirector] = useState(null);
  const [developer, setDeveloper] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  // Modal States
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskModalDesignerId, setTaskModalDesignerId] = useState(null);
  const [editingTask, setEditingTask] = useState(null);
  const [taskModalMode, setTaskModalMode] = useState(null);
  const [taskModalInitialDate, setTaskModalInitialDate] = useState(null);
  const [isAddDesignerModalOpen, setIsAddDesignerModalOpen] = useState(false);
  const [addDesignerInitialRole, setAddDesignerInitialRole] = useState('designer');

  const handleOpenAddDesignerModal = (role = 'designer') => {
    setAddDesignerInitialRole(role);
    setIsAddDesignerModalOpen(true);
  };
  const [editDesigner, setEditDesigner] = useState(null);
  const [editManager, setEditManager] = useState(null);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isStartupGuideOpen, setIsStartupGuideOpen] = useState(false);
  const [isIpSecurityModalOpen, setIsIpSecurityModalOpen] = useState(false);
  const [isDailyReportModalOpen, setIsDailyReportModalOpen] = useState(false);
  const [dailyReportInitialMode, setDailyReportInitialMode] = useState('daily-report');
  const [reportTask, setReportTask] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [selectedGlobalTaskDetails, setSelectedGlobalTaskDetails] = useState(null);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isLiveSyncConnected, setIsLiveSyncConnected] = useState(true);

  // Minimized Floating Items Array
  const [minimizedItems, setMinimizedItems] = useState([]);

  // Alert State for Mid-Day Task Push
  const [newMiddayTaskAlert, setNewMiddayTaskAlert] = useState(false);

  // Work Transfers State
  const [taskTransfers, setTaskTransfers] = useState([]);

  // Undo / Redo System State (Persisted across browser refresh)
  const UNDO_STORAGE_KEY = 'workflow_erp_undo_stack';
  const REDO_STORAGE_KEY = 'workflow_erp_redo_stack';

  const [undoStack, setUndoStack] = useState(() => {
    try {
      const saved = localStorage.getItem(UNDO_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.warn('Failed to parse saved undo stack:', e);
    }
    return [];
  });
  const [redoStack, setRedoStack] = useState(() => {
    try {
      const saved = localStorage.getItem(REDO_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.warn('Failed to parse saved redo stack:', e);
    }
    return [];
  });

  // Sync undo & redo stack to localStorage across refreshes
  useEffect(() => {
    try {
      const serializableUndo = undoStack.map(item => {
        const { undo, redo, ...rest } = item;
        return rest;
      });
      localStorage.setItem(UNDO_STORAGE_KEY, JSON.stringify(serializableUndo));
    } catch (e) {}
  }, [undoStack]);

  useEffect(() => {
    try {
      const serializableRedo = redoStack.map(item => {
        const { undo, redo, ...rest } = item;
        return rest;
      });
      localStorage.setItem(REDO_STORAGE_KEY, JSON.stringify(serializableRedo));
    } catch (e) {}
  }, [redoStack]);
  const [toastNotice, setToastNotice] = useState(null);
  const [notificationPopup, setNotificationPopup] = useState(null);
  const [notificationPermission, setNotificationPermission] = useState(() => getNotificationPermission());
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

  const showNotificationBanner = (notif) => {
    setNotificationPopup(notif);
    // Auto dismiss after 10 seconds if user doesn't click
    setTimeout(() => {
      setNotificationPopup((current) => (current && current.id === notif.id ? null : current));
    }, 10000);
  };

  const handleRequestNotifications = async () => {
    const res = await requestNotificationPermission();
    setNotificationPermission(res);
    if (res === 'granted') {
      showToast('Push notifications & alerts enabled!');
      sendSystemNotification({
        title: 'INTER EXT WORKFLOW ERP',
        body: 'Notifications are active! You will receive instant alerts for new tasks & updates.',
        sound: true
      });
    } else {
      showToast('Notifications blocked in browser settings.');
    }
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
      if (typeof lastAction.undo === 'function') {
        await lastAction.undo();
        setRedoStack((prev) => [...prev, lastAction]);
        showToast(lastAction.undoLabel || `Undone: ${lastAction.label || lastAction.title || 'action'}`);
      } else if (lastAction.type === 'ACCOUNTS_TOGGLE_TASK') {
        const res = await fetch(`/api/accounts/daily-tasks/${lastAction.taskId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: lastAction.prevStatus })
        });
        if (res.ok) {
          setRedoStack((prev) => [...prev, lastAction]);
          window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
          showToast(`Reverted status for "${lastAction.taskTitle}" to ${lastAction.prevStatus}`);
        }
      } else if (lastAction.type === 'ACCOUNTS_CREATE_TASK') {
        const res = await fetch(`/api/accounts/daily-tasks/${lastAction.taskId}`, { method: 'DELETE' });
        if (res.ok) {
          setRedoStack((prev) => [...prev, lastAction]);
          window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
          showToast(`Undone daily task "${lastAction.taskTitle}"`);
        }
      } else if (lastAction.type === 'ACCOUNTS_DELETE_TASK') {
        const res = await fetch('/api/accounts/daily-tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(lastAction.task)
        });
        if (res.ok) {
          const restored = await res.json();
          setRedoStack((prev) => [...prev, { ...lastAction, restoredTaskId: restored.id }]);
          window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
          showToast(`Restored daily task "${lastAction.task.title}"`);
        }
      } else if (lastAction.type === 'ACCOUNTS_CREATE_PURCHASE') {
        const res = await fetch(`/api/accounts/purchases/${lastAction.purchaseId}`, { method: 'DELETE' });
        if (res.ok) {
          setRedoStack((prev) => [...prev, lastAction]);
          window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
          showToast(`Undone purchase "${lastAction.purchaseNo || lastAction.vendorName}"`);
        }
      } else if (lastAction.type === 'ACCOUNTS_CREATE_WORK') {
        const res = await fetch(`/api/accounts/work-confirmed/${lastAction.workId}`, { method: 'DELETE' });
        if (res.ok) {
          setRedoStack((prev) => [...prev, lastAction]);
          window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
          showToast(`Undone project "${lastAction.projectName}"`);
        }
      } else if (lastAction.type === 'DELETE_TASK') {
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
      } else if (lastAction.type === 'RESPOND_TRANSFER') {
        const res = await fetch(`/api/tasks/transfers/${lastAction.transferId}/revert`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prev_status: lastAction.prevStatus || 'pending' }),
        });
        if (res.ok) {
          const reverted = await res.json();
          setTaskTransfers((prev) => prev.map(t => t.id === reverted.id ? reverted : t));
          setRedoStack((prev) => [...prev, lastAction]);
          fetchTasks();
          fetchTransfers();
          showToast(`Undone transfer decision for "${lastAction.taskTitle || 'task'}"`);
        }
      } else if (lastAction.type === 'REQUEST_TRANSFER') {
        const res = await fetch(`/api/tasks/transfers/${lastAction.transferId}`, { method: 'DELETE' });
        if (res.ok) {
          setTaskTransfers((prev) => prev.filter(t => t.id !== lastAction.transferId));
          setRedoStack((prev) => [...prev, lastAction]);
          fetchTransfers();
          showToast(`Cancelled transfer request for "${lastAction.taskTitle || 'task'}"`);
        }
      } else if (lastAction.type === 'EMPLOYEE_PROFILE_UPDATE') {
        const res = await fetch(`/api/employee-profiles/${lastAction.employeeId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(lastAction.prevData)
        });
        if (res.ok) {
          setRedoStack((prev) => [...prev, lastAction]);
          window.dispatchEvent(new CustomEvent('employee_profile_updated', { detail: { id: lastAction.employeeId } }));
          showToast(lastAction.undoLabel || `Reverted profile changes for "${lastAction.employeeName || 'employee'}"`);
        }
      } else if (lastAction.type === 'SOURCING_DELETE_ALLOCATION' || lastAction.type === 'SOURCING_DELETE_DRIVER' || lastAction.type === 'SOURCING_DELETE_VEHICLE') {
        if (lastAction.itemData && lastAction.endpoint) {
          const res = await fetch(lastAction.endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(lastAction.itemData)
          });
          if (res.ok) {
            setRedoStack((prev) => [...prev, lastAction]);
            window.dispatchEvent(new CustomEvent('sourcing_erp_refresh'));
            showToast(lastAction.undoLabel || 'Restored sourcing item');
          }
        }
      } else if (lastAction.type === 'SOURCING_CREATE_ALLOCATION') {
        await fetch(`/api/sourcing/allocations/${lastAction.itemId}`, { method: 'DELETE' });
        window.dispatchEvent(new CustomEvent('sourcing_erp_refresh'));
        setRedoStack((prev) => [...prev, lastAction]);
        showToast(lastAction.undoLabel || 'Undone trip allocation');
      } else if (lastAction.type === 'SOURCING_CREATE_DRIVER') {
        await fetch(`/api/sourcing/drivers/${lastAction.itemId}`, { method: 'DELETE' });
        window.dispatchEvent(new CustomEvent('sourcing_erp_refresh'));
        setRedoStack((prev) => [...prev, lastAction]);
        showToast(lastAction.undoLabel || 'Undone driver profile');
      } else if (lastAction.type === 'SOURCING_CREATE_VEHICLE') {
        await fetch(`/api/sourcing/vehicles/${lastAction.itemId}`, { method: 'DELETE' });
        window.dispatchEvent(new CustomEvent('sourcing_erp_refresh'));
        setRedoStack((prev) => [...prev, lastAction]);
        showToast(lastAction.undoLabel || 'Undone vehicle registration');
      } else if (lastAction.type === 'ORG_STRUCTURE_EDIT') {
        await fetch('/api/company-organization', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(lastAction.prevData)
        });
        window.dispatchEvent(new CustomEvent('company_hierarchy_refresh'));
        setRedoStack((prev) => [...prev, lastAction]);
        showToast(lastAction.undoLabel || 'Reverted organization hierarchy');
      } else if (lastAction.type === 'COMPLAINT_CELL_EDIT') {
        const res = await fetch(`/api/complaints/${lastAction.complaintId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ [lastAction.fieldName]: lastAction.prevValue })
        });
        if (res.ok) {
          setRedoStack((prev) => [...prev, lastAction]);
          window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          showToast(lastAction.undoLabel || `Reverted ${lastAction.fieldName.replace(/_/g, ' ')}`);
        }
      } else if (lastAction.type === 'COMPLAINT_MULTI_EDIT') {
        const res = await fetch(`/api/complaints/${lastAction.complaintId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(lastAction.prevFieldsObj)
        });
        if (res.ok) {
          setRedoStack((prev) => [...prev, lastAction]);
          window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          showToast(lastAction.undoLabel || 'Reverted complaint changes');
        }
      } else if (lastAction.type === 'COMPLAINT_DELETE') {
        const res = await fetch('/api/complaints', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(lastAction.complaintData)
        });
        if (res.ok) {
          setRedoStack((prev) => [...prev, lastAction]);
          window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          showToast(lastAction.undoLabel || 'Restored deleted complaint');
        }
      } else if (lastAction.type === 'COMPLAINT_CREATE') {
        const res = await fetch(`/api/complaints/${lastAction.complaintId}`, { method: 'DELETE' });
        if (res.ok) {
          setRedoStack((prev) => [...prev, lastAction]);
          window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          showToast(lastAction.undoLabel || 'Undone complaint creation');
        }
      } else if (lastAction.type === 'COMPLAINT_LINK_TASK') {
        const res = await fetch(`/api/complaints/${lastAction.complaintId}/link-task`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            linked_task_id: lastAction.prevTaskId,
            linked_task_title: lastAction.prevTaskTitle
          })
        });
        if (res.ok) {
          setRedoStack((prev) => [...prev, lastAction]);
          window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          showToast(lastAction.undoLabel || 'Reverted task link');
        }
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
      if (typeof nextAction.redo === 'function') {
        await nextAction.redo();
        setUndoStack((prev) => [...prev, nextAction]);
        showToast(nextAction.redoLabel || `Redone: ${nextAction.label || nextAction.title || 'action'}`);
      } else if (nextAction.type === 'ACCOUNTS_TOGGLE_TASK') {
        const res = await fetch(`/api/accounts/daily-tasks/${nextAction.taskId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: nextAction.newStatus })
        });
        if (res.ok) {
          setUndoStack((prev) => [...prev, nextAction]);
          window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
          showToast(`Redone status change for "${nextAction.taskTitle}" to ${nextAction.newStatus}`);
        }
      } else if (nextAction.type === 'ACCOUNTS_CREATE_TASK') {
        const res = await fetch('/api/accounts/daily-tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextAction.taskData)
        });
        if (res.ok) {
          const newTask = await res.json();
          setUndoStack((prev) => [...prev, { ...nextAction, taskId: newTask.id }]);
          window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
          showToast(`Redone daily task "${nextAction.taskTitle}"`);
        }
      } else if (nextAction.type === 'ACCOUNTS_DELETE_TASK') {
        const idToDelete = nextAction.restoredTaskId || nextAction.task.id;
        const res = await fetch(`/api/accounts/daily-tasks/${idToDelete}`, { method: 'DELETE' });
        if (res.ok) {
          setUndoStack((prev) => [...prev, nextAction]);
          window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
          showToast(`Redone deletion of daily task "${nextAction.task.title}"`);
        }
      } else if (nextAction.type === 'ACCOUNTS_CREATE_PURCHASE') {
        const res = await fetch('/api/accounts/purchases', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextAction.purchaseData)
        });
        if (res.ok) {
          const newP = await res.json();
          setUndoStack((prev) => [...prev, { ...nextAction, purchaseId: newP.id }]);
          window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
          showToast(`Redone purchase "${nextAction.purchaseNo || nextAction.vendorName}"`);
        }
      } else if (nextAction.type === 'ACCOUNTS_CREATE_WORK') {
        const res = await fetch('/api/accounts/work-confirmed', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextAction.workData)
        });
        if (res.ok) {
          const newW = await res.json();
          setUndoStack((prev) => [...prev, { ...nextAction, workId: newW.id }]);
          window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
          showToast(`Redone project "${nextAction.projectName}"`);
        }
      } else if (nextAction.type === 'DELETE_TASK') {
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
      } else if (nextAction.type === 'RESPOND_TRANSFER') {
        const res = await fetch(`/api/tasks/transfers/${nextAction.transferId}/respond`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: nextAction.newAction,
            response_note: nextAction.responseNote,
            user_id: currentUser?.id,
            user_role: currentUser?.role,
          }),
        });
        if (res.ok) {
          const updated = await res.json();
          setTaskTransfers((prev) => prev.map(t => t.id === updated.id ? updated : t));
          setUndoStack((prev) => [...prev, nextAction]);
          fetchTasks();
          fetchTransfers();
          showToast(`Redone transfer decision for "${nextAction.taskTitle || 'task'}"`);
        }
      } else if (nextAction.type === 'REQUEST_TRANSFER') {
        const res = await fetch(`/api/tasks/${nextAction.taskId}/transfer-request`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ to_user_id: nextAction.toUserId, reason: nextAction.reason }),
        });
        if (res.ok) {
          const reRequested = await res.json();
          setTaskTransfers((prev) => [reRequested, ...prev.filter(t => t.id !== reRequested.id)]);
          setUndoStack((prev) => [...prev, { ...nextAction, transferId: reRequested.id }]);
          fetchTransfers();
          showToast(`Redone transfer request for "${nextAction.taskTitle || 'task'}"`);
        }
      } else if (nextAction.type === 'EMPLOYEE_PROFILE_UPDATE') {
        const res = await fetch(`/api/employee-profiles/${nextAction.employeeId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextAction.newData)
        });
        if (res.ok) {
          setUndoStack((prev) => [...prev, nextAction]);
          window.dispatchEvent(new CustomEvent('employee_profile_updated', { detail: { id: nextAction.employeeId } }));
          showToast(nextAction.redoLabel || `Re-applied profile changes for "${nextAction.employeeName || 'employee'}"`);
        }
      } else if (nextAction.type === 'SOURCING_DELETE_ALLOCATION' || nextAction.type === 'SOURCING_DELETE_DRIVER' || nextAction.type === 'SOURCING_DELETE_VEHICLE') {
        if (nextAction.endpoint && nextAction.itemId) {
          await fetch(`${nextAction.endpoint}/${nextAction.itemId}`, { method: 'DELETE' });
          window.dispatchEvent(new CustomEvent('sourcing_erp_refresh'));
          setUndoStack((prev) => [...prev, nextAction]);
          showToast(nextAction.redoLabel || 'Deleted sourcing item');
        }
      } else if (nextAction.type === 'SOURCING_CREATE_ALLOCATION') {
        await fetch('/api/sourcing/allocations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextAction.itemData)
        });
        window.dispatchEvent(new CustomEvent('sourcing_erp_refresh'));
        setUndoStack((prev) => [...prev, nextAction]);
        showToast(nextAction.redoLabel || 'Allocated trip');
      } else if (nextAction.type === 'SOURCING_CREATE_DRIVER') {
        await fetch('/api/sourcing/drivers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextAction.itemData)
        });
        window.dispatchEvent(new CustomEvent('sourcing_erp_refresh'));
        setUndoStack((prev) => [...prev, nextAction]);
        showToast(nextAction.redoLabel || 'Added driver profile');
      } else if (nextAction.type === 'SOURCING_CREATE_VEHICLE') {
        await fetch('/api/sourcing/vehicles', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextAction.itemData)
        });
        window.dispatchEvent(new CustomEvent('sourcing_erp_refresh'));
        setUndoStack((prev) => [...prev, nextAction]);
        showToast(nextAction.redoLabel || 'Added vehicle');
      } else if (nextAction.type === 'ORG_STRUCTURE_EDIT') {
        await fetch('/api/company-organization', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextAction.newData)
        });
        window.dispatchEvent(new CustomEvent('company_hierarchy_refresh'));
        setUndoStack((prev) => [...prev, nextAction]);
        showToast(nextAction.redoLabel || 'Re-applied organization hierarchy');
      } else if (nextAction.type === 'COMPLAINT_CELL_EDIT') {
        const res = await fetch(`/api/complaints/${nextAction.complaintId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ [nextAction.fieldName]: nextAction.newValue })
        });
        if (res.ok) {
          setUndoStack((prev) => [...prev, nextAction]);
          window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          showToast(nextAction.redoLabel || `Redone ${nextAction.fieldName.replace(/_/g, ' ')}`);
        }
      } else if (nextAction.type === 'COMPLAINT_MULTI_EDIT') {
        const res = await fetch(`/api/complaints/${nextAction.complaintId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextAction.newFieldsObj)
        });
        if (res.ok) {
          setUndoStack((prev) => [...prev, nextAction]);
          window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          showToast(nextAction.redoLabel || 'Redone complaint changes');
        }
      } else if (nextAction.type === 'COMPLAINT_DELETE') {
        const res = await fetch(`/api/complaints/${nextAction.complaintData.id}`, { method: 'DELETE' });
        if (res.ok) {
          setUndoStack((prev) => [...prev, nextAction]);
          window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          showToast(nextAction.redoLabel || 'Re-deleted complaint');
        }
      } else if (nextAction.type === 'COMPLAINT_CREATE') {
        const res = await fetch('/api/complaints', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextAction.complaintData)
        });
        if (res.ok) {
          const created = await res.json();
          setUndoStack((prev) => [...prev, { ...nextAction, complaintId: created.id }]);
          window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          showToast(nextAction.redoLabel || 'Re-created complaint');
        }
      } else if (nextAction.type === 'COMPLAINT_LINK_TASK') {
        const res = await fetch(`/api/complaints/${nextAction.complaintId}/link-task`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            linked_task_id: nextAction.newTaskId,
            linked_task_title: nextAction.newTaskTitle
          })
        });
        if (res.ok) {
          setUndoStack((prev) => [...prev, nextAction]);
          window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          showToast(nextAction.redoLabel || 'Re-applied task link');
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
    try {
      localStorage.removeItem(UNDO_STORAGE_KEY);
      localStorage.removeItem(REDO_STORAGE_KEY);
    } catch (e) {}
    showToast('Undo & redo history cleared.');
  };

  // Production Excel (.xlsx) Export Handler
  const handleExportCsv = (customTasks, customFilename) => {
    const tasksToExport = Array.isArray(customTasks) ? customTasks : tasks;
    const filename = typeof customFilename === 'string' && customFilename ? customFilename : `Production_Schedule_${selectedDate}.xlsx`;
    exportTasksToCsv(tasksToExport, filename);
    showToast('Production schedule exported to Excel (.xlsx)!');
  };

  // Universal System-Wide Undo/Redo Dispatcher Hub
  const pushUndoActionRef = useRef(pushUndoAction);
  pushUndoActionRef.current = pushUndoAction;
  const handleUndoRef = useRef(handleUndo);
  handleUndoRef.current = handleUndo;
  const handleRedoRef = useRef(handleRedo);
  handleRedoRef.current = handleRedo;

  useEffect(() => {
    const handleSystemPushUndo = (e) => {
      if (e?.detail) {
        pushUndoActionRef.current(e.detail);
      }
    };
    window.addEventListener('system_push_undo', handleSystemPushUndo);
    window.pushSystemUndoAction = (action) => pushUndoActionRef.current(action);
    window.systemUndo = () => handleUndoRef.current();
    window.systemRedo = () => handleRedoRef.current();

    return () => {
      window.removeEventListener('system_push_undo', handleSystemPushUndo);
    };
  }, []);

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

      // Undo (Ctrl+Z) & Redo (Ctrl+Y or Ctrl+Shift+Z)
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'z' || e.key.toLowerCase() === 'y')) {
        const isTextInput = (tag === 'input' && !['date', 'time', 'checkbox', 'radio', 'button', 'submit'].includes(document.activeElement?.type)) || tag === 'textarea';
        // Always permit Undo / Redo in Complaints Register (Excel Mode) or when outside standard text inputs
        if (location.pathname.includes('/complaints') || !isTextInput) {
          e.preventDefault();
          if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
          }
          if (e.key.toLowerCase() === 'z') {
            if (e.shiftKey) handleRedo();
            else handleUndo();
          } else {
            handleRedo();
          }
          return;
        }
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
      const sortByName = (arr) => [...arr].sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));
      const sortedData = sortByName(data);
      const accountsList = sortByName(data.filter((u) => isAccountsUser(u)));
      const managerList = sortByName(data.filter((u) => (u.role === 'manager' || u.role === 'management') && !isAccountsUser(u)));
      const designerList = sortByName(data.filter((u) => u.role === 'designer' && !isAccountsUser(u)));
      const employeeList = sortByName(data.filter((u) => u.role === 'employee' || (!isAccountsUser(u) && u.role !== 'manager' && u.role !== 'management' && u.role !== 'designer' && u.role !== 'developer' && u.role !== 'director')));
      const dev = data.find((u) => u.role === 'developer');
      const dir = data.find((u) => u.role === 'director');
      
      setDesigners(designerList);
      setManagers(managerList);
      setAccountsStaff(accountsList);
      setEmployees(employeeList);
      setAllEmployees(sortedData);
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
            department: match.department || currentUser.department,
            specialization: match.specialization || currentUser.specialization,
            email: match.email || (match.role === 'director' ? 'md@company.com' : currentUser.email) 
          };
          if (updated.email !== currentUser.email || updated.name !== currentUser.name || Number(updated.id) !== Number(currentUser.id) || updated.role !== currentUser.role || updated.specialization !== currentUser.specialization || updated.department !== currentUser.department) {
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
      // A restored browser session can outlive the server's in-memory sign-in.
      if (res.status === 401 && currentUser?.id && getPersistedUserSession()?.id === currentUser.id) {
        clearUserSession();
        setCurrentUser(null);
        setTasks([]);
        navigate('/login', { replace: true });
        showToast('Sign in again to load your tasks. Running timers continue.');
        return;
      }
      if (Array.isArray(data)) setTasks(data);
    } catch (err) {
      console.error('Failed to fetch tasks:', err);
    }
  };

  // Fetch Task Transfers
  const fetchTransfers = async () => {
    try {
      const res = await fetch('/api/tasks/transfers/all');
      const data = await res.json();
      if (Array.isArray(data)) setTaskTransfers(data);
    } catch (err) {
      console.error('Failed to fetch transfers:', err);
    }
  };

  useEffect(() => {
    registerServiceWorker();
    setNotificationPermission(getNotificationPermission());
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
    if (!currentUser?.id) return;
    fetchTasks();
    fetchTransfers();
    const socket = io(SOCKET_URL);

    socket.on('connect', () => setIsLiveSyncConnected(true));
    socket.on('disconnect', () => setIsLiveSyncConnected(false));

    socket.on('user_updated', () => fetchUsers());
    socket.on('user_deleted', () => fetchUsers());

    socket.on('projects_changed', fetchTasks);
    window.addEventListener('projects-changed', fetchTasks);
    socket.on('task_created', (newTask) => {
      if (currentUser.role === 'designer' && Number(newTask?.user_id) !== Number(currentUser.id)) return;
      if (newTask?.id == null || newTask.user_id == null) {
        fetchTasks();
        return;
      }
      setTasks((prev) => [newTask, ...prev.filter((t) => t.id !== newTask.id)]);

      const activeUser = getPersistedUserSession() || currentUser;
      const isTargetUser = activeUser && Number(newTask.user_id) === Number(activeUser.id);
      const isAssignedByMe = activeUser && Number(newTask.assigned_by_id) === Number(activeUser.id);

      // Strictly personal: ONLY the assigned designer receives this notification (never other colleagues)
      if (isTargetUser && !isAssignedByMe) {
        const assigner = newTask.assigned_by_name || 'Management Operations';
        const isMidday = newTask.is_midday === 1;

        playNotificationChime(isMidday ? 'urgent' : 'chime');

        showNotificationBanner({
          id: `task-${newTask.id}-${Date.now()}`,
          title: newTask.title,
          subtitle: newTask.description || `${newTask.priority?.toUpperCase()} Priority Task`,
          message: isMidday 
            ? `Urgent Mid-Day Task Assigned to you by ${assigner}!`
            : `New task has been assigned to you by ${assigner}.`,
          type: isMidday ? 'midday' : 'new_task',
          priority: newTask.priority,
          assignerName: assigner,
          urgent: isMidday,
          task: newTask
        });

        sendSystemNotification({
          title: isMidday ? `Urgent Mid-Day Task Assigned` : `New Task Assigned: ${newTask.title}`,
          body: `By ${assigner}: ${newTask.description || newTask.title}`,
          urgent: isMidday,
          sound: false // already played chime above
        });

        if (isMidday) {
          setNewMiddayTaskAlert(true);
          setTimeout(() => setNewMiddayTaskAlert(false), 8000);
        }
      }
    });

    socket.on('task_updated', (updatedTask) => {
      if (currentUser.role === 'designer') return fetchTasks();
      const activeUser = getPersistedUserSession() || currentUser;

      setTasks((prev) => {
        const existing = prev.find((t) => t.id === updatedTask.id);
        const wasAlreadyDelegatedToMe = existing && Number(existing.user_id) === Number(activeUser?.id) && existing.delegated_by_id;

        const isTargetUser = activeUser && Number(updatedTask.user_id) === Number(activeUser.id);
        const isDelegatedToMe = activeUser && Number(updatedTask.delegated_by_id) !== Number(activeUser.id) && isTargetUser;

        // If newly re-assigned or delegated to this user (prevents repeated popups on every timer start/stop or update)
        if (isDelegatedToMe && updatedTask.delegated_by_name && !wasAlreadyDelegatedToMe) {
          playNotificationChime('chime');
          showNotificationBanner({
            id: `del-${updatedTask.id}-${Date.now()}`,
            title: updatedTask.title,
            subtitle: `Delegated by ${updatedTask.delegated_by_name}`,
            message: `Task has been transferred to your schedule.`,
            type: 'delegation',
            assignerName: updatedTask.delegated_by_name,
            task: updatedTask
          });
          sendSystemNotification({
            title: `Work Delegated: ${updatedTask.title}`,
            body: `Transferred to you by ${updatedTask.delegated_by_name}.`,
            sound: false
          });
        }

        if (!existing && updatedTask.title && updatedTask.task_date && updatedTask.user_id != null) {
          return [updatedTask, ...prev];
        }
        return prev.map((t) => (t.id === updatedTask.id ? { ...t, ...updatedTask } : t));
      });
    });

    socket.on('task_reopened', (data) => {
      const activeUser = getPersistedUserSession() || currentUser;
      const userName = (activeUser?.name || '').toLowerCase();

      // Only notify the direct assigned designer (if someone else reopened it) or the direct assigner manager
      const isAssignedDesigner = data.task && activeUser && Number(data.task.user_id) === Number(activeUser.id);
      const isDirectAssigner = data.task && activeUser && Number(data.task.assigned_by_id) === Number(activeUser.id);
      const isReopener = activeUser && (userName === (data.reopener || '').toLowerCase() || Number(activeUser.id) === Number(data.reopenerId));

      // Strictly notify only the directly involved designer or assigner (never broadcasted to all members)
      if ((isAssignedDesigner || isDirectAssigner) && !isReopener) {
        playNotificationChime('chime');
        showNotificationBanner({
          id: `reopen-${data.taskId}-${Date.now()}`,
          title: `Task Reopened: ${data.taskTitle || 'Design Task'}`,
          subtitle: `Reopened by ${data.reopener || 'Staff'} for ${data.designerName || 'Designer'}`,
          message: `Reason: ${data.reason || 'Client requested edits / continuation'}`,
          type: 'task_reopened',
          task: data.task
        });
        sendSystemNotification({
          title: `Task Reopened: ${data.taskTitle || 'Design Task'}`,
          body: `Reopened by ${data.reopener} (${data.designerName}). Reason: ${data.reason}`,
          sound: false
        });
      }

      fetchTasks();
    });

    socket.on('task_deleted', ({ id }) => {
      setTasks((prev) => prev.filter((t) => t.id !== Number(id)));
    });

    socket.on('task_transfer_requested', (transferData) => {
      setTaskTransfers((prev) => [transferData, ...prev.filter(t => t.id !== transferData.id)]);
      const activeUser = getPersistedUserSession() || currentUser;

      if (transferData.status === 'accepted') {
        fetchTasks();
        fetchTransfers();
        // Strictly personal: Only the specific recipient receives the work delegation popup
        if (activeUser && Number(activeUser.id) === Number(transferData.to_user_id)) {
          playNotificationChime('chime');
          showNotificationBanner({
            id: `tr-acc-${transferData.id}-${Date.now()}`,
            title: transferData.task_title || 'Work Task Delegated',
            subtitle: `Transferred by ${transferData.from_user_name}`,
            message: `Work transfer has been completed and assigned to you.`,
            type: 'delegation',
            assignerName: transferData.from_user_name
          });
          sendSystemNotification({
            title: `Work Delegated to You`,
            body: `${transferData.from_user_name} transferred "${transferData.task_title || 'Task'}" to you.`,
            sound: false
          });
        }
      } else {
        const isGeorgeThomas = activeUser && (Number(activeUser.id) === 13 || (activeUser.name || '').toLowerCase().includes('george'));
        const isInteriorTransfer = [12, 13, 14, 15].includes(Number(transferData.from_user_id)) || [12, 13, 14, 15].includes(Number(transferData.to_user_id));

        if (isGeorgeThomas && isInteriorTransfer) {
          playNotificationChime('chime');
          showToast(`Department Transfer Request: ${transferData.from_user_name} -> ${transferData.to_user_name} (Ready for your senior approval)`);
        } else if (activeUser && activeUser.role === 'designer' && Number(transferData.to_user_id) === Number(activeUser.id)) {
          playNotificationChime('chime');
          showToast(`Work Transfer Requested: ${transferData.from_user_name} (Awaiting Management/Senior Approval)`);
        }
      }
    });

    socket.on('task_transfer_accepted', (data) => {
      fetchTransfers();
      fetchTasks();
      const activeUser = getPersistedUserSession() || currentUser;
      // Strictly personal: Only notify the requester or recipient designer directly involved in the transfer
      const isParticipant = activeUser && (
        (data?.task && Number(activeUser.id) === Number(data.task.user_id)) ||
        (data?.from_user_id && Number(activeUser.id) === Number(data.from_user_id)) ||
        (data?.to_user_id && Number(activeUser.id) === Number(data.to_user_id))
      );
      if (isParticipant) {
        playNotificationChime('chime');
        showToast(`Work Transfer Permitted! Reassigned by ${data?.approver_name || 'Management'}.`);
      }
    });

    socket.on('task_transfer_declined', (data) => {
      fetchTransfers();
      const activeUser = getPersistedUserSession() || currentUser;
      // Strictly personal: Only notify the requester or recipient designer directly involved
      const isParticipant = activeUser && (
        (data?.from_user_id && Number(activeUser.id) === Number(data.from_user_id)) ||
        (data?.to_user_id && Number(activeUser.id) === Number(data.to_user_id))
      );
      if (isParticipant) {
        showToast(`Work Transfer Request was declined by ${data?.declined_by_name || 'Management'}.`);
      }
    });

    socket.on('task_transfer_reverted', () => {
      fetchTransfers();
      fetchTasks();
    });

    socket.on('task_transfer_deleted', () => {
      fetchTransfers();
    });

    socket.on('security_login_event', (logEntry) => {
      if (currentUser && (currentUser.name === 'M S Arjun' || currentUser.role === 'developer' || currentUser.role === 'director')) {
        if (logEntry.status === 'failed') {
          showToast(`Security Alert: Failed login on "${logEntry.user_name}" from IP ${logEntry.ip_address}`);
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

    socket.on('trip_scheduled', (tripData) => {
      const activeUser = getPersistedUserSession() || currentUser;
      if (!activeUser || !tripData) return;

      const isAssignedDriver = 
        (tripData.driver_user_id && Number(tripData.driver_user_id) === Number(activeUser.id)) ||
        (tripData.driver_name && activeUser.name && tripData.driver_name.toLowerCase().includes(activeUser.name.toLowerCase())) ||
        (tripData.driver_phone && activeUser.phone && tripData.driver_phone.includes(activeUser.phone));

      const isDispatcher = activeUser.name === tripData.allocated_by_name;
      const isManagementOrSourcing = ['director', 'manager', 'management', 'developer'].includes(activeUser.role) || isSourcingUser(activeUser);

      if (isAssignedDriver) {
        // High-priority audio chime for driver
        playNotificationChime('urgent');

        // Instant in-system banner popup
        showNotificationBanner({
          id: `trip-${tripData.id}-${Date.now()}`,
          title: `🚚 New Trip Scheduled: ${tripData.allocation_no || 'Trip Dispatch'}`,
          subtitle: `${tripData.vehicle_name} (${tripData.vehicle_reg_no})`,
          message: `Destination: ${tripData.drop_location || tripData.client_name || 'Client Site'} | Date: ${tripData.trip_date} ${tripData.start_time || ''}`,
          type: 'trip_scheduled',
          urgent: true,
          whatsappUrl: tripData.whatsapp_url,
          trip: tripData
        });

        // Native Desktop / Mobile Notification
        sendSystemNotification({
          title: `🚚 New Trip Scheduled: ${tripData.vehicle_reg_no}`,
          body: `Destination: ${tripData.drop_location || tripData.client_name || 'Client Site'} | Time: ${tripData.start_time || ''} on ${tripData.trip_date}`,
          urgent: true,
          sound: false
        });
      } else if (isManagementOrSourcing && !isDispatcher) {
        showToast(`🚚 Trip scheduled for ${tripData.driver_name} - ${tripData.vehicle_reg_no}`);
      }
    });

    return () => {
      window.removeEventListener('projects-changed', fetchTasks);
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
  const handleRequestTransfer = async (taskId, toUserId, reason, requesterId) => {
    try {
      const res = await fetch(`/api/tasks/${taskId}/transfer-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          to_user_id: toUserId, 
          reason,
          user_id: requesterId || currentUser?.id
        }),
      });
      if (res.ok) {
        const transfer = await res.json();
        setTaskTransfers((prev) => [transfer, ...prev.filter(t => t.id !== transfer.id)]);
        fetchTasks();
        fetchTransfers();
        pushUndoAction({
          type: 'REQUEST_TRANSFER',
          transferId: transfer.id,
          taskId,
          toUserId,
          reason,
          taskTitle: transfer.task_title || 'task',
          toUserName: transfer.to_user_name,
          label: transfer.status === 'accepted'
            ? `Directly transferred "${transfer.task_title || 'task'}" to ${transfer.to_user_name || 'colleague'}`
            : `Submitted transfer request for "${transfer.task_title || 'task'}"`,
        });
        if (transfer.status === 'accepted') {
          showToast(`Task directly transferred to ${transfer.to_user_name || 'colleague'}!`);
        } else {
          showToast(`Transfer request submitted for Front Office / Management approval!`);
        }
        return { success: true, transfer };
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
  const handleRespondTransfer = async (transferId, action, responseNote = null, responderUserId = null, responderUserRole = null) => {
    const targetTransfer = taskTransfers.find((t) => t.id === transferId);
    try {
      const res = await fetch(`/api/tasks/transfers/${transferId}/respond`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          action, 
          response_note: responseNote,
          user_id: responderUserId || currentUser?.id,
          user_role: responderUserRole || currentUser?.role 
        }),
      });
      if (res.ok) {
        const updated = await res.json();
        setTaskTransfers((prev) => prev.map(t => t.id === updated.id ? updated : t));
        fetchTasks();
        pushUndoAction({
          type: 'RESPOND_TRANSFER',
          transferId,
          prevStatus: targetTransfer ? targetTransfer.status : 'pending',
          newAction: action,
          responseNote,
          taskTitle: targetTransfer?.task_title || updated?.task_title || 'task',
          fromUserName: targetTransfer?.from_user_name || updated?.from_user_name,
          toUserName: targetTransfer?.to_user_name || updated?.to_user_name,
          label: action === 'accept'
            ? `Permitted & reassigned "${targetTransfer?.task_title || updated?.task_title || 'task'}" to ${targetTransfer?.to_user_name || updated?.to_user_name}`
            : `Declined transfer for "${targetTransfer?.task_title || updated?.task_title || 'task'}"`,
        });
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
      setEditingTask(item.payload?.editingTask || null);
      setTaskModalMode(item.payload?.mode || null);
      setTaskModalInitialDate(item.payload?.initialDate || null);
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
    fetchUsers();
    fetchTasks();
    fetchTransfers();
    navigate(returnToEnquiry || returnToAccounts || getDashboardPathForUser(user), { replace: true });
  };

  const handleLogout = () => {
    clearUserSession();
    setCurrentUser(null);
    navigate('/login', { replace: true });
  };

  const handleOpenTaskModal = (designerId = null, taskToEdit = null, mode = null, targetDate = null) => {
    // If editing a task (and not reopening), verify permissions: managers, directors, developers, senior designers, or the person who assigned the task can edit
    if (taskToEdit && !taskToEdit._isReopen && currentUser?.role === 'designer') {
      const isSenior = isSeniorDesigner(currentUser);
      const isAssigner = Number(taskToEdit.assigned_by_id) === Number(currentUser.id);
      if (!isSenior && !isAssigner) {
        showToast('Only Senior Designers or task assigners have permission to edit task specifications.');
        return;
      }
    }

    if (targetDate && typeof targetDate === 'string' && targetDate.trim()) {
      const trimmedDate = targetDate.trim();
      setSelectedDate(trimmedDate);
      setTaskModalInitialDate(trimmedDate);
    } else {
      setTaskModalInitialDate(null);
    }

    const isManagementTarget = Boolean(
      mode === 'management' ||
      location.pathname.startsWith('/management') ||
      (designerId && managers.some(m => Number(m.id) === Number(designerId) && ((m.role || '').toLowerCase() === 'management' || (m.specialization || '').toLowerCase().includes('manager')))) ||
      (taskToEdit && managers.some(m => Number(m.id) === Number(taskToEdit.user_id) && ((m.role || '').toLowerCase() === 'management' || (m.specialization || '').toLowerCase().includes('manager'))))
    );

    setTaskModalMode(isManagementTarget ? 'management' : (mode || null));
    setTaskModalDesignerId(designerId || (taskToEdit ? taskToEdit.user_id : null));
    setEditingTask(taskToEdit || null);
    setIsTaskModalOpen(true);
  };

  useEffect(() => {
    const handleCustomOpenTaskModal = (e) => {
      const { userId, task, mode, date } = e?.detail || {};
      handleOpenTaskModal(userId, task, mode, date);
    };
    window.addEventListener('open-task-modal', handleCustomOpenTaskModal);
    return () => window.removeEventListener('open-task-modal', handleCustomOpenTaskModal);
  }, [currentUser, managers]);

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
        setTaskModalInitialDate(null);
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
      const isReopen = Boolean(taskData._isReopen || editingTask?._isReopen);

      if (isReopen) {
        try {
          const res = await fetch(`/api/tasks/${taskData.id}/reopen`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              taskId: taskData.id,
              user_id: currentUser?.id,
              user_role: currentUser?.role,
              user_name: currentUser?.name,
              user_specialization: currentUser?.specialization,
              reason: taskData.reopen_reason || editingTask?._reopenReason || 'Client requested edits / continuation',
              title: taskData.title,
              description: taskData.description,
              priority: taskData.priority,
              assigned_designer_id: taskData.user_id,
              task_date: taskData.task_date,
              deadline_at: taskData.deadline_at,
              is_midday: taskData.is_midday
            }),
          });
          const data = await res.json();
          if (!res.ok) {
            showToast(data.error || 'Failed to reopen task');
            return false;
          }

          setIsTaskModalOpen(false);
          setTaskModalDesignerId(null);
          setEditingTask(null);
          setTaskModalInitialDate(null);

          if (prevTask) {
            pushUndoAction({
              type: 'UPDATE_STATUS',
              taskId: taskData.id,
              prevStatus: prevTask.status,
              prevReason: prevTask.reason,
              newStatus: 'pending',
              newReason: taskData.reopen_reason || editingTask?._reopenReason || 'Client requested edits / continuation',
              taskTitle: taskData.title || prevTask.title,
              label: `Reopened "${taskData.title || prevTask.title}" as continuation for client edits`,
            });
          }
          showToast(`Reopened "${data.task?.title || taskData.title}" as continuation for client edits!`);
          await fetchTasks();
          return data.task;
        } catch (err) {
          console.error('Failed to reopen task:', err);
          showToast('Error reopening task');
          return false;
        }
      }

      // Regular task edit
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
          setTaskModalInitialDate(null);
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
      if (taskData.additional_designers) {
        try {
          await projectRequest('', taskData);
          setIsTaskModalOpen(false);
          setTaskModalDesignerId(null);
          setTaskModalInitialDate(null);
          showToast('Project assigned');
        } catch (err) { showToast(err.message); }
      } else await handleCreateTask(taskData);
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
      if (!res.ok) return showToast((await res.json()).error);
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

  const handleReopenTask = async (taskOrId, reason = null) => {
    const rawId = typeof taskOrId === 'object' && taskOrId !== null
      ? (
          taskOrId.id?.id ??
          taskOrId.id ??
          taskOrId.taskId ??
          taskOrId.task_id ??
          taskOrId.task?.id ??
          taskOrId.task?.taskId ??
          taskOrId.task?.task_id
        )
      : taskOrId;
    const taskId = Number(rawId);
    if (!taskId || isNaN(taskId)) {
      console.error('Invalid taskId passed to handleReopenTask:', taskOrId);
      showToast('Error: Invalid task ID for reopening');
      return false;
    }

    const targetTask = tasks.find((t) => Number(t.id) === taskId) || (typeof taskOrId === 'object' ? taskOrId : null);
    if (!targetTask) {
      showToast(`Task #${taskId} not found in schedule`);
      return false;
    }

    if (!canReopenCompletedTask(currentUser, targetTask)) {
      showToast('Permission Denied: Reopening tasks is restricted.');
      return false;
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const newTaskDate = (targetTask.task_date && targetTask.task_date >= todayStr) ? targetTask.task_date : todayStr;

    // Calculate suggested updated deadline for today
    let newDeadlineAt = targetTask.deadline_at;
    if (newDeadlineAt) {
      const parts = newDeadlineAt.split('T');
      if (parts.length === 2 && parts[0] < todayStr) {
        newDeadlineAt = `${todayStr}T${parts[1]}`;
      }
    } else {
      newDeadlineAt = `${todayStr}T18:00`;
    }

    const finalReason = (reason && String(reason).trim()) || 'Client requested edits / continuation';

    try {
      const res = await fetch(`/api/tasks/${taskId}/reopen`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId,
          user_id: currentUser?.id,
          user_role: currentUser?.role,
          user_name: currentUser?.name,
          user_specialization: currentUser?.specialization,
          reason: finalReason,
          title: targetTask.title,
          description: targetTask.description,
          priority: targetTask.priority,
          assigned_designer_id: targetTask.user_id,
          task_date: newTaskDate,
          deadline_at: newDeadlineAt,
          is_midday: targetTask.is_midday
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to reopen task');
        return false;
      }

      pushUndoAction({
        type: 'UPDATE_STATUS',
        taskId: targetTask.id,
        prevStatus: targetTask.status,
        prevReason: targetTask.reason,
        newStatus: 'pending',
        newReason: finalReason,
        taskTitle: targetTask.title,
        label: `Reopened "${targetTask.title}" as continuation for client edits`,
      });

      showToast(`Task "${data.task?.title || targetTask.title}" directly reopened for continuation!`);
      await fetchTasks();
      return data.task || true;
    } catch (err) {
      console.error('Failed to directly reopen task:', err);
      showToast('Error reopening task');
      return false;
    }
  };

  const handleDeleteTask = (taskId) => {
    if (!canDeleteTask(currentUser)) {
      showToast('Task deletion is restricted to Senior Designers and Management staff.');
      return;
    }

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
      } else {
        const result = await res.json();
        showToast(result.error || 'Unable to add employee.');
      }
    } catch (err) {
      console.error('Failed to add employee profile:', err);
    }
  };

  const handleEditUser = async (id, userData) => {
    const allUsers = [...designers, ...managers, ...(accountsStaff || []), ...(employees || [])];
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
            },
            newData: { ...userData, password: undefined },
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
    const allUsers = [...designers, ...managers, ...accountsStaff];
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
    <div className={`min-h-screen overflow-x-hidden flex flex-col w-full max-w-full transition-colors duration-200 ${
      theme === 'light' ? 'bg-transparent text-slate-900' : 'bg-transparent text-[#e6edf3]'
    }`}>
      {/* High-End Reload & Startup Splash Animation */}
      <AppReloadSplash isReady={isInitialBootReady} theme={theme} />
      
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
          onRequestNotifications={handleRequestNotifications}
          notificationPermission={notificationPermission}
        />
      )}

      {/* Main Multi-Page View Routing */}
      <main className="flex-1 w-full max-w-full flex flex-col min-h-0 overflow-x-hidden">
        <Routes>
          {/* Login Route - If already authenticated, redirect immediately to their dashboard */}
          <Route
            path="/login"
            element={
              currentUser ? (
                <Navigate to={returnToEnquiry || returnToAccounts || getDashboardPathForUser(currentUser)} replace />
              ) : (
                <LoginScreen
                  designers={designers}
                  managers={managers}
                  accountsStaff={accountsStaff}
                  employees={employees}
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
                  employees={employees}
                  allEmployees={allEmployees}
                  tasks={tasks}
                  taskTransfers={taskTransfers}
                  onOpenTaskModal={handleOpenTaskModal}
                  onOpenAddDesignerModal={() => handleOpenAddDesignerModal('designer')}
                  onOpenEditDesignerModal={(designer) => setEditDesigner(designer)}
                  onOpenEditManagerModal={(manager) => setEditManager(manager)}
                  selectedDate={selectedDate}
                  setSelectedDate={setSelectedDate}
                  theme={theme}
                  onUpdateTaskStatus={handleUpdateTaskStatus}
                  onReopenTask={handleReopenTask}
                  onDeleteTask={handleDeleteTask}
                  onRespondTransfer={handleRespondTransfer}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  canUndo={undoStack.length > 0}
                  canRedo={redoStack.length > 0}
                  onOpenHistory={() => setIsHistoryOpen(true)}
                  historyCount={undoStack.length + redoStack.length}
                  pushUndoAction={pushUndoAction}
                  onExportCsv={handleExportCsv}
                />
              ) : (
                <Navigate to={getDashboardPathForUser(currentUser)} replace />
              )
            }
          />

          {/* Corporate Users & Staff Directory Route */}
          <Route
            path="/users"
            element={
              !currentUser ? (
                <Navigate to="/login" replace />
              ) : (currentUser.role === 'director' || currentUser.role === 'manager' || currentUser.role === 'management' || currentUser.role === 'developer') && !isAjeeshUser(currentUser) && !isSreejaUser(currentUser) ? (
                <UsersPage
                  currentUser={currentUser}
                  designers={designers}
                  managers={managers}
                  employees={employees}
                  allEmployees={allEmployees}
                  tasks={tasks}
                  theme={theme}
                  onOpenAddDesignerModal={() => handleOpenAddDesignerModal('designer')}
                  onOpenEditDesignerModal={(designer) => setEditDesigner(designer)}
                  onOpenEditManagerModal={(manager) => setEditManager(manager)}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  canUndo={undoStack.length > 0}
                  canRedo={redoStack.length > 0}
                  pushUndoAction={pushUndoAction}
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
              ) : (currentUser.role === 'manager' || currentUser.role === 'management' || currentUser.role === 'developer' || currentUser.role === 'director' || currentUser.role === 'admin') && !isAccountsUser(currentUser) && !isSourcingUser(currentUser) ? (
                <ManagerDashboard
                  currentUser={currentUser}
                  designers={designers}
                  managers={managers}
                  tasks={tasks}
                  taskTransfers={taskTransfers}
                  onOpenTaskModal={handleOpenTaskModal}
                  onOpenAddDesignerModal={() => handleOpenAddDesignerModal('designer')}
                  onOpenEditDesignerModal={(designer) => setEditDesigner(designer)}
                  onOpenEditManagerModal={(manager) => setEditManager(manager)}
                  onDeleteTask={handleDeleteTask}
                  selectedDate={selectedDate}
                  setSelectedDate={setSelectedDate}
                  theme={theme}
                  onUpdateTaskStatus={handleUpdateTaskStatus}
                  onReopenTask={handleReopenTask}
                  onRespondTransfer={handleRespondTransfer}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  canUndo={undoStack.length > 0}
                  canRedo={redoStack.length > 0}
                  onOpenHistory={() => setIsHistoryOpen(true)}
                  historyCount={undoStack.length + redoStack.length}
                  pushUndoAction={pushUndoAction}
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
              ) : currentUser.role === 'employee' ? (
                <Navigate to="/workstation" replace />
              ) : (isAccountsUser(currentUser) || isSourcingUser(currentUser)) ? (
                <Navigate to={getDashboardPathForUser(currentUser)} replace />
              ) : (
                <DesignerPopup
                  designer={currentUser}
                  currentUser={currentUser}
                  designers={designers}
                  allEmployees={allEmployees}
                  tasks={tasks}
                  taskTransfers={taskTransfers}
                  onUpdateTaskStatus={handleUpdateTaskStatus}
                  onReopenTask={handleReopenTask}
                  onDeleteTask={handleDeleteTask}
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
                  pushUndoAction={pushUndoAction}
                />
              )
            }
          />

          {/* Shahana Jabbar Dedicated Signage Overview Route */}
          <Route
            path="/signage-overview"
            element={
              !currentUser ? (
                <Navigate to="/login" replace />
              ) : (Number(currentUser.id) === 10 || (currentUser.name || '').trim().toLowerCase().includes('shahana')) ? (
                <ShahanaSignageHub
                  standalonePage={true}
                  designer={currentUser}
                  designers={designers}
                  tasks={tasks}
                  theme={theme}
                  onOpenTaskModal={handleOpenTaskModal}
                  onViewTaskDetails={(t) => setSelectedGlobalTaskDetails(t)}
                  onReopenTask={handleReopenTask}
                />
              ) : (
                <Navigate to={getDashboardPathForUser(currentUser)} replace />
              )
            }
          />

          {/* Employee Workstation Route */}
          <Route
            path="/workstation"
            element={
              !currentUser ? (
                <Navigate to="/login" replace />
              ) : (
                <EmployeeWorkstation
                  currentUser={currentUser}
                  theme={theme}
                  onOpenTaskModal={handleOpenTaskModal}
                />
              )
            }
          />

          {/* Company Schedule & Calendar Route */}
          <Route
            path="/schedule"
            element={
              !currentUser ? (
                <Navigate to="/login" replace />
              ) : !isSreejaUser(currentUser) ? (
                <SchedulePage
                  currentUser={currentUser}
                  theme={theme}
                  onOpenTaskModal={handleOpenTaskModal}
                />
              ) : (
                <Navigate to={getDashboardPathForUser(currentUser)} replace />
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
                  accountsStaff={accountsStaff}
                  employees={employees}
                  allEmployees={allEmployees}
                  tasks={tasks}
                  onRefreshUsers={fetchUsers}
                  onOpenEditDesignerModal={(designer) => setEditDesigner(designer)}
                  onOpenEditManagerModal={(manager) => setEditManager(manager)}
                  onOpenAddDesignerModal={() => handleOpenAddDesignerModal('designer')}
                  onDeleteTask={handleDeleteTask}
                  theme={theme}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  canUndo={undoStack.length > 0}
                  canRedo={redoStack.length > 0}
                  onOpenHistory={() => setIsHistoryOpen(true)}
                  historyCount={undoStack.length + redoStack.length}
                  pushUndoAction={pushUndoAction}
                />
              ) : (
                <Navigate to={getDashboardPathForUser(currentUser)} replace />
              )
            }
          />

          {/* Executive & Operations Management Section Multi-Page Routes */}
          <Route
            path="/management/*"
            element={
              !currentUser ? (
                <Navigate to="/login" replace />
              ) : (currentUser.role === 'director' || currentUser.role === 'developer' || currentUser.role === 'management' || currentUser.role === 'manager') && !isSourcingUser(currentUser) && !isSreejaUser(currentUser) ? (
                <ManagementDashboard
                  currentUser={currentUser}
                  designers={designers}
                  managers={managers}
                  director={director}
                  tasks={tasks}
                  taskTransfers={taskTransfers}
                  onOpenTaskModal={handleOpenTaskModal}
                  onDeleteTask={handleDeleteTask}
                  onUpdateTaskStatus={handleUpdateTaskStatus}
                  onReopenTask={handleReopenTask}
                  onOpenAddDesignerModal={() => handleOpenAddDesignerModal('management')}
                  onOpenEditDesignerModal={(designer) => setEditDesigner(designer)}
                  onOpenEditManagerModal={(manager) => setEditManager(manager)}
                  theme={theme}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  canUndo={undoStack.length > 0}
                  canRedo={redoStack.length > 0}
                  onOpenHistory={() => setIsHistoryOpen(true)}
                  historyCount={undoStack.length + redoStack.length}
                  pushUndoAction={pushUndoAction}
                />
              ) : (
                <Navigate to={getDashboardPathForUser(currentUser)} replace />
              )
            }
          />

          {/* Material Sourcing & Fleet Logistics Multi-Page Routes */}
          <Route
            path="/sourcing/*"
            element={
              !currentUser ? (
                <Navigate to="/login" replace />
              ) : (currentUser.role === 'director' || currentUser.role === 'developer' || currentUser.role === 'management' || currentUser.role === 'manager' || isSourcingUser(currentUser)) && !isSreejaUser(currentUser) ? (
                <MaterialSourcingDashboard
                  currentUser={currentUser}
                  theme={theme}
                />
              ) : (
                <Navigate to={getDashboardPathForUser(currentUser)} replace />
              )
            }
          />

          {/* Accounts & Finance ERP Multi-Page Routes */}
          <Route
            path="/accounts/*"
            element={
              !currentUser ? (
                <Navigate to="/login" state={{ accountsReturnPath: location.pathname + location.search }} replace />
              ) : (currentUser.role === 'accounts' || currentUser.role === 'accountant' || currentUser.role === 'director' || currentUser.role === 'developer' || currentUser.role === 'manager' || currentUser.role === 'management') ? (
                <AccountsDashboard
                  currentUser={currentUser}
                  theme={theme}
                  designers={designers}
                  managers={managers}
                  accountsStaff={accountsStaff}
                  director={director}
                  onOpenTaskModal={handleOpenTaskModal}
                  onOpenAddDesignerModal={() => handleOpenAddDesignerModal('accounts')}
                  onOpenEditDesignerModal={(designer) => setEditDesigner(designer)}
                  onOpenEditManagerModal={(manager) => setEditManager(manager)}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  canUndo={undoStack.length > 0}
                  canRedo={redoStack.length > 0}
                  onOpenHistory={() => setIsHistoryOpen(true)}
                  historyCount={undoStack.length + redoStack.length}
                  pushUndoAction={pushUndoAction}
                />
              ) : (
                <Navigate to={getDashboardPathForUser(currentUser)} replace />
              )
            }
          />

          {/* Complaints Register & Service Resolution Route */}
          <Route
            path="/complaints/*"
            element={
              !currentUser ? (
                <Navigate to="/login" replace />
              ) : isComplaintsAllowedUser(currentUser) ? (
                <ComplaintsRegister
                  currentUser={currentUser}
                  theme={theme}
                  onOpenTaskModal={handleOpenTaskModal}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  canUndo={undoStack.length > 0}
                  canRedo={redoStack.length > 0}
                  pushUndoAction={pushUndoAction}
                />
              ) : (
                <Navigate to={getDashboardPathForUser(currentUser)} replace />
              )
            }
          />

          {/* Enquiry Register & Connected Workflow Hub Route */}
          <Route
            path="/enquiries/*"
            element={
              !currentUser ? (
                <Navigate to="/login" state={{ enquirySearch: location.search }} replace />
              ) : currentUser.role !== 'employee' && !isSreejaUser(currentUser) ? (
                <EnquiryRegister
                  currentUser={currentUser}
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
          tasks={tasks}
          designers={designers}
          managers={managers}
          accountsStaff={accountsStaff}
          employees={employees}
          allEmployees={allEmployees}
          initialDesignerId={taskModalDesignerId}
          initialDate={taskModalInitialDate}
          editingTask={editingTask}
          currentUser={currentUser}
          isManagementOnly={taskModalMode === 'management' || location.pathname.startsWith('/management')}
          mode={taskModalMode}
          initialMode={taskModalMode}
          onClose={() => {
            setIsTaskModalOpen(false);
            setTaskModalDesignerId(null);
            setEditingTask(null);
            setTaskModalMode(null);
            setTaskModalInitialDate(null);
          }}
          onMinimize={() => handleMinimizeModal('task', editingTask ? `Edit: ${editingTask.title}` : (taskModalMode === 'management' || location.pathname.startsWith('/management')) ? 'Assign Directive Draft' : 'Assign Task Draft', { designerId: taskModalDesignerId, editingTask, mode: taskModalMode, initialDate: taskModalInitialDate })}
          onSubmit={handleSaveTask}
          theme={theme}
        />
      )}

      {isAddDesignerModalOpen && (
        <AddDesignerModal
          initialAccountRole={addDesignerInitialRole}
          onClose={() => setIsAddDesignerModalOpen(false)}
          onMinimize={() => handleMinimizeModal('addDesigner', addDesignerInitialRole === 'management' ? 'Add Management Profile' : 'Add Designer Form')}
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
          onOpenDailyReportModal={(mode = 'daily-report') => {
            setDailyReportInitialMode(mode);
            setIsDailyReportModalOpen(true);
          }}
          onOpenIpSecurityModal={() => setIsIpSecurityModalOpen(true)}
          onOpenAddDesignerModal={(role = 'designer') => handleOpenAddDesignerModal(role)}
          onExportCsv={handleExportCsv}
          onSelectTask={(task) => {
            setSelectedGlobalTaskDetails(task);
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

      {/* Universal Design Time Tracker Daily Report Modal */}
      {isDailyReportModalOpen && (
        <DesignTimeTrackerDailyReportModal
          isOpen={isDailyReportModalOpen}
          onClose={() => setIsDailyReportModalOpen(false)}
          tasks={tasks}
          designers={designers}
          managers={managers}
          theme={theme}
          onSelectTask={(task) => setSelectedGlobalTaskDetails(task)}
          initialReportMode={dailyReportInitialMode}
          initialDesignerId="all"
          initialDateScope="today"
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

      {/* Universal Task Details Modal Overlay (From Search Bar / Command Palette / Global Notifications / Reports) */}
      {selectedGlobalTaskDetails && (
        <TaskDetailsModal
          task={tasks.find((t) => t.id === selectedGlobalTaskDetails.id) || selectedGlobalTaskDetails}
          currentUser={currentUser}
          onRespondTransfer={handleRespondTransfer}
          onClose={() => setSelectedGlobalTaskDetails(null)}
          onUpdateTaskStatus={handleUpdateTaskStatus}
          onReopenTask={handleReopenTask}
          onDeleteTask={handleDeleteTask}
          onEditTask={(task) => {
            setSelectedGlobalTaskDetails(null);
            handleOpenTaskModal(task?.user_id, task);
          }}
          theme={theme}
        />
      )}

      {/* WhatsApp-Style System & In-App Pop-up Notification Banner */}
      {notificationPopup && (
        <NotificationBannerPopup
          notification={notificationPopup}
          theme={theme}
          onDismiss={() => setNotificationPopup(null)}
          onClick={() => {
            const task = notificationPopup.task;
            setNotificationPopup(null);
            if (currentUser?.role === 'designer') {
              navigate('/designer');
            } else if (task) {
              setSelectedGlobalTaskDetails(task);
            }
          }}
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
              class="px-2.5 py-1 btn-premium-primary text-white text-xs font-extrabold rounded-xl shadow transition active:scale-95 flex items-center space-x-1"
            >
              <RotateCcw class="w-3.5 h-3.5 shrink-0" />
              <span>Undo</span>
            </button>
          )}
        </div>
      )}

      {/* Professional In-App Workstation Session Terminated Security Modal */}
      {forceLogoutNotice && typeof document !== 'undefined' && createPortal(
        <div class="fixed inset-0 z-[200] flex items-center justify-center p-4 modal-backdrop-overlay animate-backdrop-fade">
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
                class="w-full mt-5 py-2.5 px-4 rounded-xl text-xs font-extrabold text-white btn-premium-primary shadow-md active:scale-95 transition cursor-pointer"
                autoFocus
              >
                Acknowledge & Sign In
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}
