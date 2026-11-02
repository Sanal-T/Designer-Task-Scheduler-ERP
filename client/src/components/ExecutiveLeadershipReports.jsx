import React, { useState, useMemo, useEffect } from 'react';
import { 
  FileText, CheckCircle2, Clock, AlertTriangle, Send, User, 
  Briefcase, Calendar, ShieldCheck, Check, Award, MessageSquare, 
  Sparkles, ArrowRight, CornerDownRight, AlertCircle, RefreshCw, 
  Filter, Search, Layers, Plus, ExternalLink, ChevronDown, 
  Building2, ChevronRight
} from 'lucide-react';
import ExecutiveReportReviewModal from './ExecutiveReportReviewModal';

export default function ExecutiveLeadershipReports({
  executiveData,
  onRefresh,
  onOpenTaskModal,
  currentUser,
  theme = 'light'
}) {
  const isLight = theme === 'light';

  const [selectedExecutiveFilter, setSelectedExecutiveFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'awaiting' | 'reviewed'
  const [searchQuery, setSearchQuery] = useState('');
  const [activeReviewReport, setActiveReviewReport] = useState(null);

  const executives = executiveData?.executives || [];
  const reports = executiveData?.reports || [];
  const kpis = executiveData?.kpis || {
    totalReports: 0,
    awaitingReview: 0,
    reviewed: 0,
    totalHours: 0,
    escalations: 0
  };

  // Filtered reports
  const filteredReports = useMemo(() => {
    let list = [...reports];

    if (selectedExecutiveFilter !== 'all') {
      list = list.filter(r => Number(r.user_id) === Number(selectedExecutiveFilter));
    }

    if (statusFilter === 'awaiting') {
      list = list.filter(r => !r.reviewed_at && r.current_reporting_stage !== 'reviewed_by_md');
    } else if (statusFilter === 'reviewed') {
      list = list.filter(r => r.reviewed_at || r.current_reporting_stage === 'reviewed_by_md');
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(r => {
        const titleMatch = (r.title || '').toLowerCase().includes(q);
        const nameMatch = (r.employee_name || '').toLowerCase().includes(q);
        const summaryMatch = (r.report_summary || '').toLowerCase().includes(q);
        const detailsMatch = (r.report_details || '').toLowerCase().includes(q);
        const remarksMatch = (r.obstacles_remarks || '').toLowerCase().includes(q);
        return titleMatch || nameMatch || summaryMatch || detailsMatch || remarksMatch;
      });
    }

    return list;
  }, [reports, selectedExecutiveFilter, statusFilter, searchQuery]);

  return (
    <div className="space-y-6">
      
      {/* Executive Command Strip / Header */}
      <div className={`p-5 sm:p-6 rounded-3xl border transition-all ${
        isLight ? 'bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-white border-amber-500/20 shadow-sm' : 'bg-gradient-to-r from-amber-500/15 via-[#161b22] to-[#161b22] border-[#30363d]'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-[10px] uppercase font-black tracking-widest px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                Official Org Structure Directives
              </span>
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                Tier-1 Executive Supervisory Desk
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black font-heading tracking-tight text-slate-900 dark:text-white">
              Executive Direct Reports & Operational Review
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-2xl font-normal leading-relaxed">
              Mandatory operational dispatches forwarded directly to Managing Director <strong>Manoj P M</strong> from the 4 Departmental Executive Heads.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 shadow-2xs cursor-pointer ${
                  isLight ? 'bg-white hover:bg-slate-50 border-slate-300 text-slate-700' : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-white'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sync Reports</span>
              </button>
            )}

            {onOpenTaskModal && (
              <button
                type="button"
                onClick={() => onOpenTaskModal()}
                className="px-4 py-2 btn-premium-primary text-white text-xs font-extrabold rounded-xl shadow-md shadow-amber-500/25 flex items-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Assign Directive</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-5 gap-3.5">
        
        {/* Total Direct Reports */}
        <div className={`p-4 rounded-2xl border transition-all ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Forwarded</span>
            <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <FileText className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black font-heading font-mono text-slate-900 dark:text-white">
            {kpis.totalReports}
          </div>
          <div className="text-[10px] font-semibold text-slate-500 mt-0.5">Tier-1 Submissions</div>
        </div>

        {/* Awaiting Review */}
        <div 
          onClick={() => setStatusFilter('awaiting')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === 'awaiting' ? 'ring-2 ring-amber-500 shadow-md' : ''
          } ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">Awaiting MD Action</span>
            <div className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center animate-pulse">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black font-heading font-mono text-amber-600 dark:text-amber-400">
            {kpis.awaitingReview}
          </div>
          <div className="text-[10px] font-bold text-amber-600/80 mt-0.5">Directives Required</div>
        </div>

        {/* Reviewed & Acknowledged */}
        <div 
          onClick={() => setStatusFilter('reviewed')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === 'reviewed' ? 'ring-2 ring-emerald-500 shadow-md' : ''
          } ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Reviewed by MD</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black font-heading font-mono text-emerald-600 dark:text-emerald-400">
            {kpis.reviewed}
          </div>
          <div className="text-[10px] font-bold text-emerald-600/80 mt-0.5">Approved & Cleared</div>
        </div>

        {/* Total Hours Worked */}
        <div className={`p-4 rounded-2xl border transition-all ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-400">Verified Hours</span>
            <div className="w-7 h-7 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black font-heading font-mono text-purple-600 dark:text-purple-400">
            {kpis.totalHours}h
          </div>
          <div className="text-[10px] font-semibold text-slate-500 mt-0.5">Executive Execution</div>
        </div>

        {/* Escalations / Obstacles */}
        <div className={`p-4 rounded-2xl border transition-all ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">Escalations</span>
            <div className="w-7 h-7 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black font-heading font-mono text-rose-600 dark:text-rose-400">
            {kpis.escalations}
          </div>
          <div className="text-[10px] font-semibold text-rose-600/80 mt-0.5">Obstacles Flagged</div>
        </div>

      </div>

      {/* Tier-1 Direct Reports Executive Cards Deck */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-500" />
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
              The 4 Tier-1 Direct Supervisory Executives
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">
            Directly accountable to Managing Director
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {executives.map((exec, idx) => {
            const latest = exec.latestReport;
            const hasReport = Boolean(latest);
            const isReportReviewed = latest && (latest.reviewed_at || latest.current_reporting_stage === 'reviewed_by_md');

            return (
              <div 
                key={exec.id || idx}
                className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                  isLight ? 'bg-white border-slate-200 hover:shadow-md' : 'bg-[#161b22] border-[#30363d] hover:border-slate-600'
                }`}
              >
                <div>
                  {/* Executive Header */}
                  <div className="flex items-start justify-between gap-2.5 mb-3">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-400 text-white flex items-center justify-center font-black text-sm shadow-sm">
                        {(exec.name || 'E').slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="text-xs font-black text-slate-900 dark:text-white leading-tight">
                          {exec.name}
                        </h4>
                        <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                          {exec.name?.includes('Arjun') ? 'AI Engineer & Systems Architect' : (exec.designation || exec.title)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mb-3">
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                      Department: <strong className="text-slate-700 dark:text-slate-300">{exec.department}</strong>
                    </span>

                    {/* Status Pill */}
                    {hasReport ? (
                      isReportReviewed ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3" /> Report Reviewed by MD
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 animate-pulse">
                          <Sparkles className="w-3 h-3" /> Awaiting MD Action
                        </span>
                      )
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                        <Clock className="w-3 h-3" /> Awaiting Today's Report
                      </span>
                    )}
                  </div>

                  {/* Latest Report Snippet */}
                  {hasReport && (
                    <div className={`p-2.5 rounded-xl border text-[11px] mb-3 ${
                      isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#1c2128]/80 border-[#30363d]'
                    }`}>
                      <div className="font-bold text-slate-800 dark:text-slate-200 line-clamp-1 mb-1">
                        {latest.title}
                      </div>
                      <div className="text-slate-600 dark:text-slate-400 line-clamp-2 italic text-[10px]">
                        "{latest.report_summary || latest.description}"
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500">
                        <span>{latest.hours_spent ? `${latest.hours_spent} hrs` : '8 hrs'} logged</span>
                        <span>{latest.target_date}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Action Buttons */}
                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {hasReport ? (
                    <button
                      type="button"
                      onClick={() => setActiveReviewReport(latest)}
                      className="flex-1 py-1.5 px-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 text-[11px] font-extrabold transition flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <FileText className="w-3 h-3" />
                      <span>{isReportReviewed ? 'View Details' : 'Review Report'}</span>
                    </button>
                  ) : (
                    <span className="flex-1 text-center py-1.5 text-[11px] font-semibold text-slate-400">
                      No Report Yet
                    </span>
                  )}

                  {onOpenTaskModal && (
                    <button
                      type="button"
                      onClick={() => onOpenTaskModal({ targetUserId: exec.userId })}
                      title="Assign directive to this executive"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className={`p-4 rounded-2xl border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 ${
        isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
      }`}>
        
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search reports, deliverables, milestones, materials, or obstacles..."
            className={`w-full pl-9 pr-4 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500 ${
              isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
            }`}
          />
        </div>

        {/* Selects */}
        <div className="flex flex-wrap items-center gap-2">
          
          {/* Executive Filter */}
          <select
            value={selectedExecutiveFilter}
            onChange={(e) => setSelectedExecutiveFilter(e.target.value)}
            className={`text-xs px-3 py-2 rounded-xl border font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer ${
              isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
            }`}
          >
            <option value="all">All 4 Direct Reports</option>
            {executives.map(e => (
              <option key={e.userId || e.id} value={e.userId || ''}>
                {e.name} ({e.designation || e.title})
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`text-xs px-3 py-2 rounded-xl border font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer ${
              isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
            }`}
          >
            <option value="all">All Statuses ({reports.length})</option>
            <option value="awaiting">Awaiting MD Action ({kpis.awaitingReview})</option>
            <option value="reviewed">Reviewed by MD ({kpis.reviewed})</option>
          </select>
        </div>
      </div>

      {/* Reports Feed List */}
      <div className="space-y-4">
        {filteredReports.length === 0 ? (
          <div className={`p-12 text-center rounded-3xl border ${
            isLight ? 'bg-white border-slate-200 text-slate-500' : 'bg-[#161b22] border-[#30363d] text-slate-400'
          }`}>
            <FileText className="w-10 h-10 mx-auto text-slate-400 mb-2 opacity-50" />
            <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">No Executive Reports Found</h4>
            <p className="text-xs text-slate-500 mt-1">
              {searchQuery ? 'Try clearing your search query or filters.' : 'Direct reports submitted by the 4 key executives will appear here.'}
            </p>
          </div>
        ) : (
          filteredReports.map((report) => {
            const isReviewed = Boolean(report.reviewed_at || report.current_reporting_stage === 'reviewed_by_md');

            return (
              <div 
                key={report.id}
                className={`p-5 sm:p-6 rounded-3xl border transition-all ${
                  isLight ? 'bg-white border-slate-200 shadow-xs hover:border-amber-500/40' : 'bg-[#161b22] border-[#30363d] hover:border-slate-600'
                }`}
              >
                {/* Top Row: Executive Info & Badges */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-400 text-white flex items-center justify-center font-black text-sm shadow-sm">
                      {(report.employee_name || 'E').slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-slate-900 dark:text-white">
                          {report.employee_name}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                          {report.employee_name?.includes('Arjun') ? 'AI Engineer & Systems Architect' : (report.employee_specialization || report.employee_role || report.department)}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 font-medium">
                        Shift: {report.shift || 'Day Shift'} • Target: {report.target_date}
                      </span>
                    </div>
                  </div>

                  {/* Status & Review Pill */}
                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-blue-500" />
                      {report.hours_spent ? `${report.hours_spent} hrs` : '8 hrs'}
                    </span>

                    {isReviewed ? (
                      <span className="text-xs font-bold px-3 py-1 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Reviewed by MD
                      </span>
                    ) : (
                      <span className="text-xs font-bold px-3 py-1 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 animate-pulse flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" /> Awaiting MD Action
                      </span>
                    )}
                  </div>
                </div>

                {/* Middle: Work Directive & Summary */}
                <div className="py-4 space-y-3">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {report.title}
                    </h3>
                    {report.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        {report.description}
                      </p>
                    )}
                  </div>

                  {/* Summary Block */}
                  {report.report_summary && (
                    <div className="p-3.5 rounded-2xl bg-amber-500/5 dark:bg-amber-500/10 border border-amber-500/15 text-xs text-slate-800 dark:text-slate-200">
                      <strong className="text-amber-700 dark:text-amber-400 font-extrabold uppercase text-[10px] tracking-wider block mb-1">
                        Executive Summary:
                      </strong>
                      <span className="italic leading-relaxed font-medium">
                        "{report.report_summary}"
                      </span>
                    </div>
                  )}

                  {/* Itemized Deliverables */}
                  {report.report_details && (
                    <div className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-line pl-3 border-l-2 border-amber-500/40">
                      {report.report_details}
                    </div>
                  )}

                  {/* Obstacles / System Status */}
                  {report.obstacles_remarks && (
                    /^(all nominal|nominal|none|nil|no issues|zero critical|no obstacles)/i.test(report.obstacles_remarks.trim()) ? (
                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-900 dark:text-emerald-200 font-medium flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <div>
                          <strong className="font-bold text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">
                            Operations & System Status:
                          </strong>
                          {report.obstacles_remarks}
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-800 dark:text-rose-300 font-medium flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <div>
                          <strong className="font-bold block text-[10px] uppercase tracking-wider text-rose-700 dark:text-rose-400">
                            Obstacle / Action Needed:
                          </strong>
                          {report.obstacles_remarks}
                        </div>
                      </div>
                    )
                  )}

                  {/* Recorded MD Review & Directive */}
                  {isReviewed && report.review_notes && (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-900 dark:text-emerald-300">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-extrabold text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" /> MD Manoj P M Directives:
                        </span>
                        <span className="text-[10px] text-emerald-600">
                          {report.reviewed_at ? new Date(report.reviewed_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Logged'}
                        </span>
                      </div>
                      <p className="italic">
                        "{report.review_notes}"
                      </p>
                    </div>
                  )}
                </div>

                {/* Bottom Row: Actions */}
                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[11px] font-semibold text-slate-400">
                    Allocated by: <strong>{report.allocated_by_name || 'Management'}</strong>
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveReviewReport(report)}
                      className={`px-4 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 cursor-pointer ${
                        isReviewed
                          ? 'border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                          : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-md shadow-amber-500/20'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{isReviewed ? 'Review Directives' : 'Action & Review Report'}</span>
                    </button>
                  </div>
                </div>

              </div>
            );
          })
        )}
      </div>

      {/* Review Modal */}
      {activeReviewReport && (
        <ExecutiveReportReviewModal
          isOpen={Boolean(activeReviewReport)}
          report={activeReviewReport}
          currentUser={currentUser}
          theme={theme}
          onClose={() => setActiveReviewReport(null)}
          onSuccess={(updated) => {
            if (onRefresh) onRefresh();
          }}
        />
      )}

    </div>
  );
}
