import React from 'react';
import { Bell, BellOff, CheckCircle2, AlertTriangle, Clock, ArrowRight, X, ExternalLink, Truck } from 'lucide-react';

export default function NotificationBannerPopup({
  notification,
  onDismiss,
  onClick,
  theme = 'dark'
}) {
  if (!notification) return null;

  const isLight = theme === 'light';
  const {
    id,
    title,
    subtitle,
    message,
    time = 'Just now',
    type = 'new_task', // 'new_task' | 'delegation' | 'midday' | 'deadline'
    priority = 'medium',
    assignerName,
    urgent = false
  } = notification;

  const typeConfig = {
    new_task: {
      badge: 'New Task Assigned',
      badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
      icon: Bell,
      iconBg: 'bg-amber-500/20 text-amber-500 border-amber-500/30'
    },
    delegation: {
      badge: 'Task Delegated to You',
      badgeClass: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30',
      icon: ArrowRight,
      iconBg: 'bg-blue-500/20 text-blue-500 border-blue-500/30'
    },
    midday: {
      badge: 'Urgent Mid-Day Push',
      badgeClass: 'bg-rose-500/20 text-rose-600 dark:text-rose-400 border-rose-500/40 animate-pulse',
      icon: AlertTriangle,
      iconBg: 'bg-rose-500/20 text-rose-500 border-rose-500/40'
    },
    deadline: {
      badge: 'Deadline Approaching',
      badgeClass: 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30',
      icon: Clock,
      iconBg: 'bg-orange-500/20 text-orange-500 border-orange-500/30'
    },
    trip_scheduled: {
      badge: 'Trip Scheduled / Dispatched',
      badgeClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 font-black',
      icon: Truck,
      iconBg: 'bg-emerald-500/20 text-emerald-500 border-emerald-500/30'
    }
  };

  const currentType = typeConfig[type] || typeConfig.new_task;
  const IconComponent = currentType.icon;

  return (
    <div
      onClick={onClick}
      role="alert"
      className={`fixed top-5 right-5 z-[99999] max-w-sm sm:max-w-md w-full p-4 rounded-3xl border shadow-2xl backdrop-blur-xl transition-all duration-300 animate-slide-in-down cursor-pointer group hover:scale-[1.02] ${
        isLight
          ? 'bg-white/95 border-amber-200/90 text-slate-900 shadow-amber-500/15'
          : 'bg-[#161b22]/95 border-amber-500/30 text-[#e6edf3] shadow-2xl shadow-black/60'
      } ${urgent ? 'ring-2 ring-rose-500/50' : 'ring-1 ring-amber-500/20'}`}
    >
      <div className="flex items-start gap-3.5">
        {/* Animated Pop-up Badge Icon */}
        <div className={`p-2.5 rounded-2xl border shrink-0 relative ${currentType.iconBg}`}>
          <IconComponent className="w-5 h-5 animate-bounce" />
          <span className="absolute -top-1 -right-1 flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span>
          </span>
        </div>

        {/* Content Body */}
        <div className="flex-1 min-w-0 pr-1">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider border ${currentType.badgeClass}`}>
              {currentType.badge}
            </span>
            <span className="text-[10px] text-slate-400 font-mono shrink-0">
              {time}
            </span>
          </div>

          <h4 className="text-sm font-black leading-snug truncate group-hover:text-amber-500 transition-colors">
            {title}
          </h4>

          {subtitle && (
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {subtitle}
            </p>
          )}

          {message && (
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-1 line-clamp-2 leading-relaxed">
              {message}
            </p>
          )}

          {notification.whatsappUrl && (
            <div className="mt-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-800/80 flex items-center justify-between">
              <a
                href={notification.whatsappUrl}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[11px] shadow-sm transition-all cursor-pointer"
              >
                <span>📲 Open WhatsApp Dispatch</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                Driver Notice Ready
              </span>
            </div>
          )}

          {assignerName && (
            <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/80 flex items-center justify-between text-[11px]">
              <span className="text-slate-500 dark:text-slate-400">
                Assigned by: <strong className="text-slate-800 dark:text-slate-200">{assignerName}</strong>
              </span>
              <span className="text-amber-600 dark:text-amber-400 font-bold inline-flex items-center gap-1 group-hover:underline">
                <span>View Task</span>
                <ExternalLink className="w-3 h-3" />
              </span>
            </div>
          )}
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDismiss();
          }}
          className="p-1 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
          title="Dismiss notification"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
