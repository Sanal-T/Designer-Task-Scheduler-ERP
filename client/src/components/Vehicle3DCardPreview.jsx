import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Sparkles, CheckCircle2 } from 'lucide-react';
import { getVehicleVisualData } from './Vehicle3DStudio';
import { buildRealisticVehicleModel } from './realisticVehicleModels';

/**
 * Lightweight Realistic 3D Miniature Vehicle Card Viewport
 * Powered by WebGL & Three.js with authentic automotive textures and interactive hover rotation.
 */
export default function Vehicle3DCardPreview({
  vehicle,
  isLight = true,
  className = ''
}) {
  const mountRef = useRef(null);
  const visualData = getVehicleVisualData(vehicle);
  const isHoveredRef = useRef(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !vehicle) return;

    const width = container.clientWidth || 240;
    const height = container.clientHeight || 150;

    // 1. Scene
    const scene = new THREE.Scene();

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 50);
    camera.position.set(3.4, 1.9, 3.6);
    camera.lookAt(0, 0.6, 0);

    // 3. Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 4. Studio Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, isLight ? 1.4 : 1.2);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 2.2);
    dirLight.position.set(4, 6, 5);
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.6);
    rimLight.position.set(-5, 4, -4);
    scene.add(rimLight);

    // 5. Mini Turntable Platform
    const turntable = new THREE.Group();
    scene.add(turntable);

    // Platform Base
    const baseGeo = new THREE.CylinderGeometry(1.9, 1.95, 0.08, 32);
    const baseMat = new THREE.MeshStandardMaterial({
      color: isLight ? 0xe2e8f0 : 0x1e293b,
      metalness: 0.6,
      roughness: 0.4
    });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = -0.04;
    turntable.add(base);

    // Neon Accent Ring
    const ringGeo = new THREE.TorusGeometry(1.92, 0.02, 8, 32);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(visualData.accentColor),
      emissive: new THREE.Color(visualData.accentColor),
      emissiveIntensity: 1.2
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.01;
    turntable.add(ring);

    // 6. Build Realistic 3D Model
    const model = buildRealisticVehicleModel(vehicle);
    turntable.add(model);

    // 7. Animation Loop
    let animId;
    let lastTime = performance.now();

    const animate = (time) => {
      const dt = (time - lastTime) / 1000;
      lastTime = time;

      // Accelerated rotation on mouse hover
      const speed = isHoveredRef.current ? 1.6 : 0.4;
      turntable.rotation.y += dt * speed;

      renderer.render(scene, camera);
      animId = requestAnimationFrame(animate);
    };

    animId = requestAnimationFrame(animate);

    // Resize handler
    const handleResize = () => {
      if (!container || !renderer) return;
      const w = container.clientWidth || 240;
      const h = container.clientHeight || 150;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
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
  }, [vehicle, isLight]);

  return (
    <div
      onMouseEnter={() => { isHoveredRef.current = true; }}
      onMouseLeave={() => { isHoveredRef.current = false; }}
      className={`relative w-full h-[155px] sm:h-[175px] rounded-2xl overflow-hidden flex items-center justify-center select-none transition-all duration-300 ${
        isLight 
          ? 'bg-gradient-to-b from-slate-100/90 to-slate-200/90 border border-slate-200/90' 
          : 'bg-gradient-to-b from-[#1c2128] to-[#0d1117] border border-white/5'
      } ${className}`}
    >
      {/* 3D WebGL Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full pointer-events-none" />

      {/* OEM Model Badge */}
      <div className="absolute top-2.5 left-2.5 z-10 flex items-center space-x-1 px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider bg-black/60 text-slate-200 backdrop-blur-md border border-white/10 shadow-sm">
        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />
        <span>3D Real Model</span>
      </div>

      {/* Manufacturer Tag */}
      <div className="absolute top-2.5 right-2.5 z-10 text-[9px] font-bold text-slate-400">
        {visualData.manufacturer.split(' ')[0]}
      </div>

      {/* Hover action prompt */}
      <div className="absolute bottom-2 right-2 z-10 px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider bg-amber-500 text-black backdrop-blur-md shadow-md opacity-0 group-hover/canvas:opacity-100 transition-opacity flex items-center space-x-1 pointer-events-none">
        <Sparkles className="w-2.5 h-2.5" />
        <span>Inspect 360°</span>
      </div>
    </div>
  );
}
