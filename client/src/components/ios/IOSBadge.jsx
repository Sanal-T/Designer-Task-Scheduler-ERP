import React from 'react';

/**
 * IOSBadge - Translucent Apple iOS Status Pill
 * Clean, soft-colored pill badge with fine specular border and smooth typography.
 */
export default function IOSBadge({
  children,
  variant = 'amber', // 'amber' | 'emerald' | 'blue' | 'purple' | 'rose' | 'slate'
  size = 'sm', // 'xs' | 'sm' | 'md'
  icon: Icon,
  className = '',
  ...props
}) {
  const variantStyles = {
    amber: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
    emerald: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    blue: 'bg-blue-500/12 text-blue-700 dark:text-blue-300 border-blue-500/25',
    purple: 'bg-purple-500/12 text-purple-700 dark:text-purple-300 border-purple-500/25',
    rose: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25',
    slate: 'bg-slate-500/12 text-slate-700 dark:text-slate-300 border-slate-500/20',
  };

  const sizeStyles = {
    xs: 'text-[9px] px-2 py-0.5 space-x-1',
    sm: 'text-[11px] px-2.5 py-0.5 space-x-1.5',
    md: 'text-xs px-3 py-1 space-x-2',
  };

  return (
    <span
      className={`inline-flex items-center font-bold tracking-tight rounded-full border backdrop-blur-md select-none transition-all duration-200 ${
        variantStyles[variant] || variantStyles.amber
      } ${sizeStyles[size] || sizeStyles.sm} ${className}`}
      {...props}
    >
      {Icon && <Icon className="w-3 h-3 shrink-0" />}
      <span>{children}</span>
    </span>
  );
}
