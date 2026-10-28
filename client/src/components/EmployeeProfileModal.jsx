import React, { useState, useEffect } from 'react';
import { 
  X, User, Mail, Phone, Briefcase, Calendar, ShieldCheck, 
  ClipboardList, Plus, CheckCircle2, Clock, AlertTriangle, Layers,
  ChevronRight, RefreshCw, FileText, Upload, Download, Trash2, 
  Edit2, MapPin, CreditCard, Award, FileCheck, ExternalLink, 
  Eye, Copy, Check, HeartPulse, Building2, Shield, Sparkles, AlertCircle
} from 'lucide-react';
import AnimatedModal from './AnimatedModal';
import WorkReportModal from './WorkReportModal';
import { getEmployeeReportingManager } from '../utils/companyHierarchy';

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

  // Navigation & Data States
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'employment' | 'statutory' | 'documents' | 'work_reports'
  const [loading, setLoading] = useState(true);
  const [profileData, setProfileData] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);

  // Sub-modal states
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isAddPromoModalOpen, setIsAddPromoModalOpen] = useState(false);
  const [isAllocateOpen, setIsAllocateOpen] = useState(false);
  const [selectedReportView, setSelectedReportView] = useState(null);

  // Form states
  const [editForm, setEditForm] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);

  // Upload Form states
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadDocType, setUploadDocType] = useState('cv');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploading, setUploading] = useState(false);

  // Promotion Form states
  const [promoForm, setPromoForm] = useState({
    effective_date: new Date().toISOString().split('T')[0],
    previous_designation: '',
    new_designation: '',
    previous_department: '',
    new_department: '',
    promotion_type: 'Promotion',
    increment_amount: '',
    reason_notes: '',
    approved_by: currentUser?.name || 'Managing Director Manoj P M'
  });
  const [savingPromo, setSavingPromo] = useState(false);

  // Fetch complete profile from backend
  const fetchFullProfile = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/employee-profiles/${employee.id}`);
      if (res.ok) {
        const data = await res.json();
        setProfileData(data);
        setEditForm({
          name: data.user?.name || employee.name || '',
          email: data.user?.email || employee.email || '',
          phone: data.profile?.primary_phone || data.user?.phone || employee.phone || '',
          employee_code: data.profile?.employee_code || `EMP-${String(employee.id).padStart(3, '0')}`,
          joining_date: data.profile?.joining_date || '',
          dob: data.profile?.dob || '',
          gender: data.profile?.gender || 'Male',
          blood_group: data.profile?.blood_group || 'O+',
          marital_status: data.profile?.marital_status || 'Single',
          fathers_name: data.profile?.fathers_name || '',
          current_address: data.profile?.current_address || '',
          permanent_address: data.profile?.permanent_address || '',
          city: data.profile?.city || 'Kochi',
          district: data.profile?.district || 'Ernakulam',
          state: data.profile?.state || 'Kerala',
          pincode: data.profile?.pincode || '',
          primary_phone: data.profile?.primary_phone || data.user?.phone || '',
          alternate_phone: data.profile?.alternate_phone || '',
          emergency_contact_name: data.profile?.emergency_contact_name || '',
          emergency_contact_relation: data.profile?.emergency_contact_relation || '',
          emergency_contact_phone: data.profile?.emergency_contact_phone || '',
          emergency_contact_address: data.profile?.emergency_contact_address || '',
          designation: data.profile?.designation || data.user?.specialization || employee.specialization || '',
          department: data.profile?.department || data.user?.department || employee.department || '',
          employment_type: data.profile?.employment_type || 'Full-time Permanent',
          work_shift: data.profile?.work_shift || 'Day Shift (9:00 AM - 6:00 PM)',
          work_location: data.profile?.work_location || 'Aluva Main Facility',
          reporting_manager: (data.profile?.reporting_manager && data.profile?.reporting_manager !== 'Ajeesh Vijayan / Manoj P M')
            ? data.profile.reporting_manager
            : getEmployeeReportingManager(data.user || employee).reportingManager,
          salary_ctc: data.profile?.salary_ctc || '',
          bank_name: data.profile?.bank_name || '',
          bank_account_no: data.profile?.bank_account_no || '',
          bank_ifsc: data.profile?.bank_ifsc || '',
          bank_branch: data.profile?.bank_branch || '',
          aadhaar_no: data.profile?.aadhaar_no || '',
          pan_no: data.profile?.pan_no || '',
          license_no: data.profile?.license_no || '',
          license_expiry: data.profile?.license_expiry || '',
          passport_no: data.profile?.passport_no || '',
          uan_pf_no: data.profile?.uan_pf_no || '',
          esi_no: data.profile?.esi_no || '',
          highest_qualification: data.profile?.highest_qualification || '',
          experience_summary: data.profile?.experience_summary || '',
          skills: data.profile?.skills || '',
          notes: data.profile?.notes || ''
        });

        setPromoForm(prev => ({
          ...prev,
          previous_designation: data.profile?.designation || employee.specialization || '',
          previous_department: data.profile?.department || employee.department || '',
          new_department: data.profile?.department || employee.department || ''
        }));
      }
    } catch (err) {
      console.error('Failed to load full employee profile:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (employee?.id) {
      fetchFullProfile();
    }
  }, [employee?.id]);

  // Handle Copy to clipboard with visual cue
  const handleCopy = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Save profile edits
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    try {
      setSavingEdit(true);
      const res = await fetch(`/api/employee-profiles/${employee.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm)
      });
      if (res.ok) {
        setIsEditModalOpen(false);
        fetchFullProfile();
      }
    } catch (err) {
      console.error('Failed to update employee profile:', err);
    } finally {
      setSavingEdit(false);
    }
  };

  // Upload Document
  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!uploadFile) return;

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('file', uploadFile);
      formData.append('doc_type', uploadDocType);
      formData.append('title', uploadTitle || uploadFile.name);
      formData.append('notes', uploadNotes);
      formData.append('uploaded_by', currentUser?.name || 'HR Management');

      const res = await fetch(`/api/employee-profiles/${employee.id}/documents`, {
        method: 'POST',
        body: formData
      });

      if (res.ok) {
        setUploadFile(null);
        setUploadTitle('');
        setUploadNotes('');
        setIsUploadModalOpen(false);
        fetchFullProfile();
      }
    } catch (err) {
      console.error('Failed to upload employee document:', err);
    } finally {
      setUploading(false);
    }
  };

  // Delete Document
  const handleDeleteDocument = async (docId) => {
    if (!window.confirm('Are you sure you want to delete this document from the employee profile?')) return;
    try {
      const res = await fetch(`/api/employee-profiles/${employee.id}/documents/${docId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        fetchFullProfile();
      }
    } catch (err) {
      console.error('Failed to delete document:', err);
    }
  };

  // Add Promotion / Career History
  const handleAddPromotion = async (e) => {
    e.preventDefault();
    try {
      setSavingPromo(true);
      const res = await fetch(`/api/employee-profiles/${employee.id}/promotions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(promoForm)
      });
      if (res.ok) {
        setIsAddPromoModalOpen(false);
        fetchFullProfile();
      }
    } catch (err) {
      console.error('Failed to log promotion record:', err);
    } finally {
      setSavingPromo(false);
    }
  };

  // Delete Promotion
  const handleDeletePromotion = async (promoId) => {
    if (!window.confirm('Delete this promotion log?')) return;
    try {
      const res = await fetch(`/api/employee-profiles/${employee.id}/promotions/${promoId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        fetchFullProfile();
      }
    } catch (err) {
      console.error('Failed to delete promotion record:', err);
    }
  };

  // Compute Tenure from Joining Date
  const calculateTenure = (joiningDateStr) => {
    if (!joiningDateStr) return 'N/A';
    const join = new Date(joiningDateStr);
    const now = new Date();
    if (isNaN(join.getTime())) return joiningDateStr;

    let years = now.getFullYear() - join.getFullYear();
    let months = now.getMonth() - join.getMonth();
    if (months < 0) {
      years--;
      months += 12;
    }
    if (years === 0 && months === 0) return 'Joined this month';
    if (years === 0) return `${months} month${months > 1 ? 's' : ''}`;
    return `${years} yr${years > 1 ? 's' : ''} ${months} mo${months > 1 ? 's' : ''}`;
  };

  // Check document availability tags
  const documents = profileData?.documents || [];
  const hasCv = documents.some(d => d.doc_type === 'cv');
  const hasAadhaar = documents.some(d => d.doc_type === 'aadhaar');
  const hasLicense = documents.some(d => d.doc_type === 'license');
  const hasPan = documents.some(d => d.doc_type === 'pan');

  const p = profileData?.profile || {};
  const u = profileData?.user || employee;

  return (
    <>
      <AnimatedModal onClose={onClose} maxWidth="max-w-5xl" theme={theme}>
        {() => (
          <div className="space-y-5">
            {/* ================================================================= */}
            {/* HEADER & EXECUTIVE STRIP                                          */}
            {/* ================================================================= */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center space-x-4">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500 via-orange-500 to-amber-600 text-slate-950 font-black text-2xl flex items-center justify-center shadow-lg shadow-amber-500/20 shrink-0">
                  {u.name ? u.name.charAt(0).toUpperCase() : 'E'}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-heading font-black text-slate-900 dark:text-white">
                      {u.name}
                    </h2>
                    <span className="font-mono text-xs font-black px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                      {p.employee_code || `EMP-${String(u.id).padStart(3, '0')}`}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25">
                      {p.designation || u.specialization || u.role}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                      ● {u.status || 'Active'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-y-1 gap-x-3 text-xs text-slate-500 dark:text-slate-400 mt-1.5 font-medium">
                    <span className="flex items-center space-x-1">
                      <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      <span>{p.department || u.department || 'Operations'}</span>
                    </span>
                    <span>&bull;</span>
                    {p.primary_phone && (
                      <span className="flex items-center space-x-1">
                        <Phone className="w-3.5 h-3.5 text-blue-500" />
                        <a href={`tel:${p.primary_phone}`} className="hover:underline font-mono">{p.primary_phone}</a>
                      </span>
                    )}
                    {p.blood_group && (
                      <>
                        <span>&bull;</span>
                        <span className="flex items-center space-x-1 text-rose-600 dark:text-rose-400 font-extrabold">
                          <HeartPulse className="w-3.5 h-3.5" />
                          <span>{p.blood_group}</span>
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Header Action Buttons */}
              <div className="flex items-center space-x-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs transition flex items-center space-x-1.5 cursor-pointer"
                  title="Edit full employee profile details"
                >
                  <Edit2 className="w-3.5 h-3.5 text-amber-500" />
                  <span>Edit Profile</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsAllocateOpen(true)}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs transition shadow-sm flex items-center space-x-1.5 active:scale-95 cursor-pointer"
                  title="Allocate Work / Task to this employee"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Allocate Work</span>
                </button>
              </div>
            </div>

            {/* ================================================================= */}
            {/* NAVIGATION TABS                                                   */}
            {/* ================================================================= */}
            <div className="flex items-center space-x-1.5 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition flex items-center space-x-2 whitespace-nowrap cursor-pointer ${
                  activeTab === 'overview'
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <User className="w-4 h-4" />
                <span>Overview & Personal</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('employment')}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition flex items-center space-x-2 whitespace-nowrap cursor-pointer ${
                  activeTab === 'employment'
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <Briefcase className="w-4 h-4" />
                <span>Career & Promotions</span>
                {profileData?.promotions?.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/20 font-black">
                    {profileData.promotions.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('statutory')}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition flex items-center space-x-2 whitespace-nowrap cursor-pointer ${
                  activeTab === 'statutory'
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <CreditCard className="w-4 h-4" />
                <span>ID, Aadhaar & Bank</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('documents')}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition flex items-center space-x-2 whitespace-nowrap cursor-pointer ${
                  activeTab === 'documents'
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <FileCheck className="w-4 h-4" />
                <span>Documents & CV</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/20 font-black">
                  {documents.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('work_reports')}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition flex items-center space-x-2 whitespace-nowrap cursor-pointer ${
                  activeTab === 'work_reports'
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <ClipboardList className="w-4 h-4" />
                <span>Daily Reports & Work</span>
                {profileData?.stats?.totalAllocations > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/20 font-black">
                    {profileData.stats.totalAllocations}
                  </span>
                )}
              </button>
            </div>

            {/* Loading Indicator */}
            {loading && (
              <div className="p-12 text-center text-xs text-slate-400 font-semibold flex items-center justify-center space-x-2">
                <RefreshCw className="w-4 h-4 animate-spin text-amber-500" />
                <span>Loading complete employee records...</span>
              </div>
            )}

            {!loading && (
              <div className="space-y-4 max-h-[62vh] overflow-y-auto pr-1">
                {/* ========================================================================= */}
                {/* TAB 1: OVERVIEW & PERSONAL INFO                                           */}
                {/* ========================================================================= */}
                {activeTab === 'overview' && (
                  <div className="space-y-4">
                    {/* Compliance & Document Checklist Badges */}
                    <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                      isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
                    }`}>
                      <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        Mandatory Compliance Records:
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`px-2.5 py-1 rounded-xl text-[11px] font-black flex items-center space-x-1.5 border ${
                          hasCv 
                            ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30' 
                            : 'bg-rose-500/10 text-rose-600 border-rose-500/30'
                        }`}>
                          {hasCv ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />}
                          <span>CV / Resume: {hasCv ? 'Verified' : 'Pending Upload'}</span>
                        </span>

                        <span className={`px-2.5 py-1 rounded-xl text-[11px] font-black flex items-center space-x-1.5 border ${
                          (p.aadhaar_no || hasAadhaar)
                            ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30' 
                            : 'bg-rose-500/10 text-rose-600 border-rose-500/30'
                        }`}>
                          {(p.aadhaar_no || hasAadhaar) ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />}
                          <span>Aadhaar: {(p.aadhaar_no || hasAadhaar) ? 'Verified' : 'Missing'}</span>
                        </span>

                        <span className={`px-2.5 py-1 rounded-xl text-[11px] font-black flex items-center space-x-1.5 border ${
                          p.emergency_contact_phone
                            ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30' 
                            : 'bg-amber-500/10 text-amber-600 border-amber-500/30'
                        }`}>
                          {p.emergency_contact_phone ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />}
                          <span>Emergency Contact: {p.emergency_contact_phone ? 'Registered' : 'Add Info'}</span>
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Personal & Demographic Card */}
                      <div className={`p-5 rounded-2xl border space-y-3.5 ${
                        isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161b22] border-[#30363d]'
                      }`}>
                        <div className="flex items-center space-x-2 border-b pb-2.5 border-slate-100 dark:border-slate-800">
                          <User className="w-4 h-4 text-amber-500" />
                          <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                            Personal & Demographics
                          </h4>
                        </div>

                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <div>
                            <span className="text-slate-400 font-bold text-[11px]">Full Name</span>
                            <div className="font-extrabold text-slate-800 dark:text-slate-200 mt-0.5">{u.name}</div>
                          </div>
                          <div>
                            <span className="text-slate-400 font-bold text-[11px]">Gender / Marital</span>
                            <div className="font-semibold text-slate-700 dark:text-slate-300 mt-0.5">{p.gender || 'Male'} &bull; {p.marital_status || 'Single'}</div>
                          </div>
                          <div>
                            <span className="text-slate-400 font-bold text-[11px]">Date of Birth (DOB)</span>
                            <div className="font-semibold text-slate-700 dark:text-slate-300 mt-0.5">{p.dob || 'Not Set'}</div>
                          </div>
                          <div>
                            <span className="text-slate-400 font-bold text-[11px]">Blood Group</span>
                            <div className="font-black text-rose-600 dark:text-rose-400 mt-0.5 flex items-center space-x-1">
                              <HeartPulse className="w-3 h-3" />
                              <span>{p.blood_group || 'O+'}</span>
                            </div>
                          </div>
                          <div>
                            <span className="text-slate-400 font-bold text-[11px]">Father's / Guardian Name</span>
                            <div className="font-semibold text-slate-700 dark:text-slate-300 mt-0.5">{p.fathers_name || 'N/A'}</div>
                          </div>
                          <div>
                            <span className="text-slate-400 font-bold text-[11px]">Highest Qualification</span>
                            <div className="font-semibold text-slate-700 dark:text-slate-300 mt-0.5">{p.highest_qualification || 'Diploma / Degree'}</div>
                          </div>
                        </div>
                      </div>

                      {/* Emergency Contact Card (Highlighted for medical safety) */}
                      <div className={`p-5 rounded-2xl border space-y-3.5 ${
                        isLight ? 'bg-amber-50/40 border-amber-200' : 'bg-amber-950/20 border-amber-800/40'
                      }`}>
                        <div className="flex items-center justify-between border-b pb-2.5 border-amber-200/50 dark:border-amber-800/40">
                          <div className="flex items-center space-x-2">
                            <AlertTriangle className="w-4 h-4 text-amber-500" />
                            <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                              Emergency Contact Information
                            </h4>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/20 text-amber-600 dark:text-amber-400">
                            Critical Alert
                          </span>
                        </div>

                        <div className="space-y-2.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-400 font-bold">Contact Person:</span>
                            <span className="font-extrabold text-slate-800 dark:text-slate-200">
                              {p.emergency_contact_name || 'Family Emergency Contact'}
                            </span>
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="text-slate-400 font-bold">Relationship:</span>
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              {p.emergency_contact_relation || 'Parent / Spouse / Next of Kin'}
                            </span>
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="text-slate-400 font-bold">Emergency Phone:</span>
                            {p.emergency_contact_phone ? (
                              <a
                                href={`tel:${p.emergency_contact_phone}`}
                                className="font-mono font-black text-blue-600 dark:text-blue-400 hover:underline flex items-center space-x-1"
                              >
                                <Phone className="w-3 h-3" />
                                <span>{p.emergency_contact_phone}</span>
                              </a>
                            ) : (
                              <span className="text-amber-600 font-bold italic">Not registered</span>
                            )}
                          </div>

                          {p.emergency_contact_address && (
                            <div className="pt-2 border-t border-amber-200/40 dark:border-amber-800/30">
                              <span className="text-slate-400 font-bold text-[11px]">Emergency Address:</span>
                              <p className="text-slate-700 dark:text-slate-300 text-xs mt-0.5 leading-relaxed font-medium">
                                {p.emergency_contact_address}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Contact & Communication */}
                      <div className={`p-5 rounded-2xl border space-y-3.5 ${
                        isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161b22] border-[#30363d]'
                      }`}>
                        <div className="flex items-center space-x-2 border-b pb-2.5 border-slate-100 dark:border-slate-800">
                          <Phone className="w-4 h-4 text-blue-500" />
                          <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                            Contact & Communication
                          </h4>
                        </div>

                        <div className="space-y-2.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-400 font-bold">Primary Mobile:</span>
                            {p.primary_phone ? (
                              <div className="flex items-center space-x-2">
                                <a href={`tel:${p.primary_phone}`} className="font-mono font-bold text-blue-600 dark:text-blue-400 hover:underline">
                                  {p.primary_phone}
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleCopy(p.primary_phone, 'phone')}
                                  className="p-1 text-slate-400 hover:text-amber-500 cursor-pointer"
                                  title="Copy phone"
                                >
                                  {copiedKey === 'phone' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                                </button>
                              </div>
                            ) : <span className="text-slate-400">N/A</span>}
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="text-slate-400 font-bold">Alternate Phone:</span>
                            <span className="font-mono text-slate-700 dark:text-slate-300">{p.alternate_phone || 'None'}</span>
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="text-slate-400 font-bold">Official / Personal Email:</span>
                            {u.email ? (
                              <a href={`mailto:${u.email}`} className="text-blue-600 dark:text-blue-400 hover:underline font-medium">
                                {u.email}
                              </a>
                            ) : <span className="text-slate-400">No email registered</span>}
                          </div>
                        </div>
                      </div>

                      {/* Residential & Permanent Address */}
                      <div className={`p-5 rounded-2xl border space-y-3.5 ${
                        isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161b22] border-[#30363d]'
                      }`}>
                        <div className="flex items-center space-x-2 border-b pb-2.5 border-slate-100 dark:border-slate-800">
                          <MapPin className="w-4 h-4 text-emerald-500" />
                          <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                            Address & Domicile Details
                          </h4>
                        </div>

                        <div className="space-y-3 text-xs">
                          <div>
                            <span className="text-slate-400 font-bold text-[11px]">Current / Residential Address:</span>
                            <p className="text-slate-700 dark:text-slate-300 font-medium mt-0.5 leading-relaxed">
                              {p.current_address || 'Ernakulam, Kerala'}
                              {p.city && `, ${p.city}`}
                              {p.district && `, ${p.district}`}
                              {p.pincode && ` - ${p.pincode}`}
                            </p>
                          </div>

                          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                            <span className="text-slate-400 font-bold text-[11px]">Permanent Home Address:</span>
                            <p className="text-slate-700 dark:text-slate-300 font-medium mt-0.5 leading-relaxed">
                              {p.permanent_address || p.current_address || 'Ernakulam, Kerala'}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* ========================================================================= */}
                {/* TAB 2: EMPLOYMENT & CAREER PROMOTIONS                                     */}
                {/* ========================================================================= */}
                {activeTab === 'employment' && (
                  <div className="space-y-4">
                    {/* Employment Terms Card */}
                    <div className={`p-5 rounded-2xl border space-y-4 ${
                      isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161b22] border-[#30363d]'
                    }`}>
                      <div className="flex items-center justify-between border-b pb-3 border-slate-100 dark:border-slate-800">
                        <div className="flex items-center space-x-2">
                          <Briefcase className="w-4 h-4 text-amber-500" />
                          <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                            Company Employment Profile
                          </h4>
                        </div>
                        <span className="font-mono text-xs font-black text-indigo-600 dark:text-indigo-400">
                          Tenure: {calculateTenure(p.joining_date)}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-xs">
                        <div>
                          <span className="text-slate-400 font-bold">Employee ID / Code</span>
                          <div className="font-mono font-black text-slate-900 dark:text-white mt-0.5">
                            {p.employee_code || `EMP-${String(u.id).padStart(3, '0')}`}
                          </div>
                        </div>
                        <div>
                          <span className="text-slate-400 font-bold">Date of Joining (DOJ)</span>
                          <div className="font-semibold text-slate-700 dark:text-slate-300 mt-0.5">
                            {p.joining_date || '2024-01-15'}
                          </div>
                        </div>
                        <div>
                          <span className="text-slate-400 font-bold">Employment Type</span>
                          <div className="font-semibold text-slate-700 dark:text-slate-300 mt-0.5">
                            {p.employment_type || 'Full-time Permanent'}
                          </div>
                        </div>
                        <div>
                          <span className="text-slate-400 font-bold">Department</span>
                          <div className="font-extrabold text-slate-900 dark:text-white mt-0.5">
                            {p.department || u.department || 'Operations'}
                          </div>
                        </div>
                        <div>
                          <span className="text-slate-400 font-bold">Current Designation</span>
                          <div className="font-extrabold text-amber-600 dark:text-amber-400 mt-0.5">
                            {p.designation || u.specialization || u.role}
                          </div>
                        </div>
                        <div>
                          <span className="text-slate-400 font-bold">Reporting Manager</span>
                          {(() => {
                            const rep = getEmployeeReportingManager(u || employee);
                            const repManager = (p.reporting_manager && p.reporting_manager !== 'Ajeesh Vijayan / Manoj P M')
                              ? p.reporting_manager
                              : rep.reportingManager;
                            return (
                              <div className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5 flex flex-wrap items-center gap-1.5">
                                <span>{repManager}</span>
                                {rep.tier && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200/50 dark:border-amber-800/50">
                                    {rep.tier}
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                        <div>
                          <span className="text-slate-400 font-bold">Work Shift</span>
                          <div className="font-semibold text-slate-700 dark:text-slate-300 mt-0.5">
                            {p.work_shift || 'Day Shift (9:00 AM - 6:00 PM)'}
                          </div>
                        </div>
                        <div>
                          <span className="text-slate-400 font-bold">Primary Work Location</span>
                          <div className="font-semibold text-slate-700 dark:text-slate-300 mt-0.5">
                            {p.work_location || 'Aluva Central Facility'}
                          </div>
                        </div>
                        {p.salary_ctc && (
                          <div>
                            <span className="text-slate-400 font-bold">Salary / CTC</span>
                            <div className="font-mono font-bold text-emerald-600 mt-0.5">
                              {p.salary_ctc}
                            </div>
                          </div>
                        )}
                      </div>

                      {p.skills && (
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                          <span className="text-slate-400 font-bold text-[11px]">Core Skillsets & Specialization:</span>
                          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-1">
                            {p.skills}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Promotions & Appraisal History Timeline */}
                    <div className={`p-5 rounded-2xl border space-y-4 ${
                      isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161b22] border-[#30363d]'
                    }`}>
                      <div className="flex items-center justify-between border-b pb-3 border-slate-100 dark:border-slate-800">
                        <div className="flex items-center space-x-2">
                          <Award className="w-4 h-4 text-indigo-500" />
                          <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                            Promotions & Career Advancement History
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsAddPromoModalOpen(true)}
                          className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200/50 hover:bg-indigo-100 text-xs font-black transition flex items-center space-x-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>+ Add Promotion</span>
                        </button>
                      </div>

                      {profileData?.promotions?.length === 0 ? (
                        <div className="p-8 text-center border border-dashed rounded-2xl border-slate-200 dark:border-slate-800 text-xs text-slate-400">
                          No promotion or appraisal events recorded yet. Click "+ Add Promotion" above to log role promotions.
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {profileData?.promotions?.map((pr) => (
                            <div
                              key={pr.id}
                              className={`p-4 rounded-xl border flex items-start justify-between gap-3 ${
                                isLight ? 'bg-slate-50/70 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
                              }`}
                            >
                              <div className="space-y-1">
                                <div className="flex items-center space-x-2">
                                  <span className="font-bold text-xs text-indigo-600 dark:text-indigo-400 font-mono">
                                    {pr.effective_date}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-indigo-500/10 text-indigo-600 border border-indigo-500/20">
                                    {pr.promotion_type || 'Promotion'}
                                  </span>
                                </div>
                                <div className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center space-x-2">
                                  <span>{pr.previous_designation || 'Entry Role'}</span>
                                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                                  <span className="text-emerald-600 dark:text-emerald-400">{pr.new_designation}</span>
                                </div>
                                {pr.reason_notes && (
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                                    "{pr.reason_notes}"
                                  </p>
                                )}
                                <div className="text-[10px] text-slate-400 font-medium">
                                  Approved by: <strong>{pr.approved_by || 'Management'}</strong>
                                  {pr.increment_amount && ` • Increment: ${pr.increment_amount}`}
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleDeletePromotion(pr.id)}
                                className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                                title="Delete promotion record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ========================================================================= */}
                {/* TAB 3: STATUTORY, IDENTIFICATION & BANK DETAILS                           */}
                {/* ========================================================================= */}
                {activeTab === 'statutory' && (
                  <div className="space-y-4">
                    {/* Government Identifications Card */}
                    <div className={`p-5 rounded-2xl border space-y-4 ${
                      isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161b22] border-[#30363d]'
                    }`}>
                      <div className="flex items-center space-x-2 border-b pb-3 border-slate-100 dark:border-slate-800">
                        <CreditCard className="w-4 h-4 text-emerald-500" />
                        <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                          Government Statutory Identifications
                        </h4>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'}`}>
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-400 text-[11px]">Aadhaar Card Number (UIDAI)</span>
                            {p.aadhaar_no && (
                              <button
                                type="button"
                                onClick={() => handleCopy(p.aadhaar_no, 'aadhaar')}
                                className="text-slate-400 hover:text-amber-500 cursor-pointer"
                                title="Copy Aadhaar"
                              >
                                {copiedKey === 'aadhaar' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                              </button>
                            )}
                          </div>
                          <div className="font-mono font-black text-sm text-slate-900 dark:text-white mt-1">
                            {p.aadhaar_no ? p.aadhaar_no : <span className="text-rose-500 font-normal italic">Not uploaded</span>}
                          </div>
                        </div>

                        <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'}`}>
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-400 text-[11px]">PAN Card Number</span>
                            {p.pan_no && (
                              <button
                                type="button"
                                onClick={() => handleCopy(p.pan_no, 'pan')}
                                className="text-slate-400 hover:text-amber-500 cursor-pointer"
                                title="Copy PAN"
                              >
                                {copiedKey === 'pan' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                              </button>
                            )}
                          </div>
                          <div className="font-mono font-black text-sm text-slate-900 dark:text-white mt-1 uppercase">
                            {p.pan_no ? p.pan_no : <span className="text-slate-400 font-normal italic">Not recorded</span>}
                          </div>
                        </div>

                        <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'}`}>
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-400 text-[11px]">Driving License Number</span>
                            {p.license_no && (
                              <button
                                type="button"
                                onClick={() => handleCopy(p.license_no, 'license')}
                                className="text-slate-400 hover:text-amber-500 cursor-pointer"
                                title="Copy License"
                              >
                                {copiedKey === 'license' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                              </button>
                            )}
                          </div>
                          <div className="font-mono font-black text-sm text-slate-900 dark:text-white mt-1">
                            {p.license_no ? p.license_no : <span className="text-slate-400 font-normal italic">Not applicable / Not added</span>}
                          </div>
                          {p.license_expiry && (
                            <div className="text-[10px] text-slate-400 mt-1">
                              Expiry: <strong>{p.license_expiry}</strong>
                            </div>
                          )}
                        </div>

                        <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'}`}>
                          <span className="font-bold text-slate-400 text-[11px]">Passport / UAN PF / ESI</span>
                          <div className="font-mono font-semibold text-slate-700 dark:text-slate-300 mt-1">
                            {p.passport_no ? `Passport: ${p.passport_no}` : (p.uan_pf_no ? `UAN: ${p.uan_pf_no}` : 'N/A')}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Bank & Payroll Accounts Card */}
                    <div className={`p-5 rounded-2xl border space-y-4 ${
                      isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161b22] border-[#30363d]'
                    }`}>
                      <div className="flex items-center space-x-2 border-b pb-3 border-slate-100 dark:border-slate-800">
                        <Building2 className="w-4 h-4 text-purple-500" />
                        <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                          Bank Account & Salary Disbursement Details
                        </h4>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-xs">
                        <div>
                          <span className="text-slate-400 font-bold">Bank Name</span>
                          <div className="font-extrabold text-slate-900 dark:text-white mt-0.5">
                            {p.bank_name || 'State Bank of India / Federal Bank'}
                          </div>
                        </div>

                        <div>
                          <span className="text-slate-400 font-bold">Account Number</span>
                          <div className="font-mono font-black text-slate-900 dark:text-white mt-0.5">
                            {p.bank_account_no || 'Pending addition'}
                          </div>
                        </div>

                        <div>
                          <span className="text-slate-400 font-bold">IFSC Code</span>
                          <div className="font-mono font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">
                            {p.bank_ifsc || 'SBIN0000000'}
                          </div>
                        </div>

                        <div>
                          <span className="text-slate-400 font-bold">Branch Name</span>
                          <div className="font-semibold text-slate-700 dark:text-slate-300 mt-0.5">
                            {p.bank_branch || 'Aluva / Ernakulam'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* ========================================================================= */}
                {/* TAB 4: DOCUMENT VAULT & FILE UPLOADS (CV, Aadhaar, License)               */}
                {/* ========================================================================= */}
                {activeTab === 'documents' && (
                  <div className="space-y-4">
                    {/* Upload Action Bar */}
                    <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
                    }`}>
                      <div>
                        <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                          Employee Digital Document Vault
                        </h4>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Upload CV, Aadhaar card, driving license, certificates, and job agreements.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsUploadModalOpen(true)}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-sm transition flex items-center space-x-1.5 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>+ Upload Document / File</span>
                      </button>
                    </div>

                    {/* Document List Table */}
                    {documents.length === 0 ? (
                      <div className="p-12 text-center border border-dashed rounded-3xl border-slate-300 dark:border-slate-800">
                        <FileCheck className="w-10 h-10 mx-auto text-slate-400 mb-2 opacity-50" />
                        <h3 className="text-sm font-extrabold text-slate-700 dark:text-slate-300">
                          No Files Uploaded Yet
                        </h3>
                        <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                          Click "+ Upload Document / File" to upload the employee's CV, Aadhaar card scan, or driving license.
                        </p>
                        <button
                          type="button"
                          onClick={() => setIsUploadModalOpen(true)}
                          className="mt-4 px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-black text-xs cursor-pointer hover:bg-amber-600"
                        >
                          + Upload First Document
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {documents.map((doc) => {
                          const isAadhaar = doc.doc_type === 'aadhaar';
                          const isCv = doc.doc_type === 'cv';
                          const isLicense = doc.doc_type === 'license';

                          return (
                            <div
                              key={doc.id}
                              className={`p-4 rounded-2xl border transition-all flex flex-col justify-between space-y-3 ${
                                isLight ? 'bg-white border-slate-200 hover:border-amber-400' : 'bg-[#161b22] border-[#30363d] hover:border-amber-500'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start space-x-3 min-w-0">
                                  <div className={`p-2.5 rounded-xl shrink-0 ${
                                    isCv 
                                      ? 'bg-blue-500/10 text-blue-600' 
                                      : isAadhaar 
                                      ? 'bg-emerald-500/10 text-emerald-600' 
                                      : isLicense 
                                      ? 'bg-purple-500/10 text-purple-600' 
                                      : 'bg-amber-500/10 text-amber-600'
                                  }`}>
                                    <FileText className="w-5 h-5" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center space-x-1.5">
                                      <h5 className="font-heading font-black text-sm text-slate-900 dark:text-white truncate">
                                        {doc.title || doc.original_name}
                                      </h5>
                                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                        {doc.doc_type}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-slate-400 font-mono truncate mt-0.5">
                                      {doc.original_name} &bull; {(doc.file_size / 1024).toFixed(1)} KB
                                    </p>
                                    {doc.notes && (
                                      <p className="text-[11px] text-slate-500 dark:text-slate-400 italic mt-1 line-clamp-1">
                                        "{doc.notes}"
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteDocument(doc.id)}
                                  className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer transition shrink-0"
                                  title="Delete Document"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                                <span className="text-[10px] text-slate-400">
                                  {new Date(doc.created_at).toLocaleDateString()}
                                </span>
                                <div className="flex items-center space-x-2">
                                  <a
                                    href={doc.file_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-700 dark:text-slate-300 font-bold text-[11px] transition flex items-center space-x-1 cursor-pointer"
                                  >
                                    <Eye className="w-3 h-3" />
                                    <span>Preview / View</span>
                                  </a>
                                  <a
                                    href={doc.file_url}
                                    download={doc.original_name}
                                    className="p-1 text-slate-400 hover:text-emerald-500 cursor-pointer"
                                    title="Download File"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </a>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* ========================================================================= */}
                {/* TAB 5: WORK REPORTS & ALLOCATIONS HISTORY                                 */}
                {/* ========================================================================= */}
                {activeTab === 'work_reports' && (
                  <div className="space-y-4">
                    {/* Metrics Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className={`p-3 rounded-2xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Allocated Tasks</span>
                        <div className="text-xl font-black font-mono mt-0.5 text-slate-900 dark:text-white">
                          {profileData?.stats?.totalAllocations || 0}
                        </div>
                      </div>
                      <div className={`p-3 rounded-2xl border ${isLight ? 'bg-emerald-50/50 border-emerald-200' : 'bg-emerald-950/20 border-emerald-800/40'}`}>
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Reports Completed</span>
                        <div className="text-xl font-black font-mono mt-0.5 text-emerald-600 dark:text-emerald-400">
                          {profileData?.stats?.reportsCompleted || 0}
                        </div>
                      </div>
                      <div className={`p-3 rounded-2xl border ${isLight ? 'bg-cyan-50/50 border-cyan-200' : 'bg-cyan-950/20 border-cyan-800/40'}`}>
                        <span className="text-[10px] font-black uppercase tracking-wider text-cyan-600 dark:text-cyan-400">Total Hours</span>
                        <div className="text-xl font-black font-mono mt-0.5 text-cyan-600 dark:text-cyan-400">
                          {profileData?.stats?.hoursSpent || 0} hrs
                        </div>
                      </div>
                      <div className={`p-3 rounded-2xl border ${isLight ? 'bg-amber-50/50 border-amber-200' : 'bg-amber-950/20 border-amber-800/40'}`}>
                        <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">Action</span>
                        <button
                          type="button"
                          onClick={() => setIsAllocateOpen(true)}
                          className="mt-1 w-full py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs transition"
                        >
                          + Allocate Task
                        </button>
                      </div>
                    </div>

                    {/* Work Report List */}
                    <div className="space-y-3">
                      {profileData?.stats?.totalAllocations === 0 ? (
                        <div className="p-8 text-center border border-dashed rounded-2xl border-slate-300 dark:border-slate-800">
                          <ClipboardList className="w-8 h-8 mx-auto text-slate-400 mb-2 opacity-50" />
                          <p className="text-xs font-bold text-slate-500">No work reports logged yet for {u.name}.</p>
                          <button
                            type="button"
                            onClick={() => setIsAllocateOpen(true)}
                            className="mt-3 px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-bold hover:bg-amber-500 hover:text-slate-950 transition"
                          >
                            + Allocate First Work Task
                          </button>
                        </div>
                      ) : (
                        <div className="text-xs text-slate-500 p-2">
                          All reports are synchronized in real-time with the employee workstation. Click "+ Allocate Task" above to assign new work.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-400">
              <span>Employee 360° Profile &bull; <strong>INTER EXT HRMS</strong></span>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </AnimatedModal>

      {/* ========================================================================= */}
      {/* SUB-MODAL 1: EDIT EMPLOYEE PROFILE DETAILS                                */}
      {/* ========================================================================= */}
      {isEditModalOpen && (
        <AnimatedModal onClose={() => setIsEditModalOpen(false)} maxWidth="max-w-3xl" theme={theme} zIndex="z-[110]">
          {() => (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
                <div className="flex items-center space-x-2">
                  <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600">
                    <Edit2 className="w-4 h-4" />
                  </div>
                  <h3 className="font-heading font-black text-base text-slate-900 dark:text-white">
                    Update Detailed Employee Profile: {u.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
                {/* 1. Core Job & Designation Details */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-black uppercase tracking-wider text-amber-500">
                    1. Employment & Job Specification
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="font-bold text-slate-400">Employee Name *</label>
                      <input
                        type="text"
                        required
                        value={editForm.name || ''}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-bold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-400">Employee Code / ID</label>
                      <input
                        type="text"
                        value={editForm.employee_code || ''}
                        onChange={(e) => setEditForm({ ...editForm, employee_code: e.target.value.toUpperCase() })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-mono font-bold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-400">Designation / Role Title *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Senior Signage Fabricator"
                        value={editForm.designation || ''}
                        onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-bold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-400">Department *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Fabrication & Welding"
                        value={editForm.department || ''}
                        onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-bold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-400">Date of Joining (DOJ)</label>
                      <input
                        type="date"
                        value={editForm.joining_date || ''}
                        onChange={(e) => setEditForm({ ...editForm, joining_date: e.target.value })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-semibold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-400">Employment Type</label>
                      <select
                        value={editForm.employment_type || 'Full-time Permanent'}
                        onChange={(e) => setEditForm({ ...editForm, employment_type: e.target.value })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-semibold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      >
                        <option value="Full-time Permanent">Full-time Permanent</option>
                        <option value="Probationary">Probationary</option>
                        <option value="Contract / Project-based">Contract / Project-based</option>
                        <option value="Apprentice / Trainee">Apprentice / Trainee</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-bold text-slate-400">Reporting Manager / Line</label>
                      <input
                        type="text"
                        placeholder="e.g. Shinod N T / Manoj P M"
                        value={editForm.reporting_manager || ''}
                        onChange={(e) => setEditForm({ ...editForm, reporting_manager: e.target.value })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-semibold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Personal & Emergency Information */}
                <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <h4 className="text-xs font-black uppercase tracking-wider text-amber-500">
                    2. Personal & Emergency Contact
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="font-bold text-slate-400">Blood Group</label>
                      <select
                        value={editForm.blood_group || 'O+'}
                        onChange={(e) => setEditForm({ ...editForm, blood_group: e.target.value })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-black text-rose-600 border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      >
                        <option value="O+">O+</option>
                        <option value="A+">A+</option>
                        <option value="B+">B+</option>
                        <option value="AB+">AB+</option>
                        <option value="O-">O-</option>
                        <option value="A-">A-</option>
                        <option value="B-">B-</option>
                        <option value="AB-">AB-</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-bold text-slate-400">Primary Mobile Number</label>
                      <input
                        type="tel"
                        placeholder="e.g. 9847112233"
                        value={editForm.primary_phone || ''}
                        onChange={(e) => setEditForm({ ...editForm, primary_phone: e.target.value })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-mono font-bold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-400">Alternate Phone</label>
                      <input
                        type="tel"
                        placeholder="e.g. 9447112233"
                        value={editForm.alternate_phone || ''}
                        onChange={(e) => setEditForm({ ...editForm, alternate_phone: e.target.value })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-mono font-bold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-400">Emergency Contact Person</label>
                      <input
                        type="text"
                        placeholder="e.g. Father / Spouse Name"
                        value={editForm.emergency_contact_name || ''}
                        onChange={(e) => setEditForm({ ...editForm, emergency_contact_name: e.target.value })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-bold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-400">Emergency Relationship</label>
                      <input
                        type="text"
                        placeholder="e.g. Father, Mother, Spouse, Brother"
                        value={editForm.emergency_contact_relation || ''}
                        onChange={(e) => setEditForm({ ...editForm, emergency_contact_relation: e.target.value })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-bold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-400">Emergency Phone Number</label>
                      <input
                        type="tel"
                        placeholder="e.g. 9847119988"
                        value={editForm.emergency_contact_phone || ''}
                        onChange={(e) => setEditForm({ ...editForm, emergency_contact_phone: e.target.value })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-mono font-bold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                    <div>
                      <label className="font-bold text-slate-400">Current Residential Address</label>
                      <textarea
                        rows={2}
                        placeholder="Street, Building, City, Pincode"
                        value={editForm.current_address || ''}
                        onChange={(e) => setEditForm({ ...editForm, current_address: e.target.value })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-semibold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-400">Permanent Home Address</label>
                      <textarea
                        rows={2}
                        placeholder="Native home town address"
                        value={editForm.permanent_address || ''}
                        onChange={(e) => setEditForm({ ...editForm, permanent_address: e.target.value })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-semibold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Statutory & Government ID */}
                <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <h4 className="text-xs font-black uppercase tracking-wider text-amber-500">
                    3. Statutory IDs & Bank Details
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="font-bold text-slate-400">Aadhaar Card Number (12 Digits)</label>
                      <input
                        type="text"
                        placeholder="XXXX XXXX XXXX"
                        value={editForm.aadhaar_no || ''}
                        onChange={(e) => setEditForm({ ...editForm, aadhaar_no: e.target.value })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-mono font-bold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-400">Driving License Number</label>
                      <input
                        type="text"
                        placeholder="e.g. KL44 20220001454"
                        value={editForm.license_no || ''}
                        onChange={(e) => setEditForm({ ...editForm, license_no: e.target.value.toUpperCase() })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-mono font-bold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-400">License Expiry Date</label>
                      <input
                        type="date"
                        value={editForm.license_expiry || ''}
                        onChange={(e) => setEditForm({ ...editForm, license_expiry: e.target.value })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-semibold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-400">PAN Card Number</label>
                      <input
                        type="text"
                        placeholder="e.g. ABCDE1234F"
                        value={editForm.pan_no || ''}
                        onChange={(e) => setEditForm({ ...editForm, pan_no: e.target.value.toUpperCase() })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-mono font-bold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-400">Bank Name</label>
                      <input
                        type="text"
                        placeholder="e.g. State Bank of India"
                        value={editForm.bank_name || ''}
                        onChange={(e) => setEditForm({ ...editForm, bank_name: e.target.value })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-bold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-400">Bank Account Number</label>
                      <input
                        type="text"
                        placeholder="e.g. 64123456789"
                        value={editForm.bank_account_no || ''}
                        onChange={(e) => setEditForm({ ...editForm, bank_account_no: e.target.value })}
                        className={`w-full mt-1 px-3 py-2 rounded-xl font-mono font-bold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setIsEditModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs shadow-sm transition"
                  >
                    {savingEdit ? 'Saving Profile...' : 'Save Employee Details'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </AnimatedModal>
      )}

      {/* ========================================================================= */}
      {/* SUB-MODAL 2: UPLOAD DOCUMENT (CV, Aadhaar Card, License, Certificate)     */}
      {/* ========================================================================= */}
      {isUploadModalOpen && (
        <AnimatedModal onClose={() => setIsUploadModalOpen(false)} maxWidth="max-w-md" theme={theme} zIndex="z-[110]">
          {() => (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
                <div className="flex items-center space-x-2">
                  <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600">
                    <Upload className="w-4 h-4" />
                  </div>
                  <h3 className="font-heading font-black text-base text-slate-900 dark:text-white">
                    Upload Employee Document
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleUploadDocument} className="space-y-3.5 text-xs">
                <div>
                  <label className="font-bold text-slate-400">Document Classification *</label>
                  <select
                    value={uploadDocType}
                    onChange={(e) => setUploadDocType(e.target.value)}
                    className={`w-full mt-1 px-3 py-2 rounded-xl font-bold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                  >
                    <option value="cv">📄 Curriculum Vitae (CV / Resume)</option>
                    <option value="aadhaar">🪪 Aadhaar Card Document</option>
                    <option value="license">🚗 Driving License Scan</option>
                    <option value="pan">💳 PAN Card Document</option>
                    <option value="certificate">🎓 Educational / Trade Certificate</option>
                    <option value="photo">🖼️ Official Passport Photo</option>
                    <option value="other">📁 Other Employment Record</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-400">Document Title / Display Label</label>
                  <input
                    type="text"
                    placeholder="e.g. Rahul Das Updated Resume 2026 / Aadhaar Card Scan"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    className={`w-full mt-1 px-3 py-2 rounded-xl font-semibold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-400">Select File (PDF, DOCX, JPG, PNG, WEBP) *</label>
                  <input
                    type="file"
                    required
                    onChange={(e) => setUploadFile(e.target.files[0])}
                    className={`w-full mt-1 px-3 py-2 rounded-xl font-semibold border file:mr-3 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-black file:bg-emerald-500 file:text-white cursor-pointer ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-400">Notes / Remarks</label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Verified original card on 28 Oct 2026."
                    value={uploadNotes}
                    onChange={(e) => setUploadNotes(e.target.value)}
                    className={`w-full mt-1 px-3 py-2 rounded-xl font-semibold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                  />
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setIsUploadModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={uploading}
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-sm transition cursor-pointer"
                  >
                    {uploading ? 'Uploading File...' : 'Upload & Attach'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </AnimatedModal>
      )}

      {/* ========================================================================= */}
      {/* SUB-MODAL 3: ADD CAREER PROMOTION RECORD                                  */}
      {/* ========================================================================= */}
      {isAddPromoModalOpen && (
        <AnimatedModal onClose={() => setIsAddPromoModalOpen(false)} maxWidth="max-w-md" theme={theme} zIndex="z-[110]">
          {() => (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
                <div className="flex items-center space-x-2">
                  <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600">
                    <Award className="w-4 h-4" />
                  </div>
                  <h3 className="font-heading font-black text-base text-slate-900 dark:text-white">
                    Log Promotion / Career Elevation
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddPromoModalOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAddPromotion} className="space-y-3.5 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-400">Effective Date *</label>
                    <input
                      type="date"
                      required
                      value={promoForm.effective_date}
                      onChange={(e) => setPromoForm({ ...promoForm, effective_date: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl font-bold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-400">Event Type</label>
                    <select
                      value={promoForm.promotion_type}
                      onChange={(e) => setPromoForm({ ...promoForm, promotion_type: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl font-semibold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                    >
                      <option value="Promotion">Role Promotion</option>
                      <option value="Appraisal">Annual Appraisal</option>
                      <option value="Role Elevation">Role Elevation</option>
                      <option value="Department Transfer">Department Transfer</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-400">Previous Role</label>
                    <input
                      type="text"
                      placeholder="e.g. Sign Technician"
                      value={promoForm.previous_designation}
                      onChange={(e) => setPromoForm({ ...promoForm, previous_designation: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl font-semibold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-400">New Designation *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Senior Signage Fabricator"
                      value={promoForm.new_designation}
                      onChange={(e) => setPromoForm({ ...promoForm, new_designation: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl font-black text-emerald-600 border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-400">Increment / Appraisal Amount (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. ₹3,500 / month elevation"
                    value={promoForm.increment_amount}
                    onChange={(e) => setPromoForm({ ...promoForm, increment_amount: e.target.value })}
                    className={`w-full mt-1 px-3 py-2 rounded-xl font-semibold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-400">Accomplishment / Promotion Notes</label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Elevated for outstanding project execution and team leadership."
                    value={promoForm.reason_notes}
                    onChange={(e) => setPromoForm({ ...promoForm, reason_notes: e.target.value })}
                    className={`w-full mt-1 px-3 py-2 rounded-xl font-semibold border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}
                  />
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setIsAddPromoModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingPromo}
                    className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs shadow-sm transition cursor-pointer"
                  >
                    {savingPromo ? 'Logging...' : 'Log Promotion'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </AnimatedModal>
      )}

      {/* Allocate Modal (Retaining existing work allocation functionality) */}
      {isAllocateOpen && (
        <WorkReportModal
          isOpen={isAllocateOpen}
          mode="allocate"
          targetEmployee={employee}
          allEmployees={allEmployees}
          currentUser={currentUser}
          onClose={() => setIsAllocateOpen(false)}
          onSuccess={() => {
            fetchFullProfile();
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
