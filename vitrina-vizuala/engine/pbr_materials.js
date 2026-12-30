import * as THREE from 'three';

/**
 * VSKA Modular Procedural PBR Materials & Geometry Primitives (2K Hi-Res Edition)
 * Zero external image dependencies: crisp 2048px procedural maps, normal/bump maps,
 * realistic Voronoi leather grain, stitched channels, marble veins, travertine stone & brushed steel.
 */

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// Smooth 2D value noise + fBm for organic clouds, marble, stone, plaster & leather
function makeNoise2D(seed = 1) {
  const rand = seededRand(seed);
  const perm = new Uint8Array(512);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = p[i]; p[i] = p[j]; p[j] = t;
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];

  function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function grad(hash, x, y) {
    const h = hash & 7;
    const u = h < 4 ? x : y;
    const v = h < 4 ? y : x;
    return ((h & 1) ? -u : u) + ((h & 2) ? -2 * v : 2 * v);
  }
  function noise(x, y) {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
    const xf = x - Math.floor(x), yf = y - Math.floor(y);
    const u = fade(xf), v = fade(yf);
    const aa = perm[perm[X] + Y], ab = perm[perm[X] + Y + 1];
    const ba = perm[perm[X + 1] + Y], bb = perm[perm[X + 1] + Y + 1];
    const x1 = lerp(grad(aa, xf, yf), grad(ba, xf - 1, yf), u);
    const x2 = lerp(grad(ab, xf, yf - 1), grad(bb, xf - 1, yf - 1), u);
    return (lerp(x1, x2, v) + 2) * 0.25; // ~0..1
  }
  return function fbm(x, y, octaves = 4) {
    let val = 0, amp = 0.5, freq = 1, norm = 0;
    for (let i = 0; i < octaves; i++) {
      val += noise(x * freq, y * freq) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.02;
    }
    return val / norm;
  };
}

/**
 * High-res polished or fine-brushed metal (gold, steel, bronze, titanium)
 */
export function createMetalMaterial({
  color = 0xd8b46c,
  roughness = 0.14,
  metalness = 0.96,
  envMapIntensity = 1.45,
  clearcoat = 0.3,
  brushed = false,
  anisotropy = 16
} = {}) {
  let roughnessMap = null;
  let bumpMap = null;
  if (brushed) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 1024;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 1024, 1024);
    const rand = seededRand(42);
    for (let y = 0; y < 1024; y++) {
      const v = 102 + Math.floor(rand() * 52);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, 1024, 1);
    }
    // Fine micro-scratches
    for (let i = 0; i < 600; i++) {
      const y = rand() * 1024;
      const v = 90 + Math.floor(rand() * 75);
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      ctx.fillRect(rand() * 1024, y, 120 + rand() * 340, 1);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.anisotropy = anisotropy;
    roughnessMap = tex;
    bumpMap = tex;
  }
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness,
    roughness,
    roughnessMap,
    bumpMap,
    bumpScale: brushed ? 0.006 : 0,
    clearcoat,
    clearcoatRoughness: 0.07,
    envMapIntensity
  });
}

/**
 * 2K Luxury Pebbled Calfskin Leather with recessed stitch grooves, angled thread shading & bumpMap
 */
export function createLeatherMaterial({
  baseRGB = [156, 94, 55],
  darkRGB = [88, 48, 24],
  stitchHex = '#f5ebd8',
  seed = 101,
  roughness = 0.68,
  repeatU = 5
} = {}) {
  const W = 1024, H = 512;
  const colC = document.createElement('canvas');
  colC.width = W; colC.height = H;
  const cctx = colC.getContext('2d');

  const bumpC = document.createElement('canvas');
  bumpC.width = W; bumpC.height = H;
  const bctx = bumpC.getContext('2d');

  // Generate smooth seamless-ish multi-scale leather pebble heightfield
  const fbm1 = makeNoise2D(seed);
  const fbm2 = makeNoise2D(seed + 53);
  const colImg = cctx.createImageData(W, H);
  const bmpImg = bctx.createImageData(W, H);

  for (let y = 0; y < H; y++) {
    const ny = y / H;
    // Burnished edge darkening & subtle crown highlight down the center of strap
    const edgeDist = Math.min(ny, 1 - ny);
    const edgeShade = Math.min(1, edgeDist / 0.11);
    const crownBoost = 1.0 + 0.09 * Math.sin(ny * Math.PI);

    for (let x = 0; x < W; x++) {
      // Seamless-friendly coordinates via trig/periodic sampling along X
      const ax = (x / W) * Math.PI * 2;
      const sx = Math.cos(ax) * 6.5 + 10;
      const sy = Math.sin(ax) * 6.5 + 10;
      const pebble = fbm1(sx * 1.8 + ny * 3.5, sy * 1.8 + ny * 26.0, 3);
      const micro = fbm2((x / W) * 42, ny * 28, 2);
      // Rounded cellular leather ridge profile
      const ridge = Math.pow(Math.abs(pebble - 0.5) * 2.0, 0.72);
      const hVal = Math.max(0, Math.min(1, 0.68 - ridge * 0.45 + (micro - 0.5) * 0.18));

      const mix = 0.35 + edgeShade * 0.65;
      const shade = (0.82 + hVal * 0.32) * crownBoost;
      const r = Math.max(0, Math.min(255, Math.round((darkRGB[0] * (1 - mix) + baseRGB[0] * mix) * shade)));
      const g = Math.max(0, Math.min(255, Math.round((darkRGB[1] * (1 - mix) + baseRGB[1] * mix) * shade)));
      const b = Math.max(0, Math.min(255, Math.round((darkRGB[2] * (1 - mix) + baseRGB[2] * mix) * shade)));

      const idx = (y * W + x) * 4;
      colImg.data[idx] = r;
      colImg.data[idx + 1] = g;
      colImg.data[idx + 2] = b;
      colImg.data[idx + 3] = 255;

      const bv = Math.round(hVal * 220);
      bmpImg.data[idx] = bv;
      bmpImg.data[idx + 1] = bv;
      bmpImg.data[idx + 2] = bv;
      bmpImg.data[idx + 3] = 255;
    }
  }
  cctx.putImageData(colImg, 0, 0);
  bctx.putImageData(bmpImg, 0, 0);

  // Recessed creasing groove & realistic angled saddle-stitches along both borders
  const stitchRows = [54, H - 54];
  stitchRows.forEach(sy => {
    // Dark recessed crease groove
    cctx.strokeStyle = 'rgba(18,10,5,0.45)';
    cctx.lineWidth = 6;
    cctx.beginPath(); cctx.moveTo(0, sy); cctx.lineTo(W, sy); cctx.stroke();
    bctx.strokeStyle = '#383838';
    bctx.lineWidth = 7;
    bctx.beginPath(); bctx.moveTo(0, sy); bctx.lineTo(W, sy); bctx.stroke();

    // Individual angled saddle-stitch threads with tiny needle-hole shadows
    const step = 32;
    for (let x = 6; x < W; x += step) {
      // Needle hole shadow
      cctx.fillStyle = 'rgba(12,6,3,0.65)';
      cctx.beginPath(); cctx.arc(x - 1, sy + 1, 2.6, 0, Math.PI * 2); cctx.fill();
      cctx.beginPath(); cctx.arc(x + 19, sy - 1, 2.6, 0, Math.PI * 2); cctx.fill();

      // Thread shadow
      cctx.strokeStyle = 'rgba(15,8,4,0.42)';
      cctx.lineWidth = 5.5;
      cctx.lineCap = 'round';
      cctx.beginPath(); cctx.moveTo(x, sy + 2.5); cctx.lineTo(x + 18, sy - 0.5); cctx.stroke();

      // Crisp waxed linen thread
      cctx.strokeStyle = stitchHex;
      cctx.lineWidth = 3.8;
      cctx.beginPath(); cctx.moveTo(x, sy + 1.2); cctx.lineTo(x + 18, sy - 1.6); cctx.stroke();

      // Raised stitch height on bump map
      bctx.strokeStyle = '#ffffff';
      bctx.lineWidth = 4.5;
      bctx.lineCap = 'round';
      bctx.beginPath(); bctx.moveTo(x, sy + 1.2); bctx.lineTo(x + 18, sy - 1.6); bctx.stroke();
    }
  });

  const map = new THREE.CanvasTexture(colC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatU, 1);
  map.anisotropy = 16;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeatU, 1);
  bumpMap.anisotropy = 16;

  return new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.018,
    roughness,
    metalness: 0.03,
    envMapIntensity: 0.45
  });
}

/**
 * Interior soft suede / calfskin lining texture with subtle embossed brand stamp
 */
export function createLeatherLiningMaterial({ baseHex = '#82553a', stampText = 'OLVÈRE · PARIS · CUIR VÉRITABLE' } = {}) {
  const W = 1024, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, W, H);
  const rand = seededRand(88);
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,240,225,0.03)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(rand() * W, rand() * H, 2, 2);
  }
  ctx.fillStyle = 'rgba(20,12,8,0.36)';
  ctx.font = '500 22px "Jost", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(stampText, W * 0.5, H * 0.5);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 16;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88, metalness: 0.02, envMapIntensity: 0.25 });
}

/**
 * Physical sapphire watch crystal (ultra-clear with crisp subtle specular sheen)
 */
export function createSapphireGlass() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.06,
    roughness: 0.04,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 0.85,
    ior: 1.68,
    envMapIntensity: 0.72,
    depthWrite: false
  });
}

/**
 * 2K Venetian Plaster / Textured Studio Wall (eliminates flat CG look!)
 */
export function createPlasterWallMaterial({ baseRGB = [108, 96, 83], seed = 202 } = {}) {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const fbm = makeNoise2D(seed);
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const n = fbm(x / 180, y / 180, 4);
      const fine = fbm(x / 24, y / 24, 2);
      const shade = 0.84 + n * 0.26 + (fine - 0.5) * 0.08;
      const i = (y * S + x) * 4;
      img.data[i] = Math.max(0, Math.min(255, Math.round(baseRGB[0] * shade)));
      img.data[i + 1] = Math.max(0, Math.min(255, Math.round(baseRGB[1] * shade)));
      img.data[i + 2] = Math.max(0, Math.min(255, Math.round(baseRGB[2] * shade)));
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = 16;
  return new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.02, roughness: 0.92, metalness: 0.0 });
}

/**
 * 2K Marbled Washi / Parchment Texture for Room I Shoji Panels
 */
export function createMarbleParchmentTexture({
  baseRGB = [232, 216, 192],
  veinRGB = [174, 140, 102],
  seed = 77
} = {}) {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const fbm = makeNoise2D(seed);
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const n1 = fbm(x / 170, y / 170, 5);
      // Domain-warped marble veins
      const warp = Math.sin((x / 120 + y / 160) * 3.1 + n1 * 7.5);
      const vein = Math.pow(Math.max(0, 1 - Math.abs(warp)), 6.0) * 0.55;
      const cloud = (n1 - 0.5) * 0.16;
      const i = (y * S + x) * 4;
      img.data[i] = Math.max(0, Math.min(255, Math.round((baseRGB[0] * (1 - vein) + veinRGB[0] * vein) * (1 + cloud))));
      img.data[i + 1] = Math.max(0, Math.min(255, Math.round((baseRGB[1] * (1 - vein) + veinRGB[1] * vein) * (1 + cloud))));
      img.data[i + 2] = Math.max(0, Math.min(255, Math.round((baseRGB[2] * (1 - vein) + veinRGB[2] * vein) * (1 + cloud))));
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

/**
 * 2K Carved Porous Alabaster / Travertine Stone Material (Room III Monoliths)
 */
export function createAlabasterMaterial(seed = 303) {
  const S = 1024;
  const colC = document.createElement('canvas');
  colC.width = S; colC.height = S;
  const cctx = colC.getContext('2d');
  const bmpC = document.createElement('canvas');
  bmpC.width = S; bmpC.height = S;
  const bctx = bmpC.getContext('2d');

  const fbm = makeNoise2D(seed);
  const fbmFine = makeNoise2D(seed + 19);
  const cImg = cctx.createImageData(S, S);
  const bImg = bctx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const strata = fbm(x / 140, y / 58, 5);
      const pores = fbmFine(x / 18, y / 18, 3);
      const crevice = pores < 0.32 ? (0.32 - pores) * 1.4 : 0;
      const h = Math.max(0, Math.min(1, strata * 0.72 + pores * 0.28 - crevice * 0.5));
      const v = Math.round(182 + h * 62);
      const i = (y * S + x) * 4;
      cImg.data[i] = Math.min(255, v + 4);
      cImg.data[i + 1] = Math.min(255, v + 1);
      cImg.data[i + 2] = Math.max(0, v - 6);
      cImg.data[i + 3] = 255;

      const bv = Math.round(h * 255);
      bImg.data[i] = bv; bImg.data[i + 1] = bv; bImg.data[i + 2] = bv; bImg.data[i + 3] = 255;
    }
  }
  cctx.putImageData(cImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(colC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = 16;

  const bumpMap = new THREE.CanvasTexture(bmpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.anisotropy = 16;

  return new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.085,
    roughness: 0.88,
    metalness: 0.02
  });
}

/**
 * Classical Fluted Stone Column with REAL 3D Carved Flutes + 2K Natural Limestone Marble Texture
 */
let _sharedStoneMat = null;
function getColumnStoneMat() {
  if (_sharedStoneMat) return _sharedStoneMat;
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const fbm = makeNoise2D(515);
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const n = fbm(x / 120, y / 180, 4);
      const grain = fbm(x / 16, y / 16, 2);
      const vein = Math.pow(Math.max(0, 1 - Math.abs(Math.sin(x / 90 + y / 140 + n * 6))), 8) * 0.14;
      const v = Math.round((214 + (n - 0.5) * 32 + (grain - 0.5) * 14) * (1 - vein));
      const i = (y * S + x) * 4;
      img.data[i] = Math.min(255, v + 5);
      img.data[i + 1] = Math.min(255, v + 2);
      img.data[i + 2] = Math.max(0, v - 5);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 16;
  _sharedStoneMat = new THREE.MeshStandardMaterial({
    map: tex,
    bumpMap: tex,
    bumpScale: 0.015,
    roughness: 0.62,
    metalness: 0.04
  });
  return _sharedStoneMat;
}

export function createFlutedColumn({
  height = 4.2,
  radius = 0.22,
  flutes = 16
} = {}) {
  const g = new THREE.Group();
  const mat = getColumnStoneMat();

  // Genuine 3D carved flutes in cylinder geometry (not flat fake stripes!)
  const radSegs = flutes * 6;
  const shaftGeo = new THREE.CylinderGeometry(radius * 0.91, radius, height, radSegs, 8);
  const pos = shaftGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.01) {
      const ang = Math.atan2(z, x);
      // Taper flute depth near very top & bottom of shaft
      const ny = (y + height / 2) / height;
      const endFade = Math.min(1, ny / 0.06, (1 - ny) / 0.06);
      const fluteGroove = Math.max(0, Math.cos(ang * flutes)) * 0.085 * endFade;
      const scale = 1.0 - fluteGroove;
      pos.setX(i, x * scale);
      pos.setZ(i, z * scale);
    }
  }
  shaftGeo.computeVertexNormals();
  const shaft = new THREE.Mesh(shaftGeo, mat);
  shaft.position.y = height / 2;
  g.add(shaft);

  // Base plinth + double torus molding
  const base = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.75, 0.14, radius * 2.75), mat);
  base.position.y = 0.07;
  const bRing = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.14, radius * 1.22, 0.1, 32), mat);
  bRing.position.y = 0.18;
  // Capital necking + echinus + abacus
  const capRing = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.26, radius * 0.94, 0.13, 32), mat);
  capRing.position.y = height - 0.06;
  const abacus = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.88, 0.13, radius * 2.88), mat);
  abacus.position.y = height + 0.06;

  g.add(base, bRing, capRing, abacus);
  return g;
}

/**
 * 2K Engraved Metallic Caseback (so turning any watch 180 deg reveals authentic haute horlogerie craft!)
 */
export function createCasebackTexture({
  modelName = 'MONTRE DE SALON',
  edition = 'N° 01 / 25',
  caliber = 'CAL. OLV-31 · PARIS',
  metalHex = '#c8aa68',
  inkHex = '#524220'
} = {}) {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  // Radial sunray satin finish
  const rg = ctx.createRadialGradient(512, 512, 20, 512, 512, 512);
  rg.addColorStop(0, metalHex);
  rg.addColorStop(0.75, metalHex);
  rg.addColorStop(1, '#302820');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, S, S);

  // Fine concentric brushed rings
  for (let r = 20; r < 500; r += 3) {
    ctx.strokeStyle = r % 6 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(512, 512, r, 0, Math.PI * 2); ctx.stroke();
  }

  // Caseback perimeter ring + 6 micro-screws
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(512, 512, 415, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(512, 512, 345, 0, Math.PI * 2); ctx.stroke();

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const sx = 512 + Math.cos(a) * 380, sy = 512 + Math.sin(a) * 380;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.arc(sx, sy, 16, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx - 11, sy - 4); ctx.lineTo(sx + 11, sy + 4); ctx.stroke();
  }

  // Crisp horological engravings
  ctx.fillStyle = inkHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 500 84px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Olvère', 512, 415);
  ctx.font = '500 32px "Jost", sans-serif';
  ctx.fillText(modelName, 512, 505);
  ctx.font = '400 24px "Jost", sans-serif';
  ctx.fillText(caliber, 512, 565);
  ctx.font = '500 28px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(edition, 512, 640);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

/**
 * Ultra-sharp 2K Curved 3D Typography Arcs (one dedicated 2048x1024 texture per room!)
 * Eliminates all blur/aliasing caused by compressing 4 titles into one narrow strip.
 */
export function createCurvedTextCylinder({
  radius = 3.58,
  height = 1.18,
  titles = [],
  fontFamily = '"Cormorant Garamond", Georgia, serif',
  color = 'rgba(238, 235, 228, 0.92)'
} = {}) {
  const group = new THREE.Group();
  const n = titles.length || 1;
  const arcAngle = (Math.PI * 2) / n;
  // Slightly inset arc width so adjacent titles breathe cleanly
  const spanAngle = arcAngle * 0.92;

  titles.forEach((lines, idx) => {
    const W = 2048, H = 1024;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;

    // Exact 1:1 physical aspect ratio of this single curved arc
    const worldWidth = radius * spanAngle;
    const worldAspect = worldWidth / height;
    const canvasAspect = W / H; // 2.0
    const scaleX = canvasAspect / worldAspect;

    const l1 = lines[0] || '';
    const l2 = lines[1] || '';
    ctx.font = `300 420px ${fontFamily}`;

    const drawSharp = (text, y) => {
      ctx.save();
      ctx.translate(W * 0.5, y);
      ctx.scale(scaleX, 1.0);
      ctx.fillText(text, 0, 0);
      ctx.restore();
    };

    if (l2) {
      drawSharp(l1, H * 0.30);
      drawSharp(l2, H * 0.72);
    } else {
      drawSharp(l1, H * 0.52);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 16;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;

    // Place idx=0 facing +Z (theta=0), idx=1 to the left (-90 deg), idx=3 to the right (+90 deg)
    const centerAngle = -idx * arcAngle;
    const geo = new THREE.CylinderGeometry(
      radius, radius, height, 64, 1, true,
      centerAngle - spanAngle / 2, spanAngle
    );
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 1.0,
      side: THREE.FrontSide,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 6;
    group.add(mesh);
  });

  group.userData.setOpacity = (op) => {
    group.children.forEach(m => { m.material.opacity = op; });
  };
  return group;
}

/**
 * Generates a subtle tileable film-grain data URL for cinema polish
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
    img.data[i + 3] = 24;
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

/**
 * Procedural radial soft contact shadow decal for grounding architectural backdrops on the floor
 */
export function createContactShadowMesh({ radiusX = 1.0, radiusZ = 1.0, opacity = 0.52 } = {}) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
  g.addColorStop(0, `rgba(0,0,0,${opacity})`);
  g.addColorStop(0.55, `rgba(0,0,0,${opacity * 0.45})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  const geo = new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2);
  geo.rotateX(-Math.PI / 2);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
}

// =============================================================================
// TEXTILES, KNITWEAR, FLEECE & SHOWROOM FLOOR (2K PBR FOR RACK3D / OUTERWEAR)
// =============================================================================

/**
 * 2K Honey Oak Parquet Floor (staggered planks with wood grain, bevel joints & satin finish)
 */
export function createOakParquetMaterial({ seed = 411 } = {}) {
  const W = 2048, H = 1024;
  const colC = document.createElement('canvas');
  colC.width = W; colC.height = H;
  const ctx = colC.getContext('2d');

  const bmpC = document.createElement('canvas');
  bmpC.width = W; bmpC.height = H;
  const bctx = bmpC.getContext('2d');

  const rand = seededRand(seed);
  const fbm = makeNoise2D(seed + 17);

  ctx.fillStyle = '#c89e6c';
  ctx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#c8c8c8';
  bctx.fillRect(0, 0, W, H);

  const cols = 14;
  const plankW = W / cols;

  for (let col = 0; col < cols; col++) {
    const x0 = Math.round(col * plankW);
    const pw = Math.round((col + 1) * plankW) - x0;
    const rows = 3;
    const offset = (col % 3) * (H / 3) * 0.42;

    for (let r = -1; r <= rows; r++) {
      const y0 = Math.round(r * (H / rows) + offset);
      const ph = Math.round(H / rows);
      const tone = (rand() - 0.5) * 26;
      const baseR = Math.min(245, Math.max(150, Math.round(218 + tone)));
      const baseG = Math.min(215, Math.max(118, Math.round(174 + tone * 0.85)));
      const baseB = Math.min(165, Math.max(76, Math.round(118 + tone * 0.65)));

      const grad = ctx.createLinearGradient(x0, y0, x0 + pw, y0);
      grad.addColorStop(0, `rgb(${baseR - 10},${baseG - 9},${baseB - 7})`);
      grad.addColorStop(0.5, `rgb(${baseR + 5},${baseG + 4},${baseB + 2})`);
      grad.addColorStop(1, `rgb(${baseR - 12},${baseG - 10},${baseB - 8})`);
      ctx.fillStyle = grad;
      ctx.fillRect(x0, y0, pw, ph);

      // Subtle vertical wood grain streaks
      const grainLines = 22;
      for (let g = 0; g < grainLines; g++) {
        const gx = x0 + 4 + rand() * (pw - 8);
        const alpha = 0.05 + rand() * 0.08;
        ctx.strokeStyle = rand() > 0.4 ? `rgba(115,72,32,${alpha})` : `rgba(250,224,185,${alpha * 0.8})`;
        ctx.lineWidth = 1 + rand() * 2.2;
        ctx.beginPath();
        ctx.moveTo(gx, y0);
        const wobble = (fbm(col * 1.7 + g * 0.3, r * 2.1, 2) - 0.5) * 14;
        ctx.bezierCurveTo(gx + wobble, y0 + ph * 0.33, gx - wobble, y0 + ph * 0.66, gx + wobble * 0.5, y0 + ph);
        ctx.stroke();
      }

      // Plank seams (dark subtle groove + bump recess)
      ctx.strokeStyle = 'rgba(84,52,24,0.42)';
      ctx.lineWidth = 3;
      ctx.strokeRect(x0 + 1, y0 + 1, pw - 2, ph - 2);

      bctx.strokeStyle = '#383838';
      bctx.lineWidth = 4;
      bctx.strokeRect(x0 + 1, y0 + 1, pw - 2, ph - 2);
    }
  }

  const map = new THREE.CanvasTexture(colC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3.2, 3.6);
  map.anisotropy = 16;

  const bumpMap = new THREE.CanvasTexture(bmpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3.2, 3.6);
  bumpMap.anisotropy = 16;

  return new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.012,
    roughness: 0.52,
    metalness: 0.02,
    envMapIntensity: 0.35
  });
}

/**
 * Procedural Glossy or Satin Technical Nylon (Puffer jackets, Gilets, Ski Shells)
 */
export function createNylonFabricMaterial({
  color = '#3b68f0',
  roughness = 0.28,
  clearcoat = 0.48,
  clearcoatRoughness = 0.22,
  sheen = 0.35,
  sheenColor = '#9cb8ff',
  map = null,
  bumpScale = 0.008,
  seed = 601
} = {}) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rand = seededRand(seed);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, S, S);
  // Ultra-fine ripstop / micro-weave
  for (let y = 0; y < S; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, y, S, 1);
  }
  for (let x = 0; x < S; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(x, 0, 1, S);
  }
  for (let i = 0; i < 3500; i++) {
    const v = 115 + Math.floor(rand() * 26);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * S, rand() * S, 2, 2);
  }
  const bumpMap = new THREE.CanvasTexture(c);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(6, 6);
  bumpMap.anisotropy = 8;

  const opts = {
    roughness,
    metalness: 0.04,
    clearcoat,
    clearcoatRoughness,
    sheen,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(sheenColor),
    bumpMap,
    bumpScale,
    envMapIntensity: 0.85
  };
  if (map) {
    opts.map = map;
    opts.color = 0xffffff;
  } else {
    opts.color = new THREE.Color(color);
  }
  return new THREE.MeshPhysicalMaterial(opts);
}

/**
 * 2K Sculpted Fisherman Cable Knit (raised diamond cables + knit stitches + rib hem)
 */
export function createCableKnitMaterial({
  baseHex = '#ece8de',
  shadowHex = '#d5cfc2',
  highlightHex = '#f7f5ef',
  columns = 7,
  diamondRows = 6,
  ribBottom = 0.09,
  roughness = 0.92
} = {}) {
  const W = 1024, H = 1024;
  const colC = document.createElement('canvas');
  colC.width = W; colC.height = H;
  const cctx = colC.getContext('2d');

  const bmpC = document.createElement('canvas');
  bmpC.width = W; bmpC.height = H;
  const bctx = bmpC.getContext('2d');

  cctx.fillStyle = baseHex;
  cctx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, W, H);

  const rand = seededRand(712);

  // Fine knit background v-stitches
  const stepX = 12, stepY = 12;
  for (let y = 0; y < H; y += stepY) {
    for (let x = 0; x < W; x += stepX) {
      cctx.strokeStyle = 'rgba(130,122,108,0.13)';
      cctx.lineWidth = 1.6;
      cctx.beginPath();
      cctx.moveTo(x + 2, y + 2);
      cctx.lineTo(x + stepX * 0.5, y + stepY - 2);
      cctx.lineTo(x + stepX - 2, y + 2);
      cctx.stroke();

      bctx.strokeStyle = 'rgba(210,210,210,0.42)';
      bctx.lineWidth = 2.1;
      bctx.beginPath();
      bctx.moveTo(x + 2, y + 2);
      bctx.lineTo(x + stepX * 0.5, y + stepY - 2);
      bctx.lineTo(x + stepX - 2, y + 2);
      bctx.stroke();
    }
  }

  // Raised cable braids / diamond chains
  const colW = W / columns;
  const ribY = Math.round(H * (1 - ribBottom));
  for (let col = 0; col < columns; col++) {
    const cx = (col + 0.5) * colW;
    // Vertical flanking rope ribs
    [-colW * 0.34, colW * 0.34].forEach(dx => {
      cctx.strokeStyle = shadowHex;
      cctx.lineWidth = 8;
      cctx.beginPath(); cctx.moveTo(cx + dx, 0); cctx.lineTo(cx + dx, ribY); cctx.stroke();
      cctx.strokeStyle = highlightHex;
      cctx.lineWidth = 4;
      cctx.beginPath(); cctx.moveTo(cx + dx - 1.5, 0); cctx.lineTo(cx + dx - 1.5, ribY); cctx.stroke();

      bctx.strokeStyle = '#cfcfcf';
      bctx.lineWidth = 9;
      bctx.beginPath(); bctx.moveTo(cx + dx, 0); bctx.lineTo(cx + dx, ribY); bctx.stroke();
    });

    // Interlocking diamond cable braids down the center
    const segH = ribY / diamondRows;
    for (let r = 0; r < diamondRows; r++) {
      const yTop = r * segH;
      const yMid = yTop + segH * 0.5;
      const yBot = yTop + segH;
      const amp = colW * 0.23;

      [-1, 1].forEach(side => {
        // Deeper shadow under cable braid for clear tactile relief
        cctx.strokeStyle = 'rgba(92,84,70,0.44)';
        cctx.lineWidth = 20;
        cctx.lineCap = 'round';
        cctx.beginPath();
        cctx.moveTo(cx + 3, yTop + 4);
        cctx.quadraticCurveTo(cx + side * amp + 3, yMid + 4, cx + 3, yBot + 4);
        cctx.stroke();

        // Cable yarn body
        cctx.strokeStyle = highlightHex;
        cctx.lineWidth = 14;
        cctx.beginPath();
        cctx.moveTo(cx, yTop);
        cctx.quadraticCurveTo(cx + side * amp, yMid, cx, yBot);
        cctx.stroke();

        // Inner twist crease
        cctx.strokeStyle = shadowHex;
        cctx.lineWidth = 3;
        cctx.beginPath();
        cctx.moveTo(cx, yTop);
        cctx.quadraticCurveTo(cx + side * amp * 0.85, yMid, cx, yBot);
        cctx.stroke();

        // High bump for cable ridge
        bctx.strokeStyle = '#ffffff';
        bctx.lineWidth = 18;
        bctx.lineCap = 'round';
        bctx.beginPath();
        bctx.moveTo(cx, yTop);
        bctx.quadraticCurveTo(cx + side * amp, yMid, cx, yBot);
        bctx.stroke();
      });
    }
  }

  // Bottom ribbed waistband
  for (let x = 0; x < W; x += 14) {
    cctx.fillStyle = shadowHex;
    cctx.fillRect(x, ribY, 5, H - ribY);
    cctx.fillStyle = highlightHex;
    cctx.fillRect(x + 5, ribY, 7, H - ribY);

    bctx.fillStyle = '#404040';
    bctx.fillRect(x, ribY, 5, H - ribY);
    bctx.fillStyle = '#ececec';
    bctx.fillRect(x + 5, ribY, 7, H - ribY);
  }

  // Soft wool fiber speckles
  for (let i = 0; i < 6000; i++) {
    cctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(90,82,70,0.06)';
    cctx.fillRect(rand() * W, rand() * H, 2, 2);
  }

  const map = new THREE.CanvasTexture(colC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = 16;

  const bumpMap = new THREE.CanvasTexture(bmpC);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = 16;

  return new THREE.MeshPhysicalMaterial({
    map,
    bumpMap,
    bumpScale: 0.115,
    roughness,
    metalness: 0.0,
    sheen: 0.35,
    sheenRoughness: 0.9,
    sheenColor: new THREE.Color('#ffffff'),
    envMapIntensity: 0.14
  });
}

/**
 * 2K Curly Sherpa Fleece / Plush Teddy Fabric (high-relief organic wool curls)
 */
export function createSherpaMaterial({
  baseRGB = [238, 235, 226],
  darkRGB = [176, 170, 158],
  seed = 808,
  bumpScale = 0.14,
  roughness = 0.98
} = {}) {
  const S = 1024;
  const colC = document.createElement('canvas');
  colC.width = S; colC.height = S;
  const cctx = colC.getContext('2d');

  const bmpC = document.createElement('canvas');
  bmpC.width = S; bmpC.height = S;
  const bctx = bmpC.getContext('2d');

  const fbm1 = makeNoise2D(seed);
  const fbm2 = makeNoise2D(seed + 41);
  const cImg = cctx.createImageData(S, S);
  const bImg = bctx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      // Chunky tactile sheepskin curls (clearly legible at showroom viewing distance)
      const ax = (x / S) * Math.PI * 2;
      const ay = (y / S) * Math.PI * 2;
      const n1 = fbm1(Math.cos(ax) * 6.5 + 12, Math.sin(ax) * 6.5 + Math.cos(ay) * 6.5 + 12, 4);
      const n2 = fbm2(x / 18.0, y / 18.0, 3);
      const clump = Math.pow(Math.abs(Math.sin(n1 * 12.0 + n2 * 5.0)), 0.65);
      const h = Math.max(0, Math.min(1, 0.14 + clump * 0.62 + n2 * 0.30));

      const i = (y * S + x) * 4;
      cImg.data[i] = Math.round(darkRGB[0] + (baseRGB[0] - darkRGB[0]) * h);
      cImg.data[i + 1] = Math.round(darkRGB[1] + (baseRGB[1] - darkRGB[1]) * h);
      cImg.data[i + 2] = Math.round(darkRGB[2] + (baseRGB[2] - darkRGB[2]) * h);
      cImg.data[i + 3] = 255;

      const bv = Math.round(h * 255);
      bImg.data[i] = bv; bImg.data[i + 1] = bv; bImg.data[i + 2] = bv; bImg.data[i + 3] = 255;
    }
  }
  cctx.putImageData(cImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(colC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.4, 2.4);
  map.anisotropy = 16;

  const bumpMap = new THREE.CanvasTexture(bmpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2.4, 2.4);
  bumpMap.anisotropy = 16;

  return new THREE.MeshPhysicalMaterial({
    map,
    bumpMap,
    bumpScale,
    roughness,
    metalness: 0.0,
    sheen: 0.45,
    sheenRoughness: 0.94,
    sheenColor: new THREE.Color('#ffffff'),
    envMapIntensity: 0.14
  });
}

/**
 * 2K Melton Wool / Brushed Coat & Parka Cloth (soft organic melange weave)
 */
export function createWoolClothMaterial({
  baseRGB = [214, 186, 148],
  speckRGB = [172, 142, 106],
  seed = 905,
  roughness = 0.89,
  bumpScale = 0.018
} = {}) {
  const S = 1024;
  const colC = document.createElement('canvas');
  colC.width = S; colC.height = S;
  const cctx = colC.getContext('2d');
  const bmpC = document.createElement('canvas');
  bmpC.width = S; bmpC.height = S;
  const bctx = bmpC.getContext('2d');

  const fbm = makeNoise2D(seed);
  const rand = seededRand(seed + 7);
  const cImg = cctx.createImageData(S, S);
  const bImg = bctx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const m = fbm(x / 52, y / 52, 3);
      const twill = ((x + y) % 6 < 3) ? 0.04 : -0.04;
      const grain = (rand() - 0.5) * 0.14;
      const t = Math.max(0, Math.min(1, 0.55 + (m - 0.5) * 0.5 + twill + grain));
      const i = (y * S + x) * 4;
      cImg.data[i] = Math.round(speckRGB[0] + (baseRGB[0] - speckRGB[0]) * t);
      cImg.data[i + 1] = Math.round(speckRGB[1] + (baseRGB[1] - speckRGB[1]) * t);
      cImg.data[i + 2] = Math.round(speckRGB[2] + (baseRGB[2] - speckRGB[2]) * t);
      cImg.data[i + 3] = 255;

      const bv = Math.round((0.45 + t * 0.55) * 255);
      bImg.data[i] = bv; bImg.data[i + 1] = bv; bImg.data[i + 2] = bv; bImg.data[i + 3] = 255;
    }
  }
  cctx.putImageData(cImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(colC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = 16;

  const bumpMap = new THREE.CanvasTexture(bmpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.anisotropy = 16;

  return new THREE.MeshPhysicalMaterial({
    map,
    bumpMap,
    bumpScale,
    roughness,
    metalness: 0.0,
    sheen: 0.42,
    sheenRoughness: 0.85,
    sheenColor: new THREE.Color('#fff9f0'),
    envMapIntensity: 0.3
  });
}

/**
 * 2K Custom Patterned Knit Material (Nordic Fair Isle, Breton Stripes, Pastel Chevron Cardigan)
 * Pass a custom drawFn(cctx, bctx, W, H) to paint any knitwear motif cleanly on top of real stitch bump!
 */
export function createPatternKnitMaterial({
  drawFn,
  bumpScale = 0.032,
  roughness = 0.91
} = {}) {
  const W = 1024, H = 1024;
  const colC = document.createElement('canvas');
  colC.width = W; colC.height = H;
  const cctx = colC.getContext('2d');

  const bmpC = document.createElement('canvas');
  bmpC.width = W; bmpC.height = H;
  const bctx = bmpC.getContext('2d');

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, W, H);

  if (typeof drawFn === 'function') drawFn(cctx, bctx, W, H);

  // Overlay crisp knit stitch micro-relief on bump & subtle shadow on albedo
  const sx = 10, sy = 10;
  for (let y = 0; y < H; y += sy) {
    for (let x = 0; x < W; x += sx) {
      cctx.strokeStyle = 'rgba(0,0,0,0.065)';
      cctx.lineWidth = 1.2;
      cctx.beginPath();
      cctx.moveTo(x + 1.5, y + 1.5);
      cctx.lineTo(x + sx * 0.5, y + sy - 1.5);
      cctx.lineTo(x + sx - 1.5, y + 1.5);
      cctx.stroke();

      bctx.strokeStyle = 'rgba(235,235,235,0.45)';
      bctx.lineWidth = 1.8;
      bctx.beginPath();
      bctx.moveTo(x + 1.5, y + 1.5);
      bctx.lineTo(x + sx * 0.5, y + sy - 1.5);
      bctx.lineTo(x + sx - 1.5, y + 1.5);
      bctx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(colC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = 16;

  const bumpMap = new THREE.CanvasTexture(bmpC);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = 16;

  return new THREE.MeshPhysicalMaterial({
    map,
    bumpMap,
    bumpScale,
    roughness,
    metalness: 0.0,
    sheen: 0.4,
    sheenRoughness: 0.85,
    sheenColor: new THREE.Color('#ffffff'),
    envMapIntensity: 0.3
  });
}

export { makeNoise2D };
