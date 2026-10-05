import React, { useState, useEffect } from 'react';
import Logo from './Logo';

/**
 * AppReloadSplash
 * Luxury Frosted Glass & Centered Animated Logo Presentation during Page Reloads.
 * 
 * Design Features:
 * - Frosted acrylic glass backdrop blur over the live dashboard content (no harsh opaque white screen).
 * - Luxury floating frosted capsule with subtle specular border shine and ambient depth.
 * - Centered 68px backgroundless vector emblem with progressive SVG path assembly.
 * - Radial nexus glow aura and continuous gradient shimmer bar.
 * - Smooth fade-out and un-blur scale transition into the crisp live workspace.
 */
export default function AppReloadSplash({ isReady = false, theme = 'light', onFinished }) {
  const isLight = theme === 'light';
  const [minTimeElapsed, setMinTimeElapsed] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [isRendered, setIsRendered] = useState(true);

  // Guarantee minimum duration (900ms) for the path-drawing animation to complete smoothly
  useEffect(() => {
    const timer = setTimeout(() => {
      setMinTimeElapsed(true);
    }, 900);
    return () => clearTimeout(timer);
  }, []);

  // When both minimum display duration and data readiness are satisfied, start luxury fade-out
  useEffect(() => {
    if (minTimeElapsed && isReady) {
      setIsFadingOut(true);
      const exitTimer = setTimeout(() => {
        setIsRendered(false);
        if (onFinished) onFinished();
      }, 500); // 500ms smooth dissolve
      return () => clearTimeout(exitTimer);
    }
  }, [minTimeElapsed, isReady, onFinished]);

  if (!isRendered) return null;

  return (
    <div 
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center select-none transition-all duration-500 ease-out ${
        isFadingOut 
          ? 'opacity-0 scale-[1.02] backdrop-blur-none pointer-events-none' 
          : 'opacity-100 scale-100'
      } ${
        isLight 
          ? 'bg-slate-900/10 backdrop-blur-xl text-slate-900' 
          : 'bg-black/40 backdrop-blur-xl text-[#e6edf3]'
      }`}
      aria-label="Loading DesignerTaskHub"
    >
      {/* Ambient Radial Nexus Glow Backdrop */}
      <div 
        className="absolute w-80 h-80 rounded-full pointer-events-none animate-pulse blur-3xl opacity-75"
        style={{
          background: isLight 
            ? 'radial-gradient(circle, rgba(59, 130, 246, 0.25) 0%, rgba(99, 102, 241, 0.12) 50%, transparent 70%)'
            : 'radial-gradient(circle, rgba(37, 99, 235, 0.35) 0%, rgba(6, 182, 212, 0.18) 50%, transparent 70%)'
        }}
      />

      {/* Luxury Floating Frosted Glass Capsule */}
      <div className={`relative z-10 flex flex-col items-center gap-4 px-10 py-8 rounded-3xl border shadow-2xl backdrop-blur-2xl transition-all duration-300 animate-modal-enter ${
        isLight
          ? 'bg-white/75 border-white/80 shadow-blue-500/10 shadow-2xl ring-1 ring-slate-900/5'
          : 'bg-[#161b22]/75 border-white/10 shadow-black/60 shadow-2xl ring-1 ring-white/5'
      }`}>
        {/* 68px Small-to-Medium Backgroundless Animated Logo */}
        <div className="relative p-1">
          <Logo 
            size={68} 
            variant="mark" 
            animated={true} 
            isLight={isLight} 
          />
        </div>

        {/* Brand Typography & Micro Shimmer Progress */}
        <div className="flex flex-col items-center gap-2">
          <h1 className={`font-heading font-black text-xl tracking-tight ${isLight ? 'text-slate-900' : 'text-[#f0f6fc]'}`}>
            Designer<span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-cyan-500 to-indigo-500 dark:from-sky-400 dark:via-blue-500 dark:to-indigo-400">TaskHub</span>
          </h1>

          {/* High-Tech Shimmer Micro Progress Bar */}
          <div className={`w-28 h-[2.5px] rounded-full overflow-hidden relative ${
            isLight ? 'bg-slate-200/80' : 'bg-slate-800/80'
          }`}>
            <div 
              className="absolute inset-y-0 w-1/2 rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500 animate-pulse"
              style={{
                animation: 'dthShimmerBar 1.2s infinite ease-in-out'
              }}
            />
          </div>

          {/* Subtle Status Caption */}
          <span className={`text-[10px] font-mono font-bold tracking-widest uppercase mt-0.5 ${
            isLight ? 'text-slate-400' : 'text-[#8b949e]'
          }`}>
            Operations Hub
          </span>
        </div>
      </div>

      {/* Keyframe for shimmer progress animation */}
      <style>{`
        @keyframes dthShimmerBar {
          0% { left: -50%; width: 30%; }
          50% { width: 60%; }
          100% { left: 100%; width: 30%; }
        }
      `}</style>
    </div>
  );
}
