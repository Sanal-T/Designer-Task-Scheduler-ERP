import React, { useRef, useEffect, useState } from 'react';

/**
 * IOSSegmentedTabs - Apple iOS Segmented Control with ReactBits Rubber / Fluid Spring
 * Features an authentic recessed frosted track, tactile spring press, and smooth indicator.
 */
export default function IOSSegmentedTabs({
  tabs = [], // [{ id, label, icon: IconComponent, badge: count/text, badgeColor }]
  activeTab,
  onChange,
  isLight = false,
  className = '',
  size = 'md', // 'sm' | 'md' | 'lg'
}) {
  const containerRef = useRef(null);
  const [indicatorStyle, setIndicatorStyle] = useState({ left: 0, width: 0 });
  const tabRefs = useRef({});

  const sizeClasses = {
    sm: 'py-1 px-2.5 text-xs',
    md: 'py-1.5 px-3.5 text-xs sm:text-sm',
    lg: 'py-2 px-4 text-sm font-semibold',
  };

  useEffect(() => {
    const activeEl = tabRefs.current[activeTab];
    const container = containerRef.current;
    if (activeEl && container) {
      const containerRect = container.getBoundingClientRect();
      const activeRect = activeEl.getBoundingClientRect();
      setIndicatorStyle({
        left: activeRect.left - containerRect.left + container.scrollLeft,
        width: activeRect.width,
      });

      // Smoothly bring active tab into view if scrolled horizontally on mobile
      const scrollLeft = container.scrollLeft;
      const elOffsetLeft = activeRect.left - containerRect.left;
      if (elOffsetLeft < 20 || elOffsetLeft + activeRect.width > containerRect.width - 20) {
        activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
  }, [activeTab, tabs]);

  return (
    <div
      ref={containerRef}
      className={`relative inline-flex items-center p-1 rounded-2xl max-w-full overflow-x-auto no-scrollbar scroll-smooth transition-all duration-300 ${
        isLight
          ? 'bg-slate-200/60 dark:bg-slate-800/60 backdrop-blur-xl border border-slate-300/40 shadow-inner'
          : 'bg-[#161b22]/80 backdrop-blur-xl border border-white/[0.08] shadow-[inset_0_1px_3px_rgba(0,0,0,0.5)]'
      } ${className}`}
    >
      {/* Sliding Active Pill Background (iOS HIG & ReactBits style) */}
      <div
        className={`absolute top-1 bottom-1 rounded-xl transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none z-0 ${
          isLight
            ? 'bg-white shadow-[0_3px_10px_rgba(0,0,0,0.08),0_1px_2px_rgba(0,0,0,0.04)] border border-slate-200/80'
            : 'bg-[#21262d] shadow-[0_4px_14px_rgba(0,0,0,0.5),0_1px_2px_rgba(0,0,0,0.3)] border border-white/[0.12]'
        }`}
        style={{
          transform: `translateX(${indicatorStyle.left}px)`,
          width: `${indicatorStyle.width}px`,
        }}
      />

      {/* Tab Buttons */}
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        const Icon = tab.icon;

        return (
          <button
            key={tab.id}
            ref={(el) => (tabRefs.current[tab.id] = el)}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`relative z-10 inline-flex items-center justify-center space-x-1.5 whitespace-nowrap rounded-xl font-bold tracking-tight transition-all duration-200 cursor-pointer select-none active:scale-[0.96] shrink-0 ${
              sizeClasses[size] || sizeClasses.md
            } ${
              isActive
                ? isLight
                  ? 'text-slate-900 font-extrabold'
                  : 'text-white font-extrabold'
                : isLight
                  ? 'text-slate-500 hover:text-slate-900 font-medium'
                  : 'text-slate-400 hover:text-slate-200 font-medium'
            }`}
          >
            {Icon && (
              <Icon
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  isActive ? 'scale-110 text-amber-500' : 'text-slate-400 group-hover:text-slate-300'
                }`}
              />
            )}
            <span>{tab.label}</span>
            {tab.badge !== undefined && tab.badge !== null && (
              <span
                className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-black transition-all ${
                  isActive
                    ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 shadow-xs'
                    : isLight
                      ? 'bg-slate-200/80 text-slate-600'
                      : 'bg-white/10 text-slate-300'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
