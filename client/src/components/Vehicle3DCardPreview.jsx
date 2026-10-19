import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Lightweight Miniature 3D Vehicle Card Viewport
 */
export default function Vehicle3DCardPreview({
  vehicle,
  isLight = true,
  className = ''
}) {
  const mountRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !vehicle) return;

    const width = container.clientWidth || 240;
    const height = container.clientHeight || 120;

    // 1. Scene
    const scene = new THREE.Scene();

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 50);
    camera.position.set(3.4, 2.2, 3.8);
    camera.lookAt(0, 0.6, 0);

    // 3. Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 4. Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, isLight ? 1.4 : 1.1);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 2.0);
    dirLight.position.set(4, 6, 5);
    scene.add(dirLight);

    const blueRim = new THREE.DirectionalLight(0x38bdf8, 1.5);
    blueRim.position.set(-5, 3, -4);
    scene.add(blueRim);

    // 5. Vehicle Geometry Generation
    const vehicleGroup = new THREE.Group();
    const lowerType = (vehicle.type || '').toLowerCase();
    const lowerName = (vehicle.name || '').toLowerCase();

    const paintColor = lowerName.includes('bolero') 
      ? 0x2563eb 
      : lowerName.includes('activa')
      ? 0xe11d48 
      : lowerName.includes('tata')
      ? 0xd97706 
      : 0x4f46e5;

    const bodyMat = new THREE.MeshStandardMaterial({ color: paintColor, metalness: 0.65, roughness: 0.3 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.9, roughness: 0.15 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x93c5fd, transmission: 0.8, transparent: true, opacity: 0.6 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
    const lightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.2 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.8 });

    const makeWheel = (r = 0.32, w = 0.18) => {
      const g = new THREE.Group();
      const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 16).rotateZ(Math.PI / 2), tireMat);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r * 0.6, w * 1.05, 12).rotateZ(Math.PI / 2), chromeMat);
      g.add(t);
      g.add(rim);
      return g;
    };

    if (lowerType.includes('two') || lowerType.includes('scooter') || lowerType.includes('bike') || lowerName.includes('activa')) {
      // Scooter
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 1.5), trimMat);
      base.position.set(0, 0.35, 0);
      vehicleGroup.add(base);

      const apron = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.9, 12), bodyMat);
      apron.position.set(0, 0.75, 0.55);
      apron.rotation.x = -0.2;
      vehicleGroup.add(apron);

      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 8).rotateZ(Math.PI / 2), chromeMat);
      bar.position.set(0, 1.25, 0.45);
      vehicleGroup.add(bar);

      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 12).rotateX(Math.PI / 2), lightMat);
      hl.position.set(0, 1.25, 0.5);
      vehicleGroup.add(hl);

      const rear = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.9), bodyMat);
      rear.position.set(0, 0.65, -0.3);
      vehicleGroup.add(rear);

      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.8), trimMat);
      seat.position.set(0, 0.92, -0.28);
      vehicleGroup.add(seat);

      const wF = makeWheel(0.28, 0.12);
      wF.position.set(0, 0.28, 0.6);
      vehicleGroup.add(wF);

      const wR = makeWheel(0.28, 0.12);
      wR.position.set(0, 0.28, -0.6);
      vehicleGroup.add(wR);
    } else if (lowerType.includes('van') || lowerType.includes('lorry') || lowerName.includes('dost')) {
      // Delivery Van
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.1), bodyMat);
      cabin.position.set(0, 1.05, 1.0);
      vehicleGroup.add(cabin);

      const win = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.55, 0.08), glassMat);
      win.position.set(0, 1.2, 1.54);
      win.rotation.x = -0.15;
      vehicleGroup.add(win);

      const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 2.1), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }));
      box.position.set(0, 1.25, -0.5);
      vehicleGroup.add(box);

      const bump = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.25, 0.25), trimMat);
      bump.position.set(0, 0.45, 1.55);
      vehicleGroup.add(bump);

      const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.08), lightMat);
      hlL.position.set(-0.55, 0.75, 1.55);
      vehicleGroup.add(hlL);

      const hlR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.08), lightMat);
      hlR.position.set(0.55, 0.75, 1.55);
      vehicleGroup.add(hlR);

      const wFL = makeWheel(0.32, 0.18);
      wFL.position.set(-0.75, 0.32, 0.9);
      vehicleGroup.add(wFL);

      const wFR = makeWheel(0.32, 0.18);
      wFR.position.set(0.75, 0.32, 0.9);
      vehicleGroup.add(wFR);

      const wRL = makeWheel(0.32, 0.22);
      wRL.position.set(-0.75, 0.32, -0.85);
      vehicleGroup.add(wRL);

      const wRR = makeWheel(0.32, 0.22);
      wRR.position.set(0.75, 0.32, -0.85);
      vehicleGroup.add(wRR);
    } else {
      // Pickup Truck
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.0, 1.1), bodyMat);
      cabin.position.set(0, 1.0, 0.75);
      vehicleGroup.add(cabin);

      const win = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.48, 0.08), glassMat);
      win.position.set(0, 1.15, 1.3);
      win.rotation.x = -0.2;
      vehicleGroup.add(win);

      // Bed
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.5, 1.8), bodyMat);
      bed.position.set(0, 0.75, -0.65);
      vehicleGroup.add(bed);

      const bump = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.25, 0.25), trimMat);
      bump.position.set(0, 0.45, 1.35);
      vehicleGroup.add(bump);

      const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.08), lightMat);
      hlL.position.set(-0.5, 0.7, 1.32);
      vehicleGroup.add(hlL);

      const hlR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.08), lightMat);
      hlR.position.set(0.5, 0.7, 1.32);
      vehicleGroup.add(hlR);

      const wFL = makeWheel(0.32, 0.2);
      wFL.position.set(-0.72, 0.32, 0.85);
      vehicleGroup.add(wFL);

      const wFR = makeWheel(0.32, 0.2);
      wFR.position.set(0.72, 0.32, 0.85);
      vehicleGroup.add(wFR);

      const wRL = makeWheel(0.32, 0.22);
      wRL.position.set(-0.72, 0.32, -0.9);
      vehicleGroup.add(wRL);

      const wRR = makeWheel(0.32, 0.22);
      wRR.position.set(0.72, 0.32, -0.9);
      vehicleGroup.add(wRR);
    }

    // Pedestal Disc
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.3, 0.08, 32),
      new THREE.MeshStandardMaterial({ color: isLight ? 0xe2e8f0 : 0x1e293b, roughness: 0.5, metalness: 0.2 })
    );
    disc.position.y = -0.04;
    scene.add(disc);

    scene.add(vehicleGroup);

    // Initial angle
    vehicleGroup.rotation.y = Math.PI / 4;

    // Hover interactive tilt
    let mouseOver = false;
    const onEnter = () => { mouseOver = true; };
    const onLeave = () => { mouseOver = false; };
    container.addEventListener('mouseenter', onEnter);
    container.addEventListener('mouseleave', onLeave);

    // Resize handling
    const onResize = () => {
      if (!container || !renderer || !camera) return;
      const w = container.clientWidth || 240;
      const h = container.clientHeight || 120;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Loop
    let animId;
    const renderLoop = () => {
      animId = requestAnimationFrame(renderLoop);
      if (vehicleGroup) {
        vehicleGroup.rotation.y += mouseOver ? 0.025 : 0.008;
      }
      renderer.render(scene, camera);
    };
    renderLoop();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      container.removeEventListener('mouseenter', onEnter);
      container.removeEventListener('mouseleave', onLeave);
      if (container && renderer.domElement) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [vehicle, isLight]);

  return (
    <div 
      ref={mountRef} 
      className={`w-full h-32 sm:h-36 rounded-2xl overflow-hidden relative ${className}`}
      title={`${vehicle?.name} 3D Preview (hover to spin faster)`}
    />
  );
}
