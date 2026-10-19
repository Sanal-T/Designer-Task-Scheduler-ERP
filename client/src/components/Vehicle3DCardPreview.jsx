import React, { useState, useRef } from 'react';
import { Sparkles, CheckCircle2 } from 'lucide-react';
import { getVehicleVisualData } from './Vehicle3DStudio';

/**
 * Ultra-Clean Studio Luxury Vehicle Card Viewport
 * Displays the razor-sharp authentic OEM vehicle model on an illuminated showroom pedestal
 * with smooth interactive 3D perspective tilt on hover.
 */
export default function Vehicle3DCardPreview({
  vehicle,
  isLight = true,
  className = ''
}) {
  const containerRef = useRef(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0, scale: 1 });
  const [isHovered, setIsHovered] = useState(false);

  const visualData = getVehicleVisualData(vehicle);

  // Dynamic 3D perspective tilt tracking mouse movement within the card
  const handleMouseMove = (e) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const tiltX = -((y - centerY) / centerY) * 10; // Pitch
    const tiltY = ((x - centerX) / centerX) * 14;  // Yaw

    setTilt({ x: tiltX, y: tiltY, scale: 1.05 });
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setTilt({ x: 0, y: 0, scale: 1 });
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`relative w-full h-[155px] sm:h-[175px] rounded-2xl overflow-hidden flex items-center justify-center select-none transition-all duration-300 ${
        isLight 
          ? 'bg-gradient-to-b from-slate-100 via-slate-50 to-slate-200/90 border border-slate-200/90' 
          : 'bg-gradient-to-b from-[#1c2128] via-[#161b22] to-[#0d1117] border border-white/5'
      } ${className}`}
      style={{ perspective: 800 }}
    >
      {/* Dynamic Ambient Background Glow */}
      <div 
        className="absolute inset-0 pointer-events-none transition-opacity duration-500"
        style={{
          background: `radial-gradient(circle at 50% 60%, ${visualData.glowColor} 0%, transparent 70%)`,
          opacity: isHovered ? 0.75 : 0.35
        }}
      />

      {/* Grid Floor Texture */}
      <div 
        className="absolute inset-x-0 bottom-0 h-28 opacity-15 pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(120, 120, 120, 0.2) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(120, 120, 120, 0.2) 1px, transparent 1px)
          `,
          backgroundSize: '20px 20px',
          transform: 'perspective(200px) rotateX(60deg) translateY(10px) scale(1.6)',
          transformOrigin: 'bottom center'
        }}
      />

      {/* Pedestal Stage Ring */}
      <div 
        className="absolute bottom-3 w-40 sm:w-48 h-12 rounded-full border transition-all duration-300 pointer-events-none"
        style={{
          transform: `rotateX(68deg) scale(${isHovered ? 1.08 : 1})`,
          borderColor: isHovered ? visualData.accentColor : 'rgba(255, 255, 255, 0.15)',
          boxShadow: isHovered 
            ? `0 0 20px 2px ${visualData.glowColor}, inset 0 0 15px 1px ${visualData.glowColor}` 
            : 'none',
          backgroundColor: isLight ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.02)'
        }}
      />

      {/* Ground Contact Shadow */}
      <div 
        className="absolute bottom-2.5 w-36 sm:w-44 h-6 bg-black/60 rounded-full blur-md pointer-events-none transition-transform duration-300"
        style={{
          transform: `scale(${isHovered ? 1.08 : 1}) translateY(${tilt.x * 0.2}px)`
        }}
      />

      {/* OEM Model Badge */}
      <div className="absolute top-2.5 left-2.5 z-10 flex items-center space-x-1 px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider bg-black/50 text-slate-200 backdrop-blur-md border border-white/10 shadow-sm">
        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />
        <span>Original Model</span>
      </div>

      {/* Manufacturer Tag */}
      <div className="absolute top-2.5 right-2.5 z-10 text-[9px] font-bold text-slate-400">
        {visualData.manufacturer.split(' ')[0]}
      </div>

      {/* Authentic Original Vehicle Model Image with 3D Tilt */}
      <div 
        className="relative z-10 flex items-center justify-center p-2 transition-transform duration-150 ease-out pointer-events-none"
        style={{
          transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) scale(${tilt.scale})`,
          transformStyle: 'preserve-3d'
        }}
      >
        <img
          src={visualData.image}
          alt={visualData.name}
          draggable="false"
          className="w-auto h-24 sm:h-28 object-contain drop-shadow-[0_14px_18px_rgba(0,0,0,0.75)] transition-all"
        />

        {/* Specular sheen flash on hover */}
        {isHovered && (
          <div 
            className="absolute inset-0 pointer-events-none opacity-25 mix-blend-overlay animate-pulse"
            style={{
              background: 'linear-gradient(120deg, transparent 20%, rgba(255,255,255,0.9) 50%, transparent 80%)'
            }}
          />
        )}
      </div>

      {/* Hover action prompt */}
      <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider bg-amber-500 text-black backdrop-blur-md shadow-md opacity-0 group-hover/canvas:opacity-100 transition-opacity flex items-center space-x-1 pointer-events-none">
        <Sparkles className="w-2.5 h-2.5" />
        <span>Inspect in Studio</span>
      </div>
    </div>
  );
}
