import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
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
import { buildRealisticVehicleModel } from './realisticVehicleModels';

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
    manufacturer: 'Mahindra Commercial',
    badge: 'Heavy Commercial Pickup',
    image: '/images/vehicles/bolero.png',
    accentColor: '#3b82f6', // Sapphire Blue
    glowColor: 'rgba(59, 130, 246, 0.45)',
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
 * Interactive 3D Fleet Showcase Studio Component
 * Features realistic 3D vehicle models rendered in WebGL with authentic textures,
 * dynamic 3D turntable, 360° mouse drag orbit, lighting beams, and telemetry HUD.
 */
export default function Vehicle3DStudio({
  vehicles = [],
  selectedVehicleId = null,
  onSelectVehicle,
  theme = 'light'
}) {
  const isLight = theme === 'light';
  const mountRef = useRef(null);

  // Active Vehicle Selection
  const activeVehicle = vehicles.find(v => Number(v.id) === Number(selectedVehicleId)) || vehicles[0] || null;
  const visualData = getVehicleVisualData(activeVehicle);

  // Studio Interactive State
  const [autoRotate, setAutoRotate] = useState(true);
  const [headlightsOn, setHeadlightsOn] = useState(true);
  const [cameraPreset, setCameraPreset] = useState('iso'); // 'iso' | 'front' | 'side' | 'rear'

  // References for Three.js objects
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rendererRef = useRef(null);
  const turntableGroupRef = useRef(null);
  const vehicleModelRef = useRef(null);
  const leftSpotRef = useRef(null);
  const rightSpotRef = useRef(null);
  const neonRingRef = useRef(null);

  // Interaction Drag state
  const isDraggingRef = useRef(false);
  const previousPointerPos = useRef({ x: 0, y: 0 });
  const cameraAngleRef = useRef({ theta: Math.PI / 4, phi: Math.PI / 3.4, radius: 5.6 });
  const targetAngleRef = useRef({ theta: Math.PI / 4, phi: Math.PI / 3.4, radius: 5.6 });

  // Initialize Three.js Scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight || 420;

    // 1. Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(4.2, 2.4, 4.2);
    camera.lookAt(0, 0.7, 0);
    cameraRef.current = camera;

    // 3. High-Quality WebGL Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    rendererRef.current = renderer;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 4. Studio Multi-Point Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.2);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.4);
    keyLight.position.set(6, 8, 7);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.6);
    rimLight.position.set(-7, 5, -6);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xa855f7, 0.8);
    fillLight.position.set(0, -3, 6);
    scene.add(fillLight);

    // 5. Turntable Pedestal
    const turntable = new THREE.Group();
    turntableGroupRef.current = turntable;
    scene.add(turntable);

    // Titanium Pedestal Disc
    const baseGeo = new THREE.CylinderGeometry(2.4, 2.5, 0.14, 48);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.8,
      roughness: 0.3
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.07;
    turntable.add(baseMesh);

    // Glowing Neon Accent Ring
    const ringGeo = new THREE.TorusGeometry(2.42, 0.03, 16, 64);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(visualData.accentColor),
      emissive: new THREE.Color(visualData.accentColor),
      emissiveIntensity: 1.6
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.01;
    neonRingRef.current = ringMesh;
    turntable.add(ringMesh);

    // Subtle Ground Grid
    const gridHelper = new THREE.GridHelper(12, 24, 0x334155, 0x1e293b);
    gridHelper.position.y = -0.08;
    scene.add(gridHelper);

    // 6. Dual Forward Headlight Spotlights
    const leftSpot = new THREE.SpotLight(0xffffff, 4.0, 14, Math.PI / 7, 0.5, 1.2);
    const rightSpot = new THREE.SpotLight(0xffffff, 4.0, 14, Math.PI / 7, 0.5, 1.2);
    leftSpot.position.set(-0.55, 0.7, 1.4);
    rightSpot.position.set(0.55, 0.7, 1.4);

    const targetL = new THREE.Object3D();
    targetL.position.set(-0.55, 0, 7);
    const targetR = new THREE.Object3D();
    targetR.position.set(0.55, 0, 7);
    turntable.add(targetL);
    turntable.add(targetR);
    leftSpot.target = targetL;
    rightSpot.target = targetR;

    turntable.add(leftSpot);
    turntable.add(rightSpot);
    leftSpotRef.current = leftSpot;
    rightSpotRef.current = rightSpot;

    // 7. Render Loop with Smooth Damping
    let animId;
    let lastTime = performance.now();

    const animate = (time) => {
      const dt = (time - lastTime) / 1000;
      lastTime = time;

      // Auto-turntable spin
      if (autoRotate && !isDraggingRef.current && turntableGroupRef.current) {
        turntableGroupRef.current.rotation.y += dt * 0.4;
      }

      // Smooth camera interpolation towards target angle
      const cur = cameraAngleRef.current;
      const tgt = targetAngleRef.current;
      cur.theta += (tgt.theta - cur.theta) * 0.08;
      cur.phi += (tgt.phi - cur.phi) * 0.08;
      cur.radius += (tgt.radius - cur.radius) * 0.08;

      // Update camera position
      camera.position.x = cur.radius * Math.sin(cur.phi) * Math.sin(cur.theta);
      camera.position.y = cur.radius * Math.cos(cur.phi);
      camera.position.z = cur.radius * Math.sin(cur.phi) * Math.cos(cur.theta);
      camera.lookAt(0, 0.7, 0);

      renderer.render(scene, camera);
      animId = requestAnimationFrame(animate);
    };

    animId = requestAnimationFrame(animate);

    // Resize Handler
    const handleResize = () => {
      if (!container || !rendererRef.current || !cameraRef.current) return;
      const w = container.clientWidth;
      const h = container.clientHeight || 420;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Update Neon Ring Color when Vehicle Changes
  useEffect(() => {
    if (neonRingRef.current) {
      neonRingRef.current.material.color.set(visualData.accentColor);
      neonRingRef.current.material.emissive.set(visualData.accentColor);
    }
  }, [visualData]);

  // Update 3D Vehicle Model on activeVehicle change
  useEffect(() => {
    const turntable = turntableGroupRef.current;
    if (!turntable) return;

    // Remove existing vehicle model
    if (vehicleModelRef.current) {
      turntable.remove(vehicleModelRef.current);
      vehicleModelRef.current.traverse((child) => {
        if (child.isMesh) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach(m => m.dispose());
          } else if (child.material) {
            child.material.dispose();
          }
        }
      });
      vehicleModelRef.current = null;
    }

    // Build fresh realistic 3D model
    const newModel = buildRealisticVehicleModel(activeVehicle);
    turntable.add(newModel);
    vehicleModelRef.current = newModel;
  }, [activeVehicle]);

  // Headlight Intensity Toggle
  useEffect(() => {
    if (leftSpotRef.current && rightSpotRef.current) {
      leftSpotRef.current.intensity = headlightsOn ? 4.5 : 0;
      rightSpotRef.current.intensity = headlightsOn ? 4.5 : 0;
    }
  }, [headlightsOn]);

  // Camera Preset Snapping
  const applyPreset = (preset) => {
    setCameraPreset(preset);
    const tgt = targetAngleRef.current;
    if (preset === 'iso') {
      tgt.theta = Math.PI / 4;
      tgt.phi = Math.PI / 3.4;
      tgt.radius = 5.6;
    } else if (preset === 'front') {
      tgt.theta = 0;
      tgt.phi = Math.PI / 2.3;
      tgt.radius = 5.2;
    } else if (preset === 'side') {
      tgt.theta = Math.PI / 2;
      tgt.phi = Math.PI / 2.4;
      tgt.radius = 5.4;
    } else if (preset === 'rear') {
      tgt.theta = Math.PI;
      tgt.phi = Math.PI / 2.3;
      tgt.radius = 5.2;
    } else if (preset === 'top') {
      tgt.theta = Math.PI / 4;
      tgt.phi = 0.25;
      tgt.radius = 6.2;
    }
  };

  // Pointer Drag Handlers for 360° Orbit
  const handlePointerDown = (e) => {
    isDraggingRef.current = true;
    previousPointerPos.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - previousPointerPos.current.x;
    const dy = e.clientY - previousPointerPos.current.y;
    previousPointerPos.current = { x: e.clientX, y: e.clientY };

    const tgt = targetAngleRef.current;
    tgt.theta -= dx * 0.008;
    tgt.phi = Math.max(0.15, Math.min(Math.PI / 2 - 0.05, tgt.phi - dy * 0.006));
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
  };

  const handleWheel = (e) => {
    const tgt = targetAngleRef.current;
    tgt.radius = Math.max(3.2, Math.min(8.5, tgt.radius + e.deltaY * 0.004));
  };

  return (
    <div className="relative rounded-[28px] overflow-hidden border border-slate-800/80 shadow-2xl bg-[#070b14] text-white select-none">
      {/* Background Studio Glow */}
      <div 
        className="absolute inset-0 pointer-events-none transition-all duration-700 opacity-50"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${visualData.glowColor} 0%, rgba(7, 11, 20, 0) 70%)`
        }}
      />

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
                <span>Realistic 3D WebGL Model</span>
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
              onClick={() => applyPreset('rear')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                cameraPreset === 'rear' ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Rear
            </button>
          </div>
        </div>
      </div>

      {/* THREE.JS 3D CANVAS VIEWPORT */}
      <div 
        ref={mountRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onWheel={handleWheel}
        className="relative w-full h-[380px] sm:h-[450px] cursor-grab active:cursor-grabbing touch-none select-none overflow-hidden"
      >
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
          <span>Click & drag to orbit 360° • Scroll wheel to zoom</span>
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
