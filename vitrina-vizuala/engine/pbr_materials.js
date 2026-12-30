import * as THREE from 'three';

/**
 * VSKA Modular Procedural PBR Materials & Geometry Primitives
 * Reusable across watches, jewelry, automotive parts, furniture, perfume, etc.
 */

// Deterministic pseudo-random helper for repeatable procedural textures
function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/**
 * Procedural fine brushed or polished metal (gold, steel, bronze, titanium)
 */
export function createMetalMaterial({
  color = 0xd8b46c,
  roughness = 0.14,
  metalness = 0.96,
  envMapIntensity = 1.6,
  clearcoat = 0.25,
  brushed = false
} = {}) {
  let roughnessMap = null;
  let bumpMap = null;
  if (brushed) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 512, 512);
    const rand = seededRand(42);
    for (let y = 0; y < 512; y++) {
      const v = 105 + Math.floor(rand() * 46);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, 512, 1);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    roughnessMap = tex;
    bumpMap = tex;
  }
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness,
    roughness,
    roughnessMap,
    bumpMap,
    bumpScale: brushed ? 0.008 : 0,
    clearcoat,
    clearcoatRoughness: 0.08,
    envMapIntensity
  });
}

/**
 * Procedural pebbled leather texture with crisp double saddle-stitching along edges
 */
export function createLeatherMaterial({
  baseHex = '#9e623d',
  darkHex = '#6c3e22',
  stitchHex = '#f2e8d8',
  seed = 101,
  roughness = 0.72
} = {}) {
  const W = 1024, H = 512;
  const colC = document.createElement('canvas');
  colC.width = W; colC.height = H;
  const cctx = colC.getContext('2d');

  const bumpC = document.createElement('canvas');
  bumpC.width = W; bumpC.height = H;
  const bctx = bumpC.getContext('2d');

  cctx.fillStyle = baseHex;
  cctx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, W, H);

  const rand = seededRand(seed);
  // Pebbled leather grain
  for (let i = 0; i < 6500; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 1.5 + rand() * 3.8;
    const bright = rand() > 0.5;
    cctx.fillStyle = bright ? 'rgba(255,235,215,0.065)' : 'rgba(20,10,5,0.11)';
    cctx.beginPath();
    cctx.arc(x, y, r, 0, Math.PI * 2);
    cctx.fill();

    const bv = bright ? 165 : 95;
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    bctx.beginPath();
    bctx.arc(x, y, r, 0, Math.PI * 2);
    bctx.fill();
  }

  // Subtle edge darkening (burnished leather edges)
  const edgeGrad = cctx.createLinearGradient(0, 0, 0, H);
  edgeGrad.addColorStop(0, darkHex);
  edgeGrad.addColorStop(0.08, 'rgba(0,0,0,0)');
  edgeGrad.addColorStop(0.92, 'rgba(0,0,0,0)');
  edgeGrad.addColorStop(1, darkHex);
  cctx.fillStyle = edgeGrad;
  cctx.fillRect(0, 0, W, H);

  // Crisp dashed saddle-stitching along both borders
  const stitchY = [42, H - 42];
  cctx.strokeStyle = stitchHex;
  cctx.lineWidth = 4;
  cctx.setLineDash([12, 10]);
  bctx.strokeStyle = '#ffffff';
  bctx.lineWidth = 5;
  bctx.setLineDash([12, 10]);
  stitchY.forEach(y => {
    cctx.beginPath(); cctx.moveTo(0, y); cctx.lineTo(W, y); cctx.stroke();
    bctx.beginPath(); bctx.moveTo(0, y); bctx.lineTo(W, y); bctx.stroke();
  });

  const map = new THREE.CanvasTexture(colC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 1);
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 1);

  return new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.025,
    roughness,
    metalness: 0.04,
    envMapIntensity: 0.55
  });
}

/**
 * Physical sapphire watch crystal / luxury glass lens
 */
export function createSapphireGlass() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.08,
    roughness: 0.05,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.85,
    ior: 1.65,
    envMapIntensity: 0.75,
    depthWrite: false
  });
}

/**
 * Procedural warm parchment / marbled stone panel texture (for Room I shoji screens, etc.)
 */
export function createMarbleParchmentTexture({
  base = '#e4d5be',
  vein = '#c7ae8e',
  seed = 77
} = {}) {
  const W = 512, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);
  const rand = seededRand(seed);
  // Organic soft cloudy veins
  for (let i = 0; i < 45; i++) {
    ctx.strokeStyle = vein;
    ctx.globalAlpha = 0.08 + rand() * 0.14;
    ctx.lineWidth = 3 + rand() * 14;
    ctx.beginPath();
    let x = rand() * W, y = rand() * H;
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (rand() - 0.5) * 220;
      y += (rand() - 0.5) * 220;
      ctx.quadraticCurveTo(x + (rand() - 0.5) * 80, y + (rand() - 0.5) * 80, x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural rough alabaster / travertine stone material (for Room III monoliths)
 */
export function createAlabasterMaterial() {
  const W = 512, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ddd9d1';
  ctx.fillRect(0, 0, W, H);
  const rand = seededRand(303);
  for (let i = 0; i < 3200; i++) {
    const x = rand() * W, y = rand() * H, r = 4 + rand() * 16;
    const v = 185 + Math.floor(rand() * 58);
    ctx.fillStyle = `rgba(${v},${v - 2},${v - 7},0.16)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({
    map: tex,
    bumpMap: tex,
    bumpScale: 0.06,
    roughness: 0.88,
    metalness: 0.02
  });
}

/**
 * Classical fluted Doric/Tuscan stone column (reusable architecture piece)
 */
export function createFlutedColumn({
  height = 4.2,
  radius = 0.22,
  flutes = 16,
  color = 0xdad5cc
} = {}) {
  const g = new THREE.Group();
  // Create fluted bump texture for vertical grooves
  const fc = document.createElement('canvas');
  fc.width = 512; fc.height = 64;
  const fctx = fc.getContext('2d');
  for (let x = 0; x < 512; x++) {
    const wave = 0.5 + 0.5 * Math.cos((x / 512) * flutes * Math.PI * 2);
    const v = Math.floor(155 + wave * 95);
    fctx.fillStyle = `rgb(${v},${v},${v})`;
    fctx.fillRect(x, 0, 1, 64);
  }
  const fluteTex = new THREE.CanvasTexture(fc);
  fluteTex.wrapS = fluteTex.wrapT = THREE.RepeatWrapping;

  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.62,
    metalness: 0.05,
    bumpMap: fluteTex,
    bumpScale: 0.045,
    map: fluteTex
  });

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.92, radius, height, 32), mat);
  shaft.position.y = height / 2;
  g.add(shaft);

  const plainMat = new THREE.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0.05 });
  // Base plinth + torus
  const base = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.75, 0.14, radius * 2.75), plainMat);
  base.position.y = 0.07;
  const bRing = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.12, radius * 1.18, 0.1, 24), plainMat);
  bRing.position.y = 0.18;
  // Capital echinus + abacus
  const capRing = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.24, radius * 0.94, 0.12, 24), plainMat);
  capRing.position.y = height - 0.06;
  const abacus = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.85, 0.13, radius * 2.85), plainMat);
  abacus.position.y = height + 0.06;

  g.add(base, bRing, capRing, abacus);
  return g;
}

/**
 * Curved 3D Typography Cylinder (places N two-line titles cleanly around a 360-degree hall)
 * Uses FrontSide so rear titles never bleed backwards through the exhibit!
 */
export function createCurvedTextCylinder({
  radius = 3.55,
  height = 1.18,
  titles = [],
  fontFamily = '"Cormorant Garamond", Georgia, serif',
  color = 'rgba(235, 232, 224, 0.90)',
  strokeColor = 'rgba(255, 255, 255, 0.22)'
} = {}) {
  const W = 4096, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `300 220px ${fontFamily}`;

  // Compensate cylinder UV aspect ratio: circumference (2*PI*radius) / height vs canvas (W / H)
  const worldAspect = (2 * Math.PI * radius) / height;
  const canvasAspect = W / H;
  const scaleX = canvasAspect / worldAspect; // compresses text horizontally on canvas so it renders 1:1 on cylinder!

  const n = titles.length || 1;
  titles.forEach((lines, idx) => {
    const slot = (n - idx) % n;
    const u = (slot + 0.5) / n;
    const cx = u * W;
    const l1 = lines[0] || '';
    const l2 = lines[1] || '';

    ctx.fillStyle = color;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.6;

    const drawScaled = (text, y) => {
      ctx.save();
      ctx.translate(cx, y);
      ctx.scale(scaleX, 1.0);
      ctx.fillText(text, 0, 0);
      ctx.restore();
    };

    if (l2) {
      drawScaled(l1, H * 0.30);
      drawScaled(l2, H * 0.72);
    } else {
      drawScaled(l1, H * 0.52);
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const geo = new THREE.CylinderGeometry(radius, radius, height, 128, 1, true);
  // Flip UV horizontally if needed? Standard CylinderGeometry outside faces outward (+Z at u=0.5)
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    side: THREE.FrontSide,
    depthWrite: false
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * Generates a subtle tileable film-grain data URL for the cinema overlay
 */
export function makeFilmGrainDataURL(size = 160) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const rand = seededRand(909);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(rand() * 255);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 28;
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}
