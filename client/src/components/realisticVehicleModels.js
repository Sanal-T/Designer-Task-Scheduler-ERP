import * as THREE from 'three';

/**
 * Procedural & Photographic Texture Generators for Authentic Automotive Realism
 */

// Helper to create an HTML5 canvas and return its 2D context
function create2DCanvas(width = 512, height = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

/**
 * 1. Tata Ace Front Fascia Texture
 * Features: Authentic curved fascia, round chrome-ringed headlamps, amber indicators,
 * honeycomb radiator grille with chrome Tata emblem, "GOLD" script badge, and IND license plate.
 */
function createTataAceFrontTexture() {
  const { canvas, ctx } = create2DCanvas(1024, 1024);

  // Pristine Arctic White Body Paint
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 1024, 1024);

  // Soft metallic car paint gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0, 'rgba(255,255,255,0.6)');
  grad.addColorStop(0.5, 'rgba(240,244,248,0.2)');
  grad.addColorStop(1, 'rgba(203,213,225,0.4)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Upper Windshield Scuttle / Wiper Tray Seam
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 1024, 30);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 26, 1024, 6);

  // Central Honeycomb Radiator Grille
  const grilleX = 260, grilleY = 460, grilleW = 504, grilleH = 220;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(grilleX, grilleY, grilleW, grilleH, 24);
  ctx.fill();

  // Grille Honeycomb Mesh Pattern
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  for (let x = grilleX + 15; x < grilleX + grilleW - 10; x += 22) {
    for (let y = grilleY + 15; y < grilleY + grilleH - 10; y += 18) {
      ctx.strokeRect(x, y, 14, 10);
    }
  }

  // Grille Chrome Trim Border
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(grilleX - 2, grilleY - 2, grilleW + 4, grilleH + 4, 26);
  ctx.stroke();

  // Metallic Chrome TATA Motors Emblem (Center of Grille)
  const cx = 512, cy = 570;
  // Outer Ring
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Tata 'T' Stylized Logo Inside
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx - 24, cy - 20);
  ctx.lineTo(cx + 24, cy - 20);
  ctx.lineTo(cx + 12, cy - 10);
  ctx.lineTo(cx + 8, cy + 28);
  ctx.lineTo(cx - 8, cy + 28);
  ctx.lineTo(cx - 12, cy - 10);
  ctx.closePath();
  ctx.fill();

  // Left Headlamp Unit (Iconic Round Headlight with Chrome Bezel)
  const drawHeadlamp = (hx, hy) => {
    // Chrome Bezel
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(hx, hy, 84, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Reflector Cup (Silver metallic mirror dish)
    const refGrad = ctx.createRadialGradient(hx - 15, hy - 15, 10, hx, hy, 72);
    refGrad.addColorStop(0, '#ffffff');
    refGrad.addColorStop(0.4, '#e2e8f0');
    refGrad.addColorStop(0.8, '#94a3b8');
    refGrad.addColorStop(1, '#475569');
    ctx.fillStyle = refGrad;
    ctx.beginPath();
    ctx.arc(hx, hy, 72, 0, Math.PI * 2);
    ctx.fill();

    // Glass Lens Prismatic Refractor Flutes
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    for (let i = -50; i <= 50; i += 12) {
      ctx.beginPath();
      ctx.moveTo(hx + i, hy - 50);
      ctx.lineTo(hx + i, hy + 50);
      ctx.stroke();
    }

    // Central Halogen/LED Emitter Bulb
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(hx, hy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Amber Turn Indicator Lamp Beside
    const indX = hx > 512 ? hx + 95 : hx - 95;
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(indX, hy, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 4;
    ctx.stroke();
  };

  drawHeadlamp(160, 570); // Left
  drawHeadlamp(864, 570); // Right

  // Golden "GOLD" Metallic Badge
  ctx.font = '900 48px sans-serif';
  ctx.fillStyle = '#d97706';
  ctx.fillText('GOLD', 300, 390);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('GOLD', 298, 388);

  // "TATA ACE" Script (Left side)
  ctx.font = '800 36px sans-serif';
  ctx.fillStyle = '#1e293b';
  ctx.fillText('TATA ACE', 120, 390);

  // Lower Bumper & License Plate Area
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 800, 1024, 224);

  // Bumper Bevel Highlight
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 800, 1024, 12);

  // Lower Air Dam Vents
  ctx.fillStyle = '#020617';
  ctx.beginPath();
  ctx.roundRect(160, 860, 704, 70, 12);
  ctx.fill();

  // Yellow Commercial IND License Plate (KL-07-CD-4521)
  const plateX = 362, plateY = 875, plateW = 300, plateH = 75;
  ctx.fillStyle = '#eab308'; // Commercial Yellow
  ctx.beginPath();
  ctx.roundRect(plateX, plateY, plateW, plateH, 10);
  ctx.fill();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Blue IND Hologram Band
  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  ctx.roundRect(plateX, plateY, 34, plateH, [10, 0, 0, 10]);
  ctx.fill();
  ctx.font = '900 13px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('IND', plateX + 5, plateY + 44);

  // Registration Number
  ctx.font = '900 32px monospace';
  ctx.fillStyle = '#000000';
  ctx.fillText('KL-07-CD-4521', plateX + 46, plateY + 48);

  return new THREE.CanvasTexture(canvas);
}

/**
 * 2. Tata Ace Side Door & Cargo Bed Texture
 */
function createTataAceSideTexture(isLeft = true) {
  const { canvas, ctx } = create2DCanvas(1024, 512);

  // White base paint
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 1024, 512);

  // Cabin Section (Left 420px) vs Bed Section (Right 604px)
  const cabinW = 420;

  // Door Panel Seam Line
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cabinW, 40);
  ctx.lineTo(cabinW, 480);
  ctx.stroke();

  // Front Wheel Arch Flaring (Curved Cutout Area)
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(180, 512, 140, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 14;
  ctx.stroke();

  // Rear Wheel Arch Flaring
  ctx.beginPath();
  ctx.arc(760, 512, 140, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Door Handle (Recessed Black Plastic with Keyhole)
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(280, 220, 75, 28, 8);
  ctx.fill();
  ctx.fillStyle = '#475569';
  ctx.fillRect(285, 230, 45, 8);
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.arc(340, 234, 4, 0, Math.PI * 2);
  ctx.fill();

  // Side Turn Indicator Lamp
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.roundRect(80, 230, 28, 16, 4);
  ctx.fill();
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 2;
  ctx.stroke();

  // "ACE GOLD" Door Graphics
  ctx.font = '900 24px sans-serif';
  ctx.fillStyle = '#d97706';
  ctx.fillText('ACE GOLD', 150, 310);
  ctx.font = '700 14px sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.fillText('BS6 DIESEL HIGH TORQUE', 150, 330);

  // Cargo Bed Corrugated Ribs (Vertical Structural Stiffeners)
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  for (let x = cabinW + 50; x < 1000; x += 55) {
    ctx.beginPath();
    ctx.moveTo(x, 120);
    ctx.lineTo(x, 420);
    ctx.stroke();

    // Stiffener shadow
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 3, 120);
    ctx.lineTo(x + 3, 420);
    ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 6;
  }

  // Cargo Bed Top Rail & Tie-Down Hooks
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(cabinW + 20, 110, 590, 18);
  ctx.fillStyle = '#475569';
  for (let x = cabinW + 60; x < 1000; x += 110) {
    // Metal rope hook
    ctx.beginPath();
    ctx.arc(x, 435, 10, 0, Math.PI);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#475569';
    ctx.stroke();
  }

  return new THREE.CanvasTexture(canvas);
}

/**
 * 3. Tata Ace Rear Tailgate Texture
 */
function createTataAceRearTexture() {
  const { canvas, ctx } = create2DCanvas(1024, 512);

  // White base paint
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 1024, 512);

  // Metallic drop-side tailgate panel border
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 8;
  ctx.strokeRect(30, 40, 964, 340);

  // Tailgate Lock Latches
  ctx.fillStyle = '#334155';
  ctx.fillRect(40, 60, 40, 70);
  ctx.fillRect(944, 60, 40, 70);

  // Bold Stamped "T A T A" Embossed Letters (Center)
  ctx.font = '900 110px sans-serif';
  ctx.fillStyle = '#cbd5e1'; // Emboss bevel
  ctx.fillText('T A T A', 292, 232);
  ctx.fillStyle = '#64748b'; // Emboss main
  ctx.fillText('T A T A', 290, 230);

  // Red & White High-Visibility Reflective Strip
  const stripY = 320;
  for (let x = 40; x < 980; x += 60) {
    ctx.fillStyle = (x / 60) % 2 === 0 ? '#ef4444' : '#ffffff';
    ctx.fillRect(x, stripY, 60, 24);
  }

  // Lower Bumper Bar
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 400, 1024, 112);

  // Left & Right Tail Light Clusters (Stop / Turn / Reverse)
  const drawTailLight = (tx) => {
    // Outer housing
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(tx, 415, 140, 60);

    // Red Brake Light
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(tx + 5, 420, 40, 50);

    // Amber Turn Signal
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(tx + 50, 420, 40, 50);

    // Clear Reverse Light
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(tx + 95, 420, 40, 50);
  };

  drawTailLight(60);
  drawTailLight(824);

  // Rear Commercial IND Number Plate
  const plateX = 392, plateY = 415, plateW = 240, plateH = 65;
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.roundRect(plateX, plateY, plateW, plateH, 8);
  ctx.fill();
  ctx.font = '900 24px monospace';
  ctx.fillStyle = '#000000';
  ctx.fillText('KL-07-CD-4521', plateX + 22, plateY + 40);

  return new THREE.CanvasTexture(canvas);
}

/**
 * 4. Realistic Rubber Tire Tread & Wheel Rim Texture
 */
function createWheelTexture() {
  const { canvas, ctx } = create2DCanvas(512, 512);

  const cx = 256, cy = 256;

  // Outer Black Rubber Tire
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.arc(cx, cy, 250, 0, Math.PI * 2);
  ctx.fill();

  // Radial Tread Grooves on Tire Sidewall
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 18) {
    const x1 = cx + Math.cos(angle) * 200;
    const y1 = cy + Math.sin(angle) * 200;
    const x2 = cx + Math.cos(angle) * 245;
    const y2 = cy + Math.sin(angle) * 245;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Tire Brand Text ("MRF STEEL RADIAL • 145 R12 LT")
  ctx.font = '800 12px sans-serif';
  ctx.fillStyle = '#475569';
  ctx.textAlign = 'center';
  ctx.fillText('MRF STEEL RADIAL • 145 R12 LT', cx, cy - 215);

  // Metallic Drop-Center Steel Rim
  const rimGrad = ctx.createRadialGradient(cx - 30, cy - 30, 20, cx, cy, 180);
  rimGrad.addColorStop(0, '#ffffff');
  rimGrad.addColorStop(0.3, '#cbd5e1');
  rimGrad.addColorStop(0.7, '#64748b');
  rimGrad.addColorStop(1, '#334155');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 180, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 8;
  ctx.stroke();

  // 6 Stamped Cooling Vents in Steel Wheel
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const vx = cx + Math.cos(a) * 110;
    const vy = cy + Math.sin(a) * 110;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(vx, vy, 26, 14, a, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Center Hub & 5 Chrome Hexagonal Lug Nuts
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(cx, cy, 65, 0, Math.PI * 2);
  ctx.fill();

  // 5 Hex Lug Nuts
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    const nx = cx + Math.cos(a) * 44;
    const ny = cy + Math.sin(a) * 44;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(nx, ny, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Axle Grease Cap (Center)
  ctx.fillStyle = '#020617';
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.fill();

  return new THREE.CanvasTexture(canvas);
}

/**
 * Common Automotive PBR Materials
 */
export function getAutomotiveMaterials(vehicleName = '') {
  const isBolero = vehicleName.toLowerCase().includes('bolero');
  const isActiva = vehicleName.toLowerCase().includes('activa');
  const isDost = vehicleName.toLowerCase().includes('dost');

  // Paint Palette
  const paintColor = isBolero 
    ? 0x1d4ed8 // Bolero Blue
    : isActiva 
    ? 0xb91c1c // Crimson Red Activa
    : isDost
    ? 0xe2e8f0 // LCV Dost White
    : 0xf8fafc; // Arctic White Tata Ace

  const carPaintMat = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    metalness: 0.55,
    roughness: 0.2,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
    reflectivity: 0.8
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.98,
    roughness: 0.08
  });

  const blackTrimMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.7,
    metalness: 0.2
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xa5f3fc,
    transparent: true,
    opacity: 0.45,
    transmission: 0.85,
    roughness: 0.05,
    ior: 1.52,
    reflectivity: 0.8
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x0b0f19,
    roughness: 0.88,
    metalness: 0.08
  });

  const headlampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 1.8
  });

  const taillightGlowMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.2
  });

  const mirrorMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 1.0,
    roughness: 0.02
  });

  return {
    carPaintMat,
    chromeMat,
    blackTrimMat,
    glassMat,
    rubberMat,
    headlampGlowMat,
    taillightGlowMat,
    mirrorMat
  };
}

/**
 * Builds a realistic 3D wheel assembly with tire treads and disc face
 */
function buildRealisticWheel(radius = 0.34, width = 0.22, materials, wheelTex) {
  const wheel = new THREE.Group();

  // Rubber Tire
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 32);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMesh = new THREE.Mesh(tireGeo, materials.rubberMat);
  wheel.add(tireMesh);

  // Wheel Outer Rim Face with Canvas Texture
  const rimGeo = new THREE.CircleGeometry(radius * 0.98, 32);
  rimGeo.rotateY(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    map: wheelTex,
    roughness: 0.35,
    metalness: 0.65
  });

  const outerFace = new THREE.Mesh(rimGeo, rimMat);
  outerFace.position.x = width / 2 + 0.002;
  wheel.add(outerFace);

  // Inside Back Face
  const innerFace = new THREE.Mesh(rimGeo, materials.blackTrimMat);
  innerFace.position.x = -width / 2 - 0.002;
  innerFace.rotateY(Math.PI);
  wheel.add(innerFace);

  return wheel;
}

/**
 * -----------------------------------------------------------------------------
 * FULL REALISTIC 3D TATA ACE GOLD DIESEL MODEL BUILDER
 * -----------------------------------------------------------------------------
 */
export function buildRealisticTataAce(materials) {
  const truck = new THREE.Group();

  const frontTex = createTataAceFrontTexture();
  const sideLTex = createTataAceSideTexture(true);
  const sideRTex = createTataAceSideTexture(false);
  const rearTex = createTataAceRearTexture();
  const wheelTex = createWheelTexture();

  // Materials with Textures
  const frontFasciaMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    roughness: 0.3,
    metalness: 0.4
  });

  const sideLMat = new THREE.MeshStandardMaterial({
    map: sideLTex,
    roughness: 0.3,
    metalness: 0.35
  });

  const sideRMat = new THREE.MeshStandardMaterial({
    map: sideRTex,
    roughness: 0.3,
    metalness: 0.35
  });

  const rearMat = new THREE.MeshStandardMaterial({
    map: rearTex,
    roughness: 0.3,
    metalness: 0.35
  });

  // 1. CABIN MAIN BODY (Beveled, aerodynamic forward cab)
  const cabWidth = 1.48;
  const cabHeight = 1.35;
  const cabDepth = 1.15;
  const cabY = 0.98;
  const cabZ = 0.72;

  // Multi-material box for cabin
  const cabMats = [
    sideRMat,            // +X Right Side
    sideLMat,            // -X Left Side
    materials.carPaintMat, // +Y Roof
    materials.blackTrimMat, // -Y Floor
    frontFasciaMat,      // +Z Front Fascia
    materials.carPaintMat  // -Z Back Panel behind seats
  ];

  const cabGeo = new THREE.BoxGeometry(cabWidth, cabHeight, cabDepth);
  const cabMesh = new THREE.Mesh(cabGeo, cabMats);
  cabMesh.position.set(0, cabY, cabZ);
  truck.add(cabMesh);

  // 2. SLANTED AERODYNAMIC WINDSHIELD WITH RUBBER GASKET
  const wsWidth = 1.34;
  const wsHeight = 0.68;
  const wsGeo = new THREE.PlaneGeometry(wsWidth, wsHeight);
  const wsMesh = new THREE.Mesh(wsGeo, materials.glassMat);
  wsMesh.position.set(0, cabY + 0.28, cabZ + cabDepth / 2 + 0.01);
  truck.add(wsMesh);

  // Black Windshield Frame Border
  const wsFrameGeo = new THREE.RingGeometry(0.5, 0.52, 4);
  const wsFrame = new THREE.Mesh(
    new THREE.BoxGeometry(wsWidth + 0.04, 0.03, 0.02),
    materials.blackTrimMat
  );
  wsFrame.position.set(0, cabY + 0.62, cabZ + cabDepth / 2 + 0.015);
  truck.add(wsFrame);

  // Dual Windshield Wiper Blades
  const createWiper = (xOffset) => {
    const wiperGroup = new THREE.Group();
    // Pivot Base
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.03, 8), materials.blackTrimMat);
    wiperGroup.add(base);
    // Wiper Arm
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.38, 0.01), materials.blackTrimMat);
    arm.position.set(0.08, 0.18, 0.01);
    arm.rotation.z = -0.38;
    wiperGroup.add(arm);
    wiperGroup.position.set(xOffset, cabY - 0.04, cabZ + cabDepth / 2 + 0.02);
    return wiperGroup;
  };
  truck.add(createWiper(-0.35));
  truck.add(createWiper(0.22));

  // 3. CABIN INTERIOR (Visible through transparent windshield)
  // Dashboard
  const dashGeo = new THREE.BoxGeometry(1.36, 0.22, 0.38);
  const dashMesh = new THREE.Mesh(dashGeo, materials.blackTrimMat);
  dashMesh.position.set(0, cabY - 0.02, cabZ + 0.22);
  truck.add(dashMesh);

  // Steering Wheel
  const wheelRimGeo = new THREE.TorusGeometry(0.16, 0.018, 8, 24);
  const steerWheel = new THREE.Mesh(wheelRimGeo, materials.blackTrimMat);
  steerWheel.position.set(-0.38, cabY + 0.18, cabZ + 0.28);
  steerWheel.rotation.x = 0.55;
  truck.add(steerWheel);

  // Driver & Passenger Seats with Headrests
  const seatGeo = new THREE.BoxGeometry(0.46, 0.55, 0.38);
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
  const seatL = new THREE.Mesh(seatGeo, seatMat);
  seatL.position.set(-0.36, cabY - 0.08, cabZ - 0.15);
  truck.add(seatL);
  const seatR = new THREE.Mesh(seatGeo, seatMat);
  seatR.position.set(0.36, cabY - 0.08, cabZ - 0.15);
  truck.add(seatR);

  // 4. SIDE MIRRORS (Dual Stalks with Reflective Chrome Glass)
  const createMirror = (isLeft) => {
    const mirror = new THREE.Group();
    const sign = isLeft ? -1 : 1;
    // Mounting Arm
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 8), materials.blackTrimMat);
    arm.rotation.z = sign * 0.9;
    arm.position.set(sign * 0.08, 0, 0);
    mirror.add(arm);
    // Housing
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.14), materials.blackTrimMat);
    housing.position.set(sign * 0.2, 0.06, 0);
    mirror.add(housing);
    // Reflective Glass
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.22), materials.mirrorMat);
    glass.position.set(sign * 0.2 + (sign * 0.032), 0.06, 0);
    glass.rotation.y = sign * (Math.PI / 2 + 0.15);
    mirror.add(glass);

    mirror.position.set(sign * (cabWidth / 2 + 0.02), cabY + 0.25, cabZ + 0.32);
    return mirror;
  };
  truck.add(createMirror(true));
  truck.add(createMirror(false));

  // 5. CABIN ROOF STIFFENER RIBS
  for (let rx = -0.45; rx <= 0.45; rx += 0.22) {
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.02, cabDepth * 0.85),
      materials.carPaintMat
    );
    rib.position.set(rx, cabY + cabHeight / 2 + 0.01, cabZ);
    truck.add(rib);
  }

  // 6. DROP-SIDE CARGO BED
  const bedWidth = 1.54;
  const bedLength = 2.15;
  const bedWallHeight = 0.52;
  const bedY = 0.88;
  const bedZ = -0.88;

  // Bed Floor Deck
  const bedFloor = new THREE.Mesh(
    new THREE.BoxGeometry(bedWidth, 0.06, bedLength),
    materials.blackTrimMat
  );
  bedFloor.position.set(0, bedY, bedZ);
  truck.add(bedFloor);

  // Longitudinal Skid Ribs on Cargo Floor
  for (let bx = -0.62; bx <= 0.62; bx += 0.18) {
    const skidRib = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.015, bedLength * 0.96),
      materials.chromeMat
    );
    skidRib.position.set(bx, bedY + 0.035, bedZ);
    truck.add(skidRib);
  }

  // Left Corrugated Drop-Side Wall
  const wallL = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, bedWallHeight, bedLength),
    sideLMat
  );
  wallL.position.set(-bedWidth / 2 + 0.025, bedY + bedWallHeight / 2, bedZ);
  truck.add(wallL);

  // Right Corrugated Drop-Side Wall
  const wallR = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, bedWallHeight, bedLength),
    sideRMat
  );
  wallR.position.set(bedWidth / 2 - 0.025, bedY + bedWallHeight / 2, bedZ);
  truck.add(wallR);

  // Rear Tailgate with Embossed "TATA" Logo & Reflectors
  const tailgate = new THREE.Mesh(
    new THREE.BoxGeometry(bedWidth, bedWallHeight, 0.05),
    rearMat
  );
  tailgate.position.set(0, bedY + bedWallHeight / 2, bedZ - bedLength / 2 + 0.025);
  truck.add(tailgate);

  // Cab Protector / Headache Rack (Tubular steel bar behind cabin glass)
  const rackBar = new THREE.Mesh(
    new THREE.TorusGeometry(bedWidth * 0.46, 0.025, 8, 24, Math.PI),
    materials.blackTrimMat
  );
  rackBar.rotation.x = -Math.PI / 2;
  rackBar.position.set(0, cabY + 0.45, cabZ - cabDepth / 2 - 0.04);
  truck.add(rackBar);

  // 7. HEAVY-DUTY CHASSIS LADDER FRAME & RUNNING GEAR
  const chassisL = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.14, 3.4),
    materials.blackTrimMat
  );
  chassisL.position.set(-0.42, 0.5, -0.1);
  truck.add(chassisL);

  const chassisR = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.14, 3.4),
    materials.blackTrimMat
  );
  chassisR.position.set(0.42, 0.5, -0.1);
  truck.add(chassisR);

  // Underslung Spare Wheel
  const spareWheel = buildRealisticWheel(0.32, 0.18, materials, wheelTex);
  spareWheel.rotation.x = Math.PI / 2;
  spareWheel.position.set(0, 0.44, -1.2);
  truck.add(spareWheel);

  // Diesel Fuel Tank
  const fuelTank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.65, 16),
    materials.blackTrimMat
  );
  fuelTank.rotation.z = Math.PI / 2;
  fuelTank.position.set(0.56, 0.5, -0.3);
  truck.add(fuelTank);

  // 12V Battery Cage
  const battCage = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.22, 0.32),
    materials.blackTrimMat
  );
  battCage.position.set(-0.56, 0.5, -0.3);
  truck.add(battCage);

  // 8. FOUR DETAILED WHEELS (Positioned with authentic wheelbase & track)
  const wheelFL = buildRealisticWheel(0.34, 0.22, materials, wheelTex);
  wheelFL.position.set(-0.76, 0.34, 0.88);
  truck.add(wheelFL);

  const wheelFR = buildRealisticWheel(0.34, 0.22, materials, wheelTex);
  wheelFR.rotation.y = Math.PI;
  wheelFR.position.set(0.76, 0.34, 0.88);
  truck.add(wheelFR);

  const wheelRL = buildRealisticWheel(0.34, 0.22, materials, wheelTex);
  wheelRL.position.set(-0.76, 0.34, -1.1);
  truck.add(wheelRL);

  const wheelRR = buildRealisticWheel(0.34, 0.22, materials, wheelTex);
  wheelRR.rotation.y = Math.PI;
  wheelRR.position.set(0.76, 0.34, -1.1);
  truck.add(wheelRR);

  return truck;
}

/**
 * -----------------------------------------------------------------------------
 * FULL REALISTIC 3D MAHINDRA BOLERO MAXI TRUCK BUILDER
 * -----------------------------------------------------------------------------
 */
export function buildRealisticBolero(materials) {
  const truck = new THREE.Group();
  const wheelTex = createWheelTexture();

  // Signature Bolero Sapphire Blue
  const boleroPaint = new THREE.MeshPhysicalMaterial({
    color: 0x1e40af,
    metalness: 0.6,
    roughness: 0.25,
    clearcoat: 0.85
  });

  // 1. Bolero Heavy-Duty Cabin (Boxy SUV-Style Commercial Cab)
  const cabWidth = 1.58;
  const cabHeight = 1.42;
  const cabDepth = 1.35;
  const cabY = 1.05;
  const cabZ = 0.55;

  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(cabWidth, cabHeight, cabDepth),
    boleroPaint
  );
  cab.position.set(0, cabY, cabZ);
  truck.add(cab);

  // 2. Bolero Front Hood & Engine Bonnet (Extends forward)
  const hood = new THREE.Mesh(
    new THREE.BoxGeometry(cabWidth * 0.95, 0.62, 0.95),
    boleroPaint
  );
  hood.position.set(0, 0.88, cabZ + cabDepth / 2 + 0.45);
  truck.add(hood);

  // 3. Signature Mahindra Vertical 7-Slot Chrome Grille
  const grille = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.32, 0.06),
    materials.blackTrimMat
  );
  grille.position.set(0, 0.88, cabZ + cabDepth / 2 + 0.93);
  truck.add(grille);

  // 7 Vertical Chrome Slats
  for (let i = -3; i <= 3; i++) {
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.26, 0.04),
      materials.chromeMat
    );
    slat.position.set(i * 0.11, 0.88, cabZ + cabDepth / 2 + 0.95);
    truck.add(slat);
  }

  // Rectangular Headlamps
  const hlGeo = new THREE.BoxGeometry(0.24, 0.22, 0.06);
  const hlL = new THREE.Mesh(hlGeo, materials.headlampGlowMat);
  hlL.position.set(-0.58, 0.88, cabZ + cabDepth / 2 + 0.93);
  truck.add(hlL);
  const hlR = new THREE.Mesh(hlGeo, materials.headlampGlowMat);
  hlR.position.set(0.58, 0.88, cabZ + cabDepth / 2 + 0.93);
  truck.add(hlR);

  // Rugged Front Bumper with Tow Hooks
  const bumper = new THREE.Mesh(
    new THREE.BoxGeometry(1.68, 0.32, 0.28),
    materials.blackTrimMat
  );
  bumper.position.set(0, 0.48, cabZ + cabDepth / 2 + 0.98);
  truck.add(bumper);

  // Windshield Glass
  const ws = new THREE.Mesh(
    new THREE.PlaneGeometry(1.42, 0.62),
    materials.glassMat
  );
  ws.position.set(0, cabY + 0.28, cabZ + cabDepth / 2 + 0.01);
  truck.add(ws);

  // 4. Heavy-Duty Open Cargo Bed with Drop Sides
  const bedWidth = 1.62;
  const bedLength = 2.45;
  const bedWallHeight = 0.58;
  const bedY = 0.92;
  const bedZ = -1.05;

  const bedFloor = new THREE.Mesh(
    new THREE.BoxGeometry(bedWidth, 0.08, bedLength),
    materials.blackTrimMat
  );
  bedFloor.position.set(0, bedY, bedZ);
  truck.add(bedFloor);

  const bedWallL = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, bedWallHeight, bedLength),
    boleroPaint
  );
  bedWallL.position.set(-bedWidth / 2 + 0.03, bedY + bedWallHeight / 2, bedZ);
  truck.add(bedWallL);

  const bedWallR = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, bedWallHeight, bedLength),
    boleroPaint
  );
  bedWallR.position.set(bedWidth / 2 - 0.03, bedY + bedWallHeight / 2, bedZ);
  truck.add(bedWallR);

  const bedTail = new THREE.Mesh(
    new THREE.BoxGeometry(bedWidth, bedWallHeight, 0.06),
    boleroPaint
  );
  bedTail.position.set(0, bedY + bedWallHeight / 2, bedZ - bedLength / 2 + 0.03);
  truck.add(bedTail);

  // Tubular Roll Bar
  const rollBar = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.035, 8, 24, Math.PI),
    materials.chromeMat
  );
  rollBar.rotation.x = -Math.PI / 2;
  rollBar.position.set(0, cabY + 0.48, cabZ - cabDepth / 2 - 0.06);
  truck.add(rollBar);

  // 4 Rugged All-Terrain Wheels
  const wFL = buildRealisticWheel(0.38, 0.25, materials, wheelTex);
  wFL.position.set(-0.84, 0.38, 1.15);
  truck.add(wFL);

  const wFR = buildRealisticWheel(0.38, 0.25, materials, wheelTex);
  wFR.rotation.y = Math.PI;
  wFR.position.set(0.84, 0.38, 1.15);
  truck.add(wFR);

  const wRL = buildRealisticWheel(0.38, 0.25, materials, wheelTex);
  wRL.position.set(-0.84, 0.38, -1.25);
  truck.add(wRL);

  const wRR = buildRealisticWheel(0.38, 0.25, materials, wheelTex);
  wRR.rotation.y = Math.PI;
  wRR.position.set(0.84, 0.38, -1.25);
  truck.add(wRR);

  return truck;
}

/**
 * -----------------------------------------------------------------------------
 * FULL REALISTIC 3D HONDA ACTIVA 6G SCOOTER BUILDER
 * -----------------------------------------------------------------------------
 */
export function buildRealisticActiva(materials) {
  const scooter = new THREE.Group();

  const activaPaint = new THREE.MeshPhysicalMaterial({
    color: 0xbe123c, // Ruby Crimson Metallic
    metalness: 0.65,
    roughness: 0.2,
    clearcoat: 0.95
  });

  // 1. Curved Front Apron / Leg Shield
  const apron = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.34, 0.85, 16),
    activaPaint
  );
  apron.position.set(0, 0.75, 0.48);
  apron.rotation.x = -0.22;
  scooter.add(apron);

  // Chrome V-Garnish on Front
  const vGarnish = new THREE.Mesh(
    new THREE.TorusGeometry(0.12, 0.02, 6, 16, Math.PI),
    materials.chromeMat
  );
  vGarnish.position.set(0, 0.88, 0.62);
  vGarnish.rotation.z = Math.PI;
  scooter.add(vGarnish);

  // 2. Handlebar Headlamp Console
  const bar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 0.72, 12),
    materials.blackTrimMat
  );
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.25, 0.38);
  scooter.add(bar);

  // Headlamp
  const hl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.08, 16),
    materials.headlampGlowMat
  );
  hl.rotation.x = Math.PI / 2;
  hl.position.set(0, 1.26, 0.44);
  scooter.add(hl);

  // Dual Rearview Mirrors
  const createMirror = (isLeft) => {
    const m = new THREE.Group();
    const sign = isLeft ? -1 : 1;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.18, 8), materials.chromeMat);
    stem.rotation.z = sign * 0.4;
    m.add(stem);
    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), materials.blackTrimMat);
    cup.position.set(sign * 0.08, 0.1, 0);
    cup.scale.z = 0.4;
    m.add(cup);
    m.position.set(sign * 0.32, 1.35, 0.38);
    return m;
  };
  scooter.add(createMirror(true));
  scooter.add(createMirror(false));

  // 3. Flat Floorboard / Footboard
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.14, 0.72),
    materials.blackTrimMat
  );
  floor.position.set(0, 0.35, 0.05);
  scooter.add(floor);

  // 4. Rear Engine Body Cowl
  const rearCowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.38, 0.95, 16),
    activaPaint
  );
  rearCowl.rotation.x = Math.PI / 2;
  rearCowl.position.set(0, 0.62, -0.42);
  scooter.add(rearCowl);

  // Contoured Dual Seat
  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.16, 0.85),
    materials.blackTrimMat
  );
  seat.position.set(0, 0.84, -0.38);
  scooter.add(seat);

  // Rear Pillion Grab Rail (Chrome)
  const grabRail = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.025, 8, 16, Math.PI),
    materials.chromeMat
  );
  grabRail.rotation.x = Math.PI / 2;
  grabRail.position.set(0, 0.92, -0.84);
  scooter.add(grabRail);

  // Chrome Exhaust Muffler with Heat Shield
  const exhaust = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 0.62, 12),
    materials.chromeMat
  );
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0.28, 0.32, -0.48);
  scooter.add(exhaust);

  // 5. Front & Rear 10-Inch Scooter Wheels
  const tireMat = materials.rubberMat;
  const rimMat = materials.chromeMat;

  const makeScooterWheel = () => {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.075, 12, 24), tireMat);
    tire.rotation.y = Math.PI / 2;
    g.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 16), rimMat);
    rim.rotation.z = Math.PI / 2;
    g.add(rim);
    return g;
  };

  const frontWheel = makeScooterWheel();
  frontWheel.position.set(0, 0.28, 0.68);
  scooter.add(frontWheel);

  const rearWheel = makeScooterWheel();
  rearWheel.position.set(0, 0.28, -0.58);
  scooter.add(rearWheel);

  return scooter;
}

/**
 * Master Factory: Resolves and builds the appropriate realistic 3D model
 */
export function buildRealisticVehicleModel(vehicle) {
  const name = ((vehicle?.name || '') + ' ' + (vehicle?.type || '') + ' ' + (vehicle?.id || '')).toLowerCase();
  const materials = getAutomotiveMaterials(name);

  if (name.includes('activa') || name.includes('scooter') || name.includes('two wheeler') || name.includes('honda')) {
    return buildRealisticActiva(materials);
  }
  if (name.includes('bolero') || name.includes('mahindra')) {
    return buildRealisticBolero(materials);
  }
  // Default to Tata Ace Gold / Dost commercial mini truck
  return buildRealisticTataAce(materials);
}
