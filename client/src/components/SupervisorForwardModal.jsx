import React, { useState, useEffect } from 'react';
import { 
  X, ArrowRight, ShieldCheck, AlertCircle, Send, CheckCircle2, 
  HelpCircle, User, Briefcase, FileText 
} from 'lucide-react';
import AnimatedModal from './AnimatedModal';

export default function SupervisorForwardModal({
  isOpen,
  report,
  currentUser,
  onClose,
  onSuccess,
  theme = 'light'
}) {
  if (!isOpen || !report) return null;

  const isLight = theme === 'light';
  const userName = (currentUser?.name || '').toLowerCase();
  const userId = Number(currentUser?.id);
  const isGeorgeThomas = userId === 13 || userName.includes('george');
  const isPratheesh = userId === 21 || userName.includes('pratheesh');
  const isShinod = userId === 33 || userName.includes('shinod');
  const isGM = userId === 25 || userName.includes('anish kumar');
  const isAjeesh = userId === 34 || userName.includes('ajeesh');
  const isSunilAliyar = userId === 85 || userName.includes('sunil aliyar');
  const isVijesh = userId === 81 || userName.includes('vijesh');
  const isWelderLead = isSunilAliyar || isVijesh;
  const isRemanan = userId === 71 || userName.includes('remanan');
  const isSukanto = userId === 75 || userName.includes('sukanto');
  const isSignTechLead = [51, 44, 83, 65].includes(userId) ||
    ['joshy vasu', 'devadas', 'akash rana', 'ratheesh k s'].some(n => userName.includes(n));
  const isAjeeshReport = report?.user_id === 34 || (report?.employee_name || '').toLowerCase().includes('ajeesh');
  const isSreejaReport = report?.user_id === 88 || (report?.employee_name || '').toLowerCase().includes('sreeja');
  const isRatheeshOrArunReport = report?.user_id === 40 || report?.user_id === 66 ||
    ['ratheesh p r', 'arun p madhu'].some(n => (report?.employee_name || '').toLowerCase().includes(n));
  const isAnandhuSunilReport = report?.user_id === 39 ||
    ['anandhu sunil'].some(n => (report?.employee_name || '').toLowerCase().includes(n));
  const isManuMahesh = userId === 27 || userName.includes('manu mahesh');
  const isRebeesh = userId === 30 || userName.includes('rebeesh');
  const isJamesTMReport = report?.user_id === 50 || (report?.employee_name || '').toLowerCase().includes('james');

  // Hierarchy forwarding route (Adjacent Top Tier Only):
  // 1. Sunil Aliyar & Vijesh A V -> Remanan N N (Fabrication Manager)
  // 2. Remanan N N -> Pratheesh K S (Project Head - Interior & Exterior)
  // 3. George Thomas (Senior Interior & Exterior Designer) -> Pratheesh K S (Project Head)
  // 4. Ajeesh Vijayan (Purchase & Fleet Manager) -> Pratheesh K S (Project Head) OR Shinod N T (Signage Head) OR Anish Kumar (General Manager)
  // 5. Sukanto Mishal (CNC Operator / Lead) -> Shinod N T (Signage Project Head) strictly (adjacent top tier)
  // 6. Lead Sign Technicians (Joshy, Devadas, Akash, Ratheesh) -> Sukanto Mishal (CNC Operator) OR Shinod N T (Signage Project Head)
  // 7. Project Heads (Shinod N T / Pratheesh K S) -> Anish Kumar (General Manager) strictly (adjacent top tier)
  // 8. Rebeesh K S (Finance Manager) -> Anish Kumar (General Manager) strictly (adjacent top tier)
  // 9. Anish Kumar (General Manager) -> Manoj P M (Managing Director) strictly (adjacent top tier)
  // 10. Manu Mahesh (Sales & Marketing Manager) -> Manoj P M (Managing Director) strictly (adjacent top tier)
  const defaultTarget = isRebeesh
    ? 'gm'
    : isWelderLead
    ? 'fabrication_manager'
    : isRemanan
      ? 'head'
      : isGeorgeThomas
        ? 'head'
        : (isSukanto || isSignTechLead)
          ? 'head_signage'
          : (isShinod || isPratheesh)
            ? 'gm'
            : isAjeesh
              ? 'head'
              : (isGM || isManuMahesh || isAjeeshReport || isJamesTMReport ? 'md' : 'md');
  const [targetReviewer, setTargetReviewer] = useState(defaultTarget);
  const [forwardNotes, setForwardNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setTargetReviewer(defaultTarget);
    setForwardNotes('');
    setError('');
  }, [isOpen, report?.id, defaultTarget]);

  const quickNotes = [
    'Critical issue requiring immediate higher-tier intervention.',
    'Budget & expense approval required before proceeding.',
    'Material shortage delay escalation for site delivery.',
    'Client commercial milestone approval requested.',
    'Supervisor verified on-site. Recommend executive sign-off.'
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!forwardNotes.trim()) {
      setError('Please provide a reason or note for forwarding this report.');
      return;
    }

    try {
      setSubmitting(true);
      setError('');

      let target_stage = 'forwarded_to_md';
      let target_reviewer_id = 19;
      let target_reviewer_name = 'Manoj P M';

      if (targetReviewer === 'fabrication_manager') {
        target_stage = 'forwarded_to_fabrication_manager';
        target_reviewer_id = 71;
        target_reviewer_name = 'Remanan N N';
      } else if (targetReviewer === 'sukanto') {
        target_stage = 'forwarded_to_lead';
        target_reviewer_id = 75;
        target_reviewer_name = 'Sukanto Mishal';
      } else if (targetReviewer === 'head' || targetReviewer === 'head_interior') {
        target_stage = 'forwarded_to_project_head';
        target_reviewer_id = 21;
        target_reviewer_name = 'Pratheesh K S';
      } else if (targetReviewer === 'head_signage') {
        target_stage = 'forwarded_to_signage_head';
        target_reviewer_id = 33;
        target_reviewer_name = 'Shinod N T';
      } else if (targetReviewer === 'gm') {
        target_stage = 'forwarded_to_gm';
        target_reviewer_id = 25;
        target_reviewer_name = 'Anish Kumar';
      } else if (targetReviewer === 'front_office_1') {
        target_stage = 'forwarded_to_front_office';
        target_reviewer_id = 16;
        target_reviewer_name = 'Sreelakshmi R';
      } else if (targetReviewer === 'front_office_2') {
        target_stage = 'forwarded_to_front_office';
        target_reviewer_id = 17;
        target_reviewer_name = 'Neethu Vijayan';
      } else if (targetReviewer === 'md') {
        target_stage = 'forwarded_to_md';
        target_reviewer_id = 19;
        target_reviewer_name = 'Manoj P M';
      }

      const payload = {
        forwarder_id: currentUser?.id,
        forwarder_name: currentUser?.name || 'Department Supervisor',
        forwarder_role: currentUser?.specialization || currentUser?.role || 'Department Head',
        forward_notes: forwardNotes.trim(),
        target_stage,
        target_reviewer_id,
        target_reviewer_name
      };

      const res = await fetch(`/api/work-reports/${report.id}/forward`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to forward report');
      }

      const updated = await res.json();
      if (onSuccess) onSuccess(updated);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatedModal onClose={onClose} maxWidth="max-w-lg" theme={theme}>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-200 dark:border-slate-800 pr-10">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <ArrowRight className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">Forward Report to Higher Tier</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Escalate subordinate report up the organizational hierarchy
              </p>
            </div>
          </div>
        </div>

        {/* Report Context Card */}
        <div className="mt-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-[#1c2128] border border-slate-200 dark:border-[#30363d] space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
            <span className="flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-indigo-500" />
              {report.employee_name} ({report.employee_specialization || report.department || 'Staff'})
            </span>
            <span className="text-[10px] text-slate-400 font-mono">ID #{report.id}</span>
          </div>
          <div className="text-xs font-extrabold text-slate-900 dark:text-white line-clamp-1">
            {report.title}
          </div>
          {report.report_summary && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 italic">
              "{report.report_summary}"
            </div>
          )}
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mt-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          
          {/* Destination Selector */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Forward Destination:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {/* Sunil Aliyar (85) & Vijesh A V (81) forward to Remanan N N (Fabrication Manager) */}
              {isWelderLead && (
                <button
                  type="button"
                  onClick={() => setTargetReviewer('fabrication_manager')}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                    targetReviewer === 'fabrication_manager'
                      ? 'bg-indigo-500/10 border-indigo-500 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#1c2128]'
                  }`}
                >
                  <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">Fabrication Manager</span>
                  <span className="text-[11px] font-bold">Remanan N N</span>
                  <span className="text-[10px] text-slate-500">Fabrication & Welding</span>
                </button>
              )}

              {/* Remanan N N (71) forwards to Pratheesh K S (Project Head) */}
              {isRemanan && (
                <button
                  type="button"
                  onClick={() => setTargetReviewer('head')}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                    targetReviewer === 'head'
                      ? 'bg-indigo-500/10 border-indigo-500 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#1c2128]'
                  }`}
                >
                  <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">Project Head</span>
                  <span className="text-[11px] font-bold">Pratheesh K S</span>
                  <span className="text-[10px] text-slate-500">Interior & Exterior Project Head</span>
                </button>
              )}

              {/* George Thomas forwards to Project Head (Pratheesh K S) */}
              {isGeorgeThomas && (
                <button
                  type="button"
                  onClick={() => setTargetReviewer('head')}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                    targetReviewer === 'head'
                      ? 'bg-indigo-500/10 border-indigo-500 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#1c2128]'
                  }`}
                >
                  <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">Project Head</span>
                  <span className="text-[11px] font-bold">Pratheesh K S</span>
                  <span className="text-[10px] text-slate-500">Interior & Exterior Project Head</span>
                </button>
              )}

              {/* Ajeesh Vijayan forwards to his 3 Direct Reporting Heads: Pratheesh K S, Shinod N T, Anish Kumar & 2 Front Office Managers: Sreelakshmi R, Neethu Vijayan */}
              {isAjeesh && (
                <>
                  <button
                    type="button"
                    onClick={() => setTargetReviewer('head')}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                      targetReviewer === 'head'
                        ? 'bg-indigo-500/10 border-indigo-500 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#1c2128]'
                    }`}
                  >
                    <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">Project Head</span>
                    <span className="text-[11px] font-bold">Pratheesh K S</span>
                    <span className="text-[10px] text-slate-500">Interior & Exterior Project Head</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTargetReviewer('head_signage')}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                      targetReviewer === 'head_signage'
                        ? 'bg-indigo-500/10 border-indigo-500 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#1c2128]'
                    }`}
                  >
                    <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">Project Head</span>
                    <span className="text-[11px] font-bold">Shinod N T</span>
                    <span className="text-[10px] text-slate-500">Signage Project Head</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTargetReviewer('gm')}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                      targetReviewer === 'gm'
                        ? 'bg-indigo-500/10 border-indigo-500 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#1c2128]'
                    }`}
                  >
                    <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">General Manager</span>
                    <span className="text-[11px] font-bold">Anish Kumar</span>
                    <span className="text-[10px] text-slate-500">Executive Management</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTargetReviewer('front_office_1')}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                      targetReviewer === 'front_office_1'
                        ? 'bg-indigo-500/10 border-indigo-500 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#1c2128]'
                    }`}
                  >
                    <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">Front Office Manager 1</span>
                    <span className="text-[11px] font-bold">Sreelakshmi R</span>
                    <span className="text-[10px] text-slate-500">Front Office Operations</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTargetReviewer('front_office_2')}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                      targetReviewer === 'front_office_2'
                        ? 'bg-indigo-500/10 border-indigo-500 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#1c2128]'
                    }`}
                  >
                    <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">Front Office Manager 2</span>
                    <span className="text-[11px] font-bold">Neethu Vijayan</span>
                    <span className="text-[10px] text-slate-500">Front Office Operations</span>
                  </button>
                </>
              )}

              {/* Sukanto Mishal (75) forwards strictly to Shinod N T (Signage Project Head) - adjacent top tier */}
              {isSukanto && (
                <button
                  type="button"
                  onClick={() => setTargetReviewer('head_signage')}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                    targetReviewer === 'head_signage'
                      ? 'bg-indigo-500/10 border-indigo-500 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#1c2128]'
                  }`}
                >
                  <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">Project Head</span>
                  <span className="text-[11px] font-bold">Shinod N T</span>
                  <span className="text-[10px] text-slate-500">Signage Project Head</span>
                </button>
              )}

              {/* Lead Sign Technicians (Joshy Vasu, Devadas E K, Akash Rana, Ratheesh K S) forward to Sukanto Mishal or Shinod N T */}
              {isSignTechLead && (
                <>
                  <button
                    type="button"
                    onClick={() => setTargetReviewer('sukanto')}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                      targetReviewer === 'sukanto'
                        ? 'bg-indigo-500/10 border-indigo-500 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#1c2128]'
                    }`}
                  >
                    <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">CNC Operator / Lead</span>
                    <span className="text-[11px] font-bold">Sukanto Mishal</span>
                    <span className="text-[10px] text-slate-500">Signage Production</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTargetReviewer('head_signage')}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                      targetReviewer === 'head_signage'
                        ? 'bg-indigo-500/10 border-indigo-500 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#1c2128]'
                    }`}
                  >
                    <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">Project Head</span>
                    <span className="text-[11px] font-bold">Shinod N T</span>
                    <span className="text-[10px] text-slate-500">Signage Project Head</span>
                  </button>
                </>
              )}

              {/* General Manager option for Project Heads (Pratheesh, Shinod) */}
              {!isAjeesh && !isGeorgeThomas && !isWelderLead && !isRemanan && !isSukanto && !isSignTechLead && !isGM && !isManuMahesh && (
                <button
                  type="button"
                  onClick={() => setTargetReviewer('gm')}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                    targetReviewer === 'gm'
                      ? 'bg-indigo-500/10 border-indigo-500 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#1c2128]'
                  }`}
                >
                  <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">General Manager</span>
                  <span className="text-[11px] font-bold">Anish Kumar</span>
                  <span className="text-[10px] text-slate-500">Executive Management</span>
                </button>
              )}

              {/* Managing Director option: Strictly for GM (Anish Kumar), Manu Mahesh (Sales & Marketing Manager), or for Project Heads reviewing an Ajeesh/Sreeja report as per frozen spec */}
              {!isAjeesh && !isRebeesh && !isGeorgeThomas && !isWelderLead && !isRemanan && !isSukanto && !isSignTechLead && (isGM || isManuMahesh || ((isAjeeshReport || isSreejaReport) && (isPratheesh || isShinod))) && (
                <button
                  type="button"
                  onClick={() => setTargetReviewer('md')}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                    targetReviewer === 'md'
                      ? 'bg-amber-500/10 border-amber-500 text-amber-700 dark:text-amber-400 ring-2 ring-amber-500/20'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#1c2128]'
                  }`}
                >
                  <span className="text-xs font-black text-amber-600 dark:text-amber-400">Managing Director</span>
                  <span className="text-[11px] font-bold">Manoj P M</span>
                  <span className="text-[10px] text-slate-500">Apex Authority / MD</span>
                </button>
              )}
            </div>
          </div>

          {/* Forwarding Reason Notes */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Reason / Notes for Higher Tier: <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              value={forwardNotes}
              onChange={(e) => setForwardNotes(e.target.value)}
              placeholder="State why this report requires escalation (e.g. cash reimbursement, site roadblock, client approval)..."
              className={`w-full p-3 rounded-2xl border text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none ${
                isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
              }`}
            />
            {/* Quick Chips */}
            <div className="flex flex-wrap gap-1.5 mt-2">
              {quickNotes.map((note, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setForwardNotes(note)}
                  className={`text-[10px] font-semibold px-2 py-1 rounded-lg border transition cursor-pointer ${
                    forwardNotes === note
                      ? 'bg-indigo-500 text-white border-indigo-500'
                      : isLight
                        ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                        : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-300'
                  }`}
                >
                  {note.slice(0, 36)}...
                </button>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300'
              }`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-xs font-black bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-500/25 transition flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Forwarding...' : 'Forward to Higher Tier'}</span>
            </button>
          </div>

        </form>
      </div>
    </AnimatedModal>
  );
}
