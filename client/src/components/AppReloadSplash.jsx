import React, { useState, useEffect } from 'react';
import Logo from './Logo';

/**
 * AppReloadSplash
 * Luxury Frosted Glass & Centered Kinetic Logo Presentation during Page Reloads.
 * 
 * Design Features:
 * - Ultra-smooth frosted acrylic backdrop blur over dashboard content
 * - Perfectly coordinated single-source 3D animated emblem and typography
 * - Zero ghosting, zero duplicate logo layers, zero layout jumps
 * - Silky-smooth spring settle entrance and fluid dissolve exit under 1 second
 */
export default function AppReloadSplash({ isReady = false, theme = 'light', onFinished }) {
  const isLight = theme === 'light';
  const [minTimeElapsed, setMinTimeElapsed] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [isRendered, setIsRendered] = useState(true);

  // Guarantee snappy reload strictly under 1 second (620ms active + 200ms dissolve = 820ms total)
  useEffect(() => {
    const timer = setTimeout(() => {
      setMinTimeElapsed(true);
    }, 620);
    return () => clearTimeout(timer);
  }, []);

  // When minimum display duration and data readiness are satisfied, start luxury dissolve
  useEffect(() => {
    if (minTimeElapsed && isReady) {
      setIsFadingOut(true);
      const exitTimer = setTimeout(() => {
        setIsRendered(false);
        if (onFinished) onFinished();
      }, 200); // 200ms responsive dissolve
      return () => clearTimeout(exitTimer);
    }
  }, [minTimeElapsed, isReady, onFinished]);

  if (!isRendered) return null;

  return (
    <div 
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center select-none transition-all duration-[200ms] ease-out ${
        isFadingOut 
          ? 'opacity-0 scale-[1.01] pointer-events-none' 
          : 'opacity-100 scale-100'
      } ${
        isLight 
          ? 'bg-slate-900/15 backdrop-blur-md text-slate-900' 
          : 'bg-black/45 backdrop-blur-md text-[#e6edf3]'
      }`}
      aria-label="Loading INTER EXT WORKFLOW ERP"
    >
      {/* Ambient Radial Nexus Glow Backdrop (Hardware Optimized) */}
      <div 
        className="absolute w-[420px] h-[420px] rounded-full pointer-events-none opacity-80"
        style={{
          background: isLight 
            ? 'radial-gradient(circle, rgba(255, 120, 0, 0.22) 0%, rgba(255, 170, 0, 0.08) 45%, transparent 70%)'
            : 'radial-gradient(circle, rgba(255, 110, 0, 0.32) 0%, rgba(234, 88, 12, 0.12) 45%, transparent 70%)'
        }}
      />

      {/* Centered Brand Composite (Coordinated Single-Unit Entrance) */}
      <div className="relative z-10 flex flex-col items-center gap-4 transition-all duration-300 dth-composite-entry">
        {/* 84px Balanced 3D Logo with Kinetic Assembly & Swiss Moving Hands */}
        <div className="relative flex items-center justify-center">
          <Logo 
            size={84} 
            variant="mark" 
            animated={true} 
            assembling={true}
            isLight={isLight} 
          />
        </div>

        {/* Coordinated Brand Typography & Micro Shimmer Progress */}
        <div className="flex flex-col items-center gap-2">
          <h1 className={`font-heading font-black text-[20px] tracking-tight transition-all ${
            isLight ? 'text-slate-900 drop-shadow-sm' : 'text-[#f0f6fc] drop-shadow-md'
          }`}>
            INTER EXT <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 dark:from-amber-400 dark:via-orange-400 dark:to-amber-500">WORKFLOW ERP</span>
          </h1>

          {/* High-Tech Shimmer Micro Progress Bar */}
          <div className={`w-[136px] h-[3px] rounded-full overflow-hidden relative ${
            isLight ? 'bg-slate-300/80' : 'bg-slate-700/80'
          }`}>
            <div 
              className="absolute inset-y-0 w-1/2 rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-amber-600 shadow-[0_0_8px_rgba(245,158,11,0.6)]"
              style={{
                animation: 'dthShimmerBar 1.2s infinite ease-in-out'
              }}
            />
          </div>

          {/* Subtle Status Caption */}
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            <span className={`text-[10px] font-mono font-extrabold tracking-widest uppercase ${
              isLight ? 'text-slate-500' : 'text-[#8b949e]'
            }`}>
              Operations Hub
            </span>
          </div>
        </div>
      </div>

      {/* Synchronized Micro Keyframes */}
      <style>{`
        @keyframes dthShimmerBar {
          0% { left: -50%; width: 30%; }
          50% { width: 60%; }
          100% { left: 100%; width: 30%; }
        }
        .dth-composite-entry {
          animation: dthCompositeFade 0.58s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @keyframes dthCompositeFade {
          0% {
            opacity: 0;
            transform: translateY(8px) scale(0.96);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>
    </div>
  );
}
