import React from 'react';
import { CalendarDays } from 'lucide-react';
import CompanyScheduleCalendar from './CompanyScheduleCalendar';

export default function SchedulePage({
  currentUser,
  theme = 'light',
  onOpenTaskModal
}) {
  const isLight = theme === 'light';

  const userRole = (currentUser?.role || '').toLowerCase();
  const isManagementOrDirector = ['director', 'manager', 'management', 'developer', 'admin'].includes(userRole);
  const isIndividualOnly = Boolean(currentUser && !isManagementOrDirector);
  const isAjeesh = Boolean(currentUser && (Number(currentUser.id) === 34 || (currentUser.name || '').trim().toLowerCase().includes('ajeesh')));

  return (
    <div className="w-full max-w-full overflow-x-hidden px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-12 space-y-4 sm:space-y-6 animate-fade-slide">
      {/* Header Bar */}
      <div className={`p-4 sm:p-5 rounded-2xl border flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-sm transition-all ${
        isLight ? 'bg-white border-slate-200 shadow-slate-100' : 'bg-[#161b22] border-[#30363d]'
      }`}>
        <div className="flex items-center space-x-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-400 text-slate-950 flex items-center justify-center shadow-md shadow-amber-500/25 shrink-0">
            <CalendarDays className="w-6 h-6 stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="font-heading font-black text-lg sm:text-xl tracking-tight">
                {isAjeesh ? 'Fleet & Purchase Logistics Calendar' : (isIndividualOnly ? 'My Schedule & Calendar' : 'Company Schedule & Master Calendar')}
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-black uppercase tracking-wider bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                {isAjeesh ? 'Purchase, Fleet & Drivers (6 Staff)' : (isIndividualOnly ? (currentUser?.name || 'My Schedule') : 'All 76 Staff')}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isAjeesh
                ? 'Live schedules and allocations for Purchase & Fleet Management and Logistics Drivers'
                : isIndividualOnly
                ? 'Your personal daily schedule, deliverables, tasks, and shift timeline'
                : 'Live multi-staff daily schedules, monthly rosters, site visits, deadlines, and shifts'}
            </p>
          </div>
        </div>
      </div>

      {/* Main Interactive Calendar & Daily Roster Component */}
      <CompanyScheduleCalendar
        currentUser={currentUser}
        theme={theme}
        hideHeader={true}
        onAssignTask={onOpenTaskModal}
      />
    </div>
  );
}
