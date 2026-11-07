import React, { useState, useEffect, useMemo } from 'react';
import { io } from 'socket.io-client';
import { 
  ClipboardList, CheckCircle2, Clock, AlertTriangle, Send, 
  User, Briefcase, Calendar, ShieldCheck, RefreshCw, Plus, 
  Layers, Check, Eye, AlertCircle, ArrowRight, Wrench, Sparkles, Filter,
  Truck, Navigation, MapPin, MessageSquare, ExternalLink, CalendarDays,
  CornerDownRight, ThumbsUp, MessageCircle, Share2
} from 'lucide-react';
import WorkReportModal from './WorkReportModal';
import WhatsAppDispatchModal from './WhatsAppDispatchModal';
import CompanyScheduleCalendar from './CompanyScheduleCalendar';
import SupervisorForwardModal from './SupervisorForwardModal';

export default function EmployeeWorkstation({
  currentUser,
  theme = 'light',
  onOpenTaskModal
}) {
  const isLight = theme === 'light';

  const isDriverOrFleet = currentUser?.department === 'Fleet & Logistics' || 
    ['Rahul Das', 'Mahin', 'Ashik', 'Stephin'].some(n => (currentUser?.name || '').toLowerCase().includes(n.toLowerCase()));

  const isSupervisorOrLead = [85, 81, 71, 75, 51, 44, 83, 65].includes(Number(currentUser?.id)) ||
    ['sunil aliyar', 'vijesh', 'remanan', 'sukanto', 'joshy vasu', 'devadas', 'akash rana', 'ratheesh k s'].some(n => (currentUser?.name || '').toLowerCase().includes(n));

  // Joshy Vasu (51), Devadas E K (44), Akash Rana (83), Ratheesh K S (65) can allocate tasks to subordinate Sign Technicians
  const canAllocateSignTasks = [51, 44, 83, 65].includes(Number(currentUser?.id)) ||
    ['joshy vasu', 'devadas', 'akash rana', 'ratheesh k s'].some(n => (currentUser?.name || '').toLowerCase().includes(n));

  // Sunil Aliyar (85), Vijesh A V (81) can allocate tasks to fabrication and welding team members
  const isWelderLead = [85, 81].includes(Number(currentUser?.id)) ||
    ['sunil aliyar', 'vijesh'].some(n => (currentUser?.name || '').toLowerCase().includes(n));

  // Remanan N N (71) can allocate tasks to Sunil Aliyar, Vijesh A V, and fabrication & welding team members
  const isRemanan = Number(currentUser?.id) === 71 || (currentUser?.name || '').toLowerCase().includes('remanan');

  // House Keeping: Sunil C M (79) & Binu Ajith (43)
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

  const canAllocateTasks = canAllocateSignTasks || isWelderLead || isRemanan;

  const [reports, setReports] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [completedTasks, setCompletedTasks] = useState([]);
  const [teamReports, setTeamReports] = useState([]);
  const [tasksAllocatedByMe, setTasksAllocatedByMe] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(isDriverOrFleet ? 'trips' : 'allocations'); // 'allocations' | 'completed_tasks' | 'history' | 'schedule' | 'team_reports' | 'allocated_to_team' | 'trips'
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [selectedTaskForReport, setSelectedTaskForReport] = useState(null);
  const [filterPriority, setFilterPriority] = useState('all');

  // Supervisor Actions State
  const [processingReportId, setProcessingReportId] = useState(null);
  const [replyingReportId, setReplyingReportId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [forwardModalReport, setForwardModalReport] = useState(null);

  // Fleet & Logistics Driver Trips State
  const [myTrips, setMyTrips] = useState([]);
  const [tripsLoading, setTripsLoading] = useState(false);
  const [selectedTripModal, setSelectedTripModal] = useState(null);

  const fetchMyReportsAndTasks = async () => {
    if (!currentUser?.id) return;
    try {
      setLoading(true);
      const [resReports, resTasks, resTeam, resAllocated] = await Promise.all([
        fetch(`/api/work-reports?userId=${currentUser.id}`).then(r => r.ok ? r.json() : []).catch(() => []),
        fetch('/api/tasks').then(r => r.ok ? r.json() : []).catch(() => []),
        isSupervisorOrLead 
          ? fetch(`/api/work-reports?userId=${currentUser.id}&includeReceived=true`).then(r => r.ok ? r.json() : []).catch(() => [])
          : Promise.resolve([]),
        canAllocateTasks
          ? fetch(`/api/work-reports?allocatedById=${currentUser.id}`).then(r => r.ok ? r.json() : []).catch(() => [])
          : Promise.resolve([])
      ]);

      setReports(Array.isArray(resReports) ? resReports : []);

      let allocatedList = [];
      if (canAllocateTasks) {
        const fromTasks = Array.isArray(resTasks)
          ? resTasks.filter(t => 
              (Number(t.assigned_by_id) === Number(currentUser.id) || Number(t.delegated_by_id) === Number(currentUser.id)) && 
              Number(t.user_id) !== Number(currentUser.id)
            )
          : [];
        const fromReports = Array.isArray(resAllocated) ? resAllocated : [];
        allocatedList = [...fromTasks, ...fromReports];
      }
      setTasksAllocatedByMe(allocatedList);

      const myTasks = Array.isArray(resTasks)
        ? resTasks.filter(t => Number(t.user_id) === Number(currentUser.id) && t.status !== 'completed')
        : [];
      setTasks(myTasks);

      const myDoneTasks = Array.isArray(resTasks)
        ? resTasks.filter(t => Number(t.user_id) === Number(currentUser.id) && t.status === 'completed')
        : [];
      setCompletedTasks(myDoneTasks);

      if (isSupervisorOrLead && Array.isArray(resTeam)) {
        // Reports submitted by subordinates/team (not self-authored)
        setTeamReports(resTeam.filter(r => Number(r.user_id) !== Number(currentUser.id)));
      }
    } catch (err) {
      console.error('Failed to fetch employee reports or tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchMyTrips = async () => {
    if (!currentUser?.id && !currentUser?.name) return;
    try {
      setTripsLoading(true);
      const res = await fetch(`/api/sourcing/allocations/my-trips?userId=${currentUser.id}&userName=${encodeURIComponent(currentUser.name)}`);
      if (res.ok) {
        const data = await res.json();
        setMyTrips(data || []);
      }
    } catch (err) {
      console.error('Failed to fetch driver trips:', err);
    } finally {
      setTripsLoading(false);
    }
  };

  const handleUpdateTripStatus = async (tripId, nextStatus) => {
    try {
      const res = await fetch(`/api/sourcing/allocations/${tripId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      });
      if (res.ok) {
        fetchMyTrips();
      }
    } catch (err) {
      console.error('Failed to update trip status:', err);
    }
  };

  // Supervisor Quick Accept / Approve Report
  const handleApproveReport = async (reportId) => {
    try {
      setProcessingReportId(reportId);
      const res = await fetch(`/api/work-reports/${reportId}/supervisor-review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supervisor_id: currentUser?.id,
          supervisor_name: currentUser?.name || 'Department Supervisor',
          supervisor_role: currentUser?.specialization || 'Supervisor',
          review_notes: 'Reviewed and accepted by supervisor.',
          review_decision: 'approved'
        })
      });
      if (res.ok) {
        await fetchMyReportsAndTasks();
      }
    } catch (err) {
      console.error('Failed to accept report:', err);
    } finally {
      setProcessingReportId(null);
    }
  };

  // Supervisor Reply / Feedback Submission
  const handleSendReply = async (reportId) => {
    if (!replyText.trim()) return;
    try {
      setProcessingReportId(reportId);
      const res = await fetch(`/api/work-reports/${reportId}/supervisor-review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supervisor_id: currentUser?.id,
          supervisor_name: currentUser?.name || 'Department Supervisor',
          supervisor_role: currentUser?.specialization || 'Supervisor',
          review_notes: replyText.trim(),
          review_decision: 'reply'
        })
      });
      if (res.ok) {
        setReplyingReportId(null);
        setReplyText('');
        await fetchMyReportsAndTasks();
      }
    } catch (err) {
      console.error('Failed to send reply feedback:', err);
    } finally {
      setProcessingReportId(null);
    }
  };

  useEffect(() => {
    fetchMyReportsAndTasks();
    if (isDriverOrFleet) {
      fetchMyTrips();
    }

    const socket = io();
    const handleUpdate = (data) => {
      fetchMyReportsAndTasks();
    };

    const handleTripUpdate = () => {
      if (isDriverOrFleet) fetchMyTrips();
    };

    socket.on('work_report_allocated', handleUpdate);
    socket.on('work_report_submitted', handleUpdate);
    socket.on('work_report_reviewed', handleUpdate);
    socket.on('work_report_forwarded', handleUpdate);
    socket.on('work_report_updated', handleUpdate);
    socket.on('work_report_deleted', handleUpdate);
    socket.on('task_created', handleUpdate);
    socket.on('task_updated', handleUpdate);
    socket.on('trip_scheduled', handleTripUpdate);
    socket.on('trip_scheduled_personal', handleTripUpdate);
    socket.on('sourcing_update', handleTripUpdate);

    return () => {
      socket.off('work_report_allocated', handleUpdate);
      socket.off('work_report_submitted', handleUpdate);
      socket.off('work_report_reviewed', handleUpdate);
      socket.off('work_report_forwarded', handleUpdate);
      socket.off('work_report_updated', handleUpdate);
      socket.off('work_report_deleted', handleUpdate);
      socket.off('task_created', handleUpdate);
      socket.off('task_updated', handleUpdate);
      socket.off('trip_scheduled', handleTripUpdate);
      socket.off('trip_scheduled_personal', handleTripUpdate);
      socket.off('sourcing_update', handleTripUpdate);
      socket.disconnect();
    };
  }, [currentUser?.id, currentUser?.name, isDriverOrFleet, isSupervisorOrLead]);

  // Merge allocated items from employee_work_reports and tasks table
  const pendingReportAllocations = reports.filter(r => r.status === 'pending' || r.status === 'in_progress');
  const mappedTaskAllocations = tasks.map(t => ({
    id: `task-${t.id}`,
    is_task_table: true,
    raw_task_id: t.id,
    title: t.title,
    description: t.description,
    priority: t.priority || 'medium',
    target_date: t.task_date || (t.deadline_at ? t.deadline_at.split('T')[0] : 'Today'),
    shift: 'Day Shift',
    allocated_by_name: t.assigned_by_id ? 'Management' : 'Assigned',
    status: t.status || 'pending',
    category: 'task'
  }));

  const allAllocations = [...pendingReportAllocations, ...mappedTaskAllocations];
  const completedReportAllocations = reports.filter(r => r.status === 'completed' || r.report_status === 'completed_full');
  const mappedCompletedTasks = completedTasks.map(t => ({
    id: `task-${t.id}`,
    is_task_table: true,
    raw_task_id: t.id,
    title: t.title,
    description: t.description,
    priority: t.priority || 'medium',
    target_date: t.task_date || (t.deadline_at ? t.deadline_at.split('T')[0] : 'Completed'),
    completed_at: t.completed_at || t.updated_at,
    total_active_seconds: t.total_active_seconds || 0,
    shift: 'Day Shift',
    allocated_by_name: t.assigned_by_id ? 'Management' : 'Assigned',
    status: 'completed',
    category: 'task'
  }));

  const allCompletedTasks = [...mappedCompletedTasks, ...completedReportAllocations];
  const submittedReports = reports.filter(r => r.status === 'reported' || r.status === 'completed');
  const totalHours = submittedReports.reduce((acc, r) => acc + (Number(r.hours_spent) || 0), 0);

  const displayedAllocations = allAllocations.filter(r => {
    if (filterPriority !== 'all' && r.priority !== filterPriority) return false;
    return true;
  });

  return (
    <div className={`w-full min-h-screen ${isLight ? 'text-slate-900 bg-slate-50/50' : 'text-[#c9d1d9] bg-[#0d1117]'}`}>
      <main className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6">
        
        {/* Profile Banner */}
        <div className={`p-4 sm:p-6 rounded-3xl border shadow-xs relative overflow-hidden transition-all ${
          isLight ? 'bg-white border-slate-200 shadow-slate-100' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center space-x-3.5 sm:space-x-4">
              <div className="w-13 h-13 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 font-black text-xl sm:text-2xl flex items-center justify-center shadow-md shadow-amber-500/20 shrink-0">
                {currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'E'}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <h1 className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white truncate">
                    {currentUser?.name}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-black uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                    {currentUser?.specialization || 'Employee'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    Active &bull; {currentUser?.department || (isHouseKeeping ? 'Facility & Maintenance' : (currentUser?.specialization || 'Active'))}
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium line-clamp-1">
                  Workstation dedicated for Task Allocation, Work Reports &amp; Schedule.
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2 self-stretch sm:self-center justify-end">
              <button
                onClick={fetchMyReportsAndTasks}
                className="p-2 sm:p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition active:scale-95 cursor-pointer shrink-0"
                title="Refresh tasks and reports"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
              {canAllocateTasks ? (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenTaskModal ? onOpenTaskModal() : null}
                    className="px-3.5 sm:px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-md shadow-amber-500/20 transition flex items-center justify-center space-x-1.5 active:scale-95 cursor-pointer shrink-0"
                    title={isRemanan ? "Assign task to Sunil Aliyar, Vijesh A V, and fabrication team members" : isWelderLead ? "Assign task to fabrication and welding team members" : "Assign task to subordinate Sign Technicians"}
                  >
                    <Plus className="w-4 h-4 stroke-[3]" />
                    <span>Assign Task</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenTaskModal ? onOpenTaskModal(currentUser?.id, null, 'self') : null}
                    className="px-3.5 sm:px-4 py-2.5 rounded-xl border border-amber-400/60 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 font-black text-xs shadow-md shadow-amber-500/10 transition flex items-center justify-center space-x-1.5 active:scale-95 cursor-pointer shrink-0"
                    title="Add a self-task for yourself"
                  >
                    <User className="w-4 h-4 stroke-[2.5]" />
                    <span>Add Self Task</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenTaskModal ? onOpenTaskModal(currentUser?.id, null, 'self') : null}
                  className="px-3.5 sm:px-4 py-2.5 rounded-xl border border-amber-400/60 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 font-black text-xs shadow-md shadow-amber-500/10 transition flex items-center justify-center space-x-1.5 active:scale-95 cursor-pointer shrink-0"
                  title="Add a self-task for yourself"
                >
                  <User className="w-4 h-4 stroke-[2.5]" />
                  <span>Add Self Task</span>
                </button>
              )}
              <button
                onClick={() => {
                  setSelectedTaskForReport(null);
                  setIsSubmitModalOpen(true);
                }}
                className="flex-1 sm:flex-none px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-black text-xs shadow-md shadow-emerald-500/20 transition flex items-center justify-center space-x-2 active:scale-95 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Give Work Report</span>
              </button>
            </div>
          </div>

          {/* Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3.5 mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className={`p-3 rounded-2xl border ${isLight ? 'bg-amber-50/50 border-amber-200' : 'bg-amber-950/20 border-amber-800/40'}`}>
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Pending Work Tasks
              </span>
              <div className="text-xl sm:text-2xl font-black font-mono text-amber-600 dark:text-amber-400 mt-0.5">
                {allAllocations.length}
              </div>
            </div>

            <div className={`p-3 rounded-2xl border ${isLight ? 'bg-emerald-50/50 border-emerald-200' : 'bg-emerald-950/20 border-emerald-800/40'}`}>
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Reports Submitted
              </span>
              <div className="text-xl sm:text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                {submittedReports.length}
              </div>
            </div>

            <div className={`p-3 rounded-2xl border ${isLight ? 'bg-blue-50/50 border-blue-200' : 'bg-blue-950/20 border-blue-800/40'}`}>
              <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Completed Tasks
              </span>
              <div className="text-xl sm:text-2xl font-black font-mono text-blue-600 dark:text-blue-400 mt-0.5">
                {allCompletedTasks.length}
              </div>
            </div>

            <div className={`p-3 rounded-2xl border ${isLight ? 'bg-purple-50/50 border-purple-200' : 'bg-purple-950/20 border-purple-800/40'}`}>
              <span className="text-[10px] font-black uppercase tracking-wider text-purple-600 dark:text-purple-400">
                Total Hours Logged
              </span>
              <div className="text-xl sm:text-2xl font-black font-mono text-purple-600 dark:text-purple-400 mt-0.5">
                {totalHours} hrs
              </div>
            </div>
          </div>
        </div>

        {/* Workstation Navigation Tabs - Scrollable on Mobile */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-2">
          <div className="flex items-center space-x-1.5 sm:space-x-2 overflow-x-auto no-scrollbar py-1 shrink min-w-0">
            {(isDriverOrFleet || myTrips.length > 0) && (
              <button
                type="button"
                onClick={() => setActiveTab('trips')}
                className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer whitespace-nowrap select-none shrink-0 ${
                  activeTab === 'trips'
                    ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <Truck className="w-4 h-4" />
                <span>My Scheduled Trips</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/20 font-black">
                  {myTrips.filter(t => t.status === 'scheduled' || t.status === 'on_trip').length}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('allocations')}
              className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer whitespace-nowrap select-none shrink-0 ${
                activeTab === 'allocations'
                  ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              <span>Allocated Tasks</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/20 font-black">
                {allAllocations.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('completed_tasks')}
              className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer whitespace-nowrap select-none shrink-0 ${
                activeTab === 'completed_tasks'
                  ? 'bg-emerald-600 text-white font-black shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Completed Tasks</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/20 font-black">
                {allCompletedTasks.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer whitespace-nowrap select-none shrink-0 ${
                activeTab === 'history'
                  ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Work Reports History</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/20 font-black">
                {submittedReports.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('schedule')}
              className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer whitespace-nowrap select-none shrink-0 ${
                activeTab === 'schedule'
                  ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
              <span>Company Schedule &amp; Calendar</span>
            </button>

            {canAllocateTasks && (
              <button
                type="button"
                onClick={() => setActiveTab('allocated_to_team')}
                className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer whitespace-nowrap select-none shrink-0 ${
                  activeTab === 'allocated_to_team'
                    ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                    : 'text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                }`}
              >
                <ClipboardList className="w-4 h-4" />
                <span>Tasks Allocated to Team</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/10 dark:bg-white/15 font-black">
                  {tasksAllocatedByMe.length}
                </span>
              </button>
            )}

            {isSupervisorOrLead && (
              <button
                type="button"
                onClick={() => setActiveTab('team_reports')}
                className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer whitespace-nowrap select-none shrink-0 ${
                  activeTab === 'team_reports'
                    ? 'bg-indigo-600 text-white font-black shadow-xs'
                    : 'text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Team Reports for Review</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 font-black">
                  {teamReports.length}
                </span>
              </button>
            )}
          </div>

          {activeTab === 'allocations' && (
            <div className="flex items-center space-x-2 self-end sm:self-center">
              <span className="text-xs font-bold text-slate-400">Priority:</span>
              <select
                value={filterPriority}
                onChange={(e) => setFilterPriority(e.target.value)}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                  isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700'
                }`}
              >
                <option value="all">All Priorities</option>
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Normal</option>
                <option value="low">Low</option>
              </select>
            </div>
          )}
        </div>

        {/* TAB 0: DRIVER FLEET TRIPS */}
        {activeTab === 'trips' && (
          <div className="space-y-4">
            {tripsLoading ? (
              <div className="p-12 text-center text-xs text-slate-400 font-semibold">
                Loading your scheduled trips...
              </div>
            ) : myTrips.length === 0 ? (
              <div className="p-12 text-center border border-dashed rounded-3xl border-slate-300 dark:border-slate-800">
                <Truck className="w-10 h-10 mx-auto text-amber-500 mb-2 opacity-60" />
                <h3 className="text-sm font-extrabold text-slate-700 dark:text-slate-300">
                  No Scheduled Trips at the Moment
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  When new trips or logistics allocations are dispatched to you, you will receive real-time notifications here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myTrips.map(trip => {
                  const isOnTrip = trip.status === 'on_trip';
                  const isCompleted = trip.status === 'completed';
                  const isScheduled = trip.status === 'scheduled';

                  return (
                    <div
                      key={trip.id}
                      className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col justify-between space-y-3.5 ${
                        isOnTrip
                          ? isLight ? 'bg-amber-50/60 border-amber-300 ring-1 ring-amber-400/40' : 'bg-[#1c1917] border-amber-600/60 ring-1 ring-amber-500/20'
                          : isCompleted
                          ? isLight ? 'bg-white/95 border-slate-200 opacity-80' : 'bg-[#161b22]/95 border-[#30363d] opacity-80'
                          : isLight ? 'bg-white border-slate-200 hover:border-amber-400' : 'bg-[#161b22] border-[#30363d] hover:border-amber-500'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                            isOnTrip
                              ? 'bg-amber-500 text-slate-950 border-amber-400 animate-pulse'
                              : isCompleted
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                              : 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30'
                          }`}>
                            {isOnTrip ? '● ON TRIP' : trip.status}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-slate-400">
                            {trip.allocation_no || `TRIP-${trip.id}`}
                          </span>
                        </div>

                        <h3 className="font-heading font-black text-base text-slate-900 dark:text-white">
                          {trip.client_name || trip.drop_location || trip.purpose}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
                          {trip.purpose}
                        </p>

                        <div className="grid grid-cols-2 gap-2 mt-3 p-3 rounded-xl bg-slate-50 dark:bg-[#0d1117] border border-slate-100 dark:border-slate-800 text-xs">
                          <div>
                            <span className="text-[10px] font-bold text-slate-400 uppercase">Assigned Vehicle</span>
                            <div className="font-extrabold text-slate-800 dark:text-slate-200 truncate mt-0.5">
                              {trip.vehicle_name}
                            </div>
                            <div className="font-mono font-bold text-amber-600 dark:text-amber-400 text-[11px]">
                              {trip.vehicle_reg_no}
                            </div>
                          </div>
                          <div>
                            <span className="text-[10px] font-bold text-slate-400 uppercase">Trip Timing</span>
                            <div className="font-semibold text-slate-700 dark:text-slate-300 mt-0.5">
                              {trip.trip_date}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {trip.start_time || 'Immediate'} &bull; {trip.expected_return || 'Same Day'}
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 space-y-1 text-xs">
                          {trip.pickup_location && (
                            <div className="flex items-center space-x-1.5 text-slate-600 dark:text-slate-400 truncate">
                              <MapPin className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              <span className="truncate"><strong>Pickup:</strong> {trip.pickup_location}</span>
                            </div>
                          )}
                          {trip.drop_location && (
                            <div className="flex items-center space-x-1.5 text-slate-600 dark:text-slate-400 truncate">
                              <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                              <span className="truncate"><strong>Destination:</strong> {trip.drop_location}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-slate-400 text-[10px] font-medium">
                          By {trip.allocated_by_name || 'Ajeesh Vijayan'}
                        </span>

                        <div className="flex items-center space-x-2">
                          <button
                            type="button"
                            onClick={() => setSelectedTripModal(trip)}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 font-extrabold text-[11px] flex items-center space-x-1 cursor-pointer transition border border-emerald-500/30"
                          >
                            <span>📲 WhatsApp</span>
                          </button>

                          {isScheduled && (
                            <button
                              type="button"
                              onClick={() => handleUpdateTripStatus(trip.id, 'on_trip')}
                              className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs shadow-xs cursor-pointer transition flex items-center space-x-1"
                            >
                              <span>Start Trip</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {isOnTrip && (
                            <button
                              type="button"
                              onClick={() => handleUpdateTripStatus(trip.id, 'completed')}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-xs cursor-pointer transition flex items-center space-x-1"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Complete Trip</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 1: ALLOCATED WORK TASKS */}
        {activeTab === 'allocations' && (
          <div className="space-y-4">
            {loading ? (
              <div className="p-12 text-center text-xs text-slate-400 font-semibold">
                Loading assigned work tasks...
              </div>
            ) : displayedAllocations.length === 0 ? (
              <div className="p-8 sm:p-12 text-center border border-dashed rounded-3xl border-slate-300 dark:border-slate-800 bg-white/50 dark:bg-slate-900/30">
                <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-500 mb-2 opacity-60" />
                <h3 className="text-sm font-extrabold text-slate-700 dark:text-slate-300">
                  All Allocated Tasks Up to Date!
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  There are currently no pending tasks or allocations assigned to you.
                </p>
                {(!canAllocateTasks || isHouseKeeping) ? (
                  <div className="pt-4 flex justify-center">
                    <button
                      type="button"
                      onClick={() => onOpenTaskModal ? onOpenTaskModal(currentUser?.id, null, 'self') : null}
                      className="px-4 py-2 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-400 text-slate-950 transition flex items-center space-x-1.5 cursor-pointer shadow-sm active:scale-95"
                    >
                      <User className="w-4 h-4 stroke-[2.5]" />
                      <span>Add Self Task</span>
                    </button>
                  </div>
                ) : (
                  <div className="pt-4 flex justify-center space-x-2">
                    <button
                      type="button"
                      onClick={() => onOpenTaskModal ? onOpenTaskModal() : null}
                      className="px-4 py-2 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-400 text-slate-950 transition flex items-center space-x-1.5 cursor-pointer shadow-sm active:scale-95"
                    >
                      <Plus className="w-4 h-4 stroke-[3]" />
                      <span>Assign Task</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenTaskModal ? onOpenTaskModal(currentUser?.id, null, 'self') : null}
                      className="px-4 py-2 rounded-xl text-xs font-black border border-amber-400/60 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 transition flex items-center space-x-1.5 cursor-pointer shadow-sm active:scale-95"
                    >
                      <User className="w-4 h-4 stroke-[2.5]" />
                      <span>Add Self Task</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {displayedAllocations.map(task => {
                  const isUrgent = task.priority === 'urgent';
                  const isHigh = task.priority === 'high';

                  return (
                    <div
                      key={task.id}
                      className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col justify-between ${
                        isLight ? 'bg-white border-slate-200 hover:border-amber-400' : 'bg-[#161b22] border-[#30363d] hover:border-amber-600'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                            isUrgent 
                              ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400 animate-pulse'
                              : isHigh 
                                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                                : 'bg-slate-200/60 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                          }`}>
                            {task.priority} Priority
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">
                            Target: <strong>{task.target_date || 'Today'}</strong> ({task.shift || 'Day Shift'})
                          </span>
                        </div>

                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                          {task.title}
                        </h3>

                        {task.description && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 line-clamp-3 leading-relaxed">
                            {task.description}
                          </p>
                        )}

                        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
                          <span>Allocated by: <strong className="text-slate-700 dark:text-slate-300">{task.allocated_by_name || 'Management'}</strong></span>
                          <span className="capitalize">{task.category?.replace('_', ' ') || 'Daily Work'}</span>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 flex items-center justify-end space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTaskForReport(task);
                            setIsSubmitModalOpen(true);
                          }}
                          className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-black text-xs transition shadow-xs flex items-center justify-center space-x-1.5 active:scale-95 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Submit Report for This Work</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 1.5: COMPLETED TASKS ARCHIVE */}
        {activeTab === 'completed_tasks' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Completed Work Tasks Archive
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Review all previously finished and verified tasks and allocations
                </p>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-mono font-black bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 self-start sm:self-auto">
                {allCompletedTasks.length} Completed
              </span>
            </div>

            {allCompletedTasks.length === 0 ? (
              <div className="p-8 sm:p-12 text-center border border-dashed rounded-3xl border-slate-300 dark:border-slate-800 bg-white/50 dark:bg-slate-900/30">
                <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-500/50 mb-2" />
                <h3 className="text-sm font-extrabold text-slate-700 dark:text-slate-300">
                  No Completed Tasks Yet
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  When allocated work tasks are completed or reports are verified, they will be archived here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {allCompletedTasks.map(task => {
                  return (
                    <div
                      key={task.id}
                      className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col justify-between ${
                        isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161b22] border-[#30363d]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center space-x-1">
                            <Check className="w-3 h-3" />
                            <span>Completed</span>
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">
                            {task.completed_at ? new Date(task.completed_at).toLocaleDateString() : (task.target_date || 'Finished')}
                          </span>
                        </div>

                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                          {task.title}
                        </h3>

                        {(task.description || task.report_summary) && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 line-clamp-3 leading-relaxed">
                            {task.description || task.report_summary}
                          </p>
                        )}

                        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
                          <span>Allocated by: <strong className="text-slate-700 dark:text-slate-300">{task.allocated_by_name || 'Management'}</strong></span>
                          {task.total_active_seconds > 0 ? (
                            <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                              {Math.floor(task.total_active_seconds / 3600)}h {Math.floor((task.total_active_seconds % 3600) / 60)}m logged
                            </span>
                          ) : task.hours_spent ? (
                            <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                              {task.hours_spent} hrs spent
                            </span>
                          ) : (
                            <span className="capitalize">{task.category?.replace('_', ' ') || 'Daily Work'}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: WORK REPORTS HISTORY / REPORTING */}
        {activeTab === 'history' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  My Work Reports &amp; Escalation Tracker
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Track reporting status, supervisor approvals, remarks, and forwarding history
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedTaskForReport(null);
                  setIsSubmitModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs transition cursor-pointer active:scale-95 shadow-xs self-start sm:self-auto flex items-center space-x-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Give Daily Work Report</span>
              </button>
            </div>

            {submittedReports.length === 0 ? (
              <div className="p-8 sm:p-12 text-center border border-dashed rounded-3xl border-slate-300 dark:border-slate-800 bg-white/50 dark:bg-slate-900/30">
                <Clock className="w-10 h-10 mx-auto text-slate-400 mb-2 opacity-50" />
                <h3 className="text-sm font-extrabold text-slate-700 dark:text-slate-300">
                  No Submitted Reports Yet
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  Once you submit your daily work reports, they will appear here with live supervisor feedback and approval statuses.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTaskForReport(null);
                    setIsSubmitModalOpen(true);
                  }}
                  className="mt-4 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs transition cursor-pointer active:scale-95 shadow-xs inline-flex items-center space-x-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Give Daily Work Report</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3.5">
                {submittedReports.map(rep => {
                  let flowData = {};
                  try {
                    if (rep.reporting_flow_data) {
                      flowData = typeof rep.reporting_flow_data === 'string'
                        ? JSON.parse(rep.reporting_flow_data)
                        : rep.reporting_flow_data;
                    }
                  } catch (e) {}

                  const isApproved = rep.status === 'completed' || rep.current_reporting_stage === 'approved_by_supervisor' || rep.current_reporting_stage === 'reviewed_by_md';
                  const isForwarded = Boolean(rep.current_reporting_stage && rep.current_reporting_stage.startsWith('forwarded_to'));

                  return (
                    <div
                      key={rep.id}
                      className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                        isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                              {rep.title}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                              isApproved
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                : isForwarded
                                ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
                                : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                            }`}>
                              {isApproved ? '✓ Approved' : isForwarded ? `↗ ${rep.current_reporting_stage?.replace(/_/g, ' ')}` : '● Pending Review'}
                            </span>
                          </div>
                          <h4 className="text-sm font-black text-slate-900 dark:text-white mt-1">
                            {rep.report_summary || 'Work Completed'}
                          </h4>
                        </div>
                        <div className="text-left sm:text-right text-xs">
                          <span className="text-slate-400">Submitted: </span>
                          <strong className="text-slate-700 dark:text-slate-300 font-mono">
                            {rep.report_submission_time ? new Date(rep.report_submission_time).toLocaleString() : 'Logged'}
                          </strong>
                        </div>
                      </div>

                      {rep.report_details && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed mt-2">
                          {rep.report_details}
                        </p>
                      )}

                      {/* Supervisor Reply / Remark Callout */}
                      {rep.review_notes && (
                        <div className="mt-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start space-x-2 text-xs">
                          <MessageSquare className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-extrabold text-amber-700 dark:text-amber-300">
                              Supervisor Remark / Reply:
                            </span>
                            <p className="text-slate-700 dark:text-slate-300 mt-0.5 italic">
                              "{rep.review_notes}"
                            </p>
                            {rep.current_reviewer_name && (
                              <span className="text-[10px] text-slate-400 mt-1 block font-medium">
                                Signed off by {rep.current_reviewer_name}
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold">Hours Spent:</span>
                          <p className="font-extrabold text-amber-600 dark:text-amber-400">{rep.hours_spent || 0} hrs</p>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold">Progress:</span>
                          <p className="font-extrabold text-emerald-600 dark:text-emerald-400">{rep.progress_percent || 100}%</p>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold">Materials Used:</span>
                          <p className="font-semibold truncate">{rep.materials_used || 'None'}</p>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold">Status:</span>
                          <p className="font-extrabold capitalize text-slate-700 dark:text-slate-300">
                            {(rep.report_status || 'completed_full').replace('_', ' ')}
                          </p>
                        </div>
                      </div>

                      {rep.obstacles_remarks && (
                        <div className="mt-2 text-xs bg-slate-100 dark:bg-slate-800/60 p-2.5 rounded-xl text-slate-600 dark:text-slate-300">
                          <strong>Remarks / Notes:</strong> {rep.obstacles_remarks}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: COMPANY SCHEDULE & CALENDAR */}
        {activeTab === 'schedule' && (
          <div className="space-y-4">
            <CompanyScheduleCalendar
              currentUser={currentUser}
              theme={theme}
              onAssignTask={onOpenTaskModal}
            />
          </div>
        )}

        {/* TAB 4: SUPERVISOR TEAM REPORTS REVIEW (Sunil Aliyar, Vijesh A V, Remanan N N) */}
        {activeTab === 'team_reports' && isSupervisorOrLead && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-xs flex items-center justify-between">
              <div>
                <span className="font-black text-indigo-700 dark:text-indigo-300 uppercase tracking-wider block">
                  Subordinate &amp; Team Work Reports
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  Review reports from fabrication welders and team members. Accept, reply, or forward to higher management.
                </span>
              </div>
              <button
                type="button"
                onClick={fetchMyReportsAndTasks}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-xs hover:bg-slate-50 transition cursor-pointer"
              >
                Refresh
              </button>
            </div>

            {teamReports.length === 0 ? (
              <div className="p-12 text-center border border-dashed rounded-3xl border-slate-300 dark:border-slate-800 bg-white/50 dark:bg-slate-900/30">
                <CheckCircle2 className="w-10 h-10 mx-auto text-indigo-500 mb-2 opacity-50" />
                <h3 className="text-sm font-extrabold text-slate-700 dark:text-slate-300">
                  No Team Reports Awaiting Review
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  When welders (like Ajith Ravi) or site team members submit daily reports to you, they will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {teamReports.map(rep => {
                  const isRepApproved = rep.status === 'completed' || rep.current_reporting_stage === 'approved_by_supervisor';
                  const isRepForwarded = Boolean(rep.current_reporting_stage && rep.current_reporting_stage.startsWith('forwarded_to'));
                  const isProcessing = processingReportId === rep.id;
                  const isReplying = replyingReportId === rep.id;

                  return (
                    <div
                      key={rep.id}
                      className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                        isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161b22] border-[#30363d]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                        <div className="flex items-center space-x-3">
                          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-black text-xs flex items-center justify-center shrink-0">
                            {rep.employee_name ? rep.employee_name.charAt(0).toUpperCase() : 'W'}
                          </div>
                          <div>
                            <div className="flex items-center space-x-2">
                              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                                {rep.employee_name}
                              </h4>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                                {rep.employee_specialization || rep.department || 'Welder'}
                              </span>
                            </div>
                            <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mt-0.5">
                              {rep.title}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center space-x-2">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                            isRepApproved
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                              : isRepForwarded
                              ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
                              : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                          }`}>
                            {isRepApproved ? '✓ Accepted & Approved' : isRepForwarded ? `↗ ${rep.current_reporting_stage?.replace(/_/g, ' ')}` : '● Pending Review'}
                          </span>
                        </div>
                      </div>

                      {rep.report_summary && (
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-1">
                          "{rep.report_summary}"
                        </p>
                      )}

                      {rep.report_details && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 whitespace-pre-wrap leading-relaxed">
                          {rep.report_details}
                        </p>
                      )}

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold">Hours Spent:</span>
                          <p className="font-extrabold text-amber-600 dark:text-amber-400">{rep.hours_spent || 0} hrs</p>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold">Progress:</span>
                          <p className="font-extrabold text-emerald-600 dark:text-emerald-400">{rep.progress_percent || 100}%</p>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold">Materials Used:</span>
                          <p className="font-semibold truncate">{rep.materials_used || 'None'}</p>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold">Remarks:</span>
                          <p className="font-medium truncate">{rep.obstacles_remarks || 'None'}</p>
                        </div>
                      </div>

                      {/* Display Existing Review Notes */}
                      {rep.review_notes && (
                        <div className="mt-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs flex items-start space-x-2">
                          <MessageSquare className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-bold text-slate-700 dark:text-slate-300">Remark History:</span>
                            <p className="text-slate-600 dark:text-slate-400 italic mt-0.5">{rep.review_notes}</p>
                          </div>
                        </div>
                      )}

                      {/* Inline Reply Text Box */}
                      {isReplying && (
                        <div className="mt-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                            Reply / Remarks to {rep.employee_name}:
                          </label>
                          <textarea
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder="Write your feedback, verification notes, or instructions for this report..."
                            rows={2}
                            className={`w-full p-2.5 rounded-xl text-xs border focus:outline-hidden focus:ring-2 focus:ring-indigo-500 ${
                              isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700'
                            }`}
                          />
                          <div className="flex items-center justify-end space-x-2">
                            <button
                              type="button"
                              onClick={() => {
                                setReplyingReportId(null);
                                setReplyText('');
                              }}
                              className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={isProcessing || !replyText.trim()}
                              onClick={() => handleSendReply(rep.id)}
                              className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition cursor-pointer flex items-center space-x-1.5 disabled:opacity-50"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>{isProcessing ? 'Sending...' : 'Send Reply'}</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Action Buttons: Accept / Reply / Forward */}
                      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2">
                        {!isReplying && (
                          <button
                            type="button"
                            onClick={() => {
                              setReplyingReportId(rep.id);
                              setReplyText(rep.review_notes || '');
                            }}
                            className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs transition flex items-center space-x-1.5 cursor-pointer active:scale-95"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-indigo-500" />
                            <span>Reply / Remark</span>
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isProcessing || isRepApproved}
                          onClick={() => handleApproveReport(rep.id)}
                          className={`px-3.5 py-1.5 rounded-xl font-black text-xs transition flex items-center space-x-1.5 cursor-pointer active:scale-95 ${
                            isRepApproved
                              ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 cursor-not-allowed'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isRepApproved ? 'Accepted' : 'Accept Report'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setForwardModalReport(rep)}
                          className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs transition flex items-center space-x-1.5 shadow-xs cursor-pointer active:scale-95"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Forward to Higher Tier</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: TASKS ALLOCATED TO TEAM (Sign Technicians Lead or Welder Leads) */}
        {activeTab === 'allocated_to_team' && canAllocateTasks && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="font-black text-amber-700 dark:text-amber-300 uppercase tracking-wider block">
                  {isRemanan ? 'Tasks Allocated to Supervisors & Fabrication Team' : isWelderLead ? 'Tasks Allocated to Welders & Fabrication Team' : 'Tasks Allocated to Technicians'}
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  {isRemanan
                    ? 'Track tasks you assigned to Sunil Aliyar, Vijesh A V, and fabrication & welding team members.'
                    : isWelderLead
                    ? 'Track tasks you assigned to fabrication and welding team members.'
                    : 'Track tasks you assigned to Nav Raj Rana, Pappu Kumar Rana, Rahul R Nair, Raj Kumar Rana, and Raju Rana.'}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={fetchMyReportsAndTasks}
                  className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-xs hover:bg-slate-50 transition cursor-pointer"
                >
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={() => onOpenTaskModal ? onOpenTaskModal() : null}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition cursor-pointer flex items-center space-x-1"
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span>Assign Task</span>
                </button>
              </div>
            </div>

            {tasksAllocatedByMe.length === 0 ? (
              <div className="p-12 text-center border border-dashed rounded-3xl border-slate-300 dark:border-slate-800 bg-white/50 dark:bg-slate-900/30">
                <ClipboardList className="w-10 h-10 mx-auto text-amber-500 mb-2 opacity-50" />
                <h3 className="text-sm font-extrabold text-slate-700 dark:text-slate-300">
                  No Tasks Allocated Yet
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  {isRemanan
                    ? 'Click the button below to assign tasks directly to Sunil Aliyar, Vijesh A V, or your fabrication and welding team members.'
                    : isWelderLead
                    ? 'Click the button below to assign tasks directly to your fabrication and welding team members.'
                    : 'Click the button below to assign fabrication and signage tasks directly to Nav Raj Rana, Pappu Kumar Rana, Rahul R Nair, Raj Kumar Rana, or Raju Rana.'}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenTaskModal ? onOpenTaskModal() : null}
                  className="mt-4 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition cursor-pointer inline-flex items-center space-x-1.5"
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span>Assign New Task</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3.5">
                {tasksAllocatedByMe.map(task => {
                  const isDone = task.status === 'completed' || task.status === 'reported';
                  return (
                    <div
                      key={task.id}
                      className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                        isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161b22] border-[#30363d]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-black text-slate-900 dark:text-white">
                              {task.title}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                              isDone
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                            }`}>
                              {isDone ? '✓ Completed / Reported' : '● Pending Work'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                              <User className="w-3.5 h-3.5" />
                              Assigned to: <strong>{task.user_name || task.employee_name || 'Sign Technician'}</strong>
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              Target: {task.task_date || task.target_date || 'Today'}
                            </span>
                          </div>
                        </div>
                        {task.status === 'pending' && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm(`Cancel task "${task.title}"?`)) return;
                              const delUrl = (task.user_name || task.assigned_by_id) ? `/api/tasks/${task.id}` : `/api/work-reports/${task.id}`;
                              await fetch(delUrl, { method: 'DELETE' });
                              fetchMyReportsAndTasks();
                            }}
                            className="text-xs text-rose-500 hover:text-rose-700 font-bold p-1 self-start sm:self-auto cursor-pointer"
                            title="Cancel this task allocation"
                          >
                            Cancel Allocation
                          </button>
                        )}
                      </div>
                      {task.description && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed mt-2">
                          {task.description}
                        </p>
                      )}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold">Priority:</span>
                          <p className="font-extrabold capitalize text-slate-700 dark:text-slate-300">{task.priority || 'medium'}</p>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold">Shift:</span>
                          <p className="font-extrabold text-slate-700 dark:text-slate-300">{task.shift || 'Day Shift'}</p>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold">Category:</span>
                          <p className="font-semibold text-slate-700 dark:text-slate-300">{(task.category || 'daily_work').replace('_', ' ')}</p>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold">Allocated At:</span>
                          <p className="font-mono text-slate-500 text-[11px]">{task.created_at ? new Date(task.created_at).toLocaleDateString() : 'Recent'}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

      </main>

      {/* Submit Work Report Modal */}
      {isSubmitModalOpen && (
        <WorkReportModal
          isOpen={isSubmitModalOpen}
          mode="submit_report"
          reportItem={selectedTaskForReport}
          currentUser={currentUser}
          onClose={() => {
            setIsSubmitModalOpen(false);
            setSelectedTaskForReport(null);
          }}
          onSuccess={() => {
            fetchMyReportsAndTasks();
            setIsSubmitModalOpen(false);
            setSelectedTaskForReport(null);
          }}
          theme={theme}
        />
      )}

      {/* WhatsApp Dispatch Modal */}
      {selectedTripModal && (
        <WhatsAppDispatchModal
          trip={selectedTripModal}
          onClose={() => setSelectedTripModal(null)}
          isLight={isLight}
        />
      )}

      {/* Supervisor Forward Modal */}
      {forwardModalReport && (
        <SupervisorForwardModal
          isOpen={Boolean(forwardModalReport)}
          report={forwardModalReport}
          currentUser={currentUser}
          onClose={() => setForwardModalReport(null)}
          onSuccess={() => {
            setForwardModalReport(null);
            fetchMyReportsAndTasks();
          }}
          theme={theme}
        />
      )}
    </div>
  );
}
