import React from 'react';
import { 
  ArrowRightLeft, Share2, CheckCircle2, Clock, AlertTriangle, 
  XCircle, User, Calendar, Zap, FileText, ShieldCheck, Eye, Sparkles 
} from 'lucide-react';
import AnimatedModal from './AnimatedModal';

export default function WorkTransferDetailsModal({ 
  transfer, 
  task = null, 
  onClose, 
  onOpenTaskDetails, 
  onRespondTransfer,
  currentUser = null,
  theme = 'light' 
}) {
  if (!transfer) return null;

  const [responseNote, setResponseNote] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const isLight = theme === 'light';
  const isManagementStaff = currentUser && ['manager', 'management', 'director', 'developer', 'admin'].includes(currentUser.role?.toLowerCase());

  // George Thomas (Senior Interior & Exterior Designer) authorization for Interior & Exterior transfers
  const isGeorgeThomas = Boolean(
    currentUser && (
      Number(currentUser.id) === 13 ||
      (currentUser.name || '').toLowerCase().includes('george')
    )
  );

  const isInteriorTransfer = Boolean(
    transfer && (
      [12, 13, 14, 15].includes(Number(transfer.from_user_id)) ||
      [12, 13, 14, 15].includes(Number(transfer.to_user_id)) ||
      (transfer.from_dept && transfer.from_dept.toLowerCase().includes('interior')) ||
      (transfer.to_dept && transfer.to_dept.toLowerCase().includes('interior')) ||
      (transfer.from_spec && transfer.from_spec.toLowerCase().includes('interior')) ||
      (transfer.to_spec && transfer.to_spec.toLowerCase().includes('interior')) ||
      (task?.department && task.department.toLowerCase().includes('interior')) ||
      (task?.user_specialization && task.user_specialization.toLowerCase().includes('interior'))
    )
  );

  const canApproveTransfer = isManagementStaff || (isGeorgeThomas && isInteriorTransfer);

  // Merge transfer fields with task fields if available
  const projectTitle = task?.title || transfer.task_title || `Task #${transfer.task_id}`;
  const projectDescription = task?.description || transfer.task_description || 'No description provided for this work item.';
  const priority = (task?.priority || transfer.task_priority || 'medium').toLowerCase();
  const taskStatus = (task?.status || transfer.task_status || 'pending').toLowerCase();
  const scheduledDate = task?.task_date || transfer.task_date || 'N/A';
  const deadlineAt = task?.deadline_at || transfer.task_deadline_at;
  const isMidday = (task?.is_midday === 1 || transfer.task_is_midday === 1);
  const activeSeconds = task?.total_active_seconds || transfer.task_total_active_seconds || 0;
  const managerName = task?.assigned_by_name || transfer.assigned_by_name || 'Front Office Dispatch';
  const managerRole = task?.assigned_by_role || transfer.assigned_by_role || 'Front Office Manager';
  const currentDesigner = task?.user_name || transfer.current_designer_name || transfer.to_user_name || 'Staff Member';

  const formatSeconds = (sec = 0) => {
    if (!sec || sec <= 0) return '0.0 hrs';
    const hrs = sec / 3600;
    return `${hrs.toFixed(1)} hrs`;
  };

  const formatTimestamp = (dateStr) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T'));
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return dateStr;
    }
  };

  const formatDeadline = (deadlineStr) => {
    if (!deadlineStr) return 'Standard Delivery';
    try {
      const d = new Date(deadlineStr.includes('T') ? deadlineStr : deadlineStr.replace(' ', 'T'));
      if (isNaN(d.getTime())) return deadlineStr;
      return d.toLocaleString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return deadlineStr;
    }
  };

  const isOverdue = deadlineAt && taskStatus !== 'completed' && (() => {
    try {
      const d = new Date(deadlineAt.includes('T') ? deadlineAt : deadlineAt.replace(' ', 'T'));
      return !isNaN(d.getTime()) && Date.now() > d.getTime();
    } catch {
      return false;
    }
  })();

  const getStatusBadge = (status) => {
    switch (status) {
      case 'accepted':
        return {
          label: 'Permitted & Reassigned',
          icon: CheckCircle2,
          classes: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
        };
      case 'declined':
        return {
          label: 'Transfer Declined',
          icon: XCircle,
          classes: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30'
        };
      default:
        return {
          label: 'Pending Management Permission',
          icon: Clock,
          classes: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
        };
    }
  };

  const statusBadge = getStatusBadge(transfer.status);
  const StatusIcon = statusBadge.icon;

  return (
    <AnimatedModal isOpen={true} onClose={onClose} maxWidth="max-w-3xl" theme={theme}>
      <div className="space-y-5 p-0.5">
        
        {/* Modal Header with pr-14 to ensure complete clearance from top-right close 'X' button */}
        <div className="border-b pb-4 border-slate-200 dark:border-[#30363d] pr-14 space-y-2">
          <div className="flex items-center flex-wrap gap-2">
            <span className="text-[10px] font-mono font-extrabold text-slate-400 uppercase tracking-widest">
              WORK TRANSFER AUDIT
            </span>
            <span className="text-slate-300 dark:text-slate-600 font-bold">&bull;</span>
            <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400">
              Record #{transfer.id}
            </span>
            <span className="text-slate-300 dark:text-slate-600 font-bold">&bull;</span>
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border tracking-wider inline-flex items-center space-x-1.5 ${statusBadge.classes}`}>
              <StatusIcon className="w-3 h-3" />
              <span>{statusBadge.label}</span>
            </span>
          </div>

          <div className="flex items-center space-x-3 pt-0.5">
            <div className="h-10 w-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className={`text-xl font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                Work Delegation Audit Details
              </h2>
              <p className="text-xs text-slate-400 font-medium">
                Complete traceability of peer-to-peer delegation and project specifications
              </p>
            </div>
          </div>
        </div>

        {/* 1. The Delegation Flow (From Designer -> To Designer) */}
        <div className={`p-4 rounded-2xl border space-y-3 ${
          isLight ? 'bg-amber-50/50 border-amber-200/80 text-amber-950' : 'bg-amber-950/20 border-amber-800/40 text-amber-200'
        }`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs font-bold border-b pb-2 border-amber-200/60 dark:border-amber-800/30">
            <span className="flex items-center space-x-1.5 text-amber-600 dark:text-amber-400 font-extrabold uppercase text-[11px] tracking-wider">
              <ArrowRightLeft className="w-4 h-4" />
              <span>Delegation Journey</span>
            </span>
            <span className="text-[11px] text-slate-400 font-medium">
              Requested: <strong className="text-slate-700 dark:text-slate-300 font-semibold">{formatTimestamp(transfer.created_at)}</strong>
            </span>
          </div>

          {/* Peer-to-Peer Visual Route */}
          <div className="flex flex-col sm:flex-row items-center gap-3">
            
            {/* Initiating Designer */}
            <div className={`flex-1 w-full p-3 rounded-xl border ${
              isLight ? 'bg-white border-amber-100 shadow-sm' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
                Initiating Designer (From)
              </div>
              <div className="flex items-center space-x-2.5">
                <div className="h-8 w-8 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-extrabold text-xs shrink-0">
                  <User className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold text-xs text-slate-900 dark:text-white truncate">
                    {transfer.from_user_name}
                  </div>
                  <div className="text-[10px] text-slate-400 font-medium truncate">
                    {transfer.from_user_specialization || 'Graphic Designer'}
                  </div>
                </div>
              </div>
            </div>

            {/* Transfer Direction Indicator */}
            <div className="shrink-0 flex items-center justify-center">
              <div className="w-8 h-8 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/20 shadow-sm">
                <ArrowRightLeft className="w-4 h-4" />
              </div>
            </div>

            {/* Target Designer */}
            <div className={`flex-1 w-full p-3 rounded-xl border ${
              isLight ? 'bg-white border-amber-100 shadow-sm' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
                Target Colleague (To)
              </div>
              <div className="flex items-center space-x-2.5">
                <div className="h-8 w-8 rounded-xl bg-orange-500/10 border border-orange-500/20 text-orange-600 dark:text-orange-400 flex items-center justify-center font-extrabold text-xs shrink-0">
                  <User className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold text-xs text-slate-900 dark:text-white truncate">
                    {transfer.to_user_name}
                  </div>
                  <div className="text-[10px] text-slate-400 font-medium truncate">
                    {transfer.to_user_specialization || 'Graphic Designer'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Stated Reason */}
          <div className={`p-3 rounded-xl border text-xs ${
            isLight ? 'bg-white/90 border-amber-100 text-amber-950 shadow-sm' : 'bg-[#0d1117] border-amber-900/40 text-amber-200 shadow-inner'
          }`}>
            <span className="font-extrabold text-amber-600 dark:text-amber-400 block mb-1">
              Delegation Reason Stated by Designer:
            </span>
            <p className="italic text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
              "{transfer.reason || 'No specific reason provided.'}"
            </p>
          </div>

          {/* Approver & Response Note if present */}
          {(transfer.approved_by_name || transfer.response_note) && (
            <div className={`p-3 rounded-xl border text-xs space-y-1.5 ${
              isLight ? 'bg-white/90 border-amber-100 text-amber-950 shadow-sm' : 'bg-[#161b22] border-[#30363d] text-slate-300'
            }`}>
              {transfer.approved_by_name && (
                <div className="flex items-center space-x-1.5 font-bold">
                  <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>
                    {transfer.status === 'accepted' ? 'Permitted & Authorized by: ' : 'Reviewed by: '}
                    <strong className="text-slate-900 dark:text-white">{transfer.approved_by_name}</strong>
                    {transfer.approved_by_role && (
                      <span className="text-slate-400 font-normal ml-1">({transfer.approved_by_role})</span>
                    )}
                  </span>
                </div>
              )}
              {transfer.response_note && (
                <div className="text-slate-600 dark:text-slate-300">
                  <span className="font-bold text-slate-500 dark:text-slate-400">Response / Management Note: </span>
                  <span>"{transfer.response_note}"</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 2. Full Project & Task Specifications */}
        <div className={`p-4 rounded-2xl border space-y-3.5 ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-2.5 border-slate-200 dark:border-[#30363d]">
            <div className="flex items-center space-x-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              <FileText className="w-4 h-4 text-amber-500" />
              <span>Project & Work Specifications</span>
            </div>

            <div className="flex items-center flex-wrap gap-1.5">
              {isMidday && (
                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 inline-flex items-center">
                  <Zap className="w-3 h-3 mr-1 text-amber-500" />
                  <span>Urgent Mid-day</span>
                </span>
              )}
              
              <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${
                priority === 'high'
                  ? 'bg-rose-500/10 text-rose-600 border-rose-500/20'
                  : priority === 'low'
                  ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                  : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
              }`}>
                {priority.toUpperCase()} PRIORITY
              </span>

              <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${
                taskStatus === 'completed'
                  ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                  : taskStatus === 'incomplete'
                  ? 'bg-rose-500/10 text-rose-600 border-rose-500/20'
                  : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
              }`}>
                {taskStatus.toUpperCase()}
              </span>
            </div>
          </div>

          <div>
            <h3 className={`text-base font-extrabold mb-1 leading-snug ${isLight ? 'text-slate-900' : 'text-white'}`}>
              {projectTitle}
            </h3>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 leading-relaxed whitespace-pre-wrap">
              {projectDescription}
            </p>
          </div>

          {/* Project Details Grid (Generous widths, zero ellipsis clipping) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 pt-1">
            
            {/* Assigned By (Manager) */}
            <div className={`p-3 rounded-xl border flex flex-col justify-between ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
            }`}>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1">
                Dispatched By
              </span>
              <div>
                <div className="flex items-center space-x-1.5 font-bold text-xs text-slate-900 dark:text-white">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span className="leading-tight">{managerName}</span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5 leading-tight">{managerRole}</div>
              </div>
            </div>

            {/* Scheduled Date */}
            <div className={`p-3 rounded-xl border flex flex-col justify-between ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
            }`}>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1">
                Scheduled Date
              </span>
              <div>
                <div className="flex items-center space-x-1.5 font-bold text-xs text-slate-900 dark:text-white">
                  <Calendar className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>{scheduledDate}</span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">Execution target</div>
              </div>
            </div>

            {/* Delivery Deadline */}
            <div className={`p-3 rounded-xl border flex flex-col justify-between ${
              isOverdue
                ? 'bg-rose-500/10 border-rose-500/30'
                : isLight ? 'bg-white border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
            }`}>
              <span className={`text-[10px] font-extrabold uppercase tracking-wider block mb-1 ${
                isOverdue ? 'text-rose-500 animate-pulse' : 'text-slate-400'
              }`}>
                {isOverdue ? 'Overdue Deadline' : 'Work Deadline'}
              </span>
              <div>
                <div className={`flex items-center space-x-1.5 font-bold text-xs ${
                  isOverdue ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'
                }`}>
                  <Clock className={`w-3.5 h-3.5 shrink-0 ${isOverdue ? 'text-rose-500' : 'text-slate-400'}`} />
                  <span className="leading-tight">{formatDeadline(deadlineAt)}</span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">Target completion</div>
              </div>
            </div>

            {/* Active Hours Logged */}
            <div className={`p-3 rounded-xl border flex flex-col justify-between ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
            }`}>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1">
                Logged Work Time
              </span>
              <div>
                <div className="flex items-center space-x-1.5 font-bold text-xs text-amber-600 dark:text-amber-400 font-mono">
                  <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>{formatSeconds(activeSeconds)}</span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">Tracked work time</div>
              </div>
            </div>

          </div>
        </div>

        {/* 3. Management Authorization Action Block */}
        {transfer.status === 'pending' && (
          <div className={`p-4 rounded-2xl border space-y-3 ${
            isLight ? 'bg-amber-50/50 border-amber-200 text-amber-950' : 'bg-amber-950/20 border-amber-800/40 text-amber-200'
          }`}>
            <div className="flex items-center justify-between gap-2 border-b pb-2 border-amber-200/60 dark:border-amber-800/40">
              <div className="flex items-center space-x-2 font-extrabold text-xs text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" />
                <span>{isGeorgeThomas && !isManagementStaff ? 'Senior Designer Transfer Approval' : 'Front Office & Management Authorization'}</span>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                Action Required
              </span>
            </div>

            {canApproveTransfer ? (
              <div className="space-y-3">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isGeorgeThomas && !isManagementStaff ? (
                    <span>
                      As <strong>Senior Interior & Exterior Designer</strong>, you have direct authorization to approve this work transfer from{' '}
                      <strong className="text-slate-900 dark:text-white">{transfer.from_user_name}</strong> to{' '}
                      <strong className="text-slate-900 dark:text-white">{transfer.to_user_name}</strong>, or decline it.
                    </span>
                  ) : (
                    <span>
                      As Front Office / Management staff, you have authorization to permit this work transfer from{' '}
                      <strong className="text-slate-900 dark:text-white">{transfer.from_user_name}</strong> to{' '}
                      <strong className="text-slate-900 dark:text-white">{transfer.to_user_name}</strong>, or decline it.
                    </span>
                  )}
                </p>

                <div>
                  <label className={`block text-[11px] font-bold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    {isGeorgeThomas && !isManagementStaff ? 'Senior Decision / Handover Note (Optional):' : 'Management Response Note (Optional):'}
                  </label>
                  <input
                    type="text"
                    value={responseNote}
                    onChange={(e) => setResponseNote(e.target.value)}
                    placeholder="Add instructions, handover note, or decision reason..."
                    className={`w-full p-2.5 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                      isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                    }`}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    disabled={isSubmitting}
                    onClick={async () => {
                      if (!onRespondTransfer) return;
                      setIsSubmitting(true);
                      await onRespondTransfer(
                        transfer.id, 
                        'decline', 
                        responseNote || (isGeorgeThomas && !isManagementStaff ? 'Declined by Senior Designer George Thomas' : null),
                        currentUser?.id,
                        currentUser?.role
                      );
                      setIsSubmitting(false);
                      onClose();
                    }}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-sm active:scale-95 flex items-center space-x-1.5"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Decline Request</span>
                  </button>

                  <button
                    disabled={isSubmitting}
                    onClick={async () => {
                      if (!onRespondTransfer) return;
                      setIsSubmitting(true);
                      await onRespondTransfer(
                        transfer.id, 
                        'accept', 
                        responseNote || (isGeorgeThomas && !isManagementStaff ? 'Approved by Senior Designer George Thomas' : null),
                        currentUser?.id,
                        currentUser?.role
                      );
                      setIsSubmitting(false);
                      onClose();
                    }}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-sm active:scale-95 flex items-center space-x-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isGeorgeThomas && !isManagementStaff ? 'Approve & Reassign (Senior)' : 'Approve & Permit Transfer'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-white/70 dark:bg-[#161b22]/70 rounded-xl border border-amber-200/50 dark:border-amber-800/30 text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                <span className="font-bold text-amber-600 dark:text-amber-400">Authorization Policy: </span>
                Task transfers cannot be accepted directly by designers. This request is currently awaiting Front Office Managers or Management staff review and permission.
              </div>
            )}
          </div>
        )}

        {/* Modal Footer Controls */}
        <div className="border-t pt-4 border-slate-200 dark:border-[#30363d] flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
          <div className="text-xs text-slate-400 font-medium">
            Audit status: <strong className="text-slate-700 dark:text-slate-200 capitalize">{transfer.status}</strong>
          </div>

          <div className="flex items-center space-x-2.5 w-full sm:w-auto justify-end flex-wrap gap-2">
            {onOpenTaskDetails && (
              <button
                onClick={() => {
                  onClose();
                  onOpenTaskDetails(task || {
                    id: transfer.task_id,
                    title: projectTitle,
                    description: projectDescription,
                    priority,
                    status: taskStatus,
                    task_date: scheduledDate,
                    deadline_at: deadlineAt,
                    is_midday: isMidday ? 1 : 0,
                    total_active_seconds: activeSeconds,
                    assigned_by_name: managerName,
                    assigned_by_role: managerRole,
                    user_name: currentDesigner
                  });
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold border transition flex items-center space-x-1.5 ${
                  isLight 
                    ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300 shadow-sm' 
                    : 'bg-[#161b22] hover:bg-[#30363d] text-[#c9d1d9] border-[#30363d]'
                }`}
              >
                <Eye className="w-3.5 h-3.5 text-amber-500" />
                <span>Open Live Task Details</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="px-5 py-2 btn-premium-primary text-white text-xs font-bold rounded-xl shadow transition active:scale-95"
            >
              Close
            </button>
          </div>
        </div>

      </div>
    </AnimatedModal>
  );
}
