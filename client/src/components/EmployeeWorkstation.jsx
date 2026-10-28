import React, { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { 
  ClipboardList, CheckCircle2, Clock, AlertTriangle, Send, 
  User, Briefcase, Calendar, ShieldCheck, RefreshCw, Plus, 
  Layers, Check, Eye, AlertCircle, ArrowRight, Wrench, Sparkles, Filter,
  Truck, Navigation, MapPin, MessageSquare, ExternalLink
} from 'lucide-react';
import WorkReportModal from './WorkReportModal';
import WhatsAppDispatchModal from './WhatsAppDispatchModal';

export default function EmployeeWorkstation({
  currentUser,
  theme = 'light'
}) {
  const isLight = theme === 'light';

  const isDriverOrFleet = currentUser?.department === 'Fleet & Logistics' || 
    ['Rahul Das', 'Mahin', 'Ashik', 'Stephin'].some(n => (currentUser?.name || '').toLowerCase().includes(n.toLowerCase()));

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(isDriverOrFleet ? 'trips' : 'allocations'); // 'trips' | 'allocations' | 'history'
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [selectedTaskForReport, setSelectedTaskForReport] = useState(null);
  const [filterPriority, setFilterPriority] = useState('all');

  // Fleet & Logistics Driver Trips State
  const [myTrips, setMyTrips] = useState([]);
  const [tripsLoading, setTripsLoading] = useState(false);
  const [selectedTripModal, setSelectedTripModal] = useState(null);

  const fetchMyReports = async () => {
    if (!currentUser?.id) return;
    try {
      setLoading(true);
      const res = await fetch(`/api/work-reports?userId=${currentUser.id}`);
      if (res.ok) {
        const data = await res.json();
        setReports(data);
      }
    } catch (err) {
      console.error('Failed to fetch employee reports:', err);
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

  useEffect(() => {
    fetchMyReports();
    fetchMyTrips();

    const socket = io();
    const handleUpdate = (data) => {
      if (!data || Number(data.user_id) === Number(currentUser?.id) || data.id) {
        fetchMyReports();
      }
    };

    const handleTripUpdate = () => {
      fetchMyTrips();
    };

    socket.on('work_report_allocated', handleUpdate);
    socket.on('work_report_submitted', handleUpdate);
    socket.on('work_report_updated', handleUpdate);
    socket.on('work_report_deleted', handleUpdate);
    socket.on('trip_scheduled', handleTripUpdate);
    socket.on('trip_scheduled_personal', handleTripUpdate);
    socket.on('sourcing_update', handleTripUpdate);

    return () => {
      socket.off('work_report_allocated', handleUpdate);
      socket.off('work_report_submitted', handleUpdate);
      socket.off('work_report_updated', handleUpdate);
      socket.off('work_report_deleted', handleUpdate);
      socket.off('trip_scheduled', handleTripUpdate);
      socket.off('trip_scheduled_personal', handleTripUpdate);
      socket.off('sourcing_update', handleTripUpdate);
      socket.disconnect();
    };
  }, [currentUser?.id, currentUser?.name]);

  const pendingAllocations = reports.filter(r => r.status === 'pending' || r.status === 'in_progress');
  const submittedReports = reports.filter(r => r.status === 'reported' || r.status === 'completed');
  const totalHours = reports.reduce((acc, r) => acc + (Number(r.hours_spent) || 0), 0);

  const displayedAllocations = pendingAllocations.filter(r => {
    if (filterPriority !== 'all' && r.priority !== filterPriority) return false;
    return true;
  });

  return (
    <div className={`w-full ${isLight ? 'text-slate-900' : 'text-[#c9d1d9]'}`}>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Profile Banner */}
        <div className={`p-6 rounded-3xl border shadow-sm relative overflow-hidden ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center space-x-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 font-black text-2xl flex items-center justify-center shadow-md shrink-0">
                {currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'E'}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                    {currentUser?.name}
                  </h1>
                  <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                    {currentUser?.specialization || 'Employee'}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    Active &bull; {currentUser?.department || 'Operations'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
                  Workstation dedicated for Task Allocation & Work Report Submissions.
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2.5 self-start sm:self-center">
              <button
                onClick={fetchMyReports}
                className="p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition active:scale-95"
                title="Refresh tasks and reports"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button
                onClick={() => {
                  setSelectedTaskForReport(null);
                  setIsSubmitModalOpen(true);
                }}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-black text-xs shadow-md transition flex items-center space-x-2 active:scale-95 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Give Work Report</span>
              </button>
            </div>
          </div>

          {/* Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
            <div className={`p-3.5 rounded-2xl border ${isLight ? 'bg-amber-50/50 border-amber-200' : 'bg-amber-950/20 border-amber-800/40'}`}>
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Pending Work Tasks
              </span>
              <div className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400 mt-0.5">
                {pendingAllocations.length}
              </div>
            </div>

            <div className={`p-3.5 rounded-2xl border ${isLight ? 'bg-emerald-50/50 border-emerald-200' : 'bg-emerald-950/20 border-emerald-800/40'}`}>
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Reports Submitted
              </span>
              <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                {submittedReports.length}
              </div>
            </div>

            <div className={`p-3.5 rounded-2xl border ${isLight ? 'bg-blue-50/50 border-blue-200' : 'bg-blue-950/20 border-blue-800/40'}`}>
              <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Total Allocations
              </span>
              <div className="text-2xl font-black font-mono text-blue-600 dark:text-blue-400 mt-0.5">
                {reports.length}
              </div>
            </div>

            <div className={`p-3.5 rounded-2xl border ${isLight ? 'bg-purple-50/50 border-purple-200' : 'bg-purple-950/20 border-purple-800/40'}`}>
              <span className="text-[10px] font-black uppercase tracking-wider text-purple-600 dark:text-purple-400">
                Total Hours Logged
              </span>
              <div className="text-2xl font-black font-mono text-purple-600 dark:text-purple-400 mt-0.5">
                {totalHours} hrs
              </div>
            </div>
          </div>
        </div>

        {/* Workstation Navigation Tabs */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center space-x-2">
            {(isDriverOrFleet || myTrips.length > 0) && (
              <button
                onClick={() => setActiveTab('trips')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-2 cursor-pointer ${
                  activeTab === 'trips'
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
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
              onClick={() => setActiveTab('allocations')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-2 cursor-pointer ${
                activeTab === 'allocations'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              <span>Allocated Work Tasks</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/20 font-black">
                {pendingAllocations.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('history')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-2 cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Work Reports History</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/20 font-black">
                {submittedReports.length}
              </span>
            </button>
          </div>

          {activeTab === 'allocations' && (
            <div className="flex items-center space-x-2">
              <span className="text-xs font-bold text-slate-400 hidden sm:inline">Priority:</span>
              <select
                value={filterPriority}
                onChange={(e) => setFilterPriority(e.target.value)}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold ${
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

        {/* TAB 0: DRIVER FLEET & TRIP DISPATCHES */}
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
                  When new trips or logistics allocations are dispatched to you, you will receive real-time notifications here and on WhatsApp.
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
                      className={`p-5 rounded-2xl border transition-all flex flex-col justify-between space-y-3.5 ${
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

                        {/* Vehicle & Date Details */}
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

                        {/* Route: Pickup & Drop */}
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

                        {trip.notes && (
                          <p className="text-[11px] text-slate-400 mt-2 italic bg-slate-50/50 dark:bg-slate-900/30 p-2 rounded-lg">
                            "{trip.notes}"
                          </p>
                        )}
                      </div>

                      {/* Driver Actions: Start, Complete, WhatsApp */}
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-400 font-medium">
                          By {trip.allocated_by_name || 'Ajeesh Vijayan'}
                        </span>

                        <div className="flex items-center space-x-2">
                          <button
                            type="button"
                            onClick={() => setSelectedTripModal(trip)}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 font-extrabold text-[11px] flex items-center space-x-1 cursor-pointer transition border border-emerald-500/30"
                            title="Open WhatsApp Dispatch Notice"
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
              <div className="p-12 text-center border border-dashed rounded-3xl border-slate-300 dark:border-slate-800">
                <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-500 mb-2 opacity-60" />
                <h3 className="text-sm font-extrabold text-slate-700 dark:text-slate-300">
                  All Allocated Tasks Up to Date!
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  You have reported all pending allocations. You can also give a direct daily work report anytime.
                </p>
                <button
                  onClick={() => {
                    setSelectedTaskForReport(null);
                    setIsSubmitModalOpen(true);
                  }}
                  className="mt-4 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs transition"
                >
                  + Give Direct Daily Report
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {displayedAllocations.map(task => {
                  const isUrgent = task.priority === 'urgent';
                  const isHigh = task.priority === 'high';

                  return (
                    <div
                      key={task.id}
                      className={`p-5 rounded-2xl border transition-all flex flex-col justify-between ${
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
                          onClick={() => {
                            setSelectedTaskForReport(task);
                            setIsSubmitModalOpen(true);
                          }}
                          className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-black text-xs transition shadow-sm flex items-center justify-center space-x-1.5 active:scale-95 cursor-pointer"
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

        {/* TAB 2: WORK REPORTS HISTORY */}
        {activeTab === 'history' && (
          <div className="space-y-4">
            {submittedReports.length === 0 ? (
              <div className="p-12 text-center border border-dashed rounded-3xl border-slate-300 dark:border-slate-800">
                <Clock className="w-10 h-10 mx-auto text-slate-400 mb-2 opacity-50" />
                <h3 className="text-sm font-extrabold text-slate-700 dark:text-slate-300">
                  No Submitted Reports Yet
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Once you submit your daily or task work reports, they will be archived here.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {submittedReports.map(rep => (
                  <div
                    key={rep.id}
                    className={`p-5 rounded-2xl border ${
                      isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                          {rep.title}
                        </span>
                        <h4 className="text-sm font-black text-slate-900 dark:text-white mt-0.5">
                          {rep.report_summary || 'Work Completed'}
                        </h4>
                      </div>
                      <div className="text-right text-xs">
                        <span className="text-slate-400">Reported: </span>
                        <strong className="text-slate-700 dark:text-slate-300 font-mono">
                          {rep.report_submission_time ? new Date(rep.report_submission_time).toLocaleString() : 'Logged'}
                        </strong>
                      </div>
                    </div>

                    {rep.report_details && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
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
                        <span className="text-[10px] text-slate-400 font-bold">Status:</span>
                        <p className="font-extrabold capitalize text-slate-700 dark:text-slate-300">
                          {(rep.report_status || 'completed_full').replace('_', ' ')}
                        </p>
                      </div>
                    </div>

                    {rep.obstacles_remarks && (
                      <div className="mt-2 text-xs bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-xl text-amber-700 dark:text-amber-300 font-medium">
                        <strong>Remarks / Notes:</strong> {rep.obstacles_remarks}
                      </div>
                    )}
                  </div>
                ))}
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
            fetchMyReports();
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
    </div>
  );
}
