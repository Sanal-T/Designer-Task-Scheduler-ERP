import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  MessageSquare,
  ExternalLink,
  Copy,
  Check,
  X,
  Truck,
  User,
  MapPin,
  Calendar,
  Clock,
  ShieldCheck,
  Phone
} from 'lucide-react';

export default function WhatsAppDispatchModal({
  trip,
  onClose,
  isLight = false
}) {
  const [copied, setCopied] = useState(false);
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!trip) return null;

  // Format trip text according to updated concise company standards
  const buildMessage = () => {
    const driverName = trip.driver_name || 'Driver';
    const vehicle = `${trip.vehicle_name || 'Company Vehicle'} [${trip.vehicle_reg_no || 'N/A'}]`;
    const clientPurpose = trip.client_name 
      ? `${trip.purpose || 'Material Transport'} (${trip.client_name})`
      : (trip.purpose || 'Material Logistics');
    const startingPoint = trip.pickup_location || 'Inter Ext Pvt. Ltd. Office, Thodupuzha';
    const drop = trip.drop_location || trip.client_name || 'Client Site';
    const tripDate = trip.trip_date || 'Today';
    const startTime = trip.start_time || 'Immediate / As Scheduled';
    const expectedReturn = trip.expected_return || 'Same Day';
    const dispatchedBy = trip.allocated_by_name || 'Ajeesh Vijayan';
    const supervisedBy = trip.supervised_by_name || '';

    let msg = `🚚 *NEW TRIP SCHEDULED*\n\n`;
    msg += `Hello *${driverName}*, a new company trip has been allocated to you.\n\n`;
    msg += `🏢 *Client / Purpose:* ${clientPurpose}\n`;
    msg += `🚗 *Vehicle:* ${vehicle}\n`;
    msg += `📍 *Starting Point:* ${startingPoint}\n`;
    msg += `🏁 *Destination:* ${drop}\n`;
    msg += `📅 *Date:* ${tripDate}\n`;
    msg += `⏰ *Reporting Time:* ${startTime}\n`;
    msg += `⏳ *Expected Return:* ${expectedReturn}\n`;
    if (trip.notes && trip.notes.trim()) {
      msg += `📝 *Notes:* ${trip.notes.trim()}\n`;
    }
    msg += `👤 *Dispatched By:* ${dispatchedBy}\n`;
    if (supervisedBy && supervisedBy.trim()) {
      msg += `👔 *Under the Supervision of:* ${supervisedBy.trim()}\n`;
    }
    msg += `\n_Please check vehicle documents and confirm your dispatch in the system._`;
    return msg;
  };

  const cleanPhone = () => {
    if (trip.clean_driver_phone) return trip.clean_driver_phone;
    const raw = trip.driver_phone || '';
    const first = String(raw).split(/[,/|]/)[0].trim();
    const digits = first.replace(/\D/g, '');
    if (digits.length === 10) return `91${digits}`;
    if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
    return digits;
  };

  const messageText = buildMessage();
  const phone = cleanPhone();
  const whatsappUrl = phone ? `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(messageText)}` : '';

  const handleCopy = () => {
    navigator.clipboard.writeText(messageText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenWhatsApp = async () => {
    if (!whatsappUrl) return;
    setIsSending(true);

    try {
      // Trigger backend logging
      if (trip.id) {
        fetch(`/api/sourcing/allocations/${trip.id}/whatsapp`, { method: 'POST' }).catch(() => {});
      }
    } finally {
      setIsSending(false);
      window.open(whatsappUrl, '_blank');
    }
  };

  return typeof document !== 'undefined' ? createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5 md:p-6 modal-backdrop-overlay animate-backdrop-fade overscroll-contain modal-scroll-lock"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900 shadow-slate-900/20'
            : 'bg-[#161b22] border-[#30363d] text-white shadow-black/80'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold shadow-xs">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="font-heading font-black text-base">
                  Trip Dispatch & WhatsApp Notification
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  Ready
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                Send trip dispatch notice directly to driver's WhatsApp chat.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* In-System Notification Banner Indicator */}
          <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-start space-x-3">
            <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
            <div className="text-xs">
              <div className="font-bold text-emerald-700 dark:text-emerald-300">
                In-System Notification Dispatched
              </div>
              <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                The driver has received an instant in-app pop-up alert, desktop push, and audio chime on their workstation dashboard.
              </p>
            </div>
          </div>

          {/* Trip Summary Chip */}
          <div className={`p-3.5 rounded-2xl border text-xs space-y-2 ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
          }`}>
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-400">Driver:</span>
              <div className="flex items-center space-x-1.5 font-extrabold text-slate-800 dark:text-slate-200">
                <User className="w-3.5 h-3.5 text-blue-500" />
                <span>{trip.driver_name}</span>
                {trip.driver_phone && (
                  <span className="font-mono text-[11px] text-slate-400">({trip.driver_phone})</span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-400">Vehicle:</span>
              <div className="flex items-center space-x-1.5 font-extrabold text-slate-800 dark:text-slate-200">
                <Truck className="w-3.5 h-3.5 text-amber-500" />
                <span>{trip.vehicle_name}</span>
                <span className="font-mono text-[11px] text-amber-500">[{trip.vehicle_reg_no}]</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-400">Destination:</span>
              <div className="flex items-center space-x-1.5 font-bold text-slate-800 dark:text-slate-200 truncate">
                <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span className="truncate">{trip.drop_location || trip.client_name || 'Client Site'}</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-400">Scheduled Time:</span>
              <div className="flex items-center space-x-1.5 font-semibold text-slate-700 dark:text-slate-300">
                <Calendar className="w-3 h-3 text-slate-400" />
                <span>{trip.trip_date}</span>
                {trip.start_time && (
                  <>
                    <span>•</span>
                    <Clock className="w-3 h-3 text-slate-400" />
                    <span>{trip.start_time}</span>
                  </>
                )}
              </div>
            </div>

            {trip.supervised_by_name && (
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-400">Under Supervision of:</span>
                <span className="font-bold text-amber-600 dark:text-amber-400 truncate max-w-[200px]">
                  {trip.supervised_by_name}
                </span>
              </div>
            )}
          </div>

          {/* WhatsApp Message Bubble Preview */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-400 flex items-center space-x-1.5">
                <span>WhatsApp Dispatch Preview</span>
              </label>
              <button
                type="button"
                onClick={handleCopy}
                className="text-[11px] font-bold text-slate-400 hover:text-emerald-500 flex items-center space-x-1 cursor-pointer transition"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-500" />
                    <span className="text-emerald-500 font-extrabold">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy Text</span>
                  </>
                )}
              </button>
            </div>

            <div className={`p-4 rounded-2xl border font-mono text-[11px] leading-relaxed whitespace-pre-wrap select-all relative ${
              isLight
                ? 'bg-[#e5ddd5]/30 border-emerald-200 text-slate-800'
                : 'bg-[#0d1418] border-emerald-900/50 text-emerald-100'
            }`}>
              {messageText}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-500 cursor-pointer transition"
          >
            Close
          </button>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={handleCopy}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold flex items-center space-x-1.5 cursor-pointer transition text-slate-700 dark:text-slate-300"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            {whatsappUrl ? (
              <button
                type="button"
                onClick={handleOpenWhatsApp}
                disabled={isSending}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center space-x-2 shadow-md hover:shadow-emerald-500/20 cursor-pointer transition active:scale-95"
              >
                <MessageSquare className="w-4 h-4 fill-white" />
                <span>Send WhatsApp Notice 📲</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            ) : (
              <span className="text-xs text-rose-500 font-bold">
                Driver phone number missing
              </span>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  ) : null;
}
