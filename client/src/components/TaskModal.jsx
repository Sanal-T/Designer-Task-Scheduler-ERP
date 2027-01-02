import { projectAdmin, projectChoices } from '../utils/projectWork';
import React, { useState, useEffect, useMemo, useRef } from 'react';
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

function formatShortDate(dStr) {
  if (!dStr) return '';
  try {
    const parts = dStr.split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const d = new Date(year, month, day);
      return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
    }
    return dStr;
  } catch {
    return dStr;
  }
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
  tasks = [],
  designers = [], 
  managers = [], 
  accountsStaff = [], 
  employees = [],
  allEmployees = [],
  initialDesignerId, 
  initialDate = null,
  editingTask = null, 
  currentUser, 
  onClose, 
  onMinimize, 
  onSubmit, 
  theme, 
  isManagementOnly = false,
  mode = null,
  initialMode = null
}) {
  const isLight = theme === 'light';
  const isEditing = Boolean(editingTask);
  const isReopening = Boolean(editingTask?._isReopen);

  const allStaffList = useMemo(() => {
    if (allEmployees && allEmployees.length > 0) return allEmployees;
    return [...(managers || []), ...(designers || []), ...(accountsStaff || []), ...(employees || [])];
  }, [allEmployees, managers, designers, accountsStaff, employees]);

  const [assigneeSearchQuery, setAssigneeSearchQuery] = useState('');
  const [isAssigneeDropdownOpen, setIsAssigneeDropdownOpen] = useState(false);
  const [assigneeCategoryTab, setAssigneeCategoryTab] = useState('all');
  const assigneeComboboxRef = useRef(null);
  const assigneeSearchInputRef = useRef(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (assigneeComboboxRef.current && !assigneeComboboxRef.current.contains(event.target)) {
        setIsAssigneeDropdownOpen(false);
      }
    }
    if (isAssigneeDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isAssigneeDropdownOpen]);

  // Auto focus search input when dropdown opens
  useEffect(() => {
    if (isAssigneeDropdownOpen && assigneeSearchInputRef.current) {
      setTimeout(() => {
        assigneeSearchInputRef.current?.focus();
      }, 50);
    }
  }, [isAssigneeDropdownOpen]);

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
      if (!u) return;
      const r = (u.role || '').toLowerCase();
      const s = (u.specialization || '').toLowerCase();
      const d = (u.department || '').toLowerCase();

      if (r === 'management' || r === 'manager' || r === 'director' || r === 'developer' || s.includes('manager') || s.includes('director') || s.includes('executive') || s.includes('developer')) {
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

  // Color & Badge style helper for assignee roles
  const getAssigneeBadgeMeta = (u) => {
    if (!u) return { bg: 'bg-slate-100 text-slate-700 border-slate-200', label: 'Staff' };
    const r = (u.role || '').toLowerCase();
    const s = (u.specialization || '').toLowerCase();
    const d = (u.department || '').toLowerCase();
    if (r === 'management' || r === 'director' || r === 'developer' || s.includes('manager') || s.includes('director')) {
      return { bg: 'bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700', label: 'Management' };
    }
    if (r === 'accounts' || d.includes('accounts')) {
      return { bg: 'bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-700', label: 'Accounts' };
    }
    if (d.includes('interior') || s.includes('interior') || s.includes('3d')) {
      return { bg: 'bg-purple-100 dark:bg-purple-950/50 text-purple-800 dark:text-purple-300 border-purple-300 dark:border-purple-700', label: 'Interior' };
    }
    if (r === 'designer' || d.includes('signage') || s.includes('signage')) {
      return { bg: 'bg-blue-100 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-700', label: 'Signage' };
    }
    if (s.includes('welder') || d.includes('welding') || d.includes('fabrication')) {
      return { bg: 'bg-orange-100 dark:bg-orange-950/50 text-orange-800 dark:text-orange-300 border-orange-300 dark:border-orange-700', label: 'Fabrication' };
    }
    if (s.includes('technician') || s.includes('operator') || s.includes('cnc')) {
      return { bg: 'bg-cyan-100 dark:bg-cyan-950/50 text-cyan-800 dark:text-cyan-300 border-cyan-300 dark:border-cyan-700', label: 'Production' };
    }
    if (s.includes('driver') || d.includes('fleet') || d.includes('transport')) {
      return { bg: 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700', label: 'Fleet' };
    }
    return { bg: 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700', label: u.department || 'Operations' };
  };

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
  const baseTargetDate = initialDate || todayStr;
  const getDefaultDeadlineTime = (d = baseTargetDate) => `${d}T18:00`;

  const isSunilCM = Boolean(
    currentUser && (
      Number(currentUser.id) === 79 ||
      currentUser.email === 'sunilcm@company.com' ||
      (currentUser.name && currentUser.name.trim().toLowerCase() === 'sunil c m') ||
      ((currentUser.name || '').toLowerCase().includes('sunil') && (currentUser.specialization || '').toLowerCase().includes('house keeping'))
    )
  );

  const isBinuAjith = Boolean(
    currentUser && (
      Number(currentUser.id) === 43 ||
      currentUser.email === 'binuajith@company.com' ||
      (currentUser.name && currentUser.name.trim().toLowerCase() === 'binu ajith') ||
      ((currentUser.name || '').toLowerCase().includes('binu') && (currentUser.specialization || '').toLowerCase().includes('house keeping'))
    )
  );

  const isHouseKeeping = isSunilCM || isBinuAjith || (currentUser?.specialization || '').toLowerCase().includes('house keeping');

  // Sign Technician Leads: Joshy Vasu (51), Devadas E K (44), Akash Rana (83), Ratheesh K S (65)
  const isSignTechnicianLead = Boolean(
    currentUser && (
      [51, 44, 83, 65].includes(Number(currentUser.id)) ||
      ['joshy vasu', 'devadas', 'akash rana', 'ratheesh k s'].some(n => (currentUser.name || '').trim().toLowerCase().includes(n))
    )
  );

  // Welder & Fabrication Leads: Sunil Aliyar (85), Vijesh A V (81)
  const isWelderLead = Boolean(
    currentUser && (
      [85, 81].includes(Number(currentUser.id)) ||
      ['sunil aliyar', 'vijesh'].some(n => (currentUser.name || '').trim().toLowerCase().includes(n))
    )
  );

  // Fabrication Manager: Remanan N N (71)
  const isRemanan = Boolean(
    currentUser && (
      Number(currentUser.id) === 71 ||
      (currentUser.name || '').trim().toLowerCase().includes('remanan')
    )
  );

  const isLeadEmployee = Boolean(isRemanan || isWelderLead || isSignTechnicianLead);
  const isEmployeeSelfOnly = Boolean(
    currentUser?.role === 'employee' && !isLeadEmployee && !isHouseKeeping
  );

  const effectiveSelfOnly = Boolean(isHouseKeeping || isEmployeeSelfOnly);

  const [taskMode, setTaskMode] = useState(() => {
    if (effectiveSelfOnly) return 'self';
    if (editingTask && currentUser && Number(editingTask.user_id) === Number(currentUser.id)) return 'self';
    if (!editingTask && initialDesignerId && currentUser && Number(initialDesignerId) === Number(currentUser.id)) return 'self';
    if (mode === 'self' || initialMode === 'self') return 'self';
    return 'assign';
  });
  const [userId, setUserId] = useState(() => {
    if (effectiveSelfOnly && currentUser) return String(currentUser.id);
    if (editingTask?.user_id) return String(editingTask.user_id);
    if (initialDesignerId) return String(initialDesignerId);
    return '';
  });
  const [projectCard, setProjectCard] = useState('');
  const [extraDesigners, setExtraDesigners] = useState([]);
  const assigningProject = !isEditing && !isManagementOnly && taskMode === 'assign' && projectAdmin(currentUser)
    && designers.some(d => Number(d.id) === Number(userId));
  const projects = useMemo(() => projectChoices(tasks.filter(t => designers.some(d => d.id === t.user_id))), [tasks, designers]);
  const [title, setTitle] = useState(editingTask?.title || '');
  const [description, setDescription] = useState(editingTask?.description || '');
  const [priority, setPriority] = useState(editingTask?.priority || 'medium');
  const [taskDate, setTaskDate] = useState(() => editingTask?.task_date || initialDate || todayStr);
  const [deadlineAt, setDeadlineAt] = useState(() => editingTask ? (editingTask.deadline_at || '') : getDefaultDeadlineTime(initialDate || todayStr));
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
  const isAjeesh = Boolean(
    currentUser && (
      Number(currentUser.id) === 34 ||
      (currentUser.name || '').trim().toLowerCase().includes('ajeesh')
    )
  );

  const ajeeshFleetTeam = useMemo(() => {
    // Specifically Sreeja (88) and the 4 Logistics Drivers:
    // Ashik (41), Rahul Das (59), Mahin KJ (63), Stephin Pious (77)
    const targetIds = [88, 41, 59, 63, 77];
    const pool = (allStaffList && allStaffList.length > 0) ? allStaffList : [];
    const filtered = pool.filter(u => targetIds.includes(Number(u.id)));
    return filtered.sort((a, b) => {
      if (Number(a.id) === 88) return -1;
      if (Number(b.id) === 88) return 1;
      return (a.name || '').localeCompare(b.name || '');
    });
  }, [allStaffList]);

  const isAkhil = Boolean(
    currentUser && (
      Number(currentUser.id) === 8 ||
      (currentUser.name || '').trim().toLowerCase().includes('akhil')
    )
  );

  // Sign Technician Subordinates (Nav Raj, Pappu, Rahul, Raj Kumar, Raju, plus lead themselves)
  const signTechniciansSubordinates = useMemo(() => {
    const targetIds = [54, 57, 60, 61, 64];
    if (currentUser?.id) targetIds.push(Number(currentUser.id));
    const pool = (allStaffList && allStaffList.length > 0) ? allStaffList : [];
    const filtered = pool.filter(u => targetIds.includes(Number(u.id)));
    return filtered.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [allStaffList, currentUser]);

  // Welder Subordinates (20 fabrication and welding team members, plus lead themselves)
  const welderSubordinates = useMemo(() => {
    const targetIds = [35, 37, 36, 42, 38, 46, 45, 70, 47, 52, 49, 53, 69, 72, 84, 80, 74, 76, 78, 82];
    if (currentUser?.id) targetIds.push(Number(currentUser.id));
    const pool = (allStaffList && allStaffList.length > 0) ? allStaffList : (categorizedAssignees.welding || []);
    const filtered = pool.filter(u => targetIds.includes(Number(u.id)));
    return filtered.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [allStaffList, categorizedAssignees.welding, currentUser]);

  // Remanan Subordinates (Sunil Aliyar, Vijesh A V, 20 welders, plus Remanan himself)
  const remananSubordinates = useMemo(() => {
    const targetIds = [85, 81, 35, 37, 36, 42, 38, 46, 45, 70, 47, 52, 49, 53, 69, 72, 84, 80, 74, 76, 78, 82];
    if (currentUser?.id) targetIds.push(Number(currentUser.id));
    const pool = (allStaffList && allStaffList.length > 0) ? allStaffList : [];
    const filtered = pool.filter(u => targetIds.includes(Number(u.id)));
    return filtered.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [allStaffList, currentUser]);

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

  const akhilSignageTeam = useMemo(() => {
    // Specifically Akhil P Kumar himself and the designer employees in his department:
    // Ajith Reghunath (6), Abhishek Shaji (7), Akhil P Kumar (8), Niranjan Bose (9), Shahana Jabbar (10), Sona Francis (11)
    const targetIds = [6, 7, 8, 9, 10, 11];
    const pool = (allStaffList && allStaffList.length > 0) ? allStaffList : (categorizedAssignees.signage || []);
    const filtered = pool.filter(u => targetIds.includes(Number(u.id)));
    return filtered.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [allStaffList, categorizedAssignees.signage]);

  const selectedUser = useMemo(() => {
    if (!userId) return null;
    return allStaffList.find(u => Number(u.id) === Number(userId)) || null;
  }, [allStaffList, userId]);

  const allAssigneesFlat = useMemo(() => {
    if (isAjeesh) {
      return ajeeshFleetTeam;
    }
    if (isAkhil) {
      return akhilSignageTeam;
    }
    if (isSignTechnicianLead) {
      return signTechniciansSubordinates;
    }
    if (isRemanan) {
      return remananSubordinates;
    }
    if (isWelderLead) {
      return welderSubordinates;
    }
    if (isManagementOnly) {
      return managementStaff;
    }
    if (isOnlyInterior) {
      return categorizedAssignees.interior;
    }
    return [
      ...categorizedAssignees.management,
      ...categorizedAssignees.signage,
      ...categorizedAssignees.interior,
      ...categorizedAssignees.accounts,
      ...categorizedAssignees.welding,
      ...categorizedAssignees.technicians,
      ...categorizedAssignees.fleet,
      ...categorizedAssignees.supervisors,
      ...categorizedAssignees.facility,
      ...categorizedAssignees.otherDesigners,
      ...categorizedAssignees.generalStaff,
    ];
  }, [isAjeesh, ajeeshFleetTeam, isAkhil, akhilSignageTeam, isSignTechnicianLead, signTechniciansSubordinates, isRemanan, remananSubordinates, isWelderLead, welderSubordinates, isManagementOnly, isOnlyInterior, managementStaff, categorizedAssignees]);

  const filteredAssigneesFlat = useMemo(() => {
    let list = allAssigneesFlat;
    if (isAjeesh) {
      list = ajeeshFleetTeam;
    } else if (isAkhil) {
      list = akhilSignageTeam;
    } else if (isSignTechnicianLead) {
      list = signTechniciansSubordinates;
    } else if (isRemanan) {
      list = remananSubordinates;
    } else if (isWelderLead) {
      list = welderSubordinates;
    } else {
      if (assigneeCategoryTab === 'management') list = categorizedAssignees.management;
      else if (assigneeCategoryTab === 'signage') list = categorizedAssignees.signage;
      else if (assigneeCategoryTab === 'interior') list = categorizedAssignees.interior;
      else if (assigneeCategoryTab === 'accounts') list = categorizedAssignees.accounts;
      else if (assigneeCategoryTab === 'production') list = [...categorizedAssignees.welding, ...categorizedAssignees.technicians];
      else if (assigneeCategoryTab === 'fleet') list = categorizedAssignees.fleet;
    }

    const q = assigneeSearchQuery.trim().toLowerCase();
    if (!q) return list;

    return list.filter(u => {
      const name = (u.name || '').toLowerCase();
      const spec = (u.specialization || '').toLowerCase();
      const dept = (u.department || '').toLowerCase();
      const role = (u.role || '').toLowerCase();
      return name.includes(q) || spec.includes(q) || dept.includes(q) || role.includes(q);
    });
  }, [allAssigneesFlat, assigneeCategoryTab, assigneeSearchQuery, categorizedAssignees, isAjeesh, ajeeshFleetTeam, isAkhil, akhilSignageTeam, isSignTechnicianLead, signTechniciansSubordinates, isRemanan, remananSubordinates, isWelderLead, welderSubordinates]);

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
      const isSelf = Boolean(effectiveSelfOnly || mode === 'self' || initialMode === 'self' || (initialDesignerId && currentUser && Number(initialDesignerId) === Number(currentUser.id)));
      if (isSelf) {
        setTaskMode('self');
        setUserId(currentUser ? String(currentUser.id) : (initialDesignerId ? String(initialDesignerId) : ''));
      } else {
        setTaskMode('assign');
        setUserId(initialDesignerId ? String(initialDesignerId) : '');
      }
      setTitle('');
      setDescription('');
      setPriority('medium');
      const targetDate = initialDate || todayStr;
      setTaskDate(targetDate);
      setDeadlineAt(getDefaultDeadlineTime(targetDate));
      setIsMidday(false);
      setOverrideHours(0);
      setOverrideMinutes(0);
      setReopenReason('Client requested edits / continuation');
    }
    setError('');
  }, [editingTask, initialDesignerId, initialDate, effectiveSelfOnly, mode, initialMode, currentUser]);

  const getDispatchSubtitle = () => {
    if (isAjeesh) {
      if (isReopening) return `Reopen task for Sreeja or logistics driver`;
      if (isEditing) return `Edit task allocation for Sreeja or logistics driver`;
      return "Fleet & Purchase Task Allocation";
    }
    if (isSignTechnicianLead) {
      if (isReopening) return `Reopen task for subordinate Sign Technician`;
      if (isEditing) return `Edit task allocation for subordinate Sign Technician`;
      return `Sign Technician Task Allocation (${currentUser?.name || 'Lead'})`;
    }
    if (isRemanan) {
      if (isReopening) return `Reopen task for fabrication & welding team or supervisor`;
      if (isEditing) return `Edit task allocation for fabrication & welding team or supervisor`;
      return `Fabrication Management Task Allocation (Remanan N N)`;
    }
    if (isWelderLead) {
      if (isReopening) return `Reopen task for fabrication & welding team member`;
      if (isEditing) return `Edit task allocation for fabrication & welding team member`;
      return `Fabrication & Welding Task Allocation (${currentUser?.name || 'Lead'})`;
    }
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
    if (effectiveSelfOnly) {
      if (Number(targetUserId) !== Number(currentUser?.id)) {
        setError('You can only add tasks for yourself.');
        return;
      }
    }
    if (isAkhil) {
      const allowedAkhilIds = [6, 7, 8, 9, 10, 11];
      if (!allowedAkhilIds.includes(Number(targetUserId))) {
        setError('Akhil P Kumar can only assign tasks to himself and designer employees in his department (Ajith, Sona, Niranjan, Shahana, Abhishek, Akhil).');
        return;
      }
    }
    if (isAjeesh) {
      const allowedAjeeshIds = [34, 88, 41, 59, 63, 77];
      if (!allowedAjeeshIds.includes(Number(targetUserId))) {
        setError('Ajeesh Vijayan can only assign tasks to Sreeja or fleet drivers.');
        return;
      }
    }
    if (isSignTechnicianLead) {
      const allowedTechIds = [54, 57, 60, 61, 64, Number(currentUser?.id)];
      if (!allowedTechIds.includes(Number(targetUserId))) {
        setError('You can only allocate tasks to subordinate Sign Technicians (Nav Raj Rana, Pappu Kumar Rana, Rahul R Nair, Raj Kumar Rana, Raju Rana).');
        return;
      }
    }
    if (isRemanan) {
      const allowedRemananIds = [85, 81, 35, 37, 36, 42, 38, 46, 45, 70, 47, 52, 49, 53, 69, 72, 84, 80, 74, 76, 78, 82, Number(currentUser?.id)];
      if (!allowedRemananIds.includes(Number(targetUserId))) {
        setError('You can only allocate tasks to Sunil Aliyar, Vijesh A V, or fabrication and welding team members.');
        return;
      }
    }
    if (isWelderLead) {
      const allowedWelderIds = [35, 37, 36, 42, 38, 46, 45, 70, 47, 52, 49, 53, 69, 72, 84, 80, 74, 76, 78, 82, Number(currentUser?.id)];
      if (!allowedWelderIds.includes(Number(targetUserId))) {
        setError('You can only allocate tasks to fabrication and welding team members.');
        return;
      }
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
      ...(assigningProject ? { project_card: Number(projectCard) || null,
        additional_designers: extraDesigners.filter(id => id !== Number(targetUserId)) } : {}),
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
                    : (taskMode === 'self' || effectiveSelfOnly
                        ? 'Add Self Task'
                        : (isManagementOnly ? 'Assign Management Directive' : 'Assign Task'))}
              </h3>
              <p class={`text-xs font-medium ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
                {taskMode === 'self' || effectiveSelfOnly ? `Personal Task for ${currentUser?.name || 'Self'}` : getDispatchSubtitle()}
              </p>
            </div>
          </div>

          {/* Mode Switcher: Self Task vs Assign to Others (Hidden if effectiveSelfOnly) */}
          {!isEditing && !isReopening && !effectiveSelfOnly && (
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
            {(taskMode === 'self' || effectiveSelfOnly) && !isEditing ? (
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
            <div ref={assigneeComboboxRef} className="relative">
              <label className={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                {isManagementOnly ? 'Management Executive / Staff' : 'Assignee / Team Member'} <span className="text-amber-600 dark:text-amber-400">*</span>
              </label>

              {/* Main Selection Field Trigger */}
              {selectedUser ? (
                <div
                  onClick={() => setIsAssigneeDropdownOpen(prev => !prev)}
                  className={`w-full p-2.5 px-3 rounded-xl border flex items-center justify-between cursor-pointer transition shadow-2xs ${
                    isLight
                      ? 'bg-slate-50 hover:bg-white border-slate-300 hover:border-amber-500'
                      : 'bg-[#21262d] hover:bg-[#272d37] border-[#30363d] hover:border-amber-500'
                  }`}
                >
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 border ${getAssigneeBadgeMeta(selectedUser).bg}`}>
                      {(selectedUser.name || 'U').charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <div className={`text-xs font-bold truncate flex items-center gap-1.5 ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                        <span>{selectedUser.name}</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded font-semibold border ${getAssigneeBadgeMeta(selectedUser).bg}`}>
                          {getAssigneeBadgeMeta(selectedUser).label}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        {selectedUser.specialization || selectedUser.role || 'Staff'} {selectedUser.department ? `• ${selectedUser.department}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setUserId('');
                        setAssigneeSearchQuery('');
                        setIsAssigneeDropdownOpen(true);
                      }}
                      className="p-1 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-500/10 transition cursor-pointer"
                      title="Clear selection and search again"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isAssigneeDropdownOpen ? 'rotate-180' : ''}`} />
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => setIsAssigneeDropdownOpen(true)}
                  className={`w-full p-2.5 px-3 rounded-xl border flex items-center justify-between cursor-pointer transition shadow-2xs ${
                    isLight
                      ? 'bg-slate-50 hover:bg-white border-slate-300 hover:border-amber-500 text-slate-400'
                      : 'bg-[#21262d] hover:bg-[#272d37] border-[#30363d] hover:border-amber-500 text-slate-500'
                  }`}
                >
                  <div className="flex items-center space-x-2 text-xs font-semibold">
                    <Search className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>Search & select team member ({allAssigneesFlat.length > 0 ? `${allAssigneesFlat.length} ${isAjeesh ? 'Purchase & Fleet Staff' : isAkhil ? 'Signage Designers' : isSignTechnicianLead ? 'Sign Technicians' : isRemanan ? 'Supervisors & Welders' : isWelderLead ? 'Welders & Fabrication Team' : 'employees'}` : (isAjeesh ? 'Sreeja & 4 Drivers' : isAkhil ? '6 Signage Designers' : isSignTechnicianLead ? '5 Sign Technicians' : isRemanan ? '22 Team Members' : isWelderLead ? '20 Welders & Fabrication' : '75+ employees')})...</span>
                  </div>
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isAssigneeDropdownOpen ? 'rotate-180' : ''}`} />
                </div>
              )}

              {/* Floating Search Dropdown Menu */}
              {isAssigneeDropdownOpen && (
                <div
                  className={`absolute left-0 right-0 top-full mt-1.5 z-50 rounded-2xl border shadow-2xl overflow-hidden transition-all animate-in fade-in-0 zoom-in-95 ${
                    isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                  }`}
                >
                  {/* Live Search Input Bar */}
                  <div className="p-2.5 border-b border-slate-200 dark:border-[#30363d]">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        ref={assigneeSearchInputRef}
                        type="text"
                        value={assigneeSearchQuery}
                        onChange={(e) => setAssigneeSearchQuery(e.target.value)}
                        placeholder={isAjeesh ? "Search Sreeja or fleet drivers (Ashik, Mahin, Rahul, Stephin)..." : isAkhil ? "Search signage designers (Ajith, Sona, Niranjan, Shahana, Abhishek, Akhil)..." : isSignTechnicianLead ? "Search subordinate sign technicians (Nav Raj, Pappu, Rahul, Raj Kumar, Raju)..." : isRemanan ? "Search Sunil Aliyar, Vijesh A V, or welders (Ajith, Akhil, Anandhu...)..." : isWelderLead ? "Search welders & fabrication team (Ajith, Akhil, Anandhu, Aneesh, Anil, Arun, Faiyaj...)..." : "Type name, role or department (e.g. Arjun, Welder, Driver)..."}
                        className={`w-full pl-9 pr-8 py-2 text-xs font-semibold rounded-xl border focus:outline-none transition ${
                          isLight
                            ? 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500 focus:bg-white'
                            : 'bg-[#0d1117] border-[#30363d] text-[#e6edf3] focus:border-amber-500'
                        }`}
                      />
                      {assigneeSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setAssigneeSearchQuery('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Quick Department Filter Tabs */}
                    {!isManagementOnly && !isOnlyInterior && !isAkhil && !isAjeesh && !isSignTechnicianLead && !isRemanan && !isWelderLead && (
                      <div className="flex items-center space-x-1 overflow-x-auto pt-2 scrollbar-none text-[10px] font-bold">
                        {[
                          { id: 'all', label: `All (${allAssigneesFlat.length})` },
                          { id: 'management', label: `Management (${categorizedAssignees.management.length})` },
                          { id: 'signage', label: `Signage (${categorizedAssignees.signage.length})` },
                          { id: 'interior', label: `Interior (${categorizedAssignees.interior.length})` },
                          { id: 'accounts', label: `Accounts (${categorizedAssignees.accounts.length})` },
                          { id: 'production', label: `Production (${categorizedAssignees.welding.length + categorizedAssignees.technicians.length})` },
                          { id: 'fleet', label: `Fleet (${categorizedAssignees.fleet.length})` },
                        ].map(tab => (
                          <button
                            type="button"
                            key={tab.id}
                            onClick={() => setAssigneeCategoryTab(tab.id)}
                            className={`px-2 py-0.5 rounded-lg whitespace-nowrap transition cursor-pointer ${
                              assigneeCategoryTab === tab.id
                                ? 'bg-amber-500 text-white font-extrabold'
                                : isLight
                                ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                : 'bg-[#21262d] text-slate-400 hover:bg-[#30363d] hover:text-slate-200'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Staff Members List */}
                  <div className="max-h-60 overflow-y-auto p-1.5 space-y-1">
                    {filteredAssigneesFlat.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-400">
                        <Users className="w-8 h-8 mx-auto mb-2 opacity-30" />
                        <p className="font-bold">No team member found matching "{assigneeSearchQuery}"</p>
                        <p className="text-[10px] text-slate-500 mt-1">Try searching by name, role (e.g. Welder, Technician), or department.</p>
                      </div>
                    ) : (
                      filteredAssigneesFlat.map(u => {
                        const isSelected = Number(u.id) === Number(userId);
                        const meta = getAssigneeBadgeMeta(u);
                        return (
                          <button
                            type="button"
                            key={u.id}
                            onClick={() => {
                              setUserId(String(u.id));
                              setError('');
                              setIsAssigneeDropdownOpen(false);
                              setAssigneeSearchQuery('');
                            }}
                            className={`w-full p-2 px-2.5 rounded-xl flex items-center justify-between text-left transition cursor-pointer ${
                              isSelected
                                ? isLight
                                  ? 'bg-amber-50 border border-amber-300'
                                  : 'bg-amber-950/30 border border-amber-500/40'
                                : isLight
                                ? 'hover:bg-slate-50 border border-transparent'
                                : 'hover:bg-[#21262d] border border-transparent'
                            }`}
                          >
                            <div className="flex items-center space-x-2.5 min-w-0">
                              <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 border ${meta.bg}`}>
                                {(u.name || 'U').charAt(0)}
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold text-xs truncate flex items-center gap-1.5">
                                  <span className={isSelected ? 'text-amber-600 dark:text-amber-400 font-extrabold' : (isLight ? 'text-slate-900' : 'text-[#e6edf3]')}>
                                    {u.name}
                                  </span>
                                  {isSelected && (
                                    <span className="text-[9px] px-1.5 py-0.2 rounded font-extrabold bg-amber-500 text-white">Selected</span>
                                  )}
                                </div>
                                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                  {u.specialization || u.role} {u.department ? `• ${u.department}` : ''}
                                </p>
                              </div>
                            </div>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 border ${meta.bg}`}>
                              {meta.label}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
            )}

            {assigningProject && <fieldset className="rounded-xl border border-amber-500/30 p-3 space-y-3">
              <legend className="px-1 text-xs font-bold">Design project</legend>
              <select aria-label="Choose project" value={projectCard} onChange={e => {
                setProjectCard(e.target.value);
                setTitle(projects.find(t => String(t.id) === e.target.value)?.title || '');
              }} className="w-full rounded-lg border border-slate-500/40 bg-white dark:bg-slate-900 p-2 text-sm">
                <option value="">New project</option>
                {projects.filter(t => !t.closed).map(t => <option key={t.id} value={t.id}>{t.title} · #{t.id}</option>)}
              </select>
              <details>
                <summary className="text-xs font-bold cursor-pointer">Additional designers ({extraDesigners.length})</summary>
                <div className="mt-2 grid grid-cols-2 gap-2 max-h-40 overflow-auto">
                  {designers.filter(d => Number(d.id) !== Number(userId)).map(d =>
                    <label key={d.id} className="flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={extraDesigners.includes(d.id)} onChange={e =>
                        setExtraDesigners(e.target.checked ? [...extraDesigners,d.id] : extraDesigners.filter(id => id !== d.id))} />
                      {d.name}
                    </label>)}
                </div>
              </details>
            </fieldset>}
            {/* Task Title */}
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                {isManagementOnly ? 'Directive Title / Strategic Goal' : 'Task Title'} <span class="text-amber-600 dark:text-amber-400">*</span>
              </label>
              <input
                type="text"
                readOnly={Boolean(assigningProject && projectCard)}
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
                        const timePart = deadlineAt && deadlineAt.includes('T') ? (deadlineAt.split('T')[1] || '18:00') : '18:00';
                        setDeadlineAt(`${todayStr}T${timePart}`);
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
                        const timePart = deadlineAt && deadlineAt.includes('T') ? (deadlineAt.split('T')[1] || '18:00') : '18:00';
                        setDeadlineAt(`${tomorrowStr}T${timePart}`);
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
                    if (d) {
                      if (!deadlineAt) {
                        setDeadlineAt(`${d}T18:00`);
                      } else {
                        const timePart = deadlineAt.includes('T') ? (deadlineAt.split('T')[1] || '18:00') : '18:00';
                        setDeadlineAt(`${d}T${timePart}`);
                      }
                    }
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
                {/* Mid-day Preset for selected taskDate */}
                <button
                  type="button"
                  onClick={() => {
                    const targetD = taskDate || todayStr;
                    setDeadlineAt(`${targetD}T13:30`);
                    setIsMidday(true);
                  }}
                  class={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center space-x-1 ${
                    deadlineAt === `${taskDate || todayStr}T13:30`
                      ? 'bg-amber-500 text-amber-950 border-amber-600 shadow-sm'
                      : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border-[#30363d]'
                  }`}
                  title={`Mid-day Delivery (1:30 PM on ${taskDate === todayStr ? 'today' : taskDate === tomorrowStr ? 'tomorrow' : taskDate})`}
                >
                  <Zap class="w-3 h-3 text-amber-500" />
                  <span>{taskDate === todayStr ? 'Today' : taskDate === tomorrowStr ? 'Tomorrow' : formatShortDate(taskDate)} 1:30 PM (Mid-day)</span>
                </button>

                {/* Shift End Preset for selected taskDate */}
                <button
                  type="button"
                  onClick={() => {
                    const targetD = taskDate || todayStr;
                    setDeadlineAt(`${targetD}T18:00`);
                  }}
                  class={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center space-x-1 ${
                    deadlineAt === `${taskDate || todayStr}T18:00`
                      ? 'bg-amber-600 text-white border-amber-700 shadow-sm'
                      : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border-[#30363d]'
                  }`}
                  title={`Standard Shift End Delivery (6:00 PM on ${taskDate === todayStr ? 'today' : taskDate === tomorrowStr ? 'tomorrow' : taskDate})`}
                >
                  <Clock class="w-3 h-3 text-amber-500" />
                  <span>{taskDate === todayStr ? 'Today' : taskDate === tomorrowStr ? 'Tomorrow' : formatShortDate(taskDate)} 6:00 PM (Shift End)</span>
                </button>

                {/* Tomorrow Presets if taskDate is Today */}
                {taskDate === todayStr && (
                  <>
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
                  </>
                )}

                {/* If taskDate is not today, allow quick jump to Today Shift End */}
                {taskDate !== todayStr && (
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
                    title="Today Shift End Delivery (6:00 PM today)"
                  >
                    <Clock class="w-3 h-3 text-slate-400" />
                    <span>Today 6:00 PM</span>
                  </button>
                )}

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
                <span>{isReopening ? 'Reopen & Save Changes' : isEditing ? 'Save Changes' : (taskMode === 'self' || effectiveSelfOnly ? 'Add Self Task' : (isManagementOnly ? 'Assign Management Directive' : 'Assign Task'))}</span>
              </button>
            </div>

          </form>
        </>
      )}
    </AnimatedModal>
  );
}
