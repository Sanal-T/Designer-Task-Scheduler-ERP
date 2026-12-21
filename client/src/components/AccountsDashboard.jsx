import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { playNotificationChime } from '../utils/notificationUtils';
import { io } from 'socket.io-client';
import {
  ShoppingBag,
  CheckCircle2,
  ListTodo,
  MessageSquare,
  MessageCircle,
  FileText,
  Plus,
  Search,
  Filter,
  DollarSign,
  TrendingUp,
  Clock,
  Calendar,
  Building2,
  Users,
  User,
  UserCheck,
  AlertCircle,
  FileSpreadsheet,
  Send,
  Phone,
  Mail,
  Edit3,
  Trash2,
  RotateCcw,
  Play,
  Pause,
  ArrowRight,
  ShieldAlert,
  ChevronRight,
  Download,
  Receipt,
  Layers,
  Sparkles,
  Zap,
  RefreshCw,
  Eye,
  Check,
  X,
  UserPlus,
  UserMinus,
  ShieldCheck,
  Info,
  Crown,
  Lock,
  ArrowLeft,
  LayoutDashboard,
  Folder,
  FolderOpen,
  FolderArchive,
  File,
  Paperclip,
  Upload,
  UploadCloud,
  ExternalLink,
  FileCheck,
  Tag,
  ZoomIn,
  MoreVertical,
  CheckCheck,
  Ban,
  ChevronDown,
  Copy,
  Truck,
  PackageCheck,
  ArrowUpRight,
  Edit2,
  CalendarDays
} from 'lucide-react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { isSourcingUser, isSreejaUser, isSajithaUser, isRebeeshUser, isSinoUser } from '../App';
import WorkReportModal from './WorkReportModal';
import SupervisorForwardModal from './SupervisorForwardModal';
import { formatIndianTime, formatDeadlineTime, formatIndianReportDate, formatDurationExact, parseUtcDate } from '../utils/timeUtils';
import { exportAoaToExcel } from '../utils/excelExport';
import ConfirmModal from './ConfirmModal';
import FilePreviewModal from './FilePreviewModal';
import SpotlightCard from './ios/SpotlightCard';
import ShinyText from './ios/ShinyText';
import AccountsCalendarTab from './AccountsCalendarTab';
import CompanyScheduleCalendar from './CompanyScheduleCalendar';

function ModalPortal({ children }) {
  if (typeof document === 'undefined') return null;
  return createPortal(children, document.body);
}

export default function AccountsDashboard({
  currentUser,
  theme = 'light',
  designers = [],
  managers = [],
  accountsStaff = [],
  director = null,
  onOpenTaskModal,
  onOpenAddDesignerModal,
  onOpenEditDesignerModal,
  onOpenEditManagerModal,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  onOpenHistory,
  historyCount = 0,
  pushUndoAction
}) {
  const isLight = theme === 'light';
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const checkIsAccountsUser = (u) => {
    if (!u) return false;
    const role = (u.role || '').toLowerCase();
    const spec = (u.specialization || '').toLowerCase();
    const dept = (u.department || '').toLowerCase();
    return role === 'accounts' || role === 'accountant' || role === 'finance' ||
           spec.includes('account') || spec.includes('finance') ||
           dept.includes('account') || dept.includes('finance') ||
           Number(u.id) === 88 || (u.name || '').toLowerCase().includes('sreeja');
  };

  // Multi-Page URL Mapping:
  // /accounts/daily-tasks -> 'daily_tasks' (First / Default)
  // /accounts/communications -> 'communications' (Second)
  // /accounts/purchases -> 'purchases' (Third)
  // /accounts/quotations -> 'quotations' (Fourth)
  // /accounts/work-confirmed -> 'work_confirmed' (Fifth)
  const getTabFromPath = (pathname) => {
    const cleanPath = pathname.replace(/\/+$/, '');
    if (cleanPath.endsWith('/company-calendar') || cleanPath.endsWith('/schedule')) return 'company_calendar';
    if (cleanPath.endsWith('/calendar')) return 'calendar';
    if (cleanPath.endsWith('/communications')) return 'communications';
    if (cleanPath.endsWith('/purchases') || cleanPath.endsWith('/purchase-orders')) return 'purchases';
    if (cleanPath.endsWith('/reports') || cleanPath.endsWith('/work-reports')) return 'work_reports';
    if (!isSourcingUser(currentUser)) {
      if (cleanPath.endsWith('/quotations')) return 'quotations';
      if (cleanPath.endsWith('/work-confirmed')) return 'work_confirmed';
    }
    if (cleanPath.endsWith('/daily-tasks')) return 'daily_tasks';
    return isSourcingUser(currentUser) ? 'purchases' : 'daily_tasks';
  };

  const getPathForTab = (tab) => {
    switch (tab) {
      case 'company_calendar': return '/accounts/company-calendar';
      case 'calendar': return '/accounts/calendar';
      case 'communications': return '/accounts/communications';
      case 'purchases': return '/accounts/purchases';
      case 'work_reports': return '/accounts/reports';
      case 'quotations': return isSourcingUser(currentUser) ? '/accounts/purchases' : '/accounts/quotations';
      case 'work_confirmed': return isSourcingUser(currentUser) ? '/accounts/purchases' : '/accounts/work-confirmed';
      case 'daily_tasks':
      default:
        return '/accounts/daily-tasks';
    }
  };

  const activeTab = getTabFromPath(location.pathname);
  const linkedRecord = new URLSearchParams(location.search).get('record');
  const showLinkedPurchase = !!linkedRecord && location.pathname.replace(/\/+$/, '') === '/accounts/purchases';
  const showLinkedWork = !!linkedRecord && activeTab === 'work_confirmed';

  // Normalize /accounts or unauthorized subtabs in browser address bar
  useEffect(() => {
    const cleanPath = location.pathname.replace(/\/+$/, '');
    if (cleanPath === '/accounts') {
      navigate(isSourcingUser(currentUser) ? '/accounts/purchases' : '/accounts/daily-tasks', { replace: true });
    } else if (isSourcingUser(currentUser) && (cleanPath.endsWith('/quotations') || cleanPath.endsWith('/work-confirmed'))) {
      navigate('/accounts/purchases', { replace: true });
    }
  }, [location.pathname, navigate, currentUser]);

  // Switching tabs navigates to that dedicated page route
  const handleTabChange = (newTab) => {
    navigate(getPathForTab(newTab), { preventScrollReset: true });
  };

  // Data States
  const [purchases, setPurchases] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [workConfirmed, setWorkConfirmed] = useState([]);
  const [dailyTasks, setDailyTasks] = useState([]);
  const [communications, setCommunications] = useState([]);
  const [quotations, setQuotations] = useState([]);
  const [loading, setLoading] = useState(false);

  // Sub-Tab State for Purchases Section: 'orders' | 'purchases'
  const [purchaseSubTab, setPurchaseSubTab] = useState(() => {
    const cleanPath = location.pathname.replace(/\/+$/, '');
    if (cleanPath.endsWith('/purchases')) return 'purchases';
    return 'orders';
  });

  useEffect(() => {
    const cleanPath = location.pathname.replace(/\/+$/, '');
    if (cleanPath.endsWith('/purchase-orders')) {
      setPurchaseSubTab('orders');
    } else if (showLinkedPurchase) {
      setPurchaseSubTab('purchases');
    }
  }, [location.pathname, showLinkedPurchase]);

  // Search & Filter States
  const [purchaseFilter, setPurchaseFilter] = useState('all');
  const [purchaseSearch, setPurchaseSearch] = useState('');
  const [poFilter, setPoFilter] = useState('all');
  const [poSearch, setPoSearch] = useState('');
  const [workFilter, setWorkFilter] = useState('all');
  const [workSearch, setWorkSearch] = useState('');
  const [commChannel, setCommChannel] = useState('accounts_team'); // 'accounts_team' | 'management' | 'front_office'
  const [taskUserFilter, setTaskUserFilter] = useState(() => (isSreejaUser(currentUser) || isSinoUser(currentUser)) ? String(currentUser?.id) : 'all');
  const [taskDateFilter, setTaskDateFilter] = useState(() => new Date().toISOString().split('T')[0]);
  const [quotationFilter, setQuotationFilter] = useState('all');
  const [quotationSearch, setQuotationSearch] = useState('');
  const [isWorkReportModalOpen, setIsWorkReportModalOpen] = useState(false);
  const [myWorkReports, setMyWorkReports] = useState([]);
  const [forwardModal, setForwardModal] = useState({ isOpen: false, report: null });
  const [approvingReportId, setApprovingReportId] = useState(null);
  const [supervisorReplyText, setSupervisorReplyText] = useState({});

  // Modal States
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState(null);
  const [savingPurchase, setSavingPurchase] = useState(false);
  const [purchaseFormError, setPurchaseFormError] = useState('');
  const [poModal, setPoModal] = useState({ isOpen: false, po: null });
  const [poConvertModal, setPoConvertModal] = useState({
    isOpen: false,
    po: null,
    invoiceNo: '',
    paidAmount: '',
    paymentMode: 'Bank Transfer',
    notes: ''
  });
  const [isCustomPoConvertPaymentMode, setIsCustomPoConvertPaymentMode] = useState(false);
  const [isWorkModalOpen, setIsWorkModalOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isQuotationModalOpen, setIsQuotationModalOpen] = useState(false);
  const [isConvertModalOpen, setIsConvertModalOpen] = useState(false);
  const [selectedQuoteForConvert, setSelectedQuoteForConvert] = useState(null);
  const [paymentRecordModal, setPaymentRecordModal] = useState({ open: false, purchase: null, amount: '', paymentMode: 'Bank Transfer', invoiceNo: '', notes: '' });
  const [paymentHistoryModal, setPaymentHistoryModal] = useState({ open: false, purchase: null });
  const [isCustomPaymentRecordMode, setIsCustomPaymentRecordMode] = useState(false);
  const [billingUpdateModal, setBillingUpdateModal] = useState({ open: false, work: null, advance: '', billNo: '', billAmount: '' });
  
  // Work Confirmed Project Folder States
  const [selectedFolderWork, setSelectedFolderWork] = useState(null);
  const [folderActiveTab, setFolderActiveTab] = useState('overview');
  const [jobCardForm, setJobCardForm] = useState({ no: '', date: '', notes: '' });
  const [isEditingFolderQuoteNo, setIsEditingFolderQuoteNo] = useState(false);
  const [folderQuoteNoInput, setFolderQuoteNoInput] = useState('');

  useEffect(() => {
    if (selectedFolderWork) {
      setJobCardForm({
        no: selectedFolderWork.job_card_no || '',
        date: selectedFolderWork.job_card_date || new Date().toISOString().split('T')[0],
        notes: selectedFolderWork.job_card_notes || ''
      });
      setFolderQuoteNoInput(selectedFolderWork.confirmed_quotation_no || '');
      setIsEditingFolderQuoteNo(false);
    }
  }, [selectedFolderWork?.id]);

  const handleSaveFolderQuoteNo = async (e) => {
    if (e) e.preventDefault();
    if (!selectedFolderWork) return;
    try {
      const trimmed = folderQuoteNoInput.trim();
      const res = await fetch(`/api/accounts/work-confirmed/${selectedFolderWork.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmed_quotation_no: trimmed
        })
      });
      const updated = await res.json();
      if (res.ok) {
        setSelectedFolderWork((prev) => prev ? { ...prev, ...updated, confirmed_quotation_no: trimmed, files: prev.files || [] } : prev);
        setWorkConfirmed((prev) => prev.map((w) => w.id === selectedFolderWork.id ? { ...w, ...updated, confirmed_quotation_no: trimmed, files: w.files || [] } : w));
        setIsEditingFolderQuoteNo(false);
        showSystemAlert(trimmed ? `Quotation reference set to #${trimmed}` : 'Project marked as Direct Order (no quote #)', 'Quotation Reference Updated', 'success');
      }
    } catch (err) {
      console.error('Error saving quote no:', err);
    }
  };

  const handleSaveJobCardInfo = async (workId, jobCardNo, jobCardDate, jobCardNotes) => {
    try {
      const res = await fetch(`/api/accounts/work-confirmed/${workId}/job-card`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          job_card_no: jobCardNo,
          job_card_date: jobCardDate,
          job_card_notes: jobCardNotes
        })
      });
      const data = await res.json();
      if (res.ok && data.work) {
        setSelectedFolderWork((prev) => prev ? { ...prev, ...data.work } : prev);
        setWorkConfirmed((prev) => prev.map((w) => w.id === workId ? { ...w, ...data.work } : w));
        showSystemAlert(`Job Card #${jobCardNo} saved successfully.`, 'Job Card Saved', 'success');
      }
    } catch (err) {
      console.error('Error saving job card:', err);
    }
  };
 // 'overview' | 'design' | 'quotation' | 'bill' | 'other'
  const [folderUploading, setFolderUploading] = useState(false);
  const [renameModal, setRenameModal] = useState({
    isOpen: false,
    file: null,
    newName: '',
    submitting: false
  });
  const [previewFile, setPreviewFile] = useState(null);
  const [folderNewBill, setFolderNewBill] = useState({
    invoice_no: '',
    amount: '',
    type: 'Tax Invoice',
    date: new Date().toISOString().split('T')[0],
    notes: ''
  });
  const [isFolderAddingBill, setIsFolderAddingBill] = useState(false);
  const [folderEditProjectForm, setFolderEditProjectForm] = useState(null);
  const [isFolderEditingProject, setIsFolderEditingProject] = useState(false);

  // In-System Custom Confirmation & Alert Dialog States
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    title: 'Confirmation Required',
    message: '',
    subMessage: '',
    confirmText: 'Confirm',
    cancelText: 'Cancel',
    isDanger: true,
    icon: Trash2,
    onConfirm: null
  });

  const [alertDialog, setAlertDialog] = useState({
    isOpen: false,
    title: 'Notice',
    message: '',
    type: 'warning' // 'warning' | 'error' | 'info'
  });

  const showSystemAlert = (message, title = 'Notice', type = 'warning') => {
    setAlertDialog({
      isOpen: true,
      title,
      message,
      type
    });
  };

  // New Purchase Form
  const [purchaseForm, setPurchaseForm] = useState({
    purchase_no: '',
    vendor_name: '',
    vendor_phone: '',
    vendor_gst: '',
    category: 'Raw Materials',
    purchase_destination: '',
    site_name: '',
    description: '',
    amount: '',
    paid_amount: '',
    payment_mode: 'Bank Transfer',
    bill_date: new Date().toISOString().split('T')[0],
    due_date: '',
    invoice_no: '',
    notes: ''
  });

  // New Work Confirmed Form
  const [workForm, setWorkForm] = useState({
    project_name: '',
    client_name: '',
    client_phone: '',
    client_email: '',
    project_category: 'Signage',
    confirmed_design_info: '',
    confirmed_quotation_no: '',
    quotation_amount: '',
    advance_received: '',
    designer_assigned: '',
    production_status: 'Confirmed / In Progress',
    notes: ''
  });

  // New Task Form & Assignment Mode ('self' | 'assign')
  const [taskAssignmentMode, setTaskAssignmentMode] = useState(() => isSreejaUser(currentUser) ? 'self' : 'assign');
  const [taskForm, setTaskForm] = useState(() => {
    const today = new Date().toISOString().split('T')[0];
    const isSreeja = isSreejaUser(currentUser);
    return {
      user_id: isSreeja && currentUser ? currentUser.id : '',
      assigned_to_name: isSreeja && currentUser ? currentUser.name : '',
      title: '',
      description: '',
      category: isSreeja ? 'Purchases' : 'Purchase & Vendor Payment',
      task_date: today,
      priority: 'medium',
      deadline_at: `${today}T18:00`,
      is_midday: false,
      notes: ''
    };
  });

  // New Quotation Form
  const [quotationForm, setQuotationForm] = useState({
    quotation_no: '',
    client_name: '',
    client_phone: '',
    project_title: '',
    department: 'Signage',
    estimated_amount: '',
    status: 'draft',
    quotation_date: new Date().toISOString().split('T')[0],
    valid_until: '',
    prepared_by: currentUser?.name || 'Accounts Staff',
    scope_of_work: '',
    notes: ''
  });

  // Convert Form
  const [convertForm, setConvertForm] = useState({
    advance_received: '',
    designer_assigned: '',
    notes: ''
  });

  // Custom Category & Field States
  const [customTaskCategories, setCustomTaskCategories] = useState(() => {
    try {
      const saved = localStorage.getItem('accounts_custom_task_cats');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [isTaskCustomCat, setIsTaskCustomCat] = useState(false);
  const [customTaskCatInput, setCustomTaskCatInput] = useState('');

  const [customTaskPriorities, setCustomTaskPriorities] = useState(() => {
    try {
      const saved = localStorage.getItem('accounts_custom_task_priorities');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [isTaskCustomPriority, setIsTaskCustomPriority] = useState(false);
  const [customTaskPriorityInput, setCustomTaskPriorityInput] = useState('');

  const getTodayDateStr = () => new Date().toISOString().split('T')[0];
  const getTomorrowDateStr = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  };

  const [customPurchaseCategories, setCustomPurchaseCategories] = useState(() => {
    try {
      const saved = localStorage.getItem('accounts_custom_purchase_cats');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [isPurchaseCustomCat, setIsPurchaseCustomCat] = useState(false);
  const [customPurchaseCatInput, setCustomPurchaseCatInput] = useState('');

  const [customWorkCategories, setCustomWorkCategories] = useState(() => {
    try {
      const saved = localStorage.getItem('accounts_custom_work_cats');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [isWorkCustomCat, setIsWorkCustomCat] = useState(false);
  const [customWorkCatInput, setCustomWorkCatInput] = useState('');

  const [customQuotationDepts, setCustomQuotationDepts] = useState(() => {
    try {
      const saved = localStorage.getItem('accounts_custom_quote_depts');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [isQuotationCustomDept, setIsQuotationCustomDept] = useState(false);
  const [customQuotationDeptInput, setCustomQuotationDeptInput] = useState('');

  // Message Form
  const [chatMessage, setChatMessage] = useState('');
  const [chatPriority, setChatPriority] = useState('normal');
  const chatEndRef = useRef(null);
  const chatFeedRef = useRef(null);

  // Live Stopwatch Ticker for active daily tasks
  const [activeTaskTimerId, setActiveTaskTimerId] = useState(null);
  const [timerTick, setTimerTick] = useState(0);

  // WhatsApp-Style Group / Channel Members Management
  const [channels, setChannels] = useState([
    {
      key: 'accounts_team',
      name: 'Accounts Department Channel',
      shortName: 'Accounts Team',
      description: 'Internal team dispatch, daily accounting logs, cashbook reconciliation, and purchase reviews.',
      scope: 'Accounts & Finance Internal',
      members: []
    },
    {
      key: 'management',
      name: 'Management & Accounts Channel',
      shortName: 'Management & Director',
      description: 'Executive channel with Managing Director and Operations Management for major budget and payment authorizations.',
      scope: 'Executive & Strategic Oversight',
      members: []
    },
    {
      key: 'front_office',
      name: 'Front Office & Billing Coordination',
      shortName: 'Front Office & Staff',
      description: 'Coordination channel with front office desk for token receipts, confirmed work advance collection, and dispatch clearance.',
      scope: 'Front Office Operations',
      members: []
    }
  ]);
  const [allCompanyUsers, setAllCompanyUsers] = useState([]);

  const accountsUsers = useMemo(() => {
    let list = (accountsStaff && accountsStaff.length > 0)
      ? [...accountsStaff]
      : (allCompanyUsers || []).filter(checkIsAccountsUser);

    if (isSajithaUser(currentUser)) {
      // Sajitha Manoj can allocate tasks to Front Office Managers, Shinod N T, Pratheesh K S, Shyam Murali, Ajeesh Vijayan (Purchase Manager), Binu Ajith (Housekeeping), Sunil C M, and Accounts staff
      const pool = [
        ...(allCompanyUsers || []),
        ...(managers || []),
        { id: 16, name: 'Sreelakshmi R', specialization: 'Front Office Manager 1', role: 'manager' },
        { id: 17, name: 'Neethu Vijayan', specialization: 'Front Office Manager 2', role: 'manager' },
        { id: 33, name: 'Shinod N T', specialization: 'Project Head - Signage', role: 'management' },
        { id: 21, name: 'Pratheesh K S', specialization: 'Project Head - Interior & Exterior', role: 'management' },
        { id: 28, name: 'Shyam Murali', specialization: 'Estimator & Costing', role: 'management' },
        { id: 34, name: 'Ajeesh Vijayan', specialization: 'Purchase Manager', role: 'management', department: 'Purchase & Sourcing' },
        { id: 43, name: 'Binu Ajith', specialization: 'Housekeeping', role: 'employee', department: 'Facility & Maintenance' },
        { id: 79, name: 'Sunil C M', specialization: 'Housekeeping', role: 'employee', department: 'Facility & Maintenance' }
      ];
      const targetIds = [16, 17, 33, 21, 28, 34, 43, 79];
      const additionalAssignees = pool.filter(u => {
        const id = Number(u.id);
        const name = (u.name || '').toLowerCase();
        const spec = (u.specialization || '').toLowerCase();
        if (targetIds.includes(id)) return true;
        if (spec.includes('front office')) return true;
        if (name.includes('shinod')) return true;
        if (name.includes('pratheesh')) return true;
        if (name.includes('shyam murali') || spec.includes('estimator')) return true;
        if (name.includes('ajeesh') || (spec.includes('purchase') && spec.includes('manager'))) return true;
        if (name.includes('binu') || name.includes('sunil c m') || spec.includes('housekeeping') || spec.includes('house keeping')) return true;
        return false;
      }).map(u => {
        const id = Number(u.id);
        if (id === 34) {
          return { ...u, specialization: 'Purchase Manager' };
        }
        if (id === 43) {
          return { ...u, specialization: 'Housekeeping' };
        }
        if (id === 79) {
          return { ...u, specialization: 'Housekeeping' };
        }
        return u;
      });

      const userMap = new Map();
      list.forEach(u => userMap.set(Number(u.id), u));
      additionalAssignees.forEach(u => userMap.set(Number(u.id), u));
      list = Array.from(userMap.values());
    }

    if (isRebeeshUser(currentUser)) {
      // Rebeesh K S (Finance Manager) can allocate tasks to Ajeesh Vijayan (Purchase Manager), Front Office Managers, and Accounts staff
      const pool = [
        ...(allCompanyUsers || []),
        ...(managers || []),
        { id: 16, name: 'Sreelakshmi R', specialization: 'Front Office Manager 1', role: 'manager' },
        { id: 17, name: 'Neethu Vijayan', specialization: 'Front Office Manager 2', role: 'manager' },
        { id: 34, name: 'Ajeesh Vijayan', specialization: 'Purchase Manager', role: 'management', department: 'Purchase & Sourcing' }
      ];
      const targetIds = [16, 17, 34];
      const additionalAssignees = pool.filter(u => {
        const id = Number(u.id);
        const name = (u.name || '').toLowerCase();
        const spec = (u.specialization || '').toLowerCase();
        if (targetIds.includes(id)) return true;
        if (spec.includes('front office')) return true;
        if (name.includes('ajeesh') || (spec.includes('purchase') && spec.includes('manager'))) return true;
        return false;
      }).map(u => {
        const id = Number(u.id);
        if (id === 34) {
          return { ...u, specialization: 'Purchase Manager' };
        }
        return u;
      });

      const userMap = new Map();
      list.forEach(u => userMap.set(Number(u.id), u));
      additionalAssignees.forEach(u => userMap.set(Number(u.id), u));
      list = Array.from(userMap.values());
    }

    return [...list].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [accountsStaff, allCompanyUsers, managers, currentUser]);

  // If redirected with ?action=new-task, auto-launch the Task modal
  useEffect(() => {
    if (searchParams.get('action') === 'new-task') {
      const isSreeja = isSreejaUser(currentUser);
      const defaultUser = isSreeja ? currentUser : (checkIsAccountsUser(currentUser) ? currentUser : (accountsUsers[0] || currentUser));
      setTaskAssignmentMode(isSreeja ? 'self' : 'assign');
      setTaskForm(prev => ({
        ...prev,
        user_id: defaultUser ? defaultUser.id : '',
        assigned_to_name: defaultUser ? defaultUser.name : '',
        task_date: new Date().toISOString().split('T')[0]
      }));
      setIsTaskModalOpen(true);
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('action');
      setSearchParams(nextParams, { replace: true });
    }
  }, [searchParams, accountsUsers, currentUser, setSearchParams]);

  const [isGroupInfoOpen, setIsGroupInfoOpen] = useState(false);
  const [isAddParticipantOpen, setIsAddParticipantOpen] = useState(false);
  const [memberFilterSearch, setMemberFilterSearch] = useState('');
  const [addMemberSearch, setAddMemberSearch] = useState('');
  const [selectedParticipantIds, setSelectedParticipantIds] = useState([]);
  const [isAddingParticipants, setIsAddingParticipants] = useState(false);
  const [addingSingleId, setAddingSingleId] = useState(null);

  // Personal 1-on-1 Direct Chat States
  const [commMode, setCommMode] = useState('channel'); // 'channel' | 'direct'
  const [mobileCommView, setMobileCommView] = useState('list'); // 'list' | 'chat' for mobile/tablet responsive view
  const [selectedContact, setSelectedContact] = useState(null); // active 1-on-1 colleague user
  const [personalChatSearch, setPersonalChatSearch] = useState('');
  const [isNewPersonalChatOpen, setIsNewPersonalChatOpen] = useState(false);
  const [newChatSearch, setNewChatSearch] = useState('');
  const [selectedUserForProfile, setSelectedUserForProfile] = useState(null);

  // Message Editing & Deletion Action States
  const [editingMessage, setEditingMessage] = useState(null); // { id, message, ... }
  const [editInputText, setEditInputText] = useState('');
  const [messageActionMenuId, setMessageActionMenuId] = useState(null); // active message dropdown ID
  const markedReadIdsRef = useRef(new Set());

  // WhatsApp-Style Message Info State (who viewed & exact timestamp)
  const [messageInfoModal, setMessageInfoModal] = useState({
    isOpen: false,
    messageId: null,
    loading: false,
    data: null,
    error: null
  });

  // Dynamic Create Group Channel States
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  const [createGroupForm, setCreateGroupForm] = useState({
    name: '',
    short_name: '',
    description: '',
    scope: 'General Team Coordination',
    icon: 'Users',
    members: []
  });
  const [createGroupMemberSearch, setCreateGroupMemberSearch] = useState('');

  useEffect(() => {
    let interval = null;
    if (activeTaskTimerId) {
      interval = setInterval(() => {
        setTimerTick(t => t + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [activeTaskTimerId]);

  // Helper: Merge and deduplicate files by ID
  const mergeUniqueFiles = (existingFiles = [], incomingFiles = []) => {
    const map = new Map();
    [...(incomingFiles || []), ...(existingFiles || [])].forEach((f) => {
      if (f && f.id) {
        const numId = Number(f.id);
        if (!map.has(numId)) {
          map.set(numId, f);
        }
      }
    });
    return Array.from(map.values()).sort((a, b) => Number(b.id) - Number(a.id));
  };

  // Dedicated real-time communications sync
  const syncCommunications = useCallback(async () => {
    try {
      const myId = currentUser?.id;
      const commsUrl = myId
        ? `/api/accounts/communications?user_id=${myId}&_t=${Date.now()}`
        : `/api/accounts/communications?_t=${Date.now()}`;
      const res = await fetch(commsUrl, { cache: 'no-store' });
      if (res.ok) {
        const msgs = await res.json();
        if (Array.isArray(msgs)) {
          setCommunications((prev) => {
            if (prev.length === msgs.length && prev[prev.length - 1]?.id === msgs[msgs.length - 1]?.id) {
              const prevLast = prev[prev.length - 1];
              const newLast = msgs[msgs.length - 1];
              if (prevLast?.updated_at === newLast?.updated_at && prevLast?.read_count === newLast?.read_count) {
                return prev;
              }
            }
            return msgs;
          });
        }
      }
    } catch (e) {
      // quiet fail on background sync
    }
  }, [currentUser?.id]);

  // Real-time live polling & focus sync when on Communications tab (2.5s interval fallback)
  useEffect(() => {
    if (activeTab !== 'communications') return;

    syncCommunications();
    const interval = setInterval(syncCommunications, 2500);
    const handleFocus = () => syncCommunications();
    window.addEventListener('focus', handleFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
    };
  }, [activeTab, syncCommunications]);

  // Fetch all accounts data
  const fetchData = async () => {
    try {
      setLoading(true);
      const commsUrl = currentUser?.id
        ? `/api/accounts/communications?user_id=${currentUser.id}`
        : '/api/accounts/communications';
      const channelsUrl = currentUser?.id
        ? `/api/accounts/channels?user_id=${currentUser.id}`
        : '/api/accounts/channels';
      const reportsUrl = currentUser?.id
        ? `/api/work-reports?userId=${currentUser.id}&includeReceived=true`
        : null;
      const [resPurchases, resPurchaseOrders, resWork, resTasks, resComms, resQuotes, resChannels, resUsers, resGeneralTasks, resWorkReports] = await Promise.all([
        fetch('/api/accounts/purchases').then(r => r.json()),
        fetch('/api/accounts/purchase-orders').then(r => r.json()),
        fetch('/api/accounts/work-confirmed').then(r => r.json()),
        fetch(`/api/accounts/daily-tasks?t=${Date.now()}`, { cache: 'no-store' }).then(r => r.json()),
        fetch(commsUrl).then(r => r.json()),
        fetch('/api/accounts/quotations').then(r => r.json()),
        fetch(channelsUrl).then(r => r.json()),
        fetch('/api/users').then(r => r.json()),
        fetch('/api/tasks').then(r => r.ok ? r.json() : []).catch(() => []),
        reportsUrl ? fetch(reportsUrl).then(r => r.ok ? r.json() : []).catch(() => []) : Promise.resolve([])
      ]);

      if (Array.isArray(resPurchases)) setPurchases(resPurchases);
      if (Array.isArray(resPurchaseOrders)) setPurchaseOrders(resPurchaseOrders);
      if (Array.isArray(resWork)) setWorkConfirmed(resWork);

      let mergedTasks = Array.isArray(resTasks) ? [...resTasks] : [];
      if (Array.isArray(resGeneralTasks) && currentUser?.id) {
        const generalMyTasks = resGeneralTasks
          .filter(gt => Number(gt.user_id) === Number(currentUser.id))
          .map(gt => ({
            id: `gen-${gt.id}`,
            user_id: gt.user_id,
            assigned_to_name: gt.user_name || currentUser.name,
            assigned_by_id: gt.assigned_by_id,
            assigned_by_name: gt.assigned_by_name || 'Management',
            is_self_task: gt.assigned_by_id === gt.user_id ? 1 : 0,
            title: gt.title,
            description: gt.description || '',
            category: 'Daily Tasks',
            task_date: gt.task_date || gt.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
            priority: gt.priority || 'medium',
            status: gt.status || 'pending',
            created_at: gt.created_at
          }));
        generalMyTasks.forEach(gmt => {
          if (!mergedTasks.some(mt => mt.title === gmt.title && mt.task_date === gmt.task_date)) {
            mergedTasks.unshift(gmt);
          }
        });
      }
      setDailyTasks(mergedTasks);
      if (Array.isArray(resWorkReports)) setMyWorkReports(resWorkReports);
      if (Array.isArray(resComms)) setCommunications(resComms);
      if (Array.isArray(resQuotes)) setQuotations(resQuotes);
      if (Array.isArray(resChannels)) setChannels(resChannels);
      if (Array.isArray(resUsers)) setAllCompanyUsers(resUsers);
    } catch (err) {
      console.error('Error fetching accounts data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const handleAccountsRefresh = (e) => {
      if (e?.detail?.type === 'task_deleted' && e.detail.taskId) {
        setDailyTasks((prev) => prev.filter((t) => t.id !== e.detail.taskId));
      } else if (e?.detail?.type === 'task_restored' && e.detail.task) {
        setDailyTasks((prev) => {
          if (prev.some((t) => t.id === e.detail.task.id)) return prev;
          return [e.detail.task, ...prev];
        });
      }
      fetchData();
    };
    window.addEventListener('accounts_erp_refresh', handleAccountsRefresh);
    window.addEventListener('sourcing_update', handleAccountsRefresh);
    return () => {
      window.removeEventListener('accounts_erp_refresh', handleAccountsRefresh);
      window.removeEventListener('sourcing_update', handleAccountsRefresh);
    };
  }, [currentUser?.id]);

  // Dismiss message dropdown menu on click outside or escape
  useEffect(() => {
    const handleCloseMenu = () => setMessageActionMenuId(null);
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMessageActionMenuId(null);
    };
    if (messageActionMenuId) {
      document.addEventListener('click', handleCloseMenu);
      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.removeEventListener('click', handleCloseMenu);
        document.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [messageActionMenuId]);

  // Close active modal popup on Escape key press
  useEffect(() => {
    const handleEscapeModal = (e) => {
      if (e.key !== 'Escape') return;
      if (renameModal.isOpen) { setRenameModal({ isOpen: false, file: null, newName: '', submitting: false }); return; }
      if (previewFile) { setPreviewFile(null); return; }
      if (messageInfoModal.isOpen) { setMessageInfoModal({ isOpen: false, messageId: null, loading: false, data: null, error: null }); return; }
      if (alertDialog.isOpen) { setAlertDialog(prev => ({ ...prev, isOpen: false })); return; }
      if (confirmDialog.isOpen) { setConfirmDialog(prev => ({ ...prev, isOpen: false })); return; }
      if (selectedFolderWork) {
        setSelectedFolderWork(null);
        setIsFolderAddingBill(false);
        setIsFolderEditingProject(false);
        return;
      }
      if (selectedUserForProfile) { setSelectedUserForProfile(null); return; }
      if (isAddParticipantOpen) { setIsAddParticipantOpen(false); setAddMemberSearch(''); setSelectedParticipantIds([]); return; }
      if (isGroupInfoOpen) { setIsGroupInfoOpen(false); setMemberFilterSearch(''); return; }
      if (isNewPersonalChatOpen) { setIsNewPersonalChatOpen(false); setNewChatSearch(''); return; }
      if (isCreateGroupOpen) { setIsCreateGroupOpen(false); return; }
      if (isConvertModalOpen) { setIsConvertModalOpen(false); return; }
      if (billingUpdateModal.open) { setBillingUpdateModal({ open: false, work: null, advance: '', billNo: '', billAmount: '' }); return; }
      if (paymentHistoryModal.open) {
        setPaymentHistoryModal({ open: false, purchase: null });
        return;
      }
      if (paymentRecordModal.open) {
        setPaymentRecordModal({ open: false, purchase: null, amount: '', paymentMode: 'Bank Transfer', invoiceNo: '', notes: '' });
        setIsCustomPaymentRecordMode(false);
        return;
      }
      if (isQuotationModalOpen) { setIsQuotationModalOpen(false); return; }
      if (isTaskModalOpen) { setIsTaskModalOpen(false); return; }
      if (isWorkModalOpen) { setIsWorkModalOpen(false); return; }
      if (isPurchaseModalOpen) { setIsPurchaseModalOpen(false); return; }
    };
    window.addEventListener('keydown', handleEscapeModal);
    return () => window.removeEventListener('keydown', handleEscapeModal);
  }, [
    previewFile, messageInfoModal.isOpen, alertDialog.isOpen, confirmDialog.isOpen,
    selectedFolderWork, selectedUserForProfile, isAddParticipantOpen, isGroupInfoOpen,
    isNewPersonalChatOpen, isCreateGroupOpen, isConvertModalOpen, billingUpdateModal.open,
    paymentRecordModal.open, paymentHistoryModal.open, isQuotationModalOpen, isTaskModalOpen, isWorkModalOpen, isPurchaseModalOpen
  ]);

  // Socket.IO real-time listener for communications & channel membership
  useEffect(() => {
    let socket = null;
    try {
      socket = io(window.location.origin, {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000
      });
      socket.on('connect', () => {
        syncCommunications();
      });
      socket.on('reconnect', () => {
        syncCommunications();
      });
      socket.on('accounts_communication_message', (newMsg) => {
        if (!newMsg || !newMsg.id) return;

        setCommunications((prev) => {
          if (prev.some((m) => m.id === newMsg.id)) return prev;
          const myId = Number(currentUser?.id);
          const isDirectorOrDev = currentUser?.role === 'director' || currentUser?.role === 'developer';

          // Personal 1-on-1 direct message
          if (newMsg.channel === 'direct') {
            if (isDirectorOrDev || Number(newMsg.sender_id) === myId || Number(newMsg.recipient_id) === myId) {
              if (Number(newMsg.sender_id) !== myId) {
                playNotificationChime('chime');
              }
              return [...prev, newMsg];
            }
            return prev;
          }

          // Group channel message
          if (isDirectorOrDev) {
            if (Number(newMsg.sender_id) !== myId) {
              playNotificationChime('chime');
            }
            return [...prev, newMsg];
          }

          if (Array.isArray(newMsg.member_user_ids)) {
            if (!newMsg.member_user_ids.includes(myId)) return prev;
          }

          if (Number(newMsg.sender_id) !== myId) {
            playNotificationChime('chime');
          }
          return [...prev, newMsg];
        });

        // Instant background sync to update message states
        syncCommunications();
      });
      socket.on('accounts_communication_updated', (updatedMsg) => {
        setCommunications((prev) =>
          prev.map((m) => (m.id === updatedMsg.id ? { ...m, ...updatedMsg } : m))
        );
      });
      socket.on('accounts_communication_deleted', ({ id, hard }) => {
        if (hard) {
          setCommunications((prev) => prev.filter((m) => m.id !== id));
        } else {
          setCommunications((prev) =>
            prev.map((m) => (m.id === id ? { ...m, is_deleted: 1 } : m))
          );
        }
      });
      socket.on('accounts_messages_read', ({ message_ids, user_id, user_name, viewed_at }) => {
        const myId = Number(currentUser?.id);
        const isMe = Number(user_id) === myId;
        setCommunications((prev) =>
          prev.map((m) => {
            if (message_ids && message_ids.includes(m.id)) {
              const currentCount = Number(m.read_count || 0);
              const isDirectRecipient = m.channel === 'direct' && Number(m.recipient_id) === Number(user_id);
              return {
                ...m,
                read_count: currentCount + 1,
                direct_read_at: isDirectRecipient ? (m.direct_read_at || viewed_at) : m.direct_read_at,
                read_by_me: isMe ? 1 : m.read_by_me
              };
            }
            return m;
          })
        );

        setMessageInfoModal((curr) => {
          if (curr.isOpen && curr.messageId && message_ids && message_ids.includes(curr.messageId)) {
            fetch(`/api/accounts/communications/${curr.messageId}/info`)
              .then((r) => r.json())
              .then((data) => {
                setMessageInfoModal((c) =>
                  c.isOpen && c.messageId === curr.messageId ? { ...c, data, loading: false } : c
                );
              })
              .catch(() => {});
          }
          return curr;
        });
      });
      socket.on('accounts_channel_members_updated', ({ channel_key, channelKey, members, action, member, user_id }) => {
        const targetKey = channel_key || channelKey;
        const myId = Number(currentUser?.id);

        // If current user was removed from the channel
        if (action === 'removed' && Number(user_id) === myId) {
          setChannels((prev) => prev.filter((ch) => ch.key !== targetKey));
          setCommunications((prev) => prev.filter((m) => m.channel !== targetKey));
          setCommChannel((prev) => (prev === targetKey ? 'accounts_team' : prev));
          return;
        }

        // If current user was added to the channel
        if (action === 'added' && member && Number(member.user_id) === myId) {
          const chUrl = myId ? `/api/accounts/channels?user_id=${myId}` : '/api/accounts/channels';
          const cmUrl = myId ? `/api/accounts/communications?user_id=${myId}` : '/api/accounts/communications';
          fetch(chUrl).then(r => r.json()).then(chList => {
            if (Array.isArray(chList)) setChannels(chList);
          });
          fetch(cmUrl).then(r => r.json()).then(msgs => {
            if (Array.isArray(msgs)) setCommunications(msgs);
          });
          return;
        }

        if (Array.isArray(members)) {
          setChannels((prev) =>
            prev.map((ch) =>
              ch.key === targetKey ? { ...ch, members, memberCount: members.length } : ch
            )
          );
        } else if (action === 'admin_toggled' && member) {
          setChannels((prev) =>
            prev.map((ch) => {
              if (ch.key === targetKey) {
                const updatedMembers = (ch.members || []).map((m) =>
                  Number(m.user_id) === Number(member.user_id) ? { ...m, is_admin: member.is_admin } : m
                );
                return { ...ch, members: updatedMembers };
              }
              return ch;
            })
          );
        } else {
          const chUrl = myId ? `/api/accounts/channels?user_id=${myId}` : '/api/accounts/channels';
          fetch(chUrl).then(r => r.json()).then(chList => {
            if (Array.isArray(chList)) setChannels(chList);
          });
        }
      });
      socket.on('accounts_channel_created', (newChannel) => {
        const myId = Number(currentUser?.id);
        const isMem = (newChannel.members || []).some((m) => Number(m.user_id) === myId);
        if (isMem) {
          setChannels((prev) => {
            if (prev.some((c) => c.key === newChannel.key)) return prev;
            return [...prev, newChannel];
          });
        }
      });
      socket.on('accounts_channel_deleted', ({ channelKey }) => {
        setChannels((prev) => prev.filter((c) => c.key !== channelKey));
        setCommChannel((prev) => (prev === channelKey ? 'accounts_team' : prev));
      });

      socket.on('accounts_work_file_uploaded', ({ work_id, files }) => {
        setWorkConfirmed((prev) =>
          prev.map((w) => {
            if (w.id === work_id) {
              return { ...w, files: mergeUniqueFiles(w.files || [], files) };
            }
            return w;
          })
        );
        setSelectedFolderWork((prev) => {
          if (prev && prev.id === work_id) {
            return { ...prev, files: mergeUniqueFiles(prev.files || [], files) };
          }
          return prev;
        });
      });

      socket.on('accounts_work_file_deleted', ({ work_id, file_id }) => {
        setWorkConfirmed((prev) =>
          prev.map((w) => {
            if (w.id === work_id) {
              return { ...w, files: (w.files || []).filter((f) => f.id !== file_id) };
            }
            return w;
          })
        );
        setSelectedFolderWork((prev) => {
          if (prev && prev.id === work_id) {
            return { ...prev, files: (prev.files || []).filter((f) => f.id !== file_id) };
          }
          return prev;
        });
      });

      socket.on('accounts_work_file_renamed', ({ work_id, file_id, file: updatedFile }) => {
        setWorkConfirmed((prev) =>
          prev.map((w) => {
            if (w.id === work_id) {
              return {
                ...w,
                files: (w.files || []).map((f) => (f.id === file_id ? { ...f, ...updatedFile } : f))
              };
            }
            return w;
          })
        );
        setSelectedFolderWork((prev) => {
          if (prev && prev.id === work_id) {
            return {
              ...prev,
              files: (prev.files || []).map((f) => (f.id === file_id ? { ...f, ...updatedFile } : f))
            };
          }
          return prev;
        });
      });

      socket.on('accounts_purchase_created', (purchase) => {
        setPurchases(prev => [purchase, ...prev.filter(p => Number(p.id) !== Number(purchase.id))]);
      });
      socket.on('accounts_purchase_updated', (purchase) => {
        setPurchases(prev => prev.map(p => Number(p.id) === Number(purchase.id) ? purchase : p));
      });
      socket.on('accounts_purchase_deleted', ({ id }) => {
        setPurchases(prev => prev.filter(p => Number(p.id) !== Number(id)));
      });
      socket.on('accounts_work_confirmed_created', (newWork) => {
        if (!newWork || !newWork.id) return;
        setWorkConfirmed((prev) => {
          if (prev.some((w) => Number(w.id) === Number(newWork.id))) {
            return prev.map((w) => (Number(w.id) === Number(newWork.id) ? { ...w, ...newWork } : w));
          }
          return [{ ...newWork, files: newWork.files || [] }, ...prev];
        });
      });

      socket.on('accounts_work_confirmed_updated', (updatedWork) => {
        if (!updatedWork || !updatedWork.id) return;
        setWorkConfirmed((prev) =>
          prev.map((w) => (w.id === updatedWork.id ? { ...w, ...updatedWork, files: updatedWork.files || w.files || [] } : w))
        );
        setSelectedFolderWork((prev) => {
          if (prev && prev.id === updatedWork.id) {
            return { ...prev, ...updatedWork, files: updatedWork.files || prev.files || [] };
          }
          return prev;
        });
      });

      socket.on('accounts_work_confirmed_deleted', ({ id }) => {
        setWorkConfirmed((prev) => prev.filter((w) => w.id !== Number(id)));
        setSelectedFolderWork((prev) => (prev && prev.id === Number(id) ? null : prev));
      });

      socket.on('accounts_task_created', (newTask) => {
        if (!newTask || !newTask.id) return;
        setDailyTasks((prev) => {
          if (prev.some((t) => t.id === newTask.id)) return prev;
          return [newTask, ...prev];
        });
      });

      socket.on('accounts_task_updated', (updatedTask) => {
        if (!updatedTask || !updatedTask.id) return;
        setDailyTasks((prev) =>
          prev.map((t) => (t.id === updatedTask.id ? { ...t, ...updatedTask } : t))
        );
      });

      socket.on('accounts_task_deleted', ({ id }) => {
        if (!id) return;
        setDailyTasks((prev) => prev.filter((t) => t.id !== Number(id)));
      });
    } catch (err) {
      console.error('Socket communication listener error:', err);
    }
    return () => {
      if (socket) socket.disconnect();
    };
  }, [currentUser?.id]);

  // Role Badge Formatter
  const getUserRoleBadge = (user) => {
    if (!user) return 'Staff';
    if (user.role === 'accounts' || user.role === 'accountant') return 'Accounts & Finance';
    if (user.role === 'director') return 'Managing Director';
    if (user.role === 'developer') return 'Software Developer';
    if (user.role === 'manager') return 'Front Office Manager';
    if (user.role === 'designer') {
      return user.department ? `${user.department} Designer` : 'Designer';
    }
    if (user.role === 'management') return 'Management';
    return user.role;
  };

  // Direct 1-on-1 Contacts list computed from allCompanyUsers and direct communications
  // Designers are excluded as per workflow requirements (only Accounts, Management, Front Office, and Dev)
  const directContacts = useMemo(() => {
    if (!allCompanyUsers || allCompanyUsers.length === 0) return [];
    const myId = Number(currentUser?.id);

    const list = allCompanyUsers
      .filter((u) => Number(u.id) !== myId)
      .map((u) => {
        const uId = Number(u.id);
        const msgs = communications.filter(
          (c) =>
            c.channel === 'direct' &&
            ((Number(c.sender_id) === myId && Number(c.recipient_id) === uId) ||
              (Number(c.sender_id) === uId && Number(c.recipient_id) === myId))
        );
        const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;

        return {
          ...u,
          lastMsgText: lastMsg ? lastMsg.message : null,
          lastMsgTime: lastMsg ? lastMsg.created_at : null,
          lastMsgSenderId: lastMsg ? Number(lastMsg.sender_id) : null,
          lastMsgPriority: lastMsg ? lastMsg.priority : 'normal',
          totalDirectMessages: msgs.length
        };
      });

    // Sort contacts: those with active conversations first (most recent message first), then alphabetical
    list.sort((a, b) => {
      if (a.lastMsgTime && b.lastMsgTime) {
        return new Date(b.lastMsgTime) - new Date(a.lastMsgTime);
      }
      if (a.lastMsgTime && !b.lastMsgTime) return -1;
      if (!a.lastMsgTime && b.lastMsgTime) return 1;
      return (a.name || '').localeCompare(b.name || '');
    });

    return list;
  }, [allCompanyUsers, communications, currentUser]);

  // Filtered direct contacts for sidebar search
  const filteredDirectContacts = useMemo(() => {
    if (!personalChatSearch.trim()) return directContacts;
    const q = personalChatSearch.toLowerCase();
    return directContacts.filter(
      (c) =>
        c.name?.toLowerCase().includes(q) ||
        c.role?.toLowerCase().includes(q) ||
        c.department?.toLowerCase().includes(q) ||
        c.lastMsgText?.toLowerCase().includes(q)
    );
  }, [directContacts, personalChatSearch]);

  // Default select first contact in direct mode if none selected
  useEffect(() => {
    if (commMode === 'direct' && !selectedContact && directContacts.length > 0) {
      setSelectedContact(directContacts[0]);
    }
  }, [commMode, selectedContact, directContacts]);

  // Handle Single Member Add to Channel (keeps modal open for continuous adding)
  const handleAddMember = async (user) => {
    try {
      setAddingSingleId(user.id);
      const res = await fetch(`/api/accounts/channels/${commChannel}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.id,
          added_by_name: currentUser?.name || 'Staff'
        })
      });
      const data = await res.json();
      if (res.ok) {
        // Refresh channels from server immediately for authoritative participant roster
        const chUrl = currentUser?.id ? `/api/accounts/channels?user_id=${currentUser.id}` : '/api/accounts/channels';
        try {
          const freshChannels = await fetch(chUrl).then(r => r.json());
          if (Array.isArray(freshChannels)) {
            setChannels(freshChannels);
          }
        } catch (fetchErr) {
          // Fallback optimistic update
          setChannels(prev => prev.map(ch => {
            if (ch.key === commChannel) {
              const newMem = data.user_id ? data : { ...data, user_id: user.id, user_name: user.name, user_role: user.role, user_specialization: user.specialization };
              const exists = (ch.members || []).some(m => Number(m.user_id) === Number(user.id));
              const updated = exists ? ch.members : [...(ch.members || []), newMem];
              return { ...ch, members: updated, memberCount: updated.length };
            }
            return ch;
          }));
        }

        // Remove from selected list if it was selected
        setSelectedParticipantIds(prev => prev.filter(id => Number(id) !== Number(user.id)));

        const commsUrl = currentUser?.id ? `/api/accounts/communications?user_id=${currentUser.id}` : '/api/accounts/communications';
        fetch(commsUrl).then(r => r.json()).then(msgs => {
          if (Array.isArray(msgs)) setCommunications(msgs);
        });
        showSystemAlert(`Added ${user.name} to the group`, 'Participant Added', 'success');
      } else {
        showSystemAlert(data.error || 'Failed to add member to group', 'Action Notice', 'error');
      }
    } catch (err) {
      console.error('Error adding member:', err);
      showSystemAlert('An error occurred while adding member.', 'Error', 'error');
    } finally {
      setAddingSingleId(null);
    }
  };

  // Handle Multiple Members Batch Add to Channel
  const handleAddMultipleMembers = async () => {
    if (selectedParticipantIds.length === 0) return;
    try {
      setIsAddingParticipants(true);
      const count = selectedParticipantIds.length;
      const res = await fetch(`/api/accounts/channels/${commChannel}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_ids: selectedParticipantIds,
          added_by_name: currentUser?.name || 'Staff'
        })
      });
      const data = await res.json();
      if (res.ok) {
        // Refresh channels from server immediately for authoritative participant roster
        const chUrl = currentUser?.id ? `/api/accounts/channels?user_id=${currentUser.id}` : '/api/accounts/channels';
        try {
          const freshChannels = await fetch(chUrl).then(r => r.json());
          if (Array.isArray(freshChannels)) {
            setChannels(freshChannels);
          }
        } catch (fetchErr) {
          // Fallback optimistic update
          const addedMembers = Array.isArray(data.members) ? data.members : (data ? [data] : []);
          setChannels(prev => prev.map(ch => {
            if (ch.key === commChannel) {
              const existingIds = new Set((ch.members || []).map(m => Number(m.user_id)));
              const newOnes = addedMembers.filter(m => !existingIds.has(Number(m.user_id)));
              const updated = [...(ch.members || []), ...newOnes];
              return { ...ch, members: updated, memberCount: updated.length };
            }
            return ch;
          }));
        }

        const commsUrl = currentUser?.id ? `/api/accounts/communications?user_id=${currentUser.id}` : '/api/accounts/communications';
        fetch(commsUrl).then(r => r.json()).then(msgs => {
          if (Array.isArray(msgs)) setCommunications(msgs);
        });
        showSystemAlert(`Successfully added ${count} member${count > 1 ? 's' : ''} to the group`, 'Participants Added', 'success');
        setIsAddParticipantOpen(false);
        setAddMemberSearch('');
        setSelectedParticipantIds([]);
      } else {
        showSystemAlert(data.error || 'Failed to add participants to group', 'Action Notice', 'error');
      }
    } catch (err) {
      console.error('Error adding multiple members:', err);
      showSystemAlert('An error occurred while adding participants.', 'Error', 'error');
    } finally {
      setIsAddingParticipants(false);
    }
  };

  const handleToggleSelectParticipant = (userId) => {
    setSelectedParticipantIds(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const handleSelectAllParticipants = (users) => {
    const userIds = users.map(u => u.id);
    const allSelected = userIds.length > 0 && userIds.every(id => selectedParticipantIds.includes(id));
    if (allSelected) {
      setSelectedParticipantIds(prev => prev.filter(id => !userIds.includes(id)));
    } else {
      setSelectedParticipantIds(prev => [...new Set([...prev, ...userIds])]);
    }
  };

  // Handle Remove Member from Channel (WhatsApp style with in-system dialog)
  const handleRemoveMember = (member) => {
    if (member.user_role === 'director' || member.user_role === 'developer') {
      showSystemAlert('Managing Director and Developer cannot be removed from groups.', 'Action Notice', 'warning');
      return;
    }

    const isSelf = Number(member.user_id) === Number(currentUser?.id);
    const currentChObj = channels.find(c => c.key === commChannel);
    const confirmTitle = isSelf ? 'Leave Channel' : 'Remove Participant';
    const confirmMsg = isSelf
      ? `Are you sure you want to leave ${currentChObj?.name || 'this channel'}?`
      : `Are you sure you want to remove ${member.user_name} from ${currentChObj?.name || 'this channel'}?`;

    setConfirmDialog({
      isOpen: true,
      title: confirmTitle,
      message: confirmMsg,
      subMessage: 'The user will no longer receive or send messages in this channel.',
      confirmText: isSelf ? 'Yes, Leave Channel' : 'Remove Member',
      cancelText: 'Cancel',
      isDanger: true,
      icon: Trash2,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/accounts/channels/${commChannel}/members/${member.user_id}?removed_by_name=${encodeURIComponent(currentUser?.name || 'Staff')}`, {
            method: 'DELETE'
          });
          if (res.ok) {
            // Refresh channels from server
            const chUrl = currentUser?.id ? `/api/accounts/channels?user_id=${currentUser.id}` : '/api/accounts/channels';
            try {
              const freshChannels = await fetch(chUrl).then(r => r.json());
              if (Array.isArray(freshChannels)) {
                setChannels(freshChannels);
              }
            } catch (e) {}

            if (isSelf) {
              setChannels(prev => prev.filter(ch => ch.key !== commChannel));
              setCommunications(prev => prev.filter(m => m.channel !== commChannel));
              setIsGroupInfoOpen(false);
            } else {
              setChannels(prev => prev.map(ch => {
                if (ch.key === commChannel) {
                  const updated = (ch.members || []).filter(m => Number(m.user_id) !== Number(member.user_id));
                  return { ...ch, members: updated, memberCount: updated.length };
                }
                return ch;
              }));
            }
            const commsUrl = currentUser?.id ? `/api/accounts/communications?user_id=${currentUser.id}` : '/api/accounts/communications';
            fetch(commsUrl).then(r => r.json()).then(msgs => {
              if (Array.isArray(msgs)) setCommunications(msgs);
            });
          }
        } catch (err) {
          console.error('Error removing member:', err);
        }
      }
    });
  };

  // Handle Create New Custom Group Channel
  const handleCreateGroupSubmit = async (e) => {
    e.preventDefault();
    if (!createGroupForm.name.trim()) {
      showSystemAlert('Please enter a group channel name.', 'Required Information', 'warning');
      return;
    }

    try {
      const payload = {
        name: createGroupForm.name.trim(),
        short_name: createGroupForm.short_name.trim() || createGroupForm.name.trim().slice(0, 20),
        description: createGroupForm.description.trim(),
        scope: createGroupForm.scope.trim(),
        icon: createGroupForm.icon || 'Users',
        initial_member_ids: (Array.isArray(createGroupForm.members) && createGroupForm.members.length > 0)
          ? createGroupForm.members
          : (createGroupForm.selected_member_ids || []),
        created_by_id: currentUser?.id,
        created_by_name: currentUser?.name || 'Staff'
      };

      const res = await fetch('/api/accounts/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok) {
        setChannels(prev => {
          if (prev.some(c => c.key === data.key)) return prev;
          return [...prev, data];
        });
        setCommChannel(data.key);
        setCommMode('channel');
        setIsCreateGroupOpen(false);
        setCreateGroupForm({
          name: '',
          short_name: '',
          description: '',
          scope: 'General Team Coordination',
          icon: 'Users',
          members: []
        });
        setCreateGroupMemberSearch('');
        // Refresh communications so welcome message appears
        const commsUrl = currentUser?.id ? `/api/accounts/communications?user_id=${currentUser.id}` : '/api/accounts/communications';
        fetch(commsUrl).then(r => r.json()).then(msgs => {
          if (Array.isArray(msgs)) setCommunications(msgs);
        });

        if (pushUndoAction) {
          pushUndoAction({
            type: 'ACCOUNTS_CREATE_GROUP',
            channelKey: data.key,
            channelName: data.name,
            label: `Created group channel "${data.name}"`,
            undoLabel: `Undone group channel "${data.name}"`,
            redoLabel: `Recreated group channel "${data.name}"`,
            undo: async () => {
              const delRes = await fetch(`/api/accounts/channels/${data.key}`, { method: 'DELETE' });
              if (delRes.ok) {
                setChannels(prev => prev.filter(c => c.key !== data.key));
                setCommChannel(prev => prev === data.key ? 'accounts_team' : prev);
                window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
              }
            },
            redo: async () => {
              const addRes = await fetch('/api/accounts/channels', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              if (addRes.ok) {
                const restoredChannel = await addRes.json();
                setChannels(prev => [...prev.filter(c => c.key !== restoredChannel.key), restoredChannel]);
                window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
              }
            }
          });
        }
      } else {
        showSystemAlert(data.error || 'Failed to create group channel.', 'Error', 'error');
      }
    } catch (err) {
      console.error('Error creating group channel:', err);
      showSystemAlert('An error occurred while creating group channel.', 'Error', 'error');
    }
  };

  // Handle Delete Group Channel
  const handleDeleteGroup = (channel) => {
    const isProtected = ['accounts_team', 'management', 'front_office'].includes(channel.key);
    if (isProtected) {
      showSystemAlert('System core default channels cannot be deleted.', 'Protected Channel', 'warning');
      return;
    }

    setConfirmDialog({
      isOpen: true,
      title: 'Delete Group Channel',
      message: `Are you sure you want to permanently delete the group "${channel.name}"?`,
      subMessage: 'All chat messages and participant mappings in this channel will be deleted.',
      confirmText: 'Yes, Delete Group',
      cancelText: 'Cancel',
      isDanger: true,
      icon: Trash2,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/accounts/channels/${channel.key}`, {
            method: 'DELETE'
          });
          if (res.ok) {
            setChannels(prev => prev.filter(c => c.key !== channel.key));
            if (commChannel === channel.key) {
              setCommChannel('accounts_team');
            }
            setIsGroupInfoOpen(false);
          } else {
            const data = await res.json().catch(() => ({}));
            showSystemAlert(data.error || 'Failed to delete channel.', 'Error', 'error');
          }
        } catch (err) {
          console.error('Error deleting channel:', err);
          showSystemAlert('An error occurred while deleting the channel.', 'Error', 'error');
        }
      }
    });
  };

  // Auto scroll chat to bottom (strictly confined inside inner chat feed, never scrolling outer page)
  useEffect(() => {
    if (activeTab === 'communications' && chatFeedRef.current) {
      chatFeedRef.current.scrollTop = chatFeedRef.current.scrollHeight;
    }
  }, [communications, activeTab, commChannel, commMode, selectedContact]);

  // Handle Send Communication Message (Group Channel or Personal 1-on-1 Direct)
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!chatMessage.trim()) return;

    try {
      const isDirect = commMode === 'direct';
      if (isDirect && !selectedContact) return;
      if (!isDirect && !isCurrentUserMemberOfCurrentChannel) {
        showSystemAlert('You cannot send messages to this group because you are not a participant.', 'Restricted Channel', 'warning');
        return;
      }

      const payload = {
        sender_id: currentUser?.id || 0,
        sender_name: currentUser?.name || 'Accounts Staff',
        sender_role: currentUser?.role || 'accounts',
        channel: isDirect ? 'direct' : commChannel,
        recipient_id: isDirect ? selectedContact.id : null,
        recipient_name: isDirect ? selectedContact.name : null,
        message: chatMessage.trim(),
        priority: chatPriority
      };

      const res = await fetch('/api/accounts/communications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok) {
        setCommunications(prev => {
          if (prev.some(m => m.id === data.id)) return prev;
          return [...prev, data];
        });
        setChatMessage('');
        setChatPriority('normal');
      } else {
        showSystemAlert(data.error || 'Failed to send message', 'Cannot Send Message', 'warning');
      }
    } catch (err) {
      console.error('Error sending message:', err);
    }
  };

  // Start editing a message
  const handleStartEditMessage = (msg) => {
    setEditingMessage(msg);
    setEditInputText(msg.message || '');
    setMessageActionMenuId(null);
  };

  // Save edited message
  const handleSaveEditMessage = async (e) => {
    if (e) e.preventDefault();
    if (!editingMessage || !editInputText.trim()) return;

    try {
      const res = await fetch(`/api/accounts/communications/${editingMessage.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: editInputText.trim(),
          user_id: currentUser?.id,
          user_name: currentUser?.name,
          user_role: currentUser?.role
        })
      });
      if (res.ok) {
        const updated = await res.json();
        setCommunications(prev =>
          prev.map(m => (m.id === updated.id ? { ...m, ...updated } : m))
        );
        setEditingMessage(null);
        setEditInputText('');
      } else {
        const err = await res.json();
        showSystemAlert(err.error || 'Failed to edit message', 'Error', 'error');
      }
    } catch (err) {
      console.error('Error editing message:', err);
      showSystemAlert('An error occurred while editing message', 'Error', 'error');
    }
  };

  // Delete message (WhatsApp-style delete for everyone)
  const handleDeleteMessage = (msg, isHard = false) => {
    setMessageActionMenuId(null);
    setConfirmDialog({
      isOpen: true,
      title: 'Delete Message',
      message: 'Delete this message for everyone in this chat?',
      subMessage: 'The message will be removed and marked as deleted for all participants.',
      confirmText: 'Delete for Everyone',
      cancelText: 'Cancel',
      isDanger: true,
      icon: Trash2,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/accounts/communications/${msg.id}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              user_id: currentUser?.id,
              user_name: currentUser?.name,
              user_role: currentUser?.role,
              hard_delete: isHard
            })
          });
          if (res.ok) {
            const data = await res.json();
            if (isHard) {
              setCommunications(prev => prev.filter(m => m.id !== msg.id));
            } else {
              setCommunications(prev =>
                prev.map(m => (m.id === msg.id ? { ...m, is_deleted: 1, deleted_by_name: currentUser?.name } : m))
              );
            }
          } else {
            const err = await res.json();
            showSystemAlert(err.error || 'Failed to delete message', 'Permission Denied', 'warning');
          }
        } catch (err) {
          console.error('Error deleting message:', err);
        }
      }
    });
  };

  // WhatsApp Chat Timestamp without seconds (e.g. "10:29 AM")
  const formatChatTime = (timestamp) => {
    if (!timestamp) return '';
    return formatIndianTime(timestamp, false);
  };

  // Format exact date & time like WhatsApp ("Today at 10:24 AM", "Yesterday at 4:15 PM", etc.)
  const formatViewedTime = (timestamp) => {
    if (!timestamp) return 'Just now';
    try {
      const d = parseUtcDate(timestamp) || new Date(timestamp);
      const now = new Date();
      const isToday = d.toDateString() === now.toDateString();
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const isYesterday = d.toDateString() === yesterday.toDateString();

      const timeStr = formatIndianTime(timestamp, false);
      if (isToday) return `Today at ${timeStr}`;
      if (isYesterday) return `Yesterday at ${timeStr}`;
      return `${formatIndianReportDate(timestamp)}, ${timeStr}`;
    } catch (e) {
      return String(timestamp);
    }
  };

  // Open WhatsApp-style Message Info Modal
  const handleOpenMessageInfo = async (msg) => {
    setMessageActionMenuId(null);
    setMessageInfoModal({
      isOpen: true,
      messageId: msg.id,
      loading: true,
      data: null,
      error: null
    });

    try {
      const res = await fetch(`/api/accounts/communications/${msg.id}/info`);
      if (!res.ok) throw new Error('Failed to load message info');
      const data = await res.json();
      setMessageInfoModal({
        isOpen: true,
        messageId: msg.id,
        loading: false,
        data,
        error: null
      });
    } catch (err) {
      console.error('Error fetching message info:', err);
      setMessageInfoModal((prev) => ({
        ...prev,
        loading: false,
        error: err.message || 'Unable to fetch message info'
      }));
    }
  };

  // Toggle Group Admin Permission for a Participant (WhatsApp Style)
  const handleToggleAdminMember = async (member) => {
    if (member.user_role === 'director' || member.user_role === 'developer') {
      showSystemAlert('Managing Director and Developer must remain Group Admins.', 'Action Notice', 'info');
      return;
    }
    const isCurrentlyAdmin = member.is_admin === 1;
    const actionLabel = isCurrentlyAdmin ? 'Dismiss as Admin' : 'Make Group Admin';
    try {
      const res = await fetch(`/api/accounts/channels/${commChannel}/members/${member.user_id}/admin`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          is_admin: !isCurrentlyAdmin,
          updated_by_name: currentUser?.name || 'Staff',
          updated_by_role: currentUser?.role
        })
      });
      if (res.ok) {
        setChannels(prev =>
          prev.map(ch => {
            if (ch.key === commChannel) {
              const updatedMembers = (ch.members || []).map(m =>
                Number(m.user_id) === Number(member.user_id) ? { ...m, is_admin: isCurrentlyAdmin ? 0 : 1 } : m
              );
              return { ...ch, members: updatedMembers };
            }
            return ch;
          })
        );
      } else {
        const err = await res.json();
        showSystemAlert(err.error || 'Failed to update admin permissions', 'Error', 'error');
      }
    } catch (err) {
      console.error('Error updating admin role:', err);
    }
  };

  // Handle Create Purchase
  const openPurchaseForm = (purchase = null) => {
    setEditingPurchase(purchase);
    setPurchaseFormError('');
    setIsPurchaseCustomCat(false);
    setCustomPurchaseCatInput('');
    setPurchaseForm({
      purchase_no: purchase?.purchase_no || '',
      vendor_name: purchase?.vendor_name || '',
      vendor_phone: purchase?.vendor_phone || '',
      vendor_gst: purchase?.vendor_gst || '',
      category: purchase?.category || 'Raw Materials',
      purchase_destination: purchase?.purchase_destination || '',
      site_name: purchase?.site_name || '',
      description: purchase?.description || '',
      amount: purchase?.amount ?? '',
      paid_amount: purchase?.paid_amount ?? '',
      payment_mode: purchase?.payment_mode || 'Bank Transfer',
      bill_date: purchase?.bill_date?.slice(0, 10) || new Date().toISOString().split('T')[0],
      due_date: purchase?.due_date || '',
      invoice_no: purchase?.invoice_no || '',
      notes: purchase?.notes || ''
    });
    setIsPurchaseModalOpen(true);
  };

  const handleCreatePurchase = async (e) => {
    e.preventDefault();
    if (savingPurchase) return;
    if ((!editingPurchase && !purchaseForm.purchase_destination) || (purchaseForm.purchase_destination === 'Site' && !purchaseForm.site_name.trim())) return;
    const finalCategory = (isPurchaseCustomCat && customPurchaseCatInput.trim())
      ? customPurchaseCatInput.trim()
      : purchaseForm.category;

    if (isPurchaseCustomCat && customPurchaseCatInput.trim() && !customPurchaseCategories.includes(customPurchaseCatInput.trim())) {
      const updated = [...customPurchaseCategories, customPurchaseCatInput.trim()];
      setCustomPurchaseCategories(updated);
      try { localStorage.setItem('accounts_custom_purchase_cats', JSON.stringify(updated)); } catch {}
    }

    setPurchaseFormError('');
    setSavingPurchase(true);
    try {
      const payload = {
        ...purchaseForm,
        site_name: purchaseForm.purchase_destination === 'Site' ? purchaseForm.site_name.trim() : '',
        category: finalCategory,
        created_by_id: currentUser?.id,
        created_by_name: currentUser?.name
      };
      const res = await fetch(editingPurchase ? `/api/accounts/purchases/${editingPurchase.id}/details` : '/api/accounts/purchases', {
        method: editingPurchase ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok) {
        setPurchases(prev => editingPurchase ? prev.map(p => Number(p.id) === Number(data.id) ? data : p) : [data, ...prev.filter(p => Number(p.id) !== Number(data.id))]);
        if (pushUndoAction && !editingPurchase) {
          pushUndoAction({
            type: 'ACCOUNTS_CREATE_PURCHASE',
            purchaseId: data.id,
            purchaseNo: data.purchase_no,
            vendorName: data.vendor_name,
            purchaseData: payload,
            label: `Logged purchase "${data.purchase_no || data.vendor_name}"`
          });
        }
        setIsPurchaseModalOpen(false);
        setEditingPurchase(null);
        setIsPurchaseCustomCat(false);
        setCustomPurchaseCatInput('');
        setPurchaseForm({
          purchase_no: '',
          vendor_name: '',
          vendor_phone: '',
          vendor_gst: '',
          category: 'Raw Materials',
          purchase_destination: '',
          site_name: '',
          description: '',
          amount: '',
          paid_amount: '',
          payment_mode: 'Bank Transfer',
          bill_date: new Date().toISOString().split('T')[0],
          due_date: '',
          invoice_no: '',
          notes: ''
        });
      } else setPurchaseFormError(data.error || 'Unable to save purchase. Please try again.');
    } catch (err) {
      console.error('Error creating purchase:', err);
      setPurchaseFormError('Unable to save purchase. Please try again.');
    } finally {
      setSavingPurchase(false);
    }
  };

  const handleDeletePurchase = (purchase) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Delete Purchase',
      message: `Delete ${purchase.purchase_no} — ${purchase.vendor_name}?`,
      subMessage: 'This permanently removes the purchase and its recorded payment history.',
      confirmText: 'Delete Purchase',
      cancelText: 'Cancel',
      isDanger: true,
      icon: Trash2,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/accounts/purchases/${purchase.id}`, { method: 'DELETE' });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Unable to delete purchase.');
          setPurchases(prev => prev.filter(p => Number(p.id) !== Number(purchase.id)));
          showSystemAlert('Purchase deleted.', 'Purchase Deleted', 'success');
        } catch (error) {
          showSystemAlert(error.message || 'Unable to delete purchase.', 'Error', 'error');
        }
      }
    });
  };

  // Handle Record Purchase Payment with Installments Ledger
  const handleRecordPaymentSubmit = async (e) => {
    e.preventDefault();
    if (!paymentRecordModal.purchase) return;
    const { id, amount, paid_amount } = paymentRecordModal.purchase;
    const addAmt = Number(paymentRecordModal.amount) || 0;
    const newPaid = Math.min(Number(amount), Number(paid_amount) + addAmt);
    const newStatus = newPaid >= Number(amount) ? 'paid' : 'partial';

    // Normalize existing payment_history or synthesize initial payment if none exists
    let baseHistory = [];
    if (Array.isArray(paymentRecordModal.purchase.payment_history)) {
      baseHistory = [...paymentRecordModal.purchase.payment_history];
    } else if (typeof paymentRecordModal.purchase.payment_history === 'string' && paymentRecordModal.purchase.payment_history.trim()) {
      try { baseHistory = JSON.parse(paymentRecordModal.purchase.payment_history); } catch (e) { baseHistory = []; }
    }

    if (baseHistory.length === 0 && Number(paid_amount) > 0) {
      baseHistory.push({
        id: 'pay-init-' + Date.now(),
        installment_no: 1,
        amount: Number(paid_amount),
        payment_date: paymentRecordModal.purchase.bill_date || new Date().toISOString().split('T')[0],
        payment_time: '10:00 AM',
        created_at: paymentRecordModal.purchase.created_at || new Date().toISOString(),
        payment_mode: paymentRecordModal.purchase.payment_mode || 'Bank Transfer',
        invoice_no: paymentRecordModal.purchase.invoice_no || '',
        notes: 'Initial recorded payment',
        paid_by: paymentRecordModal.purchase.created_by_name || 'Accounts Staff',
        remaining_balance: Math.max(0, Number(amount) - Number(paid_amount))
      });
    }

    const currentRemaining = Math.max(0, Number(amount) - newPaid);
    const chosenMode = (isCustomPaymentRecordMode && paymentRecordModal.paymentMode.trim())
      ? paymentRecordModal.paymentMode.trim()
      : (paymentRecordModal.paymentMode || 'Bank Transfer');

    const newInstallment = {
      id: 'pay-' + Date.now(),
      installment_no: baseHistory.length + 1,
      amount: addAmt,
      payment_date: new Date().toISOString().split('T')[0],
      payment_time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      created_at: new Date().toISOString(),
      payment_mode: chosenMode,
      invoice_no: paymentRecordModal.invoiceNo !== undefined && paymentRecordModal.invoiceNo.trim() !== '' ? paymentRecordModal.invoiceNo.trim() : (paymentRecordModal.purchase.invoice_no || ''),
      notes: paymentRecordModal.notes ? paymentRecordModal.notes.trim() : '',
      paid_by: currentUser?.name || 'Accounts Staff',
      remaining_balance: currentRemaining
    };

    const updatedHistory = [...baseHistory, newInstallment];

    const prevPurchase = { ...paymentRecordModal.purchase };
    const prevPaid = Number(paid_amount) || 0;
    const prevStatus = paymentRecordModal.purchase.payment_status || (prevPaid >= Number(amount) ? 'paid' : (prevPaid > 0 ? 'partial' : 'pending'));
    const prevNotes = paymentRecordModal.purchase.notes || '';
    const prevMode = paymentRecordModal.purchase.payment_mode || 'Bank Transfer';
    const prevInvoice = paymentRecordModal.purchase.invoice_no || '';

    const newNotes = paymentRecordModal.notes && paymentRecordModal.notes.trim() !== ''
      ? (paymentRecordModal.purchase.notes ? `${paymentRecordModal.purchase.notes} | Paid ₹${addAmt}: ${paymentRecordModal.notes.trim()}` : `Paid ₹${addAmt}: ${paymentRecordModal.notes.trim()}`)
      : paymentRecordModal.purchase.notes;

    try {
      const res = await fetch(`/api/accounts/purchases/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paid_amount: newPaid,
          payment_status: newStatus,
          payment_mode: chosenMode,
          invoice_no: paymentRecordModal.invoiceNo !== undefined && paymentRecordModal.invoiceNo.trim() !== '' ? paymentRecordModal.invoiceNo.trim() : paymentRecordModal.purchase.invoice_no,
          notes: newNotes,
          payment_history: updatedHistory
        })
      });
      const data = await res.json();
      if (res.ok) {
        setPurchases(prev => prev.map(p => p.id === id ? data : p));
        if (paymentHistoryModal.open && paymentHistoryModal.purchase && paymentHistoryModal.purchase.id === id) {
          setPaymentHistoryModal({ open: true, purchase: data });
        }
        if (showSystemAlert) {
          showSystemAlert(`Payment installment of ₹${addAmt.toLocaleString()} recorded for ${paymentRecordModal.purchase.vendor_name}!`, 'Payment Recorded', 'success');
        }
        setPaymentRecordModal({ open: false, purchase: null, amount: '', paymentMode: 'Bank Transfer', invoiceNo: '', notes: '' });
        setIsCustomPaymentRecordMode(false);

        if (pushUndoAction) {
          pushUndoAction({
            type: 'ACCOUNTS_RECORD_PAYMENT',
            purchaseId: id,
            vendorName: prevPurchase.vendor_name,
            amount: addAmt,
            label: `Recorded payment of ₹${addAmt.toLocaleString()} for "${prevPurchase.vendor_name}"`,
            undoLabel: `Undone payment of ₹${addAmt.toLocaleString()} for "${prevPurchase.vendor_name}"`,
            redoLabel: `Redone payment of ₹${addAmt.toLocaleString()} for "${prevPurchase.vendor_name}"`,
            undo: async () => {
              const revertRes = await fetch(`/api/accounts/purchases/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  paid_amount: prevPaid,
                  payment_status: prevStatus,
                  payment_mode: prevMode,
                  invoice_no: prevInvoice,
                  notes: prevNotes,
                  payment_history: baseHistory
                })
              });
              if (revertRes.ok) {
                const revertedData = await revertRes.json();
                setPurchases(prev => prev.map(p => p.id === id ? revertedData : p));
                setPaymentHistoryModal(prev => (prev.open && prev.purchase?.id === id ? { open: true, purchase: revertedData } : prev));
                window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
              }
            },
            redo: async () => {
              const redoRes = await fetch(`/api/accounts/purchases/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  paid_amount: newPaid,
                  payment_status: newStatus,
                  payment_mode: chosenMode,
                  invoice_no: paymentRecordModal.invoiceNo !== undefined && paymentRecordModal.invoiceNo.trim() !== '' ? paymentRecordModal.invoiceNo.trim() : prevInvoice,
                  notes: newNotes,
                  payment_history: updatedHistory
                })
              });
              if (redoRes.ok) {
                const redoneData = await redoRes.json();
                setPurchases(prev => prev.map(p => p.id === id ? redoneData : p));
                setPaymentHistoryModal(prev => (prev.open && prev.purchase?.id === id ? { open: true, purchase: redoneData } : prev));
                window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
              }
            }
          });
        }
      }
    } catch (err) {
      console.error('Error recording payment:', err);
    }
  };

  // Handle Delete / Revert an Individual Payment Installment
  const handleDeletePaymentInstallment = async (purchase, installmentId) => {
    if (!purchase) return;
    let baseHistory = [];
    if (Array.isArray(purchase.payment_history)) {
      baseHistory = [...purchase.payment_history];
    } else if (typeof purchase.payment_history === 'string' && purchase.payment_history.trim()) {
      try { baseHistory = JSON.parse(purchase.payment_history); } catch (e) { baseHistory = []; }
    }

    const targetIdx = baseHistory.findIndex(item => item.id === installmentId);
    if (targetIdx === -1) return;
    const removedInst = baseHistory[targetIdx];
    const prevHistory = [...baseHistory];

    const newHistory = baseHistory.filter((_, idx) => idx !== targetIdx).map((inst, idx) => ({
      ...inst,
      installment_no: idx + 1
    }));

    const newPaid = newHistory.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const newStatus = newPaid >= Number(purchase.amount) ? 'paid' : (newPaid > 0 ? 'partial' : 'pending');

    try {
      const res = await fetch(`/api/accounts/purchases/${purchase.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paid_amount: newPaid,
          payment_status: newStatus,
          payment_history: newHistory
        })
      });
      const data = await res.json();
      if (res.ok) {
        setPurchases(prev => prev.map(p => p.id === purchase.id ? data : p));
        setPaymentHistoryModal({ open: true, purchase: data });
        if (showSystemAlert) {
          showSystemAlert(`Reverted installment #${removedInst.installment_no || (targetIdx + 1)} of ₹${Number(removedInst.amount || 0).toLocaleString()} for ${purchase.vendor_name}.`, 'Installment Reverted', 'success');
        }

        if (pushUndoAction) {
          pushUndoAction({
            type: 'ACCOUNTS_DELETE_PAYMENT_INSTALLMENT',
            purchaseId: purchase.id,
            vendorName: purchase.vendor_name,
            amount: removedInst.amount,
            label: `Reverted installment of ₹${Number(removedInst.amount || 0).toLocaleString()} for "${purchase.vendor_name}"`,
            undoLabel: `Restored installment of ₹${Number(removedInst.amount || 0).toLocaleString()} for "${purchase.vendor_name}"`,
            redoLabel: `Reverted installment of ₹${Number(removedInst.amount || 0).toLocaleString()} for "${purchase.vendor_name}"`,
            undo: async () => {
              const restoreRes = await fetch(`/api/accounts/purchases/${purchase.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  paid_amount: purchase.paid_amount,
                  payment_status: purchase.payment_status,
                  payment_history: prevHistory
                })
              });
              if (restoreRes.ok) {
                const restoredData = await restoreRes.json();
                setPurchases(prev => prev.map(p => p.id === purchase.id ? restoredData : p));
                setPaymentHistoryModal(prev => (prev.open && prev.purchase?.id === purchase.id ? { open: true, purchase: restoredData } : prev));
                window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
              }
            },
            redo: async () => {
              const redoRes = await fetch(`/api/accounts/purchases/${purchase.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  paid_amount: newPaid,
                  payment_status: newStatus,
                  payment_history: newHistory
                })
              });
              if (redoRes.ok) {
                const redoneData = await redoRes.json();
                setPurchases(prev => prev.map(p => p.id === purchase.id ? redoneData : p));
                setPaymentHistoryModal(prev => (prev.open && prev.purchase?.id === purchase.id ? { open: true, purchase: redoneData } : prev));
                window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
              }
            }
          });
        }
      }
    } catch (err) {
      console.error('Error deleting installment:', err);
    }
  };

  // Handle Create Work Confirmed
  const handleCreateWork = async (e) => {
    e.preventDefault();
    const finalCategory = (isWorkCustomCat && customWorkCatInput.trim())
      ? customWorkCatInput.trim()
      : workForm.project_category;

    if (isWorkCustomCat && customWorkCatInput.trim() && !customWorkCategories.includes(customWorkCatInput.trim())) {
      const updated = [...customWorkCategories, customWorkCatInput.trim()];
      setCustomWorkCategories(updated);
      try { localStorage.setItem('accounts_custom_work_cats', JSON.stringify(updated)); } catch {}
    }

    try {
      const payload = {
        ...workForm,
        project_category: finalCategory,
        created_by_id: currentUser?.id,
        created_by_name: currentUser?.name
      };
      const res = await fetch('/api/accounts/work-confirmed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok) {
        setWorkConfirmed((prev) => {
          if (prev.some((w) => Number(w.id) === Number(data.id))) {
            return prev.map((w) => (Number(w.id) === Number(data.id) ? { ...w, ...data } : w));
          }
          return [data, ...prev];
        });
        if (pushUndoAction) {
          pushUndoAction({
            type: 'ACCOUNTS_CREATE_WORK',
            workId: data.id,
            projectName: data.project_name,
            workData: payload,
            label: `Added confirmed work project "${data.project_name}"`
          });
        }
        setIsWorkModalOpen(false);
        setIsWorkCustomCat(false);
        setCustomWorkCatInput('');
        setWorkForm({
          project_name: '',
          client_name: '',
          client_phone: '',
          client_email: '',
          project_category: 'Signage',
          confirmed_design_info: '',
          confirmed_quotation_no: '',
          quotation_amount: '',
          advance_received: '',
          designer_assigned: '',
          production_status: 'Confirmed / In Progress',
          notes: ''
        });
      }
    } catch (err) {
      console.error('Error creating work confirmed:', err);
    }
  };

  // Handle Delete Confirmed Work Project
  const handleDeleteWork = (workId, projectName) => {
    const targetWork = workConfirmed.find(w => Number(w.id) === Number(workId));
    setConfirmDialog({
      isOpen: true,
      title: 'Delete Confirmed Work Project',
      message: `Are you sure you want to delete project "${projectName || 'this project'}"?`,
      subMessage: 'This will permanently remove the confirmed project and all its uploaded files from the ERP.',
      confirmText: 'Delete Project',
      cancelText: 'Cancel',
      isDanger: true,
      icon: Trash2,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/accounts/work-confirmed/${workId}`, { method: 'DELETE' });
          if (res.ok) {
            setWorkConfirmed(prev => prev.filter(w => Number(w.id) !== Number(workId)));
            if (selectedFolderWork && Number(selectedFolderWork.id) === Number(workId)) {
              setSelectedFolderWork(null);
            }
            if (showSystemAlert) {
              showSystemAlert(`Confirmed project "${projectName}" has been permanently deleted.`, 'Project Deleted', 'success');
            }
            if (pushUndoAction && targetWork) {
              pushUndoAction({
                type: 'ACCOUNTS_DELETE_WORK',
                workId,
                projectName: targetWork.project_name || projectName,
                workData: targetWork,
                label: `Deleted project "${targetWork.project_name || projectName}"`,
                undoLabel: `Restored project "${targetWork.project_name || projectName}"`,
                redoLabel: `Deleted project "${targetWork.project_name || projectName}"`,
                undo: async () => {
                  const restoreRes = await fetch('/api/accounts/work-confirmed', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(targetWork)
                  });
                  if (restoreRes.ok) {
                    window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
                  }
                },
                redo: async () => {
                  const deleteRes = await fetch(`/api/accounts/work-confirmed/${workId}`, { method: 'DELETE' });
                  if (deleteRes.ok) {
                    window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
                  }
                }
              });
            }
          }
        } catch (err) {
          console.error('Error deleting confirmed work:', err);
        }
      }
    });
  };

  // Handle Update Billing / Advance on Confirmed Work
  const handleBillingUpdateSubmit = async (e) => {
    e.preventDefault();
    if (!billingUpdateModal.work) return;
    const work = billingUpdateModal.work;
    const addAdvance = Number(billingUpdateModal.advance) || 0;
    const newAdvance = Number(work.advance_received || 0) + addAdvance;

    let updatedBills = Array.isArray(work.bills) ? [...work.bills] : [];
    const billAmt = Number(billingUpdateModal.billAmount) || (addAdvance > 0 ? addAdvance : 0);
    const billNo = (billingUpdateModal.billNo || '').trim() || (addAdvance > 0 ? `REC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${updatedBills.length + 1}` : '');

    if (billNo && billAmt > 0) {
      updatedBills.push({
        invoice_no: billNo,
        amount: billAmt,
        date: new Date().toISOString().split('T')[0],
        type: addAdvance > 0 ? 'Advance Receipt' : 'Tax Invoice',
        status: 'Paid'
      });
    }

    try {
      const res = await fetch(`/api/accounts/work-confirmed/${work.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          advance_received: newAdvance,
          bills_info: JSON.stringify(updatedBills)
        })
      });
      const data = await res.json();
      if (res.ok) {
        const mergedBills = data.bills || updatedBills;
        setWorkConfirmed(prev => prev.map(w => w.id === work.id ? { ...w, ...data, bills: mergedBills } : w));
        setSelectedFolderWork(prev => prev && prev.id === work.id ? { ...prev, ...data, bills: mergedBills } : prev);
        if (pushUndoAction) {
          pushUndoAction({
            label: `Updated billing for project "${work.project_name}"`,
            undo: async () => {
              const revertRes = await fetch(`/api/accounts/work-confirmed/${work.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  advance_received: work.advance_received,
                  bills_info: JSON.stringify(work.bills || [])
                })
              });
              if (revertRes.ok) {
                const revertedData = await revertRes.json();
                setWorkConfirmed(prev => prev.map(w => w.id === work.id ? { ...w, ...revertedData, bills: revertedData.bills || work.bills || [] } : w));
                setSelectedFolderWork(prev => prev && prev.id === work.id ? { ...prev, ...revertedData, bills: revertedData.bills || work.bills || [] } : prev);
              }
            },
            redo: async () => {
              const redoRes = await fetch(`/api/accounts/work-confirmed/${work.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  advance_received: newAdvance,
                  bills_info: JSON.stringify(updatedBills)
                })
              });
              if (redoRes.ok) {
                const redoData = await redoRes.json();
                setWorkConfirmed(prev => prev.map(w => w.id === work.id ? { ...w, ...redoData, bills: redoData.bills || updatedBills } : w));
                setSelectedFolderWork(prev => prev && prev.id === work.id ? { ...prev, ...redoData, bills: redoData.bills || updatedBills } : prev);
              }
            }
          });
        }
        setBillingUpdateModal({ open: false, work: null, advance: '', billNo: '', billAmount: '' });
      }
    } catch (err) {
      console.error('Error updating billing:', err);
    }
  };

  // Helper: Format File Size
  const formatFileSize = (bytes) => {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  // Helper: Determine File Category Badge, Icon & Preview capability
  const getFileBadge = (filename) => {
    if (!filename) return { label: 'FILE', color: 'bg-slate-500/10 text-slate-400 border-slate-500/20', isImage: false, isPdf: false, isExcel: false, isWord: false, isText: false, canPreview: false };
    const ext = filename.split('.').pop().toLowerCase();
    const isImage = ['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif', 'bmp'].includes(ext);
    const isPdf = ext === 'pdf';
    const isExcel = ['xlsx', 'xls', 'csv'].includes(ext);
    const isWord = ['docx', 'doc'].includes(ext);
    const isText = ['txt', 'json', 'log', 'md', 'xml'].includes(ext);
    const canPreview = isImage || isPdf || isExcel || isWord || isText;

    if (isPdf) {
      return { label: 'PDF Document', color: 'bg-rose-500/10 text-rose-500 border-rose-500/20', isImage: false, isPdf: true, isExcel: false, isWord: false, isText: false, canPreview: true };
    }
    if (isImage) {
      return { label: `Image (${ext.toUpperCase()})`, color: 'bg-purple-500/10 text-purple-500 border-purple-500/20', isImage: true, isPdf: false, isExcel: false, isWord: false, isText: false, canPreview: true };
    }
    if (isExcel) {
      return { label: `Excel (${ext.toUpperCase()})`, color: 'bg-emerald-600/10 text-emerald-600 border-emerald-600/20', isImage: false, isPdf: false, isExcel: true, isWord: false, isText: false, canPreview: true };
    }
    if (isWord) {
      return { label: `Word (${ext.toUpperCase()})`, color: 'bg-blue-600/10 text-blue-600 border-blue-600/20', isImage: false, isPdf: false, isExcel: false, isWord: true, isText: false, canPreview: true };
    }
    if (isText) {
      return { label: `Text (${ext.toUpperCase()})`, color: 'bg-amber-600/10 text-amber-600 border-amber-600/20', isImage: false, isPdf: false, isExcel: false, isWord: false, isText: true, canPreview: true };
    }
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) {
      return { label: `Archive (${ext.toUpperCase()})`, color: 'bg-amber-500/10 text-amber-500 border-amber-500/20', isImage: false, isPdf: false, isExcel: false, isWord: false, isText: false, canPreview: false };
    }
    return { label: ext.toUpperCase(), color: 'bg-slate-500/10 text-slate-400 border-slate-500/20', isImage: false, isPdf: false, isExcel: false, isWord: false, isText: false, canPreview: false };
  };

  // Disallowed heavy raw source / CAD / 3D extensions (.dwg, .dxf, .cdr, .ai, .psd, .stl, .step, etc.)
  const DISALLOWED_HEAVY_EXTENSIONS = [
    'dwg', 'dxf',
    'cdr',
    'ai', 'eps',
    'psd',
    'stl', 'step', 'stp', 'obj', 'nc', 'ply'
  ];

  // Upload Files to Confirmed Work Project Folder
  const handleFolderFileUpload = async (workId, category, files, note = '') => {
    if (!files || files.length === 0) return;

    const fileList = Array.from(files);
    const rejectedFiles = fileList.filter((f) => {
      const ext = f.name.split('.').pop().toLowerCase();
      return DISALLOWED_HEAVY_EXTENSIONS.includes(ext);
    });

    if (rejectedFiles.length > 0) {
      showSystemAlert(
        `Heavy design source and 3D formats (${rejectedFiles.map((f) => f.name).join(', ')}) cannot be uploaded to ensure system performance. Please export and upload standard PDF documents, images (.png, .jpg), or web vector layouts instead.`,
        'Heavy Format Restricted',
        'warning'
      );
      return;
    }

    const formData = new FormData();
    fileList.forEach((f) => formData.append('files', f));
    formData.append('category', category);
    formData.append('description', note);
    if (currentUser?.id) formData.append('uploaded_by_id', currentUser.id);
    if (currentUser?.name) formData.append('uploaded_by_name', currentUser.name);

    setFolderUploading(true);
    try {
      const res = await fetch(`/api/accounts/work-confirmed/${workId}/files`, {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (res.ok && data.files) {
        setWorkConfirmed((prev) =>
          prev.map((w) => {
            if (w.id === workId) {
              return { ...w, files: mergeUniqueFiles(w.files || [], data.files) };
            }
            return w;
          })
        );
        setSelectedFolderWork((prev) => {
          if (prev && prev.id === workId) {
            return { ...prev, files: mergeUniqueFiles(prev.files || [], data.files) };
          }
          return prev;
        });
      } else {
        showSystemAlert(data.error || 'Failed to upload files.', 'Upload Notice', 'error');
      }
    } catch (err) {
      console.error('File upload error:', err);
      showSystemAlert('Failed to upload file(s). Please try again.', 'Upload Error', 'error');
    } finally {
      setFolderUploading(false);
    }
  };

  // Open Rename File modal
  const promptRenameFolderFile = (file) => {
    if (!file) return;
    setRenameModal({
      isOpen: true,
      file,
      newName: file.original_name,
      submitting: false
    });
  };

  // Execute Rename File
  const handleExecuteRenameFolderFile = async (e) => {
    e?.preventDefault();
    if (!renameModal.file || !selectedFolderWork) return;
    const trimmed = (renameModal.newName || '').trim();
    if (!trimmed) {
      showSystemAlert('Please provide a valid file name.', 'Invalid File Name', 'warning');
      return;
    }

    setRenameModal((prev) => ({ ...prev, submitting: true }));
    try {
      const res = await fetch(`/api/accounts/work-confirmed/${selectedFolderWork.id}/files/${renameModal.file.id}/rename`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ new_name: trimmed })
      });
      const data = await res.json();
      if (res.ok && data.file) {
        setWorkConfirmed((prev) =>
          prev.map((w) => {
            if (w.id === selectedFolderWork.id) {
              return {
                ...w,
                files: (w.files || []).map((f) => (f.id === data.file.id ? { ...f, ...data.file } : f))
              };
            }
            return w;
          })
        );
        setSelectedFolderWork((prev) => {
          if (prev && prev.id === selectedFolderWork.id) {
            return {
              ...prev,
              files: (prev.files || []).map((f) => (f.id === data.file.id ? { ...f, ...data.file } : f))
            };
          }
          return prev;
        });
        setRenameModal({ isOpen: false, file: null, newName: '', submitting: false });
      } else {
        showSystemAlert(data.error || 'Failed to rename file', 'Rename Failed', 'error');
        setRenameModal((prev) => ({ ...prev, submitting: false }));
      }
    } catch (err) {
      console.error('Error renaming file:', err);
      showSystemAlert('An error occurred while renaming the file.', 'Error', 'error');
      setRenameModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  // Prompt in-system confirmation for file deletion
  const promptDeleteFolderFile = (workId, file) => {
    if (!file) return;
    setConfirmDialog({
      isOpen: true,
      title: 'Delete File from Folder',
      message: `Are you sure you want to delete "${file.original_name}" from this project folder?`,
      subMessage: 'The file will be permanently removed from storage.',
      confirmText: 'Yes, Delete File',
      cancelText: 'Cancel',
      isDanger: true,
      icon: Trash2,
      onConfirm: () => executeFolderFileDelete(workId, file.id)
    });
  };

  // Execute deletion of file from project folder
  const executeFolderFileDelete = async (workId, fileId) => {
    try {
      const res = await fetch(`/api/accounts/work-confirmed/${workId}/files/${fileId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setWorkConfirmed((prev) =>
          prev.map((w) => {
            if (w.id === workId) {
              return { ...w, files: (w.files || []).filter((f) => f.id !== fileId) };
            }
            return w;
          })
        );
        setSelectedFolderWork((prev) => {
          if (prev && prev.id === workId) {
            return { ...prev, files: (prev.files || []).filter((f) => f.id !== fileId) };
          }
          return prev;
        });
      } else {
        const data = await res.json().catch(() => ({}));
        showSystemAlert(data.error || 'Failed to delete file from server', 'Delete Failed', 'error');
      }
    } catch (err) {
      console.error('Error deleting file:', err);
      showSystemAlert('An error occurred while deleting the file.', 'Error', 'error');
    }
  };

  // Add Bill / Invoice in Project Folder
  const handleFolderAddBill = async (e) => {
    e.preventDefault();
    if (!selectedFolderWork) return;
    const work = selectedFolderWork;
    const billAmt = Number(folderNewBill.amount) || 0;
    if (!folderNewBill.invoice_no || billAmt <= 0) {
      showSystemAlert('Please enter a valid invoice/bill number and amount greater than 0.', 'Required Information', 'warning');
      return;
    }

    const currentBills = Array.isArray(work.bills) ? [...work.bills] : [];
    const newBillObj = {
      invoice_no: folderNewBill.invoice_no.trim(),
      amount: billAmt,
      date: folderNewBill.date || new Date().toISOString().split('T')[0],
      type: folderNewBill.type || 'Tax Invoice',
      notes: (folderNewBill.notes || '').trim(),
      created_at: new Date().toISOString()
    };
    currentBills.push(newBillObj);

    const isAdvance = folderNewBill.type === 'Advance Receipt';
    const newAdvance = isAdvance ? Number(work.advance_received || 0) + billAmt : Number(work.advance_received || 0);

    try {
      const res = await fetch(`/api/accounts/work-confirmed/${work.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          advance_received: newAdvance,
          bills_info: JSON.stringify(currentBills)
        })
      });
      const updated = await res.json();
      if (res.ok) {
        const fileInput = document.getElementById('folderBillFileInput');
        if (fileInput && fileInput.files && fileInput.files.length > 0) {
          await handleFolderFileUpload(work.id, 'bill', fileInput.files, `Bill #${folderNewBill.invoice_no} (${folderNewBill.type})`);
          fileInput.value = '';
        }

        const mergedBills = (updated && Array.isArray(updated.bills) && updated.bills.length > 0) ? updated.bills : currentBills;
        setWorkConfirmed((prev) =>
          prev.map((w) => (w.id === work.id ? { ...w, ...updated, bills: mergedBills, files: w.files || [] } : w))
        );
        setSelectedFolderWork((prev) =>
          prev && prev.id === work.id ? { ...prev, ...updated, bills: mergedBills, files: prev.files || [] } : prev
        );
        setIsFolderAddingBill(false);
        setFolderNewBill({
          invoice_no: '',
          amount: '',
          type: 'Tax Invoice',
          date: new Date().toISOString().split('T')[0],
          notes: ''
        });
      } else {
        showSystemAlert(updated.error || 'Failed to save bill. Please try again.', 'Save Error', 'error');
      }
    } catch (err) {
      console.error('Error logging bill in folder:', err);
      showSystemAlert('An unexpected error occurred while logging the bill.', 'Error', 'error');
    }
  };

  // Delete a logged bill entry from project folder
  const handleFolderDeleteBill = async (billIndex) => {
    if (!selectedFolderWork) return;
    const work = selectedFolderWork;
    const currentBills = Array.isArray(work.bills) ? [...work.bills] : [];
    if (billIndex < 0 || billIndex >= currentBills.length) return;

    const removedBill = currentBills[billIndex];
    const newBills = currentBills.filter((_, idx) => idx !== billIndex);
    const isAdvance = removedBill.type === 'Advance Receipt' || removedBill.type === 'Advance Bill';
    const newAdvance = isAdvance 
      ? Math.max(0, Number(work.advance_received || 0) - (Number(removedBill.amount) || 0))
      : Number(work.advance_received || 0);

    try {
      const res = await fetch(`/api/accounts/work-confirmed/${work.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          advance_received: newAdvance,
          bills_info: JSON.stringify(newBills)
        })
      });
      const updated = await res.json();
      if (res.ok) {
        setWorkConfirmed(prev => prev.map(w => w.id === work.id ? { ...w, ...updated, bills: updated.bills || newBills } : w));
        setSelectedFolderWork(prev => prev && prev.id === work.id ? { ...prev, ...updated, bills: updated.bills || newBills } : prev);
      }
    } catch (err) {
      console.error('Error removing bill:', err);
    }
  };

  // Update Project Info in Project Folder Overview
  const handleFolderUpdateProject = async (e) => {
    e.preventDefault();
    if (!selectedFolderWork || !folderEditProjectForm) return;
    try {
      const res = await fetch(`/api/accounts/work-confirmed/${selectedFolderWork.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(folderEditProjectForm)
      });
      const updated = await res.json();
      if (res.ok) {
        const prevProjectData = { ...selectedFolderWork };
        const newProjectData = { ...folderEditProjectForm };
        setWorkConfirmed((prev) =>
          prev.map((w) => (w.id === selectedFolderWork.id ? { ...updated, files: w.files || [] } : w))
        );
        setSelectedFolderWork((prev) =>
          prev && prev.id === selectedFolderWork.id ? { ...updated, files: prev.files || [] } : prev
        );
        if (pushUndoAction) {
          pushUndoAction({
            label: `Edited project details for "${selectedFolderWork.project_name}"`,
            undo: async () => {
              const revertRes = await fetch(`/api/accounts/work-confirmed/${prevProjectData.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(prevProjectData)
              });
              if (revertRes.ok) {
                const revertedData = await revertRes.json();
                setWorkConfirmed((prev) =>
                  prev.map((w) => (w.id === prevProjectData.id ? { ...revertedData, files: w.files || [] } : w))
                );
                setSelectedFolderWork((prev) =>
                  prev && prev.id === prevProjectData.id ? { ...revertedData, files: prev.files || [] } : prev
                );
              }
            },
            redo: async () => {
              const redoRes = await fetch(`/api/accounts/work-confirmed/${prevProjectData.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newProjectData)
              });
              if (redoRes.ok) {
                const redoData = await redoRes.json();
                setWorkConfirmed((prev) =>
                  prev.map((w) => (w.id === prevProjectData.id ? { ...redoData, files: w.files || [] } : w))
                );
                setSelectedFolderWork((prev) =>
                  prev && prev.id === prevProjectData.id ? { ...redoData, files: prev.files || [] } : prev
                );
              }
            }
          });
        }
        setIsFolderEditingProject(false);
      }
    } catch (err) {
      console.error('Error updating project from folder:', err);
    }
  };

  // Modal Opening Helpers: Self Task vs Assign to Others
  const handleOpenSelfTaskModal = () => {
    const today = getTodayDateStr();
    setTaskAssignmentMode('self');
    setTaskForm({
      user_id: currentUser ? currentUser.id : '',
      assigned_to_name: currentUser ? currentUser.name : 'Self',
      title: '',
      description: '',
      category: 'General Accounts',
      task_date: today,
      priority: 'medium',
      deadline_at: `${today}T18:00`,
      is_midday: false,
      notes: ''
    });
    setIsTaskCustomCat(false);
    setCustomTaskCatInput('');
    setIsTaskCustomPriority(false);
    setCustomTaskPriorityInput('');
    setIsTaskModalOpen(true);
  };

  const handleApproveReport = async (reportId) => {
    try {
      setApprovingReportId(reportId);
      const reply = supervisorReplyText[reportId] || 'Verified and approved by Finance Manager.';
      const res = await fetch(`/api/work-reports/${reportId}/supervisor-review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supervisor_id: currentUser?.id,
          supervisor_name: currentUser?.name || 'Rebeesh K S',
          supervisor_role: currentUser?.specialization || 'Finance Manager',
          supervisor_reply: reply,
          review_decision: 'approved'
        })
      });
      if (res.ok) {
        await fetchData();
      }
    } catch (err) {
      console.error('Error approving report:', err);
    } finally {
      setApprovingReportId(null);
    }
  };

  const handleOpenAssignTaskModal = (targetUserId = null, editingTask = null, unused = null, targetDate = null) => {
    if (isSreejaUser(currentUser) || isSinoUser(currentUser)) {
      handleOpenSelfTaskModal();
      return;
    }
    const today = (typeof targetDate === 'string' && targetDate.trim()) ? targetDate.trim() : getTodayDateStr();
    setTaskAssignmentMode('assign');
    const matchedUser = targetUserId
      ? ((accountsUsers || []).find(u => Number(u.id) === Number(targetUserId)) || (allCompanyUsers || []).find(u => Number(u.id) === Number(targetUserId)))
      : null;
    const defaultUser = matchedUser || (accountsUsers || []).find(u => Number(u.id) !== Number(currentUser?.id)) || accountsUsers[0] || currentUser;
    setTaskForm({
      user_id: defaultUser ? defaultUser.id : '',
      assigned_to_name: defaultUser ? defaultUser.name : '',
      title: editingTask ? (editingTask.title || '') : '',
      description: editingTask ? (editingTask.description || '') : '',
      category: editingTask ? (editingTask.category || 'General Accounts') : 'General Accounts',
      task_date: today,
      priority: editingTask ? (editingTask.priority || 'medium') : 'medium',
      deadline_at: `${today}T18:00`,
      is_midday: false,
      notes: ''
    });
    setIsTaskCustomCat(false);
    setCustomTaskCatInput('');
    setIsTaskCustomPriority(false);
    setCustomTaskPriorityInput('');
    setIsTaskModalOpen(true);
  };

  // Handle Create Task (Supports both Self Task and Assign to Others)
  const handleCreateTask = async (e) => {
    e.preventDefault();
    const finalCategory = (isTaskCustomCat && customTaskCatInput.trim())
      ? customTaskCatInput.trim()
      : taskForm.category;

    if (isTaskCustomCat && customTaskCatInput.trim() && !customTaskCategories.includes(customTaskCatInput.trim())) {
      const updated = [...customTaskCategories, customTaskCatInput.trim()];
      setCustomTaskCategories(updated);
      try { localStorage.setItem('accounts_custom_task_cats', JSON.stringify(updated)); } catch {}
    }

    const finalPriority = (isTaskCustomPriority && customTaskPriorityInput.trim())
      ? customTaskPriorityInput.trim()
      : taskForm.priority;

    if (isTaskCustomPriority && customTaskPriorityInput.trim() && !customTaskPriorities.includes(customTaskPriorityInput.trim())) {
      const updatedPriorities = [...customTaskPriorities, customTaskPriorityInput.trim()];
      setCustomTaskPriorities(updatedPriorities);
      try { localStorage.setItem('accounts_custom_task_priorities', JSON.stringify(updatedPriorities)); } catch {}
    }

    try {
      const isSelf = isSreejaUser(currentUser) || isSinoUser(currentUser) || taskAssignmentMode === 'self' || Number(taskForm.user_id) === Number(currentUser?.id);
      const targetUserId = isSelf ? (currentUser?.id || taskForm.user_id) : (taskForm.user_id || currentUser?.id);
      const targetUser = isSelf 
        ? currentUser 
        : (accountsUsers.find(u => Number(u.id) === Number(targetUserId)) || currentUser);
      const targetUserName = targetUser?.name || (isSelf ? (currentUser?.name || 'Self') : (taskForm.assigned_to_name || 'Accounts Staff'));

      const payload = {
        ...taskForm,
        category: finalCategory,
        priority: finalPriority,
        user_id: targetUserId,
        assigned_to_name: targetUserName,
        assigned_by_id: currentUser?.id || null,
        assigned_by_name: currentUser?.name || '',
        is_self_task: isSelf ? 1 : 0,
        deadline_at: taskForm.deadline_at || null,
        is_midday: taskForm.is_midday ? 1 : 0
      };
      const res = await fetch('/api/accounts/daily-tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok) {
        setDailyTasks(prev => [data, ...prev]);
        if (pushUndoAction) {
          pushUndoAction({
            type: 'ACCOUNTS_CREATE_TASK',
            taskId: data.id,
            taskTitle: data.title,
            task: data,
            taskData: payload,
            undo: async () => {
              await fetch(`/api/accounts/daily-tasks/${data.id}`, { method: 'DELETE' });
              setDailyTasks(prev => prev.filter(t => t.id !== data.id));
              window.dispatchEvent(new CustomEvent('accounts_erp_refresh', { detail: { type: 'task_deleted', taskId: data.id } }));
            },
            redo: async () => {
              const redoRes = await fetch('/api/accounts/daily-tasks', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              if (redoRes.ok) {
                const redone = await redoRes.json();
                setDailyTasks(prev => [redone, ...prev]);
                window.dispatchEvent(new CustomEvent('accounts_erp_refresh', { detail: { type: 'task_restored', task: redone } }));
              }
            },
            label: isSelf
              ? `Added self task "${data.title}"`
              : `Assigned accounts task "${data.title}" to ${targetUserName}`
          });
        }
        setIsTaskModalOpen(false);
        setIsTaskCustomCat(false);
        setCustomTaskCatInput('');
        setIsTaskCustomPriority(false);
        setCustomTaskPriorityInput('');
        const defaultUser = checkIsAccountsUser(currentUser) ? currentUser : (accountsUsers[0] || currentUser);
        const today = getTodayDateStr();
        setTaskForm({
          user_id: defaultUser ? defaultUser.id : '',
          assigned_to_name: defaultUser ? defaultUser.name : '',
          title: '',
          description: '',
          category: 'Purchase & Vendor Payment',
          task_date: today,
          priority: 'medium',
          deadline_at: `${today}T18:00`,
          is_midday: false,
          notes: ''
        });
      }
    } catch (err) {
      console.error('Error creating task:', err);
    }
  };

  // Delete Accounts Daily Task
  const handleDeleteAccountsTask = (taskOrId, maybeTitle) => {
    const targetTask = typeof taskOrId === 'object' && taskOrId !== null
      ? taskOrId
      : dailyTasks.find((t) => Number(t.id) === Number(taskOrId) || String(t.id) === String(taskOrId));
    const taskId = targetTask?.id || taskOrId;
    const taskTitle = targetTask?.title || maybeTitle || 'Accounts Task';
    setConfirmDialog({
      isOpen: true,
      title: 'Delete Accounts Task',
      message: `Are you sure you want to delete task "${taskTitle || 'this task'}"?`,
      subMessage: 'This task will be removed from your accounts daily task list.',
      confirmText: 'Delete Task',
      cancelText: 'Cancel',
      isDanger: true,
      icon: Trash2,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/accounts/daily-tasks/${taskId}`, { method: 'DELETE' });
          if (res.ok) {
            setDailyTasks(prev => prev.filter(t => t.id !== taskId));
            if (pushUndoAction) {
              pushUndoAction({
                type: 'ACCOUNTS_DELETE_TASK',
                taskId,
                taskTitle,
                task: targetTask,
                taskData: targetTask,
                undo: async () => {
                  if (targetTask) {
                    const restoreRes = await fetch('/api/accounts/daily-tasks', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(targetTask)
                    });
                    if (restoreRes.ok) {
                      const restored = await restoreRes.json();
                      setDailyTasks(prev => [restored, ...prev]);
                      window.dispatchEvent(new CustomEvent('accounts_erp_refresh', { detail: { type: 'task_restored', task: restored } }));
                    }
                  }
                },
                redo: async () => {
                  await fetch(`/api/accounts/daily-tasks/${taskId}`, { method: 'DELETE' });
                  setDailyTasks(prev => prev.filter(t => t.id !== taskId));
                  window.dispatchEvent(new CustomEvent('accounts_erp_refresh', { detail: { type: 'task_deleted', taskId } }));
                },
                label: `Deleted accounts task "${taskTitle}"`
              });
            }
          }
        } catch (err) {
          console.error('Error deleting accounts task:', err);
        }
      }
    });
  };

  // Toggle Task Status (Pending -> In Progress -> Completed)
  const handleToggleTaskStatus = async (task) => {
    const nextStatus = task.status === 'pending' ? 'in_progress' : (task.status === 'in_progress' ? 'completed' : 'pending');
    try {
      const res = await fetch(`/api/accounts/daily-tasks/${task.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      });
      const data = await res.json();
      if (res.ok) {
        setDailyTasks(prev => prev.map(t => t.id === task.id ? data : t));
        if (pushUndoAction) {
          pushUndoAction({
            type: 'ACCOUNTS_TOGGLE_TASK',
            taskId: task.id,
            prevStatus: task.status,
            newStatus: nextStatus,
            taskTitle: task.title,
            undo: async () => {
              const revertRes = await fetch(`/api/accounts/daily-tasks/${task.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: task.status })
              });
              if (revertRes.ok) {
                const updated = await revertRes.json();
                setDailyTasks(prev => prev.map(t => t.id === task.id ? updated : t));
                window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
              }
            },
            redo: async () => {
              const reapplyRes = await fetch(`/api/accounts/daily-tasks/${task.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: nextStatus })
              });
              if (reapplyRes.ok) {
                const updated = await reapplyRes.json();
                setDailyTasks(prev => prev.map(t => t.id === task.id ? updated : t));
                window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
              }
            },
            label: `Updated task "${task.title}" status to ${nextStatus}`
          });
        }
      }
    } catch (err) {
      console.error('Error updating task status:', err);
    }
  };

  // Handle Create Quotation
  const handleCreateQuotation = async (e) => {
    e.preventDefault();
    const finalDept = (isQuotationCustomDept && customQuotationDeptInput.trim())
      ? customQuotationDeptInput.trim()
      : quotationForm.department;

    if (isQuotationCustomDept && customQuotationDeptInput.trim() && !customQuotationDepts.includes(customQuotationDeptInput.trim())) {
      const updated = [...customQuotationDepts, customQuotationDeptInput.trim()];
      setCustomQuotationDepts(updated);
      try { localStorage.setItem('accounts_custom_quote_depts', JSON.stringify(updated)); } catch {}
    }

    try {
      const res = await fetch('/api/accounts/quotations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...quotationForm,
          department: finalDept
        })
      });
      const data = await res.json();
      if (res.ok) {
        setQuotations(prev => [data, ...prev]);
        setIsQuotationModalOpen(false);
        setIsQuotationCustomDept(false);
        setCustomQuotationDeptInput('');
        setQuotationForm({
          quotation_no: '',
          client_name: '',
          client_phone: '',
          project_title: '',
          department: 'Signage',
          estimated_amount: '',
          status: 'draft',
          quotation_date: new Date().toISOString().split('T')[0],
          valid_until: '',
          prepared_by: currentUser?.name || 'Accounts Staff',
          scope_of_work: '',
          notes: ''
        });
      }
    } catch (err) {
      console.error('Error creating quotation:', err);
    }
  };

  // Handle 1-Click Convert Quotation to Work Confirmed
  const handleConvertQuotation = async (e) => {
    e.preventDefault();
    if (!selectedQuoteForConvert) return;
    try {
      const res = await fetch(`/api/accounts/quotations/${selectedQuoteForConvert.id}/convert-to-work-confirmed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          advance_received: convertForm.advance_received,
          designer_assigned: convertForm.designer_assigned,
          notes: convertForm.notes,
          created_by_name: currentUser?.name
        })
      });
      const data = await res.json();
      if (res.ok) {
        if (data.workConfirmed) {
          setWorkConfirmed((prev) => {
            if (prev.some((w) => Number(w.id) === Number(data.workConfirmed.id))) {
              return prev.map((w) => (Number(w.id) === Number(data.workConfirmed.id) ? { ...w, ...data.workConfirmed } : w));
            }
            return [data.workConfirmed, ...prev];
          });
        }
        setQuotations(prev => prev.map(q => q.id === selectedQuoteForConvert.id ? { ...q, status: 'approved' } : q));
        setIsConvertModalOpen(false);
        setSelectedQuoteForConvert(null);
        setConvertForm({ advance_received: '', designer_assigned: '', notes: '' });
        handleTabChange('work_confirmed');
      }
    } catch (err) {
      console.error('Error converting quotation:', err);
    }
  };

  // Excel Export for Purchases
  const exportPurchasesExcel = () => {
    const headers = ['# ID', 'PO Number', 'Vendor Name', 'Category', 'Site / Store', 'Site Name', 'Description', 'Bill Date', 'Invoice No', 'Amount (₹)', 'Paid (₹)', 'Balance (₹)', 'Payment Status', 'Payment Mode'];
    const rows = purchases.map((p, idx) => [
      idx + 1,
      p.purchase_no,
      p.vendor_name,
      p.category,
      p.purchase_destination || '',
      p.site_name || '',
      p.description || '',
      p.bill_date || '',
      p.invoice_no || '',
      p.amount,
      p.paid_amount,
      Math.max(0, p.amount - p.paid_amount),
      p.payment_status.toUpperCase(),
      p.payment_mode
    ]);
    exportAoaToExcel(`Accounts_Purchases_${new Date().toISOString().split('T')[0]}.xlsx`, 'Purchases Ledger', [headers, ...rows]);
  };

  // Excel Export for Confirmed Work
  const exportWorkConfirmedExcel = () => {
    const headers = ['# ID', 'Project Name', 'Client Name', 'Phone', 'Category', 'Quotation No', 'Quotation Amount (₹)', 'Advance Received (₹)', 'Balance Outstanding (₹)', 'Billing Status', 'Designer Assigned', 'Production Status'];
    const rows = uniqueWorkConfirmed.map((w, idx) => [
      idx + 1,
      w.project_name,
      w.client_name,
      w.client_phone || '',
      w.project_category,
      w.confirmed_quotation_no || '',
      w.quotation_amount,
      w.advance_received,
      w.balance_amount,
      w.billing_status.toUpperCase(),
      w.designer_assigned || '',
      w.production_status || ''
    ]);
    exportAoaToExcel(`Accounts_Work_Confirmed_${new Date().toISOString().split('T')[0]}.xlsx`, 'Work Confirmed', [headers, ...rows]);
  };

  // Filtered views
  const filteredPurchases = purchases.filter(p => {
    if (showLinkedPurchase) return String(p.id) === linkedRecord;
    const amt = Number(p.amount) || 0;
    const paid = Number(p.paid_amount) || 0;
    const bal = Math.max(0, amt - paid);

    let matchStatus = true;
    if (purchaseFilter === 'all') {
      matchStatus = true;
    } else if (purchaseFilter === 'pending_dues') {
      matchStatus = bal > 0;
    } else if (purchaseFilter === 'pending') {
      matchStatus = p.payment_status === 'pending' || (paid === 0 && amt > 0);
    } else if (purchaseFilter === 'partial') {
      matchStatus = p.payment_status === 'partial' || (paid > 0 && bal > 0);
    } else if (purchaseFilter === 'paid') {
      matchStatus = p.payment_status === 'paid' || (amt > 0 && bal === 0);
    } else {
      matchStatus = p.payment_status === purchaseFilter;
    }

    const matchSearch = !purchaseSearch.trim() || 
      p.vendor_name.toLowerCase().includes(purchaseSearch.toLowerCase()) ||
      p.purchase_no.toLowerCase().includes(purchaseSearch.toLowerCase()) ||
      (p.description && p.description.toLowerCase().includes(purchaseSearch.toLowerCase())) ||
      (p.purchase_destination || '').toLowerCase().includes(purchaseSearch.toLowerCase()) ||
      (p.site_name || '').toLowerCase().includes(purchaseSearch.toLowerCase());
    return matchStatus && matchSearch;
  });

  const filteredPOs = useMemo(() => {
    let list = [...purchaseOrders];
    if (poFilter !== 'all') {
      list = list.filter(p => p.status === poFilter);
    }
    if (poSearch.trim()) {
      const q = poSearch.toLowerCase().trim();
      list = list.filter(p =>
        (p.po_no || '').toLowerCase().includes(q) ||
        (p.vendor_name || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (p.items_summary || '').toLowerCase().includes(q) ||
        (p.notes || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [purchaseOrders, poFilter, poSearch]);

  const poStats = useMemo(() => {
    return {
      total: purchaseOrders.length,
      placed: purchaseOrders.filter(p => p.status === 'placed').length,
      inTransit: purchaseOrders.filter(p => p.status === 'in_transit').length,
      received: purchaseOrders.filter(p => p.status === 'received').length,
      cancelled: purchaseOrders.filter(p => p.status === 'cancelled').length,
      totalEstAmount: purchaseOrders.reduce((sum, p) => sum + (Number(p.estimated_amount) || 0), 0)
    };
  }, [purchaseOrders]);

  const exportPOsExcel = () => {
    const today = new Date().toISOString().split('T')[0];
    const headers = ['PO Number', 'Order Date', 'Vendor', 'Phone', 'Category', 'Items Summary', 'Estimated Amount (₹)', 'Expected Delivery', 'Status', 'Payment Terms', 'Notes', 'Created By'];
    const rows = filteredPOs.map(p => [
      p.po_no,
      p.order_date,
      p.vendor_name,
      p.vendor_phone || '',
      p.category,
      p.items_summary,
      p.estimated_amount,
      p.expected_delivery || '',
      (p.status || '').toUpperCase(),
      p.payment_terms || '',
      p.notes || '',
      p.created_by_name || ''
    ]);
    exportAoaToExcel(`Accounts_Purchase_Orders_${today}.xlsx`, 'Purchase Orders', [headers, ...rows]);
  };

  const handleUpdatePoStatus = async (id, newStatus) => {
    try {
      const res = await fetch(`/api/accounts/purchase-orders/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        await fetchData();
        if (newStatus === 'received') {
          showSystemAlert('Purchase Order marked as Received and recorded in the Purchases list!', 'PO Received & Converted', 'success');
        }
      }
    } catch (err) {
      console.error('Error updating PO status:', err);
    }
  };

  const handleDeletePo = (id, poNo) => {
    const targetPo = purchaseOrders.find(p => p.id === id);
    setConfirmDialog({
      isOpen: true,
      title: 'Delete Purchase Order',
      message: `Are you sure you want to delete Purchase Order "${poNo}"?`,
      subMessage: 'This will permanently remove the purchase order record.',
      confirmText: 'Delete PO',
      cancelText: 'Cancel',
      isDanger: true,
      icon: Trash2,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/accounts/purchase-orders/${id}`, { method: 'DELETE' });
          if (res.ok) {
            setPurchaseOrders(prev => prev.filter(p => p.id !== id));
            if (pushUndoAction && targetPo) {
              pushUndoAction({
                type: 'ACCOUNTS_DELETE_PO',
                poId: id,
                poNo: targetPo.po_no || poNo,
                poData: targetPo,
                label: `Deleted purchase order "${targetPo.po_no || poNo}"`,
                undoLabel: `Restored purchase order "${targetPo.po_no || poNo}"`,
                redoLabel: `Deleted purchase order "${targetPo.po_no || poNo}"`,
                undo: async () => {
                  const restoreRes = await fetch('/api/accounts/purchase-orders', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(targetPo)
                  });
                  if (restoreRes.ok) {
                    window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
                  }
                },
                redo: async () => {
                  const deleteRes = await fetch(`/api/accounts/purchase-orders/${id}`, { method: 'DELETE' });
                  if (deleteRes.ok) {
                    window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
                  }
                }
              });
            }
            fetchData();
          }
        } catch (err) {
          console.error('Error deleting PO:', err);
        }
      }
    });
  };

  const handleSavePo = async (formData, isEditing, poId) => {
    try {
      const url = isEditing ? `/api/accounts/purchase-orders/${poId}` : '/api/accounts/purchase-orders';
      const method = isEditing ? 'PUT' : 'POST';
      const prevPo = isEditing ? purchaseOrders.find(p => p.id === poId) : null;
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        const savedPo = await res.json();
        setPoModal({ isOpen: false, po: null });
        fetchData();
        if (pushUndoAction) {
          if (isEditing && prevPo) {
            pushUndoAction({
              type: 'ACCOUNTS_EDIT_PO',
              poId,
              poNo: formData.po_no || prevPo.po_no,
              prevPoData: prevPo,
              newPoData: formData,
              label: `Edited purchase order "${formData.po_no || prevPo.po_no}"`,
              undoLabel: `Reverted edits for purchase order "${formData.po_no || prevPo.po_no}"`,
              redoLabel: `Re-applied edits for purchase order "${formData.po_no || prevPo.po_no}"`,
              undo: async () => {
                await fetch(`/api/accounts/purchase-orders/${poId}`, {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(prevPo)
                });
                window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
              },
              redo: async () => {
                await fetch(`/api/accounts/purchase-orders/${poId}`, {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(formData)
                });
                window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
              }
            });
          } else {
            pushUndoAction({
              type: 'ACCOUNTS_CREATE_PO',
              poId: savedPo.id,
              poNo: formData.po_no || savedPo.po_no,
              poData: formData,
              label: `Created purchase order "${formData.po_no || savedPo.po_no}"`,
              undoLabel: `Undone purchase order "${formData.po_no || savedPo.po_no}"`,
              redoLabel: `Restored purchase order "${formData.po_no || savedPo.po_no}"`,
              undo: async () => {
                await fetch(`/api/accounts/purchase-orders/${savedPo.id}`, { method: 'DELETE' });
                window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
              },
              redo: async () => {
                await fetch('/api/accounts/purchase-orders', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(formData)
                });
                window.dispatchEvent(new CustomEvent('accounts_erp_refresh'));
              }
            });
          }
        }
      }
    } catch (err) {
      console.error('Error saving PO:', err);
    }
  };

  const handleConvertPoSubmit = async (e) => {
    e.preventDefault();
    if (!poConvertModal.po) return;
    try {
      const res = await fetch(`/api/accounts/purchase-orders/${poConvertModal.po.id}/convert-to-purchase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoice_no: poConvertModal.invoiceNo,
          paid_amount: Number(poConvertModal.paidAmount) || 0,
          payment_mode: poConvertModal.paymentMode || 'Bank Transfer',
          notes: poConvertModal.notes
        })
      });
      if (res.ok) {
        setPoConvertModal({ isOpen: false, po: null, invoiceNo: '', paidAmount: '', paymentMode: 'Bank Transfer', notes: '' });
        setPurchaseSubTab('purchases');
        fetchData();
      }
    } catch (err) {
      console.error('Error converting PO to purchase:', err);
    }
  };

  // Deduplicate work confirmed projects by ID to prevent duplicate cards/stats from socket + HTTP race conditions
  const uniqueWorkConfirmed = useMemo(() => {
    const seen = new Set();
    const result = [];
    for (const w of workConfirmed) {
      if (!w || !w.id) continue;
      const idKey = Number(w.id);
      if (!seen.has(idKey)) {
        seen.add(idKey);
        result.push(w);
      }
    }
    return result;
  }, [workConfirmed]);

  const filteredWork = uniqueWorkConfirmed.filter(w => {
    if (showLinkedWork) return String(w.id) === linkedRecord;
    const qAmt = Number(w.quotation_amount) || 0;
    const adv = Number(w.advance_received) || 0;
    const bal = Math.max(0, qAmt - adv);

    let matchStatus = true;
    if (workFilter === 'all') {
      matchStatus = true;
    } else if (workFilter === 'receivables_due' || workFilter === 'pending_balance') {
      matchStatus = bal > 0;
    } else if (workFilter === 'advance_pending') {
      matchStatus = w.billing_status === 'advance_pending' || (adv === 0 && qAmt > 0);
    } else if (workFilter === 'partially_billed') {
      matchStatus = w.billing_status === 'partially_billed' || (adv > 0 && bal > 0);
    } else if (workFilter === 'advance_paid') {
      matchStatus = w.billing_status === 'advance_paid' || adv > 0;
    } else if (workFilter === 'fully_paid') {
      matchStatus = w.billing_status === 'fully_paid' || (qAmt > 0 && bal === 0);
    } else {
      matchStatus = w.billing_status === workFilter;
    }

    const matchSearch = !workSearch.trim() ||
      w.project_name.toLowerCase().includes(workSearch.toLowerCase()) ||
      w.client_name.toLowerCase().includes(workSearch.toLowerCase()) ||
      (w.confirmed_quotation_no && w.confirmed_quotation_no.toLowerCase().includes(workSearch.toLowerCase()));
    return matchStatus && matchSearch;
  });

  // Channels the current user belongs to (strict WhatsApp group isolation)
  const userJoinedChannels = useMemo(() => {
    if (!currentUser?.id) return channels;
    const myId = Number(currentUser.id);
    return channels.filter((ch) =>
      ch.is_member || (ch.members || []).some((m) => Number(m.user_id) === myId)
    );
  }, [channels, currentUser]);

  // Auto-sync active commChannel to user's available joined channels
  useEffect(() => {
    if (userJoinedChannels.length > 0 && !userJoinedChannels.some(c => c.key === commChannel)) {
      setCommChannel(userJoinedChannels[0].key);
    }
  }, [userJoinedChannels, commChannel]);

  const currentChannel = channels.find(c => c.key === commChannel) || {
    key: commChannel,
    name: commChannel === 'accounts_team' ? 'Accounts Department Channel' : (commChannel === 'management' ? 'Management & Accounts Channel' : 'Front Office & Billing Coordination'),
    shortName: commChannel === 'accounts_team' ? 'Accounts Team' : (commChannel === 'management' ? 'Management & Director' : 'Front Office & Staff'),
    description: 'Channel communications and coordination.',
    members: []
  };
  const currentChannelMembers = currentChannel.members || [];

  const isCurrentUserMemberOfCurrentChannel = useMemo(() => {
    if (commMode === 'direct') return true;
    if (!currentUser?.id) return false;
    const myId = Number(currentUser.id);
    return (currentChannelMembers || []).some(m => Number(m.user_id) === myId);
  }, [commMode, currentChannelMembers, currentUser]);

  const isCurrentChannelAdmin = useMemo(() => {
    if (!currentUser?.id) return false;
    if (['developer', 'director'].includes(currentUser?.role)) return true;
    return (currentChannelMembers || []).some(
      m => Number(m.user_id) === Number(currentUser.id) && m.is_admin === 1
    );
  }, [currentChannelMembers, currentUser]);

  const filteredCommunications = useMemo(() => {
    if (commMode === 'direct') {
      if (!selectedContact) return [];
      const myId = Number(currentUser?.id);
      const theirId = Number(selectedContact.id);
      return communications.filter(
        (c) =>
          c.channel === 'direct' &&
          ((Number(c.sender_id) === myId && Number(c.recipient_id) === theirId) ||
            (Number(c.sender_id) === theirId && Number(c.recipient_id) === myId))
      );
    }
    // Strict Group Isolation: Non-members cannot see group messages
    if (!isCurrentUserMemberOfCurrentChannel) {
      return [];
    }
    return communications.filter((c) => c.channel === commChannel);
  }, [communications, commMode, commChannel, selectedContact, currentUser, isCurrentUserMemberOfCurrentChannel]);

  // WhatsApp-Style True Unread Message Counts (only unread messages for currentUser)
  const unreadCommunicationsCount = useMemo(() => {
    if (!currentUser?.id) return 0;
    const myId = Number(currentUser.id);
    return communications.filter((c) => {
      if (Number(c.sender_id) === myId) return false;
      if (c.sender_role === 'system' || Number(c.sender_id) === 0) return false;
      if (c.is_deleted === 1) return false;
      if (Number(c.read_by_me) === 1) return false;
      if (markedReadIdsRef.current?.has(c.id)) return false;
      return true;
    }).length;
  }, [communications, currentUser]);

  const totalGroupsUnread = useMemo(() => {
    if (!currentUser?.id) return 0;
    const myId = Number(currentUser.id);
    return communications.filter((c) => {
      if (c.channel === 'direct') return false;
      if (Number(c.sender_id) === myId) return false;
      if (c.sender_role === 'system' || Number(c.sender_id) === 0) return false;
      if (c.is_deleted === 1) return false;
      if (Number(c.read_by_me) === 1) return false;
      if (markedReadIdsRef.current?.has(c.id)) return false;
      return true;
    }).length;
  }, [communications, currentUser]);

  const totalDirectUnread = useMemo(() => {
    if (!currentUser?.id) return 0;
    const myId = Number(currentUser.id);
    return communications.filter((c) => {
      if (c.channel !== 'direct') return false;
      if (Number(c.sender_id) === myId || Number(c.recipient_id) !== myId) return false;
      if (c.is_deleted === 1) return false;
      if (Number(c.read_by_me) === 1) return false;
      if (markedReadIdsRef.current?.has(c.id)) return false;
      return true;
    }).length;
  }, [communications, currentUser]);

  const getChannelUnreadCount = (channelKey) => {
    if (!currentUser?.id) return 0;
    const myId = Number(currentUser.id);
    return communications.filter((c) => {
      if (c.channel !== channelKey) return false;
      if (Number(c.sender_id) === myId) return false;
      if (c.sender_role === 'system' || Number(c.sender_id) === 0) return false;
      if (c.is_deleted === 1) return false;
      if (Number(c.read_by_me) === 1) return false;
      if (markedReadIdsRef.current?.has(c.id)) return false;
      return true;
    }).length;
  };

  const getContactUnreadCount = (contactId) => {
    if (!currentUser?.id) return 0;
    const myId = Number(currentUser.id);
    return communications.filter((c) => {
      if (c.channel !== 'direct') return false;
      if (Number(c.sender_id) !== Number(contactId) || Number(c.recipient_id) !== myId) return false;
      if (c.is_deleted === 1) return false;
      if (Number(c.read_by_me) === 1) return false;
      if (markedReadIdsRef.current?.has(c.id)) return false;
      return true;
    }).length;
  };

  // WhatsApp-style Auto Read Receipts: Mark incoming messages as viewed by current user
  useEffect(() => {
    if (activeTab !== 'communications' || !currentUser?.id) return;

    const unreadMsgs = filteredCommunications.filter(
      (m) =>
        Number(m.sender_id) !== Number(currentUser.id) &&
        m.sender_role !== 'system' &&
        m.id &&
        Number(m.read_by_me) !== 1 &&
        !markedReadIdsRef.current.has(m.id)
    );

    if (unreadMsgs.length === 0) return;

    const unreadIds = unreadMsgs.map((m) => m.id);
    unreadIds.forEach((id) => markedReadIdsRef.current.add(id));

    // Immediately update local state so unread badge clears
    setCommunications((prev) =>
      prev.map((m) => unreadIds.includes(m.id) ? { ...m, read_by_me: 1 } : m)
    );

    fetch('/api/accounts/communications/mark-read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message_ids: unreadIds,
        user_id: currentUser.id,
        user_name: currentUser.name,
        user_role: currentUser.role,
        user_specialization: currentUser.specialization,
        channel: commMode === 'direct' ? 'direct' : commChannel,
        contact_id: selectedContact?.id
      })
    }).catch((err) => console.error('Error marking messages as read:', err));
  }, [activeTab, filteredCommunications, commMode, commChannel, selectedContact, currentUser]);

  const filteredTasks = dailyTasks.filter(t => {
    if (isSreejaUser(currentUser) || isSinoUser(currentUser)) {
      const matchDate = !taskDateFilter || t.task_date === taskDateFilter;
      return Number(t.user_id) === Number(currentUser.id) && matchDate;
    }
    const matchUser = taskUserFilter === 'all' || Number(t.user_id) === Number(taskUserFilter);
    const matchDate = !taskDateFilter || t.task_date === taskDateFilter;
    return matchUser && matchDate;
  });

  const filteredQuotations = quotations.filter(q => {
    const matchStatus = quotationFilter === 'all' || q.status === quotationFilter;
    const matchSearch = !quotationSearch.trim() ||
      q.client_name.toLowerCase().includes(quotationSearch.toLowerCase()) ||
      q.project_title.toLowerCase().includes(quotationSearch.toLowerCase()) ||
      q.quotation_no.toLowerCase().includes(quotationSearch.toLowerCase());
    return matchStatus && matchSearch;
  });

  // KPI Calculations
  const totalPurchaseSpend = purchases.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
  const totalPurchasePaid = purchases.reduce((acc, p) => acc + (Number(p.paid_amount) || 0), 0);
  const totalPurchasePending = Math.max(0, totalPurchaseSpend - totalPurchasePaid);

  const totalConfirmedValue = uniqueWorkConfirmed.reduce((acc, w) => acc + (Number(w.quotation_amount) || 0), 0);
  const totalAdvanceCollected = uniqueWorkConfirmed.reduce((acc, w) => acc + (Number(w.advance_received) || 0), 0);
  const totalReceivablesDue = Math.max(0, totalConfirmedValue - totalAdvanceCollected);

  const todayStr = new Date().toISOString().split('T')[0];
  const todayTasks = dailyTasks.filter(t => {
    const isToday = t.task_date === todayStr;
    if (isSreejaUser(currentUser) || isSinoUser(currentUser)) {
      return isToday && Number(t.user_id) === Number(currentUser.id);
    }
    return isToday;
  });
  const todayTasksCompleted = todayTasks.filter(t => t.status === 'completed').length;

  const scrollToWorkflowTabs = () => {
    const el = document.getElementById('accounts-workflow-tabs');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="w-full max-w-full overflow-x-hidden px-3.5 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-12 space-y-3 sm:space-y-4 animate-fade-slide">
      
      {/* 1. Accounts & Financial Management Executive Header Banner */}
      <div className={`p-3.5 sm:p-4 lg:p-5 rounded-2xl sm:rounded-3xl border shadow-lg relative overflow-hidden transition-all ${
        isLight
          ? 'bg-gradient-to-br from-white via-amber-50/25 to-slate-50 text-slate-900 border-slate-200/90 shadow-slate-200/50'
          : 'bg-gradient-to-br from-[#161b22] via-[#1c2128] to-[#0d1117] text-white border-[#30363d] shadow-black/40'
      }`}>
        {/* Subtle Decorative Ambient Glow */}
        <div className={`absolute -top-24 -right-24 w-80 h-80 rounded-full blur-3xl pointer-events-none ${
          isLight ? 'bg-amber-400/15' : 'bg-amber-500/15'
        }`} />
        <div className={`absolute -bottom-24 -left-24 w-80 h-80 rounded-full blur-3xl pointer-events-none ${
          isLight ? 'bg-amber-400/15' : 'bg-amber-500/10'
        }`} />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4">
          <div className="space-y-1 sm:space-y-1.5">
            <div className="flex items-center space-x-2.5">
              <div className={`h-8 w-8 rounded-xl border flex items-center justify-center shrink-0 shadow-inner ${
                isLight
                  ? 'bg-amber-50 text-amber-600 border-amber-200/80 shadow-2xs'
                  : 'bg-gradient-to-br from-amber-500/20 to-orange-500/20 border-amber-400/30 text-amber-400'
              }`}>
                <Receipt className="w-4 h-4" />
              </div>
              <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border backdrop-blur-sm ${
                isLight
                  ? 'bg-amber-50/80 border-amber-200/80 text-amber-700 shadow-2xs'
                  : 'bg-amber-500/15 border-amber-400/30 text-amber-300'
              }`}>
                <Sparkles className="w-3 h-3 mr-1 text-amber-500" />
                <span>Accounts & Finance Section</span>
              </div>
            </div>

            <h1 className={`text-base sm:text-lg lg:text-xl font-heading font-black tracking-tight ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}>
              {isSourcingUser(currentUser) ? 'Purchases & Daily Tasks' : 'Accounts & Financial Management'}
            </h1>
            <p className={`text-[11px] sm:text-xs max-w-2xl lg:max-w-3xl font-normal leading-relaxed ${
              isLight ? 'text-slate-600' : 'text-slate-300'
            }`}>
              {isSourcingUser(currentUser)
                ? 'Sourcing procurement records, purchase orders, vendor invoices, communication log, and daily work tasks.'
                : 'Enterprise financial ledger for daily task workflows, payables & receivables reconciliation, procurement orders, client quotations, and confirmed project accounts.'
              }
            </p>
          </div>

          {/* Action Buttons: Add Self Task, Assign Accounts Task, Add Profile & Refresh */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0 self-start md:self-auto">
            <button
              type="button"
              onClick={handleOpenSelfTaskModal}
              className={`px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl border text-xs font-extrabold transition flex items-center justify-center space-x-1.5 shadow-2xs cursor-pointer ios-btn-spring ${
                isLight
                  ? 'border-amber-400/60 bg-amber-50/80 hover:bg-amber-100 text-amber-900'
                  : 'border-amber-500/40 bg-amber-950/30 hover:bg-amber-950/50 text-amber-300'
              }`}
              title="Add a task for yourself"
            >
              <User className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>Add Self Task</span>
            </button>

            {/* Give Work Report for Sreeja and Sino V K */}
            {(isSreejaUser(currentUser) || isSinoUser(currentUser)) && (
              <button
                type="button"
                onClick={() => setIsWorkReportModalOpen(true)}
                className="px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-extrabold text-xs shadow-md shadow-emerald-500/20 transition flex items-center justify-center space-x-1.5 active:scale-95 cursor-pointer ios-btn-spring"
                title={isSinoUser(currentUser) ? "Submit daily work report to Rebeesh K S (Finance Manager)" : "Submit daily work report to Ajeesh Vijayan (Purchase Manager)"}
              >
                <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Give Work Report</span>
              </button>
            )}

            {!isSreejaUser(currentUser) && !isSinoUser(currentUser) && (
              <button
                type="button"
                onClick={handleOpenAssignTaskModal}
                className="px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl btn-premium-primary text-white text-xs font-extrabold transition flex items-center justify-center space-x-1.5 shadow-md shadow-amber-500/25 cursor-pointer ios-btn-spring"
                title="Assign Task to Accounts Department Employee"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Assign Task</span>
              </button>
            )}

            {onOpenAddDesignerModal && !isSourcingUser(currentUser) && (
              <button
                type="button"
                onClick={onOpenAddDesignerModal}
                className={`px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl border text-xs font-bold transition flex items-center justify-center space-x-1.5 shadow-2xs cursor-pointer ios-btn-spring ${
                  isLight
                    ? 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700 shadow-2xs'
                    : 'border-white/20 bg-white/10 hover:bg-white/20 text-white'
                }`}
                title="Add New Staff / Accounts Profile"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add Profile</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Accounts Executive KPI Ribbon (ReactBits SpotlightCard & iOS Squircle) */}
      <div className={`grid gap-3 sm:gap-3.5 ${isSourcingUser(currentUser) ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5'}`}>
        {/* 1. Pending Payables */}
        <SpotlightCard
          isLight={isLight}
          spotlightColor="rgba(244, 63, 94, 0.15)"
          onClick={() => {
            handleTabChange('purchases');
            setPurchaseSubTab('purchases');
            setPurchaseFilter(purchaseFilter === 'pending_dues' ? 'all' : 'pending_dues');
            scrollToWorkflowTabs();
          }}
          className={`ios-card-interactive p-4 rounded-[22px] border cursor-pointer select-none transition-all duration-200 hover:-translate-y-0.5 ${
            activeTab === 'purchases' && purchaseSubTab === 'purchases' && purchaseFilter === 'pending_dues'
              ? 'ring-2 ring-rose-500/70 border-rose-500/80 shadow-md bg-rose-500/5'
              : isLight ? 'bg-white border-slate-200 shadow-sm hover:border-rose-300' : 'bg-[#161b22] border-[#30363d] hover:border-rose-500/40'
          }`}
          title="Click to view Outstanding Vendor Payables"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Pending Payables</span>
            <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center shadow-xs">
              <DollarSign className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white flex items-baseline">
            <span className="text-rose-500 text-lg mr-0.5 font-sans">₹</span>
            {totalPurchasePending.toLocaleString()}
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 truncate">
              Vendor Dues Outstanding
            </span>
            <span className="text-[10px] font-bold text-rose-500 dark:text-rose-400 flex items-center opacity-80 group-hover:opacity-100">
              View →
            </span>
          </div>
        </SpotlightCard>

        {/* 2. Balance Receivables (Hidden for Sourcing Manager) */}
        {!isSourcingUser(currentUser) && (
          <SpotlightCard
            isLight={isLight}
            spotlightColor="rgba(16, 185, 129, 0.15)"
            onClick={() => {
              handleTabChange('work_confirmed');
              setWorkFilter(workFilter === 'receivables_due' ? 'all' : 'receivables_due');
              scrollToWorkflowTabs();
            }}
            className={`ios-card-interactive p-4 rounded-[22px] border cursor-pointer select-none transition-all duration-200 hover:-translate-y-0.5 ${
              activeTab === 'work_confirmed' && workFilter === 'receivables_due'
                ? 'ring-2 ring-emerald-500/70 border-emerald-500/80 shadow-md bg-emerald-500/5'
                : isLight ? 'bg-white border-slate-200 shadow-sm hover:border-emerald-300' : 'bg-[#161b22] border-[#30363d] hover:border-emerald-500/40'
            }`}
            title="Click to view Confirmed Job Orders with Client Inflow Pending (₹193,000)"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Balance Receivables</span>
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shadow-xs">
                <TrendingUp className="w-4 h-4 stroke-[2.5]" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white flex items-baseline">
              <span className="text-emerald-500 text-lg mr-0.5 font-sans">₹</span>
              {totalReceivablesDue.toLocaleString()}
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 truncate">
                Client Inflow Pending
              </span>
              <span className="text-[10px] font-bold text-emerald-500 dark:text-emerald-400 flex items-center opacity-80 group-hover:opacity-100">
                View →
              </span>
            </div>
          </SpotlightCard>
        )}

        {/* 3. Today's Tasks */}
        <SpotlightCard
          isLight={isLight}
          spotlightColor="rgba(245, 158, 11, 0.15)"
          onClick={() => {
            handleTabChange('daily_tasks');
            scrollToWorkflowTabs();
          }}
          className={`ios-card-interactive p-4 rounded-[22px] border cursor-pointer select-none transition-all duration-200 hover:-translate-y-0.5 ${
            activeTab === 'daily_tasks'
              ? 'ring-2 ring-amber-500/70 border-amber-500/80 shadow-md bg-amber-500/5'
              : isLight ? 'bg-white border-slate-200 shadow-sm hover:border-amber-300' : 'bg-[#161b22] border-[#30363d] hover:border-amber-500/40'
          }`}
          title="Click to view Accounts Daily Tasks & Personnel Checklists"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Daily Tasks</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shadow-xs">
              <ListTodo className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white">
            {todayTasks.length}
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 truncate">
              {todayTasksCompleted} Completed Today
            </span>
            <span className="text-[10px] font-bold text-amber-500 dark:text-amber-400 flex items-center opacity-80 group-hover:opacity-100">
              View →
            </span>
          </div>
        </SpotlightCard>

        {/* 4. Purchases */}
        <SpotlightCard
          isLight={isLight}
          spotlightColor="rgba(59, 130, 246, 0.15)"
          onClick={() => {
            handleTabChange('purchases');
            setPurchaseSubTab('orders');
            setPoFilter('all');
            scrollToWorkflowTabs();
          }}
          className={`ios-card-interactive p-4 rounded-[22px] border cursor-pointer select-none transition-all duration-200 hover:-translate-y-0.5 ${
            activeTab === 'purchases' && purchaseSubTab === 'orders'
              ? 'ring-2 ring-blue-500/70 border-blue-500/80 shadow-md bg-blue-500/5'
              : isLight ? 'bg-white border-slate-200 shadow-sm hover:border-blue-300' : 'bg-[#161b22] border-[#30363d] hover:border-blue-500/40'
          }`}
          title="Click to view Purchase Orders & Procurement Records"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Purchase Orders</span>
            <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center shadow-xs">
              <ShoppingBag className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white">
            {purchases.length}
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 truncate">
              Procurement Records
            </span>
            <span className="text-[10px] font-bold text-blue-500 dark:text-blue-400 flex items-center opacity-80 group-hover:opacity-100">
              View →
            </span>
          </div>
        </SpotlightCard>

        {/* 5. Work Confirmed (Hidden for Sourcing Manager) */}
        {!isSourcingUser(currentUser) && (
          <SpotlightCard
            isLight={isLight}
            spotlightColor="rgba(168, 85, 247, 0.15)"
            onClick={() => {
              handleTabChange('work_confirmed');
              setWorkFilter('all');
              scrollToWorkflowTabs();
            }}
            className={`ios-card-interactive p-4 rounded-[22px] border cursor-pointer select-none transition-all duration-200 hover:-translate-y-0.5 ${
              activeTab === 'work_confirmed' && workFilter === 'all'
                ? 'ring-2 ring-purple-500/70 border-purple-500/80 shadow-md bg-purple-500/5'
                : isLight ? 'bg-white border-slate-200 shadow-sm hover:border-purple-300' : 'bg-[#161b22] border-[#30363d] hover:border-purple-500/40'
            }`}
            title="Click to view Confirmed Job Orders"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Work Confirmed</span>
              <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center shadow-xs">
                <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white">
              {uniqueWorkConfirmed.length}
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 truncate">
                Confirmed Job Orders
              </span>
              <span className="text-[10px] font-bold text-purple-500 dark:text-purple-400 flex items-center opacity-80 group-hover:opacity-100">
                View →
              </span>
            </div>
          </SpotlightCard>
        )}
      </div>

      {/* 2. Primary Workflow Tabs (iOS Segmented Track & Spring Haptics) */}
      <div 
        id="accounts-workflow-tabs"
        className={`p-1.5 rounded-[20px] border flex items-center space-x-1.5 overflow-x-auto no-scrollbar scroll-smooth transition-all ${
        isLight 
          ? 'bg-black/[0.04] border-black/[0.06] shadow-inner' 
          : 'bg-white/[0.05] border-white/[0.08] shadow-[inset_0_1px_3px_rgba(0,0,0,0.5)]'
      }`}>
        {/* TAB 1: DAILY TASKS */}
        <button
          type="button"
          onClick={() => handleTabChange('daily_tasks')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 shrink-0 cursor-pointer ios-btn-spring select-none ${
            activeTab === 'daily_tasks'
              ? isLight
                ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
              : isLight ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium' : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
          }`}
        >
          <ListTodo className="w-3.5 h-3.5 shrink-0 text-amber-500" />
          <span>Daily Tasks</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono shrink-0 transition-all font-bold ${
            activeTab === 'daily_tasks'
              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30'
              : 'bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-slate-300'
          }`}>
            {todayTasks.length}
          </span>
        </button>

        {/* TAB: WORK REPORTS (For Sreeja, Sino V K, and Rebeesh K S) */}
        {(isSreejaUser(currentUser) || isSinoUser(currentUser) || isRebeeshUser(currentUser)) && (
          <button
            type="button"
            onClick={() => handleTabChange('work_reports')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 shrink-0 cursor-pointer ios-btn-spring select-none ${
              activeTab === 'work_reports'
                ? isLight
                  ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                  : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
                : isLight ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium' : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
            }`}
          >
            <FileText className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
            <span>{isRebeeshUser(currentUser) ? 'Staff Work Reports' : 'Work Reports'}</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono shrink-0 transition-all font-bold ${
              activeTab === 'work_reports'
                ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30'
                : 'bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-slate-300'
            }`}>
              {myWorkReports.length}
            </span>
          </button>
        )}

        {/* TAB 2: COMMUNICATIONS */}
        <button
          type="button"
          onClick={() => handleTabChange('communications')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 shrink-0 cursor-pointer ios-btn-spring select-none ${
            activeTab === 'communications'
              ? isLight
                ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
              : isLight ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium' : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5 shrink-0 text-amber-500" />
          <span>Communications</span>
          {unreadCommunicationsCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500 text-white font-mono shadow-xs animate-pulse shrink-0">
              {unreadCommunicationsCount}
            </span>
          )}
        </button>

        {/* TAB 3: PURCHASE & ORDERS */}
        <button
          type="button"
          onClick={() => handleTabChange('purchases')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 shrink-0 cursor-pointer ios-btn-spring select-none ${
            activeTab === 'purchases'
              ? isLight
                ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
              : isLight ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium' : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5 shrink-0 text-amber-500" />
          <span>Purchase &amp; Orders</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono shrink-0 transition-all font-bold ${
            activeTab === 'purchases'
              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30'
              : 'bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-slate-300'
          }`}>
            {purchaseOrders.length + purchases.length}
          </span>
        </button>

        {/* TAB 4: QUOTATION DETAILS (Hidden for Sourcing Profile) */}
        {!isSourcingUser(currentUser) && (
          <button
            type="button"
            onClick={() => handleTabChange('quotations')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 shrink-0 cursor-pointer ios-btn-spring select-none ${
              activeTab === 'quotations'
                ? isLight
                  ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                  : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
                : isLight ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium' : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
            }`}
          >
            <FileText className="w-3.5 h-3.5 shrink-0 text-amber-500" />
            <span>Quotation Details</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono shrink-0 transition-all font-bold ${
              activeTab === 'quotations'
                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30'
                : 'bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-slate-300'
            }`}>
              {quotations.length}
            </span>
          </button>
        )}

        {/* TAB 5: WORK CONFIRMED (Hidden for Sourcing Profile) */}
        {!isSourcingUser(currentUser) && (
          <button
            type="button"
            onClick={() => handleTabChange('work_confirmed')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 shrink-0 cursor-pointer ios-btn-spring select-none ${
              activeTab === 'work_confirmed'
                ? isLight
                  ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                  : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
                : isLight ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium' : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-amber-500" />
            <span>Work Confirmed</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono shrink-0 transition-all font-bold ${
              activeTab === 'work_confirmed'
                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30'
                : 'bg-slate-200/70 text-slate-700 dark:bg-[#21262d] dark:text-slate-300'
            }`}>
              {uniqueWorkConfirmed.length}
            </span>
          </button>
        )}

        {/* TAB 6: ACCOUNTS CALENDAR & COMPLIANCE (Hidden for Sourcing Profile) */}
        {!isSourcingUser(currentUser) && (
          <button
            type="button"
            onClick={() => handleTabChange('calendar')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 shrink-0 cursor-pointer ios-btn-spring select-none ${
              activeTab === 'calendar'
                ? isLight
                  ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                  : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
                : isLight ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium' : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 shrink-0 text-amber-500" />
            <span>Accounts Calendar</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono shrink-0 transition-all font-bold ${
              activeTab === 'calendar'
                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30'
                : 'bg-slate-200/70 text-slate-700 dark:bg-[#21262d] dark:text-slate-300'
            }`}>
              Compliance
            </span>
          </button>
        )}

        {/* TAB 7: COMPANY CALENDAR & ROSTER SCHEDULE */}
        {!isSourcingUser(currentUser) && (
          <button
            type="button"
            onClick={() => handleTabChange('company_calendar')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 shrink-0 cursor-pointer ios-btn-spring select-none ${
              activeTab === 'company_calendar'
                ? isLight
                  ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                  : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
                : isLight ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium' : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5 shrink-0 text-amber-500" />
            <span>Company Calendar</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono shrink-0 transition-all font-bold ${
              activeTab === 'company_calendar'
                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30'
                : 'bg-slate-200/70 text-slate-700 dark:bg-[#21262d] dark:text-slate-300'
            }`}>
              Company
            </span>
          </button>
        )}
      </div>

      {/* ========================================================= */}
      {/* TAB 6: ACCOUNTS CALENDAR & COMPLIANCE                     */}
      {/* ========================================================= */}
      {(showLinkedPurchase || showLinkedWork) && (
        <div className="mb-4 flex items-center justify-between gap-3 text-sm">
          <span>Showing linked {showLinkedPurchase ? 'purchase' : 'confirmed work'} record.</span>
          <button type="button" className="underline" onClick={() => navigate(location.pathname, { replace: true })}>
            Show all records
          </button>
        </div>
      )}
      {activeTab === 'calendar' && (
        <AccountsCalendarTab
          currentUser={currentUser}
          theme={theme}
          isLight={isLight}
          setConfirmDialog={setConfirmDialog}
        />
      )}

      {/* ========================================================= */}
      {/* TAB 7: COMPANY CALENDAR & ROSTER SCHEDULE                 */}
      {/* ========================================================= */}
      {activeTab === 'company_calendar' && (
        <div className="space-y-4 animate-fade-slide">
          <CompanyScheduleCalendar
            currentUser={currentUser}
            theme={theme}
            initialDepartment={(isSajithaUser(currentUser) || isRebeeshUser(currentUser)) ? 'accounts' : 'all'}
            onAssignTask={handleOpenAssignTaskModal}
          />
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 1: PURCHASE DETAILS                                  */}
      {/* ========================================================= */}
      {activeTab === 'purchases' && (
        <div className="space-y-6">
          {/* Segmented Sub-Tab Switch (Matching Material Sourcing & Fleet design) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className={`segmented-pill-track p-1 rounded-2xl border flex items-center space-x-1 shrink-0 ${
              isLight ? 'bg-slate-100/90 border-slate-200' : 'bg-[#21262d]/90 border-[#30363d]'
            }`}>
              <button
                type="button"
                onClick={() => setPurchaseSubTab('orders')}
                className={`ios-btn-spring px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer select-none flex items-center space-x-2 ${
                  purchaseSubTab === 'orders' ? 'ios-tab-active shadow-sm' : 'ios-tab-inactive'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Purchase Orders ({purchaseOrders.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setPurchaseSubTab('purchases')}
                className={`ios-btn-spring px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer select-none flex items-center space-x-2 ${
                  purchaseSubTab === 'purchases' ? 'ios-tab-active shadow-sm' : 'ios-tab-inactive'
                }`}
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>Purchases ({purchases.length})</span>
              </button>
            </div>
          </div>

          {/* ========================================================= */}
          {/* SUB-TAB 1: PURCHASE ORDERS (PO Procurement)              */}
          {/* ========================================================= */}
          {purchaseSubTab === 'orders' && (
            <div className="space-y-6">
              {/* PO KPI Ribbon */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className={`p-5 rounded-2xl border shadow-xs ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Purchase Orders</div>
                  <div className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400 mt-1">{poStats.total}</div>
                  <div className="text-[11px] text-slate-400 mt-1">Est. Value: ₹{poStats.totalEstAmount.toLocaleString()}</div>
                </div>

                <div className={`p-5 rounded-2xl border shadow-xs ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Awaiting Dispatch</div>
                  <div className="text-2xl font-black font-mono text-blue-500 mt-1">{poStats.placed}</div>
                  <div className="text-[11px] text-slate-400 mt-1">POs placed with suppliers</div>
                </div>

                <div className={`p-5 rounded-2xl border shadow-xs ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">In Transit</div>
                  <div className="text-2xl font-black font-mono text-amber-500 mt-1">{poStats.inTransit}</div>
                  <div className="text-[11px] text-slate-400 mt-1">Dispatched & on the way</div>
                </div>

                <div className={`p-5 rounded-2xl border shadow-xs ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Received & Delivered</div>
                  <div className="text-2xl font-black font-mono text-emerald-500 mt-1">{poStats.received}</div>
                  <div className="text-[11px] text-slate-400 mt-1">Delivered to site / warehouse</div>
                </div>
              </div>

              {/* Action & Filter Toolbar for POs */}
              <div className={`p-3.5 sm:p-4 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ios-glass shadow-xs ${
                isLight ? 'bg-white/80 border-slate-200/80' : 'bg-[#161b22]/80 border-white/10'
              }`}>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative min-w-[220px]">
                    <Search className="w-4 h-4 text-amber-500 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search PO #, vendor, items..."
                      value={poSearch}
                      onChange={(e) => setPoSearch(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 rounded-xl text-xs font-bold border transition-all ios-input"
                    />
                  </div>

                  {/* Status Filter (iOS Segmented Control) */}
                  <div className={`p-1 rounded-xl border flex items-center space-x-1 ${
                    isLight ? 'bg-black/[0.04] border-black/[0.06]' : 'bg-white/[0.05] border-white/[0.08]'
                  }`}>
                    {['all', 'placed', 'in_transit', 'received', 'cancelled'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setPoFilter(st)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold uppercase transition-all cursor-pointer ios-btn-spring select-none ${
                          poFilter === st
                            ? 'btn-premium-primary text-white shadow-xs'
                            : isLight ? 'text-slate-600 hover:text-slate-950 hover:bg-white/70' : 'text-slate-400 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        {st.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center space-x-2.5">
                  <button
                    type="button"
                    onClick={exportPOsExcel}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 border ios-btn-spring cursor-pointer select-none ${
                      isLight ? 'bg-white/80 hover:bg-slate-100 border-slate-300 text-slate-700 shadow-2xs' : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
                    }`}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-amber-500" />
                    <span>Export Excel</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPoModal({ isOpen: true, po: null })}
                    className="px-4 py-2 rounded-xl text-xs font-extrabold btn-premium-primary text-white shadow-md flex items-center space-x-1.5 transition-all ios-btn-spring cursor-pointer select-none"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span>Create Purchase Order</span>
                  </button>
                </div>
              </div>

              {/* PO Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredPOs.length === 0 ? (
                  <div className="col-span-full p-12 text-center border border-dashed rounded-3xl text-slate-400 text-xs font-semibold">
                    No purchase orders found matching this filter. Click "+ Create Purchase Order" above to place a new procurement order.
                  </div>
                ) : (
                  filteredPOs.map((p) => {
                    const isInTransit = p.status === 'in_transit';
                    const isReceived = p.status === 'received';
                    const isPlaced = p.status === 'placed';
                    const isCancelled = p.status === 'cancelled';
                    const existingPurchase = purchases.find(pur => pur.purchase_no === p.po_no || (p.po_no && pur.notes && pur.notes.includes(p.po_no)));

                    return (
                      <div
                        key={p.id}
                        className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between h-full space-y-3.5 transition-all shadow-xs ${
                          isLight ? 'bg-white/95 border-slate-200 hover:border-amber-400' : 'bg-[#161b22]/95 border-[#30363d] hover:border-amber-500'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 border-b pb-3 border-slate-100 dark:border-slate-800">
                          <div>
                            <div className="flex items-center space-x-2">
                              <span className="font-mono text-xs font-black text-amber-600 dark:text-amber-400">
                                {p.po_no}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                                isInTransit
                                  ? 'bg-amber-500 text-slate-950 border-amber-400 animate-pulse font-black'
                                  : isReceived
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                  : isPlaced
                                  ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30'
                                  : 'bg-rose-500/15 text-rose-600 border-rose-500/30'
                              }`}>
                                {p.status ? p.status.replace('_', ' ') : 'placed'}
                              </span>
                            </div>
                            <div className="text-xs font-bold text-slate-400 mt-1 flex items-center space-x-1">
                              <Calendar className="w-3 h-3" />
                              <span>Ordered: {p.order_date ? formatIndianReportDate(p.order_date) : 'N/A'}</span>
                            </div>
                          </div>

                          <div className="flex items-center space-x-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPoModal({ isOpen: true, po: p })}
                              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-amber-500 cursor-pointer"
                              title="Edit PO"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePo(p.id, p.po_no)}
                              className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-500 cursor-pointer"
                              title="Delete PO"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Vendor & Category */}
                        <div>
                          <div className="flex items-center justify-between">
                            <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white truncate">
                              {p.vendor_name}
                            </h4>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300">
                              {p.category}
                            </span>
                          </div>
                          {p.vendor_phone && (
                            <a href={`tel:${p.vendor_phone}`} className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline flex items-center space-x-1 mt-0.5">
                              <Phone className="w-2.5 h-2.5" />
                              <span>{p.vendor_phone}</span>
                            </a>
                          )}
                        </div>

                        {/* Items Summary */}
                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#21262d] border border-slate-200/60 dark:border-slate-800 text-xs">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Materials / Scope:</span>
                          <p className="text-slate-800 dark:text-slate-200 line-clamp-3 leading-relaxed font-medium">
                            {p.items_summary}
                          </p>
                        </div>

                        {/* Pricing & Delivery */}
                        <div className="space-y-1 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-400">Est. Total:</span>
                            <span className="font-mono text-sm font-black text-amber-600 dark:text-amber-400">
                              ₹{Number(p.estimated_amount || 0).toLocaleString()}
                            </span>
                          </div>
                          {p.expected_delivery && (
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-400">Expected Delivery:</span>
                              <span className="font-semibold text-slate-600 dark:text-slate-300">{formatIndianReportDate(p.expected_delivery)}</span>
                            </div>
                          )}
                          {p.payment_terms && (
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-400">Terms:</span>
                              <span className="font-semibold text-slate-500">{p.payment_terms}</span>
                            </div>
                          )}
                        </div>

                        {/* Status Actions & Convert */}
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10px] text-slate-400 font-medium">
                            By: {p.created_by_name || 'Procurement Team'}
                          </span>

                          <div className="flex items-center space-x-1.5 flex-wrap gap-1">
                            {p.status === 'placed' && (
                              <button
                                type="button"
                                onClick={() => handleUpdatePoStatus(p.id, 'in_transit')}
                                className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-[11px] cursor-pointer"
                              >
                                Mark In-Transit
                              </button>
                            )}
                            {p.status === 'in_transit' && (
                              <button
                                type="button"
                                onClick={() => handleUpdatePoStatus(p.id, 'received')}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer flex items-center space-x-1"
                                title="Mark received and automatically add to Purchases list"
                              >
                                <Check className="w-3 h-3" />
                                <span>Mark Received</span>
                              </button>
                            )}
                            {existingPurchase ? (
                              <div className="flex items-center space-x-1.5 flex-wrap gap-1">
                                <span 
                                  className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold text-[11px] border border-emerald-500/30 flex items-center space-x-1"
                                  title={`Recorded in Purchases list (${existingPurchase.purchase_no})`}
                                >
                                  <Check className="w-3 h-3 text-emerald-500" />
                                  <span>In Purchases List</span>
                                </span>
                                {Number(existingPurchase.amount) > Number(existingPurchase.paid_amount) && (
                                  <button
                                    type="button"
                                    onClick={() => setPaymentRecordModal({
                                      open: true,
                                      purchase: existingPurchase,
                                      amount: String(Math.max(0, Number(existingPurchase.amount) - Number(existingPurchase.paid_amount))),
                                      paymentMode: existingPurchase.payment_mode || 'Bank Transfer',
                                      invoiceNo: existingPurchase.invoice_no || '',
                                      notes: ''
                                    })}
                                    className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-[11px] cursor-pointer shadow-xs transition"
                                    title="Record vendor payment for this PO"
                                  >
                                    Record Payment
                                  </button>
                                )}
                              </div>
                            ) : (
                              !isCancelled && (
                                <button
                                  type="button"
                                  onClick={() => setPoConvertModal({
                                    isOpen: true,
                                    po: p,
                                    invoiceNo: '',
                                    paidAmount: String(p.estimated_amount || ''),
                                    paymentMode: 'Bank Transfer',
                                    notes: `Converted from PO ${p.po_no}`
                                  })}
                                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-700 dark:text-slate-200 font-bold text-[11px] cursor-pointer border border-slate-200 dark:border-slate-700 flex items-center space-x-1 transition"
                                  title="Record or convert this PO into Purchases list"
                                >
                                  <Receipt className="w-3 h-3 text-amber-500" />
                                  <span>{isReceived ? 'Add to Purchases' : 'Convert to Bill'}</span>
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* SUB-TAB 2: PURCHASES (Recorded Bills & Payments)         */}
          {/* ========================================================= */}
          {purchaseSubTab === 'purchases' && (
            <div className="space-y-6">
              {/* Purchase KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className={`p-5 rounded-2xl border shadow-xs ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Purchase Spend</div>
                  <div className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400 mt-1">₹{totalPurchaseSpend.toLocaleString()}</div>
                  <div className="text-[11px] text-slate-400 mt-1">{purchases.length} total purchase records</div>
                </div>

                <div className={`p-5 rounded-2xl border shadow-xs ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Paid Amount</div>
                  <div className="text-2xl font-black font-mono text-orange-500 dark:text-orange-400 mt-1">₹{totalPurchasePaid.toLocaleString()}</div>
                  <div className="text-[11px] text-slate-400 mt-1">Settled vendor payments</div>
                </div>

                <div className={`p-5 rounded-2xl border shadow-xs ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Pending Payables</div>
                  <div className="text-2xl font-black font-mono text-rose-500 mt-1">₹{totalPurchasePending.toLocaleString()}</div>
                  <div className="text-[11px] text-slate-400 mt-1">Balance to be cleared</div>
                </div>

                <div className={`p-5 rounded-2xl border shadow-xs ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Active Suppliers</div>
                  <div className="text-2xl font-black font-mono text-blue-500 mt-1">
                    {new Set(purchases.map(p => p.vendor_name)).size}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">Registered vendor partners</div>
                </div>
              </div>

              {/* Action & Filter Toolbar (iOS Frosted Glass) */}
              <div className={`p-3.5 sm:p-4 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ios-glass shadow-xs ${
                isLight ? 'bg-white/80 border-slate-200/80' : 'bg-[#161b22]/80 border-white/10'
              }`}>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative min-w-[220px]">
                    <Search className="w-4 h-4 text-amber-500 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search vendor, PO, invoice..."
                      value={purchaseSearch}
                      onChange={(e) => setPurchaseSearch(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 rounded-xl text-xs font-bold border transition-all ios-input"
                    />
                  </div>

                  {/* Status Filter (iOS Segmented Control) */}
                  <div className={`p-1 rounded-xl border flex items-center space-x-1 ${
                    isLight ? 'bg-black/[0.04] border-black/[0.06]' : 'bg-white/[0.05] border-white/[0.08]'
                  }`}>
                    {[
                      { key: 'all', label: 'All' },
                      { key: 'pending_dues', label: 'Dues Pending' },
                      { key: 'partial', label: 'Partial' },
                      { key: 'pending', label: 'Unpaid' },
                      { key: 'paid', label: 'Paid' }
                    ].map((st) => (
                      <button
                        key={st.key}
                        type="button"
                        onClick={() => setPurchaseFilter(st.key)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold uppercase transition-all cursor-pointer ios-btn-spring select-none ${
                          purchaseFilter === st.key
                            ? 'btn-premium-primary text-white shadow-xs'
                            : isLight ? 'text-slate-600 hover:text-slate-950 hover:bg-white/70' : 'text-slate-400 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center space-x-2.5">
                  <button
                    type="button"
                    onClick={exportPurchasesExcel}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 border ios-btn-spring cursor-pointer select-none ${
                      isLight ? 'bg-white/80 hover:bg-slate-100 border-slate-300 text-slate-700 shadow-2xs' : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
                    }`}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-amber-500" />
                    <span>Export Excel</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openPurchaseForm()}
                    className="px-4 py-2 rounded-xl text-xs font-extrabold btn-premium-primary text-white shadow-md flex items-center space-x-1.5 transition-all ios-btn-spring cursor-pointer select-none"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span>Record Purchase</span>
                  </button>
                </div>
              </div>

              {/* Purchases Table */}
              <div className={`rounded-2xl border overflow-hidden shadow-xs ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className={`border-b text-[11px] font-black uppercase tracking-wider ${
                        isLight ? 'bg-slate-50 text-slate-700 border-slate-200' : 'bg-[#21262d] text-slate-400 border-[#30363d]'
                      }`}>
                        <th className="py-3 px-4">PO & Date</th>
                        <th className="py-3 px-4">Vendor & Details</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4 font-mono">Total Amount</th>
                        <th className="py-3 px-4 font-mono">Paid</th>
                        <th className="py-3 px-4 font-mono">Balance</th>
                        <th className="py-3 px-4 text-center">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y font-medium ${isLight ? 'divide-slate-200 text-slate-800' : 'divide-[#30363d] text-[#e6edf3]'}`}>
                      {filteredPurchases.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-slate-400 italic">No purchase records matching this filter.</td>
                        </tr>
                      ) : (
                        filteredPurchases.map((p) => {
                          const bal = Math.max(0, p.amount - p.paid_amount);
                          return (
                            <tr key={p.id} className={`transition ${isLight ? 'hover:bg-slate-50' : 'hover:bg-[#21262d]/50'}`}>
                              <td className="py-3 px-4">
                                <div className="font-extrabold font-mono text-amber-600 dark:text-amber-400">{p.purchase_no}</div>
                                <div className="text-[10px] text-slate-400 mt-0.5">{p.bill_date || 'N/A'}</div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-extrabold">{p.vendor_name}</div>
                                <div className="text-[11px] text-slate-400 line-clamp-1">{p.description || p.invoice_no || 'Standard purchase'}</div>
                              </td>
                              <td className="py-3 px-4">
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-500/10 text-slate-600 dark:text-slate-300 border border-slate-500/20">
                                  {p.category}
                                </span>
                                {p.purchase_destination && (
                                  <div className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 break-words">
                                    {p.purchase_destination}{p.purchase_destination === 'Site' && p.site_name ? ' · ' + p.site_name : ''}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-4 font-mono font-extrabold text-sm">₹{Number(p.amount).toLocaleString()}</td>
                              <td className="py-3 px-4 font-mono text-orange-500 dark:text-orange-400 font-bold">
                                <div>₹{Number(p.paid_amount).toLocaleString()}</div>
                                {Number(p.paid_amount) > 0 && (() => {
                                  let histCount = 1;
                                  if (Array.isArray(p.payment_history)) {
                                    histCount = p.payment_history.length || 1;
                                  } else if (typeof p.payment_history === 'string' && p.payment_history.trim()) {
                                    try { histCount = JSON.parse(p.payment_history).length || 1; } catch (e) { histCount = 1; }
                                  }
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => setPaymentHistoryModal({ open: true, purchase: p })}
                                      className="inline-flex items-center space-x-1 text-[10px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer mt-0.5"
                                      title="Click to view full chronological installment history"
                                    >
                                      <Clock className="w-2.5 h-2.5 shrink-0" />
                                      <span>History ({histCount})</span>
                                    </button>
                                  );
                                })()}
                              </td>
                              <td className="py-3 px-4 font-mono font-bold text-rose-500">₹{bal.toLocaleString()}</td>
                              <td className="py-3 px-4 text-center">
                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                                  p.payment_status === 'paid'
                                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                                    : p.payment_status === 'partial'
                                    ? 'bg-amber-500/15 text-amber-600 border-amber-500/30'
                                    : 'bg-rose-500/15 text-rose-600 border-rose-500/30'
                                }`}>
                                  {p.payment_status}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="inline-flex items-center justify-end space-x-1.5">
                                  <button type="button" onClick={() => openPurchaseForm(p)}
                                    title="Edit purchase" aria-label={`Edit purchase ${p.purchase_no}`}
                                    className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-amber-500/10 hover:text-amber-500">
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button type="button" onClick={() => handleDeletePurchase(p)}
                                    title="Delete purchase" aria-label={`Delete purchase ${p.purchase_no}`}
                                    className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-rose-500/10 hover:text-rose-500">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                  {Number(p.paid_amount) > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => setPaymentHistoryModal({ open: true, purchase: p })}
                                      className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition flex items-center space-x-1 cursor-pointer ${
                                        isLight
                                          ? 'bg-white border-slate-200 text-slate-700 hover:border-amber-400 hover:text-amber-600 shadow-2xs'
                                          : 'bg-[#21262d] border-[#30363d] text-slate-200 hover:border-amber-500 shadow-2xs'
                                      }`}
                                      title="View payment installments ledger & details"
                                    >
                                      <Receipt className="w-3 h-3 text-amber-500 shrink-0" />
                                      <span>History</span>
                                    </button>
                                  )}
                                  {bal > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => setPaymentRecordModal({
                                        open: true,
                                        purchase: p,
                                        amount: String(bal),
                                        paymentMode: p.payment_mode || 'Bank Transfer',
                                        invoiceNo: p.invoice_no || '',
                                        notes: ''
                                      })}
                                      className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-amber-500 hover:bg-amber-600 text-slate-950 transition border border-amber-400 shadow-xs cursor-pointer"
                                    >
                                      Record Payment
                                    </button>
                                  ) : (
                                    <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20">
                                      <Check className="w-3 h-3 text-emerald-500" />
                                      <span>Settled</span>
                                    </span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: WORK CONFIRMED                                    */}
      {/* ========================================================= */}
      {activeTab === 'work_confirmed' && (
        <div className="space-y-6">
          {/* Work Confirmed KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className={`p-5 rounded-2xl border shadow-xs ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Confirmed Value</div>
              <div className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400 mt-1">₹{totalConfirmedValue.toLocaleString()}</div>
              <div className="text-[11px] text-slate-400 mt-1">{uniqueWorkConfirmed.length} projects confirmed</div>
            </div>

            <div className={`p-5 rounded-2xl border shadow-xs ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Advance Collected</div>
              <div className="text-2xl font-black font-mono text-orange-500 dark:text-orange-400 mt-1">₹{totalAdvanceCollected.toLocaleString()}</div>
              <div className="text-[11px] text-slate-400 mt-1">Deposit payments secured</div>
            </div>

            <div
              onClick={() => setWorkFilter(workFilter === 'receivables_due' ? 'all' : 'receivables_due')}
              className={`p-5 rounded-2xl border shadow-xs cursor-pointer select-none transition-all duration-200 hover:-translate-y-0.5 ${
                workFilter === 'receivables_due'
                  ? 'ring-2 ring-emerald-500/70 border-emerald-500/80 bg-emerald-500/5 shadow-md'
                  : isLight ? 'bg-white border-slate-200 hover:border-emerald-300' : 'bg-[#161b22] border-[#30363d] hover:border-emerald-500/40'
              }`}
              title="Click to filter projects with pending receivables"
            >
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                <span>Pending Receivables</span>
                <span className="text-[10px] text-emerald-500 font-extrabold">Filter ▾</span>
              </div>
              <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1">₹{totalReceivablesDue.toLocaleString()}</div>
              <div className="text-[11px] text-slate-400 mt-1">Balance to bill and collect</div>
            </div>

            <div className={`p-5 rounded-2xl border shadow-xs ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">In Production</div>
              <div className="text-2xl font-black font-mono text-blue-500 mt-1">
                {uniqueWorkConfirmed.filter(w => w.billing_status !== 'fully_paid').length}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">Active manufacturing jobs</div>
            </div>
          </div>

          {/* Action & Filter Toolbar */}
          <div className={`p-4 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Search project, client, quote..."
                  value={workSearch}
                  onChange={(e) => setWorkSearch(e.target.value)}
                  className={`w-full pl-9 pr-4 py-2 rounded-xl text-xs font-bold border focus:outline-none transition ${
                    isLight ? 'bg-slate-50 border-slate-300 focus:border-amber-500' : 'bg-[#21262d] border-[#30363d] focus:border-amber-500'
                  }`}
                />
              </div>

              {/* Status Filter */}
              <div className="flex items-center space-x-1">
                {[
                  { key: 'all', label: 'All' },
                  { key: 'receivables_due', label: 'Receivables Due' },
                  { key: 'advance_pending', label: 'Advance Pending' },
                  { key: 'partially_billed', label: 'Partial' },
                  { key: 'fully_paid', label: 'Fully Paid' }
                ].map((st) => (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => setWorkFilter(st.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition ${
                      workFilter === st.key
                        ? 'btn-premium-primary text-white shadow-xs'
                        : isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-[#21262d] text-slate-400 hover:bg-[#30363d]'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center space-x-2.5">
              <button
                type="button"
                onClick={exportWorkConfirmedExcel}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 border ${
                  isLight ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700' : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-200'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-amber-500" />
                <span>Export Excel</span>
              </button>

              <button
                type="button"
                onClick={() => setIsWorkModalOpen(true)}
                className="px-4 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25 flex items-center space-x-1.5 active:scale-95 transition"
              >
                <Plus className="w-4 h-4" />
                <span>New Confirmed Work</span>
              </button>
            </div>
          </div>

          {/* Confirmed Projects Folders Grid (Spacious, Uncongested Cards) */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5">
            {filteredWork.length === 0 ? (
              <div className={`p-10 col-span-full text-center rounded-2xl border border-dashed text-xs text-slate-400 ${
                isLight ? 'border-slate-300' : 'border-[#30363d]'
              }`}>
                <FolderArchive className="w-10 h-10 text-slate-400/50 mx-auto mb-2" />
                No work confirmed project folders found. Click "New Confirmed Work" to create one!
              </div>
            ) : (
              filteredWork.map((w) => {
                const qAmt = Number(w.quotation_amount) || 0;
                const adv = Number(w.advance_received) || 0;
                const bal = Math.max(0, qAmt - adv);
                const pct = qAmt > 0 ? Math.min(100, Math.round((adv / qAmt) * 100)) : 0;
                const allFiles = mergeUniqueFiles(w.files || []);
                const designFiles = allFiles.filter(f => f.category === 'design');
                const quoteFiles = allFiles.filter(f => f.category === 'quotation');
                const billFiles = allFiles.filter(f => f.category === 'bill');
                const otherFiles = allFiles.filter(f => f.category === 'other');
                const billsList = Array.isArray(w.bills) ? w.bills : [];

                return (
                  <div
                    key={w.id}
                    className={`group rounded-2xl border transition-all duration-200 hover:shadow-xl hover:border-amber-400/80 p-5 flex flex-col justify-between space-y-4 relative ${
                      isLight
                        ? 'bg-white border-slate-200 hover:shadow-slate-200/60'
                        : 'bg-[#161b22] border-[#30363d] hover:border-amber-500/40'
                    }`}
                  >
                    {/* 1. Header: Category Badge, Quotation #, and Billing Status */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span 
                          className="px-2.5 py-1 rounded-xl text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 inline-flex items-center space-x-1 shrink-0 shadow-2xs"
                          title={w.project_category}
                        >
                          <Folder className="w-3 h-3 text-amber-500 shrink-0" />
                          <span className="truncate max-w-[110px] sm:max-w-[130px]">{w.project_category}</span>
                        </span>
                        <span className="px-2 py-1 rounded-xl text-[10px] font-mono font-black text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#21262d] border border-slate-200/90 dark:border-[#30363d] shrink-0 whitespace-nowrap shadow-2xs">
                          #{w.confirmed_quotation_no || `PRJ-${w.id}`}
                        </span>
                      </div>

                      <div className="flex items-center shrink-0">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border shrink-0 inline-flex items-center space-x-1.5 whitespace-nowrap ${
                          w.billing_status === 'fully_paid'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                            : w.billing_status === 'partially_billed' || w.billing_status === 'advance_paid'
                            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                            : 'bg-rose-500/10 text-rose-600 border-rose-500/20'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            w.billing_status === 'fully_paid'
                              ? 'bg-emerald-500'
                              : w.billing_status === 'partially_billed' || w.billing_status === 'advance_paid'
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                          }`} />
                          <span>{w.billing_status.replace('_', ' ')}</span>
                        </span>
                      </div>
                    </div>

                    {/* 2. Project Title & Value */}
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3
                          onClick={() => {
                            setSelectedFolderWork(w);
                            setFolderActiveTab('overview');
                          }}
                          className="font-heading font-black text-sm text-slate-900 dark:text-white cursor-pointer hover:text-amber-600 dark:hover:text-amber-400 transition truncate flex-1"
                          title={w.project_name}
                        >
                          {w.project_name}
                        </h3>

                        <span className="text-xs font-mono font-black text-amber-600 dark:text-amber-400 shrink-0">
                          ₹{qAmt.toLocaleString()}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-1 min-h-[20px]">
                        <span className="truncate flex-1 pr-2">
                          Client: <strong className="text-slate-700 dark:text-slate-200">{w.client_name}</strong>
                          {w.client_phone && <span className="opacity-75"> &bull; {w.client_phone}</span>}
                        </span>
                        {w.designer_assigned ? (
                          <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded-md shrink-0">
                            {w.designer_assigned}
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 px-1.5 py-0.5 rounded-md shrink-0 opacity-60">
                            Unassigned
                          </span>
                        )}
                      </div>
                    </div>

                    {/* 3. Compartments Strip (Design, Quote, Bills, Docs) */}
                    <div className="grid grid-cols-4 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFolderWork(w);
                          setFolderActiveTab('design');
                        }}
                        className={`p-2 rounded-xl border text-center transition hover:border-amber-400 cursor-pointer ${
                          isLight ? 'bg-slate-50/80 border-slate-200 hover:bg-amber-50/50' : 'bg-[#21262d]/60 border-[#30363d] hover:bg-white/5'
                        }`}
                        title="View Confirmed Designs"
                      >
                        <Folder className="w-3.5 h-3.5 text-amber-500 mx-auto" />
                        <span className="text-[9px] font-bold block uppercase text-slate-400 mt-0.5">Design</span>
                        <span className="text-[10px] font-mono font-extrabold text-slate-700 dark:text-slate-200 block">
                          {designFiles.length}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFolderWork(w);
                          setFolderActiveTab('quotation');
                        }}
                        className={`p-2 rounded-xl border text-center transition hover:border-amber-400 cursor-pointer ${
                          isLight ? 'bg-slate-50/80 border-slate-200 hover:bg-amber-50/50' : 'bg-[#21262d]/60 border-[#30363d] hover:bg-white/5'
                        }`}
                        title="View Quotation Docs"
                      >
                        <FileText className="w-3.5 h-3.5 text-amber-500 mx-auto" />
                        <span className="text-[9px] font-bold block uppercase text-slate-400 mt-0.5">Quote</span>
                        <span className="text-[10px] font-mono font-extrabold text-slate-700 dark:text-slate-200 block">
                          {quoteFiles.length}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFolderWork(w);
                          setFolderActiveTab('bill');
                        }}
                        className={`p-2 rounded-xl border text-center transition hover:border-amber-400 cursor-pointer ${
                          isLight ? 'bg-slate-50/80 border-slate-200 hover:bg-amber-50/50' : 'bg-[#21262d]/60 border-[#30363d] hover:bg-white/5'
                        }`}
                        title="View Bills & Invoices"
                      >
                        <Receipt className="w-3.5 h-3.5 text-amber-500 mx-auto" />
                        <span className="text-[9px] font-bold block uppercase text-slate-400 mt-0.5">Bills</span>
                        <span className="text-[10px] font-mono font-extrabold text-emerald-600 dark:text-emerald-400 block">
                          {billsList.length || billFiles.length}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFolderWork(w);
                          setFolderActiveTab('other');
                        }}
                        className={`p-2 rounded-xl border text-center transition hover:border-amber-400 cursor-pointer ${
                          isLight ? 'bg-slate-50/80 border-slate-200 hover:bg-amber-50/50' : 'bg-[#21262d]/60 border-[#30363d] hover:bg-white/5'
                        }`}
                        title="View Other Attachments"
                      >
                        <Paperclip className="w-3.5 h-3.5 text-amber-500 mx-auto" />
                        <span className="text-[9px] font-bold block uppercase text-slate-400 mt-0.5">Docs</span>
                        <span className="text-[10px] font-mono font-extrabold text-slate-700 dark:text-slate-200 block">
                          {otherFiles.length}
                        </span>
                      </button>
                    </div>

                    {/* 4. Payment Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-bold font-mono">
                        <span className="text-slate-400 truncate">Paid ₹{adv.toLocaleString()}</span>
                        <span className="text-amber-600 dark:text-amber-400 font-extrabold px-1">{pct}%</span>
                        <span className="text-rose-500 truncate">Due ₹{bal.toLocaleString()}</span>
                      </div>

                      <div className={`w-full h-1.5 rounded-full overflow-hidden ${isLight ? 'bg-slate-100' : 'bg-[#21262d]'}`}>
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {/* 5. Card Footer */}
                    <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 dark:border-[#30363d]/60 text-xs">
                      <div className="text-[10px] font-mono text-slate-400 flex items-center space-x-1">
                        <FolderArchive className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span>{allFiles.length} file{allFiles.length !== 1 ? 's' : ''}</span>
                      </div>

                      <div className="flex items-center space-x-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteWork(w.id, w.project_name);
                          }}
                          className={`p-1.5 rounded-xl border transition cursor-pointer active:scale-95 shadow-2xs ${
                            isLight
                              ? 'border-slate-200 bg-white hover:border-rose-300 text-slate-400 hover:text-rose-500 hover:bg-rose-50'
                              : 'border-[#30363d] bg-[#21262d] hover:border-rose-500/40 text-slate-400 hover:text-rose-400 hover:bg-rose-950/20'
                          }`}
                          title={`Delete project "${w.project_name}"`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setBillingUpdateModal({ open: true, work: w, advance: '', billNo: '', billAmount: '' })}
                          className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border transition cursor-pointer ${
                            isLight
                              ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700 shadow-2xs'
                              : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-300'
                          }`}
                        >
                          Billing
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedFolderWork(w);
                            setFolderActiveTab('overview');
                          }}
                          className="px-3 py-1 rounded-xl text-[10px] font-black btn-premium-primary text-white shadow-2xs flex items-center space-x-1 cursor-pointer active:scale-95 transition"
                        >
                          <span>Open</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 3: DAILY TASK DETAILS UPDATING                       */}
      {/* ========================================================= */}
      {activeTab === 'daily_tasks' && (
        <div className="space-y-6">
          {/* Daily Tasks Toolbar (iOS Frosted Glass & Spring Controls) */}
          <div className={`p-3 sm:p-3.5 rounded-[20px] border flex flex-col md:flex-row md:items-center justify-between gap-3 transition-all duration-300 ios-glass shadow-xs ${
            isLight ? 'bg-white/80 border-slate-200/80' : 'bg-[#161b22]/80 border-white/10'
          }`}>
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Date Filter */}
              <div className="flex items-center space-x-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Task Date:</span>
                <input
                  type="date"
                  value={taskDateFilter}
                  onChange={(e) => setTaskDateFilter(e.target.value)}
                  className="h-8.5 px-3 rounded-xl text-xs font-medium border transition-all ios-input cursor-pointer"
                />
              </div>

              {/* Show All Dates Toggle */}
              <button
                type="button"
                onClick={() => setTaskDateFilter(taskDateFilter ? '' : todayStr)}
                className={`h-8.5 px-3 rounded-xl text-xs font-medium transition-all flex items-center justify-center cursor-pointer ios-btn-spring select-none ${
                  !taskDateFilter 
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold border border-amber-500/30' 
                    : isLight 
                    ? 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 border border-slate-200' 
                    : 'bg-white/[0.06] text-slate-300 hover:bg-white/10 border border-white/[0.08]'
                }`}
              >
                {!taskDateFilter ? 'All Dates Active' : 'Show All Dates'}
              </button>

              {/* Accounts Staff Assignee Filter (Hidden for Sreeja and Sino V K) */}
              {!isSreejaUser(currentUser) && !isSinoUser(currentUser) && (
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Assigned To:</span>
                  <select
                    value={taskUserFilter}
                    onChange={(e) => setTaskUserFilter(e.target.value)}
                    className="h-8.5 px-3 rounded-xl text-xs font-medium border transition-all ios-input cursor-pointer"
                  >
                    <option value="all">All Accounts Staff & Assignees ({accountsUsers.length + (accountsUsers.some(u => Number(u.id) === Number(currentUser?.id)) ? 0 : (currentUser ? 1 : 0))})</option>
                    {currentUser && (
                      <option value={currentUser.id}>
                        👤 My Tasks ({currentUser.name})
                      </option>
                    )}
                    {accountsUsers.filter(acc => Number(acc.id) !== Number(currentUser?.id)).map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({acc.specialization || 'Accounts'})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex items-center space-x-3 shrink-0">
              <div className={`px-3 py-1 rounded-full text-xs font-mono font-medium border flex items-center space-x-1.5 ${
                isLight ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-white/[0.04] border-white/10 text-slate-300'
              }`}>
                <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>
                <span>Done: <strong className="font-bold text-slate-900 dark:text-white">{filteredTasks.filter(t => t.status === 'completed').length}</strong> / {filteredTasks.length}</span>
              </div>
            </div>
          </div>

          {/* Task List */}
          <div className="space-y-3">
            {filteredTasks.length === 0 ? (
              <div className={`p-8 sm:p-12 text-center rounded-[24px] border transition-all flex flex-col items-center justify-center space-y-3.5 ios-glass shadow-xs ${
                isLight ? 'bg-white/70 border-slate-200/80' : 'bg-[#161b22]/70 border-white/10'
              }`}>
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center shadow-inner">
                  <ListTodo className="w-6 h-6 stroke-[2]" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {isSreejaUser(currentUser) ? 'No Tasks Scheduled' : 'No Daily Accounts Tasks Found'}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {isSreejaUser(currentUser)
                      ? `There are no daily purchase tasks scheduled for ${taskDateFilter || 'the selected date'}. Click below to add a self-task.`
                      : isSinoUser(currentUser)
                      ? `There are no daily accounts tasks scheduled for ${taskDateFilter || 'the selected date'}. Click below to add a self-task.`
                      : `There are no accounts tasks scheduled for ${taskDateFilter || 'the selected filter'}.`}
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2.5 pt-2">
                  {(isSreejaUser(currentUser) || isSinoUser(currentUser)) ? (
                    <button
                      type="button"
                      onClick={handleOpenSelfTaskModal}
                      className="px-4 py-2 rounded-xl text-xs font-bold btn-premium-primary text-white shadow-sm flex items-center space-x-1.5 transition-all cursor-pointer ios-btn-spring select-none"
                    >
                      <User className="w-4 h-4" />
                      <span>Add Self Task</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleOpenAssignTaskModal}
                      className="px-4 py-2 rounded-xl text-xs font-bold btn-premium-primary text-white shadow-sm flex items-center space-x-1.5 transition-all cursor-pointer ios-btn-spring select-none"
                    >
                      <Plus className="w-4 h-4 stroke-[2.5]" />
                      <span>Create Accounts Task</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              filteredTasks.map((t) => {
                const isCompleted = t.status === 'completed';
                const isInProgress = t.status === 'in_progress';

                return (
                  <div
                    key={t.id}
                    className={`p-4 rounded-2xl border transition-all duration-200 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs ${
                      isCompleted 
                        ? (isLight ? 'bg-slate-50/70 border-slate-200/80 opacity-80' : 'bg-[#161b22]/50 border-[#30363d]/70 opacity-75')
                        : isInProgress
                        ? (isLight ? 'bg-amber-50/20 border-amber-300/60 shadow-xs' : 'bg-amber-950/10 border-amber-500/30 shadow-xs')
                        : (isLight ? 'bg-white border-slate-200 shadow-xs hover:border-slate-300' : 'bg-[#161b22] border-[#30363d] hover:border-slate-600')
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                        <span className={`font-heading font-black text-sm tracking-tight ${isCompleted ? 'line-through text-slate-400' : isLight ? 'text-slate-800' : 'text-slate-100'}`}>
                          {t.title}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          t.priority === 'high' 
                            ? 'bg-rose-500/10 text-rose-600 border border-rose-500/20' 
                            : 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border border-slate-500/20'
                        }`}>
                          {t.priority}
                        </span>
                        {Boolean(t.is_midday) && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 flex items-center gap-1">
                            <Zap className="w-3 h-3 text-amber-500" />
                            <span>Urgent Push</span>
                          </span>
                        )}
                        {t.deadline_at && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-amber-500" />
                            <span>Deadline: {formatDeadlineTime(t.deadline_at, true)}</span>
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span>Category: <strong className="text-amber-600 dark:text-amber-400 font-semibold">{t.category}</strong></span>
                        {t.assigned_to_name && (
                          <span className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md font-bold text-[11px] ${
                            (t.is_self_task || Number(t.user_id) === Number(currentUser?.id))
                              ? (isLight ? 'bg-amber-100 text-amber-950 border border-amber-300' : 'bg-amber-950/60 text-amber-300 border border-amber-500/40')
                              : (isLight ? 'bg-blue-50 text-blue-900 border border-blue-200' : 'bg-blue-950/40 text-blue-300 border border-blue-500/30')
                          }`}>
                            <User className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                            <span>
                              {(t.is_self_task || Number(t.user_id) === Number(currentUser?.id))
                                ? `Self Task (${t.assigned_to_name})`
                                : `Assigned to: ${t.assigned_to_name}`}
                            </span>
                          </span>
                        )}
                        {t.assigned_by_name && Number(t.assigned_by_id) !== Number(t.user_id) && (
                          <span className="text-[11px] text-slate-400 font-medium">
                            (by {t.assigned_by_name})
                          </span>
                        )}
                        {t.task_date && <span>&bull; Date: {t.task_date}</span>}
                      </p>
                      {t.description && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 font-medium leading-relaxed">{t.description}</p>
                      )}
                    </div>

                    <div className="flex items-center space-x-2.5 shrink-0 self-end md:self-auto">
                      {/* Premium Status Pill with Status Dot */}
                      <span className={`px-2.5 py-1 rounded-full text-[10.5px] font-black uppercase tracking-wider border inline-flex items-center gap-1.5 shadow-2xs ${
                        isCompleted
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200/90 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/40'
                          : isInProgress
                          ? 'bg-sky-50 text-sky-700 border-sky-200/90 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/40'
                          : 'bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-700/40'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          isCompleted
                            ? 'bg-emerald-500'
                            : isInProgress
                            ? 'bg-sky-500 animate-pulse'
                            : 'bg-amber-500'
                        }`} />
                        <span>{t.status.replace('_', ' ')}</span>
                      </span>

                      {/* Premium Action Button */}
                      <button
                        type="button"
                        onClick={() => handleToggleTaskStatus(t)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all duration-150 inline-flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95 ${
                          isCompleted
                            ? (isLight 
                                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300' 
                                : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border border-[#30363d]')
                            : isInProgress
                            ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-500/20'
                            : 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white shadow-amber-500/25'
                        }`}
                        title={isCompleted ? 'Reopen Task' : (isInProgress ? 'Mark Task Completed' : 'Start Task')}
                      >
                        {isCompleted ? (
                          <>
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reopen</span>
                          </>
                        ) : isInProgress ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Complete</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>Start</span>
                          </>
                        )}
                      </button>

                      {/* Luxury Delete Button */}
                      <button
                        type="button"
                        onClick={() => handleDeleteAccountsTask(t)}
                        className={`p-2 rounded-xl border transition-all duration-150 cursor-pointer shadow-2xs active:scale-95 ${
                          isLight 
                            ? 'border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200' 
                            : 'border-[#30363d] bg-[#21262d] text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 hover:border-rose-500/40'
                        }`}
                        title="Delete Task"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB: SREEJA WORK REPORTS HISTORY                          */}
      {/* ========================================================= */}
      {activeTab === 'work_reports' && isSreejaUser(currentUser) && (
        <div className="space-y-4 sm:space-y-6">
          {/* Hierarchy Banner */}
          <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
            isLight ? 'bg-gradient-to-r from-emerald-50 to-teal-50 border-emerald-200' : 'bg-gradient-to-r from-emerald-950/20 to-teal-950/20 border-emerald-800/40'
          }`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center space-x-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="font-black text-xs uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    Sreeja Reporting Hierarchy
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-medium">
                  <strong>Direct Reporting:</strong> Ajeesh Vijayan (Purchase Manager) ➔ <strong>Forwarding:</strong> Pratheesh K S (Project Head - Interior &amp; Exterior), Shinod N T (Project Head - Signage), Anish Kumar (General Manager) ➔ <strong>Apex:</strong> Manoj P M (Managing Director)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsWorkReportModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-extrabold text-xs shadow-md shadow-emerald-500/20 transition flex items-center justify-center space-x-1.5 active:scale-95 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Give Work Report</span>
              </button>
            </div>
          </div>

          {/* Work Reports List */}
          {myWorkReports.length === 0 ? (
            <div className={`p-12 text-center rounded-[24px] border border-dashed ${
              isLight ? 'bg-white/70 border-slate-200/80 text-slate-500' : 'bg-[#161b22]/70 border-white/10 text-slate-400'
            }`}>
              <FileText className="w-10 h-10 mx-auto text-emerald-500 mb-2 opacity-50" />
              <h3 className="text-sm font-black text-slate-800 dark:text-slate-200">
                No Work Reports Submitted Yet
              </h3>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                {isSinoUser(currentUser)
                  ? 'Record your daily accounting reconciliation, vouchers, ledger, and banking updates to submit directly to Rebeesh K S.'
                  : 'Record your daily purchase deliverables, supplier coordination, and procurement updates to submit directly to Ajeesh Vijayan.'}
              </p>
              <button
                type="button"
                onClick={() => setIsWorkReportModalOpen(true)}
                className="mt-4 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-sm transition inline-flex items-center space-x-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Submit First Daily Report</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {myWorkReports.map((report) => (
                <div
                  key={report.id}
                  className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                    isLight ? 'bg-white border-slate-200 shadow-2xs' : 'bg-[#161b22] border-[#30363d]'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800/80">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-mono font-bold text-amber-500">#{report.id}</span>
                        <h4 className="text-sm font-black text-slate-900 dark:text-white">
                          {report.title || report.report_summary || 'Daily Work Report'}
                        </h4>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          report.status === 'completed' || report.current_reporting_stage === 'approved_by_supervisor'
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                            : (report.current_reporting_stage && report.current_reporting_stage.startsWith('forwarded_to'))
                            ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20'
                            : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                        }`}>
                          {report.status === 'completed' ? 'Approved' : (report.current_reporting_stage?.replace(/_/g, ' ') || report.status || 'Reported')}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Staff: <strong className="text-slate-800 dark:text-slate-200">{report.employee_name || 'Staff Member'}</strong> &bull; Date: {report.target_date || report.task_date || report.created_at?.split('T')[0]} &bull; Hours Logged: <strong className="text-slate-700 dark:text-slate-300 font-mono">{report.hours_spent || 8} hrs</strong>
                      </div>
                    </div>
                    <div className="text-xs text-slate-500 font-medium">
                      {isRebeeshUser(currentUser) ? (
                        <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20">
                          Direct Reviewer: You (Finance Manager)
                        </span>
                      ) : (
                        <>
                          Recipient: <span className="font-bold text-indigo-600 dark:text-indigo-400">
                            {isSinoUser(currentUser) ? 'Rebeesh K S (Finance Manager)' : 'Ajeesh Vijayan'}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 space-y-2 text-xs">
                    {report.report_summary && (
                      <p className="text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                        {report.report_summary}
                      </p>
                    )}
                    {report.report_details && report.report_details !== report.report_summary && (
                      <p className="text-slate-500 dark:text-slate-400 whitespace-pre-line text-[11px] bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                        {report.report_details}
                      </p>
                    )}
                    {report.supervisor_reply && (
                      <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-800 dark:text-indigo-200 text-xs">
                        <strong className="block font-bold">Feedback / Remarks from {isSinoUser(currentUser) ? 'Rebeesh K S' : 'Ajeesh Vijayan'}:</strong>
                        <span className="text-[11px] mt-0.5 block">{report.supervisor_reply}</span>
                      </div>
                    )}

                    {/* Supervisor Actions for Rebeesh K S */}
                    {isRebeeshUser(currentUser) && (
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center space-x-2">
                          <button
                            type="button"
                            onClick={() => setForwardModal({ isOpen: true, report })}
                            className="px-3 py-1.5 rounded-xl border border-indigo-300 dark:border-indigo-700 bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-bold text-xs hover:bg-indigo-100 transition flex items-center space-x-1.5 cursor-pointer"
                            title="Forward to General Manager (Anish Kumar)"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                            <span>Forward to General Manager (Anish Kumar)</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleApproveReport(report.id)}
                            disabled={approvingReportId === report.id || report.reviewed_at}
                            className={`px-3 py-1.5 rounded-xl font-bold text-xs transition flex items-center space-x-1.5 cursor-pointer ${
                              report.reviewed_at
                                ? 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/25 cursor-default'
                                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{approvingReportId === report.id ? 'Approving...' : report.reviewed_at ? 'Approved' : 'Approve Report'}</span>
                          </button>
                        </div>

                        {report.current_reporting_stage && (
                          <span className="text-[11px] font-mono text-slate-400">
                            Stage: {report.current_reporting_stage.replace(/_/g, ' ')}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 4: COMMUNICATIONS SYSTEM (WHATSAPP-STYLE GROUPS)      */}
      {/* ========================================================= */}
      {activeTab === 'communications' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 sm:gap-6">
          {/* Left Sidebar: Groups vs Personal Chats */}
          <div className={`p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl border shadow-xs space-y-3 lg:col-span-1 flex flex-col h-[580px] sm:h-[640px] overflow-hidden ${
            mobileCommView === 'chat' ? 'hidden lg:flex' : 'flex'
          } ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            {/* Mode Switcher Segmented Control */}
            <div className={`p-1 rounded-2xl border flex items-center space-x-1 shrink-0 ${
              isLight ? 'bg-slate-100/90 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
            }`}>
              <button
                type="button"
                onClick={() => setCommMode('channel')}
                className={`flex-1 py-2 px-2 rounded-xl text-xs font-heading font-extrabold transition flex items-center justify-center space-x-1.5 cursor-pointer ${
                  commMode === 'channel'
                    ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-sm'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Groups</span>
                {totalGroupsUnread > 0 && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-emerald-500 text-white font-extrabold shadow-xs animate-pulse">
                    {totalGroupsUnread}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setCommMode('direct');
                  if (!selectedContact && directContacts.length > 0) {
                    setSelectedContact(directContacts[0]);
                  }
                }}
                className={`flex-1 py-2 px-2 rounded-xl text-xs font-heading font-extrabold transition flex items-center justify-center space-x-1.5 cursor-pointer ${
                  commMode === 'direct'
                    ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-sm'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Personal</span>
                {totalDirectUnread > 0 && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-emerald-500 text-white font-extrabold shadow-xs animate-pulse">
                    {totalDirectUnread}
                  </span>
                )}
              </button>
            </div>

            {/* SUB-VIEW 1: GROUP CHANNELS */}
            {commMode === 'channel' && (
              <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
                <div className="flex items-center justify-between px-2 py-1">
                  <div className="flex items-center space-x-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                      Group Channels
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateGroupForm({
                        name: '',
                        short_name: '',
                        scope: 'Accounts & Operations',
                        description: '',
                        members: [currentUser?.id ? Number(currentUser.id) : null].filter(Boolean)
                      });
                      setCreateGroupMemberSearch('');
                      setIsCreateGroupOpen(true);
                    }}
                    className="px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500 hover:text-white border border-amber-500/25 transition flex items-center space-x-1 cursor-pointer active:scale-95 shadow-xs"
                    title="Create New Group Channel"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Group</span>
                  </button>
                </div>

                {userJoinedChannels.length === 0 ? (
                  <div className="text-center py-10 px-4 text-xs text-slate-400 italic space-y-2">
                    <Lock className="w-8 h-8 mx-auto text-amber-500/60 mb-2" />
                    <p className="font-semibold text-slate-600 dark:text-slate-300 not-italic">No Group Channels Joined</p>
                    <p>You have not been added to any group channels yet.</p>
                  </div>
                ) : (
                  userJoinedChannels.map((ch) => {
                    const isActive = commChannel === ch.key;
                    const mCount = ch.memberCount ?? (ch.members ? ch.members.length : 0);
                    const channelUnread = getChannelUnreadCount(ch.key);
                    const memberNamesSnippet = (ch.members || [])
                      .map(m => m.user_name?.split(' ')[0])
                      .filter(Boolean)
                      .slice(0, 3)
                      .join(', ');

                    return (
                      <button
                        key={ch.key}
                        type="button"
                        onClick={() => {
                          setCommChannel(ch.key);
                          setMobileCommView('chat');
                        }}
                        className={`w-full p-3 rounded-2xl text-left transition flex items-start space-x-3 group relative cursor-pointer ${
                          isActive
                            ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25'
                            : isLight
                            ? 'hover:bg-slate-100 text-slate-700 bg-slate-50/70 border border-slate-200/60'
                            : 'hover:bg-[#21262d] text-slate-300 bg-[#21262d]/40 border border-[#30363d]/60'
                        }`}
                      >
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-black text-xs ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                        }`}>
                          {ch.key === 'accounts_team' ? (
                            <Users className="w-5 h-5" />
                          ) : ch.key === 'management' ? (
                            <Building2 className="w-5 h-5" />
                          ) : ch.key === 'front_office' ? (
                            <Phone className="w-5 h-5" />
                          ) : (
                            <Users className="w-5 h-5" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1 mb-0.5">
                            <span className="text-xs font-black font-heading truncate">
                              {ch.shortName || ch.name}
                            </span>
                            {channelUnread > 0 && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-full font-bold bg-emerald-500 text-white shrink-0 shadow-xs">
                                {channelUnread}
                              </span>
                            )}
                          </div>
                          <p className={`text-[11px] truncate font-medium ${isActive ? 'text-white/80' : 'text-slate-400'}`}>
                            {memberNamesSnippet ? `${mCount} members • ${memberNamesSnippet}${mCount > 3 ? ` +${mCount - 3}` : ''}` : (ch.description || `${mCount} members`)}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {/* SUB-VIEW 2: PERSONAL 1-ON-1 DIRECT CHATS */}
            {commMode === 'direct' && (
              <div className="flex-1 flex flex-col min-h-0 space-y-2">
                {/* Action Bar: Search & New Chat Button */}
                <div className="space-y-2 shrink-0">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                      Personal Chats
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsNewPersonalChatOpen(true)}
                      className="px-2.5 py-1 rounded-xl text-[11px] font-extrabold bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-xs hover:opacity-95 flex items-center space-x-1 cursor-pointer transition active:scale-95"
                      title="Start a new chat with any company member"
                    >
                      <Plus className="w-3 h-3" />
                      <span>New Chat</span>
                    </button>
                  </div>

                  {/* Personal chat search input */}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search colleague..."
                      value={personalChatSearch}
                      onChange={(e) => setPersonalChatSearch(e.target.value)}
                      className={`w-full pl-8 pr-3 py-1.5 rounded-xl text-xs font-medium border focus:outline-none transition ${
                        isLight ? 'bg-slate-50 border-slate-200 focus:border-amber-500' : 'bg-[#21262d] border-[#30363d] focus:border-amber-500'
                      }`}
                    />
                  </div>
                </div>

                {/* Contacts List */}
                <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
                  {filteredDirectContacts.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-400 italic space-y-2">
                      <p>No colleagues match your search.</p>
                      <button
                        type="button"
                        onClick={() => setIsNewPersonalChatOpen(true)}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-amber-500 bg-amber-500/10 hover:bg-amber-500/20 transition cursor-pointer"
                      >
                        + Start New Chat
                      </button>
                    </div>
                  ) : (
                    filteredDirectContacts.map((contact) => {
                      const isActive = selectedContact?.id === contact.id;
                      const hasMessages = contact.totalDirectMessages > 0;

                      return (
                        <button
                          key={contact.id}
                          type="button"
                          onClick={() => {
                            setSelectedContact(contact);
                            setMobileCommView('chat');
                          }}
                          className={`w-full p-2.5 rounded-2xl text-left transition flex items-center space-x-3 group relative cursor-pointer ${
                            isActive
                              ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25'
                              : isLight
                              ? 'hover:bg-slate-100 text-slate-700 bg-slate-50/60 border border-slate-200/60'
                              : 'hover:bg-[#21262d] text-slate-300 bg-[#21262d]/40 border border-[#30363d]/60'
                          }`}
                        >
                          {/* Avatar with Online Dot */}
                          <div className="relative shrink-0">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs shadow-2xs ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-gradient-to-br from-amber-500/20 to-orange-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                            }`}>
                              {contact.name?.charAt(0) || 'U'}
                            </div>
                            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 border-2 border-white dark:border-[#161b22] rounded-full" />
                          </div>

                          {/* Contact Info & Snippet */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1 mb-0.5">
                              <span className="text-xs font-black font-heading truncate">
                                {contact.name}
                              </span>
                              <div className="flex items-center space-x-1.5 shrink-0">
                                {contact.lastMsgTime && (
                                  <span className={`text-[10px] font-mono ${isActive ? 'text-white/80' : 'text-slate-400'}`}>
                                    {formatIndianTime(contact.lastMsgTime)}
                                  </span>
                                )}
                                {getContactUnreadCount(contact.id) > 0 && (
                                  <span className="text-[10px] px-1.5 py-0.2 rounded-full font-bold bg-emerald-500 text-white shrink-0 shadow-xs">
                                    {getContactUnreadCount(contact.id)}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-1">
                              <p className={`text-[11px] truncate font-medium ${isActive ? 'text-white/85' : 'text-slate-400'}`}>
                                {hasMessages ? (
                                  <span>
                                    {contact.lastMsgSenderId === Number(currentUser?.id) ? 'You: ' : ''}
                                    {contact.lastMsgText}
                                  </span>
                                ) : (
                                  <span className="italic text-[10px] text-amber-500/90 dark:text-amber-400/90">
                                    {getUserRoleBadge(contact)}
                                  </span>
                                )}
                              </p>

                              {contact.lastMsgPriority === 'urgent' && (
                                <span className="text-[9px] px-1 py-0.2 rounded font-black uppercase bg-rose-500 text-white shrink-0">
                                  Urgent
                                </span>
                              )}
                              {contact.lastMsgPriority === 'important' && (
                                <span className={`text-[9px] px-1 py-0.2 rounded font-black uppercase shrink-0 ${
                                  isActive ? 'bg-white/30 text-white' : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                                }`}>
                                  Notice
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Active Chat Conversation Feed */}
          <div className={`rounded-2xl sm:rounded-3xl border shadow-xs flex flex-col h-[580px] sm:h-[640px] overflow-hidden lg:col-span-3 ${
            mobileCommView === 'list' ? 'hidden lg:flex' : 'flex'
          } ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            {/* WhatsApp-Style Header: Mode Responsive */}
            {commMode === 'channel' ? (
              /* Group Channel Header */
              <div className={`p-3.5 sm:p-4 border-b flex items-center justify-between ${
                isLight ? 'border-slate-200 bg-slate-50/70' : 'border-[#30363d] bg-[#21262d]/50'
              }`}>
                <div className="flex items-center space-x-2 sm:space-x-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => setMobileCommView('list')}
                    className="lg:hidden p-1.5 -ml-1 mr-0.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 transition cursor-pointer shrink-0"
                    title="Back to conversations"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>

                  <div
                    onClick={() => setIsGroupInfoOpen(true)}
                    className="flex items-center space-x-2.5 sm:space-x-3 cursor-pointer group hover:opacity-90 transition min-w-0 flex-1"
                    title="Click to view Group Info & Participants"
                  >
                    <div className="relative shrink-0">
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-tr from-amber-500 via-orange-500 to-amber-600 text-white flex items-center justify-center font-black shadow-sm group-hover:scale-105 transition">
                        {currentChannel.key === 'accounts_team' ? (
                          <Users className="w-4 h-4 sm:w-5 sm:h-5" />
                        ) : currentChannel.key === 'management' ? (
                          <Building2 className="w-4 h-4 sm:w-5 sm:h-5" />
                        ) : currentChannel.key === 'front_office' ? (
                          <Phone className="w-4 h-4 sm:w-5 sm:h-5" />
                        ) : (
                          <Users className="w-4 h-4 sm:w-5 sm:h-5" />
                        )}
                      </div>
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 sm:w-3 sm:h-3 bg-emerald-500 border-2 border-white dark:border-[#161b22] rounded-full" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center space-x-2">
                        <h3 className="font-heading font-black text-sm truncate group-hover:text-amber-500 transition">
                          {currentChannel.name}
                        </h3>
                        {!isCurrentUserMemberOfCurrentChannel && (
                          <span className="px-2 py-0.2 rounded-full text-[10px] font-black uppercase bg-rose-500/10 text-rose-600 border border-rose-500/20 shrink-0">
                            Not a Member
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 truncate flex items-center space-x-1.5">
                        <span className="truncate">
                          {currentChannelMembers.length > 0
                            ? currentChannelMembers.map(m => m.user_name?.split(' ')[0]).join(', ')
                            : 'No members'}
                        </span>
                        <span className="text-amber-500 font-bold shrink-0 hidden sm:inline">• Tap for info</span>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0 ml-2">
                  {isCurrentUserMemberOfCurrentChannel && (
                    <button
                      type="button"
                      onClick={() => setIsAddParticipantOpen(true)}
                      className="px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-gradient-to-r hover:from-amber-500 hover:to-orange-600 hover:text-white border border-amber-500/20 transition flex items-center space-x-1.5 active:scale-95 shadow-2xs cursor-pointer"
                      title="Add colleague to this group"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Add Member</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsGroupInfoOpen(true)}
                    className={`p-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      isLight
                        ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                        : 'bg-[#21262d] hover:bg-[#30363d] text-slate-200 border-[#30363d]'
                    }`}
                    title="View Group Info"
                  >
                    <Info className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              /* Personal 1-on-1 Direct Chat Header */
              <div className={`p-3.5 sm:p-4 border-b flex items-center justify-between ${
                isLight ? 'border-slate-200 bg-slate-50/70' : 'border-[#30363d] bg-[#21262d]/50'
              }`}>
                {selectedContact ? (
                  <div className="flex items-center space-x-2 sm:space-x-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => setMobileCommView('list')}
                      className="lg:hidden p-1.5 -ml-1 mr-0.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 transition cursor-pointer shrink-0"
                      title="Back to conversations"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>

                    <div
                      onClick={() => setSelectedUserForProfile(selectedContact)}
                      className="flex items-center space-x-2.5 sm:space-x-3 cursor-pointer group hover:opacity-90 transition min-w-0 flex-1"
                      title="Click to view colleague profile"
                    >
                      <div className="relative shrink-0">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-tr from-amber-500 via-orange-500 to-amber-600 text-white flex items-center justify-center font-black shadow-sm group-hover:scale-105 transition text-sm font-heading">
                          {selectedContact.name?.charAt(0) || 'U'}
                        </div>
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 sm:w-3 sm:h-3 bg-emerald-500 border-2 border-white dark:border-[#161b22] rounded-full" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center space-x-2">
                          <h3 className="font-heading font-black text-sm truncate group-hover:text-amber-500 transition">
                            {selectedContact.name}
                          </h3>
                          <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                            {getUserRoleBadge(selectedContact)}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 truncate flex items-center space-x-1.5">
                          <span className="text-emerald-500 font-bold">● Active</span>
                          <span>&bull;</span>
                          <span className="flex items-center space-x-1 truncate">
                            <Lock className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                            <span className="truncate">1-on-1 Chat</span>
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs font-bold text-slate-400">
                    Select a colleague to start a 1-on-1 chat
                  </div>
                )}

                <div className="flex items-center space-x-2 shrink-0 ml-3">
                  <button
                    type="button"
                    onClick={() => setIsNewPersonalChatOpen(true)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-gradient-to-r hover:from-amber-500 hover:to-orange-600 hover:text-white border border-amber-500/20 transition flex items-center space-x-1.5 active:scale-95 shadow-2xs cursor-pointer"
                    title="New personal chat"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">New Chat</span>
                  </button>

                  {selectedContact && (
                    <button
                      type="button"
                      onClick={() => setSelectedUserForProfile(selectedContact)}
                      className={`p-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        isLight
                          ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                          : 'bg-[#21262d] hover:bg-[#30363d] text-slate-200 border-[#30363d]'
                      }`}
                      title="View Colleague Profile"
                    >
                      <Info className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Message Feed */}
            <div ref={chatFeedRef} className="flex-1 p-5 overflow-y-auto space-y-3.5">
              {filteredCommunications.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs italic space-y-3 text-center px-6">
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm ${
                    commMode === 'channel' && !isCurrentUserMemberOfCurrentChannel
                      ? 'bg-rose-500/10 border border-rose-500/20 text-rose-500'
                      : 'bg-amber-500/10 border border-amber-500/20 text-amber-500'
                  }`}>
                    {commMode === 'channel' && !isCurrentUserMemberOfCurrentChannel ? (
                      <Lock className="w-7 h-7" />
                    ) : commMode === 'direct' ? (
                      <MessageCircle className="w-7 h-7" />
                    ) : (
                      <MessageSquare className="w-7 h-7" />
                    )}
                  </div>

                  <div>
                    {commMode === 'channel' && !isCurrentUserMemberOfCurrentChannel ? (
                      <div>
                        <p className="font-extrabold font-heading text-slate-800 dark:text-slate-100 text-sm not-italic">
                          Group Access Restricted
                        </p>
                        <p className="text-slate-400 mt-1 max-w-sm not-italic">
                          You cannot view or send messages in <strong>{currentChannel.name}</strong> because you are not a participant. Contact a group admin to be added.
                        </p>
                      </div>
                    ) : commMode === 'direct' && selectedContact ? (
                      <div>
                        <p className="font-extrabold font-heading text-slate-800 dark:text-slate-100 text-sm not-italic">
                          Direct Chat with {selectedContact.name}
                        </p>
                        <p className="text-slate-400 mt-1 max-w-sm not-italic">
                          This is a private 1-on-1 conversation. Send a message below to start communicating!
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2 mt-3 not-italic">
                          <button
                            type="button"
                            onClick={() => setChatMessage(`Hi ${selectedContact.name?.split(' ')[0]}, regarding today's accounts update...`)}
                            className="text-[11px] px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-[#21262d] hover:bg-amber-500/10 hover:text-amber-600 border border-slate-200 dark:border-[#30363d] font-medium transition cursor-pointer"
                          >
                            &quot;Hi {selectedContact.name?.split(' ')[0]}, regarding today's accounts...&quot;
                          </button>
                          <button
                            type="button"
                            onClick={() => setChatMessage(`Could you please share the details for the latest project?`)}
                            className="text-[11px] px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-[#21262d] hover:bg-amber-500/10 hover:text-amber-600 border border-slate-200 dark:border-[#30363d] font-medium transition cursor-pointer"
                          >
                            &quot;Could you please share the details...&quot;
                          </button>
                        </div>
                      </div>
                    ) : (
                      <span>No messages in this group yet. Send an update below!</span>
                    )}
                  </div>
                </div>
              ) : (
                filteredCommunications.map((msg) => {
                  // WhatsApp System Notification Message (e.g. member added or removed)
                  if (msg.sender_role === 'system' || Number(msg.sender_id) === 0) {
                    return (
                      <div key={msg.id} className="flex justify-center my-2.5">
                        <div className="inline-flex items-center space-x-1.5 px-3.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20 shadow-2xs">
                          <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                          <span>{msg.message}</span>
                          <span className="text-[10px] text-amber-700/60 dark:text-amber-400/60 font-mono ml-1">
                            {msg.created_at ? formatIndianTime(msg.created_at) : ''}
                          </span>
                        </div>
                      </div>
                    );
                  }

                  const isMe = Number(msg.sender_id) === Number(currentUser?.id);
                  const isDeleted = msg.is_deleted === 1;
                  const isEdited = msg.is_edited === 1;
                  const isEditingThis = editingMessage?.id === msg.id;

                  // Permission to delete: Author, group admin, or super admin (developer/director)
                  const canDelete = isMe || isCurrentChannelAdmin || ['developer', 'director'].includes(currentUser?.role);
                  // Permission to edit: Only author or super admin
                  const canEdit = !isDeleted && (isMe || ['developer', 'director'].includes(currentUser?.role));

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col group/msg relative ${isMe ? 'items-end' : 'items-start'}`}
                    >
                      {/* Message Sender Info (Shown for colleagues in groups, or priority badge) */}
                      {(!isMe || (msg.priority && msg.priority !== 'normal')) && (
                        <div className={`flex items-center space-x-1.5 mb-1 text-[11px] ${isMe ? 'justify-end' : 'justify-start'}`}>
                          {!isMe && (
                            <span className="font-extrabold text-slate-700 dark:text-slate-300">
                              {msg.sender_name}
                            </span>
                          )}
                          {!isMe && msg.sender_role && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold uppercase">
                              {msg.sender_role}
                            </span>
                          )}
                          {msg.priority !== 'normal' && !isDeleted && (
                            <span className={`px-1.5 py-0.2 rounded text-[9px] font-black uppercase ${
                              msg.priority === 'urgent' ? 'bg-rose-500 text-white animate-pulse' : 'bg-amber-500 text-amber-950 font-bold'
                            }`}>
                              {msg.priority}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Inline Edit Form for this message */}
                      {isEditingThis ? (
                        <div className={`w-full max-w-[85%] md:max-w-[70%] p-3 rounded-2xl border space-y-2 ${
                          isLight ? 'bg-amber-50/50 border-amber-300' : 'bg-[#161b22] border-amber-500/40'
                        }`}>
                          <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider flex items-center space-x-1">
                            <Edit3 className="w-3 h-3" />
                            <span>Edit Message</span>
                          </div>
                          <textarea
                            rows={2}
                            value={editInputText}
                            onChange={(e) => setEditInputText(e.target.value)}
                            className={`w-full p-2.5 rounded-xl text-xs font-medium border focus:outline-none ${
                              isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
                            }`}
                            autoFocus
                          />
                          <div className="flex items-center justify-end space-x-2">
                            <button
                              type="button"
                              onClick={() => { setEditingMessage(null); setEditInputText(''); }}
                              className="px-3 py-1 rounded-lg text-xs font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 transition cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveEditMessage}
                              className="px-3 py-1 rounded-lg text-xs font-bold btn-premium-primary text-white shadow-xs transition cursor-pointer flex items-center space-x-1"
                            >
                              <Check className="w-3 h-3" />
                              <span>Save Changes</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        /* Standard Message Bubble with WhatsApp Styling & Hover Menu */
                        <div className="relative group/bubble max-w-[85%] md:max-w-[70%]">
                          {isDeleted ? (
                            /* WhatsApp-Style Deleted Message Notification */
                            <div className={`p-3 rounded-2xl text-xs italic flex items-center space-x-2 border ${
                              isLight
                                ? 'bg-slate-100 text-slate-500 border-slate-200'
                                : 'bg-[#161b22] text-slate-400 border-[#30363d]'
                            }`}>
                              <Ban className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>
                                This message was deleted {msg.deleted_by_name && msg.deleted_by_name !== msg.sender_name ? `by ${msg.deleted_by_name}` : ''}
                              </span>
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMessage(msg, true)}
                                  className="ml-2 text-[10px] text-rose-500 hover:underline font-bold not-italic"
                                  title="Permanently remove message from database"
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          ) : (
                            /* Active Message Bubble */
                            <div className={`relative px-4 py-2.5 rounded-2xl text-[13px] leading-relaxed shadow-xs transition-all min-w-[190px] ${
                              isMe
                                ? 'bg-gradient-to-br from-amber-500 via-amber-600 to-orange-600 text-white rounded-tr-xs shadow-amber-950/10'
                                : isLight
                                ? 'bg-white text-slate-800 rounded-tl-xs border border-slate-200/90 shadow-slate-900/5'
                                : 'bg-[#21262d] text-[#e6edf3] rounded-tl-xs border border-[#30363d]/80 shadow-black/20'
                            }`}>
                              {/* WhatsApp-Style In-Bubble Dropdown Menu Chevron & Menu */}
                              {!isDeleted && (
                                <div className="absolute top-1.5 right-1.5 z-20">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setMessageActionMenuId(messageActionMenuId === msg.id ? null : msg.id);
                                    }}
                                    className={`p-1 rounded-lg transition-opacity cursor-pointer ${
                                      messageActionMenuId === msg.id ? 'opacity-100' : 'opacity-0 group-hover/bubble:opacity-100'
                                    } ${
                                      isMe
                                        ? 'bg-black/20 hover:bg-black/35 text-white/95 backdrop-blur-md'
                                        : isLight
                                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                                        : 'bg-[#161b22] hover:bg-[#30363d] text-slate-300'
                                    }`}
                                    title="Message options"
                                  >
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  </button>

                                  {/* Action Dropdown Menu - Directly below Chevron */}
                                  {messageActionMenuId === msg.id && (
                                    <div
                                      className={`absolute top-full right-0 mt-1 w-44 rounded-2xl border shadow-2xl p-1 text-xs font-semibold backdrop-blur-md animate-fade-in ${
                                        isLight
                                          ? 'bg-white/98 border-slate-200 text-slate-800 shadow-slate-900/20'
                                          : 'bg-[#1c2128]/98 border-[#30363d] text-slate-100 shadow-black/50'
                                      }`}
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      {/* 1. Message Info */}
                                      <button
                                        type="button"
                                        onClick={() => handleOpenMessageInfo(msg)}
                                        className={`w-full px-2.5 py-1.5 rounded-xl text-left flex items-center space-x-2 transition cursor-pointer ${
                                          isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-[#21262d] text-slate-200'
                                        }`}
                                      >
                                        <Info className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                                        <span>Message info</span>
                                      </button>

                                      {/* 2. Copy Message */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          navigator.clipboard?.writeText(msg.message);
                                          setMessageActionMenuId(null);
                                        }}
                                        className={`w-full px-2.5 py-1.5 rounded-xl text-left flex items-center space-x-2 transition cursor-pointer ${
                                          isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-[#21262d] text-slate-200'
                                        }`}
                                      >
                                        <Copy className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                        <span>Copy text</span>
                                      </button>

                                      {canEdit && (
                                        <button
                                          type="button"
                                          onClick={() => handleStartEditMessage(msg)}
                                          className={`w-full px-2.5 py-1.5 rounded-xl text-left flex items-center space-x-2 transition cursor-pointer ${
                                            isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-[#21262d] text-slate-200'
                                          }`}
                                        >
                                          <Edit3 className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                          <span>Edit message</span>
                                        </button>
                                      )}

                                      {canDelete && (
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteMessage(msg)}
                                          className={`w-full px-2.5 py-1.5 rounded-xl text-left flex items-center space-x-2 text-rose-500 transition cursor-pointer ${
                                            isLight ? 'hover:bg-rose-50' : 'hover:bg-rose-950/40'
                                          }`}
                                        >
                                          <Trash2 className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                                          <span>Delete message</span>
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* Message Text Content */}
                              <div className="whitespace-pre-wrap break-words pr-5 select-text">{msg.message}</div>

                              {/* WhatsApp-Style Bottom-Right Timestamp & Double Checkmarks (Ticks) */}
                              <div className={`flex items-center justify-end space-x-1.5 mt-1 select-none ${
                                isMe ? 'text-white/75' : 'text-slate-400'
                              }`}>
                                {isEdited && !isDeleted && (
                                  <span className="italic text-[10px] opacity-80">(edited)</span>
                                )}
                                <span className="text-[10px] font-sans font-medium tracking-tight">
                                  {formatChatTime(msg.created_at)}
                                </span>
                                {isMe && !isDeleted && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenMessageInfo(msg);
                                    }}
                                    className="inline-flex items-center hover:scale-115 active:scale-95 transition cursor-pointer"
                                    title={
                                      msg.channel === 'direct'
                                        ? (msg.direct_read_at ? 'Read by recipient • Click for info' : 'Delivered • Click for info')
                                        : (Number(msg.read_count) > 0 ? `Read by ${msg.read_count} member${Number(msg.read_count) > 1 ? 's' : ''} • Click for info` : 'Delivered • Click for info')
                                    }
                                  >
                                    {msg.channel === 'direct' ? (
                                      msg.direct_read_at ? (
                                        <CheckCheck className="w-3.5 h-3.5 text-sky-200 drop-shadow-xs" />
                                      ) : (
                                        <CheckCheck className="w-3.5 h-3.5 text-white/60" />
                                      )
                                    ) : (
                                      Number(msg.read_count) > 0 ? (
                                        <CheckCheck className="w-3.5 h-3.5 text-sky-200 drop-shadow-xs" />
                                      ) : (
                                        <CheckCheck className="w-3.5 h-3.5 text-white/60" />
                                      )
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Message Composer Input */}
            {commMode === 'channel' && !isCurrentUserMemberOfCurrentChannel ? (
              <div className={`p-4 border-t flex items-center justify-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 ${
                isLight ? 'border-slate-200 bg-slate-50' : 'border-[#30363d] bg-[#21262d]/50'
              }`}>
                <Lock className="w-4 h-4 text-amber-500 shrink-0" />
                <span>You cannot send messages to this group because you are not a participant.</span>
              </div>
            ) : (
              <form onSubmit={handleSendMessage} className={`p-4 border-t flex items-center gap-2.5 ${
                isLight ? 'border-slate-200 bg-slate-50' : 'border-[#30363d] bg-[#21262d]/50'
              }`}>
                <select
                  value={chatPriority}
                  onChange={(e) => setChatPriority(e.target.value)}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold border focus:outline-none ${
                    isLight ? 'bg-white border-slate-300' : 'bg-[#161b22] border-[#30363d]'
                  }`}
                  title="Message Priority"
                >
                  <option value="normal">Normal</option>
                  <option value="important">Important</option>
                  <option value="urgent">Urgent</option>
                </select>

                <input
                  type="text"
                  placeholder={
                    commMode === 'direct'
                      ? `Message ${selectedContact?.name || 'Colleague'} (Personal Chat)...`
                      : `Message #${currentChannel.shortName || currentChannel.name}...`
                  }
                  value={chatMessage}
                  onChange={(e) => setChatMessage(e.target.value)}
                  className={`flex-1 px-4 py-2.5 rounded-xl text-xs font-medium border focus:outline-none transition ${
                    isLight ? 'bg-white border-slate-300 focus:border-amber-500' : 'bg-[#161b22] border-[#30363d] focus:border-amber-500'
                  }`}
                />

                <button
                  type="submit"
                  disabled={!chatMessage.trim() || (commMode === 'direct' && !selectedContact)}
                  className="px-4 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25 disabled:opacity-50 flex items-center space-x-1.5 transition active:scale-95 cursor-pointer"
                >
                  <span>Send</span>
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 5: QUOTATION DETAILS (FUTURE QUOTATION TEAM HUB)      */}
      {/* ========================================================= */}
      {activeTab === 'quotations' && (
        <div className="space-y-6">
          {/* Quotations Toolbar */}
          <div className={`p-4 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Search quote, client, title..."
                  value={quotationSearch}
                  onChange={(e) => setQuotationSearch(e.target.value)}
                  className={`w-full pl-9 pr-4 py-2 rounded-xl text-xs font-bold border focus:outline-none transition ${
                    isLight ? 'bg-slate-50 border-slate-300 focus:border-amber-500' : 'bg-[#21262d] border-[#30363d] focus:border-amber-500'
                  }`}
                />
              </div>

              {/* Status Filter */}
              <div className="flex items-center space-x-1">
                {['all', 'draft', 'sent_to_client', 'approved', 'revision_requested'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setQuotationFilter(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition ${
                      quotationFilter === st
                        ? 'btn-premium-primary text-white'
                        : isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-[#21262d] text-slate-400 hover:bg-[#30363d]'
                    }`}
                  >
                    {st.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsQuotationModalOpen(true)}
              className="px-4 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25 flex items-center space-x-1.5 active:scale-95 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Record Client Quotation</span>
            </button>
          </div>

          {/* Quotations Table */}
          <div className={`rounded-2xl border overflow-hidden shadow-xs ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className={`border-b text-[11px] font-black uppercase tracking-wider ${
                    isLight ? 'bg-slate-50 text-slate-700 border-slate-200' : 'bg-[#21262d] text-slate-400 border-[#30363d]'
                  }`}>
                    <th className="py-3 px-4">Quote #</th>
                    <th className="py-3 px-4">Client & Project</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4 font-mono">Estimated Amount</th>
                    <th className="py-3 px-4">Prepared By</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className={`divide-y font-medium ${isLight ? 'divide-slate-200 text-slate-800' : 'divide-[#30363d] text-[#e6edf3]'}`}>
                  {filteredQuotations.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400 italic">No quotation records found.</td>
                    </tr>
                  ) : (
                    filteredQuotations.map((q) => (
                      <tr key={q.id} className={`transition ${isLight ? 'hover:bg-slate-50' : 'hover:bg-[#21262d]/50'}`}>
                        <td className="py-3 px-4 font-mono font-extrabold text-amber-600 dark:text-amber-400">
                          {q.quotation_no}
                          <div className="text-[10px] text-slate-400 font-normal">{q.quotation_date || 'N/A'}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-extrabold">{q.project_title}</div>
                          <div className="text-[11px] text-slate-400">Client: {q.client_name} {q.client_phone ? `(${q.client_phone})` : ''}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-500/10 text-slate-600 dark:text-slate-300 border border-slate-500/20">
                            {q.department}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono font-extrabold text-sm">₹{Number(q.estimated_amount).toLocaleString()}</td>
                        <td className="py-3 px-4 text-slate-400">{q.prepared_by || 'Estimation Team'}</td>
                        <td className="py-3 px-4 text-center">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                            q.status === 'approved'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                              : q.status === 'sent_to_client'
                              ? 'bg-blue-500/15 text-blue-600 border-blue-500/30'
                              : 'bg-amber-500/15 text-amber-600 border-amber-500/30'
                          }`}>
                            {q.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedQuoteForConvert(q);
                              setConvertForm({
                                advance_received: '',
                                designer_assigned: '',
                                notes: `Converted from approved quotation ${q.quotation_no}`
                              });
                              setIsConvertModalOpen(true);
                            }}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-xs hover:opacity-95 transition flex items-center gap-1 ml-auto"
                          >
                            <span>Convert to Confirmed</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Portaled Dashboard Modals (Apple-grade frosted glass, rendered at document.body) */}
      <ModalPortal>
        {/* ========================================================= */}
        {/* MODAL: ADD PURCHASE ORDER                                 */}
        {/* ========================================================= */}
        {isPurchaseModalOpen && (
        <div 
          onClick={() => setIsPurchaseModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 modal-backdrop-overlay cursor-pointer animate-backdrop-fade"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg p-4 sm:p-6 rounded-2xl sm:rounded-3xl border shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto cursor-default ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#30363d]">
              <h3 className="font-heading font-black text-base flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-amber-500" />
                <span>{editingPurchase ? `Edit Purchase • ${editingPurchase.purchase_no}` : 'New Purchase Order & Vendor Bill'}</span>
              </h3>
              <button type="button" onClick={() => setIsPurchaseModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePurchase} className="space-y-3.5 text-xs font-bold">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1 text-slate-400 uppercase">Vendor / Supplier Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Kottayam Acrylic Distributors"
                    value={purchaseForm.vendor_name}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, vendor_name: e.target.value })}
                    className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                  />
                </div>
                <div>
                  <label className="block mb-1 text-slate-400 uppercase">Vendor Phone</label>
                  <input
                    type="text"
                    placeholder="Phone number"
                    value={purchaseForm.vendor_phone}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, vendor_phone: e.target.value })}
                    className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Category *</label>

                  {isPurchaseCustomCat ? (
                    <div className="relative">
                      <input
                        type="text"
                        required
                        placeholder="Type custom purchase category..."
                        value={customPurchaseCatInput}
                        onChange={(e) => setCustomPurchaseCatInput(e.target.value)}
                        className={`w-full p-2.5 rounded-xl border focus:outline-none pr-8 font-bold ${
                          isLight ? 'bg-slate-50 border-amber-500 text-slate-900 focus:border-amber-600' : 'bg-[#21262d] border-amber-500 text-white focus:border-amber-400'
                        }`}
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setIsPurchaseCustomCat(false);
                          setCustomPurchaseCatInput('');
                        }}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-rose-500"
                        title="Cancel custom category"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <select
                      value={purchaseForm.category}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setIsPurchaseCustomCat(true);
                          setCustomPurchaseCatInput('');
                        } else {
                          setPurchaseForm({ ...purchaseForm, category: e.target.value });
                        }
                      }}
                      className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                    >
                      <option value="Raw Materials">Raw Materials</option>
                      <option value="Acrylic & Sheets">Acrylic & Sheets</option>
                      <option value="Electrical & LED">Electrical & LED</option>
                      <option value="Hardware & Fasteners">Hardware & Fasteners</option>
                      <option value="Print Media & Vinyl">Print Media & Vinyl</option>
                      <option value="Machinery & Tools">Machinery & Tools</option>
                      <option value="Office Supplies">Office Supplies</option>
                      {customPurchaseCategories.map((cat, idx) => (
                        <option key={idx} value={cat}>{cat} (Custom)</option>
                      ))}
                      {purchaseForm.category && !['Raw Materials', 'Acrylic & Sheets', 'Electrical & LED', 'Hardware & Fasteners', 'Print Media & Vinyl', 'Machinery & Tools', 'Office Supplies', ...customPurchaseCategories].includes(purchaseForm.category) && (
                        <option value={purchaseForm.category}>{purchaseForm.category}</option>
                      )}
                      <option value="__custom__" className="text-amber-600 dark:text-amber-400 font-extrabold">+ Add Custom Category...</option>
                    </select>
                  )}
                </div>
                <div>
                  <label className="block mb-1 text-slate-400 uppercase">Invoice / Bill Ref #</label>
                  <input
                    type="text"
                    placeholder="e.g. INV-2026-90"
                    value={purchaseForm.invoice_no}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, invoice_no: e.target.value })}
                    className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1 text-slate-400 uppercase">Total Bill Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    min={editingPurchase ? Number(editingPurchase.paid_amount) || 0 : 0}
                    placeholder="0.00"
                    value={purchaseForm.amount}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, amount: e.target.value })}
                    className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                  />
                </div>
                <div>
                  <label className="block mb-1 text-slate-400 uppercase">Paid Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    readOnly={Boolean(editingPurchase)}
                    placeholder="0.00"
                    value={purchaseForm.paid_amount}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, paid_amount: e.target.value })}
                    className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                  />
                </div>
              </div>

              <div>
                {editingPurchase && (
                  <div className="mb-3.5">
                    <label htmlFor="purchase-bill-date" className="block mb-1 text-slate-400 uppercase">Bill Date *</label>
                    <input id="purchase-bill-date" type="date" required value={purchaseForm.bill_date}
                      onChange={e => setPurchaseForm({ ...purchaseForm, bill_date: e.target.value })}
                      className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`} />
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3.5">
                  <div>
                    <label htmlFor="purchase-destination" className="block mb-1 text-slate-400 uppercase">Site / Store *</label>
                    <select id="purchase-destination" required={!editingPurchase} value={purchaseForm.purchase_destination}
                      onChange={e => setPurchaseForm({ ...purchaseForm, purchase_destination: e.target.value, site_name: '' })}
                      className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}>
                      <option value="">{editingPurchase ? 'Not specified' : 'Select Site or Store'}</option>
                      <option value="Site">Site</option>
                      <option value="Store">Store</option>
                    </select>
                  </div>
                  {purchaseForm.purchase_destination === 'Site' && (
                    <div>
                      <label htmlFor="purchase-site-name" className="block mb-1 text-slate-400 uppercase">Site Name *</label>
                      <input id="purchase-site-name" required pattern={'.*\\S.*'} maxLength={200} value={purchaseForm.site_name}
                        onChange={e => setPurchaseForm({ ...purchaseForm, site_name: e.target.value })}
                        placeholder="Enter site name"
                        className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`} />
                    </div>
                  )}
                </div>
                <label className="block mb-1 text-slate-400 uppercase">Item Description</label>
                <input
                  type="text"
                  placeholder="e.g. 5mm Cast Acrylic White sheets, warm LED modules"
                  value={purchaseForm.description}
                  onChange={(e) => setPurchaseForm({ ...purchaseForm, description: e.target.value })}
                  className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                />
              </div>

              {purchaseFormError && <p role="alert" className="text-rose-500 text-xs">{purchaseFormError}</p>}
              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-200 dark:border-[#30363d]">
                <button
                  type="button"
                  onClick={() => setIsPurchaseModalOpen(false)}
                  className={`px-4 py-2 rounded-xl border font-bold ${isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300'}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPurchase}
                  className="px-5 py-2 rounded-xl font-extrabold bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25 disabled:opacity-50"
                >
                  {savingPurchase ? 'Saving…' : editingPurchase ? 'Save Changes' : 'Save Purchase Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: CREATE / EDIT PURCHASE ORDER (PO)                   */}
      {/* ========================================================= */}
      {poModal.isOpen && (
        <AccountsPoModal
          po={poModal.po}
          onClose={() => setPoModal({ isOpen: false, po: null })}
          onSave={handleSavePo}
          isLight={isLight}
        />
      )}

      {/* ========================================================= */}
      {/* MODAL: CONVERT PO TO PURCHASE BILL                         */}
      {/* ========================================================= */}
      {poConvertModal.isOpen && poConvertModal.po && (
        <div
          onClick={() => setPoConvertModal({ isOpen: false, po: null, invoiceNo: '', paidAmount: '', paymentMode: 'Bank Transfer', notes: '' })}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 modal-backdrop-overlay cursor-pointer animate-backdrop-fade"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg p-5 sm:p-6 rounded-2xl sm:rounded-3xl border shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto cursor-default ${
              isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-heading font-black text-base">Convert PO to Purchase Bill</h3>
                  <p className="text-[11px] text-slate-400">Transform PO {poConvertModal.po.po_no} into an official purchase ledger entry</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPoConvertModal({ isOpen: false, po: null, invoiceNo: '', paidAmount: '', paymentMode: 'Bank Transfer', notes: '' })}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* PO summary preview banner */}
            <div className={`p-3.5 rounded-2xl border space-y-2 text-xs ${
              isLight ? 'bg-amber-50/60 border-amber-200/80 text-amber-950' : 'bg-amber-500/10 border-amber-500/20 text-amber-200'
            }`}>
              <div className="flex items-center justify-between font-bold">
                <span>Vendor: {poConvertModal.po.vendor_name}</span>
                <span className="font-mono text-sm">Est: ₹{Number(poConvertModal.po.estimated_amount || 0).toLocaleString()}</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                {poConvertModal.po.items_summary}
              </div>
            </div>

            <form onSubmit={handleConvertPoSubmit} className="space-y-3.5 text-xs font-bold">
              <div>
                <label className="block mb-1 text-slate-400 uppercase tracking-wider text-[11px]">Vendor Invoice / Bill No *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. INV-2026-889"
                  value={poConvertModal.invoiceNo}
                  onChange={(e) => setPoConvertModal({ ...poConvertModal, invoiceNo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border font-mono font-bold ios-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1 text-slate-400 uppercase tracking-wider text-[11px]">Paid Amount Now (₹)</label>
                  <input
                    type="number"
                    placeholder="0"
                    value={poConvertModal.paidAmount}
                    onChange={(e) => setPoConvertModal({ ...poConvertModal, paidAmount: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border font-mono ios-input"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Leave 0 if payment is pending</span>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-slate-400 uppercase tracking-wider text-[11px]">
                      Payment Mode {isCustomPoConvertPaymentMode && <span className="text-amber-500 font-bold">(Custom)</span>}
                    </label>
                    {isCustomPoConvertPaymentMode && (
                      <button
                        type="button"
                        onClick={() => { setIsCustomPoConvertPaymentMode(false); setPoConvertModal({ ...poConvertModal, paymentMode: 'Bank Transfer' }); }}
                        className="text-[10px] text-amber-500 font-bold hover:underline cursor-pointer"
                      >
                        Choose from list
                      </button>
                    )}
                  </div>
                  {isCustomPoConvertPaymentMode ? (
                    <div className="relative">
                      <input
                        type="text"
                        required
                        autoFocus
                        placeholder="e.g. Credit Card, PDC, RTGS..."
                        value={poConvertModal.paymentMode}
                        onChange={(e) => setPoConvertModal({ ...poConvertModal, paymentMode: e.target.value })}
                        className="w-full px-3 py-2 pr-8 rounded-xl border ios-input font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => { setIsCustomPoConvertPaymentMode(false); setPoConvertModal({ ...poConvertModal, paymentMode: 'Bank Transfer' }); }}
                        className="absolute right-2 top-2 p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                        title="Cancel custom payment mode"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <select
                      value={poConvertModal.paymentMode}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setIsCustomPoConvertPaymentMode(true);
                          setPoConvertModal({ ...poConvertModal, paymentMode: '' });
                        } else {
                          setPoConvertModal({ ...poConvertModal, paymentMode: e.target.value });
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl border ios-input cursor-pointer"
                    >
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="UPI">UPI</option>
                      <option value="Cheque">Cheque</option>
                      <option value="Cash">Cash</option>
                      <option value="Credit">Credit</option>
                      <option value="__custom__" className="text-amber-600 dark:text-amber-400 font-extrabold">+ Custom Payment Mode...</option>
                    </select>
                  )}
                </div>
              </div>

              <div>
                <label className="block mb-1 text-slate-400 uppercase tracking-wider text-[11px]">Purchase Notes</label>
                <textarea
                  rows={2}
                  placeholder="Additional notes for accounts ledger..."
                  value={poConvertModal.notes}
                  onChange={(e) => setPoConvertModal({ ...poConvertModal, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border ios-input"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setPoConvertModal({ isOpen: false, po: null, invoiceNo: '', paidAmount: '', paymentMode: 'Bank Transfer', notes: '' })}
                  className={`px-4 py-2 rounded-xl border font-bold ${isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300'}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-extrabold bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25 cursor-pointer"
                >
                  Convert & Add to Ledger
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: RECORD PURCHASE PAYMENT                            */}
      {/* ========================================================= */}
      {paymentRecordModal.open && (
        <div 
          onClick={() => {
            setPaymentRecordModal({ open: false, purchase: null, amount: '', paymentMode: 'Bank Transfer', invoiceNo: '', notes: '' });
            setIsCustomPaymentRecordMode(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop-overlay cursor-pointer animate-backdrop-fade"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm p-6 rounded-3xl border shadow-2xl space-y-4 cursor-default ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#30363d]">
              <h3 className="font-heading font-black text-base flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-amber-500" />
                <span>Record Vendor Payment</span>
              </h3>
              <button 
                type="button" 
                onClick={() => {
                  setPaymentRecordModal({ open: false, purchase: null, amount: '', paymentMode: 'Bank Transfer', invoiceNo: '', notes: '' });
                  setIsCustomPaymentRecordMode(false);
                }} 
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 transition cursor-pointer"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 font-bold">Vendor:</span>
                <span className="font-extrabold text-slate-800 dark:text-slate-100">{paymentRecordModal.purchase?.vendor_name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 font-bold">Bill Total:</span>
                <span className="font-mono font-bold">₹{Number(paymentRecordModal.purchase?.amount || 0).toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 font-bold">Already Paid:</span>
                <span className="font-mono font-bold text-orange-500">₹{Number(paymentRecordModal.purchase?.paid_amount || 0).toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-amber-500/20">
                <span className="text-slate-500 dark:text-slate-400 font-bold">Balance Due:</span>
                <span className="font-mono font-black text-rose-500">₹{Math.max(0, Number(paymentRecordModal.purchase?.amount || 0) - Number(paymentRecordModal.purchase?.paid_amount || 0)).toLocaleString()}</span>
              </div>
              {Number(paymentRecordModal.purchase?.paid_amount || 0) > 0 && (
                <div className="pt-2 border-t border-amber-500/20 flex items-center justify-between">
                  <span className="text-[10px] text-slate-400">Multi-stage installments recorded:</span>
                  <button
                    type="button"
                    onClick={() => {
                      const p = paymentRecordModal.purchase;
                      setPaymentRecordModal({ open: false, purchase: null, amount: '', paymentMode: 'Bank Transfer', invoiceNo: '', notes: '' });
                      setPaymentHistoryModal({ open: true, purchase: p });
                    }}
                    className="inline-flex items-center space-x-1 text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                  >
                    <Clock className="w-3 h-3" />
                    <span>View Previous Installments</span>
                  </button>
                </div>
              )}
            </div>

            <form onSubmit={handleRecordPaymentSubmit} className="space-y-3 text-xs font-bold">
              <div>
                <label className="block mb-1 text-slate-400 uppercase">Payment Amount to Settle (₹) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  max={Math.max(0, Number(paymentRecordModal.purchase?.amount || 0) - Number(paymentRecordModal.purchase?.paid_amount || 0))}
                  value={paymentRecordModal.amount}
                  onChange={(e) => setPaymentRecordModal({ ...paymentRecordModal, amount: e.target.value })}
                  className={`w-full p-2.5 rounded-xl border focus:outline-none font-mono text-sm font-black ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-slate-400 uppercase text-[11px] font-bold">
                    Payment Mode {isCustomPaymentRecordMode && <span className="text-amber-500 font-bold">(Custom)</span>}
                  </label>
                  {isCustomPaymentRecordMode && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomPaymentRecordMode(false);
                        setPaymentRecordModal(prev => ({ ...prev, paymentMode: 'Bank Transfer' }));
                      }}
                      className="text-[10px] text-amber-500 font-bold hover:underline cursor-pointer"
                    >
                      Choose from list
                    </button>
                  )}
                </div>

                {isCustomPaymentRecordMode ? (
                  <div className="relative">
                    <input
                      type="text"
                      required
                      autoFocus
                      placeholder="e.g. Demand Draft, PDC, Wire Transfer, Petty Cash..."
                      value={paymentRecordModal.paymentMode}
                      onChange={(e) => setPaymentRecordModal({ ...paymentRecordModal, paymentMode: e.target.value })}
                      className={`w-full p-2.5 pr-8 rounded-xl border focus:outline-none font-bold text-xs ${
                        isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomPaymentRecordMode(false);
                        setPaymentRecordModal(prev => ({ ...prev, paymentMode: 'Bank Transfer' }));
                      }}
                      className="absolute right-2 top-2.5 p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                      title="Cancel custom payment mode"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <select
                    value={paymentRecordModal.paymentMode}
                    onChange={(e) => {
                      if (e.target.value === '__custom__') {
                        setIsCustomPaymentRecordMode(true);
                        setPaymentRecordModal({ ...paymentRecordModal, paymentMode: '' });
                      } else {
                        setPaymentRecordModal({ ...paymentRecordModal, paymentMode: e.target.value });
                      }
                    }}
                    className={`w-full p-2.5 rounded-xl border focus:outline-none cursor-pointer ${
                      isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'
                    }`}
                  >
                    <option value="Bank Transfer">Bank Transfer / NEFT / RTGS</option>
                    <option value="UPI / GPay">UPI / GPay / PhonePe</option>
                    <option value="Cash">Cash</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Company Card">Company Card</option>
                    <option value="__custom__" className="text-amber-600 dark:text-amber-400 font-extrabold">+ Custom Payment Mode...</option>
                  </select>
                )}
              </div>

              <div>
                <label className="block mb-1 text-slate-400 uppercase">Vendor Invoice / Bill No (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. INV-9842"
                  value={paymentRecordModal.invoiceNo}
                  onChange={(e) => setPaymentRecordModal({ ...paymentRecordModal, invoiceNo: e.target.value })}
                  className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                />
              </div>

              <div>
                <label className="block mb-1 text-slate-400 uppercase">Payment Ref / Notes (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. UTR / Transaction ID / Paid via SBI"
                  value={paymentRecordModal.notes}
                  onChange={(e) => setPaymentRecordModal({ ...paymentRecordModal, notes: e.target.value })}
                  className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentRecordModal({ open: false, purchase: null, amount: '', paymentMode: 'Bank Transfer', invoiceNo: '', notes: '' });
                    setIsCustomPaymentRecordMode(false);
                  }}
                  className="px-3.5 py-1.5 rounded-xl border text-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl btn-premium-primary text-white font-extrabold shadow-sm"
                >
                  Confirm Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: VENDOR PAYMENT INSTALLMENTS & HISTORY LEDGER       */}
      {/* ========================================================= */}
      {paymentHistoryModal.open && paymentHistoryModal.purchase && (() => {
        const p = paymentHistoryModal.purchase;
        const total = Number(p.amount) || 0;
        const paid = Number(p.paid_amount) || 0;
        const bal = Math.max(0, total - paid);
        const percent = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;

        let installments = [];
        if (Array.isArray(p.payment_history)) {
          installments = [...p.payment_history];
        } else if (typeof p.payment_history === 'string' && p.payment_history.trim()) {
          try { installments = JSON.parse(p.payment_history); } catch (e) { installments = []; }
        }

        // If no installments recorded yet but paid_amount > 0, backfill initial payment
        if (installments.length === 0 && paid > 0) {
          installments = [{
            id: 'pay-init',
            installment_no: 1,
            amount: paid,
            payment_date: p.bill_date || 'Earlier',
            payment_time: '',
            payment_mode: p.payment_mode || 'Bank Transfer',
            invoice_no: p.invoice_no || '',
            notes: 'Initial recorded payment',
            paid_by: p.created_by_name || 'Accounts Desk',
            remaining_balance: bal
          }];
        }

        return (
          <div 
            onClick={() => setPaymentHistoryModal({ open: false, purchase: null })}
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 modal-backdrop-overlay cursor-pointer animate-backdrop-fade"
          >
            <div 
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-2xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] cursor-default animate-modal-pop ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`}
            >
              {/* Modal Header */}
              <div className={`p-4 sm:p-5 border-b flex items-start justify-between gap-3 shrink-0 ${
                isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#21262d]/50 border-[#30363d]'
              }`}>
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold shadow-xs">
                    <Receipt className="w-5 h-5 stroke-[2.2]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-heading font-black text-base sm:text-lg text-slate-900 dark:text-white">
                        Vendor Payment History
                      </h3>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                        p.payment_status === 'paid'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                          : p.payment_status === 'partial'
                          ? 'bg-amber-500/15 text-amber-600 border-amber-500/30'
                          : 'bg-rose-500/15 text-rose-600 border-rose-500/30'
                      }`}>
                        {p.payment_status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      <strong className="text-slate-800 dark:text-slate-200">{p.vendor_name}</strong> • PO: {p.purchase_no || `#${p.id}`} • {p.category}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setPaymentHistoryModal({ open: false, purchase: null })}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#30363d] transition cursor-pointer"
                  title="Close modal (Esc)"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Financial Summary Cards */}
              <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#30363d] shrink-0">
                <div className="grid grid-cols-3 gap-3">
                  <div className={`p-3.5 rounded-2xl border text-center ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
                  }`}>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Bill Amount</div>
                    <div className="text-base sm:text-lg font-mono font-black text-slate-900 dark:text-white mt-0.5">
                      ₹{total.toLocaleString()}
                    </div>
                  </div>

                  <div className={`p-3.5 rounded-2xl border text-center ${
                    isLight ? 'bg-orange-50/60 border-orange-200' : 'bg-orange-950/20 border-orange-500/30'
                  }`}>
                    <div className="text-[10px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider">Total Paid ({percent}%)</div>
                    <div className="text-base sm:text-lg font-mono font-black text-orange-600 dark:text-orange-400 mt-0.5">
                      ₹{paid.toLocaleString()}
                    </div>
                  </div>

                  <div className={`p-3.5 rounded-2xl border text-center ${
                    isLight ? 'bg-rose-50/60 border-rose-200' : 'bg-rose-950/20 border-rose-500/30'
                  }`}>
                    <div className="text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider">Outstanding Balance</div>
                    <div className="text-base sm:text-lg font-mono font-black text-rose-600 dark:text-rose-400 mt-0.5">
                      ₹{bal.toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-3">
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-linear-to-r from-amber-500 to-orange-500 rounded-full transition-all duration-500"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Installment Ledger List */}
              <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center space-x-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-500" />
                    <span>Installment Payments Timeline ({installments.length})</span>
                  </h4>
                  <span className="text-[11px] font-semibold text-slate-400">
                    Chronological order
                  </span>
                </div>

                {installments.length === 0 ? (
                  <div className="text-center py-8 text-slate-400 text-xs">
                    No installment records found for this purchase bill.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {installments.map((inst, idx) => (
                      <div
                        key={inst.id || idx}
                        className={`p-3.5 rounded-2xl border transition hover:shadow-xs ${
                          isLight ? 'bg-slate-50/70 border-slate-200 hover:border-amber-300' : 'bg-[#0d1117] border-[#30363d] hover:border-amber-500/40'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start space-x-3">
                            <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center font-mono font-black text-xs shrink-0 mt-0.5">
                              #{inst.installment_no || (idx + 1)}
                            </div>
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono font-black text-sm text-slate-900 dark:text-white">
                                  ₹{Number(inst.amount || 0).toLocaleString()}
                                </span>
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                  {inst.payment_mode || 'Bank Transfer'}
                                </span>
                                {inst.invoice_no && (
                                  <span className="text-[10px] font-mono text-slate-400">
                                    Inv: {inst.invoice_no}
                                  </span>
                                )}
                              </div>

                              {inst.notes && (
                                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-medium">
                                  {inst.notes}
                                </p>
                              )}

                              <div className="text-[10px] text-slate-400 mt-1 flex items-center space-x-2 flex-wrap">
                                <span>Paid on: <strong className="text-slate-600 dark:text-slate-300">{inst.payment_date || 'Recorded'} {inst.payment_time || ''}</strong></span>
                                {inst.paid_by && (
                                  <>
                                    <span>•</span>
                                    <span>By: <strong className="text-slate-600 dark:text-slate-300">{inst.paid_by}</strong></span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center space-x-2.5 shrink-0">
                            <div className="text-right">
                              <div className="text-[10px] text-slate-400">Balance After:</div>
                              <div className="font-mono font-bold text-xs text-rose-500">
                                ₹{Number(inst.remaining_balance !== undefined ? inst.remaining_balance : Math.max(0, total - (installments.slice(0, idx + 1).reduce((s, x) => s + Number(x.amount || 0), 0)))).toLocaleString()}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDialog({
                                  isOpen: true,
                                  title: 'Revert Payment Installment',
                                  message: `Are you sure you want to revert installment #${inst.installment_no || (idx + 1)} of ₹${Number(inst.amount || 0).toLocaleString()}?`,
                                  subMessage: 'The purchase balance will be adjusted accordingly. You can undo this action anytime.',
                                  confirmText: 'Revert Installment',
                                  cancelText: 'Cancel',
                                  isDanger: true,
                                  icon: RotateCcw,
                                  onConfirm: () => handleDeletePaymentInstallment(p, inst.id)
                                });
                              }}
                              className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
                              title="Revert / Delete this installment"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className={`p-4 sm:p-5 border-t flex items-center justify-between gap-3 shrink-0 ${
                isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#21262d]/50 border-[#30363d]'
              }`}>
                <button
                  type="button"
                  onClick={() => setPaymentHistoryModal({ open: false, purchase: null })}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  Close
                </button>

                {bal > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      const cur = p;
                      setPaymentHistoryModal({ open: false, purchase: null });
                      setPaymentRecordModal({
                        open: true,
                        purchase: cur,
                        amount: String(bal),
                        paymentMode: cur.payment_mode || 'Bank Transfer',
                        invoiceNo: cur.invoice_no || '',
                        notes: ''
                      });
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-400 text-slate-950 transition shadow-md flex items-center space-x-1.5 cursor-pointer active:scale-95"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Pay Next Installment (₹{bal.toLocaleString()} due)</span>
                  </button>
                ) : (
                  <div className="flex items-center space-x-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                    <Check className="w-4 h-4 text-emerald-500 stroke-[2.5]" />
                    <span>Entire Bill Settled in Full</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================================================= */}
      {/* MODAL: NEW WORK CONFIRMED                                 */}
      {/* ========================================================= */}
      {isWorkModalOpen && (
        <div 
          onClick={() => setIsWorkModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 modal-backdrop-overlay cursor-pointer animate-backdrop-fade"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg p-4 sm:p-6 rounded-2xl sm:rounded-3xl border shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto cursor-default ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#30363d]">
              <h3 className="font-heading font-black text-base flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-amber-500" />
                <span>New Work Confirmed Dossier</span>
              </h3>
              <button type="button" onClick={() => setIsWorkModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateWork} className="space-y-3.5 text-xs font-bold">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1 text-slate-400 uppercase">Project Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Phoenix Multiwood Entrance Sign"
                    value={workForm.project_name}
                    onChange={(e) => setWorkForm({ ...workForm, project_name: e.target.value })}
                    className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                  />
                </div>
                <div>
                  <label className="block mb-1 text-slate-400 uppercase">Client Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Client contact name"
                    value={workForm.client_name}
                    onChange={(e) => setWorkForm({ ...workForm, client_name: e.target.value })}
                    className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1 text-slate-400 uppercase">Client Phone</label>
                  <input
                    type="text"
                    placeholder="Phone number"
                    value={workForm.client_phone}
                    onChange={(e) => setWorkForm({ ...workForm, client_phone: e.target.value })}
                    className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                  />
                </div>
                <div>
                  <label className="block mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Category *</label>

                  {isWorkCustomCat ? (
                    <div className="relative">
                      <input
                        type="text"
                        required
                        placeholder="Type custom project category..."
                        value={customWorkCatInput}
                        onChange={(e) => setCustomWorkCatInput(e.target.value)}
                        className={`w-full p-2.5 rounded-xl border focus:outline-none pr-8 font-bold ${
                          isLight ? 'bg-slate-50 border-amber-500 text-slate-900 focus:border-amber-600' : 'bg-[#21262d] border-amber-500 text-white focus:border-amber-400'
                        }`}
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setIsWorkCustomCat(false);
                          setCustomWorkCatInput('');
                        }}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-rose-500"
                        title="Cancel custom category"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <select
                      value={workForm.project_category}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setIsWorkCustomCat(true);
                          setCustomWorkCatInput('');
                        } else {
                          setWorkForm({ ...workForm, project_category: e.target.value });
                        }
                      }}
                      className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                    >
                      <option value="Signage">Signage</option>
                      <option value="Interior & Exterior">Interior & Exterior</option>
                      <option value="Both">Both (Full Package)</option>
                      {customWorkCategories.map((cat, idx) => (
                        <option key={idx} value={cat}>{cat} (Custom)</option>
                      ))}
                      <option value="__custom__" className="text-amber-600 dark:text-amber-400 font-extrabold">+ Add Custom Category...</option>
                    </select>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1 text-slate-400 uppercase">Quotation Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    placeholder="0.00"
                    value={workForm.quotation_amount}
                    onChange={(e) => setWorkForm({ ...workForm, quotation_amount: e.target.value })}
                    className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                  />
                </div>
                <div>
                  <label className="block mb-1 text-slate-400 uppercase">Advance Received (₹)</label>
                  <input
                    type="number"
                    placeholder="0.00"
                    value={workForm.advance_received}
                    onChange={(e) => setWorkForm({ ...workForm, advance_received: e.target.value })}
                    className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                  />
                </div>
              </div>

              <div>
                <label className="block mb-1 text-slate-400 uppercase text-[10px] font-bold">Quotation Reference # (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. QT-2026-095 (leave empty for auto #PRJ-ID)"
                  value={workForm.confirmed_quotation_no || ''}
                  onChange={(e) => setWorkForm({ ...workForm, confirmed_quotation_no: e.target.value })}
                  className={`w-full p-2.5 rounded-xl border font-mono focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                />
              </div>

              <div>
                <label className="block mb-1 text-slate-400 uppercase">Confirmed Design Specs & Details</label>
                <textarea
                  rows={2}
                  placeholder="Material specs, acrylic depth, LED module type, structural details"
                  value={workForm.confirmed_design_info}
                  onChange={(e) => setWorkForm({ ...workForm, confirmed_design_info: e.target.value })}
                  className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-200 dark:border-[#30363d]">
                <button
                  type="button"
                  onClick={() => setIsWorkModalOpen(false)}
                  className="px-4 py-2 rounded-xl border text-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-extrabold bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25"
                >
                  Confirm Work Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: UPDATE BILLING & ADVANCE ON CONFIRMED WORK        */}
      {/* ========================================================= */}
      {billingUpdateModal.open && (
        <div 
          onClick={() => setBillingUpdateModal({ open: false, work: null, advance: '', billNo: '', billAmount: '' })}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop-overlay cursor-pointer animate-backdrop-fade"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm p-6 rounded-3xl border shadow-2xl space-y-4 cursor-default ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#30363d]">
              <h3 className="font-heading font-black text-base flex items-center gap-2">
                <Receipt className="w-5 h-5 text-amber-500" />
                <span>Update Project Billing</span>
              </h3>
              <button 
                type="button" 
                onClick={() => setBillingUpdateModal({ open: false, work: null, advance: '', billNo: '', billAmount: '' })} 
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 transition cursor-pointer"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Project: <strong>{billingUpdateModal.work?.project_name}</strong><br />
              Quotation: ₹{billingUpdateModal.work?.quotation_amount} &bull; Current Advance: ₹{billingUpdateModal.work?.advance_received}
            </p>

            <form onSubmit={handleBillingUpdateSubmit} className="space-y-3 text-xs font-bold">
              <div>
                <label className="block mb-1 text-slate-400 uppercase">Additional Advance Collected (₹)</label>
                <input
                  type="number"
                  placeholder="0.00"
                  value={billingUpdateModal.advance}
                  onChange={(e) => setBillingUpdateModal({ ...billingUpdateModal, advance: e.target.value })}
                  className={`w-full p-2.5 rounded-xl border focus:outline-none font-mono ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                />
              </div>

              <div>
                <label className="block mb-1 text-slate-400 uppercase">Invoice / Bill Number</label>
                <input
                  type="text"
                  placeholder="e.g. INV-2026-105"
                  value={billingUpdateModal.billNo}
                  onChange={(e) => setBillingUpdateModal({ ...billingUpdateModal, billNo: e.target.value })}
                  className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                />
              </div>

              <div>
                <label className="block mb-1 text-slate-400 uppercase">Bill Amount (₹)</label>
                <input
                  type="number"
                  placeholder="0.00"
                  value={billingUpdateModal.billAmount}
                  onChange={(e) => setBillingUpdateModal({ ...billingUpdateModal, billAmount: e.target.value })}
                  className={`w-full p-2.5 rounded-xl border focus:outline-none font-mono ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBillingUpdateModal({ open: false, work: null, advance: '', billNo: '', billAmount: '' })}
                  className="px-3.5 py-1.5 rounded-xl border text-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl btn-premium-primary text-white font-extrabold shadow-sm"
                >
                  Save Billing Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: LOG NEW DAILY TASK                                 */}
      {/* ========================================================= */}
      {isTaskModalOpen && (
        <div 
          onClick={() => setIsTaskModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 modal-backdrop-overlay cursor-pointer animate-backdrop-fade"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg p-4 sm:p-6 rounded-2xl sm:rounded-3xl border shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto cursor-default ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#30363d]">
              <h3 className="font-heading font-black text-base flex items-center gap-2">
                <ListTodo className="w-5 h-5 text-amber-500" />
                <span>{isSreejaUser(currentUser) || isSinoUser(currentUser) || taskAssignmentMode === 'self' ? 'Add Self Task' : ((isSajithaUser(currentUser) || isRebeeshUser(currentUser)) ? 'Assign Task / Staff Allocation' : 'Assign Accounts Department Task')}</span>
              </h3>
              <button type="button" onClick={() => setIsTaskModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mode Switcher: Self Task vs Assign to Others (Strictly hidden for Sreeja and Sino V K) */}
            {!isSreejaUser(currentUser) && !isSinoUser(currentUser) && (
              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-[#21262d] border border-slate-200 dark:border-[#30363d] text-xs font-bold gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setTaskAssignmentMode('self');
                    setTaskForm(prev => ({
                      ...prev,
                      user_id: currentUser ? currentUser.id : '',
                      assigned_to_name: currentUser ? currentUser.name : 'Self'
                    }));
                  }}
                  className={`py-2 px-3 rounded-lg flex items-center justify-center space-x-1.5 transition cursor-pointer ${
                    taskAssignmentMode === 'self'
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
                    setTaskAssignmentMode('assign');
                    const defaultUser = (accountsUsers || []).find(u => Number(u.id) !== Number(currentUser?.id)) || accountsUsers[0] || currentUser;
                    setTaskForm(prev => ({
                      ...prev,
                      user_id: defaultUser ? defaultUser.id : '',
                      assigned_to_name: defaultUser ? defaultUser.name : ''
                    }));
                  }}
                  className={`py-2 px-3 rounded-lg flex items-center justify-center space-x-1.5 transition cursor-pointer ${
                    taskAssignmentMode === 'assign'
                      ? 'btn-premium-primary text-white shadow-xs font-black'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  <span>Assign to Others</span>
                </button>
              </div>
            )}

            <form onSubmit={handleCreateTask} className="space-y-3.5 text-xs font-bold">
              {isSreejaUser(currentUser) || isSinoUser(currentUser) || taskAssignmentMode === 'self' ? (
                /* Self Task Info Card */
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
                      <div className="text-[10px] opacity-75 font-medium">{currentUser?.specialization || currentUser?.role || 'Logged-in User'}</div>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold opacity-80 italic">Assigned to you</span>
                </div>
              ) : (
                /* Select Accounts Staff Assignee */
                <div>
                  <label className="block mb-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Assign To (Staff Member) *
                  </label>
                  <div className="relative">
                    <select
                      required
                      value={taskForm.user_id}
                      onChange={(e) => {
                        const selectedId = e.target.value;
                        const u = accountsUsers.find(acc => Number(acc.id) === Number(selectedId));
                        setTaskForm({
                          ...taskForm,
                          user_id: selectedId,
                          assigned_to_name: u ? u.name : ''
                        });
                      }}
                      className={`w-full p-2.5 rounded-xl border focus:outline-none appearance-none cursor-pointer font-bold pr-10 ${
                        isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500' : 'bg-[#21262d] border-[#30363d] text-white focus:border-amber-500'
                      }`}
                    >
                      <option value="" disabled>-- {(isSajithaUser(currentUser) || isRebeeshUser(currentUser)) ? 'Select Staff Member or Manager' : 'Select Accounts Staff Member'} --</option>
                      {accountsUsers.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} ({acc.specialization || acc.role || 'Staff'})
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
                  </div>
                </div>
              )}

              <div>
                <label className="block mb-1 text-slate-400 uppercase">Task Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Monthly GST input reconciliation"
                  value={taskForm.title}
                  onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Category *</label>

                  {isTaskCustomCat ? (
                    <div className="relative">
                      <input
                        type="text"
                        required
                        placeholder="Type custom category name..."
                        value={customTaskCatInput}
                        onChange={(e) => setCustomTaskCatInput(e.target.value)}
                        className={`w-full p-2.5 rounded-xl border focus:outline-none pr-8 font-bold ${
                          isLight ? 'bg-slate-50 border-amber-500 text-slate-900 focus:border-amber-600' : 'bg-[#21262d] border-amber-500 text-white focus:border-amber-400'
                        }`}
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setIsTaskCustomCat(false);
                          setCustomTaskCatInput('');
                        }}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-rose-500"
                        title="Cancel custom category"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <select
                      value={taskForm.category}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setIsTaskCustomCat(true);
                          setCustomTaskCatInput('');
                        } else {
                          setTaskForm({ ...taskForm, category: e.target.value });
                        }
                      }}
                      className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                    >
                      <option value="Purchase & Vendor Payment">Purchase & Vendor Payment</option>
                      <option value="Client Billing & Follow-up">Client Billing & Follow-up</option>
                      <option value="GST & Tax Filing">GST & Tax Filing</option>
                      <option value="Bank & Cash Reconciliation">Bank & Cash Reconciliation</option>
                      <option value="Audit & Reporting">Audit & Reporting</option>
                      <option value="General Accounts">General Accounts</option>
                      {customTaskCategories.map((cat, idx) => (
                        <option key={idx} value={cat}>{cat} (Custom)</option>
                      ))}
                      <option value="__custom__" className="text-amber-600 dark:text-amber-400 font-extrabold">+ Add Custom Category...</option>
                    </select>
                  )}
                </div>
                <div>
                  <label className="block mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Priority Level</label>
                  {isTaskCustomPriority ? (
                    <div className="relative">
                      <input
                        type="text"
                        required
                        placeholder="Type custom priority..."
                        value={customTaskPriorityInput}
                        onChange={(e) => setCustomTaskPriorityInput(e.target.value)}
                        className={`w-full p-2.5 rounded-xl border focus:outline-none pr-8 font-bold ${
                          isLight ? 'bg-slate-50 border-amber-500 text-slate-900 focus:border-amber-600' : 'bg-[#21262d] border-amber-500 text-white focus:border-amber-400'
                        }`}
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setIsTaskCustomPriority(false);
                          setCustomTaskPriorityInput('');
                        }}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-rose-500"
                        title="Cancel custom priority"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <select
                      value={taskForm.priority}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setIsTaskCustomPriority(true);
                          setCustomTaskPriorityInput('');
                        } else {
                          setTaskForm({ ...taskForm, priority: e.target.value });
                        }
                      }}
                      className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High / Urgent</option>
                      {customTaskPriorities.map((cp, idx) => (
                        <option key={idx} value={cp}>{cp} (Custom)</option>
                      ))}
                      <option value="__custom__" className="text-amber-600 dark:text-amber-400 font-extrabold">+ Add Custom Priority...</option>
                    </select>
                  )}
                </div>
              </div>

              {/* Scheduled Date with Today & Tomorrow Quick Presets */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Scheduled Date
                  </label>
                  <div className={`inline-flex items-center p-0.5 rounded-lg border text-xs font-semibold ${
                    isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                  }`}>
                    <button
                      type="button"
                      onClick={() => {
                        const today = getTodayDateStr();
                        setTaskForm(prev => ({
                          ...prev,
                          task_date: today,
                          deadline_at: prev.deadline_at ? `${today}T${prev.deadline_at.split('T')[1] || '18:00'}` : `${today}T18:00`
                        }));
                      }}
                      className={`px-2.5 py-0.5 rounded-md text-[11px] transition-all font-semibold cursor-pointer ${
                        taskForm.task_date === getTodayDateStr()
                          ? (isLight ? 'bg-white text-amber-600 shadow-xs font-bold' : 'bg-[#2b303b] text-amber-400 shadow-xs font-bold')
                          : (isLight ? 'text-slate-500 hover:text-slate-800' : 'text-[#8b949e] hover:text-[#e6edf3]')
                      }`}
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const tomorrow = getTomorrowDateStr();
                        setTaskForm(prev => ({
                          ...prev,
                          task_date: tomorrow,
                          deadline_at: prev.deadline_at ? `${tomorrow}T${prev.deadline_at.split('T')[1] || '18:00'}` : `${tomorrow}T18:00`
                        }));
                      }}
                      className={`px-2.5 py-0.5 rounded-md text-[11px] transition-all font-semibold cursor-pointer ${
                        taskForm.task_date === getTomorrowDateStr()
                          ? (isLight ? 'bg-white text-amber-600 shadow-xs font-bold' : 'bg-[#2b303b] text-amber-400 shadow-xs font-bold')
                          : (isLight ? 'text-slate-500 hover:text-slate-800' : 'text-[#8b949e] hover:text-[#e6edf3]')
                      }`}
                    >
                      Tomorrow
                    </button>
                  </div>
                </div>
                <input
                  type="date"
                  value={taskForm.task_date}
                  onChange={(e) => {
                    const d = e.target.value;
                    setTaskForm(prev => ({
                      ...prev,
                      task_date: d,
                      deadline_at: d && prev.deadline_at ? `${d}T${prev.deadline_at.split('T')[1] || '18:00'}` : (d ? `${d}T18:00` : '')
                    }));
                  }}
                  className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                />
              </div>

              {/* Work Deadline (Date & Time) with Quick Presets */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Work Deadline (Date & Time) <span className="text-slate-400 font-normal lowercase">(optional)</span>
                  </label>
                  {taskForm.deadline_at ? (
                    <button
                      type="button"
                      onClick={() => setTaskForm(prev => ({ ...prev, deadline_at: '' }))}
                      className="text-[11px] text-rose-500 hover:text-rose-600 font-bold transition flex items-center space-x-1 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                      <span>Clear Deadline</span>
                    </button>
                  ) : (
                    <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                      No Deadline (ongoing)
                    </span>
                  )}
                </div>

                {/* Practical Presets */}
                <div className="flex items-center flex-wrap gap-1.5 mb-2">
                  <button
                    type="button"
                    onClick={() => {
                      const today = getTodayDateStr();
                      setTaskForm(prev => ({ ...prev, deadline_at: `${today}T13:30`, is_midday: true }));
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center space-x-1 cursor-pointer ${
                      taskForm.deadline_at === `${getTodayDateStr()}T13:30`
                        ? 'bg-amber-500 text-amber-950 border-amber-600 shadow-xs'
                        : (isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border-[#30363d]')
                    }`}
                    title="Mid-day Delivery (1:30 PM today)"
                  >
                    <Zap className="w-3 h-3 text-amber-500" />
                    <span>Today 1:30 PM (Mid-day)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const today = getTodayDateStr();
                      setTaskForm(prev => ({ ...prev, deadline_at: `${today}T18:00` }));
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center space-x-1 cursor-pointer ${
                      taskForm.deadline_at === `${getTodayDateStr()}T18:00`
                        ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
                        : (isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border-[#30363d]')
                    }`}
                    title="Standard Shift End Delivery (6:00 PM today)"
                  >
                    <Clock className="w-3 h-3 text-amber-500" />
                    <span>Today 6:00 PM (Shift End)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const tomorrow = getTomorrowDateStr();
                      setTaskForm(prev => ({ ...prev, deadline_at: `${tomorrow}T13:30` }));
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center space-x-1 cursor-pointer ${
                      taskForm.deadline_at === `${getTomorrowDateStr()}T13:30`
                        ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
                        : (isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border-[#30363d]')
                    }`}
                    title="Tomorrow Mid-day Delivery (1:30 PM)"
                  >
                    <Calendar className="w-3 h-3 text-emerald-500" />
                    <span>Tomorrow 1:30 PM</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const tomorrow = getTomorrowDateStr();
                      setTaskForm(prev => ({ ...prev, deadline_at: `${tomorrow}T18:00` }));
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center space-x-1 cursor-pointer ${
                      taskForm.deadline_at === `${getTomorrowDateStr()}T18:00`
                        ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
                        : (isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border-[#30363d]')
                    }`}
                    title="Tomorrow Shift End Delivery (6:00 PM)"
                  >
                    <Calendar className="w-3 h-3 text-emerald-500" />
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
                      setTaskForm(prev => ({
                        ...prev,
                        deadline_at: `${y}-${m}-${d}T${hh}:${mm}`,
                        is_midday: true
                      }));
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center space-x-1 cursor-pointer ${
                      isLight ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200' : 'bg-rose-950/40 hover:bg-rose-900/50 text-rose-300 border-rose-800/40'
                    }`}
                    title="2 Hours from now (Urgent Push)"
                  >
                    <Zap className="w-3 h-3 text-rose-500" />
                    <span>+2 Hrs (Urgent)</span>
                  </button>
                </div>

                <input
                  type="datetime-local"
                  value={taskForm.deadline_at}
                  onChange={(e) => setTaskForm(prev => ({ ...prev, deadline_at: e.target.value }))}
                  className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                />
                <p className="text-[11px] font-medium text-slate-400 mt-1">
                  Standard Shift: 9:00 AM – 6:00 PM. Choose a practical preset above or customize date & delivery time.
                </p>
              </div>

              {/* Mid-day Urgent Flag Checkbox */}
              <div>
                <label className={`flex items-center space-x-3 cursor-pointer p-3 rounded-xl border transition ${
                  isLight
                    ? 'bg-amber-50/70 border-amber-200 text-amber-950 hover:bg-amber-50'
                    : 'bg-[#1e1910] border-amber-800/40 text-amber-300 hover:bg-amber-950/40'
                }`}>
                  <input
                    type="checkbox"
                    checked={Boolean(taskForm.is_midday)}
                    onChange={(e) => setTaskForm(prev => ({ ...prev, is_midday: e.target.checked }))}
                    className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 border-slate-300 cursor-pointer"
                  />
                  <div>
                    <span className="text-xs font-black flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-amber-500" />
                      <span>Mid-Day Urgent Push</span>
                    </span>
                    <span className="text-[11px] font-medium block opacity-85 mt-0.5">
                      {isSreejaUser(currentUser) || taskAssignmentMode === 'self'
                        ? 'Flags this self task as high urgency in your daily workflow'
                        : 'Flags as urgent priority & alerts assigned staff member immediately'}
                    </span>
                  </div>
                </label>
              </div>

              <div>
                <label className="block mb-1 text-slate-400 uppercase">Notes / Details</label>
                <textarea
                  rows={2}
                  placeholder="Task notes or specific account voucher numbers..."
                  value={taskForm.description}
                  onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                  className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-200 dark:border-[#30363d]">
                <button
                  type="button"
                  onClick={() => setIsTaskModalOpen(false)}
                  className="px-4 py-2 rounded-xl border text-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl font-extrabold btn-premium-primary text-white shadow-md flex items-center space-x-1.5 active:scale-95 transition cursor-pointer"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>{isSreejaUser(currentUser) || taskAssignmentMode === 'self' ? 'Add Self Task' : 'Assign Task'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: NEW QUOTATION                                      */}
      {/* ========================================================= */}
      {isQuotationModalOpen && (
        <div 
          onClick={() => setIsQuotationModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop-overlay cursor-pointer animate-backdrop-fade"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg p-6 rounded-3xl border shadow-2xl space-y-4 cursor-default ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#30363d]">
              <h3 className="font-heading font-black text-base sm:text-lg flex items-center gap-2">
                <FileText className="w-5 h-5 text-amber-500" />
                <span>Record New Client Quotation</span>
              </h3>
              <button type="button" onClick={() => setIsQuotationModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateQuotation} className="space-y-4">
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Client Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Malabar Village"
                    value={quotationForm.client_name}
                    onChange={(e) => setQuotationForm({ ...quotationForm, client_name: e.target.value })}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400' : 'bg-[#21262d] border-[#30363d] text-white placeholder:text-slate-500'}`}
                  />
                </div>
                <div>
                  <label className="block mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Project Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 3D Pylon & Facade Board"
                    value={quotationForm.project_title}
                    onChange={(e) => setQuotationForm({ ...quotationForm, project_title: e.target.value })}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400' : 'bg-[#21262d] border-[#30363d] text-white placeholder:text-slate-500'}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Estimated Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    placeholder="0.00"
                    value={quotationForm.estimated_amount}
                    onChange={(e) => setQuotationForm({ ...quotationForm, estimated_amount: e.target.value })}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400' : 'bg-[#21262d] border-[#30363d] text-white placeholder:text-slate-500'}`}
                  />
                </div>
                <div>
                  <label className="block mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Department / Category *</label>

                  {isQuotationCustomDept ? (
                    <div className="relative">
                      <input
                        type="text"
                        required
                        placeholder="Type custom department / category..."
                        value={customQuotationDeptInput}
                        onChange={(e) => setCustomQuotationDeptInput(e.target.value)}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold pr-9 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition ${
                          isLight ? 'bg-slate-50 border-amber-500 text-slate-900' : 'bg-[#21262d] border-amber-500 text-white'
                        }`}
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setIsQuotationCustomDept(false);
                          setCustomQuotationDeptInput('');
                        }}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                        title="Cancel custom department"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <select
                      value={quotationForm.department}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setIsQuotationCustomDept(true);
                          setCustomQuotationDeptInput('');
                        } else {
                          setQuotationForm({ ...quotationForm, department: e.target.value });
                        }
                      }}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition cursor-pointer ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'}`}
                    >
                      <option value="Signage">Signage</option>
                      <option value="Interior & Exterior">Interior & Exterior</option>
                      <option value="Both">Both</option>
                      {customQuotationDepts.map((cat, idx) => (
                        <option key={idx} value={cat}>{cat} (Custom)</option>
                      ))}
                      <option value="__custom__" className="text-amber-600 dark:text-amber-400 font-extrabold">+ Add Custom Department...</option>
                    </select>
                  )}
                </div>
              </div>

              <div>
                <label className="block mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Scope of Work</label>
                <textarea
                  rows={2}
                  placeholder="Details of materials, specifications and estimated delivery"
                  value={quotationForm.scope_of_work}
                  onChange={(e) => setQuotationForm({ ...quotationForm, scope_of_work: e.target.value })}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition leading-relaxed ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400' : 'bg-[#21262d] border-[#30363d] text-white placeholder:text-slate-500'}`}
                />
              </div>

              <div className="flex items-center justify-end space-x-2.5 pt-3.5 border-t border-slate-200 dark:border-[#30363d]">
                <button
                  type="button"
                  onClick={() => setIsQuotationModalOpen(false)}
                  className={`px-4 py-2.5 rounded-xl border text-xs font-bold transition active:scale-95 cursor-pointer ${isLight ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700' : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-300'}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-xs font-extrabold btn-premium-primary text-white shadow-md shadow-amber-500/25 active:scale-95 transition cursor-pointer"
                >
                  Save Quotation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: 1-CLICK CONVERT QUOTATION TO WORK CONFIRMED        */}
      {/* ========================================================= */}
      {isConvertModalOpen && selectedQuoteForConvert && (
        <div 
          onClick={() => setIsConvertModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 modal-backdrop-overlay cursor-pointer animate-backdrop-fade"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md p-4 sm:p-6 rounded-2xl sm:rounded-3xl border shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto cursor-default ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <h3 className="font-heading font-black text-base flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-amber-500" />
              <span>Convert Quotation to Confirmed Work</span>
            </h3>

            <div className={`p-3 rounded-xl border text-xs space-y-1 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
            }`}>
              <div>Quote #: <strong>{selectedQuoteForConvert.quotation_no}</strong></div>
              <div>Client: <strong>{selectedQuoteForConvert.client_name}</strong></div>
              <div>Project: <strong>{selectedQuoteForConvert.project_title}</strong></div>
              <div>Total Contract Amount: <strong className="text-amber-600 dark:text-amber-400 font-mono">₹{selectedQuoteForConvert.estimated_amount}</strong></div>
            </div>

            <form onSubmit={handleConvertQuotation} className="space-y-3.5 text-xs font-bold">
              <div>
                <label className="block mb-1 text-slate-400 uppercase">Advance Payment Collected (₹)</label>
                <input
                  type="number"
                  placeholder="0.00"
                  value={convertForm.advance_received}
                  onChange={(e) => setConvertForm({ ...convertForm, advance_received: e.target.value })}
                  className={`w-full p-2.5 rounded-xl border focus:outline-none font-mono ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                />
              </div>

              <div>
                <label className="block mb-1 text-slate-400 uppercase">Assign Designer (Optional)</label>
                <select
                  value={convertForm.designer_assigned}
                  onChange={(e) => setConvertForm({ ...convertForm, designer_assigned: e.target.value })}
                  className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#21262d] border-[#30363d]'}`}
                >
                  <option value="">-- Select Designer --</option>
                  {designers.map(d => (
                    <option key={d.id} value={d.name}>{d.name} ({d.specialization})</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-200 dark:border-[#30363d]">
                <button
                  type="button"
                  onClick={() => setIsConvertModalOpen(false)}
                  className="px-4 py-2 rounded-xl border text-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-extrabold bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25"
                >
                  Convert & Confirm Work
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* WHATSAPP-STYLE GROUP INFO MODAL                           */}
      {/* ========================================================= */}
      {isGroupInfoOpen && (
        <div 
          onClick={() => { setIsGroupInfoOpen(false); setMemberFilterSearch(''); }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop-overlay cursor-pointer animate-backdrop-fade"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg rounded-3xl border shadow-2xl flex flex-col max-h-[85vh] overflow-hidden cursor-default ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            {/* Modal Top Header */}
            <div className={`p-4 border-b flex items-center justify-between ${
              isLight ? 'border-slate-200 bg-slate-50/70' : 'border-[#30363d] bg-[#21262d]/50'
            }`}>
              <div className="flex items-center space-x-2">
                <Info className="w-5 h-5 text-amber-500" />
                <h3 className="font-heading font-black text-sm">Group Info</h3>
              </div>
              <button
                type="button"
                onClick={() => { setIsGroupInfoOpen(false); setMemberFilterSearch(''); }}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Group Hero Card */}
            <div className="p-6 text-center border-b border-slate-200 dark:border-[#30363d] flex flex-col items-center">
              <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-amber-500 via-orange-500 to-amber-600 text-white flex items-center justify-center shadow-lg shadow-amber-500/25 mb-3">
                {currentChannel.key === 'accounts_team' && <Users className="w-10 h-10" />}
                {currentChannel.key === 'management' && <Building2 className="w-10 h-10" />}
                {currentChannel.key === 'front_office' && <Phone className="w-10 h-10" />}
              </div>
              <h2 className="text-base font-extrabold font-heading text-slate-900 dark:text-white">
                {currentChannel.name}
              </h2>
              <div className="mt-1 flex items-center space-x-2">
                <span className="text-xs text-slate-400">
                  Group &bull; {currentChannelMembers.length} participants
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                  {currentChannel.scope || 'Communication Channel'}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                {currentChannel.description}
              </p>
            </div>

            {/* Participants Section */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-slate-400">
                  {currentChannelMembers.length} Participants
                </span>
                <button
                  type="button"
                  onClick={() => { setIsGroupInfoOpen(false); setSelectedParticipantIds([]); setIsAddParticipantOpen(true); }}
                  className="text-xs font-bold text-amber-500 hover:text-amber-600 flex items-center space-x-1 cursor-pointer transition"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add Participant</span>
                </button>
              </div>

              {/* Member Search filter */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search participants..."
                  value={memberFilterSearch}
                  onChange={(e) => setMemberFilterSearch(e.target.value)}
                  className={`w-full pl-8 pr-3 py-1.5 rounded-xl text-xs font-medium border focus:outline-none transition ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                  }`}
                />
              </div>

              {/* Participant list */}
              <div className="space-y-1.5 mt-2">
                {currentChannelMembers
                  .filter(m => !memberFilterSearch.trim() ||
                    m.user_name?.toLowerCase().includes(memberFilterSearch.toLowerCase()) ||
                    m.user_role?.toLowerCase().includes(memberFilterSearch.toLowerCase()) ||
                    m.user_specialization?.toLowerCase().includes(memberFilterSearch.toLowerCase())
                  )
                  .map((member) => {
                    const isMe = Number(member.user_id) === Number(currentUser?.id);
                    const isAdmin = member.is_admin === 1;

                    return (
                      <div
                        key={member.id || member.user_id}
                        className={`p-2.5 rounded-2xl flex items-center justify-between transition ${
                          isLight ? 'hover:bg-slate-50 border border-slate-100' : 'hover:bg-[#21262d]/60 border border-[#30363d]/40'
                        }`}
                      >
                        <div className="flex items-center space-x-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-amber-500/20 to-orange-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center justify-center font-black text-xs shrink-0">
                            {member.user_name?.charAt(0) || 'U'}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center space-x-1.5">
                              <span className="text-xs font-extrabold truncate text-slate-900 dark:text-white">
                                {member.user_name}
                              </span>
                              {isMe && (
                                <span className="text-[10px] font-bold text-amber-500 bg-amber-500/10 px-1.5 py-0.2 rounded">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              {member.user_specialization || member.user_role || 'Staff Member'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center space-x-1.5 shrink-0">
                          {member.user_role === 'director' ? (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center space-x-1">
                              <Crown className="w-2.5 h-2.5 text-amber-500 fill-amber-500/30" />
                              <span>Managing Director</span>
                            </span>
                          ) : member.user_role === 'developer' ? (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 flex items-center space-x-1">
                              <Crown className="w-2.5 h-2.5 text-indigo-500 fill-indigo-500/30" />
                              <span>Developer</span>
                            </span>
                          ) : isAdmin ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center space-x-1">
                              <Crown className="w-2.5 h-2.5 text-amber-500" />
                              <span>Group Admin</span>
                            </span>
                          ) : null}

                          {/* Admin management toggle (Only if current user is group admin, developer, or director - NEVER for director/developer) */}
                          {!['director', 'developer'].includes(member.user_role) && (isCurrentChannelAdmin || ['developer', 'director'].includes(currentUser?.role)) && (
                            <button
                              type="button"
                              onClick={() => handleToggleAdminMember(member)}
                              className={`p-1.5 rounded-lg transition cursor-pointer text-[10px] font-bold flex items-center space-x-1 ${
                                isAdmin
                                  ? 'text-amber-600 hover:bg-amber-500/10'
                                  : 'text-slate-400 hover:text-amber-500 hover:bg-amber-500/10'
                              }`}
                              title={isAdmin ? `Dismiss ${member.user_name} as Admin` : `Make ${member.user_name} Group Admin`}
                            >
                              <Crown className={`w-3.5 h-3.5 ${isAdmin ? 'text-amber-500 fill-amber-500/20' : 'text-slate-400'}`} />
                            </button>
                          )}

                          {!isMe && (
                            <button
                              type="button"
                              onClick={() => {
                                const target = allCompanyUsers.find(u => Number(u.id) === Number(member.user_id)) || {
                                  id: member.user_id,
                                  name: member.user_name,
                                  role: member.user_role
                                };
                                setSelectedContact(target);
                                setCommMode('direct');
                                setIsGroupInfoOpen(false);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-500 hover:bg-amber-500/10 transition cursor-pointer"
                              title={`Direct Message ${member.user_name} (Personal Chat)`}
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Remove button (NEVER for Managing Director or Developer) */}
                          {!['director', 'developer'].includes(member.user_role) && (isMe || isCurrentChannelAdmin || ['developer', 'director'].includes(currentUser?.role)) && (
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(member)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition cursor-pointer"
                              title={isMe ? 'Leave Group' : `Remove ${member.user_name}`}
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* Footer */}
            <div className={`p-4 border-t flex items-center justify-between ${
              isLight ? 'border-slate-200 bg-slate-50' : 'border-[#30363d] bg-[#21262d]/40'
            }`}>
              {!['accounts_team', 'management', 'front_office'].includes(currentChannel.key) ? (
                <button
                  type="button"
                  onClick={() => handleDeleteGroup(currentChannel)}
                  className="px-3 py-2 rounded-xl text-xs font-bold text-rose-500 hover:bg-rose-500/10 border border-rose-500/25 transition cursor-pointer flex items-center space-x-1.5"
                  title="Delete this custom group"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Group</span>
                </button>
              ) : (
                <span className="text-[11px] text-slate-400 italic">Default system channel</span>
              )}
              <button
                type="button"
                onClick={() => { setIsGroupInfoOpen(false); setMemberFilterSearch(''); }}
                className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-[#30363d] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#21262d] transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* WHATSAPP-STYLE ADD PARTICIPANTS MODAL                     */}
      {/* ========================================================= */}
      {isAddParticipantOpen && (
        <div 
          onClick={() => { setIsAddParticipantOpen(false); setAddMemberSearch(''); setSelectedParticipantIds([]); }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop-overlay cursor-pointer animate-backdrop-fade"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg rounded-3xl border shadow-2xl flex flex-col max-h-[85vh] overflow-hidden cursor-default transition-all ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            {/* Modal Top Header */}
            <div className={`p-4 border-b flex items-center justify-between ${
              isLight ? 'border-slate-200 bg-slate-50/70' : 'border-[#30363d] bg-[#21262d]/50'
            }`}>
              <div>
                <h3 className="font-heading font-black text-sm flex items-center space-x-1.5">
                  <UserPlus className="w-4 h-4 text-amber-500" />
                  <span>Add Participants</span>
                </h3>
                <p className="text-[11px] text-slate-400">
                  Adding to: {currentChannel.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => { setIsAddParticipantOpen(false); setAddMemberSearch(''); setSelectedParticipantIds([]); }}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search Input & Select All Toolbar */}
            <div className="p-4 border-b border-slate-200 dark:border-[#30363d] space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Search colleague by name or role..."
                  value={addMemberSearch}
                  onChange={(e) => setAddMemberSearch(e.target.value)}
                  className={`w-full pl-9 pr-3 py-2 rounded-xl text-xs font-medium border focus:outline-none transition ${
                    isLight ? 'bg-slate-50 border-slate-200 focus:border-amber-500' : 'bg-[#21262d] border-[#30363d] focus:border-amber-500'
                  }`}
                  autoFocus
                />
              </div>

              {/* Selected Pills (WhatsApp style) */}
              {selectedParticipantIds.length > 0 && (
                <div className="pt-1">
                  <div className="flex items-center justify-between pb-1.5 text-[11px]">
                    <span className="font-extrabold text-amber-600 dark:text-amber-400">
                      {selectedParticipantIds.length} participant{selectedParticipantIds.length > 1 ? 's' : ''} selected
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedParticipantIds([])}
                      className="text-slate-400 hover:text-red-500 transition font-bold cursor-pointer"
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-h-24 scrollbar-thin">
                    {selectedParticipantIds.map(sId => {
                      const userObj = allCompanyUsers.find(u => Number(u.id) === Number(sId));
                      if (!userObj) return null;
                      return (
                        <span
                          key={sId}
                          className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-full text-[11px] font-bold bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 shrink-0"
                        >
                          <span className="w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center text-[9px] font-black">
                            {userObj.name?.charAt(0) || 'U'}
                          </span>
                          <span className="truncate max-w-[110px]">{userObj.name}</span>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleToggleSelectParticipant(sId); }}
                            className="text-amber-700/60 hover:text-amber-900 dark:text-amber-300/60 dark:hover:text-amber-100 p-0.5 rounded-full hover:bg-amber-500/20 transition cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Eligible Users List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {(() => {
                const eligibleUsers = allCompanyUsers
                  .filter(u => !currentChannelMembers.some(m => Number(m.user_id) === Number(u.id)))
                  .filter(u =>
                    !addMemberSearch.trim() ||
                    u.name?.toLowerCase().includes(addMemberSearch.toLowerCase()) ||
                    u.role?.toLowerCase().includes(addMemberSearch.toLowerCase()) ||
                    u.department?.toLowerCase().includes(addMemberSearch.toLowerCase()) ||
                    u.specialization?.toLowerCase().includes(addMemberSearch.toLowerCase())
                  );

                if (eligibleUsers.length === 0) {
                  return (
                    <div className="text-center py-8 text-xs text-slate-400 italic">
                      {addMemberSearch.trim()
                        ? 'No matching colleagues found.'
                        : 'All company colleagues are already members of this group!'}
                    </div>
                  );
                }

                const allEligibleSelected = eligibleUsers.length > 0 && eligibleUsers.every(u => selectedParticipantIds.includes(u.id));

                return (
                  <>
                    <div className="flex items-center justify-between pb-1 px-1">
                      <span className="text-[11px] font-bold text-slate-400">
                        {eligibleUsers.length} colleague{eligibleUsers.length > 1 ? 's' : ''} available
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectAllParticipants(eligibleUsers)}
                        className="text-[11px] font-extrabold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                      >
                        {allEligibleSelected ? 'Deselect All' : `Select All (${eligibleUsers.length})`}
                      </button>
                    </div>

                    {eligibleUsers.map((user) => {
                      const isSelected = selectedParticipantIds.includes(user.id);
                      const isAddingThis = addingSingleId === user.id;

                      return (
                        <div
                          key={user.id}
                          onClick={() => handleToggleSelectParticipant(user.id)}
                          className={`p-3 rounded-2xl flex items-center justify-between border transition cursor-pointer ${
                            isSelected
                              ? isLight
                                ? 'bg-amber-50/80 border-amber-300 ring-1 ring-amber-300/50'
                                : 'bg-amber-500/10 border-amber-500/40 ring-1 ring-amber-500/30'
                              : isLight
                                ? 'bg-slate-50/60 border-slate-200 hover:bg-slate-100'
                                : 'bg-[#21262d]/40 border-[#30363d] hover:bg-[#21262d]'
                          }`}
                        >
                          <div className="flex items-center space-x-3 min-w-0">
                            {/* Checkbox */}
                            <div className={`w-5 h-5 rounded-lg flex items-center justify-center transition shrink-0 ${
                              isSelected
                                ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-xs'
                                : 'border-2 border-slate-300 dark:border-slate-600 hover:border-amber-400'
                            }`}>
                              {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </div>

                            {/* Avatar */}
                            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-amber-500/20 to-orange-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center justify-center font-black text-xs shrink-0">
                              {user.name?.charAt(0) || 'U'}
                            </div>

                            {/* Name & Role */}
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold truncate text-slate-900 dark:text-white">
                                {user.name}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate">
                                {user.specialization || user.role}
                              </div>
                            </div>
                          </div>

                          {/* Quick single Add button */}
                          <div className="flex items-center space-x-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              disabled={isAddingThis || isAddingParticipants}
                              onClick={() => handleAddMember(user)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center space-x-1 transition active:scale-95 cursor-pointer ${
                                isSelected
                                  ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40 hover:bg-amber-500/30'
                                  : 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-sm shadow-amber-500/20 hover:opacity-90'
                              } disabled:opacity-50`}
                              title="Add directly to group"
                            >
                              {isAddingThis ? (
                                <>
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                  <span>Adding...</span>
                                </>
                              ) : (
                                <>
                                  <UserPlus className="w-3.5 h-3.5" />
                                  <span>Add</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </>
                );
              })()}
            </div>

            {/* Footer */}
            <div className={`p-4 border-t flex items-center justify-between ${
              isLight ? 'border-slate-200 bg-slate-50' : 'border-[#30363d] bg-[#21262d]/40'
            }`}>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate max-w-[200px]">
                {selectedParticipantIds.length > 0 ? (
                  <span className="font-bold text-amber-600 dark:text-amber-400">
                    {selectedParticipantIds.length} colleague{selectedParticipantIds.length > 1 ? 's' : ''} selected
                  </span>
                ) : (
                  <span>Select multiple or click Add directly</span>
                )}
              </div>

              <div className="flex items-center space-x-2 shrink-0">
                <button
                  type="button"
                  onClick={() => { setIsAddParticipantOpen(false); setAddMemberSearch(''); setSelectedParticipantIds([]); }}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-[#30363d] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#21262d] transition cursor-pointer"
                >
                  Close
                </button>

                {selectedParticipantIds.length > 0 && (
                  <button
                    type="button"
                    disabled={isAddingParticipants}
                    onClick={handleAddMultipleMembers}
                    className="px-4 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25 hover:opacity-95 active:scale-95 flex items-center space-x-1.5 transition cursor-pointer disabled:opacity-60"
                  >
                    {isAddingParticipants ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Adding ({selectedParticipantIds.length})...</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Add ({selectedParticipantIds.length}) Participants</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* WHATSAPP-STYLE START NEW PERSONAL CHAT MODAL              */}
      {/* ========================================================= */}
      {isNewPersonalChatOpen && (
        <div 
          onClick={() => { setIsNewPersonalChatOpen(false); setNewChatSearch(''); }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop-overlay cursor-pointer animate-backdrop-fade"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg rounded-3xl border shadow-2xl flex flex-col max-h-[85vh] overflow-hidden cursor-default ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            {/* Modal Top Header */}
            <div className={`p-4 border-b flex items-center justify-between ${
              isLight ? 'border-slate-200 bg-slate-50/70' : 'border-[#30363d] bg-[#21262d]/50'
            }`}>
              <div>
                <h3 className="font-heading font-black text-sm flex items-center space-x-2">
                  <MessageCircle className="w-4 h-4 text-amber-500" />
                  <span>Start Personal 1-on-1 Chat</span>
                </h3>
                <p className="text-[11px] text-slate-400">
                  Select any company colleague to message directly
                </p>
              </div>
              <button
                type="button"
                onClick={() => { setIsNewPersonalChatOpen(false); setNewChatSearch(''); }}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Colleague Search Input */}
            <div className="p-4 border-b border-slate-200 dark:border-[#30363d]">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Search colleague by name, department, or role..."
                  value={newChatSearch}
                  onChange={(e) => setNewChatSearch(e.target.value)}
                  className={`w-full pl-9 pr-3 py-2 rounded-xl text-xs font-medium border focus:outline-none transition ${
                    isLight ? 'bg-slate-50 border-slate-200 focus:border-amber-500' : 'bg-[#21262d] border-[#30363d] focus:border-amber-500'
                  }`}
                  autoFocus
                />
              </div>
            </div>

            {/* Colleagues List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {(() => {
                const myId = Number(currentUser?.id);
                const candidates = allCompanyUsers
                  .filter(u => Number(u.id) !== myId)
                  .filter(u =>
                    !newChatSearch.trim() ||
                    u.name?.toLowerCase().includes(newChatSearch.toLowerCase()) ||
                    u.role?.toLowerCase().includes(newChatSearch.toLowerCase()) ||
                    u.department?.toLowerCase().includes(newChatSearch.toLowerCase()) ||
                    u.specialization?.toLowerCase().includes(newChatSearch.toLowerCase())
                  );

                if (candidates.length === 0) {
                  return (
                    <div className="text-center py-8 text-xs text-slate-400 italic">
                      No matching colleagues found.
                    </div>
                  );
                }

                return candidates.map((user) => (
                  <div
                    key={user.id}
                    className={`p-3 rounded-2xl flex items-center justify-between border transition ${
                      isLight ? 'bg-slate-50/60 border-slate-200 hover:bg-slate-100' : 'bg-[#21262d]/40 border-[#30363d] hover:bg-[#21262d]'
                    }`}
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className="relative shrink-0">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500/20 to-orange-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center justify-center font-black text-xs">
                          {user.name?.charAt(0) || 'U'}
                        </div>
                        <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 border-2 border-white dark:border-[#161b22] rounded-full" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate text-slate-900 dark:text-white">
                          {user.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate flex items-center space-x-1.5">
                          <span className="px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold">
                            {getUserRoleBadge(user)}
                          </span>
                          {user.department && (
                            <span className="text-slate-400">&bull; {user.department}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedContact(user);
                        setCommMode('direct');
                        setIsNewPersonalChatOpen(false);
                        setNewChatSearch('');
                      }}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-sm shadow-amber-500/20 hover:opacity-90 flex items-center space-x-1.5 transition active:scale-95 shrink-0 cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Chat</span>
                    </button>
                  </div>
                ));
              })()}
            </div>

            {/* Footer */}
            <div className={`p-4 border-t flex justify-end ${
              isLight ? 'border-slate-200 bg-slate-50' : 'border-[#30363d] bg-[#21262d]/40'
            }`}>
              <button
                type="button"
                onClick={() => { setIsNewPersonalChatOpen(false); setNewChatSearch(''); }}
                className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-[#30363d] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#21262d] transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* CREATE NEW GROUP CHANNEL MODAL                            */}
      {/* ========================================================= */}
      {isCreateGroupOpen && (
        <div 
          onClick={() => setIsCreateGroupOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop-overlay cursor-pointer animate-backdrop-fade"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg rounded-3xl border shadow-2xl flex flex-col max-h-[90vh] overflow-hidden cursor-default ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            {/* Modal Header */}
            <div className={`p-4 border-b flex items-center justify-between ${
              isLight ? 'border-slate-200 bg-slate-50/70' : 'border-[#30363d] bg-[#21262d]/50'
            }`}>
              <div>
                <h3 className="font-heading font-black text-sm flex items-center space-x-2">
                  <Users className="w-4 h-4 text-amber-500" />
                  <span>Create New Group Channel</span>
                </h3>
                <p className="text-[11px] text-slate-400">
                  Establish a collaborative team space for communications & operations
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateGroupOpen(false)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body Form */}
            <form onSubmit={handleCreateGroupSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Group Name & Short Tag */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Group Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Audit & Taxation Committee"
                    value={createGroupForm.name}
                    onChange={(e) => setCreateGroupForm(prev => ({ ...prev, name: e.target.value }))}
                    className={`w-full px-3.5 py-2 rounded-xl text-xs font-medium border focus:outline-none focus:ring-2 focus:ring-amber-500/30 ${
                      isLight ? 'bg-white border-slate-300 text-slate-800' : 'bg-[#21262d] border-[#30363d] text-white'
                    }`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Short Tag
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Audit Team"
                    value={createGroupForm.short_name}
                    onChange={(e) => setCreateGroupForm(prev => ({ ...prev, short_name: e.target.value }))}
                    className={`w-full px-3.5 py-2 rounded-xl text-xs font-medium border focus:outline-none focus:ring-2 focus:ring-amber-500/30 ${
                      isLight ? 'bg-white border-slate-300 text-slate-800' : 'bg-[#21262d] border-[#30363d] text-white'
                    }`}
                  />
                </div>
              </div>

              {/* Scope / Purpose */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Scope / Category
                </label>
                <select
                  value={createGroupForm.scope}
                  onChange={(e) => setCreateGroupForm(prev => ({ ...prev, scope: e.target.value }))}
                  className={`w-full px-3.5 py-2 rounded-xl text-xs font-medium border focus:outline-none focus:ring-2 focus:ring-amber-500/30 ${
                    isLight ? 'bg-white border-slate-300 text-slate-800' : 'bg-[#21262d] border-[#30363d] text-white'
                  }`}
                >
                  <option value="Accounts & Operations">Accounts & Operations</option>
                  <option value="Billing & Invoicing">Billing & Invoicing</option>
                  <option value="Vendor & Procurement">Vendor & Procurement</option>
                  <option value="Leadership & Strategy">Leadership & Strategy</option>
                  <option value="Audit & Compliance">Audit & Compliance</option>
                  <option value="General Discussion">General Discussion</option>
                </select>
              </div>

              {/* Description */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Description / Topic
                </label>
                <textarea
                  rows={2}
                  placeholder="What is the objective of this channel?"
                  value={createGroupForm.description}
                  onChange={(e) => setCreateGroupForm(prev => ({ ...prev, description: e.target.value }))}
                  className={`w-full px-3.5 py-2 rounded-xl text-xs font-medium border focus:outline-none focus:ring-2 focus:ring-amber-500/30 ${
                    isLight ? 'bg-white border-slate-300 text-slate-800' : 'bg-[#21262d] border-[#30363d] text-white'
                  }`}
                />
              </div>

              {/* Members Selection */}
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#30363d]">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Select Initial Members ({(createGroupForm.members || []).length} selected)
                  </label>
                  <span className="text-[10px] text-amber-500 font-bold">Non-designers eligible</span>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search colleagues..."
                    value={createGroupMemberSearch}
                    onChange={(e) => setCreateGroupMemberSearch(e.target.value)}
                    className={`w-full pl-9 pr-3 py-1.5 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-amber-500/30 ${
                      isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-[#21262d]/60 border-[#30363d] text-white'
                    }`}
                  />
                </div>

                <div className={`max-h-48 overflow-y-auto space-y-1 rounded-xl p-2 border ${
                  isLight ? 'bg-slate-50/50 border-slate-200' : 'bg-[#21262d]/30 border-[#30363d]'
                }`}>
                  {(() => {
                    const eligible = (allCompanyUsers || [])
                      .filter(u => {
                        const r = (u.role || '').toLowerCase();
                        return !r.includes('designer') && !r.includes('graphic');
                      })
                      .filter(u => {
                        if (!createGroupMemberSearch.trim()) return true;
                        const q = createGroupMemberSearch.toLowerCase();
                        return (u.name || '').toLowerCase().includes(q) || (u.role || '').toLowerCase().includes(q);
                      });

                    if (eligible.length === 0) {
                      return <p className="text-center text-xs text-slate-400 py-3">No eligible members found</p>;
                    }

                    return eligible.map(user => {
                      const isSelected = (createGroupForm.members || []).includes(Number(user.id));
                      const isMe = Number(user.id) === Number(currentUser?.id);

                      return (
                        <label
                          key={user.id}
                          className={`flex items-center justify-between p-2 rounded-xl transition cursor-pointer text-xs ${
                            isSelected
                              ? 'bg-amber-500/10 border border-amber-500/25'
                              : isLight ? 'hover:bg-slate-100' : 'hover:bg-[#21262d]'
                          }`}
                        >
                          <div className="flex items-center space-x-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              disabled={isMe}
                              onChange={(e) => {
                                const uid = Number(user.id);
                                if (e.target.checked) {
                                  setCreateGroupForm(prev => ({
                                    ...prev,
                                    members: [...(prev.members || []), uid]
                                  }));
                                } else {
                                  setCreateGroupForm(prev => ({
                                    ...prev,
                                    members: (prev.members || []).filter(id => id !== uid)
                                  }));
                                }
                              }}
                              className="rounded text-amber-500 focus:ring-amber-500 cursor-pointer"
                            />
                            <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center font-bold text-[10px] shrink-0">
                              {(user.name || '?')[0].toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <span className="font-semibold block truncate">
                                {user.name} {isMe && <span className="text-[10px] text-amber-500 font-bold">(You)</span>}
                              </span>
                              <span className="text-[10px] text-slate-400 block truncate">
                                {getUserRoleBadge(user)}
                              </span>
                            </div>
                          </div>
                        </label>
                      );
                    });
                  })()}
                </div>
              </div>

              {/* Submit / Cancel Buttons */}
              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-200 dark:border-[#30363d]">
                <button
                  type="button"
                  onClick={() => setIsCreateGroupOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-[#30363d] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#21262d] transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/20 hover:opacity-95 transition flex items-center space-x-1.5 cursor-pointer active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Group</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: COLLEAGUE PROFILE POPUP                            */}
      {/* ========================================================= */}
      {selectedUserForProfile && (
        <div 
          onClick={() => setSelectedUserForProfile(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop-overlay cursor-pointer animate-backdrop-fade"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-3xl border shadow-2xl overflow-hidden cursor-default ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div className={`p-4 border-b flex items-center justify-between ${
              isLight ? 'border-slate-200 bg-slate-50/70' : 'border-[#30363d] bg-[#21262d]/50'
            }`}>
              <h3 className="font-heading font-black text-sm flex items-center space-x-1.5">
                <User className="w-4 h-4 text-amber-500" />
                <span>Colleague Details</span>
              </h3>
              <button
                type="button"
                onClick={() => setSelectedUserForProfile(null)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 text-center space-y-4">
              <div className="w-20 h-20 rounded-full mx-auto bg-gradient-to-tr from-amber-500 via-orange-500 to-amber-600 text-white flex items-center justify-center font-heading font-black text-2xl shadow-lg shadow-amber-500/25">
                {selectedUserForProfile.name?.charAt(0) || 'U'}
              </div>

              <div>
                <h2 className="font-heading font-black text-lg text-slate-900 dark:text-white">
                  {selectedUserForProfile.name}
                </h2>
                <div className="mt-1 flex items-center justify-center space-x-2">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                    {getUserRoleBadge(selectedUserForProfile)}
                  </span>
                </div>
                {selectedUserForProfile.department && (
                  <p className="text-xs text-slate-400 mt-1 font-medium">
                    Department: {selectedUserForProfile.department}
                  </p>
                )}
              </div>

              <div className={`p-3 rounded-2xl border text-xs text-left space-y-2 ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d]/50 border-[#30363d]'
              }`}>
                <div className="flex items-center justify-between text-slate-500">
                  <span>Chat Privacy</span>
                  <span className="font-bold text-emerald-500 flex items-center space-x-1">
                    <Lock className="w-3 h-3" />
                    <span>Direct 1-on-1</span>
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-500">
                  <span>Status</span>
                  <span className="font-bold text-slate-700 dark:text-slate-300">Active Member</span>
                </div>
              </div>

              <div className="flex items-center space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedContact(selectedUserForProfile);
                    setCommMode('direct');
                    setSelectedUserForProfile(null);
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl text-xs font-extrabold bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25 flex items-center justify-center space-x-1.5 cursor-pointer hover:opacity-95 transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Send Direct Message</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: WORK CONFIRMED PROJECT FOLDER ORGANIZER            */}
      {selectedFolderWork && (() => {
        const folderFiles = mergeUniqueFiles(selectedFolderWork.files || []);
        const designFiles = folderFiles.filter(f => f.category === 'design');
        const quoteFiles = folderFiles.filter(f => f.category === 'quotation');
        const billFiles = folderFiles.filter(f => f.category === 'bill');
        const otherFiles = folderFiles.filter(f => f.category === 'other');
        const jobCardFiles = folderFiles.filter(f => f.category === 'job_card');
        const billsList = Array.isArray(selectedFolderWork.bills) ? selectedFolderWork.bills : [];

        return (
          <div 
            onClick={() => {
              setSelectedFolderWork(null);
              setIsFolderAddingBill(false);
              setIsFolderEditingProject(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 modal-backdrop-overlay cursor-pointer animate-backdrop-fade"
          >
            <div 
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-6xl rounded-2xl sm:rounded-3xl border-2 shadow-2xl flex flex-col max-h-[95vh] sm:max-h-[92vh] overflow-hidden relative cursor-default ${
              isLight ? 'bg-white border-amber-300' : 'bg-[#161b22] border-amber-500/40'
            }`}>
              {/* Pinned Top-Right Close Button */}
              <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFolderWork(null);
                    setIsFolderAddingBill(false);
                    setIsFolderEditingProject(false);
                  }}
                  className={`p-2 rounded-xl sm:rounded-2xl border transition cursor-pointer active:scale-95 shadow-2xs ${
                    isLight
                      ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-500 hover:text-slate-900 shadow-2xs'
                      : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-400 hover:text-white'
                  }`}
                  title="Close Project Folder"
                >
                  <X className="w-5 h-5 stroke-[2.5]" />
                </button>
              </div>

              {/* Folder Header Bar */}
              <div className={`p-3.5 sm:p-5 pr-14 sm:pr-16 md:pr-20 border-b flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 relative ${
                isLight
                  ? 'bg-gradient-to-r from-amber-500/10 via-amber-100/40 to-orange-500/10 border-amber-200'
                  : 'bg-gradient-to-r from-[#21262d] via-[#1c2128] to-[#21262d] border-[#30363d]'
              }`}>
                <div className="flex items-start space-x-3 sm:space-x-3.5 min-w-0">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-lg shadow-amber-500/25 shrink-0 mt-0.5">
                    <FolderOpen className="w-5 h-5 sm:w-6 sm:h-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className="px-2 py-0.5 rounded-md text-[9px] sm:text-[10px] font-black uppercase tracking-wider bg-amber-500 text-slate-950 font-mono shrink-0">
                        {selectedFolderWork.project_category} FOLDER
                      </span>
                      <span className="text-[11px] sm:text-xs font-mono font-bold text-slate-400 shrink-0">
                        Quote #{selectedFolderWork.confirmed_quotation_no || `PRJ-${selectedFolderWork.id}`}
                      </span>
                      {selectedFolderWork.job_card_no && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-mono font-black bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30 shrink-0">
                          JC #{selectedFolderWork.job_card_no}
                        </span>
                      )}
                      <span className={`px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-wider border shrink-0 ${
                        selectedFolderWork.billing_status === 'fully_paid'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                          : selectedFolderWork.billing_status === 'partially_billed' || selectedFolderWork.billing_status === 'advance_paid'
                          ? 'bg-amber-500/15 text-amber-600 border-amber-500/30'
                          : 'bg-rose-500/15 text-rose-600 border-rose-500/30'
                      }`}>
                        {selectedFolderWork.billing_status.replace('_', ' ')}
                      </span>
                    </div>
                    <h2 className="text-base sm:text-lg md:text-xl font-heading font-black text-slate-900 dark:text-white mt-1 break-words">
                      {selectedFolderWork.project_name}
                    </h2>
                    <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5 sm:gap-2 mt-0.5">
                      <span>Client: <strong className="text-slate-700 dark:text-slate-200">{selectedFolderWork.client_name}</strong></span>
                      {selectedFolderWork.client_phone && <span>&bull; {selectedFolderWork.client_phone}</span>}
                      {selectedFolderWork.designer_assigned && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                          {selectedFolderWork.designer_assigned}
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                {/* Top Financial Pill */}
                <div className="flex items-center shrink-0">
                  <div className={`px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl sm:rounded-2xl border text-left md:text-right font-mono w-full sm:w-auto ${
                    isLight ? 'bg-white/80 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                  }`}>
                    <div className="text-[9px] sm:text-[10px] uppercase font-bold text-slate-400">Total Contract Value</div>
                    <div className="text-xs sm:text-sm font-black text-amber-600 dark:text-amber-400">
                      ₹{Number(selectedFolderWork.quotation_amount || 0).toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>

              {/* Inside Folder Tab Bar */}
              <div className={`px-2 sm:px-4 pt-2 sm:pt-2.5 border-b flex items-center space-x-1 sm:space-x-1.5 overflow-x-auto scrollbar-thin shrink-0 ${
                isLight ? 'bg-slate-50/70 border-slate-200' : 'bg-[#161b22]/70 border-[#30363d]'
              }`}>
                {[
                  {
                    key: 'overview',
                    label: 'Project Overview',
                    icon: Info,
                    count: null
                  },
                  {
                    key: 'job_card',
                    label: 'Job Card',
                    icon: Tag,
                    count: jobCardFiles.length
                  },
                  {
                    key: 'design',
                    label: 'Confirmed Design',
                    icon: Folder,
                    count: designFiles.length
                  },
                  {
                    key: 'quotation',
                    label: 'Confirmed Quotation',
                    icon: FileText,
                    count: quoteFiles.length
                  },
                  {
                    key: 'bill',
                    label: 'Bill Details & Invoices',
                    icon: Receipt,
                    count: billsList.length + billFiles.length
                  },
                  {
                    key: 'other',
                    label: 'Other Details & Docs',
                    icon: Paperclip,
                    count: otherFiles.length
                  }
                ].map((tab) => {
                  const IconComponent = tab.icon;
                  const isActive = folderActiveTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setFolderActiveTab(tab.key)}
                      className={`px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-1 sm:space-x-1.5 shrink-0 whitespace-nowrap cursor-pointer ios-btn-spring select-none ${
                        isActive
                          ? (isLight 
                              ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black' 
                              : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md')
                          : isLight
                          ? 'text-slate-600 hover:text-slate-950 hover:bg-white/80 font-medium'
                          : 'text-slate-400 hover:text-white hover:bg-white/5 font-medium'
                      }`}
                    >
                      <IconComponent className="w-3.5 h-3.5 shrink-0" />
                      <span>{tab.label}</span>
                      {tab.count !== null && (
                        <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                          isActive
                            ? (isLight ? 'bg-slate-200/80 text-slate-900' : 'bg-white/20 text-white')
                            : isLight ? 'bg-slate-200/80 text-slate-700' : 'bg-[#21262d] text-slate-300'
                        }`}>
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

            {/* Folder Body Content (Scrollable) */}
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6 space-y-4 sm:space-y-6">

              {/* ========================================================= */}
              {/* TAB 0: JOB CARD & WORK ORDER                              */}
              {/* ========================================================= */}
              {folderActiveTab === 'job_card' && (
                <div className="space-y-4 sm:space-y-6">
                  {/* Job Card Spec & Number Form Card */}
                  <div className={`p-4 sm:p-5 rounded-2xl sm:rounded-3xl border ${
                    isLight ? 'bg-amber-50/50 border-amber-200' : 'bg-[#21262d]/60 border-amber-500/20'
                  }`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-3 border-b border-amber-200/60 dark:border-amber-500/20">
                      <div className="flex items-center space-x-2">
                        <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                          <Tag className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                            Job Card & Work Order Information
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Assign unique Job Card ID, issue date, and production instructions
                          </p>
                        </div>
                      </div>
                      {selectedFolderWork.job_card_no && (
                        <span className="self-start sm:self-auto px-3 py-1 rounded-full text-xs font-mono font-black bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30">
                          Active JC #{selectedFolderWork.job_card_no}
                        </span>
                      )}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSaveJobCardInfo(selectedFolderWork.id, jobCardForm.no, jobCardForm.date, jobCardForm.notes);
                      }}
                      className="space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                            Job Card Number *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. JC-2026-095"
                            value={jobCardForm.no}
                            onChange={(e) => setJobCardForm(p => ({ ...p, no: e.target.value }))}
                            className={`w-full p-2.5 rounded-xl border text-xs font-mono font-bold tracking-wider ${
                              isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
                            }`}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                            Job Card Date
                          </label>
                          <input
                            type="date"
                            value={jobCardForm.date}
                            onChange={(e) => setJobCardForm(p => ({ ...p, date: e.target.value }))}
                            className={`w-full p-2.5 rounded-xl border text-xs font-bold ${
                              isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
                            }`}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                          Production & Workshop Instructions / Notes
                        </label>
                        <textarea
                          rows={2}
                          placeholder="Special fabrication, printing, finishing, or installation instructions..."
                          value={jobCardForm.notes}
                          onChange={(e) => setJobCardForm(p => ({ ...p, notes: e.target.value }))}
                          className={`w-full p-2.5 rounded-xl border text-xs font-medium ${
                            isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
                          }`}
                        />
                      </div>

                      <div className="flex justify-end pt-1">
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 hover:opacity-95 shadow-md shadow-amber-500/20 transition flex items-center space-x-1.5 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save Job Card Details</span>
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* Upload Job Card File Dropzone */}
                  <div className={`p-4 sm:p-6 rounded-2xl sm:rounded-3xl border-2 border-dashed transition ${
                    isLight ? 'bg-slate-50/70 border-slate-300 hover:border-amber-500' : 'bg-[#21262d]/40 border-[#30363d] hover:border-amber-500/60'
                  }`}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                        handleFolderFileUpload(selectedFolderWork.id, 'job_card', e.dataTransfer.files);
                      }
                    }}
                  >
                    <div className="text-center space-y-2">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500/20 to-orange-500/20 text-amber-500 mx-auto flex items-center justify-center">
                        <UploadCloud className="w-6 h-6" />
                      </div>
                      <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                        Upload Official Job Card Document
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
                        Upload scanned job cards, signed workshop orders, CAD cutting sheets, or PDF production cards.
                      </p>

                      <label className="inline-flex items-center justify-center space-x-2 px-5 py-2.5 rounded-xl font-extrabold text-xs bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25 cursor-pointer hover:opacity-95 active:scale-95 transition">
                        <Upload className="w-4 h-4" />
                        <span>{folderUploading ? 'Uploading...' : 'Browse & Upload Job Card Document'}</span>
                        <input
                          type="file"
                          multiple
                          accept=".pdf,.png,.jpg,.jpeg,.webp,.svg,.xlsx,.xls,.docx,.doc,.txt,.zip"
                          disabled={folderUploading}
                          onChange={(e) => {
                            if (e.target.files && e.target.files.length > 0) {
                              handleFolderFileUpload(selectedFolderWork.id, 'job_card', e.target.files);
                              e.target.value = '';
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Uploaded Job Card Files List */}
                  <div className="space-y-3">
                    <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                      <FileCheck className="w-4 h-4 text-amber-500" />
                      <span>Uploaded Job Card Documents ({jobCardFiles.length})</span>
                    </h4>

                    {jobCardFiles.length === 0 ? (
                      <div className={`p-8 text-center rounded-2xl border border-dashed text-xs text-slate-400 ${
                        isLight ? 'border-slate-200' : 'border-[#30363d]'
                      }`}>
                        No job card documents uploaded yet. Use the upload box above to attach the signed job card scan.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {jobCardFiles.map((file) => {
                          const badge = getFileBadge(file.original_name);
                          return (
                            <div
                              key={file.id}
                              className={`p-3.5 rounded-2xl border flex flex-col justify-between transition hover:shadow-md ${
                                isLight ? 'bg-white border-slate-200' : 'bg-[#21262d]/60 border-[#30363d]'
                              }`}
                            >
                              <div className="flex items-start space-x-3">
                                <div
                                  onClick={() => badge.canPreview && setPreviewFile(file)}
                                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border overflow-hidden ${
                                    badge.canPreview ? 'cursor-pointer hover:opacity-90' : ''
                                  } ${
                                    badge.isImage
                                      ? 'border-purple-500/30'
                                      : badge.isPdf
                                      ? 'bg-rose-500/10 border-rose-500/20 text-rose-500'
                                      : badge.isExcel
                                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500'
                                      : badge.isWord
                                      ? 'bg-blue-500/10 border-blue-500/20 text-blue-500'
                                      : 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400'
                                  }`}
                                  title={badge.canPreview ? 'Click to preview' : file.original_name}
                                >
                                  {badge.isImage ? (
                                    <img src={file.file_url} alt={file.original_name} className="w-full h-full object-cover" />
                                  ) : badge.isPdf ? (
                                    <FileText className="w-5 h-5 text-rose-500" />
                                  ) : badge.isExcel ? (
                                    <FileSpreadsheet className="w-5 h-5 text-emerald-500" />
                                  ) : badge.isWord ? (
                                    <FileText className="w-5 h-5 text-blue-500" />
                                  ) : (
                                    <File className="w-5 h-5" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center space-x-1.5">
                                    <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-black uppercase border ${badge.color}`}>
                                      {badge.label}
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-mono">
                                      {formatFileSize(file.file_size)}
                                    </span>
                                  </div>
                                  <h5
                                    onClick={() => badge.canPreview && setPreviewFile(file)}
                                    className={`font-extrabold text-xs truncate mt-1 text-slate-900 dark:text-white ${
                                      badge.canPreview ? 'cursor-pointer hover:text-amber-600 dark:hover:text-amber-400 transition' : ''
                                    }`}
                                    title={file.original_name}
                                  >
                                    {file.original_name}
                                  </h5>
                                  <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1 font-mono">
                                    <span>By {file.uploaded_by_name || 'Staff'}</span>
                                    <span>&bull;</span>
                                    <span>{new Date(file.created_at).toLocaleDateString()}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center justify-end space-x-2 pt-3 mt-3 border-t border-slate-100 dark:border-[#30363d]/60">
                                {badge.canPreview && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewFile(file)}
                                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center space-x-1 cursor-pointer ${
                                      isLight ? 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700' : 'bg-[#161b22] hover:bg-[#282f37] border-[#30363d] text-slate-200'
                                    }`}
                                  >
                                    <Eye className="w-3.5 h-3.5 text-amber-500" />
                                    <span>Preview</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => promptRenameFolderFile(file)}
                                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center space-x-1 cursor-pointer ${
                                    isLight ? 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700' : 'bg-[#161b22] hover:bg-[#282f37] border-[#30363d] text-slate-200'
                                  }`}
                                  title="Rename file"
                                >
                                  <Edit3 className="w-3.5 h-3.5 text-blue-500" />
                                  <span>Rename</span>
                                </button>

                                <a
                                  href={`/api/accounts/work-confirmed/files/${file.id}/download`}
                                  download={file.original_name}
                                  className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500 hover:text-slate-950 transition border border-amber-500/20 flex items-center space-x-1"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Download</span>
                                </a>

                                <button
                                  type="button"
                                  onClick={() => promptDeleteFolderFile(selectedFolderWork.id, file)}
                                  className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition"
                                  title="Delete file"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ========================================================= */}
              {/* TAB 1: CONFIRMED DESIGN                                   */}
              {/* ========================================================= */}
              {folderActiveTab === 'design' && (
                <div className="space-y-4 sm:space-y-6">
                  {/* Design Specs Banner */}
                  <div className={`p-3.5 sm:p-4 rounded-2xl border text-xs space-y-2 ${
                    isLight ? 'bg-amber-50/50 border-amber-200/80' : 'bg-[#21262d]/50 border-amber-500/20'
                  }`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="font-extrabold uppercase text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                        <Folder className="w-4 h-4 shrink-0" />
                        <span>Confirmed Design Specifications & Scope</span>
                      </span>
                      {selectedFolderWork.designer_assigned && (
                        <span className="self-start sm:self-auto px-2.5 py-1 rounded-xl text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                          Assigned Designer: <strong>{selectedFolderWork.designer_assigned}</strong>
                        </span>
                      )}
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                      {selectedFolderWork.confirmed_design_info || 'No explicit design specifications entered yet. Upload the final confirmed drawing layouts, PDF documents, vector artworks, or high-res presentation renders below.'}
                    </p>
                  </div>

                  {/* Upload Design Files Dropzone (Optimized Lightweight Formats) */}
                  <div className={`p-4 sm:p-6 rounded-2xl sm:rounded-3xl border-2 border-dashed transition ${
                    isLight ? 'bg-slate-50/70 border-slate-300 hover:border-amber-500' : 'bg-[#21262d]/40 border-[#30363d] hover:border-amber-500/60'
                  }`}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                        handleFolderFileUpload(selectedFolderWork.id, 'design', e.dataTransfer.files);
                      }
                    }}
                  >
                    <div className="text-center space-y-2">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500/20 to-orange-500/20 text-amber-500 mx-auto flex items-center justify-center">
                        <UploadCloud className="w-6 h-6" />
                      </div>
                      <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                        Upload Confirmed Design Files
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
                        <strong>Supported formats:</strong> PDF documents, high-resolution renders & images (.png, .jpg, .webp), web vectors (.svg), documents (.xlsx, .docx), and ZIP archives.
                      </p>

                      <label className="inline-flex items-center justify-center space-x-2 px-5 py-2.5 rounded-xl font-extrabold text-xs bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25 cursor-pointer hover:opacity-95 active:scale-95 transition">
                        <Upload className="w-4 h-4" />
                        <span>{folderUploading ? 'Uploading...' : 'Browse & Upload Design Files'}</span>
                        <input
                          type="file"
                          multiple
                          accept=".pdf,.png,.jpg,.jpeg,.webp,.svg,.xlsx,.xls,.docx,.doc,.txt,.zip"
                          disabled={folderUploading}
                          onChange={(e) => {
                            if (e.target.files && e.target.files.length > 0) {
                              handleFolderFileUpload(selectedFolderWork.id, 'design', e.target.files);
                              e.target.value = '';
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Uploaded Design Files List */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                        <FileCheck className="w-4 h-4 text-amber-500" />
                        <span>Confirmed Design Files ({designFiles.length})</span>
                      </h4>
                    </div>

                    {designFiles.length === 0 ? (
                      <div className={`p-8 text-center rounded-2xl border border-dashed text-xs text-slate-400 ${
                        isLight ? 'border-slate-200' : 'border-[#30363d]'
                      }`}>
                        No design files uploaded to this folder yet. Use the upload box above to add drawings.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {designFiles.map((file) => {
                          const badge = getFileBadge(file.original_name);
                          return (
                            <div
                              key={file.id}
                              className={`p-3.5 rounded-2xl border flex flex-col justify-between transition hover:shadow-md ${
                                isLight ? 'bg-white border-slate-200' : 'bg-[#21262d]/60 border-[#30363d]'
                              }`}
                            >
                              <div className="flex items-start space-x-3">
                                <div
                                  onClick={() => badge.canPreview && setPreviewFile(file)}
                                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border overflow-hidden ${
                                    badge.canPreview ? 'cursor-pointer hover:opacity-90' : ''
                                  } ${
                                    badge.isImage
                                      ? 'border-purple-500/30'
                                      : badge.isPdf
                                      ? 'bg-rose-500/10 border-rose-500/20 text-rose-500'
                                      : badge.isExcel
                                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500'
                                      : badge.isWord
                                      ? 'bg-blue-500/10 border-blue-500/20 text-blue-500'
                                      : 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400'
                                  }`}
                                  title={badge.canPreview ? 'Click to preview' : file.original_name}
                                >
                                  {badge.isImage ? (
                                    <img src={file.file_url} alt={file.original_name} className="w-full h-full object-cover" />
                                  ) : badge.isPdf ? (
                                    <FileText className="w-5 h-5 text-rose-500" />
                                  ) : badge.isExcel ? (
                                    <FileSpreadsheet className="w-5 h-5 text-emerald-500" />
                                  ) : badge.isWord ? (
                                    <FileText className="w-5 h-5 text-blue-500" />
                                  ) : (
                                    <File className="w-5 h-5" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center space-x-1.5">
                                    <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-black uppercase border ${badge.color}`}>
                                      {badge.label}
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-mono">
                                      {formatFileSize(file.file_size)}
                                    </span>
                                  </div>
                                  <h5
                                    onClick={() => badge.canPreview && setPreviewFile(file)}
                                    className={`font-extrabold text-xs truncate mt-1 text-slate-900 dark:text-white ${
                                      badge.canPreview ? 'cursor-pointer hover:text-amber-600 dark:hover:text-amber-400 transition' : ''
                                    }`}
                                    title={file.original_name}
                                  >
                                    {file.original_name}
                                  </h5>
                                  {file.description && (
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 font-medium">
                                      {file.description}
                                    </p>
                                  )}
                                  <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1 font-mono">
                                    <span>By {file.uploaded_by_name || 'Staff'}</span>
                                    <span>&bull;</span>
                                    <span>{new Date(file.created_at).toLocaleDateString()}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center justify-end space-x-2 pt-3 mt-3 border-t border-slate-100 dark:border-[#30363d]/60">
                                {badge.canPreview && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewFile(file)}
                                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center space-x-1 cursor-pointer ${
                                      isLight ? 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700' : 'bg-[#161b22] hover:bg-[#282f37] border-[#30363d] text-slate-200'
                                    }`}
                                  >
                                    <Eye className="w-3.5 h-3.5 text-amber-500" />
                                    <span>Preview</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => promptRenameFolderFile(file)}
                                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center space-x-1 cursor-pointer ${
                                    isLight ? 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700' : 'bg-[#161b22] hover:bg-[#282f37] border-[#30363d] text-slate-200'
                                  }`}
                                  title="Rename file"
                                >
                                  <Edit3 className="w-3.5 h-3.5 text-blue-500" />
                                  <span>Rename</span>
                                </button>

                                <a
                                  href={`/api/accounts/work-confirmed/files/${file.id}/download`}
                                  download={file.original_name}
                                  className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500 hover:text-slate-950 transition border border-amber-500/20 flex items-center space-x-1"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Download</span>
                                </a>

                                <button
                                  type="button"
                                  onClick={() => promptDeleteFolderFile(selectedFolderWork.id, file)}
                                  className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition"
                                  title="Delete file"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ========================================================= */}
              {/* TAB 2: CONFIRMED QUOTATION                                */}
              {/* ========================================================= */}
              {folderActiveTab === 'quotation' && (
                <div className="space-y-6">
                  {/* Quotation Summary Card */}
                  <div className={`p-4 rounded-2xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    isLight ? 'bg-amber-50/50 border-amber-200/80' : 'bg-[#21262d]/50 border-amber-500/20'
                  }`}>
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] uppercase font-bold text-slate-400 flex items-center space-x-2">
                        <span>Quotation Reference</span>
                        {!isEditingFolderQuoteNo && (
                          <button
                            type="button"
                            onClick={() => {
                              setFolderQuoteNoInput(selectedFolderWork.confirmed_quotation_no || '');
                              setIsEditingFolderQuoteNo(true);
                            }}
                            className="text-amber-600 dark:text-amber-400 hover:underline cursor-pointer text-[10px] font-bold inline-flex items-center space-x-0.5"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>{selectedFolderWork.confirmed_quotation_no ? 'Edit #' : '+ Set Quote #'}</span>
                          </button>
                        )}
                      </div>

                      {isEditingFolderQuoteNo ? (
                        <form onSubmit={handleSaveFolderQuoteNo} className="flex items-center space-x-2 mt-1.5 flex-wrap gap-y-1">
                          <input
                            type="text"
                            autoFocus
                            placeholder="e.g. QT-2026-095"
                            value={folderQuoteNoInput}
                            onChange={(e) => setFolderQuoteNoInput(e.target.value)}
                            className={`px-3 py-1 text-xs font-mono font-bold rounded-xl border focus:outline-none ${
                              isLight ? 'bg-white border-amber-500 text-slate-900 shadow-2xs' : 'bg-[#161b22] border-amber-500 text-white'
                            }`}
                          />
                          <button
                            type="submit"
                            className="px-3 py-1 rounded-xl text-xs font-extrabold bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 hover:opacity-95 shadow-2xs cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsEditingFolderQuoteNo(false)}
                            className="px-2.5 py-1 rounded-xl text-xs font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center space-x-2 mt-0.5">
                          {selectedFolderWork.confirmed_quotation_no ? (
                            <span className="text-base font-black font-mono text-slate-900 dark:text-white">
                              #{selectedFolderWork.confirmed_quotation_no}
                            </span>
                          ) : (
                            <div className="flex items-center space-x-1.5">
                              <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-200 bg-amber-500/10 px-2 py-0.5 rounded-lg border border-amber-500/20">
                                #PRJ-{selectedFolderWork.id}
                              </span>
                              <span className="text-[11px] font-semibold text-slate-400">
                                (Direct Confirmed Project)
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="text-xs text-slate-500 mt-1">
                        Client: <strong>{selectedFolderWork.client_name}</strong>
                      </div>
                    </div>

                    <div className="text-left sm:text-right">
                      <div className="text-[10px] uppercase font-bold text-slate-400">Total Confirmed Contract Value</div>
                      <div className="text-xl font-black font-mono text-amber-600 dark:text-amber-400 mt-0.5">
                        ₹{Number(selectedFolderWork.quotation_amount || 0).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  {/* Upload Quotation Dropzone (Accepts ANY format) */}
                  <div className={`p-5 rounded-3xl border-2 border-dashed transition ${
                    isLight ? 'bg-slate-50/70 border-slate-300 hover:border-amber-500' : 'bg-[#21262d]/40 border-[#30363d] hover:border-amber-500/60'
                  }`}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                        handleFolderFileUpload(selectedFolderWork.id, 'quotation', e.dataTransfer.files);
                      }
                    }}
                  >
                    <div className="text-center space-y-2">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500/20 to-orange-500/20 text-amber-500 mx-auto flex items-center justify-center">
                        <FileText className="w-6 h-6" />
                      </div>
                      <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                        Upload Approved Quotation Document
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
                        Upload quote PDFs, Excel estimation sheets (.xlsx, .xls), signed work order copies, or client agreement scans.
                      </p>

                      <label className="inline-flex items-center justify-center space-x-2 px-5 py-2.5 rounded-xl font-extrabold text-xs bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25 cursor-pointer hover:opacity-95 active:scale-95 transition">
                        <Upload className="w-4 h-4" />
                        <span>{folderUploading ? 'Uploading...' : 'Browse & Upload Quotation Docs'}</span>
                        <input
                          type="file"
                          multiple
                          accept=".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.xls,.docx,.doc,.txt,.zip"
                          disabled={folderUploading}
                          onChange={(e) => {
                            if (e.target.files && e.target.files.length > 0) {
                              handleFolderFileUpload(selectedFolderWork.id, 'quotation', e.target.files);
                              e.target.value = '';
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Uploaded Quotation Files List */}
                  <div className="space-y-3">
                    <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                      <FileCheck className="w-4 h-4 text-amber-500" />
                      <span>Quotation Attachments ({quoteFiles.length})</span>
                    </h4>

                    {quoteFiles.length === 0 ? (
                      <div className={`p-8 text-center rounded-2xl border border-dashed text-xs text-slate-400 ${
                        isLight ? 'border-slate-200' : 'border-[#30363d]'
                      }`}>
                        No quotation documents uploaded yet. Use the upload box above.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {quoteFiles.map((file) => {
                          const badge = getFileBadge(file.original_name);
                          return (
                            <div
                              key={file.id}
                              className={`p-3.5 rounded-2xl border flex flex-col justify-between transition hover:shadow-md ${
                                isLight ? 'bg-white border-slate-200' : 'bg-[#21262d]/60 border-[#30363d]'
                              }`}
                            >
                              <div className="flex items-start space-x-3">
                                <div
                                  onClick={() => badge.canPreview && setPreviewFile(file)}
                                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border overflow-hidden ${
                                    badge.canPreview ? 'cursor-pointer hover:opacity-90' : ''
                                  } ${
                                    badge.isImage
                                      ? 'border-purple-500/30'
                                      : badge.isPdf
                                      ? 'bg-rose-500/10 border-rose-500/20 text-rose-500'
                                      : badge.isExcel
                                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500'
                                      : badge.isWord
                                      ? 'bg-blue-500/10 border-blue-500/20 text-blue-500'
                                      : 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400'
                                  }`}
                                  title={badge.canPreview ? 'Click to preview' : file.original_name}
                                >
                                  {badge.isImage ? (
                                    <img src={file.file_url} alt={file.original_name} className="w-full h-full object-cover" />
                                  ) : badge.isPdf ? (
                                    <FileText className="w-5 h-5 text-rose-500" />
                                  ) : badge.isExcel ? (
                                    <FileSpreadsheet className="w-5 h-5 text-emerald-500" />
                                  ) : badge.isWord ? (
                                    <FileText className="w-5 h-5 text-blue-500" />
                                  ) : (
                                    <File className="w-5 h-5" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center space-x-1.5">
                                    <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-black uppercase border ${badge.color}`}>
                                      {badge.label}
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-mono">
                                      {formatFileSize(file.file_size)}
                                    </span>
                                  </div>
                                  <h5
                                    onClick={() => badge.canPreview && setPreviewFile(file)}
                                    className={`font-extrabold text-xs truncate mt-1 text-slate-900 dark:text-white ${
                                      badge.canPreview ? 'cursor-pointer hover:text-amber-600 dark:hover:text-amber-400 transition' : ''
                                    }`}
                                    title={file.original_name}
                                  >
                                    {file.original_name}
                                  </h5>
                                  {file.description && (
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 font-medium">
                                      {file.description}
                                    </p>
                                  )}
                                  <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1 font-mono">
                                    <span>By {file.uploaded_by_name || 'Staff'}</span>
                                    <span>&bull;</span>
                                    <span>{new Date(file.created_at).toLocaleDateString()}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center justify-end space-x-2 pt-3 mt-3 border-t border-slate-100 dark:border-[#30363d]/60">
                                {badge.canPreview && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewFile(file)}
                                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center space-x-1 cursor-pointer ${
                                      isLight ? 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700' : 'bg-[#161b22] hover:bg-[#282f37] border-[#30363d] text-slate-200'
                                    }`}
                                  >
                                    <Eye className="w-3.5 h-3.5 text-amber-500" />
                                    <span>Preview</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => promptRenameFolderFile(file)}
                                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center space-x-1 cursor-pointer ${
                                    isLight ? 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700' : 'bg-[#161b22] hover:bg-[#282f37] border-[#30363d] text-slate-200'
                                  }`}
                                  title="Rename file"
                                >
                                  <Edit3 className="w-3.5 h-3.5 text-blue-500" />
                                  <span>Rename</span>
                                </button>

                                <a
                                  href={`/api/accounts/work-confirmed/files/${file.id}/download`}
                                  download={file.original_name}
                                  className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500 hover:text-slate-950 transition border border-amber-500/20 flex items-center space-x-1"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Download</span>
                                </a>

                                <button
                                  type="button"
                                  onClick={() => promptDeleteFolderFile(selectedFolderWork.id, file)}
                                  className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition"
                                  title="Delete file"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ========================================================= */}
              {/* TAB 3: BILL DETAILS & INVOICES                            */}
              {/* ========================================================= */}
              {folderActiveTab === 'bill' && (
                <div className="space-y-6">
                  {/* Financial Collection Meter */}
                  {(() => {
                    const qAmt = Number(selectedFolderWork.quotation_amount) || 0;
                    const adv = Number(selectedFolderWork.advance_received) || 0;
                    const bal = Math.max(0, qAmt - adv);
                    const pct = qAmt > 0 ? Math.min(100, Math.round((adv / qAmt) * 100)) : 0;
                    return (
                      <div className={`p-5 rounded-2xl border space-y-3 ${
                        isLight ? 'bg-white border-slate-200' : 'bg-[#21262d]/50 border-[#30363d]'
                      }`}>
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-[10px] uppercase font-bold text-slate-400">Payment Collection Meter</div>
                            <div className="text-base font-black font-mono text-slate-900 dark:text-white mt-0.5">
                              {pct}% Collected
                            </div>
                          </div>
                          <span className={`px-2.5 py-1 rounded-full text-xs font-black uppercase tracking-wider border ${
                            selectedFolderWork.billing_status === 'fully_paid'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                              : selectedFolderWork.billing_status === 'partially_billed' || selectedFolderWork.billing_status === 'advance_paid'
                              ? 'bg-amber-500/15 text-amber-600 border-amber-500/30'
                              : 'bg-rose-500/15 text-rose-600 border-rose-500/30'
                          }`}>
                            {selectedFolderWork.billing_status.replace('_', ' ')}
                          </span>
                        </div>

                        <div className={`w-full h-3 rounded-full overflow-hidden ${isLight ? 'bg-slate-100' : 'bg-[#161b22]'}`}>
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 pt-1 font-mono text-xs">
                          <div>
                            <div className="text-[10px] uppercase text-slate-400 font-bold">Quotation Value</div>
                            <div className="text-sm font-extrabold text-slate-900 dark:text-white">₹{qAmt.toLocaleString()}</div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase text-orange-500 font-bold">Advance Collected</div>
                            <div className="text-sm font-extrabold text-orange-500 dark:text-orange-400">₹{adv.toLocaleString()}</div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase text-rose-500 font-bold">Balance Outstanding</div>
                            <div className="text-sm font-extrabold text-rose-500">₹{bal.toLocaleString()}</div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Add Bill Button / Form */}
                  <div className="flex items-center justify-between">
                    <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Receipt className="w-4 h-4 text-amber-500" />
                      <span>Logged Bills & Invoices ({(selectedFolderWork.bills || []).length})</span>
                    </h4>

                    <button
                      type="button"
                      onClick={() => setIsFolderAddingBill(!isFolderAddingBill)}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-sm flex items-center space-x-1.5 transition active:scale-95 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isFolderAddingBill ? 'Cancel Form' : 'Log New Bill / Invoice'}</span>
                    </button>
                  </div>

                  {/* Log New Bill Inline Form */}
                  {isFolderAddingBill && (
                    <form onSubmit={handleFolderAddBill} className={`p-5 rounded-3xl border space-y-4 ${
                      isLight ? 'bg-amber-50/40 border-amber-300' : 'bg-[#21262d]/70 border-amber-500/30'
                    }`}>
                      <h5 className="font-heading font-black text-xs uppercase tracking-wider text-amber-600 dark:text-amber-400">
                        Record New Bill / Invoice or Advance Receipt
                      </h5>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-bold">
                        <div>
                          <label className="block mb-1 text-slate-400 uppercase">Invoice / Bill No *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. INV-2026-089"
                            value={folderNewBill.invoice_no}
                            onChange={(e) => setFolderNewBill({ ...folderNewBill, invoice_no: e.target.value })}
                            className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-white border-slate-300' : 'bg-[#161b22] border-[#30363d]'}`}
                          />
                        </div>

                        <div>
                          <label className="block mb-1 text-slate-400 uppercase">Amount (₹) *</label>
                          <input
                            type="number"
                            required
                            placeholder="0.00"
                            value={folderNewBill.amount}
                            onChange={(e) => setFolderNewBill({ ...folderNewBill, amount: e.target.value })}
                            className={`w-full p-2.5 rounded-xl border font-mono focus:outline-none ${isLight ? 'bg-white border-slate-300' : 'bg-[#161b22] border-[#30363d]'}`}
                          />
                        </div>

                        <div>
                          <label className="block mb-1 text-slate-400 uppercase">Bill Type *</label>
                          <select
                            value={folderNewBill.type}
                            onChange={(e) => setFolderNewBill({ ...folderNewBill, type: e.target.value })}
                            className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-white border-slate-300' : 'bg-[#161b22] border-[#30363d]'}`}
                          >
                            <option value="Tax Invoice">Tax Invoice</option>
                            <option value="Advance Receipt">Advance Receipt (Updates Advance Collected)</option>
                            <option value="Proforma Invoice">Proforma Invoice</option>
                            <option value="Delivery Challan">Delivery Challan</option>
                            <option value="Final Settlement">Final Settlement</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold">
                        <div>
                          <label className="block mb-1 text-slate-400 uppercase">Bill Date</label>
                          <input
                            type="date"
                            value={folderNewBill.date}
                            onChange={(e) => setFolderNewBill({ ...folderNewBill, date: e.target.value })}
                            className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-white border-slate-300' : 'bg-[#161b22] border-[#30363d]'}`}
                          />
                        </div>

                        <div>
                          <label className="block mb-1 text-slate-400 uppercase">Attach Bill File (PDF, Image, Scan)</label>
                          <input
                            id="folderBillFileInput"
                            type="file"
                            accept=".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.xls,.docx,.doc,.txt"
                            className={`w-full p-2 rounded-xl border text-xs focus:outline-none ${isLight ? 'bg-white border-slate-300' : 'bg-[#161b22] border-[#30363d]'}`}
                          />
                        </div>
                      </div>

                      <div className="text-xs font-bold">
                        <label className="block mb-1 text-slate-400 uppercase">Notes / Remarks</label>
                        <input
                          type="text"
                          placeholder="e.g. Bank NEFT transaction reference, GST 18% included"
                          value={folderNewBill.notes}
                          onChange={(e) => setFolderNewBill({ ...folderNewBill, notes: e.target.value })}
                          className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-white border-slate-300' : 'bg-[#161b22] border-[#30363d]'}`}
                        />
                      </div>

                      <div className="flex items-center justify-end space-x-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setIsFolderAddingBill(false)}
                          className="px-3 py-1.5 rounded-xl border text-slate-400 text-xs"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-xl font-extrabold text-xs bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md active:scale-95 transition cursor-pointer"
                        >
                          Save Bill Details
                        </button>
                      </div>
                    </form>
                  )}

                  {/* List of Logged Bills */}
                  {(selectedFolderWork.bills || []).length === 0 ? (
                    <div className={`p-8 text-center rounded-2xl border border-dashed text-xs text-slate-400 ${
                      isLight ? 'border-slate-200' : 'border-[#30363d]'
                    }`}>
                      No bills logged for this project yet. Click "Log New Bill / Invoice" above.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-[#30363d]">
                      <table className="w-full text-xs text-left">
                        <thead className={`uppercase text-[10px] font-bold border-b ${
                          isLight ? 'bg-slate-50 text-slate-400 border-slate-200' : 'bg-[#21262d] text-slate-400 border-[#30363d]'
                        }`}>
                          <tr>
                            <th className="p-3">Invoice #</th>
                            <th className="p-3">Type</th>
                            <th className="p-3">Date</th>
                            <th className="p-3">Amount</th>
                            <th className="p-3">Status</th>
                            <th className="p-3 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-[#30363d]">
                          {(selectedFolderWork.bills || []).map((bill, bIdx) => (
                            <tr key={bIdx} className={isLight ? 'hover:bg-slate-50/50' : 'hover:bg-[#21262d]/40'}>
                              <td className="p-3 font-mono font-bold">{bill.invoice_no}</td>
                              <td className="p-3">
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                  {bill.type || 'Tax Invoice'}
                                </span>
                              </td>
                              <td className="p-3 text-slate-400 font-mono">{bill.date || 'N/A'}</td>
                              <td className="p-3 font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                                ₹{Number(bill.amount || 0).toLocaleString()}
                              </td>
                              <td className="p-3 text-[10px] font-bold text-slate-400">
                                {bill.status || 'Active'}
                              </td>
                              <td className="p-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmDialog({
                                      isOpen: true,
                                      title: 'Delete Bill',
                                      message: `Are you sure you want to delete bill ${bill.invoice_no ? `"${bill.invoice_no}"` : ''}?`,
                                      subMessage: 'This bill record will be removed from this project folder.',
                                      confirmText: 'Delete Bill',
                                      cancelText: 'Cancel',
                                      isDanger: true,
                                      icon: Trash2,
                                      onConfirm: () => handleFolderDeleteBill(bIdx)
                                    });
                                  }}
                                  className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                                  title="Delete Bill"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Upload Additional Bill Documents Dropzone (Accepts ANY format) */}
                  <div className="pt-4 space-y-3">
                    <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-amber-500" />
                      <span>Billing Documents & Receipts ({billFiles.length})</span>
                    </h4>

                    <div className={`p-4 rounded-3xl border-2 border-dashed text-center space-y-2 ${
                      isLight ? 'bg-slate-50/70 border-slate-300' : 'bg-[#21262d]/40 border-[#30363d]'
                    }`}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                          handleFolderFileUpload(selectedFolderWork.id, 'bill', e.dataTransfer.files);
                        }
                      }}
                    >
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Upload invoice copies, e-way bills, bank receipts, NEFT payment vouchers, or client cheques (PDF, images, Excel, etc.)
                      </p>
                      <label className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl font-bold text-xs bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500 hover:text-slate-950 border border-amber-500/20 cursor-pointer transition">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload Billing Document</span>
                        <input
                          type="file"
                          multiple
                          accept=".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.xls,.docx,.doc,.txt"
                          disabled={folderUploading}
                          onChange={(e) => {
                            if (e.target.files && e.target.files.length > 0) {
                              handleFolderFileUpload(selectedFolderWork.id, 'bill', e.target.files, 'Billing document');
                              e.target.value = '';
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {billFiles.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {billFiles.map((file) => {
                          const badge = getFileBadge(file.original_name);
                          return (
                            <div
                              key={file.id}
                              className={`p-3.5 rounded-2xl border flex flex-col justify-between transition hover:shadow-md ${
                                isLight ? 'bg-white border-slate-200' : 'bg-[#21262d]/60 border-[#30363d]'
                              }`}
                            >
                              <div className="flex items-start space-x-3">
                                <div
                                  onClick={() => badge.canPreview && setPreviewFile(file)}
                                  className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 overflow-hidden ${
                                    badge.canPreview ? 'cursor-pointer hover:opacity-80 transition' : ''
                                  } ${
                                    badge.isImage
                                      ? 'p-0 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800'
                                      : badge.isPdf
                                      ? 'bg-rose-500/10 border-rose-500/20 text-rose-500'
                                      : badge.isExcel
                                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500'
                                      : badge.isWord
                                      ? 'bg-blue-500/10 border-blue-500/20 text-blue-500'
                                      : 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400'
                                  }`}
                                  title={badge.canPreview ? 'Click to preview' : file.original_name}
                                >
                                  {badge.isImage ? (
                                    <img src={file.file_url} alt={file.original_name} className="w-full h-full object-cover" />
                                  ) : badge.isPdf ? (
                                    <FileText className="w-5 h-5 text-rose-500" />
                                  ) : badge.isExcel ? (
                                    <FileSpreadsheet className="w-5 h-5 text-emerald-500" />
                                  ) : badge.isWord ? (
                                    <FileText className="w-5 h-5 text-blue-500" />
                                  ) : (
                                    <Receipt className="w-5 h-5" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center space-x-1.5">
                                    <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-black uppercase border ${badge.color}`}>
                                      {badge.label}
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-mono">
                                      {formatFileSize(file.file_size)}
                                    </span>
                                  </div>
                                  <h5
                                    onClick={() => badge.canPreview && setPreviewFile(file)}
                                    className={`font-extrabold text-xs truncate mt-1 text-slate-900 dark:text-white ${
                                      badge.canPreview ? 'cursor-pointer hover:text-amber-600 dark:hover:text-amber-400 transition' : ''
                                    }`}
                                    title={file.original_name}
                                  >
                                    {file.original_name}
                                  </h5>
                                  {file.description && (
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 font-medium">
                                      {file.description}
                                    </p>
                                  )}
                                  <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1 font-mono">
                                    <span>By {file.uploaded_by_name || 'Staff'}</span>
                                    <span>&bull;</span>
                                    <span>{new Date(file.created_at).toLocaleDateString()}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center justify-end space-x-2 pt-3 mt-3 border-t border-slate-100 dark:border-[#30363d]/60">
                                {badge.canPreview && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewFile(file)}
                                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center space-x-1 cursor-pointer ${
                                      isLight ? 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700' : 'bg-[#161b22] hover:bg-[#282f37] border-[#30363d] text-slate-200'
                                    }`}
                                  >
                                    <Eye className="w-3.5 h-3.5 text-amber-500" />
                                    <span>Preview</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => promptRenameFolderFile(file)}
                                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center space-x-1 cursor-pointer ${
                                    isLight ? 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700' : 'bg-[#161b22] hover:bg-[#282f37] border-[#30363d] text-slate-200'
                                  }`}
                                  title="Rename file"
                                >
                                  <Edit3 className="w-3.5 h-3.5 text-blue-500" />
                                  <span>Rename</span>
                                </button>

                                <a
                                  href={`/api/accounts/work-confirmed/files/${file.id}/download`}
                                  download={file.original_name}
                                  className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500 hover:text-slate-950 transition border border-amber-500/20 flex items-center space-x-1"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Download</span>
                                </a>

                                <button
                                  type="button"
                                  onClick={() => promptDeleteFolderFile(selectedFolderWork.id, file)}
                                  className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition cursor-pointer"
                                  title="Delete file"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ========================================================= */}
              {/* TAB 4: OTHER DETAILS & DOCUMENTS                          */}
              {/* ========================================================= */}
              {folderActiveTab === 'other' && (
                <div className="space-y-6">
                  {/* Upload Other Dropzone (Accepts ANY format) */}
                  <div className={`p-5 rounded-3xl border-2 border-dashed transition ${
                    isLight ? 'bg-slate-50/70 border-slate-300 hover:border-amber-500' : 'bg-[#21262d]/40 border-[#30363d] hover:border-amber-500/60'
                  }`}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                        handleFolderFileUpload(selectedFolderWork.id, 'other', e.dataTransfer.files);
                      }
                    }}
                  >
                    <div className="text-center space-y-2">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500/20 to-orange-500/20 text-amber-500 mx-auto flex items-center justify-center">
                        <Paperclip className="w-6 h-6" />
                      </div>
                      <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                        Upload Project Notes, Site Photos & Miscellaneous Documents
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
                        Upload site measurement photos, client WhatsApp approval screenshots, warranties, or material specifications (Any format supported).
                      </p>

                      <label className="inline-flex items-center justify-center space-x-2 px-5 py-2.5 rounded-xl font-extrabold text-xs bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25 cursor-pointer hover:opacity-95 active:scale-95 transition">
                        <Upload className="w-4 h-4" />
                        <span>{folderUploading ? 'Uploading...' : 'Browse & Upload Other Documents'}</span>
                        <input
                          type="file"
                          multiple
                          accept=".pdf,.png,.jpg,.jpeg,.webp,.svg,.xlsx,.xls,.docx,.doc,.txt,.zip"
                          disabled={folderUploading}
                          onChange={(e) => {
                            if (e.target.files && e.target.files.length > 0) {
                              handleFolderFileUpload(selectedFolderWork.id, 'other', e.target.files);
                              e.target.value = '';
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Uploaded Other Files List */}
                  <div className="space-y-3">
                    <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                      <FileCheck className="w-4 h-4 text-amber-500" />
                      <span>Other Attachments ({otherFiles.length})</span>
                    </h4>

                    {otherFiles.length === 0 ? (
                      <div className={`p-8 text-center rounded-2xl border border-dashed text-xs text-slate-400 ${
                        isLight ? 'border-slate-200' : 'border-[#30363d]'
                      }`}>
                        No miscellaneous documents or photos uploaded yet.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {otherFiles.map((file) => {
                          const badge = getFileBadge(file.original_name);
                          return (
                            <div
                              key={file.id}
                              className={`p-3.5 rounded-2xl border flex flex-col justify-between transition hover:shadow-md ${
                                isLight ? 'bg-white border-slate-200' : 'bg-[#21262d]/60 border-[#30363d]'
                              }`}
                            >
                              <div className="flex items-start space-x-3">
                                <div
                                  onClick={() => badge.canPreview && setPreviewFile(file)}
                                  className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 overflow-hidden ${
                                    badge.canPreview ? 'cursor-pointer hover:opacity-80 transition' : ''
                                  } ${
                                    badge.isImage
                                      ? 'p-0 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800'
                                      : badge.isPdf
                                      ? 'bg-rose-500/10 border-rose-500/20 text-rose-500'
                                      : badge.isExcel
                                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500'
                                      : badge.isWord
                                      ? 'bg-blue-500/10 border-blue-500/20 text-blue-500'
                                      : 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400'
                                  }`}
                                  title={badge.canPreview ? 'Click to preview' : file.original_name}
                                >
                                  {badge.isImage ? (
                                    <img src={file.file_url} alt={file.original_name} className="w-full h-full object-cover" />
                                  ) : badge.isPdf ? (
                                    <FileText className="w-5 h-5 text-rose-500" />
                                  ) : badge.isExcel ? (
                                    <FileSpreadsheet className="w-5 h-5 text-emerald-500" />
                                  ) : badge.isWord ? (
                                    <FileText className="w-5 h-5 text-blue-500" />
                                  ) : (
                                    <Paperclip className="w-5 h-5" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center space-x-1.5">
                                    <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-black uppercase border ${badge.color}`}>
                                      {badge.label}
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-mono">
                                      {formatFileSize(file.file_size)}
                                    </span>
                                  </div>
                                  <h5
                                    onClick={() => badge.canPreview && setPreviewFile(file)}
                                    className={`font-extrabold text-xs truncate mt-1 text-slate-900 dark:text-white ${
                                      badge.canPreview ? 'cursor-pointer hover:text-amber-600 dark:hover:text-amber-400 transition' : ''
                                    }`}
                                    title={file.original_name}
                                  >
                                    {file.original_name}
                                  </h5>
                                  {file.description && (
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 font-medium">
                                      {file.description}
                                    </p>
                                  )}
                                  <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1 font-mono">
                                    <span>By {file.uploaded_by_name || 'Staff'}</span>
                                    <span>&bull;</span>
                                    <span>{new Date(file.created_at).toLocaleDateString()}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center justify-end space-x-2 pt-3 mt-3 border-t border-slate-100 dark:border-[#30363d]/60">
                                {badge.canPreview && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewFile(file)}
                                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center space-x-1 cursor-pointer ${
                                      isLight ? 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700' : 'bg-[#161b22] hover:bg-[#282f37] border-[#30363d] text-slate-200'
                                    }`}
                                  >
                                    <Eye className="w-3.5 h-3.5 text-amber-500" />
                                    <span>Preview</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => promptRenameFolderFile(file)}
                                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center space-x-1 cursor-pointer ${
                                    isLight ? 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700' : 'bg-[#161b22] hover:bg-[#282f37] border-[#30363d] text-slate-200'
                                  }`}
                                  title="Rename file"
                                >
                                  <Edit3 className="w-3.5 h-3.5 text-blue-500" />
                                  <span>Rename</span>
                                </button>

                                <a
                                  href={`/api/accounts/work-confirmed/files/${file.id}/download`}
                                  download={file.original_name}
                                  className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500 hover:text-slate-950 transition border border-amber-500/20 flex items-center space-x-1"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Download</span>
                                </a>

                                <button
                                  type="button"
                                  onClick={() => promptDeleteFolderFile(selectedFolderWork.id, file)}
                                  className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition cursor-pointer"
                                  title="Delete file"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ========================================================= */}
              {/* TAB 5: PROJECT OVERVIEW & SPECS                           */}
              {/* ========================================================= */}
              {folderActiveTab === 'overview' && (
                <div className="space-y-6">
                  {!isFolderEditingProject ? (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                          Project Master Information
                        </h4>
                        <div className="flex items-center space-x-2">
                          <button
                            type="button"
                            onClick={() => handleDeleteWork(selectedFolderWork.id, selectedFolderWork.project_name)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold border border-rose-300 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/20 hover:bg-rose-500 hover:text-white text-rose-600 dark:text-rose-400 transition flex items-center space-x-1.5 cursor-pointer active:scale-95 shadow-2xs"
                            title={`Delete project "${selectedFolderWork.project_name}"`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete Project</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setFolderEditProjectForm({
                                project_name: selectedFolderWork.project_name || '',
                                client_name: selectedFolderWork.client_name || '',
                                client_phone: selectedFolderWork.client_phone || '',
                                client_email: selectedFolderWork.client_email || '',
                                project_category: selectedFolderWork.project_category || 'Signage',
                                confirmed_quotation_no: selectedFolderWork.confirmed_quotation_no || '',
                                designer_assigned: selectedFolderWork.designer_assigned || '',
                                confirmed_design_info: selectedFolderWork.confirmed_design_info || '',
                                production_status: selectedFolderWork.production_status || 'Confirmed / In Progress',
                                billing_status: selectedFolderWork.billing_status || 'advance_pending',
                                notes: selectedFolderWork.notes || ''
                              });
                              setIsFolderEditingProject(true);
                            }}
                            className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500 hover:text-slate-950 transition border border-amber-500/20 flex items-center space-x-1 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit Project Info</span>
                          </button>
                        </div>
                      </div>

                      <div className={`p-5 rounded-3xl border grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs ${
                        isLight ? 'bg-white border-slate-200' : 'bg-[#21262d]/50 border-[#30363d]'
                      }`}>
                        <div>
                          <div className="text-[10px] uppercase font-bold text-slate-400">Project Name</div>
                          <div className="font-extrabold text-sm text-slate-900 dark:text-white mt-0.5">{selectedFolderWork.project_name}</div>
                        </div>

                        <div>
                          <div className="text-[10px] uppercase font-bold text-slate-400">Category</div>
                          <div className="font-extrabold text-sm text-amber-600 dark:text-amber-400 mt-0.5">{selectedFolderWork.project_category}</div>
                        </div>

                        <div>
                          <div className="text-[10px] uppercase font-bold text-slate-400">Client Name & Contact</div>
                          <div className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                            {selectedFolderWork.client_name}
                            {selectedFolderWork.client_phone && ` (${selectedFolderWork.client_phone})`}
                          </div>
                        </div>

                        <div>
                          <div className="text-[10px] uppercase font-bold text-slate-400">Assigned Designer</div>
                          <div className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                            {selectedFolderWork.designer_assigned || 'Not yet assigned'}
                          </div>
                        </div>

                        <div>
                          <div className="text-[10px] uppercase font-bold text-slate-400">Production Status</div>
                          <div className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                            {selectedFolderWork.production_status || 'In Progress'}
                          </div>
                        </div>

                        <div>
                          <div className="text-[10px] uppercase font-bold text-slate-400">Quotation Reference</div>
                          <div className="font-bold font-mono text-slate-800 dark:text-slate-200 mt-0.5">
                            {selectedFolderWork.confirmed_quotation_no ? `#${selectedFolderWork.confirmed_quotation_no}` : `#PRJ-${selectedFolderWork.id} (Direct Order)`}
                          </div>
                        </div>

                        <div>
                          <div className="text-[10px] uppercase font-bold text-slate-400">Billing Status</div>
                          <div className="font-bold capitalize text-slate-800 dark:text-slate-200 mt-0.5">
                            {selectedFolderWork.billing_status.replace('_', ' ')}
                          </div>
                        </div>

                        <div className="sm:col-span-2">
                          <div className="text-[10px] uppercase font-bold text-slate-400">Design Specifications</div>
                          <div className="font-medium text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                            {selectedFolderWork.confirmed_design_info || 'None logged'}
                          </div>
                        </div>

                        {selectedFolderWork.notes && (
                          <div className="sm:col-span-2">
                            <div className="text-[10px] uppercase font-bold text-slate-400">General Notes</div>
                            <div className="font-medium text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                              {selectedFolderWork.notes}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleFolderUpdateProject} className={`p-5 rounded-3xl border space-y-4 ${
                      isLight ? 'bg-white border-amber-300' : 'bg-[#21262d] border-amber-500/40'
                    }`}>
                      <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                        Edit Project Folder Information
                      </h4>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold">
                        <div>
                          <label className="block mb-1 text-slate-400 uppercase">Project Name *</label>
                          <input
                            type="text"
                            required
                            value={folderEditProjectForm.project_name}
                            onChange={(e) => setFolderEditProjectForm({ ...folderEditProjectForm, project_name: e.target.value })}
                            className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#161b22] border-[#30363d]'}`}
                          />
                        </div>

                        <div>
                          <label className="block mb-1 text-slate-400 uppercase">Client Name *</label>
                          <input
                            type="text"
                            required
                            value={folderEditProjectForm.client_name}
                            onChange={(e) => setFolderEditProjectForm({ ...folderEditProjectForm, client_name: e.target.value })}
                            className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#161b22] border-[#30363d]'}`}
                          />
                        </div>

                        <div>
                          <label className="block mb-1 text-slate-400 uppercase">Client Phone</label>
                          <input
                            type="text"
                            value={folderEditProjectForm.client_phone}
                            onChange={(e) => setFolderEditProjectForm({ ...folderEditProjectForm, client_phone: e.target.value })}
                            className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#161b22] border-[#30363d]'}`}
                          />
                        </div>

                        <div>
                          <label className="block mb-1 text-slate-400 uppercase">Assigned Designer</label>
                          <select
                            value={folderEditProjectForm.designer_assigned}
                            onChange={(e) => setFolderEditProjectForm({ ...folderEditProjectForm, designer_assigned: e.target.value })}
                            className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#161b22] border-[#30363d]'}`}
                          >
                            <option value="">-- Unassigned --</option>
                            {designers.map(d => (
                              <option key={d.id} value={d.name}>{d.name} ({d.specialization})</option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block mb-1 text-slate-400 uppercase">Quotation Reference # (Optional)</label>
                          <input
                            type="text"
                            placeholder="e.g. QT-2026-095"
                            value={folderEditProjectForm.confirmed_quotation_no || ''}
                            onChange={(e) => setFolderEditProjectForm({ ...folderEditProjectForm, confirmed_quotation_no: e.target.value })}
                            className={`w-full p-2.5 rounded-xl border font-mono focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#161b22] border-[#30363d]'}`}
                          />
                        </div>
                      </div>

                      <div className="text-xs font-bold">
                        <label className="block mb-1 text-slate-400 uppercase">Confirmed Design Specs</label>
                        <textarea
                          rows={2}
                          value={folderEditProjectForm.confirmed_design_info}
                          onChange={(e) => setFolderEditProjectForm({ ...folderEditProjectForm, confirmed_design_info: e.target.value })}
                          className={`w-full p-2.5 rounded-xl border focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#161b22] border-[#30363d]'}`}
                        />
                      </div>

                      <div className="flex items-center justify-end space-x-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setIsFolderEditingProject(false)}
                          className="px-3 py-1.5 rounded-xl border text-slate-400 text-xs"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-xl font-extrabold text-xs bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md active:scale-95 transition cursor-pointer"
                        >
                          Save Changes
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

            </div>

            {/* Folder Footer */}
            <div className={`p-3 sm:p-4 border-t flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-4 shrink-0 ${
              isLight ? 'border-slate-200 bg-slate-50' : 'border-[#30363d] bg-[#21262d]/50'
            }`}>
              <div className="text-[11px] sm:text-xs font-mono text-slate-400 flex items-center space-x-1.5 truncate w-full sm:w-auto">
                <Folder className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="truncate">Project Folder ID #{selectedFolderWork.id} &bull; {folderFiles.length} Total Files Stored</span>
              </div>

              <div className="flex items-center space-x-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => handleDeleteWork(selectedFolderWork.id, selectedFolderWork.project_name)}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-bold border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 transition cursor-pointer text-center flex items-center justify-center space-x-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Project</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedFolderWork(null);
                    setIsFolderAddingBill(false);
                    setIsFolderEditingProject(false);
                  }}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-[#30363d] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#21262d] transition cursor-pointer text-center"
                >
                  Close Folder
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    })()}

      {/* ========================================================= */}
      {/* MODAL: ADVANCED FILE PREVIEW POPUP (EXCEL, WORD, IMAGES, PDFS) */}
      {/* ========================================================= */}
      {previewFile && (
        <FilePreviewModal
          file={previewFile}
          onClose={() => setPreviewFile(null)}
          theme={theme}
          formatFileSize={formatFileSize}
        />
      )}


      {/* ========================================================= */}
      {/* MODAL: RENAME FILE                                        */}
      {/* ========================================================= */}
      {renameModal.isOpen && renameModal.file && (
        <div
          onClick={() => setRenameModal({ isOpen: false, file: null, newName: '', submitting: false })}
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 modal-backdrop-overlay cursor-pointer animate-backdrop-fade"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`border rounded-3xl max-w-md w-full p-6 shadow-2xl relative cursor-default animate-modal-enter ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#30363d]">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-heading font-black text-sm text-slate-900 dark:text-white">Rename File</h3>
                  <p className="text-[10px] text-slate-400 font-mono">Current: {renameModal.file.original_name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRenameModal({ isOpen: false, file: null, newName: '', submitting: false })}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleExecuteRenameFolderFile} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  New File Name
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  value={renameModal.newName}
                  onChange={(e) => setRenameModal((prev) => ({ ...prev, newName: e.target.value }))}
                  placeholder="e.g. Final Elevation Plan.pdf"
                  className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold border focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition ${
                    isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                  }`}
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Extension will be kept intact automatically if omitted.
                </p>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRenameModal({ isOpen: false, file: null, newName: '', submitting: false })}
                  className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
                    isLight ? 'border-slate-300 text-slate-700 hover:bg-slate-100' : 'border-[#30363d] text-slate-300 hover:bg-[#21262d]'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={renameModal.submitting}
                  className="px-5 py-2 rounded-xl text-xs font-extrabold bg-blue-600 hover:bg-blue-500 text-white shadow-md active:scale-95 transition disabled:opacity-50 cursor-pointer"
                >
                  {renameModal.submitting ? 'Renaming...' : 'Save File Name'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Universal In-System Confirmation Modal */}
      {confirmDialog.isOpen && (
        <ConfirmModal
          isOpen={confirmDialog.isOpen}
          title={confirmDialog.title}
          message={confirmDialog.message}
          subMessage={confirmDialog.subMessage}
          confirmText={confirmDialog.confirmText || 'Confirm'}
          cancelText={confirmDialog.cancelText || 'Cancel'}
          isDanger={confirmDialog.isDanger !== false}
          icon={confirmDialog.icon || Trash2}
          theme={theme}
          onClose={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))}
          onConfirm={() => {
            const action = confirmDialog.onConfirm;
            setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
            if (action) action();
          }}
        />
      )}

      {/* Universal In-System Alert / Notification Modal */}
      {alertDialog.isOpen && (
        <div
          onClick={() => setAlertDialog((prev) => ({ ...prev, isOpen: false }))}
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 modal-backdrop-overlay cursor-pointer animate-backdrop-fade"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`border rounded-2xl sm:rounded-3xl max-w-md w-full p-5 sm:p-7 shadow-2xl relative cursor-default animate-modal-enter ${
              isLight
                ? 'bg-white border-slate-200 text-slate-900 shadow-slate-900/10'
                : 'bg-[#161b22] border-[#30363d] text-[#e6edf3] shadow-black/40'
            }`}
          >
            <button
              type="button"
              onClick={() => setAlertDialog((prev) => ({ ...prev, isOpen: false }))}
              className={`absolute top-4 right-4 p-2 rounded-xl transition ${
                isLight
                  ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                  : 'text-[#8b949e] hover:text-white hover:bg-[#21262d]'
              }`}
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-start space-x-3.5 mb-4">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${
                  alertDialog.type === 'error'
                    ? 'bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400'
                    : alertDialog.type === 'success'
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                    : 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400'
                }`}
              >
                {alertDialog.type === 'error' ? (
                  <AlertCircle className="w-6 h-6" />
                ) : alertDialog.type === 'success' ? (
                  <CheckCircle2 className="w-6 h-6" />
                ) : (
                  <AlertCircle className="w-6 h-6" />
                )}
              </div>
              <div className="pt-0.5 pr-6">
                <h3 className={`font-extrabold text-lg leading-tight ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                  {alertDialog.title}
                </h3>
                <p className={`text-xs font-medium mt-1 leading-relaxed ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
                  {alertDialog.message}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end pt-2">
              <button
                type="button"
                onClick={() => setAlertDialog((prev) => ({ ...prev, isOpen: false }))}
                className="px-5 py-2.5 text-xs font-extrabold text-white rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 shadow-md shadow-amber-500/20 transition active:scale-95 cursor-pointer"
                autoFocus
              >
                Okay, Understood
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* WHATSAPP-STYLE MESSAGE INFO MODAL (WHO VIEWED & WHEN)     */}
      {/* ========================================================= */}
      {messageInfoModal.isOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop-overlay animate-backdrop-fade"
          onClick={() => setMessageInfoModal({ isOpen: false, messageId: null, loading: false, data: null, error: null })}
        >
          <div
            className={`w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] transition-all animate-scale-in ${
              isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-[#161b22] border-[#30363d] text-slate-100'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className={`p-4 border-b flex items-center justify-between ${
              isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#21262d]/50 border-[#30363d]'
            }`}>
              <div className="flex items-center space-x-2.5">
                <button
                  type="button"
                  onClick={() => setMessageInfoModal({ isOpen: false, messageId: null, loading: false, data: null, error: null })}
                  className={`p-1.5 rounded-xl border transition cursor-pointer ${
                    isLight ? 'hover:bg-slate-200/60 border-slate-200 text-slate-600' : 'hover:bg-[#30363d] border-[#30363d] text-slate-300'
                  }`}
                  title="Back"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div>
                  <h3 className="font-heading font-black text-sm flex items-center space-x-1.5">
                    <span>Message info</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
                      Read Receipts
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-400 font-medium">
                    Seen by members & exact viewed time
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMessageInfoModal({ isOpen: false, messageId: null, loading: false, data: null, error: null })}
                className={`p-2 rounded-xl transition cursor-pointer ${
                  isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-100' : 'text-slate-400 hover:text-white hover:bg-[#21262d]'
                }`}
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {messageInfoModal.loading ? (
                <div className="py-14 flex flex-col items-center justify-center space-y-3 text-slate-400">
                  <RefreshCw className="w-6 h-6 animate-spin text-amber-500" />
                  <p className="text-xs font-semibold">Loading message receipts...</p>
                </div>
              ) : messageInfoModal.error ? (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-medium text-center">
                  {messageInfoModal.error}
                </div>
              ) : messageInfoModal.data ? (
                <>
                  {/* 1. Message Bubble Preview */}
                  <div className={`p-4 rounded-2xl border shadow-xs relative ${
                    isLight ? 'bg-amber-50/60 border-amber-200' : 'bg-amber-500/5 border-amber-500/20'
                  }`}>
                    <div className="flex items-center justify-between text-[11px] mb-1.5">
                      <span className="font-extrabold text-amber-600 dark:text-amber-400">
                        {Number(messageInfoModal.data.message?.sender_id) === Number(currentUser?.id)
                          ? 'You'
                          : messageInfoModal.data.message?.sender_name}
                      </span>
                      <span className="text-slate-400 font-mono text-[10px]">
                        Sent: {formatViewedTime(messageInfoModal.data.message?.created_at)}
                      </span>
                    </div>
                    <div className="text-xs font-medium whitespace-pre-wrap break-words text-slate-800 dark:text-slate-100">
                      {messageInfoModal.data.message?.message}
                    </div>
                    {messageInfoModal.data.message?.priority && messageInfoModal.data.message?.priority !== 'normal' && (
                      <div className="mt-2">
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                          {messageInfoModal.data.message.priority}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Summary Bar */}
                  <div className={`px-4 py-2.5 rounded-xl border flex items-center justify-between text-xs font-bold ${
                    isLight ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-[#21262d]/50 border-[#30363d] text-slate-300'
                  }`}>
                    <span className="flex items-center space-x-1.5">
                      <Eye className="w-3.5 h-3.5 text-sky-500" />
                      <span>
                        {messageInfoModal.data.total_read_count || 0} of {messageInfoModal.data.total_target_count || 1} read
                      </span>
                    </span>
                    <span className="text-[11px] text-slate-400 font-normal">
                      {messageInfoModal.data.is_direct ? '1-on-1 Direct Chat' : 'Group Channel'}
                    </span>
                  </div>

                  {/* 2. Read By (Viewed by) Section */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center space-x-2 text-xs font-heading font-extrabold text-slate-800 dark:text-slate-200">
                        <CheckCheck className="w-4 h-4 text-sky-500 shrink-0" />
                        <span>Read by</span>
                        <span className="px-2 py-0.2 rounded-full text-[10px] font-mono bg-sky-500/10 text-sky-600 dark:text-sky-400 font-bold">
                          {messageInfoModal.data.read_by?.length || 0}
                        </span>
                      </div>
                    </div>

                    {messageInfoModal.data.read_by && messageInfoModal.data.read_by.length > 0 ? (
                      <div className={`divide-y rounded-2xl border overflow-hidden ${
                        isLight ? 'bg-white border-slate-200 divide-slate-100' : 'bg-[#161b22] border-[#30363d] divide-[#21262d]'
                      }`}>
                        {messageInfoModal.data.read_by.map((item, idx) => (
                          <div key={item.user_id || idx} className="p-3 flex items-center justify-between hover:bg-sky-500/5 transition">
                            <div className="flex items-center space-x-3 min-w-0">
                              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-sky-500 to-blue-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                                {item.user_name?.charAt(0) || 'U'}
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-xs truncate text-slate-900 dark:text-slate-100">
                                  {Number(item.user_id) === Number(currentUser?.id) ? 'You' : item.user_name}
                                </p>
                                <p className="text-[10px] text-slate-400 truncate">
                                  {item.user_specialization || item.specialization || item.user_role || item.role || 'Staff'}
                                </p>
                              </div>
                            </div>

                            <div className="text-right shrink-0 pl-3">
                              <div className="flex items-center justify-end space-x-1 text-sky-500 font-bold text-xs">
                                <CheckCheck className="w-3.5 h-3.5" />
                                <span className="text-[11px] font-mono">
                                  {formatIndianTime(item.viewed_at)}
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                                {formatViewedTime(item.viewed_at)}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className={`p-4 rounded-2xl border text-center text-xs italic text-slate-400 ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d]/40 border-[#30363d]'
                      }`}>
                        No one has read this message yet.
                      </div>
                    )}
                  </div>

                  {/* 3. Delivered to / Remaining Section */}
                  {messageInfoModal.data.delivered_to && messageInfoModal.data.delivered_to.length > 0 && (
                    <div className="space-y-2 pt-2">
                      <div className="flex items-center justify-between px-1">
                        <div className="flex items-center space-x-2 text-xs font-heading font-extrabold text-slate-600 dark:text-slate-400">
                          <CheckCheck className="w-4 h-4 text-slate-400 shrink-0" />
                          <span>Delivered to (Not yet viewed)</span>
                          <span className="px-2 py-0.2 rounded-full text-[10px] font-mono bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold">
                            {messageInfoModal.data.delivered_to.length}
                          </span>
                        </div>
                      </div>

                      <div className={`divide-y rounded-2xl border overflow-hidden ${
                        isLight ? 'bg-white border-slate-200 divide-slate-100' : 'bg-[#161b22] border-[#30363d] divide-[#21262d]'
                      }`}>
                        {messageInfoModal.data.delivered_to.map((item, idx) => (
                          <div key={item.user_id || idx} className="p-3 flex items-center justify-between hover:bg-slate-500/5 transition opacity-80">
                            <div className="flex items-center space-x-3 min-w-0">
                              <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center font-bold text-xs shrink-0">
                                {item.user_name?.charAt(0) || 'U'}
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-xs truncate text-slate-800 dark:text-slate-200">
                                  {Number(item.user_id) === Number(currentUser?.id) ? 'You' : item.user_name}
                                </p>
                                <p className="text-[10px] text-slate-400 truncate">
                                  {item.user_specialization || item.specialization || item.user_role || item.role || 'Staff'}
                                </p>
                              </div>
                            </div>

                            <div className="text-right shrink-0 pl-3">
                              <div className="flex items-center justify-end space-x-1 text-slate-400 text-xs">
                                <CheckCheck className="w-3.5 h-3.5" />
                                <span className="text-[11px]">Delivered</span>
                              </div>
                              <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                                Pending view
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : null}
            </div>

            {/* Modal Footer */}
            <div className={`p-4 border-t flex items-center justify-end ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d]/50 border-[#30363d]'
            }`}>
              <button
                type="button"
                onClick={() => setMessageInfoModal({ isOpen: false, messageId: null, loading: false, data: null, error: null })}
                className="px-4 py-2 rounded-xl text-xs font-bold btn-premium-primary text-white shadow-xs transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Work Report Modal */}
      {isWorkReportModalOpen && (
        <WorkReportModal
          isOpen={isWorkReportModalOpen}
          mode="submit_report"
          currentUser={currentUser}
          allEmployees={allCompanyUsers}
          onClose={() => setIsWorkReportModalOpen(false)}
          onSuccess={() => {
            setIsWorkReportModalOpen(false);
            fetchData();
          }}
          theme={theme}
        />
      )}

      {/* Supervisor Forward Modal for Rebeesh K S */}
      {forwardModal.isOpen && forwardModal.report && (
        <SupervisorForwardModal
          isOpen={forwardModal.isOpen}
          report={forwardModal.report}
          currentUser={currentUser}
          onClose={() => setForwardModal({ isOpen: false, report: null })}
          onSuccess={() => {
            fetchData();
            setForwardModal({ isOpen: false, report: null });
          }}
          theme={theme}
        />
      )}
      </ModalPortal>

    </div>
  );
}

function AccountsPoModal({ po, onClose, onSave, isLight }) {
  const isEditing = Boolean(po);
  const [formData, setFormData] = useState({
    po_no: po?.po_no || `PO-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
    vendor_name: po?.vendor_name || '',
    vendor_phone: po?.vendor_phone || '',
    vendor_address: po?.vendor_address || '',
    category: po?.category || 'Raw Materials',
    items_summary: po?.items_summary || '',
    estimated_amount: po?.estimated_amount || '',
    order_date: po?.order_date || new Date().toISOString().split('T')[0],
    expected_delivery: po?.expected_delivery || '',
    status: po?.status || 'placed',
    payment_terms: po?.payment_terms || 'Credit 30 Days',
    notes: po?.notes || ''
  });
  const [isCustomCategory, setIsCustomCategory] = useState(!['Raw Materials', 'Hardware & Fittings', 'Plywood & Boards', 'Acrylic & ACP Sheets', 'Glass & Mirrors', 'Lighting & Electrical', 'Finishes & Paint', 'Tools & Consumables'].includes(po?.category || 'Raw Materials'));
  const [isCustomStatus, setIsCustomStatus] = useState(!['placed', 'in_transit', 'received', 'cancelled'].includes(po?.status || 'placed'));
  const [isCustomPaymentTerms, setIsCustomPaymentTerms] = useState(!['Credit 30 Days', 'Credit 15 Days', '50% Advance / 50% Delivery', '100% Advance', 'Cash on Delivery'].includes(po?.payment_terms || 'Credit 30 Days'));

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(formData, isEditing, po?.id);
  };

  const modalContent = (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 modal-backdrop-overlay cursor-pointer animate-backdrop-fade"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg p-5 sm:p-6 rounded-2xl sm:rounded-3xl border shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto cursor-default ${
          isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
        }`}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-2">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600">
              <FileText className="w-5 h-5" />
            </div>
            <h3 className="font-heading font-black text-base">
              {isEditing ? 'Edit Purchase Order' : 'Create Purchase Order (PO)'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs font-bold">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block mb-1 text-slate-400 uppercase tracking-wider text-[11px]">PO Number *</label>
              <input
                type="text"
                required
                value={formData.po_no}
                onChange={(e) => setFormData({ ...formData, po_no: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border font-mono font-bold ios-input"
              />
            </div>
            <div>
              <label className="block mb-1 text-slate-400 uppercase tracking-wider text-[11px]">Order Date *</label>
              <input
                type="date"
                required
                value={formData.order_date}
                onChange={(e) => setFormData({ ...formData, order_date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border ios-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block mb-1 text-slate-400 uppercase tracking-wider text-[11px]">Vendor / Supplier *</label>
              <input
                type="text"
                required
                placeholder="e.g. Apex Aluminium"
                value={formData.vendor_name}
                onChange={(e) => setFormData({ ...formData, vendor_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border ios-input"
              />
            </div>
            <div>
              <label className="block mb-1 text-slate-400 uppercase tracking-wider text-[11px]">Vendor Phone</label>
              <input
                type="text"
                placeholder="+91 98765 43210"
                value={formData.vendor_phone}
                onChange={(e) => setFormData({ ...formData, vendor_phone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border ios-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-slate-400 uppercase tracking-wider text-[11px]">
                  Category {isCustomCategory && <span className="text-amber-500 font-bold">(Custom)</span>}
                </label>
                {isCustomCategory && (
                  <button
                    type="button"
                    onClick={() => { setIsCustomCategory(false); setFormData({ ...formData, category: 'Raw Materials' }); }}
                    className="text-[10px] text-amber-500 font-bold hover:underline cursor-pointer"
                  >
                    Choose from list
                  </button>
                )}
              </div>
              {isCustomCategory ? (
                <div className="relative">
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="Enter custom category..."
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2 pr-8 rounded-xl border ios-input font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => { setIsCustomCategory(false); setFormData({ ...formData, category: 'Raw Materials' }); }}
                    className="absolute right-2 top-2 p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                    title="Cancel custom category"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <select
                  value={formData.category}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setIsCustomCategory(true);
                      setFormData({ ...formData, category: '' });
                    } else {
                      setFormData({ ...formData, category: e.target.value });
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border ios-input cursor-pointer"
                >
                  <option value="Raw Materials">Raw Materials</option>
                  <option value="Hardware & Fittings">Hardware & Fittings</option>
                  <option value="Plywood & Boards">Plywood & Boards</option>
                  <option value="Acrylic & ACP Sheets">Acrylic & ACP Sheets</option>
                  <option value="Glass & Mirrors">Glass & Mirrors</option>
                  <option value="Lighting & Electrical">Lighting & Electrical</option>
                  <option value="Finishes & Paint">Finishes & Paint</option>
                  <option value="Tools & Consumables">Tools & Consumables</option>
                  <option value="__custom__" className="text-amber-600 dark:text-amber-400 font-extrabold">+ Add Custom Category...</option>
                </select>
              )}
            </div>
            <div>
              <label className="block mb-1 text-slate-400 uppercase tracking-wider text-[11px]">Estimated Amount (₹) *</label>
              <input
                type="number"
                required
                placeholder="0"
                value={formData.estimated_amount}
                onChange={(e) => setFormData({ ...formData, estimated_amount: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border font-mono ios-input"
              />
            </div>
          </div>

          <div>
            <label className="block mb-1 text-slate-400 uppercase tracking-wider text-[11px]">Materials / Items Summary *</label>
            <textarea
              rows={2}
              required
              placeholder="e.g. Aluminium box sections, hinges, screws for project #104"
              value={formData.items_summary}
              onChange={(e) => setFormData({ ...formData, items_summary: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border ios-input leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block mb-1 text-slate-400 uppercase tracking-wider text-[11px]">Expected Delivery</label>
              <input
                type="date"
                value={formData.expected_delivery}
                onChange={(e) => setFormData({ ...formData, expected_delivery: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border ios-input"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-slate-400 uppercase tracking-wider text-[11px]">
                  Status {isCustomStatus && <span className="text-amber-500 font-bold">(Custom)</span>}
                </label>
                {isCustomStatus && (
                  <button
                    type="button"
                    onClick={() => { setIsCustomStatus(false); setFormData({ ...formData, status: 'placed' }); }}
                    className="text-[10px] text-amber-500 font-bold hover:underline cursor-pointer"
                  >
                    Choose from list
                  </button>
                )}
              </div>
              {isCustomStatus ? (
                <div className="relative">
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="Enter custom status..."
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3 py-2 pr-8 rounded-xl border ios-input font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => { setIsCustomStatus(false); setFormData({ ...formData, status: 'placed' }); }}
                    className="absolute right-2 top-2 p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                    title="Cancel custom status"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <select
                  value={formData.status}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setIsCustomStatus(true);
                      setFormData({ ...formData, status: '' });
                    } else {
                      setFormData({ ...formData, status: e.target.value });
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border ios-input cursor-pointer"
                >
                  <option value="placed">Placed (Awaiting Dispatch)</option>
                  <option value="in_transit">In Transit</option>
                  <option value="received">Received / Delivered</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="__custom__" className="text-amber-600 dark:text-amber-400 font-extrabold">+ Custom Status...</option>
                </select>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-slate-400 uppercase tracking-wider text-[11px]">
                  Payment Terms {isCustomPaymentTerms && <span className="text-amber-500 font-bold">(Custom)</span>}
                </label>
                {isCustomPaymentTerms && (
                  <button
                    type="button"
                    onClick={() => { setIsCustomPaymentTerms(false); setFormData({ ...formData, payment_terms: 'Credit 30 Days' }); }}
                    className="text-[10px] text-amber-500 font-bold hover:underline cursor-pointer"
                  >
                    Choose from list
                  </button>
                )}
              </div>
              {isCustomPaymentTerms ? (
                <div className="relative">
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="e.g. Net 45 Days, 30% Advance..."
                    value={formData.payment_terms}
                    onChange={(e) => setFormData({ ...formData, payment_terms: e.target.value })}
                    className="w-full px-3 py-2 pr-8 rounded-xl border ios-input font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => { setIsCustomPaymentTerms(false); setFormData({ ...formData, payment_terms: 'Credit 30 Days' }); }}
                    className="absolute right-2 top-2 p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                    title="Cancel custom payment terms"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <select
                  value={formData.payment_terms}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setIsCustomPaymentTerms(true);
                      setFormData({ ...formData, payment_terms: '' });
                    } else {
                      setFormData({ ...formData, payment_terms: e.target.value });
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border ios-input cursor-pointer"
                >
                  <option value="Credit 30 Days">Credit 30 Days</option>
                  <option value="Credit 15 Days">Credit 15 Days</option>
                  <option value="50% Advance / 50% Delivery">50% Advance / 50% Delivery</option>
                  <option value="100% Advance">100% Advance</option>
                  <option value="Cash on Delivery">Cash on Delivery</option>
                  <option value="__custom__" className="text-amber-600 dark:text-amber-400 font-extrabold">+ Custom Payment Terms...</option>
                </select>
              )}
            </div>
            <div>
              <label className="block mb-1 text-slate-400 uppercase tracking-wider text-[11px]">Vendor Address / Location</label>
              <input
                type="text"
                placeholder="e.g. Ernakulam South"
                value={formData.vendor_address}
                onChange={(e) => setFormData({ ...formData, vendor_address: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border ios-input"
              />
            </div>
          </div>

          <div>
            <label className="block mb-1 text-slate-400 uppercase tracking-wider text-[11px]">Internal Notes</label>
            <textarea
              rows={2}
              placeholder="Any special remarks or delivery instructions..."
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border ios-input"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2 rounded-xl border font-bold ${isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300'}`}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl font-extrabold btn-premium-primary text-white shadow-md shadow-amber-500/25 cursor-pointer"
            >
              {isEditing ? 'Save PO Changes' : 'Create Purchase Order'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}

