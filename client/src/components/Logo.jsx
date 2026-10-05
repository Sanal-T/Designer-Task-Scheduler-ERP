import React from 'react';

/**
 * DesignerTaskHub Official Brand Logo
 * 
 * Symbolism:
 * - Architectural Stem: Foundation, schedule milestones, and timeline cadence.
 * - Fluid 'D' Arc: Design creativity, signage vector curves, and spatial harmony.
 * - Dynamic Checkmark & Stylus: Task velocity, precision craftsmanship, and completion.
 * - Central Nexus Node: The operational hub synchronizing Director, Managers, and Designers.
 */
export default function Logo({ 
  size = 40, 
  variant = 'badge', // 'badge' | 'mark'
  showText = false,
  className = '',
  textClassName = '',
  isLight = false,
  title = 'DesignerTaskHub'
}) {
  const isBadge = variant === 'badge';

  const markSvg = (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 100 100" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 transition-transform duration-200 group-hover:scale-105 ${className}`}
      title={title}
    >
      <defs>
        {/* Background Gradient */}
        <linearGradient id="dth-bg-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1E3A8A" />
          <stop offset="35%" stopColor="#2563EB" />
          <stop offset="75%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>

        {/* Glossy Rim Highlight */}
        <linearGradient id="dth-rim-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.5" />
          <stop offset="40%" stopColor="#93C5FD" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#C084FC" stopOpacity="0.35" />
        </linearGradient>

        {/* Outer 'D' Arc Gradient */}
        <linearGradient id="dth-arc-grad" x1="25%" y1="15%" x2="85%" y2="85%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="50%" stopColor="#BAE6FD" />
          <stop offset="100%" stopColor="#818CF8" />
        </linearGradient>

        {/* Task Checkmark & Vector Stylus Gradient */}
        <linearGradient id="dth-check-grad" x1="20%" y1="70%" x2="90%" y2="30%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="45%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>

        {/* Shadow Filter for Depth */}
        <filter id="dth-drop-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2.5" floodColor="#0F172A" floodOpacity="0.4" />
        </filter>

        {/* Glowing Node Filter */}
        <filter id="dth-node-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#38BDF8" floodOpacity="0.8" />
        </filter>
      </defs>

      {/* Badge Squircle Frame */}
      {isBadge && (
        <>
          <rect x="3" y="3" width="94" height="94" rx="24" fill="url(#dth-bg-grad)" />
          <rect x="4.5" y="4.5" width="91" height="91" rx="22.5" stroke="url(#dth-rim-grad)" strokeWidth="1.5" />
          <path d="M 22 8 Q 50 14 78 8" stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}

      {/* Central Emblem */}
      <g filter={isBadge ? "url(#dth-drop-shadow)" : undefined}>
        {/* Left Vertical Pillar (Task Timeline & Architectural Cadence) */}
        <rect 
          x={isBadge ? "23" : "20"} 
          y={isBadge ? "24" : "20"} 
          width="11" 
          height={isBadge ? "52" : "60"} 
          rx="5.5" 
          fill={isBadge ? "#FFFFFF" : "url(#dth-bg-grad)"} 
        />

        {/* Task Milestone Ticks on Stem */}
        {isBadge && (
          <>
            <line x1="34" y1="36" x2="30" y2="36" stroke="#93C5FD" strokeWidth="2" strokeLinecap="round" />
            <line x1="34" y1="50" x2="27.5" y2="50" stroke="#93C5FD" strokeWidth="2" strokeLinecap="round" />
            <line x1="34" y1="64" x2="30" y2="64" stroke="#93C5FD" strokeWidth="2" strokeLinecap="round" />
          </>
        )}

        {/* Sweeping Outer 'D' Arc (Design Loop & Spatial Flow) */}
        <path 
          d={isBadge 
            ? "M 29 28.5 H 53 C 68 28.5 77 37.5 77 50 C 77 62.5 68 71.5 53 71.5 H 29" 
            : "M 26 25 H 53 C 71 25 81 35 81 50 C 81 65 71 75 53 75 H 26"
          }
          stroke={isBadge ? "url(#dth-arc-grad)" : "url(#dth-bg-grad)"}
          strokeWidth={isBadge ? "9" : "10"}
          strokeLinecap="round" 
        />

        {/* Dynamic Task Checkmark & Vector Stylus (Execution, Speed, Completion) */}
        <path 
          d={isBadge 
            ? "M 38 52 L 49 63 L 74 38" 
            : "M 35 52 L 48 65 L 77 36"
          }
          stroke={isBadge ? "url(#dth-check-grad)" : "url(#dth-check-grad)"}
          strokeWidth={isBadge ? "8.5" : "9.5"}
          strokeLinecap="round" 
          strokeLinejoin="round" 
        />

        {/* Anchor Point Elbow Node */}
        <circle cx={isBadge ? "49" : "48"} cy={isBadge ? "63" : "65"} r="2.5" fill="#FFFFFF" />

        {/* Apex Focus Node with Glowing Radiance */}
        <circle 
          cx={isBadge ? "74" : "77"} 
          cy={isBadge ? "38" : "36"} 
          r="5" 
          fill="#38BDF8" 
          opacity="0.4" 
          filter={isBadge ? "url(#dth-node-glow)" : undefined} 
        />
        <circle cx={isBadge ? "74" : "77"} cy={isBadge ? "38" : "36"} r="3.5" fill="#FFFFFF" />
        <circle cx={isBadge ? "74" : "77"} cy={isBadge ? "38" : "36"} r="1.5" fill="#0284C7" />
      </g>
    </svg>
  );

  if (!showText) {
    return markSvg;
  }

  return (
    <div className={`flex items-center space-x-3 group ${className}`}>
      {markSvg}
      <div className="flex items-center">
        <h1 className={`font-heading font-black tracking-tight text-lg ${textClassName || (isLight ? 'text-slate-900' : 'text-[#e6edf3]')}`}>
          Designer<span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-500 dark:from-blue-400 dark:to-indigo-400">TaskHub</span>
        </h1>
      </div>
    </div>
  );
}
