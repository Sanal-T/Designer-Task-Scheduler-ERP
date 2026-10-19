import React, { useState, useRef, useEffect } from 'react';
import { 
  RotateCw, 
  Lightbulb, 
  Sparkles, 
  Truck, 
  Gauge, 
  Fuel, 
  ShieldCheck, 
  Eye,
  Camera,
  Layers,
  Award,
  Zap,
  CheckCircle2,
  Maximize2
} from 'lucide-react';

/**
 * Authentic OEM Vehicle Metadata & Visual Registry
 */
export const VEHICLE_ORIGINAL_VISUALS = {
  tata: {
    key: 'tata',
    name: 'Tata Ace Gold Diesel',
    manufacturer: 'Tata Motors Commercial',
    badge: 'Chhota Haathi • Mini Truck',
    image: '/images/vehicles/tata_ace.png',
    accentColor: '#f59e0b', // Amber Gold
    glowColor: 'rgba(245, 158, 11, 0.4)',
    bgGradient: 'from-amber-500/15 via-amber-500/5 to-transparent',
    specs: {
      gvw: '1,615 kg',
      payload: '750 kg',
      engine: '2-Cylinder 700cc DI Engine',
      power: '20 HP @ 3600 RPM',
      torque: '45 Nm @ 1800-2000 RPM',
      fuel: 'Diesel',
      mileage: '21.5 km/l',
      dimensions: '3,800 × 1,500 × 1,845 mm',
      gradeability: '27.5%'
    }
  },
  bolero: {
    key: 'bolero',
    name: 'Mahindra Bolero Maxi Truck',
    manufacturer: 'Mahindra & Mahindra Commercial',
    badge: 'Heavy Commercial Pickup',
    image: '/images/vehicles/bolero.png',
    accentColor: '#3b82f6', // Sapphire Blue
    glowColor: 'rgba(59, 130, 246, 0.4)',
    bgGradient: 'from-blue-500/15 via-blue-500/5 to-transparent',
    specs: {
      gvw: '3,125 kg',
      payload: '1,200 kg',
      engine: 'm2DiCR 2.5L 4-Cyl Turbocharged',
      power: '65 HP @ 3200 RPM',
      torque: '195 Nm @ 1400-2200 RPM',
      fuel: 'Diesel',
      mileage: '14.2 km/l',
      dimensions: '4,855 × 1,700 × 1,810 mm',
      gradeability: '29%'
    }
  },
  dost: {
    key: 'dost',
    name: 'Ashok Leyland Dost+',
    manufacturer: 'Ashok Leyland LCV',
    badge: 'Award-Winning LCV • Container Truck',
    image: '/images/vehicles/dost.png',
    accentColor: '#10b981', // Emerald Green
    glowColor: 'rgba(16, 185, 129, 0.4)',
    bgGradient: 'from-emerald-500/15 via-emerald-500/5 to-transparent',
    specs: {
      gvw: '2,805 kg',
      payload: '1,500 kg',
      engine: '1.5L 3-Cyl Turbocharged Diesel',
      power: '80 HP @ 3300 RPM',
      torque: '190 Nm @ 1600-2400 RPM',
      fuel: 'Diesel',
      mileage: '17.6 km/l',
      dimensions: '4,630 × 1,670 × 1,900 mm',
      gradeability: '30%'
    }
  },
  activa: {
    key: 'activa',
    name: 'Honda Activa 6G',
    manufacturer: 'Honda Motorcycle & Scooter India',
    badge: 'Express Courier Two-Wheeler',
    image: '/images/vehicles/activa.png',
    accentColor: '#ef4444', // Ruby Crimson
    glowColor: 'rgba(239, 68, 68, 0.4)',
    bgGradient: 'from-rose-500/15 via-rose-500/5 to-transparent',
    specs: {
      gvw: '280 kg',
      payload: '150 kg',
      engine: '109.51cc PGM-FI 4-Stroke SI Engine',
      power: '7.79 HP @ 8000 RPM',
      torque: '8.84 Nm @ 5500 RPM',
      fuel: 'Petrol',
      mileage: '55-60 km/l',
      dimensions: '1,833 × 697 × 1,156 mm',
      gradeability: '18%'
    }
  }
};

export function getVehicleVisualData(vehicle) {
  const query = ((vehicle?.name || '') + ' ' + (vehicle?.type || '') + ' ' + (vehicle?.id || '')).toLowerCase();
  if (query.includes('bolero') || query.includes('mahindra')) return VEHICLE_ORIGINAL_VISUALS.bolero;
  if (query.includes('dost') || query.includes('leyland')) return VEHICLE_ORIGINAL_VISUALS.dost;
  if (query.includes('activa') || query.includes('honda') || query.includes('scooter') || query.includes('two wheeler') || query.includes('bike')) return VEHICLE_ORIGINAL_VISUALS.activa;
  return VEHICLE_ORIGINAL_VISUALS.tata;
}

/**
 * Ultra-Premium Automotive Digital Twin Showroom Studio
 * Features razor-sharp authentic OEM vehicle visuals, illuminated 3D turntable,
 * interactive 360 drag physics, projector headlights, and live telemetry HUD.
 */
export default function Vehicle3DStudio({
  vehicles = [],
  selectedVehicleId = null,
  onSelectVehicle,
  theme = 'light'
}) {
  const isLight = theme === 'light';

  // Active Vehicle Selection
  const activeVehicle = vehicles.find(v => Number(v.id) === Number(selectedVehicleId)) || vehicles[0] || null;
  const visualData = getVehicleVisualData(activeVehicle);

  // Interactive Studio Controls State
  const [autoRotate, setAutoRotate] = useState(true);
  const [headlightsOn, setHeadlightsOn] = useState(true);
  const [cameraPreset, setCameraPreset] = useState('iso'); // 'iso' | 'front' | 'side' | 'zoom'

  // Interactive 3D Perspective Rotation & Parallax
  const [rotation, setRotation] = useState({ yaw: 0, pitch: 8 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, yaw: 0, pitch: 8 });
  const stageRef = useRef(null);

  // Auto-turntable gentle floating animation
  useEffect(() => {
    let animId;
    let startTime = performance.now();

    const loop = (currentTime) => {
      const elapsed = (currentTime - startTime) / 1000;

      if (autoRotate && !isDragging) {
        // Smooth continuous 360 yaw sweep
        setRotation(prev => ({
          yaw: (prev.yaw + 0.35) % 360,
          pitch: 8 + Math.sin(elapsed * 1.2) * 2.5
        }));
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [autoRotate, isDragging]);

  // Handle Camera Presets
  const applyPreset = (preset) => {
    setCameraPreset(preset);
    if (preset === 'iso') {
      setRotation({ yaw: 18, pitch: 10 });
    } else if (preset === 'front') {
      setRotation({ yaw: 0, pitch: 4 });
    } else if (preset === 'side') {
      setRotation({ yaw: 72, pitch: 6 });
    } else if (preset === 'zoom') {
      setRotation({ yaw: 12, pitch: 12 });
    }
  };

  // Pointer Drag Handlers
  const handlePointerDown = (e) => {
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      yaw: rotation.yaw,
      pitch: rotation.pitch
    };
  };

  const handlePointerMove = (e) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;

    const newYaw = (dragStartRef.current.yaw + dx * 0.4) % 360;
    const newPitch = Math.max(-4, Math.min(22, dragStartRef.current.pitch - dy * 0.2));

    setRotation({ yaw: newYaw, pitch: newPitch });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  // Dynamic values
  const yaw = rotation.yaw;
  const pitch = rotation.pitch;
  const isZoom = cameraPreset === 'zoom';

  return (
    <div className="relative rounded-[28px] overflow-hidden border border-slate-800/80 shadow-2xl bg-[#070b14] text-white select-none">
      {/* Background Radial Ambient Glow */}
      <div 
        className="absolute inset-0 pointer-events-none transition-all duration-700 opacity-60"
        style={{
          background: `radial-gradient(circle at 50% 48%, ${visualData.glowColor} 0%, rgba(7, 11, 20, 0) 72%)`
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-white/[0.03] via-transparent to-black/80 pointer-events-none" />

      {/* TOP STUDIO TOOLBAR & VEHICLE HEADER */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-3.5 p-4 sm:p-6 border-b border-white/10 backdrop-blur-md bg-black/40">
        <div className="flex items-center space-x-3.5 min-w-0">
          <div 
            className="w-12 h-12 rounded-2xl flex items-center justify-center font-black text-white shrink-0 shadow-xl transition-all duration-500"
            style={{ 
              backgroundColor: visualData.accentColor,
              boxShadow: `0 10px 25px -5px ${visualData.glowColor}`
            }}
          >
            <Truck className="w-6 h-6" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center space-x-2 flex-wrap">
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>Original OEM Vehicle</span>
              </span>
              <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-white/10 text-slate-300">
                <span>{visualData.badge}</span>
              </span>
            </div>

            <div className="flex items-center space-x-2.5 mt-1">
              <h3 className="font-heading font-black text-lg sm:text-xl text-white tracking-tight truncate">
                {activeVehicle?.name || visualData.name}
              </h3>
              <div className="font-mono text-xs font-black px-2 py-0.5 rounded bg-amber-400 text-black border border-amber-300/80 shadow-sm shrink-0">
                {activeVehicle?.reg_no || 'KL-07-CD-4521'}
              </div>
            </div>
          </div>
        </div>

        {/* Studio Action Controls */}
        <div className="flex items-center space-x-2 flex-wrap">
          {/* Turntable Auto-Rotate Toggle */}
          <button
            type="button"
            onClick={() => setAutoRotate(!autoRotate)}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center space-x-1.5 transition-all cursor-pointer ${
              autoRotate 
                ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/25 ring-2 ring-amber-400/40' 
                : 'bg-white/10 text-slate-300 hover:bg-white/15'
            }`}
            title="Toggle Turntable Motion"
          >
            <RotateCw className={`w-3.5 h-3.5 ${autoRotate ? 'animate-spin' : ''}`} style={{ animationDuration: '6s' }} />
            <span>{autoRotate ? 'Rotating' : 'Paused'}</span>
          </button>

          {/* Headlights Toggle */}
          <button
            type="button"
            onClick={() => setHeadlightsOn(!headlightsOn)}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center space-x-1.5 transition-all cursor-pointer ${
              headlightsOn 
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50 shadow-md shadow-cyan-500/20' 
                : 'bg-white/10 text-slate-400 hover:bg-white/15'
            }`}
            title="Toggle Headlight Beams"
          >
            <Lightbulb className={`w-3.5 h-3.5 ${headlightsOn ? 'text-cyan-300 fill-cyan-300/40' : ''}`} />
            <span>Lights</span>
          </button>

          {/* Camera Presets */}
          <div className="flex items-center bg-black/50 p-0.5 rounded-xl border border-white/10">
            <button
              type="button"
              onClick={() => applyPreset('iso')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                cameraPreset === 'iso' ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              3D
            </button>
            <button
              type="button"
              onClick={() => applyPreset('front')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                cameraPreset === 'front' ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Front
            </button>
            <button
              type="button"
              onClick={() => applyPreset('side')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                cameraPreset === 'side' ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Side
            </button>
            <button
              type="button"
              onClick={() => applyPreset('zoom')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                cameraPreset === 'zoom' ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Zoom
            </button>
          </div>
        </div>
      </div>

      {/* 3D LUXURY SHOWROOM STAGE */}
      <div 
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="relative w-full h-[380px] sm:h-[450px] flex items-center justify-center overflow-hidden cursor-grab active:cursor-grabbing touch-none select-none"
        style={{ perspective: 1200 }}
      >
        {/* Ground Perspective Grid */}
        <div 
          className="absolute inset-x-0 bottom-0 h-44 opacity-20 pointer-events-none"
          style={{
            backgroundImage: `
              linear-gradient(to right, rgba(255, 255, 255, 0.12) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(255, 255, 255, 0.12) 1px, transparent 1px)
            `,
            backgroundSize: '40px 40px',
            transform: 'perspective(350px) rotateX(68deg) translateY(20px) scale(2.2)',
            transformOrigin: 'bottom center',
            maskImage: 'linear-gradient(to top, rgba(0,0,0,1) 15%, rgba(0,0,0,0) 90%)',
            WebkitMaskImage: 'linear-gradient(to top, rgba(0,0,0,1) 15%, rgba(0,0,0,0) 90%)'
          }}
        />

        {/* 3D ELEVATED TURNTABLE PEDESTAL */}
        <div 
          className="absolute flex items-center justify-center pointer-events-none transition-transform duration-75 ease-out"
          style={{
            width: '460px',
            height: '220px',
            bottom: '26px',
            transform: `rotateX(${62 + pitch * 0.4}deg) rotateZ(${yaw * 0.6}deg) scale(${isZoom ? 1.15 : 1})`,
            transformStyle: 'preserve-3d'
          }}
        >
          {/* Glowing Neon Perimeter Track */}
          <div 
            className="absolute inset-0 rounded-full border-2 transition-all duration-500"
            style={{
              borderColor: visualData.accentColor,
              boxShadow: `0 0 35px 6px ${visualData.glowColor}, inset 0 0 25px 2px ${visualData.glowColor}`
            }}
          />

          {/* Titanium Pedestal Platform */}
          <div className="absolute inset-3 rounded-full bg-gradient-to-tr from-[#0f172a] via-[#1e293b] to-[#0f172a] border border-white/15 shadow-2xl flex items-center justify-center">
            {/* Center concentric accent ring */}
            <div 
              className="w-40 h-40 rounded-full border border-dashed transition-colors duration-500 opacity-40"
              style={{ borderColor: visualData.accentColor }}
            />
          </div>

          {/* Soft Ground Contact Shadow */}
          <div className="absolute inset-x-6 bottom-2 h-14 bg-black/90 rounded-full blur-xl" />
        </div>

        {/* FORWARD HEADLIGHT BEAMS (When enabled) */}
        {headlightsOn && (
          <div 
            className="absolute pointer-events-none transition-all duration-200 z-10"
            style={{
              width: '420px',
              height: '260px',
              bottom: '18px',
              left: '50%',
              transform: `translateX(-50%) perspective(900px) rotateX(${56 + pitch * 0.3}deg) rotateZ(${yaw * 0.25}deg)`,
              transformOrigin: 'center center'
            }}
          >
            <div 
              className="absolute left-10 top-0 w-36 h-60 opacity-40 blur-lg"
              style={{
                background: 'linear-gradient(165deg, rgba(200, 240, 255, 0.7) 0%, rgba(56, 189, 248, 0.25) 40%, transparent 85%)',
                clipPath: 'polygon(45% 0%, 55% 0%, 100% 100%, 0% 100%)'
              }}
            />
            <div 
              className="absolute right-10 top-0 w-36 h-60 opacity-40 blur-lg"
              style={{
                background: 'linear-gradient(195deg, rgba(200, 240, 255, 0.7) 0%, rgba(56, 189, 248, 0.25) 40%, transparent 85%)',
                clipPath: 'polygon(45% 0%, 55% 0%, 100% 100%, 0% 100%)'
              }}
            />
          </div>
        )}

        {/* AUTHENTIC ORIGINAL VEHICLE DISPLAY (3D Tilt & Drag Interaction) */}
        <div 
          className="relative z-20 flex flex-col items-center justify-center transition-transform duration-75 ease-out select-none"
          style={{
            transform: `perspective(1000px) rotateY(${yaw * 0.25}deg) rotateX(${pitch * 0.2}deg) scale(${isZoom ? 1.18 : 1}) translateY(${isZoom ? '-10px' : '0px'})`,
            transformStyle: 'preserve-3d'
          }}
        >
          {/* Floor Shadow Under Tires */}
          <div 
            className="absolute bottom-1 w-[82%] h-7 bg-black/95 rounded-full blur-md -z-10 transition-transform duration-75"
            style={{
              transform: `scale(${1 + Math.abs(yaw % 360) * 0.0005}) translateY(8px)`
            }}
          />

          {/* Crisp, Authentic OEM Vehicle Render */}
          <div className="relative group max-w-[440px] sm:max-w-[540px] px-6">
            <img
              src={visualData.image}
              alt={visualData.name}
              draggable="false"
              className="w-full h-auto max-h-[260px] sm:max-h-[310px] object-contain drop-shadow-[0_25px_30px_rgba(0,0,0,0.9)] filter contrast-[1.04] transition-all"
            />

            {/* Specular Light Sheen Reflection Sweep */}
            <div 
              className="absolute inset-0 pointer-events-none opacity-25 mix-blend-overlay transition-all duration-300"
              style={{
                background: `linear-gradient(${120 + yaw * 0.15}deg, transparent 30%, rgba(255,255,255,0.9) ${((yaw % 360) / 360) * 100}%, transparent ${((yaw % 360) / 360) * 100 + 20}%)`
              }}
            />
          </div>
        </div>

        {/* LEFT HUD: TELEMETRY & POWERTRAIN SPECS */}
        <div className="hidden lg:flex flex-col space-y-2 absolute left-6 top-6 z-20 pointer-events-none">
          <div className="px-3.5 py-2.5 rounded-2xl bg-black/60 backdrop-blur-xl border border-white/10 shadow-xl max-w-[210px]">
            <div className="flex items-center space-x-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
              <Award className="w-3.5 h-3.5 text-amber-400" />
              <span>Manufacturer</span>
            </div>
            <div className="font-heading font-black text-xs text-white mt-0.5 truncate">
              {visualData.manufacturer}
            </div>
          </div>

          <div className="px-3.5 py-2.5 rounded-2xl bg-black/60 backdrop-blur-xl border border-white/10 shadow-xl max-w-[210px]">
            <div className="flex items-center space-x-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
              <Zap className="w-3.5 h-3.5 text-cyan-400" />
              <span>Powertrain</span>
            </div>
            <div className="font-mono text-xs font-bold text-white mt-0.5 truncate">
              {visualData.specs.engine}
            </div>
            <div className="text-[10px] font-semibold text-slate-300 mt-0.5">
              {visualData.specs.power} • {visualData.specs.torque}
            </div>
          </div>
        </div>

        {/* RIGHT HUD: PAYLOAD & CAPABILITY SPECS */}
        <div className="hidden lg:flex flex-col space-y-2 absolute right-6 top-6 z-20 pointer-events-none">
          <div className="px-3.5 py-2.5 rounded-2xl bg-black/60 backdrop-blur-xl border border-white/10 shadow-xl max-w-[210px] text-right">
            <div className="flex items-center justify-end space-x-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
              <span>Max Payload</span>
              <Gauge className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div className="font-heading font-black text-sm text-emerald-400 mt-0.5">
              {visualData.specs.payload}
            </div>
            <div className="text-[10px] font-semibold text-slate-400 mt-0.5">
              GVW: {visualData.specs.gvw}
            </div>
          </div>

          <div className="px-3.5 py-2.5 rounded-2xl bg-black/60 backdrop-blur-xl border border-white/10 shadow-xl max-w-[210px] text-right">
            <div className="flex items-center justify-end space-x-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
              <span>Fuel Economy</span>
              <Fuel className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="font-heading font-black text-sm text-amber-400 mt-0.5">
              {visualData.specs.mileage}
            </div>
            <div className="text-[10px] font-semibold text-slate-400 mt-0.5">
              Fuel: {visualData.specs.fuel}
            </div>
          </div>
        </div>

        {/* INTERACTION HINT PILL */}
        <div className="absolute bottom-4 left-6 z-20 pointer-events-none hidden sm:flex items-center space-x-2 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-[11px] font-bold text-slate-300">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          <span>Click & drag horizontally/vertically to rotate 360° in 3D</span>
        </div>
      </div>

      {/* BOTTOM VEHICLE SELECTOR DOCK */}
      <div className="relative z-20 p-3 sm:p-4 border-t border-white/10 bg-black/50 backdrop-blur-md flex items-center justify-center overflow-x-auto gap-2">
        {vehicles.map((v) => {
          const isSelected = Number(activeVehicle?.id) === Number(v.id);
          const vData = getVehicleVisualData(v);

          return (
            <button
              key={v.id}
              type="button"
              onClick={() => onSelectVehicle && onSelectVehicle(v.id)}
              className={`flex items-center space-x-2.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                isSelected
                  ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/30 scale-105'
                  : 'bg-white/5 text-slate-300 hover:bg-white/15 border border-white/5'
              }`}
            >
              <img 
                src={vData.image} 
                alt={v.name} 
                className="w-7 h-5 object-contain"
              />
              <span className="truncate max-w-[130px] font-heading font-black">{v.name}</span>
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded font-extrabold ${
                isSelected ? 'bg-black text-amber-400' : 'bg-black/40 text-slate-400'
              }`}>
                {v.reg_no}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
