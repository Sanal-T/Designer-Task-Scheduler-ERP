import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { 
  RotateCw, 
  Lightbulb, 
  Maximize2, 
  RefreshCw, 
  Sparkles, 
  Truck, 
  Gauge, 
  Fuel, 
  ShieldCheck, 
  MapPin, 
  Eye,
  Camera,
  Layers
} from 'lucide-react';

/**
 * Procedural 3D Vehicle Builder using Three.js Standard & Physical Geometries
 */
function createVehicleMesh(vehicleType = '', vehicleName = '') {
  const root = new THREE.Group();
  const lowerType = (vehicleType || '').toLowerCase();
  const lowerName = (vehicleName || '').toLowerCase();

  // Palette Materials
  const paintColor = lowerName.includes('bolero') 
    ? 0x2563eb // Royal Sapphire Blue
    : lowerName.includes('activa')
    ? 0xe11d48 // Ruby Crimson Red
    : lowerName.includes('tata')
    ? 0xd97706 // Amber Gold
    : 0x4f46e5 // Indigo Violet

  const bodyMat = new THREE.MeshStandardMaterial({
    color: paintColor,
    metalness: 0.7,
    roughness: 0.25,
  });

  const bodyTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.4,
    roughness: 0.5
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    metalness: 0.1,
    roughness: 0.1,
    transmission: 0.85,
    transparent: true,
    opacity: 0.65
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    metalness: 0.95,
    roughness: 0.1
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.85,
    metalness: 0.1
  });

  const lightGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 1.2
  });

  const tailLightGlowMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.9
  });

  const createWheel = (radius = 0.35, width = 0.22) => {
    const wheel = new THREE.Group();
    // Tire
    const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 24);
    tireGeo.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    wheel.add(tire);
    // Rim
    const rimGeo = new THREE.CylinderGeometry(radius * 0.65, radius * 0.65, width * 1.05, 16);
    rimGeo.rotateZ(Math.PI / 2);
    const rim = new THREE.Mesh(rimGeo, chromeMat);
    wheel.add(rim);
    // Hubcap center
    const capGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width * 1.15, 12);
    capGeo.rotateZ(Math.PI / 2);
    const cap = new THREE.Mesh(capGeo, bodyTrimMat);
    wheel.add(cap);
    return wheel;
  };

  // -----------------------------------------------------------
  // 1. TWO WHEELER / SCOOTER (Honda Activa 6G)
  // -----------------------------------------------------------
  if (lowerType.includes('two') || lowerType.includes('scooter') || lowerType.includes('bike') || lowerName.includes('activa')) {
    const scooter = new THREE.Group();

    // Main Chassis Base
    const baseGeo = new THREE.BoxGeometry(0.5, 0.25, 1.8);
    const base = new THREE.Mesh(baseGeo, bodyTrimMat);
    base.position.set(0, 0.4, 0);
    scooter.add(base);

    // Front Apron / Cowl
    const apronGeo = new THREE.CylinderGeometry(0.3, 0.35, 1.1, 16);
    const apron = new THREE.Mesh(apronGeo, bodyMat);
    apron.position.set(0, 0.9, 0.65);
    apron.rotation.x = -0.2;
    scooter.add(apron);

    // Handlebar & Headlight
    const barGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.9, 12);
    barGeo.rotateZ(Math.PI / 2);
    const bar = new THREE.Mesh(barGeo, chromeMat);
    bar.position.set(0, 1.45, 0.55);
    scooter.add(bar);

    const headLightGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.1, 16);
    headLightGeo.rotateX(Math.PI / 2);
    const headlight = new THREE.Mesh(headLightGeo, lightGlowMat);
    headlight.position.set(0, 1.45, 0.62);
    scooter.add(headlight);

    // Rear Body & Seat
    const rearBodyGeo = new THREE.BoxGeometry(0.65, 0.55, 1.1);
    const rearBody = new THREE.Mesh(rearBodyGeo, bodyMat);
    rearBody.position.set(0, 0.75, -0.4);
    scooter.add(rearBody);

    const seatGeo = new THREE.BoxGeometry(0.45, 0.16, 0.95);
    const seat = new THREE.Mesh(seatGeo, bodyTrimMat);
    seat.position.set(0, 1.08, -0.35);
    scooter.add(seat);

    // Grab Rail
    const railGeo = new THREE.TorusGeometry(0.2, 0.03, 8, 16, Math.PI);
    railGeo.rotateX(-Math.PI / 2);
    const rail = new THREE.Mesh(railGeo, chromeMat);
    rail.position.set(0, 1.12, -0.85);
    scooter.add(rail);

    // Front & Rear Wheels
    const frontWheel = createWheel(0.32, 0.14);
    frontWheel.position.set(0, 0.32, 0.75);
    scooter.add(frontWheel);

    const rearWheel = createWheel(0.32, 0.14);
    rearWheel.position.set(0, 0.32, -0.75);
    scooter.add(rearWheel);

    // Exhaust Pipe
    const exhaustGeo = new THREE.CylinderGeometry(0.05, 0.06, 0.8, 12);
    exhaustGeo.rotateX(Math.PI / 2);
    const exhaust = new THREE.Mesh(exhaustGeo, chromeMat);
    exhaust.position.set(0.32, 0.35, -0.45);
    scooter.add(exhaust);

    // Rear Taillight
    const tailLightGeo = new THREE.BoxGeometry(0.3, 0.1, 0.05);
    const tailLight = new THREE.Mesh(tailLightGeo, tailLightGlowMat);
    tailLight.position.set(0, 0.95, -0.96);
    scooter.add(tailLight);

    root.add(scooter);
    return root;
  }

  // -----------------------------------------------------------
  // 2. ENCLOSED DELIVERY VAN / BOX LORRY (Ashok Leyland Dost+)
  // -----------------------------------------------------------
  if (lowerType.includes('van') || lowerType.includes('lorry') || lowerName.includes('dost')) {
    const truck = new THREE.Group();

    // Chassis Frame
    const frameGeo = new THREE.BoxGeometry(1.4, 0.25, 3.8);
    const frame = new THREE.Mesh(frameGeo, bodyTrimMat);
    frame.position.set(0, 0.45, 0);
    truck.add(frame);

    // Driver Cabin
    const cabinGeo = new THREE.BoxGeometry(1.6, 1.25, 1.2);
    const cabin = new THREE.Mesh(cabinGeo, bodyMat);
    cabin.position.set(0, 1.2, 1.2);
    truck.add(cabin);

    // Cabin Windshield
    const windshieldGeo = new THREE.BoxGeometry(1.45, 0.65, 0.1);
    const windshield = new THREE.Mesh(windshieldGeo, glassMat);
    windshield.position.set(0, 1.35, 1.81);
    windshield.rotation.x = -0.15;
    truck.add(windshield);

    // Enclosed Container Body
    const containerGeo = new THREE.BoxGeometry(1.7, 1.6, 2.4);
    const containerMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      metalness: 0.3,
      roughness: 0.4
    });
    const container = new THREE.Mesh(containerGeo, containerMat);
    container.position.set(0, 1.45, -0.6);
    truck.add(container);

    // Decorative Container Corrugation Bands
    for (let z = -1.6; z <= 0.4; z += 0.4) {
      const ribGeo = new THREE.BoxGeometry(1.72, 1.5, 0.05);
      const rib = new THREE.Mesh(ribGeo, chromeMat);
      rib.position.set(0, 1.45, z);
      truck.add(rib);
    }

    // Front Bumper & Grille
    const bumperGeo = new THREE.BoxGeometry(1.7, 0.3, 0.35);
    const bumper = new THREE.Mesh(bumperGeo, bodyTrimMat);
    bumper.position.set(0, 0.5, 1.85);
    truck.add(bumper);

    const grilleGeo = new THREE.BoxGeometry(0.8, 0.25, 0.05);
    const grille = new THREE.Mesh(grilleGeo, chromeMat);
    grille.position.set(0, 0.85, 1.82);
    truck.add(grille);

    // Dual Headlights
    const hlGeo = new THREE.BoxGeometry(0.25, 0.2, 0.1);
    const hlLeft = new THREE.Mesh(hlGeo, lightGlowMat);
    hlLeft.position.set(-0.65, 0.85, 1.82);
    truck.add(hlLeft);

    const hlRight = new THREE.Mesh(hlGeo, lightGlowMat);
    hlRight.position.set(0.65, 0.85, 1.82);
    truck.add(hlRight);

    // Taillights
    const tlGeo = new THREE.BoxGeometry(0.2, 0.15, 0.05);
    const tlLeft = new THREE.Mesh(tlGeo, tailLightGlowMat);
    tlLeft.position.set(-0.65, 0.7, -1.82);
    truck.add(tlLeft);

    const tlRight = new THREE.Mesh(tlGeo, tailLightGlowMat);
    tlRight.position.set(0.65, 0.7, -1.82);
    truck.add(tlRight);

    // 4 Wheels
    const wFL = createWheel(0.38, 0.22);
    wFL.position.set(-0.85, 0.38, 1.1);
    truck.add(wFL);

    const wFR = createWheel(0.38, 0.22);
    wFR.position.set(0.85, 0.38, 1.1);
    truck.add(wFR);

    const wRL = createWheel(0.38, 0.26);
    wRL.position.set(-0.85, 0.38, -1.0);
    truck.add(wRL);

    const wRR = createWheel(0.38, 0.26);
    wRR.position.set(0.85, 0.38, -1.0);
    truck.add(wRR);

    root.add(truck);
    return root;
  }

  // -----------------------------------------------------------
  // 3. PICKUP TRUCK / MINI TRUCK (Mahindra Bolero Maxi / Tata Ace)
  // -----------------------------------------------------------
  const pickup = new THREE.Group();

  // Chassis
  const pChassisGeo = new THREE.BoxGeometry(1.5, 0.25, 3.6);
  const pChassis = new THREE.Mesh(pChassisGeo, bodyTrimMat);
  pChassis.position.set(0, 0.45, 0);
  pickup.add(pChassis);

  // Cabin
  const pCabinGeo = new THREE.BoxGeometry(1.55, 1.15, 1.3);
  const pCabin = new THREE.Mesh(pCabinGeo, bodyMat);
  pCabin.position.set(0, 1.15, 0.85);
  pickup.add(pCabin);

  // Windshield
  const pWindshieldGeo = new THREE.BoxGeometry(1.4, 0.55, 0.08);
  const pWindshield = new THREE.Mesh(pWindshieldGeo, glassMat);
  pWindshield.position.set(0, 1.3, 1.51);
  pWindshield.rotation.x = -0.22;
  pickup.add(pWindshield);

  // Open Cargo Bed
  const bedFloorGeo = new THREE.BoxGeometry(1.55, 0.1, 2.0);
  const bedFloor = new THREE.Mesh(bedFloorGeo, bodyTrimMat);
  bedFloor.position.set(0, 0.65, -0.8);
  pickup.add(bedFloor);

  // Cargo Bed Side Walls
  const wallLGeo = new THREE.BoxGeometry(0.08, 0.6, 2.0);
  const wallL = new THREE.Mesh(wallLGeo, bodyMat);
  wallL.position.set(-0.74, 0.95, -0.8);
  pickup.add(wallL);

  const wallRGeo = new THREE.BoxGeometry(0.08, 0.6, 2.0);
  const wallR = new THREE.Mesh(wallRGeo, bodyMat);
  wallR.position.set(0.74, 0.95, -0.8);
  pickup.add(wallR);

  const wallBackGeo = new THREE.BoxGeometry(1.55, 0.6, 0.08);
  const wallBack = new THREE.Mesh(wallBackGeo, bodyMat);
  wallBack.position.set(0, 0.95, -1.8);
  pickup.add(wallBack);

  // Tubular Roll Bar behind Cabin
  const rollBarGeo = new THREE.TorusGeometry(0.65, 0.04, 8, 16, Math.PI);
  rollBarGeo.rotateX(-Math.PI / 2);
  const rollBar = new THREE.Mesh(rollBarGeo, chromeMat);
  rollBar.position.set(0, 1.7, 0.15);
  pickup.add(rollBar);

  // Front Bumper & Metallic Grille
  const pBumperGeo = new THREE.BoxGeometry(1.65, 0.3, 0.3);
  const pBumper = new THREE.Mesh(pBumperGeo, bodyTrimMat);
  pBumper.position.set(0, 0.5, 1.55);
  pickup.add(pBumper);

  const pGrilleGeo = new THREE.BoxGeometry(0.9, 0.25, 0.05);
  const pGrille = new THREE.Mesh(pGrilleGeo, chromeMat);
  pGrille.position.set(0, 0.8, 1.52);
  pickup.add(pGrille);

  // Headlights
  const pHlGeo = new THREE.BoxGeometry(0.24, 0.2, 0.08);
  const pHlLeft = new THREE.Mesh(pHlGeo, lightGlowMat);
  pHlLeft.position.set(-0.6, 0.8, 1.52);
  pickup.add(pHlLeft);

  const pHlRight = new THREE.Mesh(pHlGeo, lightGlowMat);
  pHlRight.position.set(0.6, 0.8, 1.52);
  pickup.add(pHlRight);

  // Taillights
  const pTlGeo = new THREE.BoxGeometry(0.18, 0.15, 0.05);
  const pTlLeft = new THREE.Mesh(pTlGeo, tailLightGlowMat);
  pTlLeft.position.set(-0.65, 0.7, -1.85);
  pickup.add(pTlLeft);

  const pTlRight = new THREE.Mesh(pTlGeo, tailLightGlowMat);
  pTlRight.position.set(0.65, 0.7, -1.85);
  pickup.add(pTlRight);

  // 4 Robust All-Terrain Wheels
  const pwFL = createWheel(0.38, 0.24);
  pwFL.position.set(-0.82, 0.38, 0.95);
  pickup.add(pwFL);

  const pwFR = createWheel(0.38, 0.24);
  pwFR.position.set(0.82, 0.38, 0.95);
  pickup.add(pwFR);

  const pwRL = createWheel(0.38, 0.26);
  pwRL.position.set(-0.82, 0.38, -1.05);
  pickup.add(pwRL);

  const pwRR = createWheel(0.38, 0.26);
  pwRR.position.set(0.82, 0.38, -1.05);
  pickup.add(pwRR);

  root.add(pickup);
  return root;
}

/**
 * Interactive 3D Fleet Showcase Studio Component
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

  // 3D Controls State
  const [autoRotate, setAutoRotate] = useState(true);
  const [headlightsOn, setHeadlightsOn] = useState(true);
  const [cameraPreset, setCameraPreset] = useState('iso'); // 'iso' | 'front' | 'side'

  // References for Animation & Scene objects
  const sceneRef = useRef(null);
  const rendererRef = useRef(null);
  const vehicleGroupRef = useRef(null);
  const lightsRef = useRef({ leftSpot: null, rightSpot: null });
  const isDraggingRef = useRef(false);
  const previousMousePositionRef = useRef({ x: 0, y: 0 });
  const rotationVelocityRef = useRef({ x: 0, y: 0.005 });

  // Initialize Three.js Scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight || 360;

    // 1. Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(3.8, 2.4, 4.2);
    camera.lookAt(0, 0.8, 0);

    // 3. Renderer with high DPR and shadows
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    rendererRef.current = renderer;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 4. Studio Lighting
    const ambientLight = new THREE.AmbientLight(isLight ? 0xffffff : 0xe2e8f0, isLight ? 1.4 : 1.1);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.2);
    keyLight.position.set(5, 7, 6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.8);
    rimLight.position.set(-6, 4, -5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xa855f7, 0.9);
    fillLight.position.set(0, -2, 5);
    scene.add(fillLight);

    // 5. Dual Forward Headlight Spotlights
    const leftSpot = new THREE.SpotLight(0xfff7ed, 4.0, 14, Math.PI / 6, 0.4, 1.2);
    leftSpot.position.set(-0.6, 0.85, 1.8);
    leftSpot.target.position.set(-0.6, 0.1, 7);
    scene.add(leftSpot);
    scene.add(leftSpot.target);

    const rightSpot = new THREE.SpotLight(0xfff7ed, 4.0, 14, Math.PI / 6, 0.4, 1.2);
    rightSpot.position.set(0.6, 0.85, 1.8);
    rightSpot.target.position.set(0.6, 0.1, 7);
    scene.add(rightSpot);
    scene.add(rightSpot.target);

    lightsRef.current = { leftSpot, rightSpot };

    // 6. Turntable Studio Stage & Ground Grid Ring
    const stageGroup = new THREE.Group();

    // Circular Pedestal
    const discGeo = new THREE.CylinderGeometry(2.8, 2.9, 0.12, 48);
    const discMat = new THREE.MeshStandardMaterial({
      color: isLight ? 0xf8fafc : 0x0f172a,
      roughness: 0.25,
      metalness: 0.6
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.y = -0.06;
    stageGroup.add(disc);

    // Neon Accent Ring
    const ringGeo = new THREE.TorusGeometry(2.82, 0.035, 16, 64);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.01;
    stageGroup.add(ring);

    // Subtle Ground Grid
    const grid = new THREE.GridHelper(7, 18, 0xf59e0b, isLight ? 0xe2e8f0 : 0x1e293b);
    grid.position.y = -0.065;
    stageGroup.add(grid);

    scene.add(stageGroup);

    // 7. Interactive Mouse / Touch Drag Orbit Handling
    const handlePointerDown = (e) => {
      isDraggingRef.current = true;
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      previousMousePositionRef.current = { x: clientX, y: clientY };
    };

    const handlePointerMove = (e) => {
      if (!isDraggingRef.current || !vehicleGroupRef.current) return;
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;

      const deltaX = clientX - previousMousePositionRef.current.x;
      const deltaY = clientY - previousMousePositionRef.current.y;

      vehicleGroupRef.current.rotation.y += deltaX * 0.008;
      
      // Gentle camera pitch constraint
      camera.position.y = Math.max(1.0, Math.min(4.5, camera.position.y - deltaY * 0.01));
      camera.lookAt(0, 0.8, 0);

      previousMousePositionRef.current = { x: clientX, y: clientY };
    };

    const handlePointerUp = () => {
      isDraggingRef.current = false;
    };

    const domElement = renderer.domElement;
    domElement.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('mousemove', handlePointerMove);
    window.addEventListener('mouseup', handlePointerUp);
    domElement.addEventListener('touchstart', handlePointerDown, { passive: true });
    window.addEventListener('touchmove', handlePointerMove, { passive: true });
    window.addEventListener('touchend', handlePointerUp);

    // Handle Resize
    const handleResize = () => {
      if (!container || !renderer || !camera) return;
      const w = container.clientWidth;
      const h = container.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Animation Loop
    let animationFrameId;
    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      if (autoRotate && !isDraggingRef.current && vehicleGroupRef.current) {
        vehicleGroupRef.current.rotation.y += 0.007;
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      domElement.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mouseup', handlePointerUp);
      domElement.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('touchmove', handlePointerMove);
      window.removeEventListener('touchend', handlePointerUp);
      if (container && renderer.domElement) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [isLight]);

  // Load/Replace Vehicle Mesh when activeVehicle changes
  useEffect(() => {
    if (!sceneRef.current || !activeVehicle) return;

    // Remove previous vehicle
    if (vehicleGroupRef.current) {
      sceneRef.current.remove(vehicleGroupRef.current);
    }

    // Build fresh procedural 3D model
    const vehicleMesh = createVehicleMesh(activeVehicle.type, activeVehicle.name);
    vehicleMesh.position.set(0, 0.02, 0);
    sceneRef.current.add(vehicleMesh);
    vehicleGroupRef.current = vehicleMesh;
  }, [activeVehicle]);

  // Toggle Headlights
  useEffect(() => {
    if (lightsRef.current.leftSpot && lightsRef.current.rightSpot) {
      const intensity = headlightsOn ? 4.5 : 0;
      lightsRef.current.leftSpot.intensity = intensity;
      lightsRef.current.rightSpot.intensity = intensity;
    }
  }, [headlightsOn]);

  // Reset Camera View
  const handleResetCamera = (preset = 'iso') => {
    setCameraPreset(preset);
    if (!rendererRef.current || !sceneRef.current) return;
    const camera = rendererRef.current.camera || sceneRef.current.children.find(c => c.isCamera);
    if (!vehicleGroupRef.current) return;

    if (preset === 'iso') {
      vehicleGroupRef.current.rotation.set(0, Math.PI / 4, 0);
    } else if (preset === 'front') {
      vehicleGroupRef.current.rotation.set(0, 0, 0);
    } else if (preset === 'side') {
      vehicleGroupRef.current.rotation.set(0, Math.PI / 2, 0);
    }
  };

  if (!activeVehicle) return null;

  return (
    <div className={`relative w-full rounded-3xl border shadow-xl overflow-hidden transition-all ${
      isLight 
        ? 'bg-gradient-to-br from-slate-900 via-[#0f172a] to-[#020617] text-white border-slate-700/60 shadow-slate-900/10' 
        : 'bg-gradient-to-br from-[#0d1117] via-[#161b22] to-[#090d13] text-white border-amber-500/20 shadow-2xl'
    }`}>
      {/* Top Floating HUD Bar */}
      <div className="absolute top-4 left-4 right-4 z-20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pointer-events-none">
        
        {/* Active Vehicle Spec Badge */}
        <div className="flex items-center space-x-3 pointer-events-auto">
          <div className="h-10 w-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-400 text-slate-950 font-black flex items-center justify-center shadow-lg shadow-amber-500/30">
            <Truck className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">
                3D Fleet Digital Twin
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                activeVehicle.status === 'available'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
              }`}>
                {activeVehicle.status === 'available' ? 'Ready for Dispatch' : 'On Road Trip'}
              </span>
            </div>
            <h3 className="font-heading font-black text-base sm:text-lg text-white tracking-tight flex items-center space-x-2">
              <span>{activeVehicle.name}</span>
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30">
                {activeVehicle.reg_no}
              </span>
            </h3>
          </div>
        </div>

        {/* 3D Studio Action Controls */}
        <div className="flex items-center space-x-1.5 self-end sm:self-auto pointer-events-auto backdrop-blur-md bg-white/[0.08] p-1 rounded-2xl border border-white/10 shadow-lg">
          {/* Turntable Auto-Rotate Toggle */}
          <button
            type="button"
            onClick={() => setAutoRotate(!autoRotate)}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition active:scale-95 cursor-pointer ${
              autoRotate ? 'bg-amber-500 text-slate-950 shadow-md font-extrabold' : 'text-slate-300 hover:text-white hover:bg-white/10'
            }`}
            title="Toggle 360° Turntable Rotation"
          >
            <RotateCw className={`w-3.5 h-3.5 ${autoRotate ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{autoRotate ? 'Rotating' : 'Rotate'}</span>
          </button>

          {/* Headlights Toggle */}
          <button
            type="button"
            onClick={() => setHeadlightsOn(!headlightsOn)}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition active:scale-95 cursor-pointer ${
              headlightsOn ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'text-slate-400 hover:text-white hover:bg-white/10'
            }`}
            title="Toggle Headlight Beams"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Lights</span>
          </button>

          {/* Quick Camera Angle Views */}
          <div className="h-4 w-[1px] bg-white/20 mx-1" />
          <button
            type="button"
            onClick={() => handleResetCamera('iso')}
            className="px-2 py-1.5 rounded-lg text-xs font-bold text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            title="Isometric View"
          >
            3D
          </button>
          <button
            type="button"
            onClick={() => handleResetCamera('front')}
            className="px-2 py-1.5 rounded-lg text-xs font-bold text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            title="Front View"
          >
            Front
          </button>
          <button
            type="button"
            onClick={() => handleResetCamera('side')}
            className="px-2 py-1.5 rounded-lg text-xs font-bold text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            title="Side View"
          >
            Side
          </button>
        </div>
      </div>

      {/* 3D WebGL Canvas Viewport */}
      <div 
        ref={mountRef} 
        className="w-full h-[280px] sm:h-[340px] md:h-[380px] cursor-grab active:cursor-grabbing relative z-10"
        title="Click & Drag to rotate vehicle 360° in 3D studio"
      />

      {/* Bottom Floating Fleet Switcher Strip */}
      <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-col md:flex-row md:items-center justify-between gap-2.5 pointer-events-none">
        
        {/* Interaction Hint */}
        <div className="text-[11px] font-bold text-slate-400/80 flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-black/40 backdrop-blur-md border border-white/5 pointer-events-auto self-start">
          <Sparkles className="w-3 h-3 text-amber-400" />
          <span>Click & drag model to rotate 360°</span>
        </div>

        {/* Quick Fleet Vehicle Selector Pills */}
        <div className="flex items-center space-x-2 overflow-x-auto pb-1 max-w-full pointer-events-auto">
          {vehicles.map((v) => {
            const isSelected = Number(v.id) === Number(activeVehicle.id);
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => onSelectVehicle && onSelectVehicle(v.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center space-x-2 shrink-0 cursor-pointer backdrop-blur-md active:scale-95 ${
                  isSelected
                    ? 'bg-amber-500 text-slate-950 font-black shadow-lg shadow-amber-500/30 ring-2 ring-amber-400/80'
                    : 'bg-white/10 hover:bg-white/20 text-white border border-white/10'
                }`}
              >
                <span>{v.name}</span>
                <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
                  isSelected ? 'bg-black/20 text-slate-950 font-black' : 'bg-black/30 text-amber-400'
                }`}>
                  {v.reg_no}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
