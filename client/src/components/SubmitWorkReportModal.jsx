import React, { useState } from 'react';
import { 
  X, FileText, Send, Clock, AlertTriangle, CheckCircle2, 
  Layers, User, Briefcase, Calendar, Sparkles
} from 'lucide-react';
import AnimatedModal from './AnimatedModal';

export default function SubmitWorkReportModal({
  isOpen,
  currentUser,
  reportItem = null,
  onClose,
  onSuccess,
  theme = 'light'
}) {
  if (!isOpen) return null;

  const isLight = theme === 'light';
  const todayStr = new Date().toISOString().split('T')[0];

  const [title, setTitle] = useState(reportItem?.title || '');
  const [reportSummary, setReportSummary] = useState(reportItem?.report_summary || reportItem?.description || '');
  const [reportDetails, setReportDetails] = useState(reportItem?.report_details || '');
  const [hoursSpent, setHoursSpent] = useState(reportItem?.hours_spent || 8);
  const [materialsUsed, setMaterialsUsed] = useState(reportItem?.materials_used || '');
  const [obstaclesRemarks, setObstaclesRemarks] = useState(reportItem?.obstacles_remarks || 'All nominal. Operations running smoothly.');
  const [shift, setShift] = useState(reportItem?.shift || 'Day Shift');
  const [targetDate, setTargetDate] = useState(reportItem?.target_date || todayStr);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const quickObstacleOptions = [
    'All nominal. Operations running smoothly.',
    'No issues. Deliverables completed on schedule.',
    'Material delay from supplier. Rescheduled to morning.',
    'Awaiting client sign-off on layout proof.',
    'Site inspection completed with minor rework required.'
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please provide a work report title.');
      return;
    }
    if (!reportSummary.trim() && !reportDetails.trim()) {
      setError('Please provide a summary or details of deliverables.');
      return;
    }

    try {
      setSubmitting(true);
      setError('');

      if (reportItem && reportItem.id) {
        // Update existing report
        const res = await fetch(`/api/work-reports/${reportItem.id}/report`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            report_summary: reportSummary.trim(),
            report_details: reportDetails.trim(),
            hours_spent: Number(hoursSpent) || 8,
            materials_used: materialsUsed.trim(),
            obstacles_remarks: obstaclesRemarks.trim(),
            report_status: 'completed_full',
            progress_percent: 100
          })
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || 'Failed to update report');
        }

        const updated = await res.json();
        if (onSuccess) onSuccess(updated);
        onClose();
      } else {
        // Create new daily report
        const res = await fetch('/api/work-reports', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_id: currentUser?.id,
            allocated_by_id: currentUser?.id,
            allocated_by_name: currentUser?.name || 'Self',
            title: title.trim(),
            description: reportSummary.trim(),
            department: currentUser?.department || '',
            category: 'daily_work',
            priority: 'medium',
            target_date: targetDate,
            shift,
            status: 'pending'
          })
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || 'Failed to create work report');
        }

        const created = await res.json();

        // Submit the detailed report data
        const repRes = await fetch(`/api/work-reports/${created.id}/report`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            report_summary: reportSummary.trim(),
            report_details: reportDetails.trim(),
            hours_spent: Number(hoursSpent) || 8,
            materials_used: materialsUsed.trim(),
            obstacles_remarks: obstaclesRemarks.trim(),
            report_status: 'completed_full',
            progress_percent: 100
          })
        });

        if (!repRes.ok) {
          const data = await repRes.json();
          throw new Error(data.error || 'Failed to log report details');
        }

        const finalized = await repRes.json();
        if (onSuccess) onSuccess(finalized);
        onClose();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatedModal isOpen={isOpen} onClose={onClose} maxWidth="max-w-xl">
      <div className={`p-5 sm:p-6 rounded-3xl border shadow-2xl relative ${
        isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
      }`}>
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black">
                {reportItem ? 'Edit Work Report' : 'Submit Daily Work Report'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Log shift deliverables, actions completed &amp; materials used
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mt-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          
          {/* Title */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Work Title / Core Deliverable: <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Daily Plant Operations, Quotation Pipeline Review, Site ACP Delivery..."
              className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
              }`}
            />
          </div>

          {/* Date, Shift & Hours Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Target Date
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className={`w-full px-2.5 py-1.5 text-xs rounded-xl border focus:outline-none ${
                  isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
                }`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Shift
              </label>
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value)}
                className={`w-full px-2.5 py-1.5 text-xs rounded-xl border font-bold cursor-pointer focus:outline-none ${
                  isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
                }`}
              >
                <option value="Day Shift">Day Shift (9:00 AM - 6:00 PM)</option>
                <option value="Morning Shift">Morning Shift</option>
                <option value="Evening Shift">Evening Shift</option>
                <option value="Night Shift">Night Shift</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Hours Logged
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="24"
                value={hoursSpent}
                onChange={(e) => setHoursSpent(e.target.value)}
                className={`w-full px-2.5 py-1.5 text-xs rounded-xl border focus:outline-none font-bold ${
                  isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
                }`}
              />
            </div>
          </div>

          {/* Executive Summary */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Executive Summary (1-2 sentences): <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={reportSummary}
              onChange={(e) => setReportSummary(e.target.value)}
              placeholder="High-level overview of accomplishments for supervisor / MD review..."
              className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
              }`}
            />
          </div>

          {/* Key Deliverables & Action Points */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Key Deliverables &amp; Details:
            </label>
            <textarea
              rows={3}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="1. Task completed&#10;2. Client follow-up done&#10;3. Materials inspected"
              className={`w-full p-2.5 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none ${
                isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
              }`}
            />
          </div>

          {/* Materials & Resources */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Materials / Equipment / Resources Deployed:
            </label>
            <input
              type="text"
              value={materialsUsed}
              onChange={(e) => setMaterialsUsed(e.target.value)}
              placeholder="e.g. Pickup Truck KL-07-BW-4120, 12 ACP sheets, CNC Cutter #2..."
              className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
              }`}
            />
          </div>

          {/* Work Status & Obstacles */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Status &amp; Notes / Obstacles:
            </label>
            <input
              type="text"
              value={obstaclesRemarks}
              onChange={(e) => setObstaclesRemarks(e.target.value)}
              placeholder="All nominal, or describe any issue encountered..."
              className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
              }`}
            />
            {/* Quick Chips */}
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {quickObstacleOptions.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setObstaclesRemarks(opt)}
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-lg border transition cursor-pointer ${
                    obstaclesRemarks === opt
                      ? 'bg-amber-500 text-white border-amber-500'
                      : isLight
                        ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                        : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-300'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300'
              }`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-600 text-white shadow-md shadow-amber-500/25 transition flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Submitting...' : reportItem ? 'Update Report' : 'Submit Report'}</span>
            </button>
          </div>

        </form>
      </div>
    </AnimatedModal>
  );
}
