import React, { useState, useEffect } from 'react';
import { 
  X, ClipboardList, CheckCircle2, Clock, AlertTriangle, Send, 
  User, Briefcase, Calendar, ShieldCheck, FileText, Layers, Wrench, Check
} from 'lucide-react';
import AnimatedModal from './AnimatedModal';
import SearchableAccountSelect from './SearchableAccountSelect';

export default function WorkReportModal({
  isOpen,
  mode = 'allocate', // 'allocate' | 'submit_report' | 'view'
  targetEmployee = null,
  allEmployees = [],
  reportItem = null,
  currentUser = null,
  onClose,
  onSuccess,
  theme = 'light'
}) {
  if (!isOpen) return null;

  const isLight = theme === 'light';

  // Allocation State
  const [selectedUserId, setSelectedUserId] = useState(
    targetEmployee?.id || reportItem?.user_id || ''
  );
  const [title, setTitle] = useState(reportItem?.title || '');
  const [description, setDescription] = useState(reportItem?.description || '');
  const [category, setCategory] = useState(reportItem?.category || 'daily_work');
  const [priority, setPriority] = useState(reportItem?.priority || 'medium');
  const [targetDate, setTargetDate] = useState(
    reportItem?.target_date || new Date().toISOString().split('T')[0]
  );
  const [shift, setShift] = useState(reportItem?.shift || 'Day Shift');

  // Report Submission State
  const [reportSummary, setReportSummary] = useState(reportItem?.report_summary || '');
  const [reportDetails, setReportDetails] = useState(reportItem?.report_details || '');
  const [hoursSpent, setHoursSpent] = useState(reportItem?.hours_spent || 8);
  const [materialsUsed, setMaterialsUsed] = useState(reportItem?.materials_used || '');
  const [obstaclesRemarks, setObstaclesRemarks] = useState(reportItem?.obstacles_remarks || '');
  const [reportStatus, setReportStatus] = useState(reportItem?.report_status || 'completed_full');
  const [progressPercent, setProgressPercent] = useState(reportItem?.progress_percent || 100);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const selectedEmployeeObj = allEmployees.find(e => String(e.id) === String(selectedUserId)) || targetEmployee;

  const handleAllocateSubmit = async (e) => {
    e.preventDefault();
    if (!selectedUserId) {
      setError('Please select an employee');
      return;
    }
    if (!title.trim()) {
      setError('Please enter work title');
      return;
    }

    try {
      setSubmitting(true);
      setError('');

      const res = await fetch('/api/work-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: selectedUserId,
          allocated_by_id: currentUser?.id,
          allocated_by_name: currentUser?.name || 'Management',
          title: title.trim(),
          description: description.trim(),
          department: selectedEmployeeObj?.department || '',
          category,
          priority,
          target_date: targetDate,
          shift,
          status: 'pending'
        })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to allocate work report');
      }

      const created = await res.json();
      if (onSuccess) onSuccess(created);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!reportSummary.trim() && !reportDetails.trim()) {
      setError('Please enter a summary or details of the work completed.');
      return;
    }

    try {
      setSubmitting(true);
      setError('');

      if (reportItem && reportItem.id) {
        // Update existing allocated report
        const res = await fetch(`/api/work-reports/${reportItem.id}/report`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            report_summary: reportSummary.trim(),
            report_details: reportDetails.trim(),
            hours_spent: Number(hoursSpent) || 0,
            materials_used: materialsUsed.trim(),
            obstacles_remarks: obstaclesRemarks.trim(),
            report_status: reportStatus,
            progress_percent: Number(progressPercent) || 100
          })
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || 'Failed to submit report');
        }

        const updated = await res.json();
        if (onSuccess) onSuccess(updated);
      } else {
        // Direct self-submitted daily report without pre-existing allocation
        const res = await fetch('/api/work-reports', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_id: currentUser?.id,
            allocated_by_id: currentUser?.id,
            allocated_by_name: currentUser?.name || 'Self',
            title: title.trim() || 'Daily Work Report',
            description: description.trim(),
            department: currentUser?.department || '',
            category,
            priority: 'medium',
            target_date: targetDate,
            shift,
            status: 'reported'
          })
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || 'Failed to create report');
        }

        const created = await res.json();

        // Submit the details
        const repRes = await fetch(`/api/work-reports/${created.id}/report`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            report_summary: reportSummary.trim(),
            report_details: reportDetails.trim(),
            hours_spent: Number(hoursSpent) || 0,
            materials_used: materialsUsed.trim(),
            obstacles_remarks: obstaclesRemarks.trim(),
            report_status: reportStatus,
            progress_percent: Number(progressPercent) || 100
          })
        });

        const finalUpdated = await repRes.json();
        if (onSuccess) onSuccess(finalUpdated);
      }

      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatedModal onClose={onClose} maxWidth="max-w-xl" theme={theme}>
      {() => (
        <div className="space-y-5">
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 pr-10">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <ClipboardList className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {mode === 'allocate' 
                    ? 'Allocate Work / Task' 
                    : mode === 'submit_report' 
                      ? 'Submit Work Report' 
                      : 'Work Report Details'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {mode === 'allocate' 
                    ? `Assign work tasks to employee profile for reporting` 
                    : mode === 'submit_report' 
                      ? `Record progress, completed work, hours, and remarks` 
                      : `View allocation details and employee submission`}
                </p>
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* MODE: ALLOCATE WORK */}
          {mode === 'allocate' && (
            <form onSubmit={handleAllocateSubmit} className="space-y-4">
              {/* Target Employee Selection with Instant Search */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Select Employee / Staff Profile <span className="text-amber-500">*</span>
                </label>
                <SearchableAccountSelect
                  accounts={allEmployees}
                  value={selectedEmployeeObj?.name || ''}
                  onChange={(name, acc) => {
                    setSelectedUserId(acc ? acc.id : '');
                    setError('');
                  }}
                  isLight={isLight}
                  placeholder="Type name, welder, technician, driver, operator..."
                />
                {selectedEmployeeObj && (
                  <div className="mt-2 p-2.5 rounded-xl border bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                    <div className="flex items-center space-x-2">
                      <div className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-600 font-extrabold text-xs flex items-center justify-center">
                        {selectedEmployeeObj.name ? selectedEmployeeObj.name.charAt(0) : 'E'}
                      </div>
                      <div>
                        <span className="font-extrabold text-slate-900 dark:text-white block">{selectedEmployeeObj.name}</span>
                        <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">{selectedEmployeeObj.specialization || 'Staff'}</span>
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400 font-medium">{selectedEmployeeObj.department || 'Operations'}</span>
                  </div>
                )}
              </div>

              {/* Work Title */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Work / Task Title *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. MS Frame Welding for Axis Bank Signage or CNC Cutting ACP Sheets"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                    isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                  }`}
                  required
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Work Specifications / Instructions
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide precise dimensions, site location, required materials, or milestones..."
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs transition focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                    isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                  }`}
                />
              </div>

              {/* Category, Priority, Target Date, Shift */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-medium ${
                      isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  >
                    <option value="daily_work">Daily Routine Work</option>
                    <option value="fabrication">Welding & Fabrication</option>
                    <option value="assembly">Signage Production & Assembly</option>
                    <option value="cnc">CNC & Routing</option>
                    <option value="site_work">Site Installation & Civil</option>
                    <option value="maintenance">Maintenance & Housekeeping</option>
                    <option value="fleet">Fleet & Material Transport</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-medium ${
                      isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  >
                    <option value="low">Low Priority</option>
                    <option value="medium">Normal / Standard</option>
                    <option value="high">High Priority</option>
                    <option value="urgent">Urgent / Critical</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Target Date
                  </label>
                  <input
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-medium ${
                      isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Shift
                  </label>
                  <select
                    value={shift}
                    onChange={(e) => setShift(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-medium ${
                      isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  >
                    <option value="Day Shift">Day Shift (09:00 AM - 06:00 PM)</option>
                    <option value="Evening Shift">Evening / Overtime Shift</option>
                    <option value="Night Shift">Night Shift</option>
                  </select>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs transition shadow-md flex items-center space-x-1.5 active:scale-95 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Allocating...' : 'Allocate Work Task'}</span>
                </button>
              </div>
            </form>
          )}

          {/* MODE: SUBMIT WORK REPORT */}
          {mode === 'submit_report' && (
            <form onSubmit={handleReportSubmit} className="space-y-4">
              {/* Linked Task Info */}
              {reportItem ? (
                <div className={`p-3.5 rounded-2xl border ${isLight ? 'bg-amber-50/60 border-amber-200' : 'bg-amber-950/20 border-amber-800/40'}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      Allocated Task
                    </span>
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      Due: {reportItem.target_date || 'Today'}
                    </span>
                  </div>
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-white mt-1">
                    {reportItem.title}
                  </h4>
                  {reportItem.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                      {reportItem.description}
                    </p>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Work Title / Subject
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Daily Fabrication & Site Installation Report"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold ${
                      isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  />
                </div>
              )}

              {/* Report Summary */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Report Summary (Brief) *
                </label>
                <input
                  type="text"
                  value={reportSummary}
                  onChange={(e) => setReportSummary(e.target.value)}
                  placeholder="e.g. Completed frame structure welding, primed and prepared for paint"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold ${
                    isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                  }`}
                  required
                />
              </div>

              {/* Detailed Report */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Detailed Work Report *
                </label>
                <textarea
                  rows={4}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Detail the work carried out today, quantities fabricated, components assembled, test fit results, etc..."
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${
                    isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                  }`}
                  required
                />
              </div>

              {/* Hours Spent & Completion Status */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Hours Spent
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max="24"
                      value={hoursSpent}
                      onChange={(e) => setHoursSpent(e.target.value)}
                      className={`w-full pl-3 pr-8 py-2 rounded-xl border text-xs font-bold ${
                        isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                      }`}
                    />
                    <Clock className="w-3.5 h-3.5 absolute right-2.5 top-2.5 text-slate-400" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Progress: {progressPercent}%
                  </label>
                  <input
                    type="range"
                    min="10"
                    max="100"
                    step="5"
                    value={progressPercent}
                    onChange={(e) => setProgressPercent(e.target.value)}
                    className="w-full mt-2 accent-amber-500 cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Work Status
                  </label>
                  <select
                    value={reportStatus}
                    onChange={(e) => setReportStatus(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-bold ${
                      isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  >
                    <option value="completed_full">Fully Completed</option>
                    <option value="partially_done">In Progress / Partial</option>
                    <option value="delayed">Delayed / Pending Materials</option>
                    <option value="needs_assistance">Needs Assistance</option>
                  </select>
                </div>
              </div>

              {/* Materials Used & Obstacles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Materials / Consumables Used
                  </label>
                  <input
                    type="text"
                    value={materialsUsed}
                    onChange={(e) => setMaterialsUsed(e.target.value)}
                    placeholder="e.g. 2 boxes welding rods, 4 MS pipes 25mm"
                    className={`w-full px-3 py-2 rounded-xl border text-xs ${
                      isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Obstacles / Remarks
                  </label>
                  <input
                    type="text"
                    value={obstaclesRemarks}
                    onChange={(e) => setObstaclesRemarks(e.target.value)}
                    placeholder="e.g. Power fluctuation in afternoon, material received late"
                    className={`w-full px-3 py-2 rounded-xl border text-xs ${
                      isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xs transition shadow-md flex items-center space-x-1.5 active:scale-95 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Submitting Report...' : 'Submit Work Report'}</span>
                </button>
              </div>
            </form>
          )}

          {/* MODE: VIEW DETAILS */}
          {mode === 'view' && reportItem && (
            <div className="space-y-4">
              <div className={`p-4 rounded-2xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    reportItem.status === 'reported' || reportItem.status === 'completed'
                      ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                      : reportItem.status === 'in_progress'
                        ? 'bg-blue-500/20 text-blue-600 dark:text-blue-400'
                        : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                  }`}>
                    {reportItem.status}
                  </span>
                  <span className="text-xs text-slate-400 font-semibold">
                    Target: {reportItem.target_date || 'N/A'} ({reportItem.shift || 'Day Shift'})
                  </span>
                </div>
                <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {reportItem.title}
                </h4>
                {reportItem.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-2">
                    {reportItem.description}
                  </p>
                )}
                <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                  <span>Assigned to: <strong>{reportItem.employee_name || 'Staff'}</strong> ({reportItem.employee_specialization || 'Employee'})</span>
                  <span>Allocated by: <strong>{reportItem.allocated_by_name || 'Management'}</strong></span>
                </div>
              </div>

              {/* Submitted Report Box */}
              {reportItem.report_submission_time ? (
                <div className={`p-4 rounded-2xl border ${isLight ? 'bg-emerald-50/50 border-emerald-200' : 'bg-emerald-950/20 border-emerald-800/40'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-1.5 text-emerald-600 dark:text-emerald-400 font-bold text-xs">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Report Submitted</span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      {new Date(reportItem.report_submission_time).toLocaleString()}
                    </span>
                  </div>
                  {reportItem.report_summary && (
                    <div className="mb-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Summary:</span>
                      <p className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">{reportItem.report_summary}</p>
                    </div>
                  )}
                  {reportItem.report_details && (
                    <div className="mb-3">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Details:</span>
                      <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5 whitespace-pre-wrap">{reportItem.report_details}</p>
                    </div>
                  )}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-emerald-500/20 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400">Hours:</span>
                      <p className="font-extrabold">{reportItem.hours_spent || 0} hrs</p>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400">Progress:</span>
                      <p className="font-extrabold">{reportItem.progress_percent || 100}%</p>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400">Status:</span>
                      <p className="font-extrabold capitalize">{(reportItem.report_status || '').replace('_', ' ')}</p>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400">Materials:</span>
                      <p className="font-semibold text-[11px] truncate">{reportItem.materials_used || 'None logged'}</p>
                    </div>
                  </div>
                  {reportItem.obstacles_remarks && (
                    <div className="mt-2 text-xs bg-amber-500/10 border border-amber-500/20 p-2 rounded-xl text-amber-700 dark:text-amber-300">
                      <strong>Remarks / Obstacles:</strong> {reportItem.obstacles_remarks}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-400">
                  No work report submitted by employee yet.
                </div>
              )}

              <div className="flex justify-end pt-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs hover:bg-slate-300 dark:hover:bg-slate-700 transition"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </AnimatedModal>
  );
}
