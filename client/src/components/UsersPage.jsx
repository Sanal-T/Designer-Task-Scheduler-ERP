import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import UsersDirectory from './UsersDirectory';
import EmployeeProfileModal from './EmployeeProfileModal';
import WorkReportModal from './WorkReportModal';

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
  onOpenEditManagerModal
}) {
  const [searchParams] = useSearchParams();
  const categoryParam = searchParams.get('category') || 'all';

  const [selectedEmployeeForProfile, setSelectedEmployeeForProfile] = useState(null);
  const [isAllocateModalOpen, setIsAllocateModalOpen] = useState(false);
  const [targetEmployeeForAllocate, setTargetEmployeeForAllocate] = useState(null);

  const fullEmployeeList = allEmployees && allEmployees.length > 0
    ? allEmployees
    : [...managers, ...designers, ...employees];

  return (
    <div className="min-h-screen p-3.5 sm:p-6 md:p-8 max-w-[1600px] mx-auto space-y-6">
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

      {/* Employee Profile & Reports Modal */}
      {selectedEmployeeForProfile && (
        <EmployeeProfileModal
          isOpen={!!selectedEmployeeForProfile}
          employee={selectedEmployeeForProfile}
          allEmployees={fullEmployeeList}
          currentUser={currentUser}
          onClose={() => setSelectedEmployeeForProfile(null)}
          theme={theme}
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
