import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { io } from 'socket.io-client';
import { recordSystemEdit } from '../utils/undoRedoHub';
import {
  Calendar as CalendarIcon,
  CalendarDays,
  AlertTriangle,
  Bell,
  Link,
  ExternalLink,
  Share2,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Sparkles,
  RefreshCw,
  Plus,
  Search,
  Filter,
  Trash2,
  Edit3,
  Phone,
  MessageSquare,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
  ShieldAlert,
  DollarSign,
  Upload,
  Info,
  Layers,
  ArrowRight,
  QrCode, 
  Users,
  UserPlus
} from 'lucide-react';

import MonthYearQuickPicker from './MonthYearQuickPicker';
import { COUNTRY_CODES, detectCountryFromPhone, formatInternationalPhone } from '../utils/countryCodes';

const CATEGORY_CONFIG = {
  statutory_tax: {
    label: 'Statutory Tax',
    badge: 'Tax / GST / TDS',
    color: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
    dot: 'bg-rose-500',
    fineLabel: 'Statutory Penalties'
  },
  bill_payment: {
    label: 'Bill Payment',
    badge: 'Bill / Utility',
    color: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
    dot: 'bg-amber-500',
    fineLabel: 'Late Surcharge'
  },
  vendor_due: {
    label: 'Vendor Due',
    badge: 'Vendor Invoice',
    color: 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30',
    dot: 'bg-purple-500',
    fineLabel: 'Commercial Interest'
  },
  audit_filing: {
    label: 'Audit & Filing',
    badge: 'Audit / ROC',
    color: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30',
    dot: 'bg-blue-500',
    fineLabel: 'ROC Non-Compliance'
  },
  general_task: {
    label: 'Accounts Task',
    badge: 'Task / Reminder',
    color: 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/30',
    dot: 'bg-slate-400',
    fineLabel: 'Deadline Warning'
  }
};

const COMMON_FINES_TEMPLATES = [
  { label: 'GSTR-3B / GSTR-1 Late Fee', text: 'Late fee ₹50/day (₹20 for Nil return) + 18% p.a. interest under Section 50 of CGST Act' },
  { label: 'TDS Late Deposit Interest', text: 'Penal interest @ 1.5% per month or part of a month under Section 201(1A)' },
  { label: 'EPF / ESI Non-Payment', text: 'Damages from 5% to 25% + 12% penal interest per annum under Section 14B & 7Q' },
  { label: 'Electricity / KSEB Surcharge', text: 'Disconnection notice on 15th day + 2% late surcharge per billing cycle' },
  { label: 'Vendor Invoice Overdue', text: '18% p.a. interest under MSME Development Act if payment exceeds 45 days' }
];

export default function AccountsCalendarTab({ currentUser, theme, isLight, setConfirmDialog }) {
  const [events, setEvents] = useState([]);
  const [stats, setStats] = useState({
    total_events: 0,
    total_pending: 0,
    critical_fines_count: 0,
    total_amount_due: 0,
    overdue_count: 0,
    due_this_week_count: 0,
    completed_count: 0
  });
  const [settings, setSettings] = useState({
    google_calendar_url: '',
    developer_whatsapp: '917510893422',
    auto_remind_whatsapp: 1,
    last_synced_at: null,
    whatsapp_api_key: '',
    whatsapp_gateway_url: '',
    whatsapp_provider: 'callmebot',
    auto_remind_time: '09:00',
    reminder_days_before: 3,
    last_auto_reminder_run: null
  });
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState(null);
  const [justSaved, setJustSaved] = useState(false);
  const [showGCalHelp, setShowGCalHelp] = useState(false);
  const fileInputRef = useRef(null);
  const lastSavedSettingsRef = useRef({
    google_calendar_url: '',
    developer_whatsapp: '917510893422',
    auto_remind_whatsapp: 1,
    whatsapp_api_key: '',
    whatsapp_gateway_url: '',
    whatsapp_provider: 'callmebot',
    auto_remind_time: '09:00',
    reminder_days_before: 3
  });

  // Local Date Formatter helper (avoiding UTC timezone shift)
  const getLocalDateString = (d = new Date()) => {
    const dateObj = typeof d === 'string' ? new Date(d) : d;
    if (!dateObj || isNaN(dateObj.getTime())) return '';
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  // Calendar View State
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedDateStr, setSelectedDateStr] = useState(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  });
  const [viewMode, setViewMode] = useState('month'); // 'month', 'agenda', 'google_embed'
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeRadarFilter, setActiveRadarFilter] = useState(null); // 'critical' | 'pending' | 'payable' | 'completed' | null

  // Native Local WhatsApp Gateway State
  const [gatewayStatus, setGatewayStatus] = useState({ connected: false, user: null, qr: null, isConnecting: false });
  const [qrLoading, setQrLoading] = useState(false);

  // Modals
  const mouseDownTargetRef = useRef(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showAutoSetupModal, setShowAutoSetupModal] = useState(false);
  const [showLogsModal, setShowLogsModal] = useState(false);
  const [reminderLogs, setReminderLogs] = useState([]);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [activeWhatsAppData, setActiveWhatsAppData] = useState(null);
  const [shareEvent, setShareEvent] = useState(null);
  const [shareRecipient, setShareRecipient] = useState('');
  const [sharePreview, setSharePreview] = useState('');
  const [shareError, setShareError] = useState('');
  const [shareBusy, setShareBusy] = useState(false);
  const [settlingEvent, setSettlingEvent] = useState(null);
  const [settleForm, setSettleForm] = useState(() => ({
    paid_ref: 'ONLINE-TRANSFER',
    payment_mode: 'Bank Transfer / NEFT / RTGS',
    settled_date: (() => {
      const d = new Date();
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    })(),
    notes: ''
  }));
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [showPhoneNumbersModal, setShowPhoneNumbersModal] = useState(false);
  const [newPhoneInput, setNewPhoneInput] = useState('');
  const [selectedCountry, setSelectedCountry] = useState(COUNTRY_CODES[0]); // Default India 🇮🇳 (+91)
  const [showCountryDropdown, setShowCountryDropdown] = useState(false);
  const [countrySearchQuery, setCountrySearchQuery] = useState('');

  // Filter country list by search
  const filteredCountries = useMemo(() => {
    if (!countrySearchQuery.trim()) return COUNTRY_CODES;
    const q = countrySearchQuery.toLowerCase().trim();
    return COUNTRY_CODES.filter(
      c => c.name.toLowerCase().includes(q) || 
           c.dial_code.includes(q) || 
           c.code.toLowerCase().includes(q)
    );
  }, [countrySearchQuery]);

  // Parse multi-phone list helper with automatic 10-digit Indian number normalization
  const parsePhoneNumbersList = (raw) => {
    if (!raw) return [];
    const arr = Array.isArray(raw) ? raw : String(raw).split(/[,;\n/]+/);
    const seen = new Set();
    const result = [];
    for (const item of arr) {
      const trimmed = String(item).trim();
      const digits = trimmed.replace(/\D/g, '');
      if (!digits) continue;
      // If 10 digits without country code, automatically normalize with Indian code 91
      const clean = digits.length === 10 ? `91${digits}` : digits;
      if (!seen.has(clean)) {
        seen.add(clean);
        result.push(clean);
      }
    }
    return result;
  };

  const handleAddPhoneNumber = (rawInput, country = selectedCountry) => {
    if (!rawInput || !rawInput.trim()) return;
    const items = String(rawInput).split(/[,;\n/]+/).map(s => s.trim()).filter(Boolean);
    const currentList = parsePhoneNumbersList(settings.developer_whatsapp);
    const dialDigits = (country?.dial_code || '+91').replace(/\D/g, '');

    const normalizedToAdd = [];
    for (const item of items) {
      const digits = item.replace(/\D/g, '');
      if (!digits) continue;

      let fullNumber = '';
      // If user typed with country code already (e.g. 919848893422 or 971501234567)
      if (digits.startsWith(dialDigits) && digits.length > dialDigits.length + 6) {
        fullNumber = digits;
      } else if (digits.startsWith('0')) {
        fullNumber = `${dialDigits}${digits.slice(1)}`;
      } else if (digits.length >= 11 && digits.startsWith('91')) {
        fullNumber = digits;
      } else {
        fullNumber = `${dialDigits}${digits}`;
      }

      if (fullNumber && !currentList.includes(fullNumber) && !normalizedToAdd.includes(fullNumber)) {
        normalizedToAdd.push(fullNumber);
      }
    }

    if (normalizedToAdd.length === 0) {
      if (window.showGlobalToast) window.showGlobalToast('Number(s) already in recipient list or invalid');
      return;
    }

    const updatedList = [...currentList, ...normalizedToAdd];
    const updatedSettings = {
      ...settings,
      developer_whatsapp: updatedList.join(', ')
    };
    setSettings(updatedSettings);
    handleSaveSettings(updatedSettings);
    if (window.showGlobalToast) {
      window.showGlobalToast(`Added ${normalizedToAdd.map(p => formatInternationalPhone(p)).join(', ')} to WhatsApp recipients`);
    }
  };

  const handleRemovePhoneNumber = (phoneToRemove) => {
    const currentList = parsePhoneNumbersList(settings.developer_whatsapp);
    const cleanToRemove = String(phoneToRemove).replace(/\D/g, '');
    const updatedList = currentList.filter(p => p !== cleanToRemove && p !== phoneToRemove);
    const updatedSettings = {
      ...settings,
      developer_whatsapp: updatedList.join(', ')
    };
    setSettings(updatedSettings);
    handleSaveSettings(updatedSettings);
    if (window.showGlobalToast) {
      window.showGlobalToast(`Removed ${formatInternationalPhone(phoneToRemove)} from WhatsApp recipients`);
    }
  };

  // Form State
  const [formData, setFormData] = useState(() => ({
    title: '',
    description: '',
    event_category: 'statutory_tax',
    event_date: (() => {
      const d = new Date();
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    })(),
    due_time: '17:00',
    amount: '',
    fine_risk: 'Late fee ₹50/day + 18% p.a. interest under Section 50 of CGST Act',
    is_critical: true,
    status: 'pending',
    recurrence: 'monthly',
    reminder_days: 3,
    notify_whatsapp: true
  }));

  // Fetch Events & Settings
  const fetchData = async () => {
    try {
      setLoading(true);
      const [eventsRes, settingsRes] = await Promise.all([
        fetch('/api/accounts/calendar-events'),
        fetch('/api/accounts/calendar-settings')
      ]);

      if (eventsRes.ok) {
        const data = await eventsRes.json();
        setEvents(data.events || []);
        if (data.stats) setStats(data.stats);
      }

      if (settingsRes.ok) {
        const sData = await settingsRes.json();
        if (sData.settings) {
          const loaded = {
            google_calendar_url: sData.settings.google_calendar_url || '',
            developer_whatsapp: sData.settings.developer_whatsapp || '917510893422',
            remindersPaused: sData.remindersPaused,
            auto_remind_whatsapp: Number(sData.settings.auto_remind_whatsapp) === 1 ? 1 : 0,
            last_synced_at: sData.settings.last_synced_at,
            whatsapp_api_key: sData.settings.whatsapp_api_key || '',
            whatsapp_gateway_url: sData.settings.whatsapp_gateway_url || '',
            whatsapp_provider: sData.settings.whatsapp_provider || 'callmebot',
            auto_remind_time: sData.settings.auto_remind_time || '09:00',
            reminder_days_before: sData.settings.reminder_days_before ?? 3,
            last_auto_reminder_run: sData.settings.last_auto_reminder_run
          };
          setSettings(loaded);
          lastSavedSettingsRef.current = { ...loaded };
        }
      }
    } catch (err) {
      console.error('Error fetching accounts calendar data:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchGatewayStatus = async () => {
    try {
      const res = await fetch('/api/accounts/calendar/whatsapp/gateway-status');
      if (res.ok) {
        const data = await res.json();
        setGatewayStatus(data);
      }
    } catch (e) {}
  };

  const handleLinkGateway = async () => {
    try {
      setQrLoading(true);
      setShowAutoSetupModal(true);
      const res = await fetch('/api/accounts/calendar/whatsapp/gateway-link', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setGatewayStatus(data);
      }
    } catch (err) {
      console.error('Link gateway error:', err);
    } finally {
      setQrLoading(false);
    }
  };

  const handleUnlinkGateway = async () => {
    try {
      const res = await fetch('/api/accounts/calendar/whatsapp/gateway-unlink', { method: 'POST' });
      if (res.ok) {
        fetchGatewayStatus();
        if (window.showGlobalToast) window.showGlobalToast('WhatsApp device unlinked successfully');
      }
    } catch (err) {
      console.error('Unlink gateway error:', err);
    }
  };

  useEffect(() => {
    fetchData();
    fetchGatewayStatus();

    const socket = io();
    socket.on('whatsapp_gateway_status', (data) => {
      setGatewayStatus((prev) => ({ ...prev, ...data }));
      if (data.connected && window.showGlobalToast) {
        window.showGlobalToast(`✅ WhatsApp Gateway Connected as +${data.user?.phone || 'Linked'}`);
      }
    });
    socket.on('whatsapp_gateway_qr', (data) => {
      setGatewayStatus((prev) => ({ ...prev, qr: data.qr }));
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // Save Settings / Google Calendar URL
  const handleSaveSettings = async (customSettings = settings) => {
    const prevSettings = { ...lastSavedSettingsRef.current };
    const newSettings = { ...customSettings };
    const hasChanged = JSON.stringify(prevSettings) !== JSON.stringify(newSettings);

    try {
      setSyncing(true);
      const res = await fetch('/api/accounts/calendar-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(customSettings)
      });
      const data = await res.json();
      if (res.ok) {
        setJustSaved(true);
        setTimeout(() => setJustSaved(false), 2500);
        setSyncMessage({ type: 'success', text: 'Calendar & WhatsApp settings saved successfully!' });
        lastSavedSettingsRef.current = { ...newSettings };

        if (hasChanged) {
          recordSystemEdit({
            label: 'Updated Accounts Calendar & WhatsApp settings',
            undoLabel: 'Reverted Calendar & WhatsApp settings',
            redoLabel: 'Re-applied Calendar & WhatsApp settings',
            undo: async () => {
              setSettings(prevSettings);
              lastSavedSettingsRef.current = { ...prevSettings };
              await fetch('/api/accounts/calendar-settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(prevSettings)
              });
              fetchData();
            },
            redo: async () => {
              setSettings(newSettings);
              lastSavedSettingsRef.current = { ...newSettings };
              await fetch('/api/accounts/calendar-settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newSettings)
              });
              fetchData();
            }
          });
        }

        fetchData();
      } else {
        setSyncMessage({ type: 'error', text: data.error || 'Failed to save settings' });
      }
    } catch (err) {
      setSyncMessage({ type: 'error', text: err.message });
    } finally {
      setSyncing(false);
      setTimeout(() => setSyncMessage(null), 5000);
    }
  };

  // Sync Google Calendar
  const handleSyncCalendar = async () => {
    if (!settings.google_calendar_url || !settings.google_calendar_url.trim()) {
      setSyncMessage({ type: 'error', text: 'Please enter a Google Calendar URL or .ics link first.' });
      setShowSettingsModal(true);
      setTimeout(() => setSyncMessage(null), 5000);
      return;
    }

    try {
      setSyncing(true);
      setSyncMessage({ type: 'info', text: 'Syncing events from Google Calendar...' });

      const res = await fetch('/api/accounts/calendar-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ calendar_url: settings.google_calendar_url.trim() })
      });

      const data = await res.json();
      if (res.ok) {
        const msg = data.message || (data.events_imported > 0
          ? `Sync complete! ${data.events_imported} new events imported.`
          : `Calendar is up to date! (All ${data.total_in_feed || 0} events synchronized)`);
        setSyncMessage({
          type: 'success',
          text: msg
        });
        if (window.showGlobalToast) window.showGlobalToast(msg);
        fetchData();
      } else {
        const errMsg = data.error || 'Failed to sync calendar';
        setSyncMessage({ type: 'error', text: errMsg });
        if (window.showGlobalToast) window.showGlobalToast(errMsg);
      }
    } catch (err) {
      setSyncMessage({ type: 'error', text: 'Sync error: ' + err.message });
    } finally {
      setSyncing(false);
      setTimeout(() => setSyncMessage(null), 6000);
    }
  };

  // Direct .ics File Upload
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setSyncing(true);
      setSyncMessage({ type: 'info', text: `Importing events from ${file.name}...` });
      const text = await file.text();
      const res = await fetch('/api/accounts/calendar-upload-ics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ics_text: text })
      });
      const data = await res.json();
      if (res.ok) {
        setSyncMessage({
          type: 'success',
          text: data.message || `Imported ${data.events_imported || 0} events from "${file.name}"!`
        });
        fetchData();
      } else {
        setSyncMessage({ type: 'error', text: data.error || 'Failed to import .ics file' });
      }
    } catch (err) {
      setSyncMessage({ type: 'error', text: 'Upload error: ' + err.message });
    } finally {
      setSyncing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setTimeout(() => setSyncMessage(null), 6000);
    }
  };

  // Trigger Automated Batch Check for Upcoming Events
  const handleTriggerAutoReminders = async () => {
    try {
      setSyncing(true);
      const res = await fetch('/api/accounts/calendar/trigger-auto-reminders', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        const msg = data.message || `Automated check complete! Sent: ${data.sentCount || 0}`;
        setSyncMessage({ type: 'success', text: msg });
        if (window.showGlobalToast) window.showGlobalToast(msg);
        fetchData();
      } else {
        setSyncMessage({ type: 'error', text: data.error || 'Failed to run auto-reminders' });
      }
    } catch (err) {
      setSyncMessage({ type: 'error', text: 'Auto-reminder error: ' + err.message });
    } finally {
      setSyncing(false);
      setTimeout(() => setSyncMessage(null), 6000);
    }
  };

  // Fetch Automated Reminder Audit Logs
  const handleFetchReminderLogs = async () => {
    try {
      const res = await fetch('/api/accounts/calendar/reminders-log');
      if (res.ok) {
        const logs = await res.json();
        setReminderLogs(logs || []);
        setShowLogsModal(true);
      }
    } catch (err) {
      console.error('Error fetching reminder logs:', err);
    }
  };

  // Send Test WhatsApp to configured numbers
  const handleTestWhatsApp = async (overridePhone = null) => {
    try {
      setSyncing(true);
      // Auto-save any pending changes to settings before dispatching test
      await fetch('/api/accounts/calendar-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings)
      });
      const targetPhonesList = overridePhone 
        ? [overridePhone] 
        : parsePhoneNumbersList(settings.developer_whatsapp);

      const res = await fetch('/api/accounts/calendar/test-whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          phones: targetPhonesList,
          phone: overridePhone || settings.developer_whatsapp 
        })
      });
      const data = await res.json();
      if (res.ok) {
        setActiveWhatsAppData(data);
        const phonesCount = data.targetPhones?.length || targetPhonesList.length || 1;
        const deliveredCount = data.results?.filter(r => r.automated?.automated)?.length 
          || (data.automated?.automated ? 1 : 0);

        if (deliveredCount > 0) {
          const successMsg = `✅ Automated WhatsApp test reminder delivered to ${deliveredCount} of ${phonesCount} number(s)!`;
          setSyncMessage({ type: 'success', text: successMsg });
          if (window.showGlobalToast) window.showGlobalToast(successMsg);
          fetchData();
        } else {
          // Open dispatch modal so user can view status, gateway QR code, or manual send
          setShowWhatsAppModal(true);
        }
      } else {
        if (window.showGlobalToast) window.showGlobalToast(data.error || 'Failed to trigger test WhatsApp');
      }
    } catch (err) {
      if (window.showGlobalToast) window.showGlobalToast('Error triggering test WhatsApp: ' + err.message);
    } finally {
      setSyncing(false);
    }
  };

  // Preview actual event details before sharing to a single recipient.
  const handleSendEventWhatsApp = (event) => {
    setShareRecipient('');
    setSharePreview('');
    setShareError('');
    setShareEvent(event);
  };
  useEffect(() => {
    if (!shareEvent) return;
    const controller = new AbortController();
    const summary = Boolean(shareEvent.ids);
    const url = summary ? '/api/accounts/calendar-events/share-preview' : `/api/accounts/calendar-events/${shareEvent.id}/whatsapp-preview`;
    const options = { signal: controller.signal, cache: 'no-store' };
    if (summary) {
      options.method = 'POST';
      options.headers = { 'Content-Type': 'application/json' };
      options.body = JSON.stringify({ ids: shareEvent.ids, period: shareEvent.period });
    }
    fetch(url, options).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load payment details.');
      if (!controller.signal.aborted) setSharePreview(data.whatsapp_message);
    }).catch(error => {
      if (!controller.signal.aborted) setShareError('Could not load payment details: ' + error.message);
    });
    return () => controller.abort();
  }, [shareEvent]);

  const recipientInput = shareRecipient.trim();
  const recipientDigits = recipientInput.replace(/\D/g, '');
  const sharePhone = /^0?\d{10}$/.test(recipientDigits) ? '91' + recipientDigits.slice(-10) : recipientDigits;
  const validSharePhone = /^[+\d ()-]+$/.test(recipientInput) && /^[1-9]\d{9,14}$/.test(sharePhone);

  const confirmShareEvent = async () => {
    if (!shareEvent || !sharePreview || !validSharePhone || shareBusy) return;
    setShareBusy(true);
    setShareError('');
    try {
      const summary = Boolean(shareEvent.ids);
      const url = summary ? '/api/accounts/calendar-events/share-whatsapp' : `/api/accounts/calendar-events/${shareEvent.id}/send-whatsapp`;
      const body = summary
        ? { ids: shareEvent.ids, period: shareEvent.period, phone: sharePhone, preview_message: sharePreview }
        : { phones: [sharePhone], recipient_name: 'Accounts Team', preview_message: sharePreview };
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (res.ok) {
        if (data.results?.some(r => r.automated?.automated)) {
          if (window.showGlobalToast) window.showGlobalToast('Payment details sent via WhatsApp.');
          setShareEvent(null);
          fetchData();
        } else {
          setShareError('WhatsApp could not confirm delivery. Check the recipient chat before retrying.');
        }
      } else {
        setShareError(data.error || 'Could not send payment details.');
      }
    } catch (err) {
      setShareError('Send status unknown. Check the chat before retrying.');
    } finally {
      setShareBusy(false);
    }
  };

  // Open Payment Settlement Modal or Confirm Revert
  const handleToggleStatus = (event) => {
    if (event.status === 'pending') {
      setSettlingEvent(event);
      setSettleForm({
        paid_ref: 'ONLINE-TRANSFER',
        payment_mode: 'Bank Transfer / NEFT / RTGS',
        settled_date: getLocalDateString(),
        notes: ''
      });
      return;
    }

    // If currently Paid or Completed, prompt confirmation to revert to Pending
    if (setConfirmDialog) {
      setConfirmDialog({
        isOpen: true,
        title: 'Reopen Compliance Deadline',
        message: `Revert "${event.title}" back to Pending status?`,
        subMessage: 'The payment reference will be cleared and deadline alerts will become active again.',
        confirmText: 'Reopen to Pending',
        cancelText: 'Cancel',
        isDanger: false,
        icon: RefreshCw,
        onConfirm: async () => {
          try {
            const res = await fetch(`/api/accounts/calendar-events/${event.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ status: 'pending', paid_ref: '' })
            });
            if (res.ok) {
              if (window.showGlobalToast) window.showGlobalToast(`Reopened "${event.title}" to Pending status`);
              fetchData();
            }
          } catch (err) {
            console.error('Error reverting status:', err);
          }
        }
      });
    }
  };

  // Confirm Payment Settlement from Modal
  const handleConfirmSettlement = async (e) => {
    if (e) e.preventDefault();
    if (!settlingEvent) return;
    const event = settlingEvent;
    const prevStatus = event.status;
    const newStatus = event.amount > 0 ? 'paid' : 'completed';
    const finalRef = settleForm.paid_ref.trim()
      ? (settleForm.payment_mode ? `[${settleForm.payment_mode}] ${settleForm.paid_ref.trim()}` : settleForm.paid_ref.trim())
      : settleForm.payment_mode;

    try {
      const res = await fetch(`/api/accounts/calendar-events/${event.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: newStatus,
          paid_ref: finalRef
        })
      });
      if (res.ok) {
        setSettlingEvent(null);
        if (window.showGlobalToast) {
          window.showGlobalToast(`Settled & marked "${event.title}" as Paid (${finalRef})`);
        }
        recordSystemEdit({
          label: `Settled & marked "${event.title}" as ${newStatus}`,
          undoLabel: `Reverted "${event.title}" status to ${prevStatus}`,
          redoLabel: `Re-marked "${event.title}" as ${newStatus}`,
          undo: async () => {
            await fetch(`/api/accounts/calendar-events/${event.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ status: prevStatus, paid_ref: '' })
            });
            fetchData();
          },
          redo: async () => {
            await fetch(`/api/accounts/calendar-events/${event.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ status: newStatus, paid_ref: finalRef })
            });
            fetchData();
          }
        });
        fetchData();
      }
    } catch (err) {
      console.error('Error settling compliance bill:', err);
      if (window.showGlobalToast) window.showGlobalToast('Error settling bill: ' + err.message);
    }
  };

  // Delete Event
  const handleDeleteEvent = async (id) => {
    const ev = events.find(e => e.id === id);
    const performDelete = async () => {
      try {
        const res = await fetch(`/api/accounts/calendar-events/${id}`, { method: 'DELETE' });
        if (res.ok) {
          if (ev) {
            recordSystemEdit({
              label: `Deleted calendar event "${ev.title}"`,
              undoLabel: `Restored calendar event "${ev.title}"`,
              redoLabel: `Re-deleted calendar event "${ev.title}"`,
              undo: async () => {
                await fetch('/api/accounts/calendar-events', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(ev)
                });
                fetchData();
              },
              redo: async () => {
                await fetch(`/api/accounts/calendar-events/${id}`, { method: 'DELETE' });
                fetchData();
              }
            });
          }
          fetchData();
        }
      } catch (err) {
        console.error('Error deleting event:', err);
      }
    };

    if (setConfirmDialog) {
      setConfirmDialog({
        isOpen: true,
        title: 'Delete Calendar Event',
        message: `Are you sure you want to delete event "${ev?.title || 'this event'}"?`,
        subMessage: 'This will remove the event from your accounts compliance calendar.',
        confirmText: 'Delete Event',
        cancelText: 'Cancel',
        isDanger: true,
        icon: Trash2,
        onConfirm: performDelete
      });
      return;
    }
    performDelete();
  };

  // Save Add / Edit Event
  const handleSaveEvent = async (e) => {
    e.preventDefault();
    if (!formData.title || !formData.event_date) return;

    try {
      const url = editingEvent ? `/api/accounts/calendar-events/${editingEvent.id}` : '/api/accounts/calendar-events';
      const method = editingEvent ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          created_by_name: currentUser?.name || 'Accounts Staff'
        })
      });

      if (res.ok) {
        setShowAddModal(false);
        setEditingEvent(null);
        if (window.showGlobalToast) window.showGlobalToast(editingEvent ? 'Calendar event updated successfully!' : 'New compliance event created!');
        fetchData();
      } else {
        const errData = await res.json();
        if (window.showGlobalToast) window.showGlobalToast(errData.error || 'Failed to save event');
      }
    } catch (err) {
      if (window.showGlobalToast) window.showGlobalToast('Error saving event: ' + err.message);
    }
  };

  // Open Edit Modal
  const handleEditClick = (event) => {
    setEditingEvent(event);
    setFormData({
      title: event.title,
      description: event.description || '',
      event_category: event.event_category || 'statutory_tax',
      event_date: event.event_date,
      due_time: event.due_time || '17:00',
      amount: event.amount || '',
      fine_risk: event.fine_risk || '',
      is_critical: event.is_critical === 1,
      status: event.status || 'pending',
      recurrence: event.recurrence || 'none',
      reminder_days: event.reminder_days || 3,
      notify_whatsapp: false
    });
    setShowAddModal(true);
  };

  // Filtered Events
  const filteredEvents = useMemo(() => {
    return events.filter(ev => {
      if (categoryFilter !== 'all' && ev.event_category !== categoryFilter) return false;
      if (statusFilter !== 'all' && ev.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = (ev.title || '').toLowerCase().includes(q);
        const matchDesc = (ev.description || '').toLowerCase().includes(q);
        const matchFine = (ev.fine_risk || '').toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchFine) return false;
      }
      return true;
    });
  }, [events, categoryFilter, statusFilter, searchQuery]);

  // Calendar Grid Calculations
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayIndex = new Date(year, month, 1).getDay(); // 0 is Sunday
  // Sunday first: startOffset is firstDayIndex (0 = Sun, ..., 6 = Sat)
  const startOffset = firstDayIndex;

  const calendarDays = useMemo(() => {
    const days = [];
    const prevMonthLastDate = new Date(year, month, 0).getDate();

    // Previous month padding days
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = prevMonthLastDate - i;
      const m = month === 0 ? 12 : month;
      const y = month === 0 ? year - 1 : year;
      const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push({ day: d, dateStr, isCurrentMonth: false });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push({ day: d, dateStr, isCurrentMonth: true });
    }

    // Next month padding days to fill 35 or 42 grid cells
    const remaining = (7 - (days.length % 7)) % 7;
    for (let d = 1; d <= remaining; d++) {
      const m = month === 11 ? 1 : month + 2;
      const y = month === 11 ? year + 1 : year;
      const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push({ day: d, dateStr, isCurrentMonth: false });
    }

    return days;
  }, [year, month, daysInMonth, startOffset]);

  // Events grouped by date string
  const eventsByDate = useMemo(() => {
    const map = {};
    filteredEvents.forEach(ev => {
      if (!map[ev.event_date]) map[ev.event_date] = [];
      map[ev.event_date].push(ev);
    });
    return map;
  }, [filteredEvents]);

  // Events for Selected Day
  const selectedDayEvents = useMemo(() => {
    return filteredEvents.filter(ev => ev.event_date === selectedDateStr);
  }, [filteredEvents, selectedDateStr]);
  const monthPeriod = `${year}-${String(month + 1).padStart(2, '0')}`;
  const monthShareEvents = filteredEvents.filter(event => event.event_date?.startsWith(monthPeriod));

  const openEventSummary = (period, items) => {
    if (!items.length) return;
    handleSendEventWhatsApp({
      ids: items.map(item => Number(item.id)),
      period,
      title: `${period} · ${items.length} calendar events`
    });
  };

  // Events matching the active Top Radar Card filter
  const radarEvents = useMemo(() => {
    if (!activeRadarFilter) return [];
    if (activeRadarFilter === 'critical') {
      return events.filter(e => e.is_critical === 1 && (e.status === 'pending' || e.status === 'unpaid'));
    }
    if (activeRadarFilter === 'pending') {
      return events.filter(e => e.status === 'pending' || e.status === 'unpaid');
    }
    if (activeRadarFilter === 'payable') {
      return events.filter(e => Number(e.amount) > 0 && (e.status === 'pending' || e.status === 'unpaid'));
    }
    if (activeRadarFilter === 'completed') {
      return events.filter(e => e.status === 'completed' || e.status === 'paid');
    }
    return [];
  }, [events, activeRadarFilter]);

  // Click on any of the Top Radar KPI Cards
  const handleRadarCardClick = (filterKey) => {
    if (activeRadarFilter === filterKey) {
      setActiveRadarFilter(null);
      return;
    }
    setActiveRadarFilter(filterKey);

    // Auto-navigate calendar to the first matching event date if any
    let matching = [];
    if (filterKey === 'critical') {
      matching = events.filter(e => e.is_critical === 1 && (e.status === 'pending' || e.status === 'unpaid'));
    } else if (filterKey === 'pending') {
      matching = events.filter(e => e.status === 'pending' || e.status === 'unpaid');
    } else if (filterKey === 'payable') {
      matching = events.filter(e => Number(e.amount) > 0 && (e.status === 'pending' || e.status === 'unpaid'));
    } else if (filterKey === 'completed') {
      matching = events.filter(e => e.status === 'completed' || e.status === 'paid');
    }

    if (matching.length > 0) {
      const firstEvent = matching[0];
      const [y, m] = firstEvent.event_date.split('-').map(Number);
      setCurrentDate(new Date(y, m - 1, 1));
      setSelectedDateStr(firstEvent.event_date);
    }
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* ========================================================================= */}
      {/* 1. TOP COMPLIANCE & FINANCIAL RADAR                                      */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5">
        {/* Metric 1: Critical Fines & Penalties */}
        <div 
          onClick={() => handleRadarCardClick('critical')}
          className={`p-3.5 rounded-2xl border transition-all relative overflow-hidden group cursor-pointer select-none hover:-translate-y-0.5 ${
            activeRadarFilter === 'critical'
              ? 'ring-2 ring-rose-500 border-rose-500 shadow-md bg-rose-50 dark:bg-rose-950/40'
              : isLight 
              ? 'bg-rose-50/70 border-rose-200/80 hover:border-rose-400 shadow-xs' 
              : 'bg-rose-950/20 border-rose-800/40 hover:border-rose-600/60 shadow-lg'
          }`}
          title="Click to view all Critical Fine & Penalty Deadlines"
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 animate-pulse" />
              Fine &amp; Penalty Risk
            </span>
            <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black transition-all ${
              activeRadarFilter === 'critical' ? 'bg-rose-600 text-white shadow-xs' : 'bg-rose-500 text-white'
            }`}>
              {activeRadarFilter === 'critical' ? 'Showing List ▾' : 'Action Req.'}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-black text-rose-600 dark:text-rose-300 font-mono tracking-tight">
              {stats.critical_fines_count || 0}
            </span>
            <span className="text-[11px] text-rose-500 font-bold">Statutory Deadlines</span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <p className="text-[10px] text-rose-600/80 dark:text-rose-300/70 leading-tight">
              Fines &amp; interest apply if missed (GST, TDS, PF)
            </p>
            <span className="text-[10px] font-bold text-rose-500 dark:text-rose-400 shrink-0 ml-1">
              {activeRadarFilter === 'critical' ? 'Hide ✕' : 'View →'}
            </span>
          </div>
        </div>

        {/* Metric 2: Total Pending Events */}
        <div 
          onClick={() => handleRadarCardClick('pending')}
          className={`p-3.5 rounded-2xl border transition-all cursor-pointer select-none hover:-translate-y-0.5 ${
            activeRadarFilter === 'pending'
              ? 'ring-2 ring-amber-500 border-amber-500 shadow-md bg-amber-50 dark:bg-amber-950/40'
              : isLight 
              ? 'bg-amber-50/70 border-amber-200/80 hover:border-amber-400 shadow-xs' 
              : 'bg-amber-950/20 border-amber-800/40 hover:border-amber-600/60 shadow-lg'
          }`}
          title="Click to view all Unpaid Tasks & Bills"
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Pending Tasks &amp; Bills
            </span>
            <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black transition-all ${
              activeRadarFilter === 'pending'
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30'
            }`}>
              {activeRadarFilter === 'pending' ? 'Showing List ▾' : 'Active'}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-300 font-mono tracking-tight">
              {stats.total_pending || 0}
            </span>
            <span className="text-[11px] text-amber-500 font-bold">Items Unpaid / Due</span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <p className="text-[10px] text-amber-600/80 dark:text-amber-300/70 leading-tight">
              {stats.due_this_week_count || 0} events due within the next 7 days
            </p>
            <span className="text-[10px] font-bold text-amber-500 dark:text-amber-400 shrink-0 ml-1">
              {activeRadarFilter === 'pending' ? 'Hide ✕' : 'View →'}
            </span>
          </div>
        </div>

        {/* Metric 3: Total Amount Payable */}
        <div 
          onClick={() => handleRadarCardClick('payable')}
          className={`p-3.5 rounded-2xl border transition-all cursor-pointer select-none hover:-translate-y-0.5 ${
            activeRadarFilter === 'payable'
              ? 'ring-2 ring-emerald-500 border-emerald-500 shadow-md bg-emerald-50 dark:bg-emerald-950/40'
              : isLight 
              ? 'bg-emerald-50/70 border-emerald-200/80 hover:border-emerald-400 shadow-xs' 
              : 'bg-emerald-950/20 border-emerald-800/40 hover:border-emerald-600/60 shadow-lg'
          }`}
          title="Click to view all Bills & Liabilities Breakdown"
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5" />
              Total Amount Payable
            </span>
            <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black transition-all ${
              activeRadarFilter === 'payable'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30'
            }`}>
              {activeRadarFilter === 'payable' ? 'Showing List ▾' : '₹ INR'}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-lg sm:text-xl font-black text-emerald-600 dark:text-emerald-300 font-mono tracking-tight">
              ₹ {Number(stats.total_amount_due || 0).toLocaleString('en-IN')}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <p className="text-[10px] text-emerald-600/80 dark:text-emerald-300/70 leading-tight">
              Reconciliation &amp; vendor disbursements
            </p>
            <span className="text-[10px] font-bold text-emerald-500 dark:text-emerald-400 shrink-0 ml-1">
              {activeRadarFilter === 'payable' ? 'Hide ✕' : 'View →'}
            </span>
          </div>
        </div>

        {/* Metric 4: Completed / Paid */}
        <div 
          onClick={() => handleRadarCardClick('completed')}
          className={`p-3.5 rounded-2xl border transition-all cursor-pointer select-none hover:-translate-y-0.5 ${
            activeRadarFilter === 'completed'
              ? 'ring-2 ring-blue-500 border-blue-500 shadow-md bg-blue-50 dark:bg-blue-950/40'
              : isLight 
              ? 'bg-blue-50/70 border-blue-200/80 hover:border-blue-400 shadow-xs' 
              : 'bg-blue-950/20 border-blue-800/40 hover:border-blue-600/60 shadow-lg'
          }`}
          title="Click to view all Completed & Settled Items"
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Completed / Paid
            </span>
            <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black transition-all ${
              activeRadarFilter === 'completed'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-blue-500/20 text-blue-600 dark:text-blue-300 border border-blue-500/30'
            }`}>
              {activeRadarFilter === 'completed' ? 'Showing List ▾' : 'Compliant'}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-black text-blue-600 dark:text-blue-300 font-mono tracking-tight">
              {stats.completed_count || 0}
            </span>
            <span className="text-[11px] text-blue-500 font-bold">Filed &amp; Settled</span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <p className="text-[10px] text-blue-600/80 dark:text-blue-300/70 leading-tight">
              Zero fine compliance track record
            </p>
            <span className="text-[10px] font-bold text-blue-500 dark:text-blue-400 shrink-0 ml-1">
              {activeRadarFilter === 'completed' ? 'Hide ✕' : 'View →'}
            </span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1.1 RADAR FILTERED RESULTS VIEW (Instant Breakdown upon clicking any card) */}
      {/* ========================================================================= */}
      {activeRadarFilter && (
        <div className={`p-4 sm:p-5 rounded-2xl border transition-all animate-fadeIn ${
          activeRadarFilter === 'critical'
            ? isLight ? 'bg-rose-50/70 border-rose-300 shadow-sm' : 'bg-rose-950/25 border-rose-800/60 shadow-xl'
            : activeRadarFilter === 'pending'
            ? isLight ? 'bg-amber-50/70 border-amber-300 shadow-sm' : 'bg-amber-950/25 border-amber-800/60 shadow-xl'
            : activeRadarFilter === 'payable'
            ? isLight ? 'bg-emerald-50/70 border-emerald-300 shadow-sm' : 'bg-emerald-950/25 border-emerald-800/60 shadow-xl'
            : isLight ? 'bg-blue-50/70 border-blue-300 shadow-sm' : 'bg-blue-950/25 border-blue-800/60 shadow-xl'
        }`}>
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-black/5 dark:border-white/10 mb-4">
            <div className="flex items-center gap-2.5">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold shadow-xs ${
                activeRadarFilter === 'critical' ? 'bg-rose-500 text-white' :
                activeRadarFilter === 'pending' ? 'bg-amber-500 text-slate-950' :
                activeRadarFilter === 'payable' ? 'bg-emerald-500 text-white' :
                'bg-blue-500 text-white'
              }`}>
                {activeRadarFilter === 'critical' ? <ShieldAlert className="w-5 h-5" /> :
                 activeRadarFilter === 'pending' ? <Clock className="w-5 h-5" /> :
                 activeRadarFilter === 'payable' ? <CreditCard className="w-5 h-5" /> :
                 <CheckCircle2 className="w-5 h-5" />}
              </div>
              <div>
                <h4 className="text-sm font-black font-heading tracking-wide flex items-center gap-2 text-slate-900 dark:text-white">
                  <span>
                    {activeRadarFilter === 'critical' && 'Critical Statutory Penalties & Fine Risks'}
                    {activeRadarFilter === 'pending' && 'Active Unpaid Deadlines & Bills'}
                    {activeRadarFilter === 'payable' && 'Accounts Liabilities & Payable Amounts'}
                    {activeRadarFilter === 'completed' && 'Compliant & Settled Records'}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-black ${
                    activeRadarFilter === 'critical' ? 'bg-rose-500 text-white' :
                    activeRadarFilter === 'pending' ? 'bg-amber-500 text-slate-950' :
                    activeRadarFilter === 'payable' ? 'bg-emerald-500 text-white' :
                    'bg-blue-500 text-white'
                  }`}>
                    {radarEvents.length} Items Found
                  </span>
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {activeRadarFilter === 'critical' && 'Review fine risks below. Click "Jump to Date" on any item to view its position on the calendar.'}
                  {activeRadarFilter === 'pending' && 'Showing all tasks and bills awaiting payment or filing.'}
                  {activeRadarFilter === 'payable' && 'Showing all records with active financial disbursements.'}
                  {activeRadarFilter === 'completed' && 'Showing all compliance items successfully paid and settled.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveRadarFilter(null)}
              className="self-start sm:self-auto px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/10 transition flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close Results</span>
            </button>
          </div>

          {/* Results Cards Grid */}
          {radarEvents.length === 0 ? (
            <div className="py-8 text-center text-xs font-bold text-slate-400">
              No matching records found for this category.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {radarEvents.map((ev) => {
                const cat = CATEGORY_CONFIG[ev.event_category] || CATEGORY_CONFIG.general_task;
                const isDone = ev.status === 'completed' || ev.status === 'paid';

                return (
                  <div
                    key={ev.id}
                    className={`p-4 rounded-xl border flex flex-col justify-between transition-all ${
                      isLight ? 'bg-white border-slate-200 shadow-xs hover:shadow-md' : 'bg-[#161b22] border-white/10 shadow-md hover:border-white/20'
                    }`}
                  >
                    <div>
                      {/* Date & Category */}
                      <div className="flex items-center justify-between mb-2">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-black bg-slate-900 text-white dark:bg-white dark:text-slate-950">
                          📅 {ev.event_date}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border ${cat.color}`}>
                          {cat.badge}
                        </span>
                      </div>

                      {/* Title */}
                      <h5 className="text-xs font-black text-slate-900 dark:text-white">
                        {ev.title}
                      </h5>

                      {ev.description && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                          {ev.description}
                        </p>
                      )}

                      {/* Fine / Penalty Alert Box */}
                      {ev.fine_risk && (
                        <div className="mt-2.5 p-2 rounded-lg bg-rose-500/10 border border-rose-500/25 text-[10px] text-rose-600 dark:text-rose-300 font-medium">
                          <span className="font-bold flex items-center gap-1 mb-0.5">
                            <ShieldAlert className="w-3 h-3 shrink-0" />
                            Penalty &amp; Fines:
                          </span>
                          <span>{ev.fine_risk}</span>
                        </div>
                      )}
                    </div>

                    {/* Bottom Metadata & Action Buttons */}
                    <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/10">
                      <div className="flex items-center justify-between mb-2 text-xs font-mono">
                        <span className="text-slate-400 text-[10px]">Cutoff: {ev.due_time}</span>
                        {ev.amount > 0 && (
                          <span className="font-black text-emerald-600 dark:text-emerald-400">
                            ₹ {Number(ev.amount).toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const [y, m] = ev.event_date.split('-').map(Number);
                            setCurrentDate(new Date(y, m - 1, 1));
                            setSelectedDateStr(ev.event_date);
                            const calEl = document.getElementById('accounts-calendar-grid');
                            if (calEl) calEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 transition flex items-center gap-1 cursor-pointer"
                        >
                          <CalendarDays className="w-3 h-3 text-amber-500" />
                          <span>Jump to Day</span>
                        </button>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(ev)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer ${
                              isDone
                                ? 'bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            }`}
                          >
                            <Check className="w-3 h-3" />
                            <span>{isDone ? 'Paid' : 'Mark Paid'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSendEventWhatsApp(ev)}
                            className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 transition cursor-pointer"
                            title="Share payment details via WhatsApp"
                          >
                            <Share2 className="w-3 h-3" />
                          </button>
                        </div>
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
      {/* 2. GOOGLE CALENDAR LINK FIELD & WHATSAPP CONFIG BAR        */}
      {/* ========================================================================= */}
      <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
        isLight 
          ? 'bg-white border-slate-200/90 shadow-sm' 
          : 'bg-[#161b22] border-white/10 shadow-xl'
      }`}>
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex-1 w-full">
            <div className="flex items-center gap-2 mb-1.5">
              <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500 border border-amber-500/20">
                <Link className="w-4 h-4" />
              </span>
              <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                Google Calendar Integration &amp; Developer WhatsApp Dispatch
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Provide your Google Calendar public/secret iCal (.ics) link or Embed URL below. The system automatically syncs compliance dates, bill deadlines, and sends high-priority WhatsApp alerts to the developer.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".ics,text/calendar"
              className="hidden"
              onChange={handleFileUpload}
            />

            <button
              type="button"
              onClick={handleSyncCalendar}
              disabled={syncing}
              className="px-3.5 py-2 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="Sync events from Google Calendar link now"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing...' : 'Sync Calendar Now'}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={syncing}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer ${
                isLight 
                  ? 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200' 
                  : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
              }`}
              title="Import .ics calendar export file directly"
            >
              <Upload className="w-3.5 h-3.5 text-amber-500" />
              <span>Import .ics</span>
            </button>

            <button
              type="button"
              onClick={() => setShowGCalHelp(prev => !prev)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer ${
                showGCalHelp
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-400'
                  : isLight 
                    ? 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200' 
                    : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
              }`}
              title="View instructions to get automatic sync link from Google Calendar"
            >
              <Info className="w-3.5 h-3.5 text-amber-500" />
              <span>Auto-Sync Guide</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer ${
                isLight 
                  ? 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200' 
                  : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
              }`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Configure Feed</span>
            </button>
          </div>
        </div>

        {/* Expandable Google Calendar Auto-Sync Guide */}
        {showGCalHelp && (
          <div className={`mt-3 p-3.5 rounded-xl border animate-fadeIn text-xs ${
            isLight ? 'bg-amber-50/70 border-amber-200 text-slate-800' : 'bg-amber-500/10 border-amber-500/20 text-slate-200'
          }`}>
            <div className="flex items-center justify-between mb-2">
              <span className="font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                How to set up Automatic Google Calendar Sync (30 seconds):
              </span>
              <button
                type="button"
                onClick={() => setShowGCalHelp(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <ol className="list-decimal list-inside space-y-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
              <li>Open <strong>calendar.google.com</strong> in your browser (logged into Manoj PM account).</li>
              <li>On the left sidebar under <strong>&quot;My calendars&quot;</strong>, hover over <strong>Manoj PM</strong> and click the 3 vertical dots <strong>⋮</strong> &rarr; <strong>&quot;Settings and sharing&quot;</strong>.</li>
              <li>Scroll down to the <strong>&quot;Integrate calendar&quot;</strong> section.</li>
              <li>Copy the <strong>&quot;Secret address in iCal format&quot;</strong> (looks like <code>https://calendar.google.com/calendar/ical/.../private-.../basic.ics</code>).</li>
              <li>Paste that link into the input below and click <strong>Save ↵</strong>. The ERP will <strong>automatically sync every 15 minutes</strong> in the background!</li>
            </ol>
          </div>
        )}

        {/* Direct Quick Input Field for Calendar URL */}
        <div className="mt-3.5 pt-3.5 border-t border-slate-200/80 dark:border-white/5 flex flex-col md:flex-row items-center gap-2.5">
          <div className="relative flex-1 w-full">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <CalendarDays className="w-4 h-4" />
            </span>
            <input
              type="text"
              placeholder="Paste Google Calendar .ics link or Embed URL (e.g. https://calendar.google.com/calendar/ical/.../basic.ics)"
              value={settings.google_calendar_url}
              onChange={(e) => setSettings({ ...settings, google_calendar_url: e.target.value })}
              onBlur={() => handleSaveSettings()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSaveSettings();
                  e.currentTarget.blur();
                }
              }}
              className={`w-full pl-9 pr-16 py-2 text-xs rounded-xl border font-mono transition-all focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${
                isLight 
                  ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400' 
                  : 'bg-black/30 border-white/10 text-white placeholder:text-slate-500'
              }`}
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {justSaved ? (
                <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded-md border border-emerald-500/20 animate-fadeIn">
                  <Check className="w-3 h-3" />
                  <span>Saved</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSaveSettings()}
                  title="Save Calendar URL (or press Enter ↵)"
                  className="px-2 py-0.5 rounded-md text-[10px] font-bold text-slate-400 hover:text-amber-500 hover:bg-amber-500/10 border border-transparent hover:border-amber-500/20 transition cursor-pointer"
                >
                  Save ↵
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto shrink-0 flex-wrap">
            <div className="relative w-full md:w-60">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-500">
                <Phone className="w-3.5 h-3.5" />
              </span>
              <input
                type="text"
                placeholder="WhatsApp Numbers (comma separated)"
                value={settings.developer_whatsapp}
                onChange={(e) => setSettings({ ...settings, developer_whatsapp: e.target.value })}
                onBlur={() => handleSaveSettings()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSaveSettings();
                    e.currentTarget.blur();
                  }
                }}
                className={`w-full pl-8 pr-16 py-2 text-xs rounded-xl border font-mono transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500/50 ${
                  isLight 
                    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400' 
                    : 'bg-black/30 border-white/10 text-white placeholder:text-slate-500'
                }`}
                title="Add multiple phone numbers separated by commas, or click the numbers button to manage them"
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                {justSaved ? (
                  <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded-md border border-emerald-500/20 animate-fadeIn">
                    <Check className="w-3 h-3" />
                    <span>Saved</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSaveSettings()}
                    title="Save WhatsApp numbers (or press Enter ↵)"
                    className="px-2 py-0.5 rounded-md text-[10px] font-bold text-slate-400 hover:text-emerald-500 hover:bg-emerald-500/10 border border-transparent hover:border-emerald-500/20 transition cursor-pointer"
                  >
                    Save ↵
                  </button>
                )}
              </div>
            </div>

            {/* Manage / Add Multiple Phone Numbers Button */}
            <button
              type="button"
              onClick={() => setShowPhoneNumbersModal(true)}
              className="px-2.5 py-2 rounded-xl text-xs font-bold bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25 transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
              title="Click to view, add, test, or remove reminder phone numbers"
            >
              <Users className="w-3.5 h-3.5" />
              <span>
                {parsePhoneNumbersList(settings.developer_whatsapp).length > 0 
                  ? `${parsePhoneNumbersList(settings.developer_whatsapp).length} Phone Number${parsePhoneNumbersList(settings.developer_whatsapp).length === 1 ? '' : 's'}`
                  : '+ Add Numbers'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleTestWhatsApp()}
              disabled={syncing}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-all flex items-center gap-1 cursor-pointer shrink-0"
              title="Test WhatsApp dispatch to all configured phone numbers"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Test WhatsApp</span>
            </button>

            {/* Automated Dispatch Status / Quick Setup Pill */}
            {gatewayStatus.connected ? (
              <button
                type="button"
                onClick={() => setShowAutoSetupModal(true)}
                className="px-2.5 py-2 rounded-xl text-xs font-bold bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25 transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
                title={`Local WhatsApp Gateway Connected as +${gatewayStatus.user?.phone || 'Linked'}. Click to manage.`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Gateway: +{gatewayStatus.user?.phone || 'Linked'}</span>
              </button>
            ) : (settings.whatsapp_api_key || settings.whatsapp_gateway_url) ? (
              <button
                type="button"
                onClick={() => setShowAutoSetupModal(true)}
                className="px-2.5 py-2 rounded-xl text-xs font-bold bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25 transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
                title="Automated API dispatch is ACTIVE. Click to configure."
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Auto-Send: Active</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleLinkGateway}
                className="px-2.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-all flex items-center gap-1.5 cursor-pointer shrink-0 animate-pulse"
                title="Link your WhatsApp directly via QR code for 100% automated reminders without any third-party bot"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Link WhatsApp (QR Code)</span>
              </button>
            )}

            {/* Run Auto-Reminders Batch Now */}
            <button
              type="button"
              onClick={handleTriggerAutoReminders}
              disabled={syncing || settings.remindersPaused}
              className="px-2.5 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-xs transition-all flex items-center gap-1 cursor-pointer shrink-0"
              title="Scan pending compliance events now and trigger automatic WhatsApp delivery"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{settings.remindersPaused ? 'Reminders paused' : 'Run Auto-Remind'}</span>
            </button>

            {/* View Reminder Logs */}
            <button
              type="button"
              onClick={handleFetchReminderLogs}
              className={`p-2 rounded-xl text-xs border transition-all flex items-center justify-center cursor-pointer shrink-0 ${
                isLight ? 'bg-slate-100 border-slate-300 text-slate-600 hover:bg-slate-200' : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
              }`}
              title="View Automated Reminder Delivery Audit Trail"
            >
              <Clock className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Sync Status Banner */}
        {syncMessage && (
          <div className={`mt-3 p-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 animate-fadeIn ${
            syncMessage.type === 'success' 
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30' 
              : syncMessage.type === 'error'
              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/30'
              : 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30'
          }`}>
            <Info className="w-4 h-4 shrink-0" />
            <span>{syncMessage.text}</span>
          </div>
        )}

        {settings.last_synced_at && (
          <div className="mt-2 text-[10px] text-slate-400 dark:text-slate-500 flex items-center gap-1 font-mono">
            <Clock className="w-3 h-3" />
            <span>Last Synced: {new Date(settings.last_synced_at).toLocaleString()}</span>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 3. CALENDAR CONTROLS & EVENT FILTER BAR                                   */}
      {/* ========================================================================= */}
      <div className={`p-4 rounded-2xl border transition-all flex flex-col md:flex-row items-center justify-between gap-3 ${
        isLight 
          ? 'bg-white border-slate-200/90 shadow-xs' 
          : 'bg-[#161b22] border-white/10 shadow-lg'
      }`}>
        {/* Left: Full Calendar Navigator (Fixed Width to prevent layout jump) */}
        <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-white/10 p-1 bg-slate-50 dark:bg-black/20 w-[295px] shrink-0">
            {/* -1 Year Stepper */}
            <button
              type="button"
              onClick={() => {
                const newD = new Date(year - 1, month, 1);
                setCurrentDate(newD);
                setSelectedDateStr(getLocalDateString(newD));
              }}
              className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition cursor-pointer shrink-0"
              title="Previous Year (-1 Year)"
            >
              <ChevronsLeft className="w-3.5 h-3.5" />
            </button>

            {/* -1 Month Stepper */}
            <button
              type="button"
              onClick={() => {
                const newD = new Date(year, month - 1, 1);
                setCurrentDate(newD);
                setSelectedDateStr(getLocalDateString(newD));
              }}
              className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 transition cursor-pointer shrink-0"
              title="Previous Month (-1 Month)"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Direct Interactive Month-Year Quick Picker Popover */}
            <MonthYearQuickPicker
              currentDate={currentDate}
              onChange={(newDate) => {
                setCurrentDate(newDate);
                setSelectedDateStr(getLocalDateString(newDate));
              }}
              isLight={isLight}
            />

            {/* +1 Month Stepper */}
            <button
              type="button"
              onClick={() => {
                const newD = new Date(year, month + 1, 1);
                setCurrentDate(newD);
                setSelectedDateStr(getLocalDateString(newD));
              }}
              className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 transition cursor-pointer shrink-0"
              title="Next Month (+1 Month)"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* +1 Year Stepper */}
            <button
              type="button"
              onClick={() => {
                const newD = new Date(year + 1, month, 1);
                setCurrentDate(newD);
                setSelectedDateStr(getLocalDateString(newD));
              }}
              className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition cursor-pointer shrink-0"
              title="Next Year (+1 Year)"
            >
              <ChevronsRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCurrentDate(now);
              setSelectedDateStr(getLocalDateString(now));
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold border border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 transition cursor-pointer shrink-0"
          >
            Today
          </button>
        </div>

        {/* Center: Search & Category Filter */}
        <div className="flex items-center gap-2 w-full md:w-auto flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search compliance tasks, fines, bills..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-black/20 border-white/10 text-white'
              }`}
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl border focus:outline-none ${
              isLight ? 'bg-slate-50 border-slate-300 text-slate-700' : 'bg-[#1c2128] border-white/10 text-slate-200'
            }`}
          >
            <option value="all">All Categories</option>
            <option value="statutory_tax">Statutory Tax &amp; GST</option>
            <option value="bill_payment">Bills &amp; Utilities</option>
            <option value="vendor_due">Vendor Payments</option>
            <option value="audit_filing">Audit &amp; ROC</option>
            <option value="general_task">General Tasks</option>
          </select>
        </div>

        {/* Right: Actions */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto shrink-0 justify-end">
          <button type="button" disabled={!monthShareEvents.length}
            onClick={() => openEventSummary(monthPeriod, monthShareEvents)}
            title="Share all matching events in the displayed month"
            className="px-2.5 py-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center gap-1.5 disabled:opacity-40">
            <Share2 className="w-3.5 h-3.5" /> Share Month
          </button>
          <div className="flex items-center rounded-xl border border-slate-200 dark:border-white/10 p-0.5 bg-slate-50 dark:bg-black/20">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`px-2.5 py-1 text-xs font-bold rounded-lg transition ${
                viewMode === 'month' 
                  ? 'bg-amber-500 text-slate-950 font-black shadow-xs' 
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              Month
            </button>
            <button
              type="button"
              onClick={() => setViewMode('agenda')}
              className={`px-2.5 py-1 text-xs font-bold rounded-lg transition ${
                viewMode === 'agenda' 
                  ? 'bg-amber-500 text-slate-950 font-black shadow-xs' 
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              Agenda
            </button>
            {settings.google_calendar_url && (
              <button
                type="button"
                onClick={() => setViewMode('google_embed')}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition ${
                  viewMode === 'google_embed' 
                    ? 'bg-amber-500 text-slate-950 font-black shadow-xs' 
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                Live Embed
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingEvent(null);
              setFormData({
                title: '',
                description: '',
                event_category: 'statutory_tax',
                event_date: selectedDateStr || getLocalDateString(),
                due_time: '17:00',
                amount: '',
                fine_risk: 'Late fee ₹50/day + 18% p.a. interest under Section 50 of CGST Act',
                is_critical: true,
                status: 'pending',
                recurrence: 'monthly',
                reminder_days: 3,
                notify_whatsapp: true
              });
              setShowAddModal(true);
            }}
            className="px-3.5 py-1.5 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Event / Bill</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4. MAIN WORKSPACE VIEW (CALENDAR GRID + DAY AGENDA PANEL)                  */}
      {/* ========================================================================= */}
      {viewMode === 'google_embed' ? (
        <div className={`p-4 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-white/10'}`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-amber-500" />
              <span className="text-xs font-bold text-slate-900 dark:text-white">Google Calendar Live View</span>
            </div>
            <a
              href={settings.google_calendar_url}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-amber-500 hover:underline flex items-center gap-1"
            >
              <span>Open in New Tab</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <iframe
            src={settings.google_calendar_url.replace('/basic.ics', '')}
            style={{ border: 0, width: '100%', height: '650px', borderRadius: '12px' }}
            frameBorder="0"
            scrolling="no"
            title="Google Calendar Embed"
          />
        </div>
      ) : (
        <div id="accounts-calendar-grid" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: CALENDAR MONTH GRID (8 COLS) */}
          <div className={`lg:col-span-8 p-4 sm:p-5 rounded-2xl border transition-all ${
            isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161b22] border-white/10 shadow-xl'
          }`}>
            {/* Weekday Headers */}
            <div className="grid grid-cols-7 gap-1.5 mb-2 text-center">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, idx) => (
                <div key={day} className={`py-1.5 text-[11px] font-black uppercase tracking-wider ${
                  (idx === 0 || idx === 6) ? 'text-rose-500' : 'text-slate-400'
                }`}>
                  {day}
                </div>
              ))}
            </div>

            {/* Date Cells */}
            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell, idx) => {
                const dayEvents = eventsByDate[cell.dateStr] || [];
                const isSelected = cell.dateStr === selectedDateStr;
                const isToday = cell.dateStr === getLocalDateString();
                const hasCritical = dayEvents.some(e => e.is_critical === 1 && e.status === 'pending');
                const hasPending = dayEvents.some(e => e.status === 'pending');
                const hasRadarMatch = activeRadarFilter && dayEvents.some(e => {
                  if (activeRadarFilter === 'critical') return e.is_critical === 1 && (e.status === 'pending' || e.status === 'unpaid');
                  if (activeRadarFilter === 'pending') return e.status === 'pending' || e.status === 'unpaid';
                  if (activeRadarFilter === 'payable') return Number(e.amount) > 0 && (e.status === 'pending' || e.status === 'unpaid');
                  if (activeRadarFilter === 'completed') return e.status === 'completed' || e.status === 'paid';
                  return false;
                });

                return (
                  <div
                    key={idx}
                    onClick={() => setSelectedDateStr(cell.dateStr)}
                    className={`min-h-[92px] p-1.5 rounded-xl border flex flex-col justify-between transition-all cursor-pointer relative group ${
                      hasRadarMatch
                        ? 'ring-2 ring-rose-500 border-rose-500 bg-rose-500/10 shadow-md'
                        : !cell.isCurrentMonth
                        ? 'opacity-35 hover:opacity-70 bg-slate-100/40 dark:bg-white/[0.02] border-transparent'
                        : isSelected
                        ? 'ring-2 ring-amber-500 border-amber-500/80 bg-amber-500/5 shadow-md'
                        : isToday
                        ? 'border-amber-400/80 bg-amber-400/5'
                        : isLight
                        ? 'bg-slate-50/60 border-slate-200/80 hover:bg-slate-100/80'
                        : 'bg-white/[0.03] border-white/5 hover:bg-white/[0.06]'
                    }`}
                  >
                    {/* Top Row: Date Number & Badges */}
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-xs font-mono font-bold px-1.5 py-0.5 rounded-md ${
                        isToday 
                          ? 'bg-amber-500 text-slate-950 font-black shadow-xs' 
                          : isSelected
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 font-black'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}>
                        {cell.day}
                      </span>

                      {dayEvents.length > 0 && (
                        <div className="flex items-center gap-0.5">
                          {hasCritical && (
                            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" title="Critical Fines Applicable" />
                          )}
                          <span className={`text-[9px] font-mono font-bold px-1 rounded-full ${
                            hasPending ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400' : 'bg-emerald-500/20 text-emerald-600'
                          }`}>
                            {dayEvents.length}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Middle: Event Chips (Up to 2 chips) */}
                    <div className="space-y-1 overflow-hidden">
                      {dayEvents.slice(0, 2).map((ev) => {
                        const cat = CATEGORY_CONFIG[ev.event_category] || CATEGORY_CONFIG.general_task;
                        const isDone = ev.status === 'completed' || ev.status === 'paid';

                        return (
                          <div
                            key={ev.id}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold truncate border flex items-center gap-1 ${
                              isDone
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 line-through opacity-70'
                                : ev.is_critical
                                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                                : cat.color
                            }`}
                            title={`${ev.title} ${ev.amount ? `(₹${ev.amount})` : ''} - ${ev.fine_risk || ''}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isDone ? 'bg-emerald-500' : cat.dot}`} />
                            <span className="truncate">{ev.title}</span>
                          </div>
                        );
                      })}

                      {dayEvents.length > 2 && (
                        <div className="text-[9px] font-bold text-slate-400 text-right pr-1">
                          +{dayEvents.length - 2} more
                        </div>
                      )}
                    </div>

                    {/* Bottom: Pending Amount if any */}
                    <div className="mt-1">
                      {dayEvents.some(e => e.amount > 0 && e.status === 'pending') && (
                        <span className="text-[9px] font-mono font-black text-emerald-600 dark:text-emerald-400 block truncate">
                          ₹{dayEvents.filter(e => e.status === 'pending').reduce((sum, e) => sum + (e.amount || 0), 0).toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT: SELECTED DAY AGENDA & COMPLIANCE DETAIL (4 COLS) */}
          <div className={`lg:col-span-4 p-4 sm:p-5 rounded-2xl border transition-all ${
            isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161b22] border-white/10 shadow-xl'
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-white/5 mb-4">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-500">Day Agenda &amp; Compliance</span>
                <h4 className="text-sm font-black text-slate-900 dark:text-white font-mono">
                  {selectedDateStr}
                </h4>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" disabled={!selectedDayEvents.length}
                  onClick={() => openEventSummary(selectedDateStr, selectedDayEvents)}
                  className="rounded-lg border border-emerald-500/30 px-2 py-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 disabled:opacity-40">
                  <Share2 className="w-3 h-3" /> Share Day
                </button>
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30 font-mono">
                  {selectedDayEvents.length} Events
                </span>
              </div>
            </div>

            {selectedDayEvents.length === 0 ? (
              <div className="py-12 text-center">
                <CalendarDays className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2 opacity-50" />
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400">No events or deadlines on this day</p>
                <p className="text-[11px] text-slate-400 mt-1">Select another date or add a new bill/compliance task.</p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingEvent(null);
                    setFormData({
                      title: '',
                      description: '',
                      event_category: 'statutory_tax',
                      event_date: selectedDateStr,
                      due_time: '17:00',
                      amount: '',
                      fine_risk: 'Late fee ₹50/day + 18% p.a. interest under Section 50 of CGST Act',
                      is_critical: true,
                      status: 'pending',
                      recurrence: 'monthly',
                      reminder_days: 3,
                      notify_whatsapp: true
                    });
                    setShowAddModal(true);
                  }}
                  className="mt-3 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 transition cursor-pointer"
                >
                  + Add Event for {selectedDateStr}
                </button>
              </div>
            ) : (
              <div className="space-y-3.5 max-h-[600px] overflow-y-auto pr-1">
                {selectedDayEvents.map((ev) => {
                  const cat = CATEGORY_CONFIG[ev.event_category] || CATEGORY_CONFIG.general_task;
                  const isDone = ev.status === 'completed' || ev.status === 'paid';

                  return (
                    <div
                      key={ev.id}
                      className={`p-3.5 rounded-xl border transition-all ${
                        isDone
                          ? 'bg-emerald-500/5 border-emerald-500/20 opacity-80'
                          : ev.is_critical
                          ? 'bg-rose-500/5 border-rose-500/30 ring-1 ring-rose-500/20 shadow-xs'
                          : isLight
                          ? 'bg-slate-50 border-slate-200'
                          : 'bg-white/[0.04] border-white/10'
                      }`}
                    >
                      {/* Top Category & Status Badge */}
                      <div className="flex items-center justify-between mb-1.5">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border ${cat.color}`}>
                          {cat.badge}
                        </span>

                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold font-mono ${
                          isDone 
                            ? 'bg-emerald-500 text-white' 
                            : 'bg-amber-500 text-slate-950 font-black'
                        }`}>
                          {isDone ? 'COMPLIANT / PAID' : 'PENDING'}
                        </span>
                      </div>

                      {/* Title & Description */}
                      <h5 className={`text-xs font-black text-slate-900 dark:text-white ${isDone ? 'line-through text-slate-400' : ''}`}>
                        {ev.title}
                      </h5>

                      {ev.description && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                          {ev.description}
                        </p>
                      )}

                      {/* Time & Amount */}
                      <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-200/60 dark:border-white/5 text-[11px] font-mono">
                        <span className="text-slate-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Cutoff: {ev.due_time}
                        </span>

                        {ev.amount > 0 && (
                          <span className="font-black text-emerald-600 dark:text-emerald-400">
                            ₹ {Number(ev.amount).toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>

                      {/* Fine / Penalty Risk Alert Box */}
                      {ev.fine_risk && !isDone && (
                        <div className="mt-2.5 p-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-[10px] text-rose-600 dark:text-rose-300 font-medium">
                          <span className="font-bold flex items-center gap-1 mb-0.5">
                            <ShieldAlert className="w-3 h-3 shrink-0" />
                            Penalty / Fines Warning:
                          </span>
                          <span>{ev.fine_risk}</span>
                        </div>
                      )}

                      {/* Action Buttons */}
                      <div className="mt-3 flex items-center justify-between gap-1.5 pt-2 border-t border-slate-200/60 dark:border-white/5">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(ev)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer ${
                            isDone
                              ? 'bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                              : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
                          }`}
                        >
                          <Check className="w-3 h-3" />
                          <span>{isDone ? 'Mark Pending' : 'Mark as Paid'}</span>
                        </button>

                        <div className="flex items-center gap-1">
                          {/* Send WhatsApp Reminder */}
                          <button
                            type="button"
                            onClick={() => handleSendEventWhatsApp(ev)}
                            className="p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 transition cursor-pointer"
                            title="Share payment details via WhatsApp"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>

                          {/* Edit */}
                          <button
                            type="button"
                            onClick={() => handleEditClick(ev)}
                            className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
                            title="Edit Event"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete */}
                          <button
                            type="button"
                            onClick={() => handleDeleteEvent(ev.id)}
                            className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500 transition cursor-pointer"
                            title="Delete Event"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. ADD / EDIT CALENDAR EVENT MODAL                                        */}
      {/* ========================================================================= */}
      {showAddModal && typeof document !== 'undefined' && createPortal(
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fadeIn"
          onMouseDown={(e) => { mouseDownTargetRef.current = e.target; }}
          onClick={(e) => {
            if (mouseDownTargetRef.current === e.currentTarget) {
              setShowAddModal(false);
            }
          }}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg rounded-2xl border p-5 shadow-2xl overflow-y-auto max-h-[90vh] ${
            isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-white/15 text-white'
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10 mb-4">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
                  <CalendarDays className="w-5 h-5" />
                </span>
                <div>
                  <h4 className="text-sm font-black uppercase tracking-wider">
                    {editingEvent ? 'Edit Accounts Deadline' : 'Add Compliance Deadline & Bill'}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Avoid fines by setting up proper reminders &amp; developer notifications
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 text-slate-400 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="space-y-4 text-xs">
              {/* Event Title */}
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Event / Task Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. GSTR-3B Return Filing, KSEB Electricity Bill, TDS Payment"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-black/30 border-white/10 text-white'
                  }`}
                />
              </div>

              {/* Category & Recurrence */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                    Category
                  </label>
                  <select
                    value={formData.event_category}
                    onChange={(e) => setFormData({ ...formData, event_category: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border focus:outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-black/30 border-white/10 text-white'
                    }`}
                  >
                    <option value="statutory_tax">Statutory Tax &amp; GST</option>
                    <option value="bill_payment">Bill Payment &amp; Utility</option>
                    <option value="vendor_due">Vendor Invoice Due</option>
                    <option value="audit_filing">Audit &amp; ROC Filing</option>
                    <option value="general_task">General Accounts Task</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                    Recurrence
                  </label>
                  <select
                    value={formData.recurrence}
                    onChange={(e) => setFormData({ ...formData, recurrence: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border focus:outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-black/30 border-white/10 text-white'
                    }`}
                  >
                    <option value="none">One-Time Event</option>
                    <option value="monthly">Monthly (Every Month)</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
              </div>

              {/* Date, Due Time & Amount */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                    Due Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.event_date}
                    onChange={(e) => setFormData({ ...formData, event_date: e.target.value })}
                    className={`w-full px-2.5 py-2 rounded-xl border font-mono focus:outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-black/30 border-white/10 text-white'
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                    Cutoff Time
                  </label>
                  <input
                    type="time"
                    value={formData.due_time}
                    onChange={(e) => setFormData({ ...formData, due_time: e.target.value })}
                    className={`w-full px-2.5 py-2 rounded-xl border font-mono focus:outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-black/30 border-white/10 text-white'
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                    Amount (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    className={`w-full px-2.5 py-2 rounded-xl border font-mono focus:outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-black/30 border-white/10 text-white'
                    }`}
                  />
                </div>
              </div>

              {/* Fine & Penalty Risk Warning */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1 text-rose-500">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Fine / Penalty Warning if Overdue
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.is_critical}
                      onChange={(e) => setFormData({ ...formData, is_critical: e.target.checked })}
                      className="accent-rose-500 rounded cursor-pointer"
                    />
                    <span className="text-[10px] font-bold text-rose-500">Fines Applicable</span>
                  </label>
                </div>
                <textarea
                  rows="2"
                  placeholder="e.g. Late fee ₹50/day under Section 50 + 18% penal interest p.a."
                  value={formData.fine_risk}
                  onChange={(e) => setFormData({ ...formData, fine_risk: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-rose-500/40 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-black/30 border-white/10 text-white'
                  }`}
                />

                {/* Quick Templates */}
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {COMMON_FINES_TEMPLATES.map((tmpl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setFormData({ ...formData, fine_risk: tmpl.text, is_critical: true })}
                      className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/5 hover:bg-rose-500/10 hover:text-rose-500 text-slate-500 transition cursor-pointer"
                    >
                      + {tmpl.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Notes &amp; Compliance Details
                </label>
                <textarea
                  rows="2"
                  placeholder="Internal notes, challan links, vendor details, or bank account..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-black/30 border-white/10 text-white'
                  }`}
                />
              </div>

              {/* Developer Notification Toggle */}
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-emerald-500" />
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white block">
                      {settings.remindersPaused ? 'WhatsApp notifications paused' : 'Send WhatsApp Notification to Configured Recipients'}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      Alert to: {parsePhoneNumbersList(settings.developer_whatsapp).join(', ') || 'No numbers configured'}
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={settings.remindersPaused}
                  checked={!settings.remindersPaused && formData.notify_whatsapp}
                  onChange={(e) => setFormData({ ...formData, notify_whatsapp: e.target.checked })}
                  className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                />
              </div>

              {/* Submit Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-white/10 font-bold hover:bg-slate-100 dark:hover:bg-white/5 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-black bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md transition cursor-pointer"
                >
                  {editingEvent ? 'Save Changes' : 'Create Event'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================================= */}
      {/* 6. GOOGLE CALENDAR CONFIGURATION MODAL                                     */}
      {/* ========================================================================= */}
      {showSettingsModal && typeof document !== 'undefined' && createPortal(
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fadeIn"
          onMouseDown={(e) => { mouseDownTargetRef.current = e.target; }}
          onClick={(e) => {
            if (mouseDownTargetRef.current === e.currentTarget) {
              setShowSettingsModal(false);
            }
          }}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg rounded-2xl border p-5 shadow-2xl ${
            isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-white/15 text-white'
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10 mb-4">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
                  <Link className="w-5 h-5" />
                </span>
                <div>
                  <h4 className="text-sm font-black uppercase tracking-wider">Google Calendar Settings</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Connect full 1-year calendar link &amp; configure WhatsApp notifications
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 text-slate-400 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Google Calendar Link (Public or Secret iCal / Embed URL) *
                </label>
                <input
                  type="text"
                  placeholder="https://calendar.google.com/calendar/ical/.../public/basic.ics"
                  value={settings.google_calendar_url}
                  onChange={(e) => setSettings({ ...settings, google_calendar_url: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveSettings();
                      setShowSettingsModal(false);
                      handleSyncCalendar();
                    }
                  }}
                  className={`w-full px-3 py-2 rounded-xl border font-mono text-[11px] focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-black/30 border-white/10 text-white'
                  }`}
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  💡 In Google Calendar: Settings &gt; Integrate calendar &gt; Copy <strong>"Secret address in iCal format"</strong> or <strong>"Public address in iCal format"</strong>.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-emerald-500" />
                    <span>WhatsApp Reminder Recipients (Multiple Numbers Supported) *</span>
                  </label>
                  <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                    {parsePhoneNumbersList(settings.developer_whatsapp).length} Number{parsePhoneNumbersList(settings.developer_whatsapp).length === 1 ? '' : 's'}
                  </span>
                </div>

                {/* Active Phone Numbers Tags */}
                {parsePhoneNumbersList(settings.developer_whatsapp).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2 p-2 rounded-xl bg-black/10 dark:bg-black/30 border border-slate-200 dark:border-white/10">
                    {parsePhoneNumbersList(settings.developer_whatsapp).map((ph, idx) => {
                      const cMeta = detectCountryFromPhone(ph);
                      const formatted = formatInternationalPhone(ph);
                      return (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 shadow-xs"
                        >
                          <span>{cMeta?.flag || '📱'}</span>
                          <span>{formatted}</span>
                          <button
                            type="button"
                            onClick={() => handleRemovePhoneNumber(ph)}
                            title={`Remove ${formatted}`}
                            className="hover:text-rose-500 hover:bg-rose-500/10 p-0.5 rounded transition cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}

                {/* Direct Comma-Separated Input */}
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Enter phone numbers (e.g. 9848893422, 917510893422)"
                    value={settings.developer_whatsapp}
                    onChange={(e) => setSettings({ ...settings, developer_whatsapp: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/50 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-black/30 border-white/10 text-white'
                    }`}
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  💡 You can enter multiple numbers separated by commas. Every compliance alert, payment due-date, and statutory reminder will be sent to all active numbers.
                </p>
              </div>

              {/* Automated WhatsApp Configuration */}
              <div className="p-3.5 rounded-xl border border-emerald-500/25 bg-emerald-500/5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-emerald-500" />
                    <span className="font-black text-xs text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                      Automated System-Direct Delivery
                    </span>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold uppercase ${
                    (settings.whatsapp_api_key || settings.whatsapp_gateway_url)
                      ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                      : 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                  }`}>
                    {(settings.whatsapp_api_key || settings.whatsapp_gateway_url) ? 'Active' : 'Setup Required'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Gateway Provider
                    </label>
                    <select
                      value={settings.whatsapp_provider || 'callmebot'}
                      onChange={(e) => setSettings({ ...settings, whatsapp_provider: e.target.value })}
                      className={`w-full px-2.5 py-1.5 rounded-xl border text-xs focus:outline-none ${
                        isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#1c2128] border-white/10 text-white'
                      }`}
                    >
                      <option value="callmebot">CallMeBot (Free &amp; Fast)</option>
                      <option value="webhook">Custom Webhook / Gateway</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Reminder Lead Days
                    </label>
                    <select
                      value={settings.reminder_days_before ?? 3}
                      onChange={(e) => setSettings({ ...settings, reminder_days_before: Number(e.target.value) })}
                      className={`w-full px-2.5 py-1.5 rounded-xl border text-xs focus:outline-none ${
                        isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#1c2128] border-white/10 text-white'
                      }`}
                    >
                      <option value="1">1 Day Before</option>
                      <option value="2">2 Days Before</option>
                      <option value="3">3 Days Before (Default)</option>
                      <option value="5">5 Days Before</option>
                      <option value="7">7 Days Before</option>
                    </select>
                  </div>
                </div>

                {settings.whatsapp_provider === 'callmebot' ? (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      CallMeBot API Key
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 1234567"
                      value={settings.whatsapp_api_key}
                      onChange={(e) => setSettings({ ...settings, whatsapp_api_key: e.target.value })}
                      className={`w-full px-3 py-1.5 rounded-xl border font-mono text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/50 ${
                        isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-black/30 border-white/10 text-white'
                      }`}
                    />
                    <p className="text-[10px] text-slate-400 mt-1">
                      Send <code className="text-emerald-500 font-mono">I allow callmebot to send me messages</code> to <strong className="text-slate-700 dark:text-slate-200">+34 644 44 48 48</strong> on WhatsApp to obtain this free key.
                    </p>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Webhook / Gateway URL
                    </label>
                    <input
                      type="text"
                      placeholder="https://api.ultramsg.com/... or custom webhook endpoint"
                      value={settings.whatsapp_gateway_url}
                      onChange={(e) => setSettings({ ...settings, whatsapp_gateway_url: e.target.value })}
                      className={`w-full px-3 py-1.5 rounded-xl border font-mono text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/50 ${
                        isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-black/30 border-white/10 text-white'
                      }`}
                    />
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      disabled={settings.remindersPaused}
                      checked={!settings.remindersPaused && Boolean(settings.auto_remind_whatsapp)}
                      onChange={(e) => setSettings({ ...settings, auto_remind_whatsapp: e.target.checked ? 1 : 0 })}
                      className="rounded accent-emerald-500"
                    />
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {settings.remindersPaused ? 'Automatic WhatsApp reminders paused on server' : 'Enable automated daily background reminders'}
                    </span>
                  </label>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={handleTestWhatsApp}
                  disabled={syncing}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Send Test Alert</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSettingsModal(false)}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-white/10 font-bold hover:bg-slate-100 dark:hover:bg-white/5 transition cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleSaveSettings();
                      setShowSettingsModal(false);
                      handleSyncCalendar();
                    }}
                    className="px-5 py-2 rounded-xl font-black bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md transition cursor-pointer"
                  >
                    Save &amp; Sync Now
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================================= */}
      {/* AUTOMATED WHATSAPP SYSTEM SETUP MODAL                                     */}
      {/* ========================================================================= */}
      {showAutoSetupModal && typeof document !== 'undefined' && createPortal(
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-fadeIn"
          onMouseDown={(e) => { mouseDownTargetRef.current = e.target; }}
          onClick={(e) => {
            if (mouseDownTargetRef.current === e.currentTarget) {
              setShowAutoSetupModal(false);
            }
          }}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg rounded-3xl border p-6 shadow-2xl relative overflow-hidden transition-all ${
              isLight ? 'bg-white border-slate-200 text-slate-900 shadow-slate-300/50' : 'bg-[#161b22] border-white/15 text-white shadow-black/80'
            }`}
          >
            {/* Ambient background glow */}
            <div className="absolute -top-16 -right-16 w-44 h-44 rounded-full blur-2xl pointer-events-none bg-emerald-500/15" />
            <div className="absolute -bottom-16 -left-16 w-44 h-44 rounded-full blur-2xl pointer-events-none bg-blue-500/10" />

            <div className="relative z-10 flex items-center justify-between pb-4 border-b border-slate-200 dark:border-white/10 mb-4">
              <div className="flex items-center gap-3">
                <span className="p-2.5 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25">
                  <Sparkles className="w-5 h-5 stroke-[2.5]" />
                </span>
                <div>
                  <h4 className="text-base font-black tracking-tight text-slate-900 dark:text-white">
                    Automated WhatsApp Dispatch
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    System sends proper compliance reminders automatically to {parsePhoneNumbersList(settings.developer_whatsapp).map(p => `+${p}`).join(', ') || 'configured numbers'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAutoSetupModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 text-slate-400 hover:text-slate-600 dark:hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative z-10 space-y-4 text-xs">
              {/* PRIMARY OPTION: LOCAL WHATSAPP GATEWAY (1-CLICK QR PAIRING) */}
              {gatewayStatus.connected ? (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="font-black text-sm text-emerald-600 dark:text-emerald-400">
                        WhatsApp Gateway Connected
                      </span>
                    </div>
                    <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30">
                      +{gatewayStatus.user?.phone || settings.developer_whatsapp}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Your phone is directly linked to the ERP server. All statutory compliance deadlines, accounts bills, and task notifications are delivered <strong>100% automatically directly from this device</strong> with zero human interaction required.
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleTestWhatsApp}
                      disabled={syncing}
                      className="px-3.5 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition cursor-pointer flex items-center gap-1.5"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Send Test Reminder</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleUnlinkGateway}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 transition cursor-pointer"
                    >
                      Unlink Device
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-3 text-center">
                  <div className="flex items-center justify-center gap-2 text-emerald-600 dark:text-emerald-400 font-black text-xs uppercase tracking-wider">
                    <QrCode className="w-4 h-4" />
                    <span>Link Phone with QR Code (Recommended)</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                    Open WhatsApp on your phone &gt; Settings &gt; <strong>Linked Devices</strong> &gt; <strong>Link a Device</strong> and point your camera at the QR code below:
                  </p>

                  <div className="flex justify-center p-3 bg-white rounded-2xl shadow-inner max-w-[220px] mx-auto border border-slate-200">
                    {gatewayStatus.qr ? (
                      <img
                        src={gatewayStatus.qr}
                        alt="WhatsApp Gateway QR Code"
                        className="w-44 h-44 object-contain rounded-lg"
                      />
                    ) : (
                      <div className="w-44 h-44 flex flex-col items-center justify-center gap-2 text-slate-400">
                        <RefreshCw className="w-6 h-6 animate-spin text-emerald-500" />
                        <span className="text-[11px] font-bold">Generating QR Code...</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                    <span>Waiting for scan... auto-links instantly once scanned</span>
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={handleLinkGateway}
                      disabled={qrLoading}
                      className="px-3 py-1.5 rounded-xl text-[11px] font-bold border border-slate-300 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 transition cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <RefreshCw className={`w-3 h-3 ${qrLoading ? 'animate-spin' : ''}`} />
                      <span>Refresh QR Code</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Form Controls for Reminder Rules */}
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Lead Notice (Days Before)
                    </label>
                    <select
                      value={settings.reminder_days_before ?? 3}
                      onChange={(e) => setSettings({ ...settings, reminder_days_before: Number(e.target.value) })}
                      className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                        isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#1c2128] border-white/10 text-white'
                      }`}
                    >
                      <option value="1">1 Day Before</option>
                      <option value="2">2 Days Before</option>
                      <option value="3">3 Days Before (Default)</option>
                      <option value="5">5 Days Before</option>
                      <option value="7">7 Days Before</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Auto-Remind Daily Run
                    </label>
                    <input
                      type="time"
                      value={settings.auto_remind_time || '09:00'}
                      onChange={(e) => setSettings({ ...settings, auto_remind_time: e.target.value })}
                      className={`w-full px-3 py-2 rounded-xl border text-xs font-mono focus:outline-none ${
                        isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#1c2128] border-white/10 text-white'
                      }`}
                    />
                  </div>
                </div>

                {/* Secondary Option: External Bot or Custom Webhook */}
                <details className="group">
                  <summary className="text-[11px] font-bold text-slate-500 dark:text-slate-400 cursor-pointer hover:text-slate-700 dark:hover:text-slate-200 transition">
                    ▶ Alternative: Third-Party Bot Key / Enterprise Gateway (CallMeBot / UltraMsg)
                  </summary>
                  <div className="mt-2 pt-2 border-t border-slate-200 dark:border-white/5 space-y-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        CallMeBot API Key
                      </label>
                      <input
                        type="text"
                        placeholder="Optional CallMeBot API Key"
                        value={settings.whatsapp_api_key}
                        onChange={(e) => setSettings({ ...settings, whatsapp_api_key: e.target.value })}
                        className={`w-full px-3 py-1.5 rounded-xl border font-mono text-[11px] focus:outline-none ${
                          isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-black/30 border-white/10 text-white'
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Webhook / Gateway POST URL
                      </label>
                      <input
                        type="text"
                        placeholder="https://api.ultramsg.com/... or custom webhook endpoint"
                        value={settings.whatsapp_gateway_url}
                        onChange={(e) => setSettings({ ...settings, whatsapp_gateway_url: e.target.value })}
                        className={`w-full px-3 py-1.5 rounded-xl border font-mono text-[11px] focus:outline-none ${
                          isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-black/30 border-white/10 text-white'
                        }`}
                      />
                    </div>
                  </div>
                </details>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 flex items-center justify-between border-t border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowAutoSetupModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/10 font-bold hover:bg-slate-100 dark:hover:bg-white/5 transition cursor-pointer text-xs"
                >
                  Close
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await handleSaveSettings();
                      handleTestWhatsApp();
                    }}
                    disabled={syncing}
                    className="px-4 py-2.5 rounded-xl font-black bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg shadow-emerald-500/25 transition cursor-pointer flex items-center gap-2 text-xs active:scale-98"
                  >
                    <Sparkles className="w-4 h-4 stroke-[2.5]" />
                    <span>Save &amp; Test Automated Dispatch</span>
                  </button>
                </div>
              </div>

              {/* Manual Backup Fallback Link */}
              {activeWhatsAppData?.whatsapp_url && (
                <div className="text-center pt-1 border-t border-slate-200/50 dark:border-white/5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAutoSetupModal(false);
                      setShowWhatsAppModal(true);
                    }}
                    className="text-[11px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 underline cursor-pointer"
                  >
                    Or open manual WhatsApp link as temporary fallback
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================================= */}
      {/* 4.5. MANAGE WHATSAPP REMINDER PHONE NUMBERS MODAL                         */}
      {/* ========================================================================= */}
      {showPhoneNumbersModal && typeof document !== 'undefined' && createPortal(
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fadeIn"
          onMouseDown={(e) => { mouseDownTargetRef.current = e.target; }}
          onClick={(e) => {
            if (mouseDownTargetRef.current === e.currentTarget) {
              setShowPhoneNumbersModal(false);
            }
          }}
        >
          <div 
            onClick={() => {
              if (showCountryDropdown) setShowCountryDropdown(false);
            }}
            className={`w-full max-w-lg rounded-2xl border p-5 shadow-2xl relative ${
              isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-white/15 text-white'
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10 mb-4">
              <div className="flex items-center gap-2.5">
                <span className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                  <Users className="w-5 h-5" />
                </span>
                <div>
                  <h4 className="text-sm font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    WhatsApp Reminder Recipients
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Manage all phone numbers receiving compliance &amp; bill alerts
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPhoneNumbersModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 text-slate-400 hover:text-slate-600 dark:hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Add New Phone Number Box with Country Switcher */}
              <div className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/20 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 text-xs">
                    <UserPlus className="w-4 h-4 text-emerald-500" />
                    <span>Add Phone Number</span>
                  </label>
                  <span className="text-[10px] text-slate-400">
                    Worldwide international format supported
                  </span>
                </div>

                <div className="flex gap-2">
                  <div className="relative flex-1 flex rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-black/30 focus-within:ring-2 focus-within:ring-emerald-500/50">
                    {/* Country Code Switcher Trigger */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setShowCountryDropdown(!showCountryDropdown)}
                        className="h-full px-2.5 py-2 flex items-center gap-1.5 border-r border-slate-200 dark:border-white/10 text-xs font-bold bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 transition cursor-pointer rounded-l-xl select-none"
                        title="Click to switch country dial code"
                      >
                        <span className="text-base leading-none">{selectedCountry.flag}</span>
                        <span className="font-mono text-slate-900 dark:text-white font-bold">{selectedCountry.dial_code}</span>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                      </button>

                      {/* Searchable Country Picker Dropdown */}
                      {showCountryDropdown && (
                        <div 
                          className="absolute left-0 top-full mt-1.5 w-72 max-h-72 bg-white dark:bg-[#1c2128] border border-slate-200 dark:border-white/15 rounded-xl shadow-2xl z-[10001] flex flex-col overflow-hidden animate-fadeIn"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {/* Search filter input */}
                          <div className="p-2 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-black/20">
                            <div className="relative">
                              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                              <input
                                type="text"
                                placeholder="Search country or dial code..."
                                value={countrySearchQuery}
                                onChange={(e) => setCountrySearchQuery(e.target.value)}
                                autoFocus
                                className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-black/40 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                              />
                            </div>
                          </div>

                          {/* List of Countries */}
                          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-white/5">
                            {filteredCountries.length === 0 ? (
                              <div className="p-4 text-center text-slate-400 text-xs">
                                No countries found matching "{countrySearchQuery}"
                              </div>
                            ) : (
                              filteredCountries.map((c) => (
                                <button
                                  key={`${c.code}-${c.dial_code}`}
                                  type="button"
                                  onClick={() => {
                                    setSelectedCountry(c);
                                    setShowCountryDropdown(false);
                                    setCountrySearchQuery('');
                                  }}
                                  className={`w-full px-3 py-2 flex items-center justify-between text-left text-xs transition cursor-pointer ${
                                    selectedCountry.code === c.code && selectedCountry.dial_code === c.dial_code
                                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold'
                                      : 'hover:bg-slate-100 dark:hover:bg-white/5 text-slate-800 dark:text-slate-200'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 truncate">
                                    <span className="text-base">{c.flag}</span>
                                    <span className="truncate">{c.name}</span>
                                  </div>
                                  <span className="font-mono font-bold text-[11px] text-slate-500 dark:text-slate-400 ml-2 shrink-0">
                                    {c.dial_code}
                                  </span>
                                </button>
                              ))
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Phone Number Input */}
                    <input
                      type="text"
                      placeholder={`Enter mobile number (e.g. 9848893422)`}
                      value={newPhoneInput}
                      onChange={(e) => setNewPhoneInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddPhoneNumber(newPhoneInput);
                          setNewPhoneInput('');
                        }
                      }}
                      className="w-full px-3 py-2 text-xs font-mono bg-transparent border-0 focus:outline-none text-slate-900 dark:text-white placeholder:text-slate-400"
                    />
                  </div>

                  {/* Add Button */}
                  <button
                    type="button"
                    onClick={() => {
                      handleAddPhoneNumber(newPhoneInput);
                      setNewPhoneInput('');
                    }}
                    disabled={!newPhoneInput.trim()}
                    className="px-4 py-2 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white shadow-xs transition flex items-center gap-1 cursor-pointer shrink-0 text-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>

                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  💡 Selected country: <strong className="font-mono text-emerald-600 dark:text-emerald-400">{selectedCountry.flag} {selectedCountry.name} ({selectedCountry.dial_code})</strong>. Click the country flag to switch to UAE (+971), Saudi Arabia (+966), Qatar (+974), UK (+44), USA (+1), etc.
                </p>
              </div>

              {/* Active Recipient Numbers List */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px]">
                    Active Recipients ({parsePhoneNumbersList(settings.developer_whatsapp).length})
                  </span>
                  <span className="text-[10px] text-slate-400">
                    All numbers receive automated compliance alerts
                  </span>
                </div>

                {parsePhoneNumbersList(settings.developer_whatsapp).length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-white/10 text-center text-slate-400 text-xs">
                    No phone numbers added yet. Add a number above to start receiving WhatsApp alerts.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {parsePhoneNumbersList(settings.developer_whatsapp).map((phoneNum, idx) => {
                      const cMeta = detectCountryFromPhone(phoneNum);
                      const formatted = formatInternationalPhone(phoneNum);
                      return (
                        <div
                          key={idx}
                          className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                            isLight 
                              ? 'bg-slate-50 border-slate-200 hover:border-emerald-500/30' 
                              : 'bg-black/20 border-white/10 hover:border-emerald-500/30'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-500 border border-emerald-500/25">
                              <Phone className="w-3.5 h-3.5" />
                            </span>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm">{cMeta?.flag || '📱'}</span>
                                <span className="font-mono font-bold text-xs text-slate-900 dark:text-white">
                                  {formatted}
                                </span>
                              </div>
                              <span className="text-[10px] text-emerald-600 dark:text-emerald-400">
                                {cMeta?.name ? `${cMeta.name} • ` : ''}Active WhatsApp Recipient #{idx + 1}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleTestWhatsApp(phoneNum)}
                              disabled={syncing}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 transition cursor-pointer flex items-center gap-1"
                              title={`Send test alert specifically to ${formatted}`}
                            >
                              <Share2 className="w-3 h-3" />
                              <span>Test</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemovePhoneNumber(phoneNum)}
                              className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition cursor-pointer"
                              title={`Remove ${formatted}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Delivery Info Banner */}
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-start gap-2 text-[11px] text-amber-700 dark:text-amber-300">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  The ERP system delivers reminders automatically for statutory deadlines (GST, TDS, PF, ESI), bank statements, and bill due dates to <strong>all</strong> active recipients listed above.
                </span>
              </div>

              {/* Footer Actions */}
              <div className="pt-3 flex items-center justify-between border-t border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => handleTestWhatsApp()}
                  disabled={syncing || parsePhoneNumbersList(settings.developer_whatsapp).length === 0}
                  className="px-3.5 py-2 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white shadow-xs transition flex items-center gap-1.5 cursor-pointer text-xs"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Test Send to All Numbers</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPhoneNumbersModal(false)}
                  className="px-4 py-2 rounded-xl font-bold border border-slate-300 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 transition cursor-pointer text-xs"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================================= */}
      {/* AUTOMATED REMINDER AUDIT LOGS MODAL                                       */}
      {/* ========================================================================= */}
      {showLogsModal && typeof document !== 'undefined' && createPortal(
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-fadeIn"
          onMouseDown={(e) => { mouseDownTargetRef.current = e.target; }}
          onClick={(e) => {
            if (mouseDownTargetRef.current === e.currentTarget) {
              setShowLogsModal(false);
            }
          }}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-2xl rounded-3xl border p-6 shadow-2xl relative overflow-hidden transition-all max-h-[85vh] flex flex-col ${
              isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-white/15 text-white'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10 mb-3">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-blue-500/10 text-blue-500 border border-blue-500/20">
                  <Clock className="w-4 h-4" />
                </span>
                <div>
                  <h4 className="text-sm font-black uppercase tracking-wider">
                    Automated Reminder Dispatch Logs
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Audit trail of all WhatsApp compliance alerts sent to {parsePhoneNumbersList(settings.developer_whatsapp).map(p => `+${p}`).join(', ') || 'configured recipients'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLogsModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 text-slate-400 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1 text-xs">
              {reminderLogs.length === 0 ? (
                <div className="p-8 text-center text-slate-400">
                  No automated reminder logs recorded yet.
                </div>
              ) : (
                reminderLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                          log.status === 'delivered'
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                            : log.status === 'failed'
                            ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                            : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                        }`}>
                          {log.status}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {log.reminder_type?.toUpperCase().replace('_', ' ')}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {log.sent_at}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 font-mono line-clamp-2">
                      {log.message}
                    </div>
                    {log.gateway_response && (
                      <div className="text-[10px] text-slate-400 font-mono bg-black/20 p-1.5 rounded">
                        Gateway Response: {log.gateway_response}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-white/10 flex justify-end">
              <button
                type="button"
                onClick={() => setShowLogsModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-white/10 font-bold hover:bg-slate-100 dark:hover:bg-white/5 transition text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================================= */}
      {/* 7. WHATSAPP DISPATCH READY MODAL                                          */}
      {/* ========================================================================= */}
      {shareEvent && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div role="dialog" aria-modal="true" aria-labelledby="share-payment-title"
            className={`w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border p-5 shadow-2xl ${isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-white/15 text-white'}`}>
            <div className="flex justify-between items-start border-b border-slate-500/20 pb-3">
              <div>
                <h3 id="share-payment-title" className="font-bold">{shareEvent.ids ? 'Share calendar events' : 'Share payment details'}</h3>
                <p className="text-xs text-slate-400 mt-1">{shareEvent.title}</p>
              </div>
              <button type="button" aria-label="Close" disabled={shareBusy} onClick={() => setShareEvent(null)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 py-4 text-sm">
              <label htmlFor="payment-share-recipient" className="block font-semibold">Recipient WhatsApp number</label>
              <input id="payment-share-recipient" type="tel" list="payment-share-contacts" value={shareRecipient}
                onChange={e => setShareRecipient(e.target.value)} disabled={shareBusy} placeholder="Select or enter a phone number"
                className="w-full rounded-lg border border-slate-500/30 bg-transparent p-2" />
              <datalist id="payment-share-contacts">
                {parsePhoneNumbersList(settings.developer_whatsapp).map(phone => <option key={phone} value={'+' + phone} />)}
              </datalist>
              {parsePhoneNumbersList(settings.developer_whatsapp).length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {parsePhoneNumbersList(settings.developer_whatsapp).map(phone => (
                    <button key={phone} type="button" disabled={shareBusy} onClick={() => setShareRecipient('+' + phone)}
                      className={`rounded-lg border px-2 py-1 text-xs ${validSharePhone && sharePhone === phone ? 'border-emerald-500 text-emerald-500' : 'border-slate-500/30'}`}>
                      +{phone}
                    </button>
                  ))}
                </div>
              )}
              <div className="max-h-64 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-slate-500/25 p-3 text-xs leading-relaxed">
                {sharePreview || (shareError ? 'Preview unavailable' : 'Loading payment details…')}
              </div>
              {shareError && <p role="alert" className="text-xs text-rose-500">{shareError}</p>}
              <div className="text-xs text-slate-400">Sending from the configured company WhatsApp gateway.</div>
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-500/20 pt-3">
              <button type="button" disabled={!sharePreview || shareBusy} onClick={async () => {
                try {
                  await navigator.clipboard.writeText(sharePreview);
                  window.showGlobalToast?.('Payment details copied.');
                } catch { setShareError('Could not copy the message. Select the preview text to copy it manually.'); }
              }} className="mr-auto rounded-lg border border-slate-500/30 px-3 py-2 text-xs font-bold disabled:opacity-40">Copy message</button>
              <button type="button" disabled={shareBusy} onClick={() => setShareEvent(null)} className="px-3 py-2 text-xs font-bold">Cancel</button>
              <button type="button" disabled={!sharePreview || !validSharePhone || shareBusy} onClick={confirmShareEvent}
                className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">
                {shareBusy ? 'Sending…' : 'Confirm & Send'}
              </button>
            </div>
          </div>
        </div>, document.body
      )}
      {showWhatsAppModal && activeWhatsAppData && typeof document !== 'undefined' && createPortal(
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fadeIn"
          onMouseDown={(e) => { mouseDownTargetRef.current = e.target; }}
          onClick={(e) => {
            if (mouseDownTargetRef.current === e.currentTarget) {
              setShowWhatsAppModal(false);
            }
          }}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-2xl border p-5 shadow-2xl ${
            isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-white/15 text-white'
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10 mb-4">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                  <Share2 className="w-5 h-5" />
                </span>
                <div>
                  <h4 className="text-sm font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    WhatsApp Compliance Alert Ready
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {activeWhatsAppData.targetPhones?.length > 1
                      ? `Recipients (${activeWhatsAppData.targetPhones.length}): ${activeWhatsAppData.targetPhones.map(p => `+${p}`).join(', ')}`
                      : `Recipient: +${activeWhatsAppData.cleanPhone}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowWhatsAppModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 text-slate-400 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-100 dark:bg-black/30 border border-slate-200 dark:border-white/10 font-mono text-[11px] whitespace-pre-wrap text-slate-800 dark:text-slate-200 max-h-40 overflow-y-auto">
                {activeWhatsAppData.whatsapp_message}
              </div>

              {/* Multi-recipient delivery breakdown */}
              {activeWhatsAppData.results && activeWhatsAppData.results.length > 0 && (
                <div className="space-y-1.5 p-2.5 rounded-xl bg-black/10 dark:bg-black/30 border border-slate-200 dark:border-white/10">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <span>Recipients Status</span>
                    <span>{activeWhatsAppData.results.filter(r => r.automated?.automated).length} / {activeWhatsAppData.results.length} Delivered</span>
                  </div>
                  <div className="space-y-1 max-h-32 overflow-y-auto pr-0.5">
                    {activeWhatsAppData.results.map((res, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs p-1.5 rounded-lg bg-black/15">
                        <span className="font-mono font-bold text-[11px]">+{res.phone}</span>
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            res.automated?.automated 
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                              : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          }`}>
                            {res.automated?.automated ? 'Delivered' : (res.automated?.error || 'Ready')}
                          </span>
                          <a
                            href={`https://api.whatsapp.com/send?phone=${res.phone}&text=${encodeURIComponent(activeWhatsAppData.whatsapp_message || '')}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[10px] text-emerald-500 hover:underline px-1 font-bold"
                          >
                            Open ↗
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeWhatsAppData.automated?.automated ? (
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Delivered automatically via WhatsApp Gateway API!</span>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Click the button below to dispatch this message directly via WhatsApp Web or your WhatsApp mobile app:
                </p>
              )}

              <div className="pt-2 flex flex-col gap-2">
                {activeWhatsAppData.whatsapp_url && (
                  <a
                    href={activeWhatsAppData.whatsapp_url}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-2.5 rounded-xl font-black bg-emerald-600 hover:bg-emerald-500 text-white shadow-md transition flex items-center justify-center gap-2 text-center"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Open in WhatsApp &amp; Send</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(activeWhatsAppData.whatsapp_message);
                    setCopiedWhatsApp(true);
                    setTimeout(() => setCopiedWhatsApp(false), 2500);
                    if (window.showGlobalToast) window.showGlobalToast('Copied WhatsApp message text to clipboard!');
                  }}
                  className="w-full py-2.5 rounded-xl font-bold border border-slate-300 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedWhatsApp ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-500" />
                      <span className="text-emerald-500 font-bold">Copied to Clipboard!</span>
                    </>
                  ) : (
                    <span>Copy Message Text</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowWhatsAppModal(false);
                    setShowAutoSetupModal(true);
                  }}
                  className="w-full py-2 rounded-xl font-bold bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/25 transition flex items-center justify-center gap-1.5 cursor-pointer text-xs"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Configure 100% Automated System Dispatch</span>
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================================= */}
      {/* 8. LUXURY PAYMENT SETTLEMENT & MARK PAID MODAL                           */}
      {/* ========================================================================= */}
      {settlingEvent && typeof document !== 'undefined' && createPortal(
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-fadeIn"
          onMouseDown={(e) => { mouseDownTargetRef.current = e.target; }}
          onClick={(e) => {
            if (mouseDownTargetRef.current === e.currentTarget) {
              setSettlingEvent(null);
            }
          }}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg rounded-3xl border p-6 shadow-2xl relative overflow-hidden transition-all ${
              isLight ? 'bg-white border-slate-200 text-slate-900 shadow-slate-300/50' : 'bg-[#161b22] border-white/15 text-white shadow-black/80'
            }`}
          >
            {/* Top Emerald Accent Ambient Glow */}
            <div className="absolute -top-16 -right-16 w-44 h-44 rounded-full blur-2xl pointer-events-none bg-emerald-500/15" />
            <div className="absolute -bottom-16 -left-16 w-44 h-44 rounded-full blur-2xl pointer-events-none bg-amber-500/10" />

            {/* Header */}
            <div className="relative z-10 flex items-center justify-between pb-4 border-b border-slate-200 dark:border-white/10 mb-5">
              <div className="flex items-center gap-3">
                <span className="p-2.5 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25">
                  <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
                </span>
                <div>
                  <h4 className="text-base font-black tracking-tight text-slate-900 dark:text-white">
                    Settle Bill &amp; Mark as Paid
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Record payment voucher reference for audit trail &amp; compliance ledger
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSettlingEvent(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 text-slate-400 hover:text-slate-600 dark:hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Event Summary Card */}
            <div className="relative z-10 p-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 mb-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                    {settlingEvent.event_category?.replace('_', ' ') || 'Statutory Compliance'}
                  </span>
                  <h5 className="font-bold text-sm text-slate-900 dark:text-white mt-1">
                    {settlingEvent.title}
                  </h5>
                </div>
                {Number(settlingEvent.amount) > 0 && (
                  <div className="text-right shrink-0">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Bill Amount</span>
                    <span className="text-base font-black text-emerald-600 dark:text-emerald-400 font-mono">
                      ₹ {Number(settlingEvent.amount).toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/60 dark:border-white/5">
                <span className="flex items-center gap-1">
                  <CalendarDays className="w-3.5 h-3.5 text-amber-500" />
                  Due: <strong className="text-slate-700 dark:text-slate-200">{settlingEvent.event_date}</strong>
                </span>
                {settlingEvent.due_time && (
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    Cutoff: {settlingEvent.due_time}
                  </span>
                )}
              </div>
            </div>

            {/* Settlement Form */}
            <form onSubmit={handleConfirmSettlement} className="relative z-10 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Payment Reference / Receipt No. / UTR *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. ONLINE-TRANSFER, UTR-982312, Challan-8831"
                  value={settleForm.paid_ref}
                  onChange={(e) => setSettleForm({ ...settleForm, paid_ref: e.target.value })}
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/50 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-black/30 border-white/10 text-white'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                    Payment Mode
                  </label>
                  <select
                    value={settleForm.payment_mode}
                    onChange={(e) => setSettleForm({ ...settleForm, payment_mode: e.target.value })}
                    className={`w-full px-3 py-2.5 rounded-xl border focus:outline-none text-xs ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#1c2128] border-white/10 text-white'
                    }`}
                  >
                    <option value="Bank Transfer / NEFT / RTGS">Bank Transfer / NEFT / RTGS</option>
                    <option value="UPI / GPay / PhonePe">UPI / GPay / PhonePe</option>
                    <option value="Net Banking / Direct Portal">Net Banking / Direct Portal</option>
                    <option value="Company Debit / Credit Card">Company Debit / Credit Card</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Cash / Petty Cash">Cash / Petty Cash</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                    Settlement Date
                  </label>
                  <input
                    type="date"
                    required
                    value={settleForm.settled_date}
                    onChange={(e) => setSettleForm({ ...settleForm, settled_date: e.target.value })}
                    className={`w-full px-3 py-2.5 rounded-xl border font-mono text-xs focus:outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-black/30 border-white/10 text-white'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Audit Notes / Remarks (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Paid via HDFC Current A/C, GSTIN Challan verified"
                  value={settleForm.notes}
                  onChange={(e) => setSettleForm({ ...settleForm, notes: e.target.value })}
                  className={`w-full px-3.5 py-2 rounded-xl border text-xs focus:outline-none ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-black/30 border-white/10 text-white'
                  }`}
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-200 dark:border-white/10 mt-2">
                <button
                  type="button"
                  onClick={() => setSettlingEvent(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/10 font-bold hover:bg-slate-100 dark:hover:bg-white/5 transition cursor-pointer text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl font-black bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg shadow-emerald-500/25 transition cursor-pointer flex items-center gap-2 text-xs active:scale-98"
                >
                  <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                  <span>Confirm Settlement &amp; Mark Paid</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
