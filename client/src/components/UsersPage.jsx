import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Users, Building2, Sparkles } from 'lucide-react';
import UsersDirectory from './UsersDirectory';
import EmployeeProfileModal from './EmployeeProfileModal';
import WorkReportModal from './WorkReportModal';
import CompanyOrgStructureView from './CompanyOrgStructureView';

export default function UsersPage({
  currentUser,
  designers = [],
  managers = [],
  employees = [],
  allEmployees = [],
  tasks = [],
  theme = 'light',
  onOpenAddDesignerModal,
  onOpenEditDesignerModal,
  onOpenEditManagerModal,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  pushUndoAction
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryParam = searchParams.get('category') || 'all';
  const initialTab = (searchParams.get('view') === 'hierarchy' || searchParams.get('tab') === 'hierarchy')
    ? 'hierarchy'
    : 'roster';
  const [activeViewTab, setActiveViewTab] = useState(initialTab);

  useEffect(() => {
    const tab = searchParams.get('view') || searchParams.get('tab');
    if (tab === 'hierarchy' || tab === 'org') {
      setActiveViewTab('hierarchy');
    } else if (tab === 'roster' || tab === 'directory') {
      setActiveViewTab('roster');
    }
  }, [searchParams]);

  const handleTabSwitch = (tab) => {
    setActiveViewTab(tab);
    const newParams = new URLSearchParams(searchParams);
    if (tab === 'hierarchy') {
      newParams.set('view', 'hierarchy');
    } else {
      newParams.delete('view');
      newParams.delete('tab');
    }
    setSearchParams(newParams, { replace: true });
  };

  const [selectedEmployeeForProfile, setSelectedEmployeeForProfile] = useState(null);
  const [isAllocateModalOpen, setIsAllocateModalOpen] = useState(false);
  const [targetEmployeeForAllocate, setTargetEmployeeForAllocate] = useState(null);

  const fullEmployeeList = allEmployees && allEmployees.length > 0
    ? allEmployees
    : [...managers, ...designers, ...employees];

  return (
    <div className="w-full max-w-full overflow-x-hidden px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-12 space-y-4 sm:space-y-6 animate-fade-slide">
      {/* Top Level View Selector Bar */}
      <div className={`p-1.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
        theme === 'light' ? 'bg-white border-slate-200/90 shadow-sm' : 'bg-[#161b22] border-[#30363d] shadow-md'
      }`}>
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#0d1117] border border-slate-200 dark:border-[#30363d]">
          <button
            type="button"
            onClick={() => handleTabSwitch('roster')}
            className={`px-3.5 py-2 rounded-lg text-xs font-black flex items-center space-x-2 transition cursor-pointer ${
              activeViewTab === 'roster'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : theme === 'light' ? 'text-slate-600 hover:text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Staff Directory</span>
            <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-black ${
              activeViewTab === 'roster' ? 'bg-black/15 text-slate-950' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}>
              {fullEmployeeList.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleTabSwitch('hierarchy')}
            className={`px-3.5 py-2 rounded-lg text-xs font-black flex items-center space-x-2 transition cursor-pointer ${
              activeViewTab === 'hierarchy'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : theme === 'light' ? 'text-slate-600 hover:text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Company Hierarchy & Reporting Structure</span>
            <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
              activeViewTab === 'hierarchy' ? 'bg-black/15 text-slate-950' : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
            }`}>
              INTER EXT
            </span>
          </button>
        </div>

        <div className="hidden sm:flex items-center gap-2 pr-3 text-xs text-slate-500 dark:text-slate-400 font-medium">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span>Interactive organizational hierarchy & direct supervisory chains</span>
        </div>
      </div>

      {/* Main Tab Content */}
      {activeViewTab === 'roster' ? (
        <UsersDirectory
          allEmployees={fullEmployeeList}
          designers={designers}
          managers={managers}
          employees={employees}
          tasks={tasks}
          currentUser={currentUser}
          onOpenAddDesignerModal={onOpenAddDesignerModal}
          onOpenEditDesignerModal={onOpenEditDesignerModal}
          onOpenEditManagerModal={onOpenEditManagerModal}
          onOpenProfileModal={(emp) => setSelectedEmployeeForProfile(emp)}
          onAllocateWork={(emp) => {
            setTargetEmployeeForAllocate(emp);
            setIsAllocateModalOpen(true);
          }}
          initialCategory={categoryParam}
          theme={theme}
        />
      ) : (
        <CompanyOrgStructureView
          allEmployees={fullEmployeeList}
          currentUser={currentUser}
          onOpenProfileModal={(emp) => setSelectedEmployeeForProfile(emp)}
          theme={theme}
          pushUndoAction={pushUndoAction}
          onUndo={onUndo}
          onRedo={onRedo}
          canUndo={canUndo}
          canRedo={canRedo}
        />
      )}

      {/* Employee Profile & Reports Modal */}
      {selectedEmployeeForProfile && (
        <EmployeeProfileModal
          isOpen={!!selectedEmployeeForProfile}
          employee={selectedEmployeeForProfile}
          allEmployees={fullEmployeeList}
          currentUser={currentUser}
          onClose={() => setSelectedEmployeeForProfile(null)}
          theme={theme}
          pushUndoAction={pushUndoAction}
        />
      )}

      {/* Allocate Work Task Modal */}
      {isAllocateModalOpen && (
        <WorkReportModal
          isOpen={isAllocateModalOpen}
          mode="allocate"
          targetEmployee={targetEmployeeForAllocate}
          allEmployees={fullEmployeeList}
          currentUser={currentUser}
          onClose={() => {
            setIsAllocateModalOpen(false);
            setTargetEmployeeForAllocate(null);
          }}
          onSuccess={() => {
            setIsAllocateModalOpen(false);
            setTargetEmployeeForAllocate(null);
          }}
          theme={theme}
        />
      )}
    </div>
  );
}
