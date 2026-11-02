import React, { useState, useEffect } from 'react';
import { 
  CheckCircle2, Clock, AlertTriangle, User, 
  Calendar, ShieldCheck, Check, Sparkles, ArrowRight,
  AlertCircle, RefreshCw, X
} from 'lucide-react';
import AnimatedModal from './AnimatedModal';

export default function ExecutiveReportReviewModal({
  isOpen,
  report,
  currentUser,
  onClose,
  onSuccess,
  theme = 'light'
}) {
  if (!isOpen || !report) return null;

  const isLight = theme === 'light';

  const [reviewNotes, setReviewNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (report) {
      setReviewNotes(report.review_notes || '');
      setErrorMsg('');
    }
  }, [report]);

  const isReviewed = Boolean(report.reviewed_at || report.current_reporting_stage === 'reviewed_by_md');
  const isAwaitingMD = !isReviewed && (report.current_reviewer_name === 'Manoj P M' || report.current_reporting_stage === 'forwarded_to_md' || report.current_reporting_stage === 'awaiting_md_review');

  const remarksText = (report.obstacles_remarks || '').trim();
  const isCleanRemark = !remarksText || /smooth|all good|nominal|running smoothly|no issue|none|nil|zero critical|all clear|on schedule/i.test(remarksText);

  const roleDisplay = report.employee_name?.includes('Arjun') 
    ? 'AI Engineer & Systems Architect'
    : (report.employee_specialization || report.employee_role || report.department || 'Executive Management');

  const isForwarded = Boolean(report.is_forwarded_to_md || report.reporting_flow?.last_forwarded_by);
  const chain = report.reporting_flow?.chain || [];

  const quickTemplates = [
    "Approved as reported. Good progress.",
    "Noted and approved. Proceed as planned.",
    "Directive: Synchronize with operations team."
  ];

  const handleSubmitReview = async (decision = 'approved') => {
    setSubmitting(true);
    setErrorMsg('');

    try {
      const payload = {
        review_notes: reviewNotes.trim() || 'Approved as reported.',
        review_decision: decision,
        md_id: currentUser?.id || 19,
        md_name: currentUser?.name || 'Manoj P M'
      };

      const res = await fetch(`/api/work-reports/${report.id}/md-review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to submit review');
      }

      const updatedReport = await res.json();
      if (onSuccess) {
        onSuccess(updatedReport);
      }
      onClose();
    } catch (err) {
      console.error('Error submitting MD review:', err);
      setErrorMsg(err.message || 'Error saving review');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatedModal onClose={onClose} maxWidth="max-w-lg sm:max-w-xl" theme={theme} zIndex="z-[10005]">
      {({ handleClose }) => (
        <div className="p-1 space-y-4 text-xs">
          
          {/* 1. Header (Simple & Direct) */}
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center space-x-3">
              <div className={`w-10 h-10 rounded-xl text-white flex items-center justify-center font-black text-sm shadow-xs shrink-0 ${
                isForwarded ? 'bg-gradient-to-tr from-indigo-500 to-purple-500' : 'bg-gradient-to-tr from-amber-500 to-orange-400'
              }`}>
                {(report.employee_name || 'E').slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {report.employee_name}
                </h2>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-amber-600 dark:text-amber-400">{roleDisplay}</span>
                  <span className="mx-1.5">•</span>
                  <span>{report.target_date || 'Today'}</span>
                  <span className="mx-1.5">•</span>
                  <strong className="text-slate-700 dark:text-slate-200">{report.hours_spent ? `${report.hours_spent}h` : '8h'} logged</strong>
                </div>
              </div>
            </div>

            {/* Status Pill */}
            <div>
              {isReviewed ? (
                <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Approved
                </span>
              ) : (
                <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 inline-flex items-center gap-1 animate-pulse">
                  <Sparkles className="w-3 h-3" /> Awaiting Review
                </span>
              )}
            </div>
          </div>

          {/* 2. Forwarding Path (Only if forwarded to MD) */}
          {isForwarded && (
            <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900/40 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-indigo-700 dark:text-indigo-300 text-[11px]">
                <ArrowRight className="w-3.5 h-3.5 text-indigo-600" />
                <span>Forwarded by {report.reporting_flow?.last_forwarded_by || 'Supervisor'} ({report.reporting_flow?.last_forwarded_role || 'Head'})</span>
              </div>
              {report.reporting_flow?.last_forwarded_notes && (
                <p className="text-slate-700 dark:text-slate-300 italic text-[11px] pl-5">
                  "{report.reporting_flow.last_forwarded_notes}"
                </p>
              )}
              {chain.length > 0 && (
                <div className="text-[10px] text-slate-400 pl-5 font-mono pt-0.5">
                  Path: {chain.join(' ➔ ')}
                </div>
              )}
            </div>
          )}

          {/* 3. Daily Work Content */}
          <div className="space-y-2.5 py-1">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
              {report.title}
            </h3>

            {report.report_summary && (
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed italic bg-slate-50 dark:bg-[#21262d]/50 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-800">
                "{report.report_summary}"
              </p>
            )}

            {report.report_details && (
              <div className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line text-[11px] pl-1">
                {report.report_details}
              </div>
            )}

            {/* Remarks / Notes (Simple 1-liner) */}
            {remarksText && (
              <div className={`p-2.5 rounded-xl text-[11px] font-medium flex items-center gap-2 ${
                isCleanRemark 
                  ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20' 
                  : 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/25'
              }`}>
                {isCleanRemark ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                <span><strong>Work Remarks:</strong> {remarksText}</span>
              </div>
            )}
          </div>

          {/* 4. Managing Director Decision & Sign-off */}
          {isReviewed ? (
            /* A. If Already Reviewed: Show clean signed-off note */
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 space-y-1">
              <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 font-bold text-[11px]">
                <span className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  Reviewed & Approved by Manoj P M
                </span>
                {report.reviewed_at && (
                  <span className="text-[10px] font-normal text-slate-400">
                    {new Date(report.reviewed_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                  </span>
                )}
              </div>
              {report.review_notes && (
                <p className="text-slate-700 dark:text-slate-300 italic text-[11px] pl-5">
                  "{report.review_notes}"
                </p>
              )}
            </div>
          ) : (
            /* B. If Awaiting Review: Simple quick directive & sign-off */
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block">
                Directives / Notes for Employee (Optional):
              </label>

              {/* Quick 1-click pills */}
              <div className="flex flex-wrap gap-1.5">
                {quickTemplates.map((t, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setReviewNotes(t)}
                    className="text-[10px] font-semibold px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-slate-700 dark:text-slate-300 transition cursor-pointer"
                  >
                    {t}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Optional remark (e.g. Approved as reported)..."
                className={`w-full text-xs px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                  isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
                }`}
              />

              {errorMsg && (
                <div className="text-xs text-rose-600 font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4" />
                  {errorMsg}
                </div>
              )}
            </div>
          )}

          {/* 5. Footer Buttons */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              className={`px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                isLight ? 'border-slate-200 text-slate-600 hover:bg-slate-100' : 'border-[#30363d] text-slate-300 hover:bg-slate-800'
              }`}
            >
              Close
            </button>

            {!isReviewed && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmitReview('approved')}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {submitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>Approve</span>
              </button>
            )}
          </div>

        </div>
      )}
    </AnimatedModal>
  );
}
