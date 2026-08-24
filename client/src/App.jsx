import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { io } from 'socket.io-client';
import Navbar from './components/Navbar';
import LoginScreen from './components/LoginScreen';
import ManagerDashboard from './components/ManagerDashboard';
import DesignerPopup from './components/DesignerPopup';
import DeveloperPortal from './components/DeveloperPortal';
import TaskModal from './components/TaskModal';
import AddDesignerModal from './components/AddDesignerModal';
import EditDesignerModal from './components/EditDesignerModal';
import EditManagerModal from './components/EditManagerModal';
import ChangePasswordModal from './components/ChangePasswordModal';
import ReportModal from './components/ReportModal';
import StartupGuideModal from './components/StartupGuideModal';
import FloatingDock from './components/FloatingDock';

const SOCKET_URL = window.location.origin.includes('localhost:3000') 
  ? 'http://localhost:5050' 
  : window.location.origin;

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();

  const urlParams = new URLSearchParams(window.location.search);
  const paramUserId = urlParams.get('userId') ? Number(urlParams.get('userId')) : null;
  const paramRole = urlParams.get('role');

  // Persistent User Session
  const [currentUser, setCurrentUser] = useState(() => {
    const saved = localStorage.getItem('designer_task_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved user:', e);
      }
    }
    if (paramRole === 'designer' && paramUserId) {
      return { id: paramUserId, name: `Designer #${paramUserId}`, role: 'designer' };
    }
    if (paramRole === 'manager') {
      return { id: 1, name: 'Anjali Sharma', role: 'manager', specialization: 'Front Office Manager 1' };
    }
    if (paramRole === 'developer') {
      return { id: 999, name: 'M S Arjun', role: 'developer', specialization: 'Developer' };
    }
    return null;
  });

  // Light Mode is Default
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');

  const [designers, setDesigners] = useState([]);
  const [managers, setManagers] = useState([]);
  const [developer, setDeveloper] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  // Modal States
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskModalDesignerId, setTaskModalDesignerId] = useState(null);
  const [isAddDesignerModalOpen, setIsAddDesignerModalOpen] = useState(false);
  const [editDesigner, setEditDesigner] = useState(null);
  const [editManager, setEditManager] = useState(null);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isStartupGuideOpen, setIsStartupGuideOpen] = useState(false);
  const [reportTask, setReportTask] = useState(null);

  // Minimized Floating Items Array
  const [minimizedItems, setMinimizedItems] = useState([]);

  // Alert State for Mid-Day Task Push
  const [newMiddayTaskAlert, setNewMiddayTaskAlert] = useState(false);

  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    localStorage.setItem('theme', nextTheme);
  };

  // Sync theme class to document body
  useEffect(() => {
    document.body.classList.remove('theme-light', 'theme-dark');
    document.body.classList.add(`theme-${theme}`);
    if (theme === 'light') {
      document.body.style.backgroundColor = '#f8fafc';
      document.body.style.color = '#0f172a';
    } else {
      document.body.style.backgroundColor = '#0d1117';
      document.body.style.color = '#e6edf3';
    }
  }, [theme]);

  // Fetch Users (Designers, Managers, Developer)
  const fetchUsers = async () => {
    try {
      const res = await fetch('/api/users');
      const data = await res.json();
      const designerList = data.filter((u) => u.role === 'designer');
      const managerList = data.filter((u) => u.role === 'manager');
      const dev = data.find((u) => u.role === 'developer');
      
      setDesigners(designerList);
      setManagers(managerList);
      if (dev) setDeveloper(dev);

      if (currentUser) {
        const match = data.find(u => u.id === currentUser.id || (currentUser.role === 'developer' && u.role === 'developer'));
        if (match) {
          const updated = { 
            ...currentUser, 
            id: match.id, 
            name: match.name, 
            email: match.email || 'arjunmstdpa@gmail.com' 
          };
          if (updated.email !== currentUser.email || updated.name !== currentUser.name || updated.id !== currentUser.id) {
            setCurrentUser(updated);
            localStorage.setItem('designer_task_user', JSON.stringify(updated));
          }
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

  useEffect(() => {
    fetchUsers();
    fetchTasks();
  }, []);

  // Socket.io Real-Time Synchronization
  useEffect(() => {
    const socket = io(SOCKET_URL);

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

    return () => {
      socket.disconnect();
    };
  }, [currentUser]);

  // Minimize Modal Handler
  const handleMinimizeModal = (type, title, payload = null) => {
    const id = `${type}-${Date.now()}`;
    setMinimizedItems((prev) => [...prev.filter((item) => item.type !== type), { id, type, title, payload }]);
    if (type === 'task') setIsTaskModalOpen(false);
    if (type === 'addDesigner') setIsAddDesignerModalOpen(false);
    if (type === 'editDesigner') setEditDesigner(null);
    if (type === 'editManager') setEditManager(null);
    if (type === 'changePassword') setIsChangePasswordOpen(false);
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
    if (item.type === 'startup') setIsStartupGuideOpen(true);
    if (item.type === 'report') setReportTask(item.payload?.task || null);
  };

  const handleCloseMinimizedItem = (id) => {
    setMinimizedItems((prev) => prev.filter((item) => item.id !== id));
  };

  // Handlers
  const handleLogin = (user) => {
    setCurrentUser(user);
    localStorage.setItem('designer_task_user', JSON.stringify(user));
    if (user.role === 'manager') navigate('/dashboard');
    else if (user.role === 'developer') navigate('/developer');
    else navigate('/designer');
  };

  const handleLogout = () => {
    localStorage.removeItem('designer_task_user');
    setCurrentUser(null);
    navigate('/login');
  };

  const handleCreateTask = async (taskData) => {
    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(taskData),
      });
      if (res.ok) {
        setIsTaskModalOpen(false);
        setTaskModalDesignerId(null);
        fetchTasks();
      }
    } catch (err) {
      console.error('Failed to create task:', err);
    }
  };

  const handleUpdateTaskStatus = async (taskId, status, reason = null) => {
    try {
      const res = await fetch(`/api/tasks/${taskId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reason }),
      });
      if (res.ok) {
        setReportTask(null);
        fetchTasks();
      }
    } catch (err) {
      console.error('Failed to update task status:', err);
    }
  };

  const handleDeleteTask = async (taskId) => {
    if (!window.confirm('Are you sure you want to delete this task?')) return;
    try {
      await fetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
      fetchTasks();
    } catch (err) {
      console.error('Failed to delete task:', err);
    }
  };

  const handleAddDesigner = async (designerData) => {
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...designerData, role: 'designer' }),
      });
      if (res.ok) {
        setIsAddDesignerModalOpen(false);
        fetchUsers();
      }
    } catch (err) {
      console.error('Failed to add designer:', err);
    }
  };

  const handleEditUser = async (id, userData) => {
    try {
      const res = await fetch(`/api/users/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData),
      });
      if (res.ok) {
        setEditDesigner(null);
        setEditManager(null);
        fetchUsers();
      }
    } catch (err) {
      console.error('Failed to update user profile:', err);
    }
  };

  const handleDeleteDesigner = async (id) => {
    try {
      const res = await fetch(`/api/users/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setEditDesigner(null);
        fetchUsers();
        fetchTasks();
      }
    } catch (err) {
      console.error('Failed to delete designer profile:', err);
    }
  };

  return (
    <div class={`min-h-screen flex flex-col transition-colors duration-200 ${
      theme === 'light' ? 'bg-slate-50 text-slate-900' : 'bg-[#0d1117] text-[#e6edf3]'
    }`}>
      
      {/* Top Navbar */}
      {location.pathname !== '/login' && currentUser && (
        <Navbar
          currentUser={currentUser}
          onLogout={handleLogout}
          onOpenStartupGuide={() => setIsStartupGuideOpen(true)}
          onOpenEditManagerModal={(manager) => setEditManager(manager)}
          onOpenChangePasswordModal={() => setIsChangePasswordOpen(true)}
          theme={theme}
          toggleTheme={toggleTheme}
        />
      )}

      {/* Main Multi-Page View Routing */}
      <main class="flex-1">
        <Routes>
          <Route
            path="/login"
            element={
              <LoginScreen
                designers={designers}
                managers={managers}
                developer={developer}
                onLogin={handleLogin}
                theme={theme}
                toggleTheme={toggleTheme}
                onOpenStartupGuide={() => setIsStartupGuideOpen(true)}
              />
            }
          />

          <Route
            path="/dashboard"
            element={
              currentUser && (currentUser.role === 'manager' || currentUser.role === 'developer') ? (
                <ManagerDashboard
                  designers={designers}
                  tasks={tasks}
                  onOpenTaskModal={(designerId) => {
                    setTaskModalDesignerId(designerId || null);
                    setIsTaskModalOpen(true);
                  }}
                  onOpenAddDesignerModal={() => setIsAddDesignerModalOpen(true)}
                  onOpenEditDesignerModal={(designer) => setEditDesigner(designer)}
                  onDeleteTask={handleDeleteTask}
                  selectedDate={selectedDate}
                  setSelectedDate={setSelectedDate}
                  theme={theme}
                  onUpdateTaskStatus={handleUpdateTaskStatus}
                />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />

          <Route
            path="/designer"
            element={
              currentUser ? (
                <DesignerPopup
                  designer={currentUser}
                  tasks={tasks}
                  onUpdateTaskStatus={handleUpdateTaskStatus}
                  onOpenReportModal={(task) => setReportTask(task)}
                  newMiddayTaskAlert={newMiddayTaskAlert}
                  theme={theme}
                />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />

          <Route
            path="/developer"
            element={
              currentUser && (currentUser.role === 'developer' || currentUser.role === 'manager') ? (
                <DeveloperPortal
                  designers={designers}
                  managers={managers}
                  developer={developer}
                  tasks={tasks}
                  onOpenEditDesignerModal={(designer) => setEditDesigner(designer)}
                  onOpenEditManagerModal={(manager) => setEditManager(manager)}
                  onOpenAddDesignerModal={() => setIsAddDesignerModalOpen(true)}
                  theme={theme}
                />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />

          <Route
            path="*"
            element={
              !currentUser ? (
                <Navigate to="/login" replace />
              ) : currentUser.role === 'manager' ? (
                <Navigate to="/dashboard" replace />
              ) : currentUser.role === 'developer' ? (
                <Navigate to="/developer" replace />
              ) : (
                <Navigate to="/designer" replace />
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
          onClose={() => {
            setIsTaskModalOpen(false);
            setTaskModalDesignerId(null);
          }}
          onMinimize={() => handleMinimizeModal('task', 'Assign Task Draft', { designerId: taskModalDesignerId })}
          onSubmit={handleCreateTask}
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
          onDelete={handleDeleteDesigner}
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

    </div>
  );
}
