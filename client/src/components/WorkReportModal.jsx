import React, { useState, useEffect } from 'react';
import { 
  X, ClipboardList, CheckCircle2, Clock, AlertTriangle, Send, 
  User, Users, Briefcase, Calendar, ShieldCheck, FileText, Layers, Wrench, Check
} from 'lucide-react';
import AnimatedModal from './AnimatedModal';
import SearchableAccountSelect from './SearchableAccountSelect';

const DEFAULT_SIGNAGE_RECIPIENTS = [
  { id: 33, name: 'Shinod N T', role: 'Signage Project Head', badge: 'Project Head' },
  { id: 10, name: 'Shahana Jabbar', role: 'Senior Signage Designer', badge: 'Senior Designer' },
  { id: 8, name: 'Akhil P Kumar', role: 'Senior Signage Designer', badge: 'Senior Designer' },
  { id: 16, name: 'Sreelakshmi R', role: 'Front Office Manager 1', badge: 'Front Office' },
  { id: 17, name: 'Neethu Vijayan', role: 'Front Office Manager 2', badge: 'Front Office' }
];

const DEFAULT_INTERIOR_RECIPIENTS = [
  { id: 13, name: 'George Thomas', role: 'Senior Interior & Exterior Designer', badge: 'Direct Senior' },
  { id: 16, name: 'Sreelakshmi R', role: 'Front Office Manager 1', badge: 'Front Office' },
  { id: 17, name: 'Neethu Vijayan', role: 'Front Office Manager 2', badge: 'Front Office' }
];

const DEFAULT_GEORGE_THOMAS_RECIPIENTS = [
  { id: 21, name: 'Pratheesh K S', role: 'Interior & Exterior Project Head', badge: 'Project Head' },
  { id: 16, name: 'Sreelakshmi R', role: 'Front Office Manager 1', badge: 'Front Office' },
  { id: 17, name: 'Neethu Vijayan', role: 'Front Office Manager 2', badge: 'Front Office' }
];

const DEFAULT_AJEESH_RECIPIENTS = [
  { id: 21, name: 'Pratheesh K S', role: 'Interior & Exterior Project Head', badge: 'Project Head' },
  { id: 33, name: 'Shinod N T', role: 'Signage Project Head', badge: 'Project Head' },
  { id: 25, name: 'Anish Kumar', role: 'General Manager', badge: 'General Manager' },
  { id: 16, name: 'Sreelakshmi R', role: 'Front Office Manager 1', badge: 'Front Office' },
  { id: 17, name: 'Neethu Vijayan', role: 'Front Office Manager 2', badge: 'Front Office' }
];

const DEFAULT_FLEET_SREEJA_RECIPIENTS = [
  { id: 34, name: 'Ajeesh Vijayan', role: 'Purchase & Fleet Manager', badge: 'Direct Reporting' },
  { id: 16, name: 'Sreelakshmi R', role: 'Front Office Manager 1', badge: 'Front Office' },
  { id: 17, name: 'Neethu Vijayan', role: 'Front Office Manager 2', badge: 'Front Office' }
];

const DEFAULT_SINO_VK_RECIPIENTS = [
  { id: 30, name: 'Rebeesh K S', role: 'Accounts & Finance Manager', badge: 'Direct Reporting' }
];

const DEFAULT_FABRICATION_WELDING_RECIPIENTS = [
  { id: 85, name: 'Sunil Aliyar', role: 'Welder / Production Lead', badge: 'Direct Reporting' },
  { id: 81, name: 'Vijesh A V', role: 'Site Supervisor', badge: 'Direct Reporting' },
  { id: 16, name: 'Sreelakshmi R', role: 'Front Office Manager 1', badge: 'Front Office' },
  { id: 17, name: 'Neethu Vijayan', role: 'Front Office Manager 2', badge: 'Front Office' }
];

const DEFAULT_WELDER_LEAD_RECIPIENTS = [
  { id: 71, name: 'Remanan N N', role: 'Fabrication Manager', badge: 'Direct Reporting' },
  { id: 16, name: 'Sreelakshmi R', role: 'Front Office Manager 1', badge: 'Front Office' },
  { id: 17, name: 'Neethu Vijayan', role: 'Front Office Manager 2', badge: 'Front Office' }
];

const DEFAULT_SIGN_TECHNICIAN_RECIPIENTS = [
  { id: 75, name: 'Sukanto Mishal', role: 'CNC Operator', badge: 'Direct Reporting' },
  { id: 33, name: 'Shinod N T', role: 'Signage Project Head', badge: 'Project Head' },
  { id: 16, name: 'Sreelakshmi R', role: 'Front Office Manager 1', badge: 'Front Office' },
  { id: 17, name: 'Neethu Vijayan', role: 'Front Office Manager 2', badge: 'Front Office' }
];

const DEFAULT_SUBORDINATE_SIGN_TECHNICIAN_RECIPIENTS = [
  { id: 51, name: 'Joshy Vasu', role: 'Sign Technician', badge: 'Lead Technician' },
  { id: 44, name: 'Devadas E K', role: 'Sign Technician', badge: 'Lead Technician' },
  { id: 83, name: 'Akash Rana', role: 'Sign Technician', badge: 'Lead Technician' },
  { id: 65, name: 'Ratheesh K S', role: 'Sign Technician', badge: 'Lead Technician' },
  { id: 75, name: 'Sukanto Mishal', role: 'CNC Operator', badge: 'Direct Reporting' },
  { id: 33, name: 'Shinod N T', role: 'Signage Project Head', badge: 'Project Head' },
  { id: 16, name: 'Sreelakshmi R', role: 'Front Office Manager 1', badge: 'Front Office' },
  { id: 17, name: 'Neethu Vijayan', role: 'Front Office Manager 2', badge: 'Front Office' }
];

const DEFAULT_SIGNAGE_WELDER_RECIPIENTS = [
  { id: 33, name: 'Shinod N T', role: 'Signage Project Head', badge: 'Direct Reporting' },
  { id: 16, name: 'Sreelakshmi R', role: 'Front Office Manager 1', badge: 'Front Office' },
  { id: 17, name: 'Neethu Vijayan', role: 'Front Office Manager 2', badge: 'Front Office' }
];

const DEFAULT_ANANDHU_SUNIL_RECIPIENTS = [
  { id: 75, name: 'Sukanto Mishal', role: 'CNC Operator', badge: 'Direct Reporting' },
  { id: 16, name: 'Sreelakshmi R', role: 'Front Office Manager 1', badge: 'Front Office' },
  { id: 17, name: 'Neethu Vijayan', role: 'Front Office Manager 2', badge: 'Front Office' }
];

const DEFAULT_SUKANTO_RECIPIENTS = [
  { id: 33, name: 'Shinod N T', role: 'Signage Project Head', badge: 'Project Head' },
  { id: 16, name: 'Sreelakshmi R', role: 'Front Office Manager 1', badge: 'Front Office' },
  { id: 17, name: 'Neethu Vijayan', role: 'Front Office Manager 2', badge: 'Front Office' }
];

const DEFAULT_JAMES_TM_RECIPIENTS = [
  { id: 27, name: 'Manu Mahesh', role: 'Sales & Marketing Manager', badge: 'Direct Reporting' },
  { id: 16, name: 'Sreelakshmi R', role: 'Front Office Manager 1', badge: 'Front Office' },
  { id: 17, name: 'Neethu Vijayan', role: 'Front Office Manager 2', badge: 'Front Office' }
];

const DEFAULT_PRASANTH_RECIPIENTS = [
  { id: 21, name: 'Pratheesh K S', role: 'Interior & Exterior Project Head', badge: 'Project Head' },
  { id: 16, name: 'Sreelakshmi R', role: 'Front Office Manager 1', badge: 'Front Office' },
  { id: 17, name: 'Neethu Vijayan', role: 'Front Office Manager 2', badge: 'Front Office' }
];

const DEFAULT_SIJU_THOMAS_RECIPIENTS = DEFAULT_PRASANTH_RECIPIENTS;
const DEFAULT_REMANAN_RECIPIENTS = DEFAULT_PRASANTH_RECIPIENTS;

const DEFAULT_HOUSEKEEPING_RECIPIENTS = [
  { id: 25, name: 'Anish Kumar', role: 'General Manager', badge: 'Direct Reporting' },
  { id: 16, name: 'Sreelakshmi R', role: 'Front Office Manager 1', badge: 'Front Office' },
  { id: 17, name: 'Neethu Vijayan', role: 'Front Office Manager 2', badge: 'Front Office' }
];
const DEFAULT_SUNIL_CM_RECIPIENTS = DEFAULT_HOUSEKEEPING_RECIPIENTS;

export const SIGN_TECHNICIAN_ALLOCATION_ASSIGNEES = [
  { id: 54, name: 'Nav Raj Rana', role: 'employee', specialization: 'Sign Technician', department: 'Signage Production' },
  { id: 57, name: 'Pappu kumar Rana', role: 'employee', specialization: 'Sign Technician', department: 'Signage Production' },
  { id: 60, name: 'Rahul R Nair', role: 'employee', specialization: 'Sign Technician', department: 'Signage Production' },
  { id: 61, name: 'Raj Kumar Rana', role: 'employee', specialization: 'Sign Technician', department: 'Signage Production' },
  { id: 64, name: 'Raju Rana', role: 'employee', specialization: 'Sign Technician', department: 'Signage Production' }
];

export const FABRICATION_WELDING_ALLOCATION_ASSIGNEES = [
  { id: 35, name: 'Ajith Ravi', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' },
  { id: 37, name: 'Akhil AK', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' },
  { id: 36, name: 'Anandhu Raj', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' },
  { id: 42, name: 'Aneesh Ahammed', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' },
  { id: 38, name: 'Anil Rana', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' },
  { id: 46, name: 'Arun George', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' },
  { id: 45, name: 'Faiyaj Ansari', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' },
  { id: 70, name: 'Fardeen', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' },
  { id: 47, name: 'Ginesh', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' },
  { id: 52, name: 'Gopal (soma)', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' },
  { id: 49, name: 'Gopal barikdar', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' },
  { id: 53, name: 'Mohammed Gulfam', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' },
  { id: 69, name: 'Sabu (Joseph Antony)', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' },
  { id: 72, name: 'Saif Ali', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' },
  { id: 84, name: 'Sandeep C', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' },
  { id: 80, name: 'Sreekuttan', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' },
  { id: 74, name: 'Sreeraj V S', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' },
  { id: 76, name: 'Sumesh B', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' },
  { id: 78, name: 'Sunil Rana', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' },
  { id: 82, name: 'Tufail Alam Danish', role: 'employee', specialization: 'Welder', department: 'Fabrication & Welding' }
];

export const FABRICATION_MANAGER_ALLOCATION_ASSIGNEES = [
  { id: 85, name: 'Sunil Aliyar', role: 'employee', specialization: 'Site Supervisor', department: 'Fabrication & Welding' },
  { id: 81, name: 'Vijesh A V', role: 'employee', specialization: 'Site Supervisor', department: 'Site Operations' },
  ...FABRICATION_WELDING_ALLOCATION_ASSIGNEES
];

export default function WorkReportModal({
  isOpen,
  mode = 'allocate', // 'allocate' | 'submit_report' | 'view'
  targetEmployee = null,
  allEmployees = [],
  reportItem = null,
  currentUser = null,
  onClose,
  onSuccess,
  theme = 'light'
}) {
  if (!isOpen) return null;

  // Managing Director (Apex Authority) never submits work reports to subordinates
  const isDirector = currentUser?.role === 'director' || 
    Number(currentUser?.id) === 19 || 
    ['manoj p m', 'manoj', 'manoj pm'].includes((currentUser?.name || '').trim().toLowerCase());
  if (mode === 'submit_report' && isDirector) return null;

  const isLight = theme === 'light';

  const currentUserId = Number(currentUser?.id);
  const currentUserName = (currentUser?.name || '').toLowerCase();

  const canAllocateSignTasks = [51, 44, 83, 65].includes(currentUserId) ||
    ['joshy vasu', 'devadas', 'akash rana', 'ratheesh k s'].some(n => currentUserName.includes(n));

  const isSunilAliyar = currentUserId === 85 || currentUserName.includes('sunil aliyar');
  const isVijesh = currentUserId === 81 || currentUserName.includes('vijesh');
  const isWelderLead = isSunilAliyar || isVijesh;
  const isRemanan = currentUserId === 71 || currentUserName.includes('remanan');

  const safeAllEmployees = (Array.isArray(allEmployees) && allEmployees.length > 0)
    ? (isRemanan
        ? (allEmployees.filter(u => [85, 81, 35, 37, 36, 42, 38, 46, 45, 70, 47, 52, 49, 53, 69, 72, 84, 80, 74, 76, 78, 82].includes(Number(u.id))).length > 0
            ? allEmployees.filter(u => [85, 81, 35, 37, 36, 42, 38, 46, 45, 70, 47, 52, 49, 53, 69, 72, 84, 80, 74, 76, 78, 82].includes(Number(u.id)))
            : FABRICATION_MANAGER_ALLOCATION_ASSIGNEES)
        : isWelderLead
        ? (allEmployees.filter(u => [35, 37, 36, 42, 38, 46, 45, 70, 47, 52, 49, 53, 69, 72, 84, 80, 74, 76, 78, 82].includes(Number(u.id))).length > 0
            ? allEmployees.filter(u => [35, 37, 36, 42, 38, 46, 45, 70, 47, 52, 49, 53, 69, 72, 84, 80, 74, 76, 78, 82].includes(Number(u.id)))
            : FABRICATION_WELDING_ALLOCATION_ASSIGNEES)
        : canAllocateSignTasks
          ? (allEmployees.filter(u => [54, 57, 60, 61, 64].includes(Number(u.id))).length > 0
              ? allEmployees.filter(u => [54, 57, 60, 61, 64].includes(Number(u.id)))
              : SIGN_TECHNICIAN_ALLOCATION_ASSIGNEES)
          : allEmployees)
    : isRemanan
      ? FABRICATION_MANAGER_ALLOCATION_ASSIGNEES
      : isWelderLead
      ? FABRICATION_WELDING_ALLOCATION_ASSIGNEES
      : canAllocateSignTasks
        ? SIGN_TECHNICIAN_ALLOCATION_ASSIGNEES
        : [];
  const isInteriorDesigner = [12, 14, 15].includes(currentUserId) ||
    currentUserName.includes('deepthy') ||
    currentUserName.includes('gokul') ||
    currentUserName.includes('sineesh');
  const isGeorgeThomas = currentUserId === 13 || currentUserName.includes('george');
  const isAjeesh = currentUserId === 34 || currentUserName.includes('ajeesh');
  const isSignTechnician = [44, 48, 51, 54, 56, 57, 60, 61, 62, 64, 65, 67, 68, 83].includes(currentUserId) ||
    (currentUser?.specialization || '').toLowerCase().includes('sign technician') ||
    currentUserName.includes('akash rana') ||
    currentUserName === 'akash';
  const isSubordinateSignTech = [54, 57, 60, 61, 64].includes(currentUserId) ||
    ['nav raj', 'pappu', 'rahul r nair', 'raj kumar', 'raju rana'].some(n => currentUserName.includes(n));
  const isFleetOrSreeja = [41, 59, 63, 77, 88].includes(currentUserId) ||
    currentUserName.includes('sreeja') ||
    currentUserName.includes('ashik') ||
    currentUserName.includes('mahin') ||
    currentUserName.includes('rahul das') ||
    currentUserName.includes('stephin');
  const isRatheeshOrArun = [40, 66].includes(currentUserId) ||
    currentUserName.includes('ratheesh p r') ||
    currentUserName.includes('arun p madhu');
  const isAnandhuSunil = currentUserId === 39 || currentUserName.includes('anandhu sunil');
  const isAmith = currentUserId === 91 || currentUserName.includes('amith');
  const isSukanto = currentUserId === 75 || currentUserName.includes('sukanto');
  const isJamesTM = currentUserId === 50 || currentUserName.includes('james');
  const isPrasanth = currentUserId === 58 || currentUserName.includes('prasanth');
  const isSijuThomas = currentUserId === 73 || currentUserName.includes('siju thomas') || currentUserName.includes('siju');
  const isBinuAjith = currentUserId === 43 || currentUserName.includes('binu');
  const isSunilCM = currentUserId === 79 ||
    currentUserName.includes('sunil c m') ||
    ((currentUser?.name || '').toLowerCase().includes('sunil') && (currentUser?.specialization || '').toLowerCase().includes('house keeping'));
  const isHouseKeeping = isSunilCM || isBinuAjith || (currentUser?.specialization || '').toLowerCase().includes('house keeping');
  const isSino = currentUserId === 29 || currentUserName.includes('sino');

  const isWelderOrFabrication = (currentUserId === 35 ||
    (currentUser?.specialization || '').toLowerCase().includes('welder') ||
    (currentUser?.department || '').toLowerCase().includes('fabrication') ||
    (currentUser?.department || '').toLowerCase().includes('welding')) && !isSignTechnician && !isRatheeshOrArun && !isAnandhuSunil && !isAmith && !isSukanto && !isJamesTM && !isPrasanth && !isSijuThomas && !isRemanan && !isWelderLead && !isHouseKeeping;

  const defaultEligibleRecipients = isSino
    ? DEFAULT_SINO_VK_RECIPIENTS
    : isHouseKeeping
    ? DEFAULT_HOUSEKEEPING_RECIPIENTS
    : isWelderLead
    ? DEFAULT_WELDER_LEAD_RECIPIENTS
    : isRemanan
      ? DEFAULT_REMANAN_RECIPIENTS
    : (isPrasanth || isSijuThomas)
      ? DEFAULT_SIJU_THOMAS_RECIPIENTS
    : isJamesTM
      ? DEFAULT_JAMES_TM_RECIPIENTS
      : isSukanto
        ? DEFAULT_SUKANTO_RECIPIENTS
      : (isAnandhuSunil || isAmith)
        ? DEFAULT_ANANDHU_SUNIL_RECIPIENTS
        : isRatheeshOrArun
        ? DEFAULT_SIGNAGE_WELDER_RECIPIENTS
      : isSubordinateSignTech
        ? DEFAULT_SUBORDINATE_SIGN_TECHNICIAN_RECIPIENTS.filter(r => Number(r.id) !== currentUserId)
        : isSignTechnician
          ? DEFAULT_SIGN_TECHNICIAN_RECIPIENTS
          : isAjeesh
            ? DEFAULT_AJEESH_RECIPIENTS
            : isFleetOrSreeja
              ? DEFAULT_FLEET_SREEJA_RECIPIENTS
              : isWelderOrFabrication
                ? DEFAULT_FABRICATION_WELDING_RECIPIENTS
                : isInteriorDesigner
                  ? DEFAULT_INTERIOR_RECIPIENTS
                  : isGeorgeThomas
                    ? DEFAULT_GEORGE_THOMAS_RECIPIENTS
                    : DEFAULT_SIGNAGE_RECIPIENTS;

  // Allocation State
  const [selectedUserId, setSelectedUserId] = useState(
    targetEmployee?.id || reportItem?.user_id || (isRemanan ? 85 : isWelderLead ? 35 : canAllocateSignTasks ? 54 : '')
  );
  const [title, setTitle] = useState(reportItem?.title || '');
  const [description, setDescription] = useState(reportItem?.description || '');
  const [category, setCategory] = useState(reportItem?.category || 'daily_work');
  const [priority, setPriority] = useState(reportItem?.priority || 'medium');
  const [targetDate, setTargetDate] = useState(
    reportItem?.target_date || new Date().toISOString().split('T')[0]
  );
  const [shift, setShift] = useState(reportItem?.shift || 'Day Shift');

  // Report Submission State
  const [reportSummary, setReportSummary] = useState(reportItem?.report_summary || '');
  const [reportDetails, setReportDetails] = useState(reportItem?.report_details || '');
  const [hoursSpent, setHoursSpent] = useState(reportItem?.hours_spent || 8);
  const [materialsUsed, setMaterialsUsed] = useState(reportItem?.materials_used || '');
  const [obstaclesRemarks, setObstaclesRemarks] = useState(reportItem?.obstacles_remarks || '');
  const [reportStatus, setReportStatus] = useState(reportItem?.report_status || 'completed_full');
  const [progressPercent, setProgressPercent] = useState(reportItem?.progress_percent || 100);

  const [selectedRecipientIds, setSelectedRecipientIds] = useState(() => {
    if (reportItem?.selected_recipients) {
      try {
        const parsed = typeof reportItem.selected_recipients === 'string'
          ? JSON.parse(reportItem.selected_recipients)
          : reportItem.selected_recipients;
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map(r => r.id);
        }
      } catch (e) {}
    }
    if (isSino) {
      // Direct report of Sino V K is to Rebeesh K S (30), which is then forwarded to Anish Kumar (25) and Manoj P M (19)
      return [30];
    }
    if (isHouseKeeping) {
      // Sunil C M & Binu Ajith direct report strictly to Anish Kumar (25). Front Office managers (16, 17) are present but unchecked by default.
      return [25];
    }
    if (isWelderLead) {
      // Sunil Aliyar & Vijesh A V direct report strictly to Remanan N N (71). Front Office managers (16, 17) are present but unchecked by default.
      return [71];
    }
    if (isRemanan || isPrasanth || isSijuThomas) {
      // Remanan N N, Prasanth E M and Siju Thomas direct report strictly to Pratheesh K S (21). Front Office managers (16, 17) are present but unchecked by default.
      return [21];
    }
    if (isJamesTM) {
      // James TM direct reports strictly to Manu Mahesh (27). Front Office managers (16, 17) are present but unchecked by default.
      return [27];
    }
    if (isSukanto) {
      // Sukanto Mishal direct reports strictly to Shinod N T (33). Front Office managers (16, 17) are present but unchecked by default.
      return [33];
    }
    if (isAnandhuSunil || isAmith) {
      // Anandhu Sunil & Amith direct report to Sukanto Mishal (75). Front Office managers (16, 17) are present but unchecked by default.
      return [75];
    }
    if (isRatheeshOrArun) {
      // Ratheesh P R and Arun P Madhu direct report to Shinod N T (33). Front Office managers (16, 17) are present but unchecked by default.
      return [33];
    }
    if (isSubordinateSignTech) {
      // Subordinate Sign Technicians report to Joshy Vasu (51), Devadas E K (44), Akash Rana (83), Ratheesh K S (65), Sukanto Mishal (75), Shinod N T (33). Front Office managers (16, 17) are present but unchecked by default.
      return [51, 44, 83, 65, 75, 33];
    }
    if (isSignTechnician) {
      // Sign Technicians direct reports: Sukanto Mishal (75), Shinod N T (33). Front Office managers (16, 17) are present but unchecked by default.
      return [75, 33];
    }
    if (isAjeesh) {
      // Ajeesh direct reports: Pratheesh K S (21), Shinod N T (33), Anish Kumar (25)
      return [21, 33, 25];
    }
    if (isWelderOrFabrication) {
      // Ajith Ravi & Welders direct report to Sunil Aliyar (85) and Vijesh A V (81)
      return [85, 81];
    }
    if (isFleetOrSreeja) {
      // Sreeja and Drivers direct report to Ajeesh Vijayan (34)
      return [34];
    }
    if (isInteriorDesigner) {
      // Direct report to George Thomas (id 13)
      return [13];
    }
    if (isGeorgeThomas) {
      // George Thomas reports to Pratheesh K S (id 21)
      return [21];
    }
    return defaultEligibleRecipients
      .filter(r => Number(r.id) !== Number(currentUser?.id) && Number(r.id) !== 16 && Number(r.id) !== 17)
      .map(r => r.id);
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const selectedEmployeeObj = safeAllEmployees.find(e => String(e.id) === String(selectedUserId)) || targetEmployee;

  const handleAllocateSubmit = async (e) => {
    e.preventDefault();
    if (!selectedUserId) {
      setError('Please select an employee');
      return;
    }
    if (!title.trim()) {
      setError('Please enter work title');
      return;
    }

    try {
      setSubmitting(true);
      setError('');

      const res = await fetch('/api/work-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: selectedUserId,
          allocated_by_id: currentUser?.id,
          allocated_by_name: currentUser?.name || 'Management',
          title: title.trim(),
          description: description.trim(),
          department: selectedEmployeeObj?.department || '',
          category,
          priority,
          target_date: targetDate,
          shift,
          status: 'pending'
        })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to allocate work report');
      }

      const created = await res.json();
      if (onSuccess) onSuccess(created);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!reportSummary.trim() && !reportDetails.trim()) {
      setError('Please enter a summary or details of the work completed.');
      return;
    }

    if (selectedRecipientIds.length === 0) {
      setError('Please select at least one recipient to receive this report.');
      return;
    }

    const chosenRecipients = defaultEligibleRecipients.filter(r => selectedRecipientIds.includes(r.id));

    try {
      setSubmitting(true);
      setError('');

      if (reportItem && reportItem.id) {
        // Update existing allocated report
        const res = await fetch(`/api/work-reports/${reportItem.id}/report`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            report_summary: reportSummary.trim(),
            report_details: reportDetails.trim(),
            hours_spent: Number(hoursSpent) || 0,
            materials_used: materialsUsed.trim(),
            obstacles_remarks: obstaclesRemarks.trim(),
            report_status: reportStatus,
            progress_percent: 100,
            selected_recipients: chosenRecipients
          })
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || 'Failed to submit report');
        }

        const updated = await res.json();
        if (onSuccess) onSuccess(updated);
      } else {
        // Direct self-submitted daily report without pre-existing allocation
        const allocatedById = isInteriorDesigner ? 13 : (isSino ? 30 : currentUser?.id);
        const allocatedByName = isInteriorDesigner ? 'George Thomas' : (isSino ? 'Rebeesh K S' : (currentUser?.name || 'Self'));
        const currentReviewerId = isInteriorDesigner ? 13 : (isSino ? 30 : currentUser?.id);
        const currentReviewerName = isInteriorDesigner ? 'George Thomas' : (isSino ? 'Rebeesh K S' : (currentUser?.name || 'Self'));
        const stage = isInteriorDesigner ? 'submitted_to_senior_designer' : 'reported';

        const res = await fetch('/api/work-reports', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_id: currentUser?.id,
            allocated_by_id: allocatedById,
            allocated_by_name: allocatedByName,
            title: title.trim() || 'Daily Work Report',
            description: description.trim(),
            department: currentUser?.department || (isInteriorDesigner ? 'Interior & Exterior' : ''),
            category,
            priority: 'medium',
            target_date: targetDate,
            shift,
            status: 'reported',
            current_reviewer_id: currentReviewerId,
            current_reviewer_name: currentReviewerName,
            current_reporting_stage: stage,
            selected_recipients: chosenRecipients
          })
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || 'Failed to create report');
        }

        const created = await res.json();

        // Submit the details
        const repRes = await fetch(`/api/work-reports/${created.id}/report`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            report_summary: reportSummary.trim(),
            report_details: reportDetails.trim(),
            hours_spent: Number(hoursSpent) || 0,
            materials_used: materialsUsed.trim(),
            obstacles_remarks: obstaclesRemarks.trim(),
            report_status: reportStatus,
            progress_percent: 100,
            selected_recipients: chosenRecipients
          })
        });

        const finalUpdated = await repRes.json();
        if (onSuccess) onSuccess(finalUpdated);
      }

      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatedModal onClose={onClose} maxWidth="max-w-xl" theme={theme}>
      {() => (
        <div className="space-y-5">
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 pr-10">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <ClipboardList className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {mode === 'allocate' 
                    ? 'Allocate Work / Task' 
                    : mode === 'submit_report' 
                      ? 'Submit Work Report' 
                      : 'Work Report Details'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {mode === 'allocate' 
                    ? `Assign work tasks to employee profile for reporting` 
                    : mode === 'submit_report' 
                      ? `Record progress, completed work, hours, and remarks` 
                      : `View allocation details and employee submission`}
                </p>
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* MODE: ALLOCATE WORK */}
          {mode === 'allocate' && (
            <form onSubmit={handleAllocateSubmit} className="space-y-4">
              {/* Target Employee Selection with Instant Search */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Select Employee / Staff Profile <span className="text-amber-500">*</span>
                </label>
                <SearchableAccountSelect
                  accounts={safeAllEmployees}
                  value={selectedEmployeeObj?.name || ''}
                  onChange={(name, acc) => {
                    setSelectedUserId(acc ? acc.id : '');
                    setError('');
                  }}
                  isLight={isLight}
                  placeholder="Type name, welder, technician, driver, operator..."
                />
              </div>

              {/* Work Title */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Work / Task Title *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. MS Frame Welding for Axis Bank Signage or CNC Cutting ACP Sheets"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                    isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                  }`}
                  required
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Work Specifications / Instructions
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide precise dimensions, site location, required materials, or milestones..."
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs transition focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                    isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                  }`}
                />
              </div>

              {/* Category, Priority, Target Date, Shift */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-medium ${
                      isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  >
                    <option value="daily_work">Daily Routine Work</option>
                    <option value="fabrication">Welding & Fabrication</option>
                    <option value="assembly">Signage Production & Assembly</option>
                    <option value="cnc">CNC & Routing</option>
                    <option value="site_work">Site Installation & Civil</option>
                    <option value="maintenance">Maintenance & Housekeeping</option>
                    <option value="fleet">Fleet & Material Transport</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-medium ${
                      isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  >
                    <option value="low">Low Priority</option>
                    <option value="medium">Normal / Standard</option>
                    <option value="high">High Priority</option>
                    <option value="urgent">Urgent / Critical</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Target Date
                  </label>
                  <input
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-medium ${
                      isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Shift
                  </label>
                  <select
                    value={shift}
                    onChange={(e) => setShift(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-medium ${
                      isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  >
                    <option value="Day Shift">Day Shift (09:00 AM - 06:00 PM)</option>
                    <option value="Evening Shift">Evening / Overtime Shift</option>
                    <option value="Night Shift">Night Shift</option>
                  </select>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs transition shadow-md flex items-center space-x-1.5 active:scale-95 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Allocating...' : 'Allocate Work Task'}</span>
                </button>
              </div>
            </form>
          )}

          {/* MODE: SUBMIT WORK REPORT */}
          {mode === 'submit_report' && (
            <form onSubmit={handleReportSubmit} className="space-y-4">
              {/* Linked Task Info */}
              {reportItem ? (
                <div className={`p-3.5 rounded-2xl border ${isLight ? 'bg-amber-50/60 border-amber-200' : 'bg-amber-950/20 border-amber-800/40'}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      Allocated Task
                    </span>
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      Due: {reportItem.target_date || 'Today'}
                    </span>
                  </div>
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-white mt-1">
                    {reportItem.title}
                  </h4>
                  {reportItem.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                      {reportItem.description}
                    </p>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Work Title / Subject
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={isSino ? "e.g. Daily Accounts & Ledger Reconciliation" : "e.g. Daily Fabrication & Site Installation Report"}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold ${
                      isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  />
                </div>
              )}

              {/* Report Summary */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Report Summary (Brief) *
                </label>
                <input
                  type="text"
                  value={reportSummary}
                  onChange={(e) => setReportSummary(e.target.value)}
                  placeholder={isSino ? "e.g. Completed bank reconciliation, entered daily vouchers, and verified vendor invoices" : "e.g. Completed frame structure welding, primed and prepared for paint"}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold ${
                    isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                  }`}
                  required
                />
              </div>

              {/* Detailed Report */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Detailed Work Report *
                </label>
                <textarea
                  rows={4}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder={isSino ? "Detail the day's accounting work, invoices processed, bank accounts reconciled, voucher entries, vendor dues verified, etc..." : "Detail the work carried out today, quantities fabricated, components assembled, test fit results, etc..."}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${
                    isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                  }`}
                  required
                />
              </div>

              {/* Hours Spent & Completion Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Hours Spent
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max="24"
                      value={hoursSpent}
                      onChange={(e) => setHoursSpent(e.target.value)}
                      className={`w-full pl-3 pr-8 py-2 rounded-xl border text-xs font-bold ${
                        isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                      }`}
                    />
                    <Clock className="w-3.5 h-3.5 absolute right-2.5 top-2.5 text-slate-400" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Work Status
                  </label>
                  <select
                    value={reportStatus}
                    onChange={(e) => setReportStatus(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-bold ${
                      isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  >
                    <option value="completed_full">Fully Completed</option>
                    <option value="partially_done">In Progress / Partial</option>
                    <option value="delayed">Delayed / Pending Materials</option>
                    <option value="needs_assistance">Needs Assistance</option>
                  </select>
                </div>
              </div>

              {/* Materials Used & Obstacles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {isSino ? (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Vouchers / References (Optional)
                    </label>
                    <input
                      type="text"
                      value={materialsUsed}
                      onChange={(e) => setMaterialsUsed(e.target.value)}
                      placeholder="e.g. Bank Statement Ref, Vouchers #104-120"
                      className={`w-full px-3 py-2 rounded-xl border text-xs ${
                        isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                      }`}
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Materials / Consumables Used
                    </label>
                    <input
                      type="text"
                      value={materialsUsed}
                      onChange={(e) => setMaterialsUsed(e.target.value)}
                      placeholder="e.g. 2 boxes welding rods, 4 MS pipes 25mm"
                      className={`w-full px-3 py-2 rounded-xl border text-xs ${
                        isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                      }`}
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Obstacles / Remarks
                  </label>
                  <input
                    type="text"
                    value={obstaclesRemarks}
                    onChange={(e) => setObstaclesRemarks(e.target.value)}
                    placeholder={isSino ? "e.g. Awaiting bank statement clarification, vendor GST mismatch" : "e.g. Power fluctuation in afternoon, material received late"}
                    className={`w-full px-3 py-2 rounded-xl border text-xs ${
                      isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  />
                </div>
              </div>

              {/* Direct Recipients Checklist / Forwarding Chain */}
              {isSino ? (
                <div className={`p-4 rounded-2xl border space-y-3 ${
                  isLight ? 'bg-indigo-50/70 border-indigo-200 shadow-xs' : 'bg-indigo-950/20 border-indigo-800/40'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Users className="w-4 h-4 text-indigo-500" />
                      <span className="text-xs font-black text-indigo-950 dark:text-indigo-200 uppercase tracking-wider">
                        Direct Reporting Recipient
                      </span>
                    </div>
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                      Direct Supervisor
                    </span>
                  </div>

                  <div className={`p-3 rounded-xl border flex items-center justify-between ${
                    isLight ? 'bg-white border-indigo-200 shadow-2xs' : 'bg-[#161b22] border-indigo-500/30'
                  }`}>
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 font-black text-xs flex items-center justify-center">
                        RS
                      </div>
                      <div>
                        <div className="text-xs font-black text-slate-900 dark:text-white">Rebeesh K S</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Finance Manager (Accounts &amp; Finance)</div>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                      ✓ Direct Reviewer
                    </span>
                  </div>
                </div>
              ) : (
                <div className={`p-4 rounded-2xl border space-y-3 ${
                  isLight ? 'bg-slate-50/90 border-slate-200 shadow-xs' : 'bg-slate-900/80 border-slate-800'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Users className="w-4 h-4 text-amber-500" />
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                        Direct Recipients ({selectedRecipientIds.length} Selected)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const eligible = defaultEligibleRecipients
                          .filter(r => Number(r.id) !== Number(currentUser?.id))
                          .map(r => r.id);
                        if (selectedRecipientIds.length === eligible.length) {
                          setSelectedRecipientIds([]);
                        } else {
                          setSelectedRecipientIds(eligible);
                        }
                      }}
                      className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer select-none"
                    >
                      {selectedRecipientIds.length === defaultEligibleRecipients.filter(r => Number(r.id) !== Number(currentUser?.id)).length ? 'Deselect All' : 'Select All'}
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Select to whom this daily work report should reach:
                  </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {defaultEligibleRecipients
                    .filter(r => Number(r.id) !== Number(currentUser?.id))
                    .map(r => {
                      const isSelected = selectedRecipientIds.includes(r.id);
                      return (
                        <div
                          key={r.id}
                          onClick={() => {
                            setSelectedRecipientIds(prev => 
                              prev.includes(r.id) ? prev.filter(id => id !== r.id) : [...prev, r.id]
                            );
                          }}
                          className={`flex items-center justify-between p-2.5 rounded-xl border transition-all cursor-pointer select-none ${
                            isSelected
                              ? isLight
                                ? 'bg-amber-500/10 border-amber-500/40 text-slate-900 shadow-xs ring-1 ring-amber-500/20'
                                : 'bg-amber-500/15 border-amber-500/50 text-white shadow-xs'
                              : isLight
                                ? 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                                : 'bg-[#161b22] border-[#30363d] text-slate-400 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center space-x-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => {}} // toggled by card onClick
                              className="w-4 h-4 rounded text-amber-500 accent-amber-500 cursor-pointer pointer-events-none"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-black truncate">{r.name}</div>
                              <div className="text-[10px] text-slate-400 truncate">{r.role}</div>
                            </div>
                          </div>
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                            isSelected
                              ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                          }`}>
                            {r.badge}
                          </span>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* Action Buttons */}
              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xs transition shadow-md flex items-center space-x-1.5 active:scale-95 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Submitting Report...' : 'Submit Work Report'}</span>
                </button>
              </div>
            </form>
          )}

          {/* MODE: VIEW DETAILS */}
          {mode === 'view' && reportItem && (
            <div className="space-y-4">
              <div className={`p-4 rounded-2xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    reportItem.status === 'reported' || reportItem.status === 'completed'
                      ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                      : reportItem.status === 'in_progress'
                        ? 'bg-blue-500/20 text-blue-600 dark:text-blue-400'
                        : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                  }`}>
                    {reportItem.status}
                  </span>
                  <span className="text-xs text-slate-400 font-semibold">
                    Target: {reportItem.target_date || 'N/A'} ({reportItem.shift || 'Day Shift'})
                  </span>
                </div>
                <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {reportItem.title}
                </h4>
                {reportItem.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-2">
                    {reportItem.description}
                  </p>
                )}
                <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                  <span>Assigned to: <strong>{reportItem.employee_name || 'Staff'}</strong> ({reportItem.employee_specialization || 'Employee'})</span>
                  <span>Allocated by: <strong>{reportItem.allocated_by_name || 'Management'}</strong></span>
                </div>
              </div>

              {/* Submitted Report Box */}
              {reportItem.report_submission_time ? (
                <div className={`p-4 rounded-2xl border ${isLight ? 'bg-emerald-50/50 border-emerald-200' : 'bg-emerald-950/20 border-emerald-800/40'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-1.5 text-emerald-600 dark:text-emerald-400 font-bold text-xs">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Report Submitted</span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      {new Date(reportItem.report_submission_time).toLocaleString()}
                    </span>
                  </div>
                  {reportItem.report_summary && (
                    <div className="mb-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Summary:</span>
                      <p className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">{reportItem.report_summary}</p>
                    </div>
                  )}
                  {reportItem.report_details && (
                    <div className="mb-3">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Details:</span>
                      <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5 whitespace-pre-wrap">{reportItem.report_details}</p>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-emerald-500/20 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400">Hours:</span>
                      <p className="font-extrabold">{reportItem.hours_spent || 0} hrs</p>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400">Status:</span>
                      <p className="font-extrabold capitalize">{(reportItem.report_status || '').replace('_', ' ')}</p>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400">Materials:</span>
                      <p className="font-semibold text-[11px] truncate">{reportItem.materials_used || 'None logged'}</p>
                    </div>
                  </div>
                  {reportItem.obstacles_remarks && (
                    <div className="mt-2 text-xs bg-amber-500/10 border border-amber-500/20 p-2 rounded-xl text-amber-700 dark:text-amber-300">
                      <strong>Remarks / Obstacles:</strong> {reportItem.obstacles_remarks}
                    </div>
                  )}

                  {reportItem.selected_recipients && (() => {
                    try {
                      const list = typeof reportItem.selected_recipients === 'string'
                        ? JSON.parse(reportItem.selected_recipients)
                        : reportItem.selected_recipients;
                      if (Array.isArray(list) && list.length > 0) {
                        return (
                          <div className="mt-2.5 pt-2.5 border-t border-emerald-500/20 flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Direct Recipients:</span>
                            {list.map((rec, i) => (
                              <span key={i} className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/25 font-bold text-[10px]">
                                {rec.name}
                              </span>
                            ))}
                          </div>
                        );
                      }
                    } catch (e) {}
                    return null;
                  })()}
                </div>
              ) : (
                <div className="p-4 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-400">
                  No work report submitted by employee yet.
                </div>
              )}

              <div className="flex justify-end pt-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs hover:bg-slate-300 dark:hover:bg-slate-700 transition"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </AnimatedModal>
  );
}
