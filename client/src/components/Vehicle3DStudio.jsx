import React, { useEffect, useRef, useState } from 'react';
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
    glowColor: 'rgba(245, 158, 11, 0.45)',
    bgGradient: 'from-amber-500/10 via-amber-500/5 to-transparent',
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
    glowColor: 'rgba(59, 130, 246, 0.45)',
    bgGradient: 'from-blue-500/10 via-blue-500/5 to-transparent',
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
    glowColor: 'rgba(16, 185, 129, 0.45)',
    bgGradient: 'from-emerald-500/10 via-emerald-500/5 to-transparent',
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
    glowColor: 'rgba(239, 68, 68, 0.45)',
    bgGradient: 'from-rose-500/10 via-rose-500/5 to-transparent',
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

/**
 * Resolve the matching original visual data from vehicle record
 */
export function getVehicleVisualData(vehicle) {
  const query = ((vehicle?.name || '') + ' ' + (vehicle?.type || '') + ' ' + (vehicle?.id || '')).toLowerCase();
  if (query.includes('bolero') || query.includes('mahindra')) return VEHICLE_ORIGINAL_VISUALS.bolero;
  if (query.includes('dost') || query.includes('leyland')) return VEHICLE_ORIGINAL_VISUALS.dost;
  if (query.includes('activa') || query.includes('honda') || query.includes('scooter') || query.includes('two wheeler') || query.includes('bike')) return VEHICLE_ORIGINAL_VISUALS.activa;
  return VEHICLE_ORIGINAL_VISUALS.tata;
}

/**
 * Interactive 3D Fleet Showcase Studio Component
 * Features authentic original OEM vehicle models with dynamic 3D turntable,
 * 360° mouse drag orbit, lighting beams, specular sheen, and telemetry HUD.
 */
export default function Vehicle3DStudio({
  vehicles = [],
  selectedVehicleId = null,
  onSelectVehicle,
  theme = 'light'
}) {
  const isLight = theme === 'light';
  const stageRef = useRef(null);

  // Active Vehicle Selection
  const activeVehicle = vehicles.find(v => Number(v.id) === Number(selectedVehicleId)) || vehicles[0] || null;
  const visualData = getVehicleVisualData(activeVehicle);

  // Studio Interactive State
  const [autoRotate, setAutoRotate] = useState(true);
  const [headlightsOn, setHeadlightsOn] = useState(true);
  const [cameraPreset, setCameraPreset] = useState('iso'); // 'iso' | 'front' | 'side'

  // 3D Orbit / Parallax Angles
  const [rotation, setRotation] = useState({ yaw: 0, pitch: 12 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, yaw: 0, pitch: 12 });

  // Auto-turntable animation loop
  useEffect(() => {
    let animId;
    let lastTime = performance.now();

    const loop = (time) => {
      const dt = (time - lastTime) / 1000;
      lastTime = time;

      if (autoRotate && !isDragging) {
        setRotation(prev => {
          let newYaw = prev.yaw + dt * 18; // 18 deg/sec
          if (newYaw > 360) newYaw -= 360;
          return { ...prev, yaw: newYaw };
        });
      }
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [autoRotate, isDragging]);

  // Handle Preset Camera Snaps
  const applyPreset = (preset) => {
    setCameraPreset(preset);
    if (preset === 'iso') {
      setRotation({ yaw: 18, pitch: 14 });
    } else if (preset === 'front') {
      setRotation({ yaw: 0, pitch: 6 });
    } else if (preset === 'side') {
      setRotation({ yaw: 65, pitch: 8 });
    }
  };

  // Mouse / Pointer Drag Handlers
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

    const newYaw = (dragStartRef.current.yaw + dx * 0.45) % 360;
    const newPitch = Math.max(-5, Math.min(30, dragStartRef.current.pitch - dy * 0.25));

    setRotation({ yaw: newYaw, pitch: newPitch });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  // Calculate dynamic 3D turntable style based on rotation
  const turntableYaw = rotation.yaw;
  const turntablePitch = rotation.pitch;
  
  // Calculate subtle perspective lighting sheen
  const sheenX = ((turntableYaw % 360) / 360) * 100;

  return (
    <div className="relative rounded-[28px] overflow-hidden border border-slate-800/80 shadow-2xl bg-[#090d16] text-white select-none">
      {/* Dynamic Ambient Background Glows */}
      <div 
        className="absolute inset-0 pointer-events-none transition-all duration-700 opacity-60"
        style={{
          background: `radial-gradient(ellipse 65% 55% at 50% 50%, ${visualData.glowColor} 0%, rgba(9, 13, 22, 0) 70%)`
        }}
      />
      <div className="absolute inset-0 bg-radial-[circle_at_top] from-white/[0.04] via-transparent to-black/80 pointer-events-none" />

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
                <span>Original OEM Model</span>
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

        {/* Studio Controls */}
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
            title="Toggle Turntable 360° Rotation"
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
              3D Orbit
            </button>
            <button
              type="button"
              onClick={() => applyPreset('front')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                cameraPreset === 'front' ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Front 3/4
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
          </div>
        </div>
      </div>

      {/* 3D SHOWROOM CANVAS STAGE */}
      <div 
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="relative w-full h-[360px] sm:h-[430px] flex items-center justify-center overflow-hidden cursor-grab active:cursor-grabbing touch-none select-none"
        style={{ perspective: 1200 }}
      >
        {/* Ground Cyber Grid */}
        <div 
          className="absolute inset-x-0 bottom-0 h-48 opacity-25 pointer-events-none"
          style={{
            backgroundImage: `
              linear-gradient(to right, rgba(255, 255, 255, 0.08) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(255, 255, 255, 0.08) 1px, transparent 1px)
            `,
            backgroundSize: '40px 40px',
            transform: 'perspective(400px) rotateX(65deg) translateY(30px) scale(2.2)',
            transformOrigin: 'bottom center',
            maskImage: 'linear-gradient(to top, rgba(0,0,0,1) 10%, rgba(0,0,0,0) 90%)',
            WebkitMaskImage: 'linear-gradient(to top, rgba(0,0,0,1) 10%, rgba(0,0,0,0) 90%)'
          }}
        />

        {/* 3D TURNTABLE STAGE PEDESTAL */}
        <div 
          className="absolute transition-transform duration-100 ease-out flex items-center justify-center pointer-events-none"
          style={{
            width: '460px',
            height: '240px',
            bottom: '22px',
            transform: `rotateX(${55 + turntablePitch * 0.4}deg) rotateZ(${turntableYaw}deg)`,
            transformStyle: 'preserve-3d'
          }}
        >
          {/* Outer Illuminated Cyber Stage Ring */}
          <div 
            className="absolute inset-0 rounded-full border-2 transition-all duration-500"
            style={{
              borderColor: visualData.accentColor,
              boxShadow: `0 0 35px 5px ${visualData.glowColor}, inset 0 0 25px 2px ${visualData.glowColor}`
            }}
          />

          {/* Inner Titanium Disc Platform */}
          <div className="absolute inset-4 rounded-full bg-gradient-to-tr from-slate-900 via-slate-800 to-slate-900 border border-white/15 shadow-2xl flex items-center justify-center">
            {/* Turntable Crosshairs & Radial Markings */}
            <div className="w-full h-full rounded-full border border-white/5 opacity-50 relative flex items-center justify-center">
              <div className="absolute w-full h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />
              <div className="absolute h-full w-[1px] bg-gradient-to-b from-transparent via-white/20 to-transparent" />
              <div 
                className="w-32 h-32 rounded-full border border-dashed transition-colors duration-500"
                style={{ borderColor: visualData.accentColor, opacity: 0.5 }}
              />
            </div>
          </div>

          {/* Platform Floor Contact Shadow */}
          <div className="absolute inset-x-8 bottom-4 h-12 bg-black/80 rounded-full blur-xl" />
        </div>

        {/* HEADLIGHT PROJECTOR BEAMS (When enabled) */}
        {headlightsOn && (
          <div 
            className="absolute pointer-events-none transition-all duration-300 z-10"
            style={{
              width: '440px',
              height: '280px',
              bottom: '10px',
              left: '50%',
              transform: `translateX(-50%) perspective(900px) rotateX(${50 + turntablePitch * 0.3}deg) rotateZ(${turntableYaw * 0.6}deg)`,
              transformOrigin: 'center center'
            }}
          >
            {/* Dual Forward Light Cones */}
            <div 
              className="absolute left-16 top-0 w-32 h-64 opacity-50 blur-lg"
              style={{
                background: 'linear-gradient(170deg, rgba(200, 240, 255, 0.7) 0%, rgba(56, 189, 248, 0.25) 40%, transparent 85%)',
                clipPath: 'polygon(45% 0%, 55% 0%, 100% 100%, 0% 100%)'
              }}
            />
            <div 
              className="absolute right-16 top-0 w-32 h-64 opacity-50 blur-lg"
              style={{
                background: 'linear-gradient(190deg, rgba(200, 240, 255, 0.7) 0%, rgba(56, 189, 248, 0.25) 40%, transparent 85%)',
                clipPath: 'polygon(45% 0%, 55% 0%, 100% 100%, 0% 100%)'
              }}
            />
          </div>
        )}

        {/* ORIGINAL VEHICLE VISUAL (True 3D Floating Stage with Interactive Drag) */}
        <div 
          className="relative z-20 flex flex-col items-center justify-center transition-transform duration-100 ease-out select-none"
          style={{
            transform: `perspective(1000px) rotateY(${turntableYaw * 0.35}deg) rotateX(${turntablePitch * 0.25}deg) scale(${1 + turntablePitch * 0.005})`,
            transformStyle: 'preserve-3d'
          }}
        >
          {/* Ground Soft Contact Shadow */}
          <div 
            className="absolute bottom-2 w-[85%] h-8 bg-black/90 rounded-full blur-md -z-10 transition-transform duration-100"
            style={{
              transform: `scale(${1 + Math.abs(turntableYaw) * 0.002}) translateY(10px)`
            }}
          />

          {/* Genuine Vehicle Image Cutout with Dynamic Specular Sheen */}
          <div className="relative group max-w-[420px] sm:max-w-[520px] px-6">
            <img
              src={visualData.image}
              alt={visualData.name}
              draggable="false"
              className="w-full h-auto max-h-[250px] sm:max-h-[300px] object-contain drop-shadow-[0_20px_25px_rgba(0,0,0,0.85)] filter contrast-[1.03] transition-all"
            />

            {/* Dynamic Moving Studio Specular Sheen across vehicle body */}
            <div 
              className="absolute inset-0 pointer-events-none opacity-20 mix-blend-overlay transition-all duration-300"
              style={{
                background: `linear-gradient(${115 + turntableYaw * 0.2}deg, transparent 30%, rgba(255,255,255,0.8) ${sheenX}%, transparent ${sheenX + 25}%)`
              }}
            />
          </div>
        </div>

        {/* LEFT HUD: TELEMETRY & POWERTRAIN SPECS */}
        <div className="hidden lg:flex flex-col space-y-2 absolute left-6 top-24 z-20 pointer-events-none">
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
        <div className="hidden lg:flex flex-col space-y-2 absolute right-6 top-24 z-20 pointer-events-none">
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
          <span>Click & drag horizontally/vertically to rotate 360°</span>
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
