import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  X,
  Search,
  Download,
  ChevronRight,
  ShieldAlert,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  ShieldCheck,
  FileText,
  Truck
} from 'lucide-react';
import { exportAoaToExcel } from '../utils/excelExport';

function formatDateDisplay(dateStr) {
  if (!dateStr) return 'Not Set';
  try {
    const [y, m, d] = dateStr.split('-');
    if (y && m && d) {
      const date = new Date(Number(y), Number(m) - 1, Number(d));
      return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }
  } catch (e) {}
  return dateStr;
}

export default function FleetComplianceWatchModal({
  isOpen,
  onClose,
  reminders,
  onOpenVehicleProfile,
  isLight = true
}) {
  const [filterType, setFilterType] = useState('all'); // 'all' | 'urgent' | 'rc_validity' | 'permit' | 'insurance' | 'pollution' | 'fitness' | 'road_tax' | 'service'
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const allItems = useMemo(() => {
    return reminders?.reminders || [];
  }, [reminders]);

  const urgentCount = useMemo(() => {
    return allItems.filter(i => i.urgency === 'expired' || i.urgency === 'expiring_soon').length;
  }, [allItems]);

  const expiredCount = useMemo(() => {
    return allItems.filter(i => i.urgency === 'expired').length;
  }, [allItems]);

  const filteredItems = useMemo(() => {
    let list = allItems;
    if (filterType === 'urgent') {
      list = list.filter(i => i.urgency === 'expired' || i.urgency === 'expiring_soon');
    } else if (filterType === 'rc_validity') {
      list = list.filter(i => i.doc_type === 'rc_validity');
    } else if (filterType === 'permit') {
      list = list.filter(i => i.doc_type === 'permit');
    } else if (filterType === 'insurance') {
      list = list.filter(i => i.doc_type === 'insurance');
    } else if (filterType === 'pollution') {
      list = list.filter(i => i.doc_type === 'pollution');
    } else if (filterType === 'fitness') {
      list = list.filter(i => i.doc_type === 'fitness');
    } else if (filterType === 'road_tax') {
      list = list.filter(i => i.doc_type === 'road_tax');
    } else if (filterType === 'service') {
      list = list.filter(i => i.doc_type === 'service');
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(i => 
        (i.vehicle_name || '').toLowerCase().includes(q) ||
        (i.vehicle_reg_no || '').toLowerCase().includes(q) ||
        (i.label || '').toLowerCase().includes(q) ||
        (i.doc_no || '').toLowerCase().includes(q) ||
        (i.provider || '').toLowerCase().includes(q)
      );
    }

    return [...list].sort((a, b) => {
      const da = a.days_remaining !== null && a.days_remaining !== undefined ? a.days_remaining : 999999;
      const db = b.days_remaining !== null && b.days_remaining !== undefined ? b.days_remaining : 999999;
      return da - db;
    });
  }, [allItems, filterType, searchQuery]);

  const handleExport = () => {
    if (!filteredItems.length) return;
    const headers = [
      'Vehicle Name',
      'Registration No',
      'Compliance Item',
      'Document / Policy No',
      'Provider / Agency',
      'Expiry Date',
      'Days Remaining',
      'Status'
    ];
    const rows = filteredItems.map(i => [
      i.vehicle_name,
      i.vehicle_reg_no,
      i.label,
      i.doc_no || (i.doc_type === 'service' ? 'Scheduled Checkpoint' : 'Pending Upload'),
      i.provider || (i.doc_type === 'service' ? 'Authorized Service Center' : '—'),
      i.expiry_date || 'Not Set',
      i.days_remaining !== null ? i.days_remaining : '—',
      i.urgency === 'expired' ? 'EXPIRED' : i.urgency === 'expiring_soon' ? 'DUE WITHIN 30 DAYS' : i.urgency === 'not_set' ? 'DATE NOT SET' : 'ACTIVE / VALID'
    ]);
    exportAoaToExcel([headers, ...rows], `Fleet_Compliance_Schedule_${new Date().toISOString().split('T')[0]}`);
  };

  const uniqueVehicleCount = useMemo(() => {
    return new Set(allItems.map(i => i.vehicle_id)).size || 4;
  }, [allItems]);

  if (!isOpen) return null;

  return typeof document !== 'undefined' ? createPortal(
    <div 
      onClick={onClose}
      className="fixed inset-0 z-[120] flex items-center justify-center p-2 sm:p-4 md:p-6 modal-backdrop-overlay animate-backdrop-fade overscroll-contain modal-scroll-lock"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-6xl max-h-[92vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden transition-all duration-200 transform ${
          isLight ? 'bg-white border-slate-200 text-slate-900 shadow-slate-900/25' : 'bg-[#161b22] border-[#30363d] text-[#e6edf3] shadow-black/80'
        }`}
      >
        {/* MODAL HEADER */}
        <div className={`px-5 sm:px-6 py-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 ${
          isLight ? 'bg-slate-50/90 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
        }`}>
          <div className="flex items-start sm:items-center space-x-3.5">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 flex items-center justify-center font-black shadow-lg shadow-amber-500/25 shrink-0">
              <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                <h2 className="font-heading font-black text-lg sm:text-xl tracking-tight">
                  Fleet Expiry &amp; Compliance Schedule
                </h2>
                {urgentCount > 0 && (
                  <span className="font-mono text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 animate-pulse">
                    {urgentCount} Due within 30 Days
                  </span>
                )}
                {expiredCount > 0 && (
                  <span className="font-mono text-[11px] font-black px-2.5 py-0.5 rounded-full bg-rose-500 text-white animate-pulse">
                    {expiredCount} Expired
                  </span>
                )}
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                  {allItems.length} Milestones Tracked
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Centralized 1-month advance compliance calendar for Insurance, Pollution, Fitness, Road Tax, and Service schedules across all company vehicles.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0 self-end sm:self-auto">
            <button
              type="button"
              onClick={handleExport}
              title="Download Compliance Excel Report"
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold flex items-center space-x-1.5 cursor-pointer text-slate-700 dark:text-slate-200 shadow-2xs transition active:scale-95"
            >
              <Download className="w-3.5 h-3.5 text-amber-500" />
              <span>Export Excel</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Close (Esc)"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer transition active:scale-95"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* CONTROLS: CATEGORY TABS & SEARCH BAR */}
        <div className={`px-5 sm:px-6 py-2.5 border-b flex flex-col md:flex-row md:items-center justify-between gap-2.5 shrink-0 ${
          isLight ? 'bg-slate-50/50 border-slate-200' : 'bg-[#1c2128] border-[#30363d]'
        }`}>
          {/* Category Filter Tabs */}
          <div className="flex items-center space-x-1 overflow-x-auto no-scrollbar scroll-smooth py-0.5">
            {[
              { id: 'all', label: 'All', count: allItems.length },
              { id: 'urgent', label: '30-Day Watch', count: urgentCount, isUrgent: urgentCount > 0 },
              { id: 'rc_validity', label: 'RC Validity', count: allItems.filter(i => i.doc_type === 'rc_validity').length },
              { id: 'permit', label: 'Permit', count: allItems.filter(i => i.doc_type === 'permit').length },
              { id: 'road_tax', label: 'Road Tax', count: allItems.filter(i => i.doc_type === 'road_tax').length },
              { id: 'insurance', label: 'Insurance', count: allItems.filter(i => i.doc_type === 'insurance').length },
              { id: 'pollution', label: 'Pollution', count: allItems.filter(i => i.doc_type === 'pollution').length },
              { id: 'fitness', label: 'Fitness', count: allItems.filter(i => i.doc_type === 'fitness').length },
              { id: 'service', label: 'Service', count: allItems.filter(i => i.doc_type === 'service').length }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 shrink-0 cursor-pointer select-none ${
                  filterType === tab.id
                    ? 'bg-amber-500 text-slate-950 shadow-xs font-black'
                    : isLight
                    ? 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200 hover:text-slate-900'
                    : 'bg-[#21262d] text-slate-300 hover:bg-[#30363d] border border-[#30363d] hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                  filterType === tab.id
                    ? 'bg-slate-950/20 text-slate-950'
                    : tab.isUrgent
                    ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                }`}>
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-56 shrink-0">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search vehicle or cert..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full pl-8 pr-7 py-1.5 rounded-xl text-xs font-semibold border ${
                isLight ? 'bg-white border-slate-200 focus:border-amber-500 text-slate-900' : 'bg-[#161b22] border-slate-700 focus:border-amber-400 text-white'
              } outline-hidden shadow-2xs transition`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white p-0.5"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* MODAL TABLE BODY */}
        <div className="flex-1 overflow-y-auto overscroll-contain modal-scroll-lock p-4 sm:p-6">
          <div className="border rounded-2xl overflow-x-auto shadow-xs border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs border-collapse min-w-[760px]">
              <thead>
                <tr className={`border-b text-[11px] font-extrabold uppercase tracking-wider ${
                  isLight ? 'bg-slate-50 text-slate-600 border-slate-200' : 'bg-[#1c2128] text-slate-400 border-slate-800'
                }`}>
                  <th className="py-3 px-4 w-[24%]">Vehicle</th>
                  <th className="py-3 px-4 w-[20%]">Compliance Item</th>
                  <th className="py-3 px-4 w-[22%]">Certificate / Provider</th>
                  <th className="py-3 px-4 w-[13%] font-mono">Expiry Date</th>
                  <th className="py-3 px-4 w-[13%] text-center">Status</th>
                  <th className="py-3 px-4 w-[8%] text-right">Action</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-slate-800'}`}>
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400 font-semibold">
                      No compliance items match your current filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item, idx) => {
                    const isExp = item.urgency === 'expired';
                    const isSoon = item.urgency === 'expiring_soon';
                    const isNotSet = item.urgency === 'not_set' || item.days_remaining === null;

                    return (
                      <tr 
                        key={idx}
                        className={`transition ${
                          isExp
                            ? 'bg-rose-500/5 hover:bg-rose-500/10'
                            : isSoon
                            ? 'bg-amber-500/5 hover:bg-amber-500/10'
                            : 'hover:bg-slate-500/5'
                        }`}
                      >
                        {/* 1. Vehicle Column */}
                        <td className="py-3 px-4">
                          <div className="font-extrabold text-slate-900 dark:text-white leading-tight">
                            {item.vehicle_name}
                          </div>
                          <div className="inline-block mt-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-black tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            {item.vehicle_reg_no}
                          </div>
                        </td>

                        {/* 2. Compliance Item */}
                        <td className="py-3 px-4">
                          <span className="font-bold text-slate-800 dark:text-slate-200 block">
                            {item.label}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-400 capitalize">
                            {item.doc_type ? item.doc_type.replace(/_/g, ' ') : 'Milestone'}
                          </span>
                        </td>

                        {/* 3. Certificate / Provider Column (Combined to prevent horizontal crowding) */}
                        <td className="py-3 px-4">
                          <div className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                            {item.doc_no ? (
                              item.doc_no
                            ) : item.doc_type === 'service' ? (
                              <span className="font-sans text-[11px] font-medium text-slate-600 dark:text-slate-400">Scheduled Service Check</span>
                            ) : (
                              <span className="font-sans text-[11px] text-slate-400 italic">Pending Upload</span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[220px] mt-0.5">
                            {item.provider || (item.doc_type === 'service' ? 'Authorized Service Station' : 'Motor Vehicles Dept')}
                          </div>
                        </td>

                        {/* 4. Expiry Date */}
                        <td className="py-3 px-4 font-mono font-bold whitespace-nowrap text-slate-700 dark:text-slate-300">
                          {formatDateDisplay(item.expiry_date)}
                        </td>

                        {/* 5. Status / Urgency */}
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          {isNotSet ? (
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700">
                              Date Not Set
                            </span>
                          ) : isExp ? (
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-500 text-white animate-pulse shadow-2xs">
                              Expired ({Math.abs(item.days_remaining)}d ago)
                            </span>
                          ) : isSoon ? (
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40">
                              Due in {item.days_remaining}d
                            </span>
                          ) : (
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                              Valid ({item.days_remaining}d)
                            </span>
                          )}
                        </td>

                        {/* 6. Action Column (Always fully visible with plenty of space) */}
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onOpenVehicleProfile(item.vehicle_id, 'compliance')}
                            className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs transition shadow-xs cursor-pointer flex items-center space-x-1 ml-auto active:scale-95 shrink-0"
                            title="View vehicle profile & renewal dates"
                          >
                            <span>View</span>
                            <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* MODAL FOOTER */}
        <div className={`px-5 sm:px-6 py-3 border-t flex items-center justify-between shrink-0 ${
          isLight ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-[#21262d] border-[#30363d] text-slate-400'
        }`}>
          <div className="text-xs font-medium">
            Showing <strong className="text-slate-900 dark:text-white">{filteredItems.length}</strong> of <strong className="text-slate-900 dark:text-white">{allItems.length}</strong> compliance milestones across {uniqueVehicleCount} fleet vehicles.
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold cursor-pointer transition active:scale-95 text-slate-700 dark:text-slate-300"
          >
            Close Window
          </button>
        </div>
      </div>
    </div>,
    document.body
  ) : null;
}
