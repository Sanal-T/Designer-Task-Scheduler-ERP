import React, { useState, useMemo } from 'react';
import { 
  Building2, Users, ShieldCheck, ChevronDown, ChevronRight, 
  Search, ArrowRight, UserCheck, Eye, Layers, ExternalLink, 
  Briefcase, Wrench, Truck, Palette, Sparkles, Filter, CheckCircle2
} from 'lucide-react';
import { COMPANY_ORGANIZATION, getEmployeeReportingManager } from '../utils/companyHierarchy';

export default function CompanyOrgStructureView({
  allEmployees = [],
  currentUser,
  onOpenProfileModal,
  theme = 'light'
}) {
  const isLight = theme === 'light';
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDivisionFilter, setSelectedDivisionFilter] = useState('all'); // 'all' | 'interior_exterior' | 'signage' | 'leadership'
  const [expandedNodes, setExpandedNodes] = useState({
    directors: true,
    leadership: true,
    interior_exterior: true,
    signage: true
  });

  // Toggle tree node expansion
  const toggleNode = (nodeKey) => {
    setExpandedNodes(prev => ({
      ...prev,
      [nodeKey]: !prev[nodeKey]
    }));
  };

  // Find employee profile object from allEmployees list
  const findEmployee = (name) => {
    if (!name) return null;
    const cleanName = name.toLowerCase().trim();
    return allEmployees.find(e => {
      const eName = (e.name || '').toLowerCase().trim();
      return eName === cleanName || eName.includes(cleanName) || cleanName.includes(eName);
    });
  };

  // Filter check
  const isMatch = (text) => {
    if (!searchQuery.trim()) return true;
    return (text || '').toLowerCase().includes(searchQuery.toLowerCase().trim());
  };

  // Highlight check
  const isHighlighted = (name, role, designation) => {
    if (!searchQuery.trim()) return false;
    const q = searchQuery.toLowerCase().trim();
    return (
      (name || '').toLowerCase().includes(q) ||
      (role || '').toLowerCase().includes(q) ||
      (designation || '').toLowerCase().includes(q)
    );
  };

  return (
    <div className="w-full space-y-6">
      {/* Top Header & Search Controls */}
      <div className={`p-5 rounded-2xl border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 ${
        isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d] shadow-md'
      }`}>
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
              <Building2 className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-heading font-black tracking-tight text-slate-900 dark:text-white">
                Company Organizational Structure & Reporting Order
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Official INTER EXT PVT LTD reporting lines, managerial hierarchy & supervisory order
              </p>
            </div>
          </div>
        </div>

        {/* Filter Controls & Search */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Search Box */}
          <div className="relative min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search employee, supervisor, trade..."
              className={`w-full pl-8 pr-7 py-2 rounded-xl text-xs font-semibold border transition focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                isLight 
                  ? 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400' 
                  : 'bg-[#0d1117] border-[#30363d] text-white placeholder:text-slate-500'
              }`}
            />
          </div>

          {/* Division Filter Pills */}
          <div className={`inline-flex items-center p-0.5 rounded-xl border ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
          }`}>
            <button
              type="button"
              onClick={() => setSelectedDivisionFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                selectedDivisionFilter === 'all'
                  ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                  : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
              }`}
            >
              All Structure
            </button>
            <button
              type="button"
              onClick={() => setSelectedDivisionFilter('interior_exterior')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                selectedDivisionFilter === 'interior_exterior'
                  ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                  : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
              }`}
            >
              Interior & Exterior
            </button>
            <button
              type="button"
              onClick={() => setSelectedDivisionFilter('signage')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                selectedDivisionFilter === 'signage'
                  ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                  : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
              }`}
            >
              Signage
            </button>
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* 1. TOP BOARD: DIRECTORS                                             */}
      {/* =================================================================== */}
      {(selectedDivisionFilter === 'all' || selectedDivisionFilter === 'leadership') && (
        <div className="flex flex-col items-center">
          {/* Main Directors Card */}
          <div 
            onClick={() => {
              const emp = findEmployee(COMPANY_ORGANIZATION.board.leader);
              if (emp && onOpenProfileModal) onOpenProfileModal(emp);
            }}
            className={`w-full max-w-md p-4 rounded-2xl border-2 text-center transition-all duration-200 shadow-xl cursor-pointer hover:scale-[1.02] ${
              isHighlighted(COMPANY_ORGANIZATION.board.leader, 'director', 'Managing Director')
                ? 'ring-4 ring-amber-500/40 border-amber-500'
                : ''
            } bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white border-amber-500/40 shadow-slate-900/30`}
          >
            <div className="text-[10px] uppercase font-black tracking-widest text-amber-400">
              Executive Board of Governance
            </div>
            <h3 className="text-xl font-heading font-black tracking-tight mt-0.5">
              DIRECTORS
            </h3>
            <div className="text-xs font-bold text-slate-300 mt-1 flex items-center justify-center space-x-1.5">
              <span>{COMPANY_ORGANIZATION.board.leader}</span>
              <span className="text-[10px] text-amber-400 font-mono">({COMPANY_ORGANIZATION.board.designation})</span>
            </div>
          </div>

          {/* Vertical Connecting Line */}
          <div className="w-0.5 h-6 bg-slate-300 dark:bg-slate-700" />

          {/* =============================================================== */}
          {/* 2. DIRECT REPORTS TO DIRECTORS (4 KEY EXECUTIVES)                */}
          {/* =============================================================== */}
          <div className="w-full max-w-5xl">
            {/* Horizontal Line across 4 blocks */}
            <div className="relative border-t-2 border-slate-300 dark:border-slate-700 mb-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-4">
                {COMPANY_ORGANIZATION.board.directReports.map((exec) => {
                  const emp = findEmployee(exec.name);
                  const isMatchSelf = isHighlighted(exec.name, exec.role, exec.designation);

                  return (
                    <div
                      key={exec.id}
                      onClick={() => {
                        if (emp && onOpenProfileModal) onOpenProfileModal(emp);
                      }}
                      className={`p-3.5 rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col justify-between hover:shadow-md hover:-translate-y-0.5 ${
                        isMatchSelf
                          ? 'ring-2 ring-blue-500 border-blue-500'
                          : ''
                      } ${
                        isLight 
                          ? 'bg-blue-50/60 hover:bg-blue-50 border-blue-200/80' 
                          : 'bg-[#161b22] hover:bg-[#1c2128] border-blue-500/30'
                      }`}
                    >
                      <div>
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                          {exec.title}
                        </div>
                        <h4 className="text-sm font-heading font-black text-slate-900 dark:text-white mt-0.5 truncate">
                          {exec.name}
                        </h4>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {exec.department}
                        </div>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-blue-200/60 dark:border-blue-900/40 flex items-center justify-between text-[10px] font-bold text-blue-600 dark:text-blue-400">
                        <span>Reports to Directors</span>
                        <ChevronRight className="w-3 h-3" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* =============================================================== */}
          {/* 3. OPERATIONAL MANAGERS TIER (Complaints, Heads, Office, Sourcing) */}
          {/* =============================================================== */}
          <div className="w-full max-w-6xl mb-6">
            <div className="text-center mb-3">
              <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-slate-100 dark:bg-[#0d1117] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#30363d]">
                Operational Management Tier & Department Heads
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
              {COMPANY_ORGANIZATION.operationalHeads.map((head) => {
                const emp = findEmployee(head.name);
                const isMatchSelf = isHighlighted(head.name, head.role, head.designation);

                return (
                  <div
                    key={head.id}
                    onClick={() => {
                      if (emp && onOpenProfileModal) onOpenProfileModal(emp);
                    }}
                    className={`p-3 rounded-xl border transition-all duration-200 cursor-pointer flex flex-col justify-between hover:shadow-md ${
                      isMatchSelf ? 'ring-2 ring-emerald-500 border-emerald-500' : ''
                    } ${
                      isLight 
                        ? 'bg-emerald-50/50 hover:bg-emerald-50 border-emerald-200' 
                        : 'bg-[#161b22] hover:bg-[#1c2128] border-emerald-500/30'
                    }`}
                  >
                    <div>
                      <div className="text-[10px] font-extrabold uppercase tracking-tight text-emerald-700 dark:text-emerald-400 leading-tight">
                        {head.title}
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white mt-1 truncate">
                        {head.name}
                      </div>
                      {head.assistants && (
                        <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                          Asst: {head.assistants.join(', ')}
                        </div>
                      )}
                      {head.subordinates && (
                        <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                          {head.subordinates.join(', ')}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 4. THE TWO MAJOR OPERATIONAL DEPARTMENTS                            */}
      {/* =================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* ================================================================= */}
        {/* DIVISION A: INTERIOR & EXTERIOR DEPARTMENT                         */}
        {/* ================================================================= */}
        {(selectedDivisionFilter === 'all' || selectedDivisionFilter === 'interior_exterior') && (
          <div className={`p-5 rounded-3xl border-2 transition-all duration-200 ${
            isLight 
              ? 'bg-amber-50/30 border-amber-300 shadow-sm' 
              : 'bg-[#161b22]/90 border-amber-500/40 shadow-lg'
          }`}>
            {/* Division Banner */}
            <div className="flex items-center justify-between pb-4 border-b border-amber-300/60 dark:border-amber-500/30">
              <div className="flex items-center space-x-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 flex items-center justify-center font-black">
                  <Palette className="w-5 h-5 stroke-[2.2]" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-heading font-black tracking-tight text-amber-950 dark:text-amber-200">
                    INTERIOR & EXTERIOR DEPARTMENT
                  </h3>
                  <div className="text-xs font-bold text-amber-700 dark:text-amber-400">
                    Project Head: <strong>{COMPANY_ORGANIZATION.divisions.interior_exterior.head}</strong>
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-black bg-amber-500 text-slate-950 shadow-xs">
                Division 1
              </span>
            </div>

            {/* Sub-branches / Specialized Teams */}
            <div className="mt-5 space-y-4">
              {COMPANY_ORGANIZATION.divisions.interior_exterior.branches.map((branch) => {
                return (
                  <div 
                    key={branch.id}
                    className={`p-3.5 rounded-2xl border transition ${
                      isLight ? 'bg-white border-amber-200 shadow-xs' : 'bg-[#0d1117] border-amber-500/20'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-heading font-black text-amber-900 dark:text-amber-300 uppercase tracking-wider">
                        {branch.title}
                      </span>
                      {branch.lead && (
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          Lead: <strong className="text-amber-600 dark:text-amber-400">{branch.lead}</strong>
                        </span>
                      )}
                    </div>

                    {/* Team Members List */}
                    {branch.team && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {branch.team.map((member, mIdx) => {
                          const emp = findEmployee(member.name);
                          return (
                            <button
                              key={mIdx}
                              type="button"
                              onClick={() => emp && onOpenProfileModal && onOpenProfileModal(emp)}
                              className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition text-left flex items-center space-x-1 ${
                                isLight 
                                  ? 'bg-slate-50 hover:bg-amber-50 border-slate-200 text-slate-800' 
                                  : 'bg-[#161b22] hover:bg-[#21262d] border-[#30363d] text-slate-200'
                              }`}
                            >
                              <span>{member.name}</span>
                              <span className="text-[10px] text-slate-400">({member.designation})</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Drivers List */}
                    {branch.drivers && (
                      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="text-[10px] font-extrabold uppercase text-slate-400 mb-1">
                          Fleet Drivers (Reports to Sreeja / Purchase Manager):
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {branch.drivers.map((drv, dIdx) => {
                            const emp = findEmployee(drv.name);
                            return (
                              <button
                                key={dIdx}
                                type="button"
                                onClick={() => emp && onOpenProfileModal && onOpenProfileModal(emp)}
                                className={`px-2 py-0.5 rounded-lg text-xs font-medium border ${
                                  isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-[#161b22] border-[#30363d] text-slate-300'
                                }`}
                              >
                                <Truck className="w-3 h-3 inline mr-1 text-amber-500" />
                                <span>{drv.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Vendor Trades */}
                    {branch.vendorTrades && (
                      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="text-[10px] font-extrabold uppercase text-slate-400 mb-1">
                          Vendor Trade Contractors:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {branch.vendorTrades.map((v, vIdx) => (
                            <span 
                              key={vIdx}
                              className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20"
                            >
                              {v.trade} ({v.type})
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* DIVISION B: SIGNAGE DEPARTMENT                                    */}
        {/* ================================================================= */}
        {(selectedDivisionFilter === 'all' || selectedDivisionFilter === 'signage') && (
          <div className={`p-5 rounded-3xl border-2 transition-all duration-200 ${
            isLight 
              ? 'bg-blue-50/30 border-blue-300 shadow-sm' 
              : 'bg-[#161b22]/90 border-blue-500/40 shadow-lg'
          }`}>
            {/* Division Banner */}
            <div className="flex items-center justify-between pb-4 border-b border-blue-300/60 dark:border-blue-500/30">
              <div className="flex items-center space-x-2.5">
                <div className="w-10 h-10 rounded-2xl bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/30 flex items-center justify-center font-black">
                  <Layers className="w-5 h-5 stroke-[2.2]" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-heading font-black tracking-tight text-blue-950 dark:text-blue-200">
                    SIGNAGE DEPARTMENT
                  </h3>
                  <div className="text-xs font-bold text-blue-700 dark:text-blue-400">
                    Project Head: <strong>{COMPANY_ORGANIZATION.divisions.signage.head}</strong>
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-black bg-blue-600 text-white shadow-xs">
                Division 2
              </span>
            </div>

            {/* Sub-branches / Specialized Teams */}
            <div className="mt-5 space-y-4">
              {COMPANY_ORGANIZATION.divisions.signage.branches.map((branch) => {
                return (
                  <div 
                    key={branch.id}
                    className={`p-3.5 rounded-2xl border transition ${
                      isLight ? 'bg-white border-blue-200 shadow-xs' : 'bg-[#0d1117] border-blue-500/20'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-heading font-black text-blue-900 dark:text-blue-300 uppercase tracking-wider">
                        {branch.title}
                      </span>
                      {branch.lead && (
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          Lead: <strong className="text-blue-600 dark:text-blue-400">{branch.lead}</strong>
                        </span>
                      )}
                    </div>

                    {/* Team Members List */}
                    {branch.team && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {branch.team.map((member, mIdx) => {
                          const emp = findEmployee(member.name);
                          return (
                            <button
                              key={mIdx}
                              type="button"
                              onClick={() => emp && onOpenProfileModal && onOpenProfileModal(emp)}
                              className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition text-left flex items-center space-x-1 ${
                                isLight 
                                  ? 'bg-slate-50 hover:bg-blue-50 border-slate-200 text-slate-800' 
                                  : 'bg-[#161b22] hover:bg-[#21262d] border-[#30363d] text-slate-200'
                              }`}
                            >
                              <span>{member.name}</span>
                              <span className="text-[10px] text-slate-400">({member.designation})</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Machine Operators & Production */}
                    {branch.operators && (
                      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="text-[10px] font-extrabold uppercase text-slate-400 mb-1">
                          Machine Operators:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {branch.operators.map((op, oIdx) => {
                            const emp = findEmployee(op.name);
                            return (
                              <button
                                key={oIdx}
                                type="button"
                                onClick={() => emp && onOpenProfileModal && onOpenProfileModal(emp)}
                                className={`px-2 py-0.5 rounded-lg text-xs font-medium border ${
                                  isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-[#161b22] border-[#30363d] text-slate-300'
                                }`}
                              >
                                <Wrench className="w-3 h-3 inline mr-1 text-blue-500" />
                                <span>{op.name} ({op.designation})</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {branch.productionTeam && (
                      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="text-[10px] font-extrabold uppercase text-slate-400 mb-1">
                          Production Workforce:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {branch.productionTeam.map((prod, pIdx) => {
                            const emp = findEmployee(prod.name);
                            return (
                              <button
                                key={pIdx}
                                type="button"
                                onClick={() => emp && onOpenProfileModal && onOpenProfileModal(emp)}
                                className={`px-2 py-0.5 rounded-lg text-xs font-medium border ${
                                  isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-[#161b22] border-[#30363d] text-slate-300'
                                }`}
                              >
                                <span>{prod.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Drivers List */}
                    {branch.drivers && (
                      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="text-[10px] font-extrabold uppercase text-slate-400 mb-1">
                          Fleet Drivers:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {branch.drivers.map((drv, dIdx) => {
                            const emp = findEmployee(drv.name);
                            return (
                              <button
                                key={dIdx}
                                type="button"
                                onClick={() => emp && onOpenProfileModal && onOpenProfileModal(emp)}
                                className={`px-2 py-0.5 rounded-lg text-xs font-medium border ${
                                  isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-[#161b22] border-[#30363d] text-slate-300'
                                }`}
                              >
                                <Truck className="w-3 h-3 inline mr-1 text-blue-500" />
                                <span>{drv.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
