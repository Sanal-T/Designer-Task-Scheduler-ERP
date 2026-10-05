import React, { useId } from 'react';

/**
 * DesignerTaskHub Official Brand Logo (Backgroundless & Animated Edition)
 * 
 * Symbolism:
 * - Architectural Stem: Foundation, schedule milestones, and timeline cadence.
 * - Fluid 'D' Arc: Design creativity, signage vector curves, and spatial harmony.
 * - Dynamic Checkmark & Stylus: Task velocity, precision craftsmanship, and completion.
 * - Central Nexus Node: The operational hub synchronizing Director, Managers, and Designers.
 */
export default function Logo({ 
  size = 40, 
  variant = 'mark', // 'mark' (backgroundless default) | 'badge' (contained tile)
  animated = false,
  showText = false,
  className = '',
  textClassName = '',
  isLight = false,
  title = 'DesignerTaskHub'
}) {
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const isBadge = variant === 'badge';

  const markSvg = (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 100 100" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 transition-transform duration-200 select-none ${animated ? 'dth-logo-animated' : 'group-hover:scale-105'} ${className}`}
      title={title}
    >
      <defs>
        {/* Style definitions for stroke-drawing animation when animated=true */}
        {animated && (
          <style>{`
            @keyframes dthDrawStem_${id} {
              0% { stroke-dashoffset: 60; opacity: 0; }
              30% { opacity: 1; }
              100% { stroke-dashoffset: 0; opacity: 1; }
            }
            @keyframes dthDrawArc_${id} {
              0% { stroke-dashoffset: 180; opacity: 0; }
              20% { opacity: 1; }
              100% { stroke-dashoffset: 0; opacity: 1; }
            }
            @keyframes dthDrawCheck_${id} {
              0% { stroke-dashoffset: 70; opacity: 0; }
              40% { opacity: 1; }
              100% { stroke-dashoffset: 0; opacity: 1; }
            }
            @keyframes dthPopNode_${id} {
              0% { transform: scale(0); opacity: 0; }
              70% { transform: scale(1.35); opacity: 1; }
              100% { transform: scale(1); opacity: 1; }
            }
            @keyframes dthBeaconPulse_${id} {
              0%, 100% { opacity: 0.4; transform: scale(1); }
              50% { opacity: 0.95; transform: scale(1.3); }
            }
            @keyframes dthFadeTicks_${id} {
              0% { opacity: 0; transform: scale(0.8); }
              100% { opacity: 1; transform: scale(1); }
            }
            .dth-stem-${id} {
              stroke-dasharray: 60;
              stroke-dashoffset: 60;
              animation: dthDrawStem_${id} 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards;
            }
            .dth-arc-${id} {
              stroke-dasharray: 180;
              stroke-dashoffset: 180;
              animation: dthDrawArc_${id} 1s cubic-bezier(0.16, 1, 0.3, 1) 0.15s forwards;
            }
            .dth-check-${id} {
              stroke-dasharray: 70;
              stroke-dashoffset: 70;
              animation: dthDrawCheck_${id} 0.75s cubic-bezier(0.16, 1, 0.3, 1) 0.45s forwards;
            }
            .dth-ticks-${id} {
              opacity: 0;
              transform-origin: 24px 50px;
              animation: dthFadeTicks_${id} 0.4s ease-out 0.35s forwards;
            }
            .dth-node-${id} {
              opacity: 0;
              transform-origin: 76px 34px;
              animation: dthPopNode_${id} 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) 0.75s forwards;
            }
            .dth-beacon-${id} {
              transform-origin: 76px 34px;
              animation: dthBeaconPulse_${id} 2.2s ease-in-out infinite 1.1s;
            }
          `}</style>
        )}

        {/* Stem Gradient */}
        <linearGradient id={`dth-stem-${id}`} x1="20" y1="20" x2="20" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="45%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#4F46E5" />
        </linearGradient>

        {/* Outer 'D' Arc Gradient */}
        <linearGradient id={`dth-arc-${id}`} x1="25" y1="20" x2="85" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="45%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>

        {/* Dynamic Task Checkmark Gradient */}
        <linearGradient id={`dth-check-${id}`} x1="30" y1="65" x2="80" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00F2FE" />
          <stop offset="45%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>

        {/* Ambient Luminescent Drop Shadow for Backgroundless Float */}
        <filter id={`dth-glow-${id}`} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="3" stdDeviation="5" floodColor="#2563EB" floodOpacity={isLight ? 0.25 : 0.4} />
          <feDropShadow dx="0" dy="1" stdDeviation="2" floodColor="#00F2FE" floodOpacity={isLight ? 0.15 : 0.25} />
        </filter>

        {/* Badge Background Gradients (Only used if variant='badge') */}
        {isBadge && (
          <>
            <linearGradient id={`dth-bg-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1E3A8A" />
              <stop offset="35%" stopColor="#2563EB" />
              <stop offset="75%" stopColor="#4F46E5" />
              <stop offset="100%" stopColor="#7C3AED" />
            </linearGradient>
            <linearGradient id={`dth-rim-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.5" />
              <stop offset="40%" stopColor="#93C5FD" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#C084FC" stopOpacity="0.35" />
            </linearGradient>
          </>
        )}
      </defs>

      {/* Optional Badge Squircle Frame */}
      {isBadge && (
        <>
          <rect x="3" y="3" width="94" height="94" rx="24" fill={`url(#dth-bg-${id})`} />
          <rect x="4.5" y="4.5" width="91" height="91" rx="22.5" stroke={`url(#dth-rim-${id})`} strokeWidth="1.5" />
          <path d="M 22 8 Q 50 14 78 8" stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}

      {/* Main Vector Emblem (Backgroundless floating geometry) */}
      <g filter={`url(#dth-glow-${id})`}>
        {/* 1. Left Vertical Pillar (Schedule Cadence & Architecture) */}
        <path 
          className={animated ? `dth-stem-${id}` : ''}
          d="M 24 24 V 76" 
          stroke={isBadge ? '#FFFFFF' : `url(#dth-stem-${id})`}
          strokeWidth="11" 
          strokeLinecap="round" 
        />

        {/* Calibration / Task Milestone Ticks on Stem */}
        <g className={animated ? `dth-ticks-${id}` : ''}>
          <line x1="29.5" y1="37" x2="34" y2="37" stroke={isBadge ? '#93C5FD' : '#38BDF8'} strokeWidth="2.5" strokeLinecap="round" />
          <line x1="29.5" y1="50" x2="36" y2="50" stroke={isBadge ? '#93C5FD' : '#38BDF8'} strokeWidth="2.5" strokeLinecap="round" />
          <line x1="29.5" y1="63" x2="34" y2="63" stroke={isBadge ? '#93C5FD' : '#38BDF8'} strokeWidth="2.5" strokeLinecap="round" />
        </g>

        {/* 2. Sweeping Outer 'D' Arc (Design Loop & Spatial Flow) */}
        <path 
          className={animated ? `dth-arc-${id}` : ''}
          d="M 28 24 H 54 C 72 24 82 35 82 50 C 82 65 72 76 54 76 H 28" 
          stroke={isBadge ? '#FFFFFF' : `url(#dth-arc-${id})`}
          strokeWidth="10" 
          strokeLinecap="round" 
        />

        {/* 3. Dynamic Task Checkmark & Vector Stylus (Velocity, Precision, Completion) */}
        <path 
          className={animated ? `dth-check-${id}` : ''}
          d="M 36 51 L 47 63 L 76 34" 
          stroke={`url(#dth-check-${id})`}
          strokeWidth="8.5" 
          strokeLinecap="round" 
          strokeLinejoin="round" 
        />

        {/* 4. Anchor Point Nodes */}
        {/* Elbow Anchor Point */}
        <circle cx="47" cy="63" r="2.5" fill="#FFFFFF" />

        {/* Apex Focus Node with Radiant Pulsing Beacon */}
        <g className={animated ? `dth-node-${id}` : ''}>
          <circle 
            className={animated ? `dth-beacon-${id}` : ''} 
            cx="76" 
            cy="34" 
            r="6" 
            fill="#38BDF8" 
            opacity="0.55" 
          />
          <circle cx="76" cy="34" r="3.5" fill="#FFFFFF" />
          <circle cx="76" cy="34" r="1.5" fill="#0284C7" />
        </g>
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
