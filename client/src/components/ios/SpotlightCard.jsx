import React, { useRef, useState } from 'react';

/**
 * SpotlightCard - React Bits & iOS-inspired Interactive Card
 * Tracks pointer movement and renders a subtle dynamic spotlight gradient & glowing specular border.
 */
export default function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(245, 158, 11, 0.18)', // Default warm amber ambient light
  spotlightSize = 450,
  isLight = false,
  onClick,
  ...props
}) {
  const divRef = useRef(null);
  const [position, setPosition] = useState({ x: -1000, y: -1000 });
  const [opacity, setOpacity] = useState(0);

  const handleMouseMove = (e) => {
    if (!divRef.current) return;
    const rect = divRef.current.getBoundingClientRect();
    setPosition({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  const handleMouseEnter = () => {
    setOpacity(1);
  };

  const handleMouseLeave = () => {
    setOpacity(0);
  };

  return (
    <div
      ref={divRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      className={`relative overflow-hidden rounded-[24px] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        onClick ? 'cursor-pointer active:scale-[0.98]' : ''
      } ${className}`}
      {...props}
    >
      {/* Dynamic Cursor Spotlight Layer */}
      <div
        className="pointer-events-none absolute -inset-px transition-opacity duration-300 ease-out z-0 rounded-[inherit]"
        style={{
          opacity,
          background: `radial-gradient(${spotlightSize}px circle at ${position.x}px ${position.y}px, ${spotlightColor}, transparent 65%)`,
        }}
      />

      {/* Subtle Specular Border Highlight */}
      <div
        className="pointer-events-none absolute inset-0 rounded-[inherit] border border-transparent transition-opacity duration-300 z-0"
        style={{
          opacity: opacity * 0.75,
          background: `radial-gradient(${spotlightSize * 0.7}px circle at ${position.x}px ${position.y}px, ${
            isLight ? 'rgba(245, 158, 11, 0.25)' : 'rgba(255, 255, 255, 0.2)'
          }, transparent 50%) border-box`,
          WebkitMask: 'linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'destination-out',
          maskComposite: 'exclude',
        }}
      />

      {/* Card Children with relative positioning to sit on top of spotlight */}
      <div className="relative z-10 w-full h-full">
        {children}
      </div>
    </div>
  );
}
