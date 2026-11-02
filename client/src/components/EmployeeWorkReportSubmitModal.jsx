import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, CheckCircle2, Clock, AlertTriangle, Send, User, Briefcase, 
  Calendar, ShieldCheck, FileText, Check, Award, MessageSquare, 
  Sparkles, ArrowRight, CornerDownRight, AlertCircle, RefreshCw,
  Plus, Layers, Building2
} from 'lucide-react';
import AnimatedModal from './AnimatedModal';
import { getEmployeeReportingManager } from '../utils/companyHierarchy';

export default function EmployeeWorkReportSubmitModal({
  isOpen,
  allEmployees = [],
  currentUser = null,
  preselectedUserId = null,
  onClose,
  onSuccess,
  theme = 'light'
}) {
  if (!isOpen) return null;

  const isLight = theme === 'light';
  const isCurrentUserMD = currentUser?.role === 'director' || 
    Number(currentUser?.id) === 19 || 
    ['manoj p m', 'manoj', 'manoj pm'].includes((currentUser?.name || '').trim().toLowerCase());

  // Filter out Managing Director: MD is the Company Head and never submits daily work reports to anyone
  const eligibleEmployees = useMemo(() => {
    return (allEmployees || []).filter(emp => {
      const r = (emp.role || '').toLowerCase();
      const n = (emp.name || '').trim().toLowerCase();
      return r !== 'director' && Number(emp.id) !== 19 && n !== 'manoj p m' && n !== 'manoj';
    });
  }, [allEmployees]);

  const [selectedUserId, setSelectedUserId] = useState(() => {
    if (preselectedUserId) return preselectedUserId;
    if (!isCurrentUserMD && currentUser?.id) return currentUser.id;
    return eligibleEmployees[0]?.id || '';
  });
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetDate, setTargetDate] = useState(new Date().toISOString().split('T')[0]);
  const [shift, setShift] = useState('Day Shift (9:00 AM - 6:00 PM)');
  const [hoursSpent, setHoursSpent] = useState(8.0);
  const [reportSummary, setReportSummary] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [materialsUsed, setMaterialsUsed] = useState('');
  const [obstaclesRemarks, setObstaclesRemarks] = useState('All operations nominal. Zero critical exceptions.');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const selectedUser = useMemo(() => {
    return eligibleEmployees.find(u => Number(u.id) === Number(selectedUserId)) 
      || allEmployees.find(u => Number(u.id) === Number(selectedUserId)) 
      || null;
  }, [eligibleEmployees, allEmployees, selectedUserId]);

  // Compute reporting chain dynamically
  const reportingInfo = useMemo(() => {
    if (!selectedUser) return { reportingManager: 'General Manager Anish Kumar ➔ Managing Director Manoj P M', department: 'Operations' };
    return getEmployeeReportingManager(selectedUser);
  }, [selectedUser]);

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Please enter a work title or goal name.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      const payload = {
        user_id: Number(selectedUserId),
        title: title.trim(),
        description: description.trim(),
        department: selectedUser?.department || reportingInfo.department || 'Operations',
        shift,
        target_date: targetDate,
        hours_spent: Number(hoursSpent) || 8.0,
        report_summary: reportSummary.trim() || title.trim(),
        report_details: reportDetails.trim(),
        materials_used: materialsUsed.trim(),
        obstacles_remarks: obstaclesRemarks.trim(),
        report_status: 'completed_full',
        progress_percent: 100
      };

      const res = await fetch('/api/work-reports/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to submit report');
      }

      const created = await res.json();
      if (onSuccess) onSuccess(created);
      onClose();
    } catch (err) {
      console.error('Error submitting report:', err);
      setErrorMsg(err.message || 'Error submitting report');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatedModal onClose={onClose} maxWidth="max-w-2xl sm:max-w-3xl" theme={theme} zIndex="z-[10005]">
      {({ handleClose }) => (
        <form onSubmit={handleSubmit} className="space-y-4">
          
          {/* Header */}
          <div className="pb-3 border-b border-slate-100 dark:border-slate-800 pr-8">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center font-black shadow-md shadow-amber-500/20">
                <FileText className="w-5 h-5 stroke-[2.3]" />
              </div>
              <div>
                <h2 className="text-lg font-black font-heading text-slate-900 dark:text-white">
                  {isCurrentUserMD ? 'Log Operational Staff Work Report' : 'Submit Official Daily Work Report'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isCurrentUserMD 
                    ? 'Managing Director administrative desk: record daily shift deliverables on behalf of field staff & crews.'
                    : 'Logs daily deliverables into the corporate supervisory reporting hierarchy.'}
                </p>
              </div>
            </div>
          </div>

          {/* Reporting Chain Auto-Preview */}
          <div className={`p-3.5 rounded-2xl border ${
            isLight ? 'bg-amber-50/70 border-amber-500/20 text-amber-950' : 'bg-amber-500/10 border-amber-500/25 text-amber-200'
          }`}>
            <div className="flex items-center gap-2 mb-1 text-[11px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">
              <ShieldCheck className="w-4 h-4" />
              Automated Supervisory Reporting Chain
            </div>
            {reportingInfo.isApexHead ? (
              <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
                Apex Authority: Managing Director is the Head of the Company and does not report to anyone.
              </p>
            ) : (
              <p className="text-xs font-semibold">
                Forwarded to: <strong className="underline decoration-amber-400 font-bold">{reportingInfo.reportingManager}</strong>
              </p>
            )}
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5">
              Department: {selectedUser?.department || reportingInfo.department || 'Operations'}
            </span>
          </div>

          {/* Employee Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Employee / Submitter *
              </label>
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className={`w-full text-xs p-2.5 rounded-xl border font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                  isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
                }`}
              >
                {eligibleEmployees.map(emp => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.specialization || emp.role} • {emp.department || 'Staff'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Target Date *
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className={`w-full text-xs p-2.5 rounded-xl border font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                  isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
                }`}
              />
            </div>
          </div>

          {/* Work Title */}
          <div>
            <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
              Work Title / Operational Goal *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. CNC Router Acrylic Letter Cutting & ACP Grooving"
              required
              className={`w-full text-xs p-2.5 rounded-xl border font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
              }`}
            />
          </div>

          {/* Shift & Hours */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Shift Schedule
              </label>
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value)}
                className={`w-full text-xs p-2.5 rounded-xl border font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                  isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
                }`}
              >
                <option value="Day Shift (9:00 AM - 6:00 PM)">Day Shift (9:00 AM - 6:00 PM)</option>
                <option value="Morning Shift (8:00 AM - 5:00 PM)">Morning Shift (8:00 AM - 5:00 PM)</option>
                <option value="Night / Overtime Shift">Night / Overtime Shift</option>
                <option value="Site Installation Shift">Site Installation Shift</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Hours Logged
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="24"
                value={hoursSpent}
                onChange={(e) => setHoursSpent(e.target.value)}
                className={`w-full text-xs p-2.5 rounded-xl border font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                  isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
                }`}
              />
            </div>
          </div>

          {/* Executive Summary */}
          <div>
            <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
              Executive Summary of Work Done
            </label>
            <textarea
              value={reportSummary}
              onChange={(e) => setReportSummary(e.target.value)}
              placeholder="Brief executive overview of accomplishments..."
              rows={2}
              className={`w-full text-xs p-2.5 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none ${
                isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
              }`}
            />
          </div>

          {/* Itemized Deliverables */}
          <div>
            <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
              Detailed Deliverables & Operational Milestones (1 per line)
            </label>
            <textarea
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="1. Completed cutting of 20 ACP panels&#10;2. Verified dimensional alignment with CAD drawings&#10;3. Cleaned vacuum bed and lubricated linear rails"
              rows={3}
              className={`w-full text-xs p-2.5 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none font-mono ${
                isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
              }`}
            />
          </div>

          {/* Materials & Obstacles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Materials / Tools Deployed
              </label>
              <input
                type="text"
                value={materialsUsed}
                onChange={(e) => setMaterialsUsed(e.target.value)}
                placeholder="e.g. 4mm ACP, Acrylic sheets, 6mm router bit"
                className={`w-full text-xs p-2.5 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                  isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
                }`}
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Obstacles / Operational Remarks
              </label>
              <input
                type="text"
                value={obstaclesRemarks}
                onChange={(e) => setObstaclesRemarks(e.target.value)}
                placeholder="e.g. All nominal, or note any site delays"
                className={`w-full text-xs p-2.5 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                  isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
                }`}
              />
            </div>
          </div>

          {errorMsg && (
            <div className="text-xs text-rose-600 font-semibold flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4" />
              {errorMsg}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
                isLight ? 'border-slate-200 text-slate-600 hover:bg-slate-100' : 'border-[#30363d] text-slate-300 hover:bg-slate-800'
              }`}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-md shadow-amber-500/25 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {submitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>{isCurrentUserMD ? 'Record Staff Work Report' : 'Submit Daily Report'}</span>
            </button>
          </div>

        </form>
      )}
    </AnimatedModal>
  );
}
