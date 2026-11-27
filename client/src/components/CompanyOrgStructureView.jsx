import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  Building2, Users, ShieldCheck, ChevronDown, ChevronRight, 
  Search, ArrowRight, UserCheck, Eye, Layers, ExternalLink, 
  Briefcase, Wrench, Truck, Palette, Sparkles, Filter, CheckCircle2,
  Edit2, Plus, Trash2, RotateCcw, RotateCw, Save, X, AlertTriangle, Check, User, UserPlus
} from 'lucide-react';
import { io } from 'socket.io-client';
import { COMPANY_ORGANIZATION, getEmployeeReportingManager } from '../utils/companyHierarchy';
import { recordSystemEdit } from '../utils/undoRedoHub';
import { useEscapeKey } from '../utils/escapeStack';

export default function CompanyOrgStructureView({
  allEmployees = [],
  currentUser,
  onOpenProfileModal,
  theme = 'light',
  pushUndoAction,
  onUndo,
  onRedo,
  canUndo,
  canRedo
}) {
  const isLight = theme === 'light';
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDivisionFilter, setSelectedDivisionFilter] = useState('all'); // 'all' | 'interior_exterior' | 'signage' | 'leadership'
  
  // Organization Structure State (loaded from backend SQLite, fallback to static)
  const [orgData, setOrgData] = useState(() => {
    return JSON.parse(JSON.stringify(COMPANY_ORGANIZATION));
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [isEditMode, setIsEditMode] = useState(false);
  const [subordinateModalSupervisor, setSubordinateModalSupervisor] = useState(null);

  // In-App Confirmation / Alert Dialog State (Replaces native browser window.confirm / window.alert)
  const [dialogState, setDialogState] = useState({
    isOpen: false,
    title: '',
    message: '',
    type: 'confirm', // 'confirm' | 'alert' | 'danger'
    confirmText: 'Confirm',
    cancelText: 'Cancel',
    onConfirm: null
  });

  const showConfirmDialog = ({ title = 'Confirm Action', message, confirmText = 'Confirm', cancelText = 'Cancel', type = 'confirm', onConfirm }) => {
    setDialogState({
      isOpen: true,
      title,
      message,
      type,
      confirmText,
      cancelText,
      onConfirm: async () => {
        setDialogState(prev => ({ ...prev, isOpen: false }));
        if (onConfirm) await onConfirm();
      }
    });
  };

  const showAlertDialog = ({ title = 'Notice', message, confirmText = 'OK', type = 'alert' }) => {
    setDialogState({
      isOpen: true,
      title,
      message,
      type,
      confirmText,
      cancelText: '',
      onConfirm: () => setDialogState(prev => ({ ...prev, isOpen: false }))
    });
  };

  // Dedicated Undo & Redo History for Organization Structure Edits (Persisted across page refresh)
  const ORG_UNDO_KEY = 'company_org_local_undo_stack';
  const ORG_REDO_KEY = 'company_org_local_redo_stack';

  const [localUndoStack, setLocalUndoStack] = useState(() => {
    try {
      const saved = sessionStorage.getItem(ORG_UNDO_KEY) || localStorage.getItem(ORG_UNDO_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [localRedoStack, setLocalRedoStack] = useState(() => {
    try {
      const saved = sessionStorage.getItem(ORG_REDO_KEY) || localStorage.getItem(ORG_REDO_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  // Sync local undo & redo stacks to persistent storage
  useEffect(() => {
    try {
      const serialized = JSON.stringify(localUndoStack);
      sessionStorage.setItem(ORG_UNDO_KEY, serialized);
      localStorage.setItem(ORG_UNDO_KEY, serialized);
    } catch (e) {}
  }, [localUndoStack]);

  useEffect(() => {
    try {
      const serialized = JSON.stringify(localRedoStack);
      sessionStorage.setItem(ORG_REDO_KEY, serialized);
      localStorage.setItem(ORG_REDO_KEY, serialized);
    } catch (e) {}
  }, [localRedoStack]);

  // Modal State for Editing / Adding Nodes
  const [activeEditModal, setActiveEditModal] = useState(null); 
  // activeEditModal shape: { type: 'board'|'directReport'|'operationalHead'|'divisionHead'|'branch'|'addDirectReport'|'addOperationalHead'|'addBranch', data: {...}, path: [...] }

  // Can the current user edit the structure? (Directors, Management, Admins, Developers)
  const canEdit = useMemo(() => {
    if (!currentUser) return true;
    const role = (currentUser.role || '').toLowerCase();
    return ['director', 'management', 'manager', 'developer', 'admin'].includes(role) || currentUser.is_admin;
  }, [currentUser]);

  // Fetch saved structure from server on mount
  useEffect(() => {
    let isMounted = true;
    const fetchOrgStructure = async () => {
      try {
        const res = await fetch('/api/org-structure');
        if (res.ok) {
          const data = await res.json();
          if (isMounted && data && data.board) {
            setOrgData(data);
            try {
              localStorage.setItem('company_org_structure_cache', JSON.stringify(data));
              sessionStorage.setItem('company_org_structure_cache', JSON.stringify(data));
            } catch (e) {}
          }
        }
      } catch (err) {
        console.warn('Could not fetch org structure from server, using default:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchOrgStructure();

    // Listen to local window events from global Undo/Redo
    const handleLocalUpdatedEvent = (e) => {
      if (e?.detail && e.detail.board) {
        setOrgData(e.detail);
      }
    };
    window.addEventListener('company_org_structure_updated', handleLocalUpdatedEvent);

    // Listen to real-time socket updates
    let socket = null;
    try {
      socket = io(window.location.origin);
      socket.on('org_structure_updated', (updatedData) => {
        if (updatedData && updatedData.board) {
          setOrgData(updatedData);
        }
      });
    } catch (e) {
      console.warn('Socket connection for org structure:', e);
    }

    return () => {
      isMounted = false;
      window.removeEventListener('company_org_structure_updated', handleLocalUpdatedEvent);
      if (socket) socket.disconnect();
    };
  }, []);

  // Save full structure to server
  const persistOrgData = async (newOrgData) => {
    setIsSaving(true);
    try {
      const res = await fetch('/api/org-structure', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: newOrgData,
          updated_by: currentUser?.name || 'Administrator'
        })
      });
      if (res.ok) {
        setOrgData(newOrgData);
        try {
          localStorage.setItem('company_org_structure_cache', JSON.stringify(newOrgData));
          sessionStorage.setItem('company_org_structure_cache', JSON.stringify(newOrgData));
        } catch (e) {}
        setSaveSuccessMsg('Changes saved and synchronized successfully!');
        setTimeout(() => setSaveSuccessMsg(''), 4000);
      } else {
        showAlertDialog({
          title: 'Save Failed',
          message: 'Failed to save organizational structure to server. Please try again.',
          type: 'danger'
        });
      }
    } catch (err) {
      console.error('Error saving org structure:', err);
      showAlertDialog({
        title: 'Network Error',
        message: 'Network error while saving organizational structure.',
        type: 'danger'
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Reset to default hierarchy
  const handleResetToDefault = async () => {
    showConfirmDialog({
      title: 'Reset Hierarchy to Default',
      message: 'Are you sure you want to reset the company hierarchy to the official factory default? Any custom positions will be replaced.',
      confirmText: 'Reset to Default',
      type: 'danger',
      onConfirm: async () => {
        const prevSnapshot = JSON.parse(JSON.stringify(orgData));
        setIsSaving(true);
        try {
          const res = await fetch('/api/org-structure/reset', { method: 'POST' });
          if (res.ok) {
            const json = await res.json();
            if (json.data) {
              const nextData = json.data;
              setLocalUndoStack(prev => [...prev, {
                prev: prevSnapshot,
                next: nextData,
                label: 'Reset company hierarchy to default'
              }]);
              setLocalRedoStack([]);

              recordSystemEdit({
                type: 'ORG_STRUCTURE_EDIT',
                prevData: prevSnapshot,
                newData: nextData,
                label: 'Reset Company Hierarchy to Default',
                undoLabel: 'Reverted hierarchy reset (restored custom positions)',
                redoLabel: 'Re-applied default company hierarchy',
                undo: async () => {
                  await persistOrgData(prevSnapshot);
                },
                redo: async () => {
                  await persistOrgData(nextData);
                }
              });

              setOrgData(nextData);
              setSaveSuccessMsg('Organization structure reset to default successfully! (Undo available)');
              setTimeout(() => setSaveSuccessMsg(''), 4000);
            }
          }
        } catch (err) {
          console.error('Error resetting org structure:', err);
          showAlertDialog({
            title: 'Reset Failed',
            message: 'Network error while resetting organizational hierarchy.',
            type: 'danger'
          });
        } finally {
          setIsSaving(false);
        }
      }
    });
  };

  // Local Undo / Redo Execution Handlers
  const handleLocalUndo = async () => {
    if (localUndoStack.length === 0) {
      if (onUndo && canUndo) onUndo();
      return;
    }
    const last = localUndoStack[localUndoStack.length - 1];
    setLocalUndoStack(prev => prev.slice(0, -1));
    setLocalRedoStack(prev => [...prev, last]);
    await persistOrgData(last.prev);
    setSaveSuccessMsg(`Undone: ${last.label || 'previous edit'}`);
    setTimeout(() => setSaveSuccessMsg(''), 4000);
  };

  const handleLocalRedo = async () => {
    if (localRedoStack.length === 0) {
      if (onRedo && canRedo) onRedo();
      return;
    }
    const nextItem = localRedoStack[localRedoStack.length - 1];
    setLocalRedoStack(prev => prev.slice(0, -1));
    setLocalUndoStack(prev => [...prev, nextItem]);
    await persistOrgData(nextItem.next);
    setSaveSuccessMsg(`Redone: ${nextItem.label || 'edit'}`);
    setTimeout(() => setSaveSuccessMsg(''), 4000);
  };

  // In-view Keyboard Shortcuts for Undo & Redo (Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z)
  useEffect(() => {
    const handleKey = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (e.shiftKey) {
          e.preventDefault();
          handleLocalRedo();
        } else {
          e.preventDefault();
          handleLocalUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleLocalRedo();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [localUndoStack, localRedoStack, canUndo, canRedo]);

  // Smart & reliable employee resolver from allEmployees list
  const findEmployee = (name) => {
    if (!name) return null;
    const cleanName = String(name).toLowerCase().trim();
    if (!cleanName) return null;

    // 1. Exact match (case-insensitive) - handles single-word names like "Ashik" accurately!
    const exact = allEmployees.find(e => (e.name || '').toLowerCase().trim() === cleanName);
    if (exact) return exact;

    // 2. Token match (e.g. "Joshy" matches "Joshy Vasu", "Binu" matches "Binu Ajith")
    const tokenMatch = allEmployees.find(e => {
      const parts = (e.name || '').toLowerCase().trim().split(/\s+/);
      return parts.includes(cleanName);
    });
    if (tokenMatch) return tokenMatch;

    // 3. First name match
    const firstName = cleanName.split(/\s+/)[0];
    const firstMatch = allEmployees.find(e => (e.name || '').toLowerCase().trim().startsWith(firstName + ' '));
    if (firstMatch) return firstMatch;

    // 4. Substring containment
    return allEmployees.find(e => {
      const eName = (e.name || '').toLowerCase().trim();
      return eName.includes(cleanName) || cleanName.includes(eName);
    });
  };

  // Open individual employee profile modal with seamless fallback
  const handleOpenEmployeeProfile = (name, fallbackDesignation = '', fallbackDept = '') => {
    if (!name) return;
    const clean = String(name).trim();
    if (!clean) return;

    let emp = findEmployee(clean);
    if (!emp) {
      emp = {
        id: `staff_${encodeURIComponent(clean.toLowerCase().replace(/\s+/g, '_'))}`,
        name: clean,
        role: 'employee',
        department: fallbackDept || 'Operations',
        designation: fallbackDesignation || 'Staff Member',
        email: `${clean.toLowerCase().replace(/[^a-z0-9]/g, '')}@company.com`,
        phone: '',
        isSynthesized: true
      };
    }

    if (onOpenProfileModal) {
      onOpenProfileModal(emp);
    }
  };

  // Search filter check
  const isMatch = (text) => {
    if (!searchQuery.trim()) return true;
    return (text || '').toLowerCase().includes(searchQuery.toLowerCase().trim());
  };

  // Highlight check
  const isHighlighted = (name, role, designation) => {
    if (!searchQuery.trim()) return false;
    const q = searchQuery.toLowerCase().trim();
    return (
      (name || '').toLowerCase().includes(q) ||
      (role || '').toLowerCase().includes(q) ||
      (designation || '').toLowerCase().includes(q)
    );
  };

  // Get all direct subordinates for any executive or supervisor node
  const getSubordinatesForExec = (exec) => {
    const list = [];
    const addedNames = new Set();

    // 1. From orgData (team or subordinates array)
    const inOrg = [...(exec.team || []), ...(exec.subordinates || [])];
    inOrg.forEach((item) => {
      const sName = typeof item === 'string' ? item.trim() : (item.name || '').trim();
      if (sName && !addedNames.has(sName.toLowerCase())) {
        addedNames.add(sName.toLowerCase());
        const emp = findEmployee(sName);
        list.push({
          id: (typeof item === 'object' && item.id) || emp?.id || null,
          name: sName,
          designation: (typeof item === 'object' && item.designation) || emp?.specialization || 'Team Member',
          role: (typeof item === 'object' && item.role) || emp?.role || 'employee',
          department: emp?.department || exec.department
        });
      }
    });

    // 2. From allEmployees where reports_to_id matches this supervisor
    const execUser = allEmployees.find(e => 
      (e.name || '').toLowerCase() === (exec.name || '').toLowerCase() ||
      (exec.id === 'ai_tech' && (e.name || '').toLowerCase().includes('arjun')) ||
      (exec.id === 'sales_marketing' && (e.name || '').toLowerCase().includes('manu')) ||
      (exec.id === 'gm' && (e.name || '').toLowerCase().includes('anish'))
    );

    if (execUser) {
      allEmployees.forEach(e => {
        if (Number(e.reports_to_id) === Number(execUser.id) && !addedNames.has((e.name || '').toLowerCase())) {
          addedNames.add((e.name || '').toLowerCase());
          list.push({
            id: e.id,
            name: e.name,
            designation: e.specialization || e.role || 'Team Member',
            role: e.role,
            department: e.department || exec.department
          });
        }
      });
    }

    return list;
  };

  // Open modal to add an employee under a specific supervisor
  const openAddSubordinateModal = (supervisorNode) => {
    setSubordinateModalSupervisor(supervisorNode);
  };

  // Handle saving a new subordinate under a supervisor
  const handleSaveSubordinate = async (supervisorNode, subData) => {
    try {
      const prevSnapshot = JSON.parse(JSON.stringify(orgData));
      const next = JSON.parse(JSON.stringify(orgData));

      // Find supervisor in board.directReports or operationalHeads
      let targetNode = next.board?.directReports?.find(dr => dr.id === supervisorNode.id);
      if (!targetNode && next.operationalHeads) {
        targetNode = next.operationalHeads.find(h => h.id === supervisorNode.id);
      }
      if (!targetNode) return;

      if (!Array.isArray(targetNode.team)) {
        targetNode.team = [];
      }

      // Resolve supervisor user ID
      const supUser = allEmployees.find(e => 
        (e.name || '').toLowerCase() === (supervisorNode.name || '').toLowerCase() ||
        (supervisorNode.id === 'ai_tech' && (e.name || '').toLowerCase().includes('arjun')) ||
        (supervisorNode.id === 'sales_marketing' && (e.name || '').toLowerCase().includes('manu')) ||
        (supervisorNode.id === 'gm' && (e.name || '').toLowerCase().includes('anish'))
      );
      const supUserId = supUser ? supUser.id : (supervisorNode.id === 'ai_tech' ? 18 : supervisorNode.id === 'sales_marketing' ? 27 : 25);

      let savedSubordinate = null;

      if (subData.mode === 'existing' && subData.existingEmployee) {
        const emp = subData.existingEmployee;
        // Update user's reports_to_id on backend
        await fetch(`/api/users/${emp.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: emp.name,
            role: emp.role,
            specialization: subData.designation || emp.specialization,
            reports_to_id: supUserId
          })
        });
        savedSubordinate = {
          id: emp.id,
          name: emp.name,
          designation: subData.designation || emp.specialization || 'Team Member',
          role: emp.role
        };
      } else if (subData.mode === 'new') {
        // Register brand new employee on backend
        const res = await fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: subData.name.trim(),
            role: subData.role || 'employee',
            specialization: subData.designation.trim() || 'Staff',
            department: supervisorNode.department || 'Engineering & Technology',
            email: subData.email ? subData.email.trim() : '',
            reports_to_id: supUserId
          })
        });
        if (res.ok) {
          const created = await res.json();
          savedSubordinate = {
            id: created.id,
            name: created.name,
            designation: created.specialization,
            role: created.role
          };
        }
      }

      if (savedSubordinate) {
        // Avoid duplicate
        if (!targetNode.team.some(m => (typeof m === 'string' ? m : m.name).toLowerCase() === savedSubordinate.name.toLowerCase())) {
          targetNode.team.push(savedSubordinate);
        }

        const label = `Added "${savedSubordinate.name}" under ${supervisorNode.name} (${supervisorNode.title})`;
        setLocalUndoStack(prev => [...prev, { prev: prevSnapshot, next, label }]);
        setLocalRedoStack([]);

        recordSystemEdit({
          type: 'ORG_STRUCTURE_EDIT',
          prevData: prevSnapshot,
          newData: next,
          label,
          undoLabel: `Reverted adding "${savedSubordinate.name}" under ${supervisorNode.name}`,
          redoLabel: `Re-added "${savedSubordinate.name}" under ${supervisorNode.name}`,
          undo: async () => { await persistOrgData(prevSnapshot); },
          redo: async () => { await persistOrgData(next); }
        });

        await persistOrgData(next);
        setSubordinateModalSupervisor(null);
        setSaveSuccessMsg(`Added "${savedSubordinate.name}" under ${supervisorNode.name} successfully! Reporting order active.`);
        setTimeout(() => setSaveSuccessMsg(''), 5000);
      }
    } catch (err) {
      console.error('Failed to add subordinate:', err);
      showAlertDialog({
        title: 'Error',
        message: 'Failed to add subordinate. Please check network connection and try again.',
        type: 'danger'
      });
    }
  };

  // Remove subordinate from supervisor
  const handleRemoveSubordinate = async (supervisorNode, sub) => {
    const subName = typeof sub === 'string' ? sub : sub.name;
    showConfirmDialog({
      title: 'Remove Subordinate',
      message: `Are you sure you want to remove "${subName}" from ${supervisorNode.name}'s direct team?`,
      confirmText: 'Remove from Team',
      type: 'danger',
      onConfirm: async () => {
        try {
          const prevSnapshot = JSON.parse(JSON.stringify(orgData));
          const next = JSON.parse(JSON.stringify(orgData));

          let targetNode = next.board?.directReports?.find(dr => dr.id === supervisorNode.id);
          if (!targetNode && next.operationalHeads) {
            targetNode = next.operationalHeads.find(h => h.id === supervisorNode.id);
          }
          if (!targetNode) return;

          if (Array.isArray(targetNode.team)) {
            targetNode.team = targetNode.team.filter(m => (typeof m === 'string' ? m : m.name).toLowerCase() !== subName.toLowerCase());
          }
          if (Array.isArray(targetNode.subordinates)) {
            targetNode.subordinates = targetNode.subordinates.filter(m => (typeof m === 'string' ? m : m.name).toLowerCase() !== subName.toLowerCase());
          }

          // Reset reports_to_id on backend if found in allEmployees
          const foundEmp = allEmployees.find(e => (e.name || '').toLowerCase() === subName.toLowerCase());
          if (foundEmp?.id) {
            await fetch(`/api/users/${foundEmp.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: foundEmp.name,
                role: foundEmp.role,
                specialization: foundEmp.specialization,
                reports_to_id: null
              })
            });
          }

          await persistOrgData(next);
          setSaveSuccessMsg(`Removed "${subName}" from ${supervisorNode.name}'s direct team.`);
          setTimeout(() => setSaveSuccessMsg(''), 4000);
        } catch (err) {
          console.error('Failed to remove subordinate:', err);
          showAlertDialog({
            title: 'Error',
            message: 'Failed to remove subordinate. Please try again.',
            type: 'danger'
          });
        }
      }
    });
  };

  // Helper to open node editor
  const openEditModal = (e, type, data, path) => {
    if (e && e.stopPropagation) e.stopPropagation();
    setActiveEditModal({ type, data: JSON.parse(JSON.stringify(data)), path });
  };

  // Handle saving changes from the modal
  const handleSaveModal = (updatedNodeData) => {
    if (!activeEditModal) return;
    const { type, path, data } = activeEditModal;
    const prevSnapshot = JSON.parse(JSON.stringify(orgData));
    const next = JSON.parse(JSON.stringify(orgData));

    if (type === 'board') {
      next.board.leader = updatedNodeData.leader;
      next.board.title = updatedNodeData.title;
      next.board.designation = updatedNodeData.designation;
    } else if (type === 'directReport') {
      const idx = next.board.directReports.findIndex(r => r.id === activeEditModal.data.id);
      if (idx !== -1) {
        next.board.directReports[idx] = { ...next.board.directReports[idx], ...updatedNodeData };
      }
    } else if (type === 'addDirectReport') {
      const newId = 'dr_' + Date.now();
      next.board.directReports.push({
        id: newId,
        ...updatedNodeData
      });
    } else if (type === 'operationalHead') {
      const idx = next.operationalHeads.findIndex(h => h.id === activeEditModal.data.id);
      if (idx !== -1) {
        next.operationalHeads[idx] = { ...next.operationalHeads[idx], ...updatedNodeData };
      }
    } else if (type === 'addOperationalHead') {
      const newId = 'head_' + Date.now();
      next.operationalHeads.push({
        id: newId,
        ...updatedNodeData
      });
    } else if (type === 'divisionHead') {
      const divKey = path[0]; // 'interior_exterior' or 'signage'
      if (next.divisions[divKey]) {
        next.divisions[divKey].head = updatedNodeData.head;
        next.divisions[divKey].title = updatedNodeData.title;
        next.divisions[divKey].designation = updatedNodeData.designation;
      }
    } else if (type === 'branch') {
      const divKey = path[0];
      const branchId = activeEditModal.data.id;
      const bIdx = next.divisions[divKey]?.branches?.findIndex(b => b.id === branchId);
      if (bIdx !== -1 && bIdx !== undefined) {
        next.divisions[divKey].branches[bIdx] = { ...next.divisions[divKey].branches[bIdx], ...updatedNodeData };
      }
    } else if (type === 'addBranch') {
      const divKey = path[0];
      const newId = 'br_' + Date.now();
      if (!next.divisions[divKey].branches) next.divisions[divKey].branches = [];
      next.divisions[divKey].branches.push({
        id: newId,
        ...updatedNodeData
      });
    }

    const nodeTitle = updatedNodeData.title || updatedNodeData.name || updatedNodeData.head || 'Position';
    const actionDesc = type.startsWith('add') ? `Added "${nodeTitle}" to Structure` : `Updated "${nodeTitle}" in Structure`;

    setLocalUndoStack(prev => [...prev, {
      prev: prevSnapshot,
      next,
      label: actionDesc
    }]);
    setLocalRedoStack([]);

    recordSystemEdit({
      type: 'ORG_STRUCTURE_EDIT',
      prevData: prevSnapshot,
      newData: next,
      label: actionDesc,
      undoLabel: `Reverted "${nodeTitle}" structure changes`,
      redoLabel: `Re-applied "${nodeTitle}" structure changes`,
      undo: async () => {
        await persistOrgData(prevSnapshot);
      },
      redo: async () => {
        await persistOrgData(next);
      }
    });

    setActiveEditModal(null);
    persistOrgData(next);
  };

  // Handle deleting a node (direct report, operational head, or branch)
  const handleDeleteNode = () => {
    if (!activeEditModal) return;
    const { type, data, path } = activeEditModal;
    const nodeTitle = data.title || data.name || data.head || 'Position';
    
    showConfirmDialog({
      title: 'Remove Position from Hierarchy',
      message: `Are you sure you want to remove "${nodeTitle}" from the organization structure?`,
      confirmText: 'Remove Position',
      type: 'danger',
      onConfirm: async () => {
        const prevSnapshot = JSON.parse(JSON.stringify(orgData));
        const next = JSON.parse(JSON.stringify(orgData));

        if (type === 'directReport') {
          next.board.directReports = next.board.directReports.filter(r => r.id !== data.id);
        } else if (type === 'operationalHead') {
          next.operationalHeads = next.operationalHeads.filter(h => h.id !== data.id);
        } else if (type === 'branch') {
          const divKey = path[0];
          if (next.divisions[divKey]?.branches) {
            next.divisions[divKey].branches = next.divisions[divKey].branches.filter(b => b.id !== data.id);
          }
        }

        const actionDesc = `Removed "${nodeTitle}" from Structure`;

        setLocalUndoStack(prev => [...prev, {
          prev: prevSnapshot,
          next,
          label: actionDesc
        }]);
        setLocalRedoStack([]);

        recordSystemEdit({
          type: 'ORG_STRUCTURE_EDIT',
          prevData: prevSnapshot,
          newData: next,
          label: actionDesc,
          undoLabel: `Restored "${nodeTitle}" to Structure`,
          redoLabel: `Re-removed "${nodeTitle}" from Structure`,
          undo: async () => {
            await persistOrgData(prevSnapshot);
          },
          redo: async () => {
            await persistOrgData(next);
          }
        });

        setActiveEditModal(null);
        persistOrgData(next);
      }
    });
  };

  const board = orgData.board || { directReports: [] };
  const operationalHeads = orgData.operationalHeads || [];
  const divisions = orgData.divisions || {};
  const intExtDiv = divisions.interior_exterior || { branches: [] };
  const sigDiv = divisions.signage || { branches: [] };

  return (
    <div className="w-full space-y-6">
      {/* Top Header & Search Controls */}
      <div className={`p-5 rounded-2xl border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 ${
        isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d] shadow-md'
      }`}>
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
              <Building2 className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-heading font-black tracking-tight text-slate-900 dark:text-white">
                  Company Organizational Structure & Reporting Order
                </h2>
                {isEditMode && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-slate-950 uppercase tracking-wider animate-pulse">
                    Edit Mode Active
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Official INTER EXT PVT LTD reporting lines, managerial hierarchy & supervisory order
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons, Filter Controls & Search */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Universal Hierarchy Undo & Redo Pill */}
          {canEdit && (
            <div className={`flex items-center space-x-1 p-1 rounded-xl border ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
            }`}>
              <button
                type="button"
                onClick={handleLocalUndo}
                disabled={localUndoStack.length === 0 && !canUndo}
                className={`p-1.5 sm:px-2.5 rounded-lg text-xs font-bold transition flex items-center space-x-1 ${
                  localUndoStack.length > 0 || canUndo
                    ? 'text-amber-600 dark:text-amber-400 hover:bg-amber-500/15 active:scale-95 cursor-pointer'
                    : 'text-slate-400 opacity-40 cursor-not-allowed'
                }`}
                title="Undo hierarchy change (Ctrl + Z)"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Undo</span>
              </button>

              <button
                type="button"
                onClick={handleLocalRedo}
                disabled={localRedoStack.length === 0 && !canRedo}
                className={`p-1.5 sm:px-2.5 rounded-lg text-xs font-bold transition flex items-center space-x-1 ${
                  localRedoStack.length > 0 || canRedo
                    ? 'text-orange-600 dark:text-orange-400 hover:bg-orange-500/15 active:scale-95 cursor-pointer'
                    : 'text-slate-400 opacity-40 cursor-not-allowed'
                }`}
                title="Redo hierarchy change (Ctrl + Y)"
              >
                <RotateCw className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Redo</span>
              </button>
            </div>
          )}

          {/* Edit Hierarchy Button (For management/directors/admins) */}
          {canEdit && (
            <button
              type="button"
              onClick={() => setIsEditMode(prev => !prev)}
              className={`flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition shadow-xs cursor-pointer ${
                isEditMode
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 ring-2 ring-amber-500'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950 hover:shadow'
              }`}
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>{isEditMode ? 'Close Edit Mode' : 'Edit Structure & Roles'}</span>
            </button>
          )}

          {/* Division Filter Pills */}
          <div className={`inline-flex items-center p-0.5 rounded-xl border ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
          }`}>
            <button
              type="button"
              onClick={() => setSelectedDivisionFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                selectedDivisionFilter === 'all'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All Structure
            </button>
            <button
              type="button"
              onClick={() => setSelectedDivisionFilter('interior_exterior')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                selectedDivisionFilter === 'interior_exterior'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Interior & Exterior
            </button>
            <button
              type="button"
              onClick={() => setSelectedDivisionFilter('signage')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                selectedDivisionFilter === 'signage'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Signage
            </button>
          </div>

          {/* Search Box */}
          <div className="relative min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search employee, role, trade..."
              className={`w-full pl-8 pr-7 py-2 rounded-xl text-xs font-semibold border transition focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                isLight 
                  ? 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400' 
                  : 'bg-[#0d1117] border-[#30363d] text-white placeholder:text-slate-500'
              }`}
            />
          </div>


        </div>
      </div>

      {/* Edit Mode Notification & Quick Tools Bar */}
      {isEditMode && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border-2 border-amber-500/40 text-amber-950 dark:text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm animate-fadeIn">
          <div className="flex items-center space-x-2.5">
            <Sparkles className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <p className="text-xs font-bold">
                <strong>Structure Editing Mode:</strong> Click any card or the <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-900 dark:text-amber-200 font-mono text-[11px]"><Edit2 className="w-3 h-3 inline mr-1" />Edit</span> button to modify employee names, job titles, or reporting lines.
              </p>
              <p className="text-[11px] text-amber-800/80 dark:text-amber-400/80 mt-0.5">
                All changes are automatically saved to the database and reflected in real-time across the company.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0 flex-wrap">
            <button
              type="button"
              onClick={handleLocalUndo}
              disabled={localUndoStack.length === 0 && !canUndo}
              className={`flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-bold transition shadow-xs ${
                localUndoStack.length > 0 || canUndo
                  ? 'bg-white dark:bg-[#161b22] text-amber-600 dark:text-amber-400 border border-amber-400 hover:bg-amber-500/10 cursor-pointer active:scale-95'
                  : 'bg-white/50 dark:bg-[#161b22]/50 text-slate-400 border border-slate-200 dark:border-slate-800 opacity-40 cursor-not-allowed'
              }`}
              title="Undo last hierarchy edit (Ctrl + Z)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={handleLocalRedo}
              disabled={localRedoStack.length === 0 && !canRedo}
              className={`flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-bold transition shadow-xs ${
                localRedoStack.length > 0 || canRedo
                  ? 'bg-white dark:bg-[#161b22] text-orange-600 dark:text-orange-400 border border-orange-400 hover:bg-orange-500/10 cursor-pointer active:scale-95'
                  : 'bg-white/50 dark:bg-[#161b22]/50 text-slate-400 border border-slate-200 dark:border-slate-800 opacity-40 cursor-not-allowed'
              }`}
              title="Redo undone hierarchy edit (Ctrl + Y)"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Redo</span>
            </button>
            <button
              type="button"
              onClick={handleResetToDefault}
              disabled={isSaving}
              className="flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-[#161b22] border border-slate-300 dark:border-slate-700 hover:border-red-400 hover:text-red-500 transition shadow-xs text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-red-500" />
              <span>Reset Default</span>
            </button>
            <button
              type="button"
              onClick={() => setIsEditMode(false)}
              className="px-3.5 py-1.5 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-400 text-slate-950 transition shadow-xs cursor-pointer"
            >
              Done Editing
            </button>
          </div>
        </div>
      )}

      {/* Save Success Alert Banner */}
      {saveSuccessMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 flex items-center space-x-2 text-xs font-bold animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {/* =================================================================== */}
      {/* 1. TOP BOARD: DIRECTORS                                             */}
      {/* =================================================================== */}
      {(selectedDivisionFilter === 'all' || selectedDivisionFilter === 'leadership') && (
        <div className="flex flex-col items-center">
          {/* Main Directors Card */}
          <div className="relative group">
            <div 
              onClick={() => handleOpenEmployeeProfile(board.leader, board.designation || 'Managing Director', 'Executive Board of Governance')}
              className={`w-full max-w-md p-4 rounded-2xl border-2 text-center transition-all duration-200 shadow-xl cursor-pointer hover:scale-[1.02] ${
                isHighlighted(board.leader, 'director', board.designation)
                  ? 'ring-4 ring-amber-500/40 border-amber-500'
                  : ''
              } bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white border-amber-500/40 shadow-slate-900/30`}
              title={`Click to view ${board.leader}'s Employee Profile`}
            >
              <div className="text-[10px] uppercase font-black tracking-widest text-amber-400 flex items-center justify-center gap-1.5">
                <span>Executive Board of Governance</span>
              </div>
              <h3 className="text-xl font-heading font-black tracking-tight mt-0.5">
                {board.title || 'DIRECTORS'}
              </h3>
              <div className="text-xs font-bold text-slate-300 mt-1 flex items-center justify-center space-x-1.5">
                <span className="hover:underline">{board.leader}</span>
                <span className="text-[10px] text-amber-400 font-mono">({board.designation || 'Managing Director'})</span>
              </div>
            </div>

            {/* Quick Edit Structure Button (Always Available) */}
            <button
              type="button"
              onClick={(e) => openEditModal(e, 'board', board, ['board'])}
              className="absolute -top-2 -right-2 p-1.5 bg-amber-500 text-slate-950 rounded-full shadow-md hover:bg-amber-400 transition cursor-pointer z-10"
              title="Edit Board Structure & Role Assignment"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Vertical Connecting Line */}
          <div className="w-0.5 h-6 bg-slate-300 dark:bg-slate-700" />

          {/* =============================================================== */}
          {/* 2. DIRECT REPORTS TO DIRECTORS (KEY EXECUTIVES)                  */}
          {/* =============================================================== */}
          <div className="w-full max-w-5xl">
            {/* Horizontal Line across blocks */}
            <div className="relative border-t-2 border-slate-300 dark:border-slate-700 mb-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-4">
                {(board.directReports || []).map((exec) => {
                  const isMatchSelf = isHighlighted(exec.name, exec.role, exec.designation);
                  const subordinatesList = getSubordinatesForExec(exec);
                  const hasSubordinates = subordinatesList.length > 0;

                  return (
                    <div
                      key={exec.id}
                      className={`relative group p-3.5 rounded-2xl border transition-all duration-200 flex flex-col justify-between hover:shadow-md hover:-translate-y-0.5 ${
                        isMatchSelf
                          ? 'ring-2 ring-blue-500 border-blue-500'
                          : ''
                      } ${
                        isLight 
                          ? 'bg-blue-50/60 hover:bg-blue-50 border-blue-200/80' 
                          : 'bg-[#161b22] hover:bg-[#1c2128] border-blue-500/30'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <div className="text-[10px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                            {exec.title}
                          </div>
                          {/* Structure Edit Button - always available */}
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSubordinateModalSupervisor(exec);
                              }}
                              className="p-1 rounded bg-blue-600 hover:bg-blue-700 text-white transition cursor-pointer"
                              title={`Add employee/subordinate under ${exec.name}`}
                            >
                              <UserPlus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => openEditModal(e, 'directReport', exec, ['board', 'directReports'])}
                              className="p-1 rounded bg-blue-100 hover:bg-blue-200 dark:bg-blue-900/60 dark:hover:bg-blue-800 text-blue-800 dark:text-blue-200 transition cursor-pointer"
                              title={`Edit Position Structure: ${exec.title}`}
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        {/* Direct Scope Tag according to Flowchart & dynamic subordinate count */}
                        {exec.id === 'gm' && (
                          <div className="mt-1">
                            <span className="text-[9px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-300/60 inline-flex items-center">
                              Direct Oversight of 7 Operational Pillars
                            </span>
                          </div>
                        )}
                        {exec.id === 'admin_hr' && (
                          <div className="mt-1">
                            <span className="text-[9px] font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-1.5 py-0.5 rounded border border-purple-300/60 inline-flex items-center">
                              {hasSubordinates 
                                ? `Executive Lead • ${subordinatesList.length} Direct Subordinate${subordinatesList.length === 1 ? '' : 's'}`
                                : 'Standalone Executive • Zero Subordinates'}
                            </span>
                          </div>
                        )}
                        {(exec.id === 'sales_marketing' || exec.id === 'ai_tech') && (
                          <div className="mt-1">
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border inline-flex items-center ${
                              hasSubordinates
                                ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300/60'
                                : 'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border-blue-300/60'
                            }`}>
                              {hasSubordinates
                                ? `Direct to MD • ${subordinatesList.length} Subordinate${subordinatesList.length === 1 ? '' : 's'}`
                                : 'Standalone Direct Report to MD'}
                            </span>
                          </div>
                        )}

                        {/* Person Name - Clicking opens Employee Profile */}
                        <div
                          onClick={() => handleOpenEmployeeProfile(exec.name, exec.designation || exec.title, exec.department)}
                          className="cursor-pointer group/emp mt-1"
                          title={`Click to view ${exec.name || 'employee'}'s Profile`}
                        >
                          <h4 className="text-sm font-heading font-black text-slate-900 dark:text-white group-hover/emp:text-blue-600 dark:group-hover/emp:text-blue-400 transition mt-0.5 truncate flex items-center space-x-1">
                            <User className="w-3.5 h-3.5 text-blue-500 shrink-0 inline mr-1 opacity-70 group-hover/emp:opacity-100" />
                            <span>{exec.name || <span className="text-slate-400 italic font-normal">Unassigned / Vacant</span>}</span>
                          </h4>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            {exec.department}
                          </div>
                          {exec.designation && exec.designation !== exec.title && (
                            <div className="text-[10px] font-mono text-blue-600/80 dark:text-blue-400/80 truncate">
                              {exec.designation}
                            </div>
                          )}
                        </div>

                        {/* Subordinates & Team Members Section */}
                        {hasSubordinates && (
                          <div className="mt-2.5 pt-2 border-t border-blue-200/50 dark:border-blue-900/30">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1">
                                <Users className="w-2.5 h-2.5 text-blue-500" />
                                <span>Direct Reports ({subordinatesList.length})</span>
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSubordinateModalSupervisor(exec);
                                }}
                                className="text-[9px] text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-0.5 font-bold cursor-pointer"
                                title={`Add employee under ${exec.name}`}
                              >
                                <Plus className="w-2.5 h-2.5" />
                                <span>Add</span>
                              </button>
                            </div>
                            <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
                              {subordinatesList.map((sub, sIdx) => (
                                <div
                                  key={sIdx}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenEmployeeProfile(sub.name, sub.designation, exec.department);
                                  }}
                                  className={`p-1.5 rounded-lg border flex items-center justify-between text-xs transition cursor-pointer group/sub ${
                                    isLight ? 'bg-white hover:bg-blue-50/60 border-blue-200/50' : 'bg-[#0d1117] hover:bg-[#161b22] border-blue-900/40'
                                  }`}
                                  title={`Reporting to ${exec.name} ➔ Managing Director. Click to view profile.`}
                                >
                                  <div className="min-w-0 pr-1">
                                    <div className="font-bold text-[11px] text-slate-900 dark:text-white truncate group-hover/sub:text-blue-600 dark:group-hover/sub:text-blue-400 flex items-center gap-1">
                                      <User className="w-2.5 h-2.5 text-blue-500 shrink-0" />
                                      <span className="truncate">{sub.name}</span>
                                    </div>
                                    {sub.designation && (
                                      <div className="text-[9px] text-slate-500 dark:text-slate-400 truncate">
                                        {sub.designation}
                                      </div>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRemoveSubordinate(exec, sub);
                                    }}
                                    className="p-1 text-slate-400 hover:text-rose-500 rounded transition shrink-0"
                                    title={`Remove ${sub.name} from reporting under ${exec.name}`}
                                  >
                                    <Trash2 className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Footer Actions: Add Subordinate & View Profile */}
                      <div className="mt-3 pt-2 border-t border-blue-200/60 dark:border-blue-900/40 flex items-center justify-between gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSubordinateModalSupervisor(exec);
                          }}
                          className={`flex-1 py-1.5 px-2 rounded-xl border font-black text-[10px] flex items-center justify-center gap-1 transition cursor-pointer shadow-xs ${
                            isLight
                              ? 'bg-blue-600 hover:bg-blue-700 text-white border-blue-700'
                              : 'bg-blue-600 hover:bg-blue-500 text-white border-blue-500'
                          }`}
                          title={`Add employee/subordinate under ${exec.name} (${exec.title})`}
                        >
                          <UserPlus className="w-3 h-3" />
                          <span>+ Add Subordinate</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEmployeeProfile(exec.name, exec.designation || exec.title, exec.department)}
                          className={`py-1.5 px-2 rounded-xl border text-[10px] font-bold transition cursor-pointer flex items-center gap-1 shrink-0 ${
                            isLight
                              ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                              : 'bg-[#0d1117] hover:bg-[#21262d] border-[#30363d] text-slate-300'
                          }`}
                          title={`Click to view ${exec.name || 'employee'}'s Profile`}
                        >
                          <span>Profile</span>
                          <ChevronRight className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}

                {/* Add New Direct Report Card in Edit Mode */}
                {isEditMode && (
                  <button
                    type="button"
                    onClick={(e) => openEditModal(e, 'addDirectReport', { title: '', name: '', department: 'Executive Management', designation: '', role: 'management' }, ['board', 'directReports'])}
                    className="p-3.5 rounded-2xl border-2 border-dashed border-blue-300 dark:border-blue-800 hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 text-blue-600 dark:text-blue-400 flex flex-col items-center justify-center min-h-[110px] transition text-center"
                  >
                    <Plus className="w-5 h-5 mb-1" />
                    <span className="text-xs font-black">Add Direct Report</span>
                    <span className="text-[10px] text-slate-400">Add role reporting to Directors</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Connector from General Manager to Operations Tier */}
          <div className="flex flex-col items-center mb-1">
            <div className="w-0.5 h-5 bg-emerald-500/60" />
            <div className="text-[10px] uppercase font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-300 dark:border-emerald-800">
              General Manager Oversight
            </div>
            <div className="w-0.5 h-4 bg-emerald-500/60" />
          </div>

          {/* =============================================================== */}
          {/* 3. OPERATIONAL MANAGERS TIER (Complaints, Heads, Office, Sourcing) */}
          {/* =============================================================== */}
          <div className="w-full max-w-6xl mb-6">
            <div className="text-center mb-3 flex items-center justify-center gap-2">
              <span className="px-3.5 py-1 rounded-full text-xs font-black bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 flex items-center gap-1.5 shadow-xs">
                <span>Operational Management Tier (Reporting to General Manager Anish Kumar)</span>
              </span>
              <button
                type="button"
                onClick={(e) => openEditModal(e, 'addOperationalHead', { title: '', name: '', department: 'Operations', designation: '', role: 'management', assistants: [], subordinates: [] }, ['operationalHeads'])}
                className="px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition flex items-center space-x-1 cursor-pointer shadow-xs"
                title="Add New Operational Head Position"
              >
                <Plus className="w-3 h-3" />
                <span>Add Head</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
              {(operationalHeads || []).map((head) => {
                const isMatchSelf = isHighlighted(head.name, head.role, head.designation);

                return (
                  <div
                    key={head.id}
                    className={`relative group p-3 rounded-xl border transition-all duration-200 flex flex-col justify-between hover:shadow-md ${
                      isMatchSelf ? 'ring-2 ring-emerald-500 border-emerald-500' : ''
                    } ${
                      isLight 
                        ? 'bg-emerald-50/50 hover:bg-emerald-50 border-emerald-200' 
                        : 'bg-[#161b22] hover:bg-[#1c2128] border-emerald-500/30'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between">
                        <div className="text-[10px] font-extrabold uppercase tracking-tight text-emerald-700 dark:text-emerald-400 leading-tight">
                          {head.title}
                        </div>
                        {/* Always available Structure Edit Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditModal(e, 'operationalHead', head, ['operationalHeads']);
                          }}
                          className="p-1 rounded bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-900/60 dark:hover:bg-emerald-800 text-emerald-800 dark:text-emerald-200 transition cursor-pointer shrink-0"
                          title={`Edit Position Structure: ${head.title}`}
                        >
                          <Edit2 className="w-2.5 h-2.5" />
                        </button>
                      </div>

                      {/* Head Name: Click to open Employee Profile */}
                      <div 
                        onClick={() => handleOpenEmployeeProfile(head.name, head.designation || head.title, head.department || 'Operations')}
                        className="text-xs font-bold text-slate-900 dark:text-white mt-1 truncate cursor-pointer hover:text-emerald-600 dark:hover:text-emerald-400 hover:underline"
                        title={`Click to view ${head.name || 'employee'}'s Profile`}
                      >
                        {head.name || <span className="text-slate-400 italic font-normal">Unassigned / Vacant</span>}
                      </div>

                      {head.designation && head.designation !== head.title && (
                        <div className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 truncate">
                          {head.designation}
                        </div>
                      )}

                      {head.assistants && head.assistants.length > 0 && (
                        <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-1 truncate">
                          <span className="text-[9px] uppercase font-bold text-emerald-600 dark:text-emerald-400">Asst: </span>
                          {head.assistants.map((asst, aIdx) => (
                            <span
                              key={aIdx}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenEmployeeProfile(asst, 'Assistant', head.department || 'Operations');
                              }}
                              className="cursor-pointer hover:underline hover:text-emerald-600 mr-1"
                              title={`View ${asst}'s Profile`}
                            >
                              {asst}{aIdx < head.assistants.length - 1 ? ',' : ''}
                            </span>
                          ))}
                        </div>
                      )}

                      {head.subordinates && head.subordinates.length > 0 && (
                        <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {head.subordinates.map((sub, sIdx) => (
                            <span
                              key={sIdx}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenEmployeeProfile(sub, 'Staff', head.department || 'Operations');
                              }}
                              className="cursor-pointer hover:underline hover:text-emerald-600 mr-1"
                              title={`View ${sub}'s Profile`}
                            >
                              {sub}{sIdx < head.subordinates.length - 1 ? ',' : ''}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 4. THE TWO MAJOR OPERATIONAL DEPARTMENTS                            */}
      {/* =================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* ================================================================= */}
        {/* DIVISION A: INTERIOR & EXTERIOR DEPARTMENT                         */}
        {/* ================================================================= */}
        {(selectedDivisionFilter === 'all' || selectedDivisionFilter === 'interior_exterior') && (
          <div className={`p-5 rounded-3xl border-2 transition-all duration-200 ${
            isLight 
              ? 'bg-amber-50/30 border-amber-300 shadow-sm' 
              : 'bg-[#161b22]/90 border-amber-500/40 shadow-lg'
          }`}>
            {/* Division Banner */}
            <div className="flex items-center justify-between pb-4 border-b border-amber-300/60 dark:border-amber-500/30">
              <div className="flex items-center space-x-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 flex items-center justify-center font-black">
                  <Palette className="w-5 h-5 stroke-[2.2]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base sm:text-lg font-heading font-black tracking-tight text-amber-950 dark:text-amber-200">
                      {intExtDiv.title || 'INTERIOR & EXTERIOR DEPARTMENT'}
                    </h3>
                    <button
                      type="button"
                      onClick={(e) => openEditModal(e, 'divisionHead', intExtDiv, ['interior_exterior'])}
                      className="p-1 rounded bg-amber-200 hover:bg-amber-300 dark:bg-amber-900/60 text-amber-900 dark:text-amber-100 transition cursor-pointer"
                      title="Edit Division Head & Department Title"
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>
                  </div>
                  <div 
                    onClick={() => handleOpenEmployeeProfile(intExtDiv.head, intExtDiv.designation || 'Project Head', 'Interior & Exterior')}
                    className="text-xs font-bold text-amber-700 dark:text-amber-400 cursor-pointer hover:underline inline-block mt-0.5"
                    title={`Click to view ${intExtDiv.head}'s Profile`}
                  >
                    Project Head: <strong>{intExtDiv.head}</strong>
                    {intExtDiv.designation && <span className="font-normal text-[11px] ml-1">({intExtDiv.designation})</span>}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => openEditModal(e, 'addBranch', { title: '', lead: '', designation: '', team: [] }, ['interior_exterior'])}
                  className="px-2.5 py-1 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-400 text-slate-950 transition flex items-center space-x-1 cursor-pointer shadow-xs"
                  title="Add New Unit to Interior & Exterior"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Unit</span>
                </button>
                <span className="px-2.5 py-1 rounded-full text-xs font-black bg-amber-500 text-slate-950 shadow-xs">
                  Division 1
                </span>
              </div>
            </div>

            {/* Sub-branches / Specialized Teams */}
            <div className="mt-5 space-y-4">
              {(intExtDiv.branches || []).map((branch) => {
                return (
                  <div 
                    key={branch.id}
                    className={`relative p-3.5 rounded-2xl border transition ${
                      isLight ? 'bg-white border-amber-200 shadow-xs' : 'bg-[#0d1117] border-amber-500/20'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-heading font-black text-amber-900 dark:text-amber-300 uppercase tracking-wider">
                          {branch.title}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => openEditModal(e, 'branch', branch, ['interior_exterior'])}
                          className="p-1 rounded bg-amber-100 hover:bg-amber-200 dark:bg-amber-900/60 text-amber-900 dark:text-amber-100 transition cursor-pointer"
                          title="Edit Unit Structure, Lead, and Members"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                      </div>
                      {branch.lead && (
                        <div 
                          onClick={() => handleOpenEmployeeProfile(branch.lead, branch.designation || 'Lead', 'Interior & Exterior')}
                          className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer hover:underline"
                          title={`Click to view ${branch.lead}'s Profile`}
                        >
                          Lead: <strong className="text-amber-600 dark:text-amber-400">{branch.lead}</strong>
                        </div>
                      )}
                    </div>

                    {/* Team Members List */}
                    {branch.team && branch.team.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {branch.team.map((member, mIdx) => {
                          return (
                            <button
                              key={mIdx}
                              type="button"
                              onClick={() => handleOpenEmployeeProfile(member.name, member.designation || 'Team Member', 'Interior & Exterior')}
                              className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition text-left flex items-center space-x-1 cursor-pointer ${
                                isLight 
                                  ? 'bg-slate-50 hover:bg-amber-50 border-slate-200 text-slate-800' 
                                  : 'bg-[#161b22] hover:bg-[#21262d] border-[#30363d] text-slate-200'
                              }`}
                              title={`Click to view ${member.name}'s Profile`}
                            >
                              <span>{member.name}</span>
                              {member.designation && <span className="text-[10px] text-slate-400">({member.designation})</span>}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Drivers List */}
                    {branch.drivers && branch.drivers.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="text-[10px] font-extrabold uppercase text-slate-400 mb-1">
                          Fleet Drivers:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {branch.drivers.map((drv, dIdx) => {
                            return (
                              <button
                                key={dIdx}
                                type="button"
                                onClick={() => handleOpenEmployeeProfile(drv.name, 'Fleet Driver', 'Fleet & Logistics')}
                                className={`px-2 py-0.5 rounded-lg text-xs font-medium border cursor-pointer hover:border-amber-400 transition ${
                                  isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-[#161b22] border-[#30363d] text-slate-300'
                                }`}
                                title={`Click to view ${drv.name}'s Profile`}
                              >
                                <Truck className="w-3 h-3 inline mr-1 text-amber-500" />
                                <span>{drv.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Vendor Trades */}
                    {branch.vendorTrades && branch.vendorTrades.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="text-[10px] font-extrabold uppercase text-slate-400 mb-1">
                          Vendor Trade Contractors:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {branch.vendorTrades.map((v, vIdx) => (
                            <span 
                              key={vIdx}
                              className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20"
                            >
                              {v.trade} ({v.type})
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Workforce */}
                    {branch.workforce && branch.workforce.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="text-[10px] font-extrabold uppercase text-slate-400 mb-1">
                          Workforce Units:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {branch.workforce.map((w, wIdx) => (
                            <span 
                              key={wIdx}
                              className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                            >
                              {w.role} - {w.group}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Custom Groups */}
                    {branch.customGroups && Object.entries(branch.customGroups).map(([groupName, groupMembers]) => {
                      if (!Array.isArray(groupMembers) || groupMembers.length === 0) return null;
                      return (
                        <div key={groupName} className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                          <div className="text-[10px] font-extrabold uppercase text-slate-400 mb-1 flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-amber-500" />
                            <span>{groupName}:</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {groupMembers.map((mem, mIdx) => (
                              <button
                                key={mIdx}
                                type="button"
                                onClick={() => handleOpenEmployeeProfile(mem.name, mem.designation || groupName, branch.title || 'Interior & Exterior')}
                                className={`px-2 py-0.5 rounded-lg text-xs font-medium border cursor-pointer hover:border-amber-400 transition ${
                                  isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-[#161b22] border-[#30363d] text-slate-300'
                                }`}
                                title={`Click to view ${mem.name}'s Profile`}
                              >
                                <span>{mem.name}</span>
                                {mem.designation && <span className="text-[10px] text-slate-400 ml-1">({mem.designation})</span>}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* DIVISION B: SIGNAGE DEPARTMENT                                    */}
        {/* ================================================================= */}
        {(selectedDivisionFilter === 'all' || selectedDivisionFilter === 'signage') && (
          <div className={`p-5 rounded-3xl border-2 transition-all duration-200 ${
            isLight 
              ? 'bg-blue-50/30 border-blue-300 shadow-sm' 
              : 'bg-[#161b22]/90 border-blue-500/40 shadow-lg'
          }`}>
            {/* Division Banner */}
            <div className="flex items-center justify-between pb-4 border-b border-blue-300/60 dark:border-blue-500/30">
              <div className="flex items-center space-x-2.5">
                <div className="w-10 h-10 rounded-2xl bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/30 flex items-center justify-center font-black">
                  <Layers className="w-5 h-5 stroke-[2.2]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base sm:text-lg font-heading font-black tracking-tight text-blue-950 dark:text-blue-200">
                      {sigDiv.title || 'SIGNAGE DEPARTMENT'}
                    </h3>
                    <button
                      type="button"
                      onClick={(e) => openEditModal(e, 'divisionHead', sigDiv, ['signage'])}
                      className="p-1 rounded bg-blue-200 hover:bg-blue-300 dark:bg-blue-900/60 text-blue-900 dark:text-blue-100 transition cursor-pointer"
                      title="Edit Division Head & Department Title"
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>
                  </div>
                  <div 
                    onClick={() => handleOpenEmployeeProfile(sigDiv.head, sigDiv.designation || 'Project Head', 'Signage')}
                    className="text-xs font-bold text-blue-700 dark:text-blue-400 cursor-pointer hover:underline inline-block mt-0.5"
                    title={`Click to view ${sigDiv.head}'s Profile`}
                  >
                    Project Head: <strong>{sigDiv.head}</strong>
                    {sigDiv.designation && <span className="font-normal text-[11px] ml-1">({sigDiv.designation})</span>}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => openEditModal(e, 'addBranch', { title: '', lead: '', designation: '', team: [] }, ['signage'])}
                  className="px-2.5 py-1 rounded-xl text-xs font-black bg-blue-600 hover:bg-blue-500 text-white transition flex items-center space-x-1 cursor-pointer shadow-xs"
                  title="Add New Unit to Signage"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Unit</span>
                </button>
                <span className="px-2.5 py-1 rounded-full text-xs font-black bg-blue-600 text-white shadow-xs">
                  Division 2
                </span>
              </div>
            </div>

            {/* Sub-branches / Specialized Teams */}
            <div className="mt-5 space-y-4">
              {(sigDiv.branches || []).map((branch) => {
                return (
                  <div 
                    key={branch.id}
                    className={`relative p-3.5 rounded-2xl border transition ${
                      isLight ? 'bg-white border-blue-200 shadow-xs' : 'bg-[#0d1117] border-blue-500/20'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-heading font-black text-blue-900 dark:text-blue-300 uppercase tracking-wider">
                          {branch.title}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => openEditModal(e, 'branch', branch, ['signage'])}
                          className="p-1 rounded bg-blue-100 hover:bg-blue-200 dark:bg-blue-900/60 text-blue-900 dark:text-blue-100 transition cursor-pointer"
                          title="Edit Unit Structure, Lead, and Members"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                      </div>
                      {branch.lead && (
                        <div 
                          onClick={() => handleOpenEmployeeProfile(branch.lead, branch.designation || 'Lead', 'Signage')}
                          className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer hover:underline"
                          title={`Click to view ${branch.lead}'s Profile`}
                        >
                          Lead: <strong className="text-blue-600 dark:text-blue-400">{branch.lead}</strong>
                        </div>
                      )}
                    </div>

                    {/* Team Members List */}
                    {branch.team && branch.team.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {branch.team.map((member, mIdx) => {
                          return (
                            <button
                              key={mIdx}
                              type="button"
                              onClick={() => handleOpenEmployeeProfile(member.name, member.designation || 'Signage Member', 'Signage')}
                              className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition text-left flex items-center space-x-1 cursor-pointer ${
                                isLight 
                                  ? 'bg-slate-50 hover:bg-blue-50 border-slate-200 text-slate-800' 
                                  : 'bg-[#161b22] hover:bg-[#21262d] border-[#30363d] text-slate-200'
                              }`}
                              title={`Click to view ${member.name}'s Profile`}
                            >
                              <span>{member.name}</span>
                              {member.designation && <span className="text-[10px] text-slate-400">({member.designation})</span>}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Machine Operators */}
                    {branch.operators && branch.operators.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="text-[10px] font-extrabold uppercase text-slate-400 mb-1">
                          Machine Operators:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {branch.operators.map((op, oIdx) => {
                            return (
                              <button
                                key={oIdx}
                                type="button"
                                onClick={() => handleOpenEmployeeProfile(op.name, op.designation || 'Machine Operator', 'Signage')}
                                className={`px-2 py-0.5 rounded-lg text-xs font-medium border cursor-pointer hover:border-blue-400 transition ${
                                  isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-[#161b22] border-[#30363d] text-slate-300'
                                }`}
                                title={`Click to view ${op.name}'s Profile`}
                              >
                                <Wrench className="w-3 h-3 inline mr-1 text-blue-500" />
                                <span>{op.name} ({op.designation})</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Production Workforce */}
                    {branch.productionTeam && branch.productionTeam.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="text-[10px] font-extrabold uppercase text-slate-400 mb-1">
                          Production Workforce:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {branch.productionTeam.map((prod, pIdx) => {
                            return (
                              <button
                                key={pIdx}
                                type="button"
                                onClick={() => handleOpenEmployeeProfile(prod.name, 'Production Workforce', 'Signage')}
                                className={`px-2 py-0.5 rounded-lg text-xs font-medium border cursor-pointer hover:border-blue-400 transition ${
                                  isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-[#161b22] border-[#30363d] text-slate-300'
                                }`}
                                title={`Click to view ${prod.name}'s Profile`}
                              >
                                <span>{prod.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Drivers List */}
                    {branch.drivers && branch.drivers.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="text-[10px] font-extrabold uppercase text-slate-400 mb-1">
                          Fleet Drivers:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {branch.drivers.map((drv, dIdx) => {
                            return (
                              <button
                                key={dIdx}
                                type="button"
                                onClick={() => handleOpenEmployeeProfile(drv.name, 'Fleet Driver', 'Fleet & Logistics')}
                                className={`px-2 py-0.5 rounded-lg text-xs font-medium border cursor-pointer hover:border-blue-400 transition ${
                                  isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-[#161b22] border-[#30363d] text-slate-300'
                                }`}
                                title={`Click to view ${drv.name}'s Profile`}
                              >
                                <Truck className="w-3 h-3 inline mr-1 text-blue-500" />
                                <span>{drv.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Custom Groups */}
                    {branch.customGroups && Object.entries(branch.customGroups).map(([groupName, groupMembers]) => {
                      if (!Array.isArray(groupMembers) || groupMembers.length === 0) return null;
                      return (
                        <div key={groupName} className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                          <div className="text-[10px] font-extrabold uppercase text-slate-400 mb-1 flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-amber-500" />
                            <span>{groupName}:</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {groupMembers.map((mem, mIdx) => (
                              <button
                                key={mIdx}
                                type="button"
                                onClick={() => handleOpenEmployeeProfile(mem.name, mem.designation || groupName, branch.title || 'Signage')}
                                className={`px-2 py-0.5 rounded-lg text-xs font-medium border cursor-pointer hover:border-blue-400 transition ${
                                  isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-[#161b22] border-[#30363d] text-slate-300'
                                }`}
                                title={`Click to view ${mem.name}'s Profile`}
                              >
                                <span>{mem.name}</span>
                                {mem.designation && <span className="text-[10px] text-slate-400 ml-1">({mem.designation})</span>}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        )}

      </div>

      {/* =================================================================== */}
      {/* 5. EDIT / ADD HIERARCHY NODE MODAL                                  */}
      {/* =================================================================== */}
      {activeEditModal && (
        <EditHierarchyNodeModal
          modalState={activeEditModal}
          allEmployees={allEmployees}
          onClose={() => setActiveEditModal(null)}
          onSave={handleSaveModal}
          onDelete={handleDeleteNode}
          theme={theme}
        />
      )}

      {/* 6. ADD SUBORDINATE TO SUPERVISOR MODAL */}
      {subordinateModalSupervisor && (
        <AddSubordinateModal
          supervisorNode={subordinateModalSupervisor}
          allEmployees={allEmployees}
          onClose={() => setSubordinateModalSupervisor(null)}
          onSave={(subData) => handleSaveSubordinate(subordinateModalSupervisor, subData)}
          theme={theme}
        />
      )}

      {/* 7. IN-SYSTEM CONFIRMATION & ALERT DIALOG MODAL */}
      {dialogState.isOpen && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
          <div 
            className={`w-full max-w-md rounded-2xl border shadow-2xl p-6 transition-all duration-200 transform scale-100 ${
              isLight 
                ? 'bg-white border-slate-200 text-slate-800 shadow-slate-300/50' 
                : 'bg-[#181a20] border-slate-700/80 text-white shadow-black/80'
            }`}
          >
            <div className="flex items-start gap-3.5 mb-4">
              <div className={`p-2.5 rounded-xl shrink-0 ${
                dialogState.type === 'danger'
                  ? 'bg-rose-500/15 text-rose-500 ring-1 ring-rose-500/30'
                  : dialogState.type === 'alert'
                  ? 'bg-amber-500/15 text-amber-500 ring-1 ring-amber-500/30'
                  : 'bg-blue-500/15 text-blue-500 ring-1 ring-blue-500/30'
              }`}>
                {dialogState.type === 'danger' ? (
                  <Trash2 className="w-5 h-5 text-rose-500" />
                ) : dialogState.type === 'alert' ? (
                  <AlertTriangle className="w-5 h-5 text-amber-500" />
                ) : (
                  <ShieldCheck className="w-5 h-5 text-blue-500" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-bold tracking-tight text-inherit">
                  {dialogState.title}
                </h3>
                <p className={`mt-1.5 text-sm leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                  {dialogState.message}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 mt-6 pt-3 border-t border-slate-700/30">
              {dialogState.cancelText && (
                <button
                  type="button"
                  onClick={() => setDialogState(prev => ({ ...prev, isOpen: false }))}
                  className={`px-4 py-2 text-sm font-medium rounded-xl transition-all cursor-pointer ${
                    isLight 
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' 
                      : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  {dialogState.cancelText}
                </button>
              )}
              <button
                type="button"
                onClick={dialogState.onConfirm}
                className={`px-5 py-2 text-sm font-semibold rounded-xl text-white shadow-lg transition-all cursor-pointer ${
                  dialogState.type === 'danger'
                    ? 'bg-rose-600 hover:bg-rose-500 shadow-rose-600/30'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold shadow-amber-500/30'
                }`}
              >
                {dialogState.confirmText}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

// =========================================================================
// SUB-COMPONENT: EDIT HIERARCHY NODE MODAL
// =========================================================================
function EditHierarchyNodeModal({
  modalState,
  allEmployees = [],
  onClose,
  onSave,
  onDelete,
  theme = 'light'
}) {
  const isLight = theme === 'light';
  const { type, data } = modalState;

  // Local form state
  const [formData, setFormData] = useState(() => {
    return {
      title: data.title || '',
      leader: data.leader || '',
      name: data.name || '',
      role: data.role || 'designer',
      designation: data.designation || '',
      department: data.department || '',
      lead: data.lead || '',
      assistantsText: Array.isArray(data.assistants) ? data.assistants.join(', ') : '',
      subordinatesText: Array.isArray(data.subordinates) ? data.subordinates.join(', ') : '',
      team: Array.isArray(data.team) ? [...data.team] : [],
      drivers: Array.isArray(data.drivers) ? [...data.drivers] : [],
      operators: Array.isArray(data.operators) ? [...data.operators] : [],
      productionTeam: Array.isArray(data.productionTeam) ? [...data.productionTeam] : [],
      customGroups: data.customGroups && typeof data.customGroups === 'object' ? { ...data.customGroups } : {},
      vendorTrades: Array.isArray(data.vendorTrades) ? [...data.vendorTrades] : [],
      workforce: Array.isArray(data.workforce) ? [...data.workforce] : []
    };
  });

  // New member inline form
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('');
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [targetCategory, setTargetCategory] = useState(() => {
    if (data.drivers && data.drivers.length > 0) return 'drivers';
    if (data.operators && data.operators.length > 0) return 'operators';
    if (data.productionTeam && data.productionTeam.length > 0) return 'productionTeam';
    return 'team';
  });

  // Handle employee selection from dropdown
  useEscapeKey(onClose, true);

  const handleSelectEmployee = (empName, field = 'name') => {
    const found = allEmployees.find(e => (e.name || '').toLowerCase() === empName.toLowerCase());
    setFormData(prev => ({
      ...prev,
      [field]: empName,
      designation: prev.designation || found?.specialization || ''
    }));
  };

  const handleAddMemberToTeam = (listKey = 'team') => {
    if (!newMemberName.trim()) return;

    if (listKey === 'custom' || (!['team', 'drivers', 'operators', 'productionTeam'].includes(listKey))) {
      const catKey = (listKey === 'custom' ? customCategoryName : listKey).trim();
      if (!catKey) {
        alert('Please enter a custom category name (e.g. Signage Welders, Site Helpers)');
        return;
      }
      setFormData(prev => {
        const existingCustom = prev.customGroups || {};
        const groupList = existingCustom[catKey] || [];
        return {
          ...prev,
          customGroups: {
            ...existingCustom,
            [catKey]: [
              ...groupList,
              { name: newMemberName.trim(), designation: newMemberRole.trim() || catKey }
            ]
          }
        };
      });
      setTargetCategory(catKey);
      setCustomCategoryName('');
      setNewMemberName('');
      setNewMemberRole('');
      return;
    }

    setFormData(prev => ({
      ...prev,
      [listKey]: [
        ...(prev[listKey] || []),
        { name: newMemberName.trim(), designation: newMemberRole.trim() || 'Team Member' }
      ]
    }));
    setNewMemberName('');
    setNewMemberRole('');
  };

  const handleRemoveMember = (listKey, index) => {
    setFormData(prev => ({
      ...prev,
      [listKey]: prev[listKey].filter((_, idx) => idx !== index)
    }));
  };

  const handleRemoveMemberFromCustomGroup = (groupName, index) => {
    setFormData(prev => {
      const existingCustom = { ...prev.customGroups };
      if (!existingCustom[groupName]) return prev;
      const updatedList = existingCustom[groupName].filter((_, idx) => idx !== index);
      if (updatedList.length === 0) {
        delete existingCustom[groupName];
      } else {
        existingCustom[groupName] = updatedList;
      }
      return {
        ...prev,
        customGroups: existingCustom
      };
    });
  };

  const handleRemoveCustomGroup = (groupName) => {
    setFormData(prev => {
      const existingCustom = { ...prev.customGroups };
      delete existingCustom[groupName];
      return {
        ...prev,
        customGroups: existingCustom
      };
    });
    if (targetCategory === groupName) {
      setTargetCategory('team');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const result = { ...formData };

    if (formData.assistantsText) {
      result.assistants = formData.assistantsText.split(',').map(s => s.trim()).filter(Boolean);
    } else {
      delete result.assistants;
    }

    if (formData.subordinatesText) {
      result.subordinates = formData.subordinatesText.split(',').map(s => s.trim()).filter(Boolean);
    } else {
      delete result.subordinates;
    }

    delete result.assistantsText;
    delete result.subordinatesText;

    onSave(result);
  };

  const isAddMode = type.startsWith('add');
  const canDelete = ['directReport', 'operationalHead', 'branch'].includes(type);

  // Modal Title
  let modalTitle = 'Edit Organizational Role';
  if (type === 'board') modalTitle = 'Edit Executive Board / Director';
  else if (type === 'directReport') modalTitle = 'Edit Direct Report to Directors';
  else if (type === 'addDirectReport') modalTitle = 'Add New Direct Report to Directors';
  else if (type === 'operationalHead') modalTitle = 'Edit Operational Management Head';
  else if (type === 'addOperationalHead') modalTitle = 'Add New Operational Head';
  else if (type === 'divisionHead') modalTitle = 'Edit Division Project Head';
  else if (type === 'branch') modalTitle = 'Edit Unit / Branch & Team Members';
  else if (type === 'addBranch') modalTitle = 'Add New Unit / Branch';

  const modalContent = (
    <div 
      onClick={onClose}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 md:p-6 bg-slate-950/70 backdrop-blur-sm animate-fadeIn"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-xl max-h-[90vh] overflow-hidden rounded-3xl border shadow-2xl flex flex-col transition-all relative z-10 ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}
      >
        {/* Header */}
        <div className={`p-5 border-b flex items-center justify-between shrink-0 ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
              <Edit2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-heading font-black text-slate-900 dark:text-white">
                {modalTitle}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Update reporting order, titles, and personnel assignments
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body with Sticky Footer */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto flex flex-col">
          <div className="p-5 sm:p-6 space-y-4 text-xs font-semibold flex-1">
          {/* 1. Board Director Fields */}
          {type === 'board' && (
            <>
              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-bold mb-1">
                  Board Title
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData(p => ({ ...p, title: e.target.value }))}
                  required
                  placeholder="e.g. DIRECTORS"
                  className={`w-full p-2.5 rounded-xl border font-bold ${
                    isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                  }`}
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-bold mb-1">
                  Director / Leader Name (Optional)
                </label>
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={formData.leader}
                    onChange={(e) => setFormData(p => ({ ...p, leader: e.target.value }))}
                    placeholder="e.g. Manoj P M (or leave blank if vacant)"
                    className={`w-full p-2.5 rounded-xl border font-bold ${
                      isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                    }`}
                  />
                  {/* Select from existing staff */}
                  <select
                    onChange={(e) => e.target.value && setFormData(p => ({ ...p, leader: e.target.value }))}
                    className={`w-full p-2 rounded-lg border text-[11px] ${
                      isLight ? 'bg-slate-100 border-slate-200 text-slate-700' : 'bg-[#1f242c] border-[#30363d] text-slate-300'
                    }`}
                  >
                    <option value="">-- Quick select from employee list ({allEmployees.length}) --</option>
                    {allEmployees.map(e => (
                      <option key={e.id} value={e.name}>{e.name} ({e.specialization || e.role})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-bold mb-1">
                  Designation / Role Title
                </label>
                <input
                  type="text"
                  value={formData.designation}
                  onChange={(e) => setFormData(p => ({ ...p, designation: e.target.value }))}
                  placeholder="e.g. Managing Director"
                  className={`w-full p-2.5 rounded-xl border ${
                    isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                  }`}
                />
              </div>
            </>
          )}

          {/* 2. Direct Report & Operational Head Fields */}
          {(['directReport', 'addDirectReport', 'operationalHead', 'addOperationalHead'].includes(type)) && (
            <>
              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-bold mb-1">
                  Position / Role Title *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData(p => ({ ...p, title: e.target.value }))}
                  required
                  placeholder="e.g. General Manager, Purchase Manager, Signage Project Head"
                  className={`w-full p-2.5 rounded-xl border font-bold ${
                    isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                  }`}
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-bold mb-1">
                  Assigned Employee Name (Optional)
                </label>
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))}
                    placeholder="Enter employee full name (or leave blank if vacant)"
                    className={`w-full p-2.5 rounded-xl border font-bold ${
                      isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                    }`}
                  />
                  <select
                    onChange={(e) => e.target.value && handleSelectEmployee(e.target.value, 'name')}
                    className={`w-full p-2 rounded-lg border text-[11px] ${
                      isLight ? 'bg-slate-100 border-slate-200 text-slate-700' : 'bg-[#1f242c] border-[#30363d] text-slate-300'
                    }`}
                  >
                    <option value="">-- Quick select from employee list ({allEmployees.length}) --</option>
                    {allEmployees.map(e => (
                      <option key={e.id} value={e.name}>{e.name} ({e.specialization || e.role})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 dark:text-slate-300 font-bold mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={formData.department}
                    onChange={(e) => setFormData(p => ({ ...p, department: e.target.value }))}
                    placeholder="e.g. Executive Management, Signage, Interior & Exterior"
                    className={`w-full p-2.5 rounded-xl border ${
                      isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-slate-300 font-bold mb-1">
                    Designation / Spec
                  </label>
                  <input
                    type="text"
                    value={formData.designation}
                    onChange={(e) => setFormData(p => ({ ...p, designation: e.target.value }))}
                    placeholder="e.g. Senior Project Head"
                    className={`w-full p-2.5 rounded-xl border ${
                      isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                    }`}
                  />
                </div>
              </div>

              {type.includes('operationalHead') && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-slate-600 dark:text-slate-300 font-bold mb-1">
                      Assistants (Comma-separated)
                    </label>
                    <input
                      type="text"
                      value={formData.assistantsText}
                      onChange={(e) => setFormData(p => ({ ...p, assistantsText: e.target.value }))}
                      placeholder="e.g. Sreeja, Anoop"
                      className={`w-full p-2.5 rounded-xl border ${
                        isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 dark:text-slate-300 font-bold mb-1">
                      Subordinates (Comma-separated)
                    </label>
                    <input
                      type="text"
                      value={formData.subordinatesText}
                      onChange={(e) => setFormData(p => ({ ...p, subordinatesText: e.target.value }))}
                      placeholder="e.g. Bindhu Jose, Sino V K"
                      className={`w-full p-2.5 rounded-xl border ${
                        isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                      }`}
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {/* 3. Division Head Fields */}
          {type === 'divisionHead' && (
            <>
              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-bold mb-1">
                  Division Title *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData(p => ({ ...p, title: e.target.value }))}
                  required
                  className={`w-full p-2.5 rounded-xl border font-bold ${
                    isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                  }`}
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-bold mb-1">
                  Project Head Name (Optional)
                </label>
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={formData.head || formData.name}
                    onChange={(e) => setFormData(p => ({ ...p, head: e.target.value, name: e.target.value }))}
                    placeholder="Enter Project Head name (or leave blank if vacant)"
                    className={`w-full p-2.5 rounded-xl border font-bold ${
                      isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                    }`}
                  />
                  <select
                    onChange={(e) => e.target.value && setFormData(p => ({ ...p, head: e.target.value, name: e.target.value }))}
                    className={`w-full p-2 rounded-lg border text-[11px] ${
                      isLight ? 'bg-slate-100 border-slate-200 text-slate-700' : 'bg-[#1f242c] border-[#30363d] text-slate-300'
                    }`}
                  >
                    <option value="">-- Quick select from employee list ({allEmployees.length}) --</option>
                    {allEmployees.map(e => (
                      <option key={e.id} value={e.name}>{e.name} ({e.specialization || e.role})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-bold mb-1">
                  Designation
                </label>
                <input
                  type="text"
                  value={formData.designation}
                  onChange={(e) => setFormData(p => ({ ...p, designation: e.target.value }))}
                  placeholder="e.g. Project Head"
                  className={`w-full p-2.5 rounded-xl border ${
                    isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                  }`}
                />
              </div>
            </>
          )}

          {/* 4. Branch / Unit Fields & Sub-members */}
          {(type === 'branch' || type === 'addBranch') && (
            <>
              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-bold mb-1">
                  Unit / Branch Title *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData(p => ({ ...p, title: e.target.value }))}
                  required
                  placeholder="e.g. Interior Supervisor, Design Head, Machine Operations, Welders"
                  className={`w-full p-2.5 rounded-xl border font-bold ${
                    isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                  }`}
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-bold mb-1">
                  Unit Lead / Supervisor Name
                </label>
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={formData.lead}
                    onChange={(e) => setFormData(p => ({ ...p, lead: e.target.value }))}
                    placeholder="e.g. George Thomas, Shahana Jabbar, Siju Thomas"
                    className={`w-full p-2.5 rounded-xl border font-bold ${
                      isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                    }`}
                  />
                  <select
                    onChange={(e) => e.target.value && setFormData(p => ({ ...p, lead: e.target.value }))}
                    className={`w-full p-2 rounded-lg border text-[11px] ${
                      isLight ? 'bg-slate-100 border-slate-200 text-slate-700' : 'bg-[#1f242c] border-[#30363d] text-slate-300'
                    }`}
                  >
                    <option value="">-- Quick select from employee list ({allEmployees.length}) --</option>
                    {allEmployees.map(e => (
                      <option key={e.id} value={e.name}>{e.name} ({e.specialization || e.role})</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Team Members, Drivers & Workforce List Management */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
                {/* 1. Main Team Members */}
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-black mb-1.5 text-xs">
                    Assigned Team Members & Staff ({formData.team.length})
                  </label>
                  {formData.team.length > 0 ? (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto mb-2 pr-1">
                      {formData.team.map((mem, idx) => (
                        <div 
                          key={idx}
                          className={`p-2 rounded-xl border flex items-center justify-between text-xs ${
                            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
                          }`}
                        >
                          <div>
                            <span className="font-bold text-slate-900 dark:text-white">{mem.name}</span>
                            {mem.designation && (
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-1.5">
                                ({mem.designation})
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveMember('team', idx)}
                            className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                            title="Remove member"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400 italic mb-2">No team members assigned.</p>
                  )}
                </div>

                {/* 2. Fleet Drivers (if present or added) */}
                {(formData.drivers.length > 0 || targetCategory === 'drivers') && (
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-black mb-1.5 text-xs flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-amber-500" />
                      <span>Fleet Drivers ({formData.drivers.length})</span>
                    </label>
                    <div className="space-y-1.5 max-h-32 overflow-y-auto mb-2 pr-1">
                      {formData.drivers.map((drv, idx) => (
                        <div 
                          key={idx}
                          className={`p-2 rounded-xl border flex items-center justify-between text-xs ${
                            isLight ? 'bg-amber-50/50 border-amber-200/60 text-slate-900' : 'bg-amber-950/20 border-amber-800/40 text-white'
                          }`}
                        >
                          <span className="font-bold">{drv.name}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveMember('drivers', idx)}
                            className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                            title="Remove driver"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. Machine Operators (if present) */}
                {(formData.operators.length > 0 || targetCategory === 'operators') && (
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-black mb-1.5 text-xs flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5 text-blue-500" />
                      <span>Machine Operators ({formData.operators.length})</span>
                    </label>
                    <div className="space-y-1.5 max-h-32 overflow-y-auto mb-2 pr-1">
                      {formData.operators.map((op, idx) => (
                        <div 
                          key={idx}
                          className={`p-2 rounded-xl border flex items-center justify-between text-xs ${
                            isLight ? 'bg-blue-50/50 border-blue-200/60 text-slate-900' : 'bg-blue-950/20 border-blue-800/40 text-white'
                          }`}
                        >
                          <div>
                            <span className="font-bold">{op.name}</span>
                            {op.designation && <span className="text-[11px] text-slate-500 ml-1.5">({op.designation})</span>}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveMember('operators', idx)}
                            className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                            title="Remove operator"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 4. Production Workforce (if present) */}
                {(formData.productionTeam.length > 0 || targetCategory === 'productionTeam') && (
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-black mb-1.5 text-xs">
                      Production Workforce ({formData.productionTeam.length})
                    </label>
                    <div className="space-y-1.5 max-h-32 overflow-y-auto mb-2 pr-1">
                      {formData.productionTeam.map((prod, idx) => (
                        <div 
                          key={idx}
                          className={`p-2 rounded-xl border flex items-center justify-between text-xs ${
                            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
                          }`}
                        >
                          <span className="font-bold text-slate-900 dark:text-white">{prod.name}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveMember('productionTeam', idx)}
                            className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                            title="Remove worker"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 5. Custom Groups (if any defined) */}
                {Object.entries(formData.customGroups || {}).map(([gName, gMembers]) => (
                  <div key={gName}>
                    <label className="block text-slate-700 dark:text-slate-300 font-black mb-1.5 text-xs flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                        <span>{gName} ({gMembers.length})</span>
                      </span>
                      <button 
                        type="button" 
                        onClick={() => handleRemoveCustomGroup(gName)} 
                        className="text-[10px] text-red-500 hover:underline cursor-pointer"
                        title={`Delete ${gName} category`}
                      >
                        Delete Category
                      </button>
                    </label>
                    <div className="space-y-1.5 max-h-32 overflow-y-auto mb-2 pr-1">
                      {gMembers.map((mem, idx) => (
                        <div 
                          key={idx}
                          className={`p-2 rounded-xl border flex items-center justify-between text-xs ${
                            isLight ? 'bg-amber-50/40 border-amber-200/50 text-slate-900' : 'bg-amber-950/20 border-amber-800/40 text-white'
                          }`}
                        >
                          <div>
                            <span className="font-bold">{mem.name}</span>
                            {mem.designation && (
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-1.5">
                                ({mem.designation})
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveMemberFromCustomGroup(gName, idx)}
                            className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition cursor-pointer"
                            title="Remove member"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                {/* Inline Add Personnel form */}
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] font-black text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Personnel / Employee to this Unit</span>
                    </div>
                    {/* Category Selector with Custom Option & Dedicated Custom Button */}
                    <div className="flex items-center gap-1.5">
                      <select
                        value={targetCategory}
                        onChange={(e) => {
                          setTargetCategory(e.target.value);
                          if (e.target.value !== 'custom') {
                            setCustomCategoryName('');
                          }
                        }}
                        className={`text-[10px] font-bold px-2 py-1 rounded-lg border cursor-pointer ${
                          isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-[#161b22] border-[#30363d] text-slate-200'
                        }`}
                      >
                        <option value="team">Team Member</option>
                        <option value="drivers">Fleet Driver</option>
                        <option value="operators">Machine Operator</option>
                        <option value="productionTeam">Production Worker</option>
                        {Object.keys(formData.customGroups || {}).map(cg => (
                          <option key={cg} value={cg}>{cg}</option>
                        ))}
                        <option value="custom">★ Custom Category...</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setTargetCategory('custom')}
                        title="Create custom category or role"
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border transition cursor-pointer flex items-center gap-1 shrink-0 ${
                          targetCategory === 'custom'
                            ? 'bg-amber-500 text-slate-950 font-black border-amber-500 shadow-xs ring-2 ring-amber-400/40'
                            : isLight 
                              ? 'bg-white hover:bg-amber-50 border-slate-200 text-slate-700' 
                              : 'bg-[#161b22] hover:bg-[#21262d] border-[#30363d] text-slate-300'
                        }`}
                      >
                        <Sparkles className="w-3 h-3 text-amber-500" />
                        <span>Custom</span>
                      </button>
                    </div>
                  </div>

                  {/* Custom Category Input if Custom is active */}
                  {targetCategory === 'custom' && (
                    <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 space-y-1 animate-fadeIn">
                      <div className="flex items-center justify-between">
                        <label className="block text-[10px] font-black uppercase tracking-wider text-amber-900 dark:text-amber-200">
                          Custom Category / Group Name *
                        </label>
                        <span className="text-[9px] text-amber-700 dark:text-amber-300 italic">e.g. Signage Welders, Site Helpers</span>
                      </div>
                      <input
                        type="text"
                        value={customCategoryName}
                        onChange={(e) => setCustomCategoryName(e.target.value)}
                        placeholder="Enter category name (e.g. Signage Welders, Site Helpers, Fabricators, Electricians)..."
                        autoFocus
                        className={`w-full p-2 rounded-lg border text-xs font-bold ${
                          isLight ? 'bg-white border-amber-400 text-slate-900' : 'bg-[#161b22] border-amber-500/50 text-white'
                        }`}
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <input
                        type="text"
                        value={newMemberName}
                        onChange={(e) => setNewMemberName(e.target.value)}
                        placeholder="Member Name"
                        className={`w-full p-2 rounded-lg border text-xs font-bold ${
                          isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
                        }`}
                      />
                      <select
                        onChange={(e) => {
                          if (e.target.value) {
                            setNewMemberName(e.target.value);
                            const found = allEmployees.find(emp => emp.name === e.target.value);
                            if (found && !newMemberRole) {
                              setNewMemberRole(found.specialization || found.role || 'Member');
                            }
                          }
                        }}
                        className={`w-full mt-1 p-1.5 rounded-lg border text-[10px] ${
                          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d] text-slate-300'
                        }`}
                      >
                        <option value="">-- Quick select employee --</option>
                        {allEmployees.map(e => (
                          <option key={e.id} value={e.name}>{e.name} ({e.specialization || e.role})</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col justify-between">
                      <input
                        type="text"
                        value={newMemberRole}
                        onChange={(e) => setNewMemberRole(e.target.value)}
                        placeholder="Designation / Role"
                        className={`w-full p-2 rounded-lg border text-xs font-semibold ${
                          isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => handleAddMemberToTeam(targetCategory)}
                        disabled={!newMemberName.trim()}
                        className="mt-1 w-full py-2 rounded-lg font-black bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 transition text-xs cursor-pointer shadow-xs"
                      >
                        + Add to Unit
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
          </div>

          {/* Footer Actions */}
          <div className={`p-4 border-t flex items-center justify-between gap-3 shrink-0 sticky bottom-0 z-10 ${
            isLight ? 'bg-slate-50/95 border-slate-200 backdrop-blur-sm' : 'bg-[#161b22]/95 border-[#30363d] backdrop-blur-sm'
          }`}>
            {canDelete ? (
              <button
                type="button"
                onClick={onDelete}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/30 flex items-center space-x-1 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Role</span>
              </button>
            ) : <div />}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md transition flex items-center space-x-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Position</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}

// =========================================================================
// SUB-COMPONENT: ADD SUBORDINATE / TEAM MEMBER MODAL
// =========================================================================
function AddSubordinateModal({
  supervisorNode,
  allEmployees = [],
  onClose,
  onSave,
  theme = 'light'
}) {
  const isLight = theme === 'light';
  const [mode, setMode] = useState('existing'); // 'existing' | 'new'
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [customDesignation, setCustomDesignation] = useState('');

  // New employee form
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('employee');
  const [newDesignation, setNewDesignation] = useState(() => {
    if (supervisorNode.id === 'ai_tech') return 'Junior AI Engineer';
    if (supervisorNode.id === 'sales_marketing') return 'Sales Executive';
    return 'Staff Associate';
  });
  const [newEmail, setNewEmail] = useState('');
  const [validationError, setValidationError] = useState('');

  useEscapeKey(onClose, true);

  const availableEmployees = useMemo(() => {
    const supName = (supervisorNode.name || '').toLowerCase();
    return allEmployees.filter(e => {
      const eName = (e.name || '').toLowerCase();
      // Exclude supervisor themselves and director
      if (eName === supName || e.role === 'director') return false;
      return true;
    });
  }, [allEmployees, supervisorNode]);

  const selectedExistingEmp = useMemo(() => {
    return availableEmployees.find(e => String(e.id) === String(selectedEmpId)) || null;
  }, [availableEmployees, selectedEmpId]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setValidationError('');
    if (mode === 'existing') {
      if (!selectedExistingEmp) {
        setValidationError('Please select an employee from the dropdown list.');
        return;
      }
      onSave({
        mode: 'existing',
        existingEmployee: selectedExistingEmp,
        designation: customDesignation.trim() || selectedExistingEmp.specialization || 'Team Member'
      });
    } else {
      if (!newName.trim()) {
        setValidationError('Please enter the employee full name.');
        return;
      }
      onSave({
        mode: 'new',
        name: newName.trim(),
        role: newRole,
        designation: newDesignation.trim() || 'Staff',
        email: newEmail.trim()
      });
    }
  };

  const modalContent = (
    <div 
      onClick={onClose}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 md:p-6 bg-slate-950/70 backdrop-blur-sm animate-fadeIn"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg max-h-[90vh] overflow-hidden rounded-3xl border shadow-2xl flex flex-col transition-all relative z-10 ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}
      >
        {/* Header */}
        <div className={`p-5 border-b flex items-center justify-between shrink-0 ${
          isLight ? 'bg-blue-50/70 border-slate-200' : 'bg-[#1a212d] border-[#30363d]'
        }`}>
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold shadow-sm">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-heading font-black text-slate-900 dark:text-white">
                Add Subordinate under {supervisorNode.name}
              </h3>
              <p className="text-xs text-blue-700 dark:text-blue-300 font-semibold mt-0.5 flex items-center gap-1">
                <span>{supervisorNode.title}</span>
                <span>➔</span>
                <span>Manoj P M (Managing Director)</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab mode selector: Existing vs New */}
        <div className={`p-3 border-b flex gap-2 shrink-0 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#12161d] border-[#30363d]'}`}>
          <button
            type="button"
            onClick={() => setMode('existing')}
            className={`flex-1 py-2 px-3 rounded-xl font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5 ${
              mode === 'existing'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Assign Registered Staff ({availableEmployees.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('new')}
            className={`flex-1 py-2 px-3 rounded-xl font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5 ${
              mode === 'new'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Register New Employee</span>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 text-xs font-semibold">
          {validationError && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-500 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}
          {mode === 'existing' ? (
            <>
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1.5">
                  Select Employee to Report to {supervisorNode.name} *
                </label>
                <select
                  value={selectedEmpId}
                  onChange={(e) => {
                    setSelectedEmpId(e.target.value);
                    const emp = availableEmployees.find(u => String(u.id) === String(e.target.value));
                    if (emp) setCustomDesignation(emp.specialization || '');
                  }}
                  required
                  className={`w-full p-2.5 rounded-xl border text-xs font-bold ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                  }`}
                >
                  <option value="">-- Choose an employee from directory ({availableEmployees.length}) --</option>
                  {availableEmployees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} — {emp.specialization || emp.role} ({emp.department || 'Operations'})
                    </option>
                  ))}
                </select>
              </div>

              {selectedExistingEmp && (
                <div className={`p-3.5 rounded-2xl border space-y-2 animate-fadeIn ${
                  isLight ? 'bg-blue-50/50 border-blue-200' : 'bg-blue-950/20 border-blue-800/40'
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 dark:text-white text-xs">{selectedExistingEmp.name}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 font-bold">
                      {selectedExistingEmp.role}
                    </span>
                  </div>
                  <div>
                    <label className="block text-slate-600 dark:text-slate-400 text-[11px] font-bold mb-1">
                      Role / Title under {supervisorNode.name}
                    </label>
                    <input
                      type="text"
                      value={customDesignation}
                      onChange={(e) => setCustomDesignation(e.target.value)}
                      placeholder="e.g. Junior AI Engineer, AI Specialist, Research Assistant"
                      className={`w-full p-2 rounded-lg border text-xs font-bold ${
                        isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
                      }`}
                    />
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                  placeholder="e.g. Rahul Sharma, Sneha Patel"
                  className={`w-full p-2.5 rounded-xl border text-xs font-bold ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                  }`}
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1.5">
                    Designation / Title *
                  </label>
                  <input
                    type="text"
                    value={newDesignation}
                    onChange={(e) => setNewDesignation(e.target.value)}
                    required
                    placeholder="e.g. Junior AI Engineer, Prompt Specialist"
                    className={`w-full p-2.5 rounded-xl border text-xs font-bold ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1.5">
                    Account System Role
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    className={`w-full p-2.5 rounded-xl border text-xs font-bold ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                    }`}
                  >
                    <option value="developer">Developer / Tech Staff</option>
                    <option value="employee">Staff / Technical Employee</option>
                    <option value="designer">Designer</option>
                    <option value="manager">Manager / Front Office</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1.5">
                  Email / Contact (Optional)
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="e.g. staff@interext.com"
                  className={`w-full p-2.5 rounded-xl border text-xs ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                  }`}
                />
              </div>
            </>
          )}

          {/* Reporting Chain Confirmation Box */}
          <div className={`p-3.5 rounded-2xl border text-xs space-y-1.5 ${
            isLight ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900' : 'bg-emerald-950/20 border-emerald-800/40 text-emerald-300'
          }`}>
            <div className="font-black flex items-center gap-1.5 text-xs">
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Hierarchical Reporting System Activated</span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              This employee will be placed under <strong>{supervisorNode.name}</strong> ({supervisorNode.title}). All their daily work reports, performance deliverables, and timesheets will automatically report to <strong>{supervisorNode.name}</strong> for direct supervisory review.
            </p>
          </div>

          {/* Footer Submit Buttons */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-xs font-black bg-blue-600 hover:bg-blue-500 text-white shadow-md transition flex items-center space-x-1.5 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{mode === 'existing' ? `Assign under ${(supervisorNode.name || 'Supervisor').split(' ')[0]}` : `Register & Place under ${(supervisorNode.name || 'Supervisor').split(' ')[0]}`}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
