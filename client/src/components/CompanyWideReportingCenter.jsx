import React, { useState, useMemo, useEffect } from 'react';
import { 
  FileText, CheckCircle2, Clock, AlertTriangle, User, 
  ShieldCheck, Check, Award, RefreshCw, 
  Search, Layers, Plus, ChevronDown, ChevronUp,
  Building2, ChevronRight, Truck, Wrench, Palette, Users,
  List, LayoutGrid, Eye, Sparkles, ArrowRight, Send, Filter
} from 'lucide-react';
import ExecutiveReportReviewModal from './ExecutiveReportReviewModal';
import SupervisorForwardModal from './SupervisorForwardModal';
import SubmitWorkReportModal from './SubmitWorkReportModal';

// Simple helper: check if employee reported any issue or if work went smoothly
function hasReportedIssue(text) {
  if (!text) return false;
  const clean = text.trim().toLowerCase();
  if (
    clean.includes('no issue') ||
    clean.includes('nominal') ||
    clean.includes('all good') ||
    clean.includes('smooth') ||
    clean.includes('normal') ||
    clean.includes('none') ||
    clean.includes('nil') ||
    clean.includes('zero critical') ||
    clean.includes('running smoothly') ||
    clean.length === 0
  ) {
    return false;
  }
  return true;
}

export default function CompanyWideReportingCenter({
  allEmployees = [],
  currentUser,
  theme = 'light'
}) {
  const isLight = theme === 'light';

  const [reportsData, setReportsData] = useState({
    reports: [],
    kpis: { totalReports: 0, awaitingReview: 0, reviewed: 0, totalHours: 0, escalations: 0 },
    deptStats: {}
  });
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState(''); // Will be initialized based on persona
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'awaiting' | 'reviewed'
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'cards'
  const [deptFilter, setDeptFilter] = useState('all'); // For MD all-company view
  const [expandedReportId, setExpandedReportId] = useState(null);

  // Modals
  const [activeReviewReport, setActiveReviewReport] = useState(null); // For MD Review
  const [forwardReportModalItem, setForwardReportModalItem] = useState(null); // For Supervisor Forwarding
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false); // For Submit / Edit Work Report
  const [editingReportItem, setEditingReportItem] = useState(null);
  const [approvingId, setApprovingId] = useState(null);

  // ==========================================
  // 1. PERSONA IDENTIFICATION BASED ON HIERARCHY
  // ==========================================
  const userName = (currentUser?.name || '').toLowerCase().trim();
  const userRole = (currentUser?.role || '').toLowerCase().trim();
  const userSpec = (currentUser?.specialization || '').toLowerCase().trim();
  const userDept = (currentUser?.department || '').toLowerCase().trim();

  // Apex: Managing Director (Manoj P M)
  const isMD = !userName.includes('sajitha') && (
    userName.includes('manoj p m') || 
    userName === 'manoj' || 
    userName === 'manoj pm' || 
    userRole === 'director' || 
    currentUser?.is_director
  );

  // General Manager (Anish Kumar)
  const isGM = userName.includes('anish kumar');

  // Department Heads
  const isInteriorHead = userName.includes('pratheesh');
  const isSignageHead = userName.includes('shinod');
  const isPurchaseHead = userName.includes('ajeesh');
  const isAccountsHead = userName.includes('rebeesh');
  const isOfficeHead = userName.includes('sajitha');
  const isComplaintsHead = userName.includes('neethu shaiju');

  const isDeptHead = isInteriorHead || isSignageHead || isPurchaseHead || isAccountsHead || isOfficeHead || isComplaintsHead;

  // Tier-1 Standalone Leads (Direct to MD, no subordinate team in flowchart)
  const isTier1Lead = !isMD && !isGM && !isDeptHead && (
    userName.includes('manu mahesh') || 
    userName.includes('arjun') || 
    userName.includes('admin') || 
    userName.includes('hr') ||
    userRole === 'developer'
  );

  // Regular Staff / Subordinates
  const isStaff = !isMD && !isGM && !isDeptHead && !isTier1Lead;

  // Fetch reports from backend
  const fetchReports = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/work-reports/company-wide');
      if (res.ok) {
        const data = await res.json();
        setReportsData(data);
      }
    } catch (e) {
      console.error('Failed to load company-wide reports:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  // Quick Supervisor Approval Handler
  const handleSupervisorApprove = async (reportId) => {
    try {
      setApprovingId(reportId);
      const res = await fetch(`/api/work-reports/${reportId}/supervisor-review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supervisor_id: currentUser?.id,
          supervisor_name: currentUser?.name || 'Department Supervisor',
          supervisor_role: currentUser?.specialization || currentUser?.role || 'Department Head',
          review_notes: 'Approved and verified by department supervisor.',
          review_decision: 'approved'
        })
      });
      if (res.ok) {
        await fetchReports();
      }
    } catch (err) {
      console.error('Supervisor approve failed:', err);
    } finally {
      setApprovingId(null);
    }
  };

  // ==========================================
  // 2. DATA SEGMENTATION FOR EACH PERSONA
  // ==========================================
  const allReportsList = reportsData.reports || [];

  // Check if currentUser has direct subordinates in reports or company org structure
  const hasSubordinates = useMemo(() => {
    if (!currentUser?.id) return false;
    // 1. Any report has currentUser as reviewer, supervisor, or allocator
    const hasReportReview = allReportsList.some(r => 
      (Number(r.current_reviewer_id) === Number(currentUser.id) && Number(r.user_id) !== Number(currentUser.id)) ||
      (Number(r.allocated_by_id) === Number(currentUser.id) && Number(r.user_id) !== Number(currentUser.id)) ||
      (r.reporting_flow?.supervisor?.id && Number(r.reporting_flow.supervisor.id) === Number(currentUser.id) && Number(r.user_id) !== Number(currentUser.id))
    );
    if (hasReportReview) return true;

    // 2. Any subordinate in org structure cache
    try {
      const raw = localStorage.getItem('company_org_structure_cache');
      if (raw) {
        const org = JSON.parse(raw);
        const allNodes = [
          ...(org.board?.directReports || []),
          ...(org.operationalHeads || [])
        ];
        const match = allNodes.find(n => 
          (n.name && n.name.toLowerCase().includes(userName.split(' ')[0])) ||
          (n.id === 'ai_tech' && userName.includes('arjun')) ||
          (n.id === 'sales_marketing' && userName.includes('manu'))
        );
        if (match && ((match.team && match.team.length > 0) || (match.subordinates && match.subordinates.length > 0))) {
          return true;
        }
      }
    } catch (_) {}
    return false;
  }, [allReportsList, currentUser?.id, userName]);

  // Set default tab based on persona
  useEffect(() => {
    if (isMD) setActiveTab('direct_reports');
    else if (isGM) setActiveTab('dept_heads');
    else if (isDeptHead || hasSubordinates) setActiveTab('team_reports');
    else setActiveTab('my_work_report');
  }, [isMD, isGM, isDeptHead, hasSubordinates, isTier1Lead, isStaff]);

  // A. Reports by Managing Director's 4 Direct Reports
  const directReportsToMD = useMemo(() => {
    return allReportsList.filter(r => {
      const n = (r.employee_name || '').toLowerCase();
      const d = (r.department || r.employee_department || '').toLowerCase();
      return n.includes('anish kumar') || 
             n.includes('manu mahesh') || 
             n.includes('arjun') || 
             n.includes('admin & hr') ||
             (r.employee_role === 'manager' && d.includes('admin'));
    });
  }, [allReportsList]);

  // B. Reports Forwarded to MD
  const forwardedToMD = useMemo(() => {
    return allReportsList.filter(r => {
      const n = (r.employee_name || '').toLowerCase();
      const isDirect = n.includes('anish kumar') || 
                       n.includes('manu mahesh') || 
                       n.includes('arjun') || 
                       n.includes('admin & hr');
      if (isDirect) return false;

      return Boolean(
        r.is_forwarded_to_md || 
        r.current_reporting_stage === 'forwarded_to_md' ||
        (r.current_reviewer_name === 'Manoj P M' && !isDirect) ||
        r.reporting_flow?.last_forwarded_by ||
        (Array.isArray(r.reporting_flow?.history) && r.reporting_flow.history.some(h => h.action === 'forwarded_to_md'))
      );
    });
  }, [allReportsList]);

  // C. Reports of the 6 Department Heads (under General Manager Anish Kumar)
  const deptHeadReports = useMemo(() => {
    return allReportsList.filter(r => {
      const n = (r.employee_name || '').toLowerCase();
      return n.includes('pratheesh') || 
             n.includes('shinod') || 
             n.includes('ajeesh') || 
             n.includes('rebeesh') || 
             n.includes('sajitha') || 
             n.includes('neethu shaiju');
    });
  }, [allReportsList]);

  // D. Reports Forwarded to GM
  const forwardedToGM = useMemo(() => {
    return allReportsList.filter(r => {
      const n = (r.employee_name || '').toLowerCase();
      const isHead = n.includes('pratheesh') || n.includes('shinod') || n.includes('ajeesh') || n.includes('rebeesh') || n.includes('sajitha') || n.includes('neethu');
      if (isHead) return false;

      return Boolean(
        r.current_reporting_stage === 'forwarded_to_gm' ||
        r.current_reporting_stage === 'forwarded_to_md' ||
        r.current_reviewer_name === 'Anish Kumar' ||
        Number(r.reporting_flow?.supervisor?.id) === 25 ||
        Number(r.user_id) === 79 ||
        Number(r.user_id) === 43 ||
        r.reporting_flow?.last_forwarded_by
      );
    });
  }, [allReportsList]);

  // E. Subordinate Reports for Department Heads & Supervisors with Teams
  const deptTeamReports = useMemo(() => {
    if (!isDeptHead && !hasSubordinates) return [];

    return allReportsList.filter(r => {
      const empName = (r.employee_name || '').toLowerCase();
      const supervisorName = (r.reporting_flow?.supervisor?.name || '').toLowerCase();
      const supervisorId = r.reporting_flow?.supervisor?.id;

      // Exclude the head's own report
      if (empName.includes(userName.split(' ')[0])) return false;

      // 1. Direct supervisor ID match
      if (supervisorId && currentUser?.id && Number(supervisorId) === Number(currentUser.id)) return true;

      // 2. Direct reviewer or allocator ID match
      if (currentUser?.id && (Number(r.current_reviewer_id) === Number(currentUser.id) || Number(r.allocated_by_id) === Number(currentUser.id))) return true;

      // 3. Supervisor name match
      if (supervisorName && userName && supervisorName.includes(userName.split(' ')[0])) return true;

      // 3. Department specific subordinate match
      if (isPurchaseHead) {
        // Ajeesh Vijayan subordinates: Mahin KJ, Ashik, Stephin, Rahul Das, Sreeja
        return empName.includes('mahin') || empName.includes('ashik') || empName.includes('stephin') || empName.includes('rahul das') || empName.includes('sreeja') || (r.department || '').toLowerCase().includes('fleet');
      }
      if (isSignageHead) {
        // Shinod N T subordinates: signage designers, CNC operators, welders, sign technicians
        return empName.includes('shahana') || empName.includes('akhil') || empName.includes('abhishek') || empName.includes('niranjan') || empName.includes('sona') || empName.includes('ajith reghunath') || empName.includes('sukanto') || empName.includes('anandhu sunil') || empName.includes('amith') || empName.includes('bimal') || empName.includes('rajani') || empName.includes('raji') || empName.includes('rekha') || empName.includes('niji') || empName.includes('ratheesh') || empName.includes('arun') || empName.includes('joshy') || empName.includes('devadas') || empName.includes('akash') || (r.department || '').toLowerCase().includes('signage') || (r.department || '').toLowerCase().includes('cnc');
      }
      if (isInteriorHead) {
        // Pratheesh K S subordinates: Siju Thomas, Prasanth, Remanan, Vijesh, Sunil Aliyar, George Thomas, Gokul, Sineesh, Deepthy, Shyam Murali
        return empName.includes('siju') || empName.includes('prasanth') || empName.includes('remanan') || empName.includes('vijesh') || empName.includes('sunil aliyar') || empName.includes('george') || empName.includes('gokul') || empName.includes('sineesh') || empName.includes('deepthy') || empName.includes('shyam') || (r.department || '').toLowerCase().includes('interior');
      }
      if (isAccountsHead) {
        // Rebeesh K S subordinates: Bindhu Jose, Sino V K
        return empName.includes('bindhu') || empName.includes('sino') || (r.department || '').toLowerCase().includes('account');
      }
      if (isOfficeHead) {
        // Sunil C M & Binu Ajith directly report to GM Anish Kumar
        return (r.department || '').toLowerCase().includes('office') || ((r.department || '').toLowerCase().includes('facility') && !empName.includes('sunil c m') && !empName.includes('binu'));
      }

      return false;
    });
  }, [allReportsList, isDeptHead, isPurchaseHead, isSignageHead, isInteriorHead, isAccountsHead, isOfficeHead, userName, currentUser?.id]);

  // F. User's Own Work Reports
  const myWorkReports = useMemo(() => {
    return allReportsList.filter(r => {
      if (currentUser?.id && Number(r.user_id) === Number(currentUser.id)) return true;
      const n = (r.employee_name || '').toLowerCase();
      if (userName && n.includes(userName.split(' ')[0])) return true;
      return false;
    });
  }, [allReportsList, currentUser?.id, userName]);

  // ==========================================
  // 3. TABS CONFIGURATION PER PERSONA
  // ==========================================
  const activeTabsList = useMemo(() => {
    if (isMD) {
      return [
        { 
          id: 'direct_reports', 
          label: 'Direct Reports', 
          icon: Award, 
          count: directReportsToMD.length,
          desc: 'General Manager, Marketing, AI Engineer & Admin/HR'
        },
        { 
          id: 'forwarded', 
          label: 'Forwarded to MD', 
          icon: ArrowRight, 
          count: forwardedToMD.length,
          desc: 'Subordinate reports escalated by department heads'
        }
      ];
    }

    if (isGM) {
      return [
        { 
          id: 'dept_heads', 
          label: 'Department Heads (6)', 
          icon: Users, 
          count: deptHeadReports.length,
          desc: 'Interior, Signage, Purchase, Accounts, Office & Complaints Heads'
        },
        { 
          id: 'forwarded_to_gm', 
          label: 'Escalated Issues', 
          icon: ArrowRight, 
          count: forwardedToGM.length,
          desc: 'Subordinate reports escalated from department teams'
        },
        { 
          id: 'my_work_report', 
          label: 'My Work Report', 
          icon: FileText, 
          count: myWorkReports.length,
          desc: 'Daily report submitted to Managing Director Manoj P M'
        }
      ];
    }

    if (isDeptHead) {
      const deptTitle = isInteriorHead ? 'Interior & Exterior'
        : isSignageHead ? 'Signage Division'
        : isPurchaseHead ? 'Purchase & Fleet'
        : isAccountsHead ? 'Accounts & Finance'
        : isOfficeHead ? 'Office & Facility'
        : 'Department';

      return [
        { 
          id: 'team_reports', 
          label: `My Team Reports`, 
          icon: Users, 
          count: deptTeamReports.length,
          desc: `Daily reports of ${deptTitle} subordinates under your direct supervision`
        },
        { 
          id: 'my_work_report', 
          label: 'My Work Report', 
          icon: FileText, 
          count: myWorkReports.length,
          desc: 'Daily deliverable report submitted to General Manager Anish Kumar'
        }
      ];
    }

    if (hasSubordinates) {
      return [
        { 
          id: 'team_reports', 
          label: `Team Reports`, 
          icon: Users, 
          count: deptTeamReports.length,
          desc: `Daily reports of subordinates reporting directly to ${currentUser?.name || 'you'}`
        },
        { 
          id: 'my_work_report', 
          label: 'My Work Report', 
          icon: FileText, 
          count: myWorkReports.length,
          desc: 'Daily operational deliverables submitted to Managing Director Manoj P M'
        }
      ];
    }

    // Standalone leads or regular staff
    return [
      { 
        id: 'my_work_report', 
        label: 'My Daily Reports', 
        icon: FileText, 
        count: myWorkReports.length,
        desc: isTier1Lead 
          ? 'Daily operational deliverables submitted to Managing Director Manoj P M' 
          : 'Daily work reports submitted to your department supervisor'
      }
    ];
  }, [isMD, isGM, isDeptHead, hasSubordinates, isTier1Lead, directReportsToMD.length, forwardedToMD.length, allReportsList.length, deptHeadReports.length, forwardedToGM.length, myWorkReports.length, deptTeamReports.length, isInteriorHead, isSignageHead, isPurchaseHead, isAccountsHead, isOfficeHead]);

  // Current active list of reports based on tab
  const tabReports = useMemo(() => {
    if (isMD) {
      if (activeTab === 'forwarded') return forwardedToMD;
      if (activeTab === 'all_company') {
        if (deptFilter === 'all') return allReportsList;
        return allReportsList.filter(r => (r.department || r.employee_department || '').toLowerCase().includes(deptFilter));
      }
      return directReportsToMD;
    }

    if (isGM) {
      if (activeTab === 'forwarded_to_gm') return forwardedToGM;
      if (activeTab === 'my_work_report') return myWorkReports;
      return deptHeadReports;
    }

    if (isDeptHead || hasSubordinates) {
      if (activeTab === 'my_work_report') return myWorkReports;
      return deptTeamReports;
    }

    return myWorkReports;
  }, [isMD, isGM, isDeptHead, hasSubordinates, activeTab, directReportsToMD, forwardedToMD, allReportsList, deptFilter, deptHeadReports, forwardedToGM, myWorkReports, deptTeamReports]);

  // Filtered reports by search, status, etc.
  const filteredReports = useMemo(() => {
    let list = [...tabReports];

    // Status filter
    if (statusFilter === 'awaiting') {
      list = list.filter(r => !r.reviewed_at && r.current_reporting_stage !== 'reviewed_by_md' && r.current_reporting_stage !== 'approved_by_supervisor');
    } else if (statusFilter === 'reviewed') {
      list = list.filter(r => Boolean(r.reviewed_at || r.current_reporting_stage === 'reviewed_by_md' || r.current_reporting_stage === 'approved_by_supervisor'));
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(r => {
        const titleMatch = (r.title || '').toLowerCase().includes(q);
        const nameMatch = (r.employee_name || '').toLowerCase().includes(q);
        const specMatch = (r.employee_specialization || '').toLowerCase().includes(q);
        const summaryMatch = (r.report_summary || '').toLowerCase().includes(q);
        const detailsMatch = (r.report_details || '').toLowerCase().includes(q);
        const matMatch = (r.materials_used || '').toLowerCase().includes(q);
        const reviewerMatch = (r.current_reviewer_name || '').toLowerCase().includes(q);
        const forwarderMatch = (r.reporting_flow?.last_forwarded_by || '').toLowerCase().includes(q);
        return titleMatch || nameMatch || specMatch || summaryMatch || detailsMatch || matMatch || reviewerMatch || forwarderMatch;
      });
    }

    return list;
  }, [tabReports, statusFilter, searchQuery]);

  const toggleExpand = (id) => {
    setExpandedReportId(prev => (prev === id ? null : id));
  };

  const awaitingCount = tabReports.filter(r => !r.reviewed_at && r.current_reporting_stage !== 'reviewed_by_md' && r.current_reporting_stage !== 'approved_by_supervisor').length;
  const signedOffCount = tabReports.filter(r => Boolean(r.reviewed_at || r.current_reporting_stage === 'reviewed_by_md' || r.current_reporting_stage === 'approved_by_supervisor')).length;

  return (
    <div className="space-y-4">

      {/* 1. Persona Tabs & Summary Metrics Ribbon */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Dynamic Persona Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none w-full sm:w-auto">
          {activeTabsList.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setExpandedReportId(null);
                }}
                className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 shrink-0 cursor-pointer ${
                  isActive
                    ? tab.id === 'forwarded' || tab.id === 'forwarded_to_gm'
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/25'
                      : 'bg-amber-500 text-white shadow-sm shadow-amber-500/25'
                    : isLight
                      ? 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-200'
                      : 'bg-[#161b22] hover:bg-[#21262d] text-slate-300 border border-[#30363d]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black font-mono ${
                  isActive ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Action Summary Pills & Submit Report Button */}
        <div className="flex items-center gap-1.5 sm:gap-2 self-start lg:self-auto shrink-0 flex-wrap">
          {(!isMD || activeTab === 'my_work_report') && (
            <button
              type="button"
              onClick={() => {
                setEditingReportItem(null);
                setIsSubmitModalOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-600 text-white shadow-xs shadow-amber-500/25 transition flex items-center space-x-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Submit Report</span>
            </button>
          )}

          <div className="flex items-center space-x-1.5 text-[11px] sm:text-xs font-bold px-2.5 sm:px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{awaitingCount} Awaiting Action</span>
          </div>
          <div className="flex items-center space-x-1.5 text-[11px] sm:text-xs font-bold px-2.5 sm:px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{signedOffCount} Approved</span>
          </div>
        </div>
      </div>


      {/* 4. Search, Status Filter & View Toggle Strip */}
      <div className={`p-2.5 sm:p-3 rounded-2xl border flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 ${
        isLight ? 'bg-white border-slate-200 shadow-2xs' : 'bg-[#161b22] border-[#30363d]'
      }`}>
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              activeTab === 'forwarded' || activeTab === 'forwarded_to_gm'
                ? "Search escalated reports..."
                : activeTab === 'my_work_report'
                  ? "Search your daily work reports..."
                  : "Search reports by employee, title, deliverables..."
            }
            className={`w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500 ${
              isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
            }`}
          />
        </div>

        {/* Right Controls: Status Filter, View Toggle, Refresh */}
        <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto shrink-0">
          {/* Status Dropdown */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`flex-1 sm:flex-initial px-3 py-1.5 text-xs rounded-xl border font-bold cursor-pointer focus:outline-none ${
              isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-[#21262d] border-[#30363d] text-slate-200'
            }`}
          >
            <option value="all">All Reports ({tabReports.length})</option>
            <option value="awaiting">Awaiting Review</option>
            <option value="reviewed">Approved</option>
          </select>

          {/* Table / Cards Toggle */}
          <div className={`flex items-center p-0.5 rounded-xl border shrink-0 ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
          }`}>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-[#161b22] text-amber-600 dark:text-amber-400 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Table View"
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`p-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white dark:bg-[#161b22] text-amber-600 dark:text-amber-400 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Cards View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={fetchReports}
            disabled={loading}
            className={`p-2 rounded-xl border text-xs font-bold transition flex items-center justify-center shrink-0 cursor-pointer ${
              isLight ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600' : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-300'
            }`}
            title="Refresh reports"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-amber-500' : ''}`} />
          </button>
        </div>
      </div>

      {/* 5. Reports Display (Table or Cards) */}
      {filteredReports.length === 0 ? (
        <div className={`p-12 text-center rounded-2xl border ${
          isLight ? 'bg-white border-slate-200 text-slate-500' : 'bg-[#161b22] border-[#30363d] text-slate-400'
        }`}>
          <FileText className="w-8 h-8 mx-auto text-slate-400 mb-2 opacity-50" />
          <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">
            {activeTab === 'forwarded' || activeTab === 'forwarded_to_gm' 
              ? 'No Forwarded Reports Pending' 
              : activeTab === 'my_work_report' 
                ? 'No Work Reports Logged Yet' 
                : 'No Reports Found'}
          </h4>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            {activeTab === 'forwarded' || activeTab === 'forwarded_to_gm'
              ? 'Subordinate reports only appear here when supervisors forward them for higher-tier review.'
              : activeTab === 'my_work_report'
                ? 'Click "+ Submit Today\'s Report" above to submit your shift deliverables.'
                : searchQuery ? 'Try clearing your search query.' : 'No reports matching current filter.'}
          </p>
          {activeTab === 'my_work_report' && (
            <button
              type="button"
              onClick={() => {
                setEditingReportItem(null);
                setIsSubmitModalOpen(true);
              }}
              className="mt-3 inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Submit Today's Report</span>
            </button>
          )}
        </div>
      ) : viewMode === 'table' ? (
        /* ======================================================== */
        /* A. TABLE VIEW                                            */
        /* ======================================================== */
        <div className={`rounded-2xl border overflow-hidden shadow-2xs ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          {/* Desktop & Tablet Table (>= md) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className={`text-[10px] font-black uppercase tracking-wider border-b ${
                  isLight ? 'bg-slate-50/80 border-slate-200 text-slate-500' : 'bg-[#1c2128] border-[#30363d] text-slate-400'
                }`}>
                  <th className="py-2.5 px-3">Employee & Role</th>
                  <th className="py-2.5 px-3">
                    {activeTab === 'forwarded' || activeTab === 'forwarded_to_gm'
                      ? 'Daily Deliverable & Escalation Path'
                      : 'Daily Deliverable & Work Summary'}
                  </th>
                  <th className="py-2.5 px-3 text-center">Hours</th>
                  <th className="py-2.5 px-3">Work Status</th>
                  <th className="py-2.5 px-3">Review State</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filteredReports.map((report) => {
                  const isReviewedByMD = Boolean(report.reviewed_at || report.current_reporting_stage === 'reviewed_by_md');
                  const isApprovedBySupervisor = report.current_reporting_stage === 'approved_by_supervisor';
                  const isSignedOff = isReviewedByMD || isApprovedBySupervisor;
                  const isExpanded = expandedReportId === report.id;
                  const hasIssue = hasReportedIssue(report.obstacles_remarks);
                  const roleName = report.employee_name?.includes('Arjun')
                    ? 'AI Engineer'
                    : (report.employee_specialization || report.employee_role || 'Staff');
                  const chain = report.reporting_flow?.chain || [];
                  const isForwarded = Boolean(report.is_forwarded_to_md || report.reporting_flow?.last_forwarded_by);

                  // Is this report the user's own report?
                  const isOwnReport = (currentUser?.id && Number(report.user_id) === Number(currentUser.id)) ||
                    (userName && (report.employee_name || '').toLowerCase().includes(userName.split(' ')[0]));

                  return (
                    <React.Fragment key={report.id}>
                      <tr 
                        onClick={() => toggleExpand(report.id)}
                        className={`transition cursor-pointer select-none ${
                          isLight 
                            ? isExpanded ? 'bg-amber-50/40' : 'hover:bg-slate-50/80' 
                            : isExpanded ? 'bg-amber-500/5' : 'hover:bg-[#1c2128]/80'
                        }`}
                      >
                        {/* Employee & Role */}
                        <td className="py-2.5 px-3 align-top min-w-[190px]">
                          <div className="flex items-center space-x-2">
                            <div className={`w-8 h-8 rounded-xl text-white flex items-center justify-center font-black text-xs shadow-2xs shrink-0 ${
                              isForwarded 
                                ? 'bg-gradient-to-tr from-indigo-500 to-purple-500'
                                : 'bg-gradient-to-tr from-amber-500 to-orange-400'
                            }`}>
                              {(report.employee_name || 'E').slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 dark:text-white truncate">
                                {report.employee_name}
                              </div>
                              <div className={`text-[10px] font-semibold truncate ${
                                isForwarded ? 'text-indigo-600 dark:text-indigo-400' : 'text-amber-600 dark:text-amber-400'
                              }`}>
                                {roleName}
                              </div>
                              <div className="text-[9px] text-slate-400">
                                {report.department || 'Operations'}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Deliverables & Forwarding Trail */}
                        <td className="py-2.5 px-3 align-top max-w-[380px]">
                          <div className="font-semibold text-slate-800 dark:text-slate-200 line-clamp-1">
                            {report.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                            {report.report_summary || report.description || 'Details recorded'}
                          </div>

                          {/* Forwarded Details Banner if forwarded */}
                          {isForwarded ? (
                            <div className="mt-1.5 p-1.5 rounded-lg bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900/40 text-[11px]">
                              <div className="flex items-center gap-1.5 text-indigo-700 dark:text-indigo-300 font-bold">
                                <ArrowRight className="w-3 h-3 text-indigo-500 shrink-0" />
                                <span>Forwarded by {report.reporting_flow?.last_forwarded_by || 'Supervisor'} ({report.reporting_flow?.last_forwarded_role || 'Head'})</span>
                              </div>
                              {report.reporting_flow?.last_forwarded_notes && (
                                <div className="text-[10px] text-slate-600 dark:text-slate-300 italic mt-0.5 line-clamp-1">
                                  "{report.reporting_flow.last_forwarded_notes}"
                                </div>
                              )}
                              <div className="text-[9px] text-indigo-600/80 dark:text-indigo-400/80 mt-1 font-mono flex items-center gap-1">
                                <span>Path:</span>
                                <span>{chain.length > 0 ? chain.join(' ➔ ') : `${report.employee_name} ➔ ${report.reporting_flow?.last_forwarded_by || 'Supervisor'} ➔ MD`}</span>
                              </div>
                            </div>
                          ) : (
                            <div className="text-[9px] text-slate-400 mt-1 flex items-center gap-1 font-mono">
                              <ShieldCheck className="w-2.5 h-2.5 text-amber-500" />
                              <span>Supervisor: {report.reporting_flow?.supervisor?.name || report.current_reviewer_name || 'Department Head'}</span>
                            </div>
                          )}
                        </td>

                        {/* Hours */}
                        <td className="py-2.5 px-3 align-top text-center whitespace-nowrap">
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {report.hours_spent ? `${report.hours_spent}h` : '8h'}
                          </span>
                        </td>

                        {/* Work Status */}
                        <td className="py-2.5 px-3 align-top whitespace-nowrap">
                          {hasIssue ? (
                            <span 
                              className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 inline-flex items-center gap-1"
                              title={report.obstacles_remarks}
                            >
                              <AlertTriangle className="w-3 h-3 text-amber-600" /> Issue Noted
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> No Issues
                            </span>
                          )}
                        </td>

                        {/* Review State */}
                        <td className="py-2.5 px-3 align-top whitespace-nowrap">
                          {isReviewedByMD ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 inline-flex items-center gap-1">
                              <Check className="w-3 h-3" /> Approved by MD
                            </span>
                          ) : isApprovedBySupervisor ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/10 text-teal-700 dark:text-teal-400 border border-teal-500/20 inline-flex items-center gap-1">
                              <Check className="w-3 h-3" /> Approved by Supervisor
                            </span>
                          ) : isForwarded ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-400 border border-indigo-500/30 inline-flex items-center gap-1 animate-pulse">
                              <ArrowRight className="w-3 h-3" /> Forwarded
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 inline-flex items-center gap-1 animate-pulse">
                              <Sparkles className="w-3 h-3" /> Awaiting Review
                            </span>
                          )}
                        </td>

                        {/* Action Buttons */}
                        <td className="py-2.5 px-3 align-top text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1.5">
                            
                            {/* Expand toggle */}
                            <button
                              type="button"
                              onClick={() => toggleExpand(report.id)}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition cursor-pointer"
                              title={isExpanded ? 'Collapse' : 'Expand'}
                            >
                              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            </button>

                            {/* 1. Managing Director Actions */}
                            {isMD && (
                              <button
                                type="button"
                                onClick={() => setActiveReviewReport(report)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                                  isReviewedByMD
                                    ? 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'
                                    : 'bg-amber-500 hover:bg-amber-600 text-white shadow-xs shadow-amber-500/25'
                                }`}
                              >
                                <span>{isReviewedByMD ? 'View' : 'Review'}</span>
                              </button>
                            )}

                            {/* 2. Department Head / GM Actions on Subordinate Reports */}
                            {(isDeptHead || isGM) && !isOwnReport && (
                              <>
                                {/* Approve Button */}
                                {!isSignedOff && (
                                  <button
                                    type="button"
                                    onClick={() => handleSupervisorApprove(report.id)}
                                    disabled={approvingId === report.id}
                                    className="px-2.5 py-1.5 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                    title="Supervisor Review & Approve"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>{approvingId === report.id ? 'Approving...' : 'Approve'}</span>
                                  </button>
                                )}

                                {/* Forward to Higher Tier / MD */}
                                {!isReviewedByMD && (
                                  <button
                                    type="button"
                                    onClick={() => setForwardReportModalItem(report)}
                                    className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition flex items-center gap-1 cursor-pointer"
                                    title="Forward to Higher Tier or MD with notes"
                                  >
                                    <ArrowRight className="w-3.5 h-3.5 text-indigo-500" />
                                    <span>Forward</span>
                                  </button>
                                )}
                              </>
                            )}

                            {/* 3. User's Own Report Edit */}
                            {isOwnReport && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingReportItem(report);
                                  setIsSubmitModalOpen(true);
                                }}
                                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition cursor-pointer"
                              >
                                <span>Edit</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Expandable Details Drawer */}
                      {isExpanded && (
                        <tr className={isLight ? 'bg-amber-50/20' : 'bg-[#1c2128]/50'}>
                          <td colSpan={6} className="p-4 border-t border-dashed border-amber-200 dark:border-amber-900/40">
                            
                            {/* Escalation Path & History Box */}
                            {isForwarded && (
                              <div className="mb-4 p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900/40 space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                                    <ArrowRight className="w-3.5 h-3.5 text-indigo-600" />
                                    Forwarded Escalation Path & Audit Trail
                                  </span>
                                  {report.reporting_flow?.last_forwarded_at && (
                                    <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">
                                      Forwarded at {new Date(report.reporting_flow.last_forwarded_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-700 dark:text-slate-300">
                                  <strong>Forwarded by:</strong> {report.reporting_flow?.last_forwarded_by} ({report.reporting_flow?.last_forwarded_role})
                                  {report.reporting_flow?.last_forwarded_notes && (
                                    <p className="italic mt-0.5">"{report.reporting_flow.last_forwarded_notes}"</p>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Full Work Report Details */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                              <div className="p-3 rounded-xl bg-white dark:bg-[#161b22] border border-slate-200 dark:border-slate-800 space-y-1">
                                <div className="text-[10px] font-bold uppercase text-slate-400">Deliverables & Summary</div>
                                <div className="font-semibold text-slate-800 dark:text-slate-200">{report.report_summary || report.title}</div>
                                {report.report_details && (
                                  <div className="text-slate-600 dark:text-slate-400 whitespace-pre-line mt-1">{report.report_details}</div>
                                )}
                              </div>
                              <div className="p-3 rounded-xl bg-white dark:bg-[#161b22] border border-slate-200 dark:border-slate-800 space-y-1">
                                <div className="text-[10px] font-bold uppercase text-slate-400">Materials, Shift & Notes</div>
                                <div className="text-slate-600 dark:text-slate-400"><strong>Shift:</strong> {report.shift || 'Day Shift'} • <strong>Hours:</strong> {report.hours_spent || 8}h</div>
                                {report.materials_used && (
                                  <div className="text-slate-600 dark:text-slate-400"><strong>Materials:</strong> {report.materials_used}</div>
                                )}
                                <div className="text-slate-600 dark:text-slate-400">
                                  <strong>Obstacles / Remarks:</strong> {report.obstacles_remarks || 'No issues reported.'}
                                </div>
                                {report.review_notes && (
                                  <div className="text-amber-700 dark:text-amber-400 mt-1 p-2 rounded-lg bg-amber-500/10 border border-amber-500/20">
                                    <strong>Executive Note:</strong> "{report.review_notes}"
                                  </div>
                                )}
                              </div>
                            </div>

                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards Stack (< md) */}
          <div className="block md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {filteredReports.map((report) => {
              const isReviewedByMD = Boolean(report.reviewed_at || report.current_reporting_stage === 'reviewed_by_md');
              const isApprovedBySupervisor = report.current_reporting_stage === 'approved_by_supervisor';
              const isSignedOff = isReviewedByMD || isApprovedBySupervisor;
              const hasIssue = hasReportedIssue(report.obstacles_remarks);
              const isExpanded = expandedReportId === report.id;
              const isForwarded = Boolean(report.is_forwarded_to_md || report.reporting_flow?.last_forwarded_by);

              const isOwnReport = (currentUser?.id && Number(report.user_id) === Number(currentUser.id)) ||
                (userName && (report.employee_name || '').toLowerCase().includes(userName.split(' ')[0]));

              return (
                <div key={report.id} className="p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center space-x-2">
                      <div className={`w-8 h-8 rounded-xl text-white flex items-center justify-center font-black text-xs shrink-0 ${
                        isForwarded ? 'bg-gradient-to-tr from-indigo-500 to-purple-500' : 'bg-gradient-to-tr from-amber-500 to-orange-400'
                      }`}>
                        {(report.employee_name || 'E').slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-bold text-xs text-slate-900 dark:text-white">{report.employee_name}</div>
                        <div className="text-[10px] text-amber-600 dark:text-amber-400">{report.employee_specialization || report.department}</div>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {report.hours_spent ? `${report.hours_spent}h` : '8h'}
                    </span>
                  </div>

                  <div className="font-semibold text-xs text-slate-800 dark:text-slate-200">
                    {report.title}
                  </div>
                  {report.report_summary && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                      {report.report_summary}
                    </div>
                  )}

                  {/* Status Pills */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {hasIssue ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                        Issue Noted
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                        No Issues
                      </span>
                    )}
                    {isReviewedByMD ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        Approved by MD
                      </span>
                    ) : isApprovedBySupervisor ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/10 text-teal-700 dark:text-teal-400">
                        Approved by Supervisor
                      </span>
                    ) : isForwarded ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-400">
                        Forwarded
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400">
                        Awaiting Review
                      </span>
                    )}
                  </div>

                  {/* Actions Bar */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => toggleExpand(report.id)}
                      className="text-xs font-bold text-slate-500 flex items-center gap-1 cursor-pointer"
                    >
                      <span>{isExpanded ? 'Hide Details' : 'View Details'}</span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>

                    <div className="flex items-center gap-1.5">
                      {isMD && (
                        <button
                          type="button"
                          onClick={() => setActiveReviewReport(report)}
                          className="px-3 py-1 rounded-xl text-xs font-bold bg-amber-500 text-white"
                        >
                          {isReviewedByMD ? 'View' : 'Review'}
                        </button>
                      )}

                      {(isDeptHead || isGM) && !isOwnReport && (
                        <>
                          {!isSignedOff && (
                            <button
                              type="button"
                              onClick={() => handleSupervisorApprove(report.id)}
                              disabled={approvingId === report.id}
                              className="px-2.5 py-1 rounded-xl text-xs font-bold bg-emerald-600 text-white"
                            >
                              Approve
                            </button>
                          )}
                          {!isReviewedByMD && (
                            <button
                              type="button"
                              onClick={() => setForwardReportModalItem(report)}
                              className="px-2.5 py-1 rounded-xl text-xs font-bold bg-indigo-600 text-white"
                            >
                              Forward
                            </button>
                          )}
                        </>
                      )}

                      {isOwnReport && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingReportItem(report);
                            setIsSubmitModalOpen(true);
                          }}
                          className="px-2.5 py-1 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                        >
                          Edit
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Mobile Expanded Drawer */}
                  {isExpanded && (
                    <div className="mt-2 p-3 rounded-xl bg-slate-50 dark:bg-[#1c2128] border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                      {report.report_details && (
                        <div><strong>Details:</strong> <span className="whitespace-pre-line">{report.report_details}</span></div>
                      )}
                      {report.materials_used && (
                        <div><strong>Materials:</strong> {report.materials_used}</div>
                      )}
                      <div><strong>Status / Notes:</strong> {report.obstacles_remarks || 'No issues reported.'}</div>
                      {report.review_notes && (
                        <div className="p-2 rounded bg-amber-500/10 text-amber-700 dark:text-amber-400 font-semibold">
                          Executive Note: "{report.review_notes}"
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* ======================================================== */
        /* B. CARDS GRID VIEW                                       */
        /* ======================================================== */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredReports.map((report) => {
            const isReviewedByMD = Boolean(report.reviewed_at || report.current_reporting_stage === 'reviewed_by_md');
            const isApprovedBySupervisor = report.current_reporting_stage === 'approved_by_supervisor';
            const isSignedOff = isReviewedByMD || isApprovedBySupervisor;
            const hasIssue = hasReportedIssue(report.obstacles_remarks);
            const isForwarded = Boolean(report.is_forwarded_to_md || report.reporting_flow?.last_forwarded_by);

            const isOwnReport = (currentUser?.id && Number(report.user_id) === Number(currentUser.id)) ||
              (userName && (report.employee_name || '').toLowerCase().includes(userName.split(' ')[0]));

            return (
              <div 
                key={report.id}
                className={`p-4 rounded-2xl border transition-all shadow-2xs flex flex-col justify-between ${
                  isLight ? 'bg-white border-slate-200 hover:border-amber-400/80' : 'bg-[#161b22] border-[#30363d] hover:border-amber-500/50'
                }`}
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center space-x-2">
                      <div className={`w-8 h-8 rounded-xl text-white flex items-center justify-center font-black text-xs shrink-0 ${
                        isForwarded ? 'bg-gradient-to-tr from-indigo-500 to-purple-500' : 'bg-gradient-to-tr from-amber-500 to-orange-400'
                      }`}>
                        {(report.employee_name || 'E').slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-slate-900 dark:text-white truncate">{report.employee_name}</div>
                        <div className="text-[10px] text-amber-600 dark:text-amber-400 truncate">{report.employee_specialization || report.department}</div>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {report.hours_spent ? `${report.hours_spent}h` : '8h'}
                    </span>
                  </div>

                  {/* Card Body */}
                  <div className="mt-3 space-y-1.5">
                    <div className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                      {report.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                      {report.report_summary || report.description}
                    </div>

                    {isForwarded && (
                      <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900 text-[10px] text-indigo-700 dark:text-indigo-300 font-bold">
                        Forwarded by {report.reporting_flow?.last_forwarded_by}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Footer */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    {hasIssue ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400">
                        Issue
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                        Clear
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isMD && (
                      <button
                        type="button"
                        onClick={() => setActiveReviewReport(report)}
                        className="px-3 py-1 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white cursor-pointer"
                      >
                        {isReviewedByMD ? 'View' : 'Review'}
                      </button>
                    )}

                    {(isDeptHead || isGM) && !isOwnReport && (
                      <>
                        {!isSignedOff && (
                          <button
                            type="button"
                            onClick={() => handleSupervisorApprove(report.id)}
                            disabled={approvingId === report.id}
                            className="px-2.5 py-1 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                          >
                            Approve
                          </button>
                        )}
                        {!isReviewedByMD && (
                          <button
                            type="button"
                            onClick={() => setForwardReportModalItem(report)}
                            className="px-2.5 py-1 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                          >
                            Forward
                          </button>
                        )}
                      </>
                    )}

                    {isOwnReport && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingReportItem(report);
                          setIsSubmitModalOpen(true);
                        }}
                        className="px-2.5 py-1 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL 1: Managing Director Executive Review Modal */}
      {activeReviewReport && (
        <ExecutiveReportReviewModal
          isOpen={Boolean(activeReviewReport)}
          report={activeReviewReport}
          currentUser={currentUser}
          theme={theme}
          onClose={() => setActiveReviewReport(null)}
          onSuccess={() => {
            fetchReports();
            setActiveReviewReport(null);
          }}
        />
      )}

      {/* MODAL 2: Supervisor Forwarding Modal (Dept Heads & GM) */}
      {forwardReportModalItem && (
        <SupervisorForwardModal
          isOpen={Boolean(forwardReportModalItem)}
          report={forwardReportModalItem}
          currentUser={currentUser}
          theme={theme}
          onClose={() => setForwardReportModalItem(null)}
          onSuccess={() => {
            fetchReports();
            setForwardReportModalItem(null);
          }}
        />
      )}

      {/* MODAL 3: Submit / Edit Daily Work Report Modal */}
      {isSubmitModalOpen && (
        <SubmitWorkReportModal
          isOpen={isSubmitModalOpen}
          currentUser={currentUser}
          reportItem={editingReportItem}
          theme={theme}
          onClose={() => {
            setIsSubmitModalOpen(false);
            setEditingReportItem(null);
          }}
          onSuccess={() => {
            fetchReports();
            setIsSubmitModalOpen(false);
            setEditingReportItem(null);
          }}
        />
      )}

    </div>
  );
}
