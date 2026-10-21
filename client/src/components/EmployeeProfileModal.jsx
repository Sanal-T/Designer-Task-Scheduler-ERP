import React, { useState, useEffect } from 'react';
import { 
  X, User, Mail, Phone, Briefcase, Calendar, ShieldCheck, 
  ClipboardList, Plus, CheckCircle2, Clock, AlertTriangle, Layers,
  ChevronRight, RefreshCw, FileText
} from 'lucide-react';
import AnimatedModal from './AnimatedModal';
import WorkReportModal from './WorkReportModal';

export default function EmployeeProfileModal({
  isOpen,
  employee,
  currentUser,
  allEmployees = [],
  onClose,
  theme = 'light'
}) {
  if (!isOpen || !employee) return null;

  const isLight = theme === 'light';

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('work_reports'); // 'work_reports' | 'info'
  const [isAllocateOpen, setIsAllocateOpen] = useState(false);
  const [selectedReportView, setSelectedReportView] = useState(null);

  const fetchEmployeeReports = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/work-reports?userId=${employee.id}`);
      if (res.ok) {
        const data = await res.json();
        setReports(data);
      }
    } catch (err) {
      console.error('Failed to load employee work reports:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (employee?.id) {
      fetchEmployeeReports();
    }
  }, [employee?.id]);

  const totalAllocated = reports.length;
  const reportedCount = reports.filter(r => r.status === 'reported' || r.status === 'completed').length;
  const pendingCount = reports.filter(r => r.status === 'pending').length;
  const totalHours = reports.reduce((acc, r) => acc + (Number(r.hours_spent) || 0), 0);

  return (
    <>
      <AnimatedModal onClose={onClose} maxWidth="max-w-2xl" theme={theme}>
        {() => (
          <div className="space-y-5">
            {/* Header / Profile Strip */}
            <div className="flex items-start justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center space-x-3.5">
                <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 font-black text-xl flex items-center justify-center shadow-md">
                  {employee.name ? employee.name.charAt(0).toUpperCase() : 'E'}
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-lg font-black text-slate-900 dark:text-white">
                      {employee.name}
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                      {employee.specialization || employee.role}
                    </span>
                  </div>
                  <div className="flex items-center space-x-3 text-xs text-slate-500 dark:text-slate-400 mt-1">
                    <span>Department: <strong>{employee.department || 'Operations'}</strong></span>
                    <span>&bull;</span>
                    <span className="flex items-center space-x-1">
                      <Mail className="w-3 h-3" />
                      <span>{employee.email || 'No email set'}</span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setIsAllocateOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs transition shadow-sm flex items-center space-x-1.5 active:scale-95 cursor-pointer"
                  title="Allocate Work / Task to this employee"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Allocate Work</span>
                </button>
                <button
                  onClick={onClose}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className={`p-3 rounded-2xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total Allocations</span>
                <div className="text-xl font-black font-mono mt-0.5 text-slate-900 dark:text-white">{totalAllocated}</div>
              </div>
              <div className={`p-3 rounded-2xl border ${isLight ? 'bg-emerald-50/50 border-emerald-200' : 'bg-emerald-950/20 border-emerald-800/40'}`}>
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Reports Given</span>
                <div className="text-xl font-black font-mono mt-0.5 text-emerald-600 dark:text-emerald-400">{reportedCount}</div>
              </div>
              <div className={`p-3 rounded-2xl border ${isLight ? 'bg-amber-50/50 border-amber-200' : 'bg-amber-950/20 border-amber-800/40'}`}>
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">Pending Tasks</span>
                <div className="text-xl font-black font-mono mt-0.5 text-amber-600 dark:text-amber-400">{pendingCount}</div>
              </div>
              <div className={`p-3 rounded-2xl border ${isLight ? 'bg-cyan-50/50 border-cyan-200' : 'bg-cyan-950/20 border-cyan-800/40'}`}>
                <span className="text-[10px] font-black uppercase tracking-wider text-cyan-600 dark:text-cyan-400">Total Hours</span>
                <div className="text-xl font-black font-mono mt-0.5 text-cyan-600 dark:text-cyan-400">{totalHours} hrs</div>
              </div>
            </div>

            {/* Section Header: Work Reports & Allocations */}
            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center space-x-2">
                <ClipboardList className="w-4 h-4 text-amber-500" />
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Work Reports & Allocations
                </h4>
              </div>
              <button
                onClick={fetchEmployeeReports}
                className="text-xs font-semibold text-slate-400 hover:text-amber-500 flex items-center space-x-1 transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {/* Reports List */}
            <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
              {loading ? (
                <div className="p-8 text-center text-xs text-slate-400 font-semibold">
                  Loading work allocations and reports...
                </div>
              ) : reports.length === 0 ? (
                <div className="p-8 text-center border border-dashed rounded-2xl border-slate-300 dark:border-slate-800">
                  <ClipboardList className="w-8 h-8 mx-auto text-slate-400 mb-2 opacity-50" />
                  <p className="text-xs font-bold text-slate-500">No work reports or tasks allocated yet for {employee.name}.</p>
                  <button
                    onClick={() => setIsAllocateOpen(true)}
                    className="mt-3 px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-bold hover:bg-amber-500 hover:text-slate-950 transition"
                  >
                    + Allocate First Work Task
                  </button>
                </div>
              ) : (
                reports.map(rep => {
                  const isReported = rep.status === 'reported' || rep.status === 'completed';
                  return (
                    <div
                      key={rep.id}
                      onClick={() => setSelectedReportView(rep)}
                      className={`p-4 rounded-2xl border transition-all cursor-pointer hover:shadow-md ${
                        isLight ? 'bg-white hover:border-amber-400 border-slate-200' : 'bg-slate-900 hover:border-amber-600 border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-2">
                            <h5 className="text-sm font-extrabold text-slate-900 dark:text-white">
                              {rep.title}
                            </h5>
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                              isReported 
                                ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' 
                                : rep.status === 'in_progress'
                                  ? 'bg-blue-500/20 text-blue-600 dark:text-blue-400'
                                  : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                            }`}>
                              {rep.status}
                            </span>
                            <span className="text-[10px] font-bold text-slate-400 capitalize">
                              {rep.priority} priority
                            </span>
                          </div>

                          {rep.description && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                              {rep.description}
                            </p>
                          )}

                          {/* If Report Given */}
                          {rep.report_summary && (
                            <div className="mt-2 p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-300">
                              <span className="font-extrabold">Report: </span>
                              <span>{rep.report_summary}</span>
                              <span className="ml-2 font-mono text-[10px] text-emerald-600">({rep.hours_spent || 0} hrs logged)</span>
                            </div>
                          )}
                        </div>

                        <div className="text-right pl-3 shrink-0">
                          <div className="text-[11px] font-bold text-slate-400">
                            Target: {rep.target_date || 'N/A'}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {rep.shift || 'Day Shift'}
                          </div>
                          <ChevronRight className="w-4 h-4 ml-auto mt-2 text-slate-400" />
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-400">
              <span>Profile Type: <strong>{employee.role === 'employee' ? 'Task Allocation & Report Profile' : employee.role}</strong></span>
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold transition"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </AnimatedModal>

      {/* Allocate Modal */}
      {isAllocateOpen && (
        <WorkReportModal
          isOpen={isAllocateOpen}
          mode="allocate"
          targetEmployee={employee}
          allEmployees={allEmployees}
          currentUser={currentUser}
          onClose={() => setIsAllocateOpen(false)}
          onSuccess={() => {
            fetchEmployeeReports();
            setIsAllocateOpen(false);
          }}
          theme={theme}
        />
      )}

      {/* View Detail Modal */}
      {selectedReportView && (
        <WorkReportModal
          isOpen={!!selectedReportView}
          mode="view"
          reportItem={selectedReportView}
          currentUser={currentUser}
          onClose={() => setSelectedReportView(null)}
          theme={theme}
        />
      )}
    </>
  );
}
