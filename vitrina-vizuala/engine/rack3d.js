import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/**
 * VSKA Modular Photorealistic 3D Clothing Rack Showroom Engine (`engine/rack3d.js` v4 Volumetric 360°)
 *
 * Features:
 * - Closed Double-Shell Volumetric 3D Garments (Front + Back studio textures + Distance-Field 3D Inflation
 *   + Curved Tangent-Space Normals + Physical Sheen + real-time 360° silhouette shadows via customDepthMaterial)
 * - Luxury Scandinavian Boutique environment: Nano Banana 2K limewash plaster wall (Albedo + Normal + Roughness),
 *   2K matte brushed white-oak parquet (Albedo + Normal + Roughness + AO), architectural beveled baseboard,
 *   warm diagonal window spotlight, contact AO shadows under rack flanges & baseboard, and ultra-soft 4K shadows
 * - Full 360° interactive inspection: drag garment directly to spin 360° with inertia + tilt camera vertically,
 *   drag rail/background to browse all 12 pieces, 180° smooth flip, 360° auto-turntable, macro fabric zoom,
 *   intro rail wave animation, smart neighbor spreading, pendulum hanger physics, and procedural Web Audio.
 */

export async function loadGarmentVMesh(url, materialResolver) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load ${url}: HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  const dv = new DataView(buf);
  const headerLen = dv.getUint32(0, true);
  const headerText = new TextDecoder('utf-8').decode(new Uint8Array(buf, 4, headerLen));
  const { parts } = JSON.parse(headerText);

  const group = new THREE.Group();
  let offset = 4 + headerLen;

  for (const part of parts) {
    const { name, matKey, vCount, iCount } = part;
    const pos = new Float32Array(buf, offset, vCount * 3);
    offset += vCount * 3 * 4;
    const norm = new Float32Array(buf, offset, vCount * 3);
    offset += vCount * 3 * 4;
    const uv = new Float32Array(buf, offset, vCount * 2);
    offset += vCount * 2 * 4;
    const idx = new Uint32Array(buf, offset, iCount);
    offset += iCount * 4;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    const uvAttr = new THREE.BufferAttribute(uv, 2);
    geo.setAttribute('uv', uvAttr);
    geo.setAttribute('uv2', uvAttr);
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingSphere();

    const mat = typeof materialResolver === 'function' ? materialResolver(matKey, name) : materialResolver[matKey];
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

export function createPBRFabricMaterial(loader, basePath, prefix, {
  repeatX = 1,
  repeatY = 1,
  normalScale = 1.35,
  aoIntensity = 0.85,
  roughness = 1.0,
  metalness = 0.0,
  sheen = 0.55,
  sheenRoughness = 0.72,
  sheenColor = '#ffffff',
  clearcoat = 0.0,
  clearcoatRoughness = 0.25,
  envMapIntensity = 0.36,
  color = 0xffffff,
  hasRough = true,
  hasAO = true,
  side = THREE.DoubleSide
} = {}) {
  const prep = (tex, isSRGB) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 16;
    if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const map = prep(loader.load(`${basePath}/${prefix}_albedo.webp`), true);
  const normalMap = prep(loader.load(`${basePath}/${prefix}_normal.webp`), false);
  const opts = {
    color,
    map,
    normalMap,
    normalScale: new THREE.Vector2(normalScale, normalScale),
    roughness,
    metalness,
    sheen,
    sheenRoughness,
    sheenColor: new THREE.Color(sheenColor),
    clearcoat,
    clearcoatRoughness,
    envMapIntensity,
    side
  };
  if (hasRough) opts.roughnessMap = prep(loader.load(`${basePath}/${prefix}_rough.webp`), false);
  if (hasAO) {
    opts.aoMap = prep(loader.load(`${basePath}/${prefix}_ao.webp`), false);
    opts.aoMapIntensity = aoIntensity;
  }
  return new THREE.MeshPhysicalMaterial(opts);
}

/**
 * Closed Volumetric Double-Shell 3D Garment from Front + Back studio RGBA + 3D Inflation Depth + Curved Normal maps!
 * - Front shell bulges smoothly in +Z; Back shell (rotated PI around Y) bulges smoothly in -Z.
 * - Both halves seal tightly along z = 0 (with subtle -0.005 overlap bias) -> genuine 3D thickness from 45° and 90°!
 * - Exact hook alignment so the photographed steel hook arches directly over the 3D matte-black crossbar.
 */
export function createPhotoReliefGarment(loader, basePath, {
  frontPrefix,
  hasBack = true,
  height = 1.48,
  aspect = 0.67,
  hookU = 0.5,
  hookVFromTop = 0.032,
  reliefDepth = 0.16,
  normalScale = 0.85,
  roughness = 0.88,
  sheen = 0.38,
  sheenColor = '#f5eadb'
} = {}) {
  const group = new THREE.Group();
  const width = height * aspect;

  const prepTex = (url, isSRGB) => {
    const t = loader.load(url);
    t.anisotropy = 16;
    if (isSRGB) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const fMap = prepTex(`${basePath}/${frontPrefix}_rgba.webp`, true);
  const fDepth = prepTex(`${basePath}/${frontPrefix}_depth.webp`, false);
  const fNorm = prepTex(`${basePath}/${frontPrefix}_normal.webp`, false);

  // Ultra-fine subdivided shell for seamless watertight 3D sleeves & shoulders at 3/4 and 90° profile
  const fGeo = new THREE.PlaneGeometry(width, height, 128, 192);
  const shiftX = (0.5 - hookU) * width;
  const shiftY = -height * (0.5 - hookVFromTop);
  fGeo.translate(shiftX, shiftY, 0);

  const halfThick = reliefDepth;
  const sealBias = -0.002;

  const fMat = new THREE.MeshPhysicalMaterial({
    map: fMap,
    transparent: true,
    alphaTest: 0.22,
    depthWrite: true,
    displacementMap: fDepth,
    displacementScale: halfThick,
    displacementBias: sealBias,
    normalMap: fNorm,
    normalScale: new THREE.Vector2(normalScale, normalScale),
    roughness,
    metalness: 0.0,
    sheen,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color(sheenColor),
    envMapIntensity: 0.28,
    side: hasBack ? THREE.FrontSide : THREE.DoubleSide
  });

  const frontMesh = new THREE.Mesh(fGeo, fMat);
  frontMesh.castShadow = true;
  frontMesh.receiveShadow = true;
  frontMesh.customDepthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: fMap,
    alphaTest: 0.42,
    displacementMap: fDepth,
    displacementScale: halfThick,
    displacementBias: sealBias,
    side: THREE.DoubleSide
  });
  group.add(frontMesh);

  if (hasBack) {
    const bMap = prepTex(`${basePath}/${frontPrefix}_back_rgba.webp`, true);
    const bDepth = prepTex(`${basePath}/${frontPrefix}_back_depth.webp`, false);
    const bNorm = prepTex(`${basePath}/${frontPrefix}_back_normal.webp`, false);

    const bGeo = new THREE.PlaneGeometry(width, height, 128, 192);
    // When rotated PI around Y, local +X maps to world -X, so mirror shiftX so hook aligns 1:1!
    bGeo.translate(-shiftX, shiftY, 0);

    const bMat = new THREE.MeshPhysicalMaterial({
      map: bMap,
      transparent: true,
      alphaTest: 0.22,
      depthWrite: true,
      displacementMap: bDepth,
      displacementScale: halfThick,
      displacementBias: sealBias,
      normalMap: bNorm,
      normalScale: new THREE.Vector2(normalScale, normalScale),
      roughness,
      metalness: 0.0,
      sheen,
      sheenRoughness: 0.78,
      sheenColor: new THREE.Color(sheenColor),
      envMapIntensity: 0.28,
      side: THREE.FrontSide
    });

    const backMesh = new THREE.Mesh(bGeo, bMat);
    backMesh.rotation.y = Math.PI;
    backMesh.castShadow = true;
    backMesh.receiveShadow = true;
    backMesh.customDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: bMap,
      alphaTest: 0.42,
      displacementMap: bDepth,
      displacementScale: halfThick,
      displacementBias: sealBias,
      side: THREE.DoubleSide
    });
    group.add(backMesh);
  }

  return group;
}

/**
 * Procedural contact AO shadow canvas texture (soft radial drop-off for rack flanges / wall-floor seam)
 */
function createRadialShadowTex(size = 256, power = 1.9, maxAlpha = 0.46) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.5);
  g.addColorStop(0.0, `rgba(18,22,28,${maxAlpha})`);
  g.addColorStop(0.42, `rgba(18,22,28,${(maxAlpha * 0.52).toFixed(3)})`);
  g.addColorStop(0.75, `rgba(18,22,28,${(maxAlpha * 0.14).toFixed(3)})`);
  g.addColorStop(1.0, 'rgba(18,22,28,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createLinearAOTex(w = 64, h = 256, maxAlpha = 0.28) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.0, `rgba(20,24,30,${maxAlpha})`);
  g.addColorStop(0.32, `rgba(20,24,30,${(maxAlpha * 0.35).toFixed(3)})`);
  g.addColorStop(1.0, 'rgba(20,24,30,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Industrial brushed dark-steel tubular garment rack + floor contact AO shadows
 */
function buildIndustrialRack({ span = 9.8, railY = 1.16, floorY = -1.62, pipeRadius = 0.046 } = {}) {
  const g = new THREE.Group();
  const pipeMat = new THREE.MeshPhysicalMaterial({
    color: 0x16181c,
    metalness: 0.78,
    roughness: 0.30,
    clearcoat: 0.22,
    clearcoatRoughness: 0.34,
    envMapIntensity: 0.95
  });

  const halfSpan = span * 0.5;
  const bendR = 0.21;
  const uprightH = (railY - bendR) - floorY;

  const bar = new THREE.Mesh(
    new THREE.CylinderGeometry(pipeRadius, pipeRadius, span - bendR * 2, 36),
    pipeMat
  );
  bar.rotation.z = Math.PI / 2;
  bar.position.y = railY;
  bar.castShadow = true;
  bar.receiveShadow = true;
  g.add(bar);

  const flangeAOTex = createRadialShadowTex(256, 1.8, 0.44);
  const flangeAOMat = new THREE.MeshBasicMaterial({
    map: flangeAOTex,
    transparent: true,
    depthWrite: false
  });

  [-1, 1].forEach(side => {
    const x = side * halfSpan;
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(pipeRadius, pipeRadius, uprightH, 28),
      pipeMat
    );
    post.position.set(x, floorY + uprightH * 0.5, 0);
    post.castShadow = true;
    post.receiveShadow = true;
    g.add(post);

    const elbowPts = [];
    for (let i = 0; i <= 20; i++) {
      const a = (i / 20) * (Math.PI / 2);
      elbowPts.push(new THREE.Vector3(
        side * (halfSpan - bendR + Math.cos(a) * bendR),
        (railY - bendR) + Math.sin(a) * bendR,
        0
      ));
    }
    const elbow = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(elbowPts), 24, pipeRadius * 1.12, 20, false),
      pipeMat
    );
    elbow.castShadow = true;
    g.add(elbow);

    const collarH = new THREE.Mesh(new THREE.CylinderGeometry(pipeRadius * 1.24, pipeRadius * 1.24, 0.042, 24), pipeMat);
    collarH.rotation.z = Math.PI / 2;
    collarH.position.set(side * (halfSpan - bendR), railY, 0);
    const collarV = new THREE.Mesh(new THREE.CylinderGeometry(pipeRadius * 1.24, pipeRadius * 1.24, 0.042, 24), pipeMat);
    collarV.position.set(x, railY - bendR, 0);
    g.add(collarH, collarV);

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.29, 0.028, 40), pipeMat);
    disc.position.set(x, floorY + 0.014, 0);
    disc.castShadow = true;
    disc.receiveShadow = true;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(pipeRadius * 1.46, pipeRadius * 1.72, 0.082, 24), pipeMat);
    hub.position.set(x, floorY + 0.055, 0);
    hub.castShadow = true;
    g.add(disc, hub);

    // Ground contact AO disc right under each steel foot
    const aoDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.85), flangeAOMat);
    aoDisc.rotation.x = -Math.PI / 2;
    aoDisc.position.set(x + 0.04, floorY + 0.003, -0.04);
    g.add(aoDisc);
  });

  return g;
}

function buildChromeHook({ stemLen = 0.24 } = {}) {
  const g = new THREE.Group();
  const hookMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6e9ee,
    metalness: 0.88,
    roughness: 0.22,
    clearcoat: 0.3,
    envMapIntensity: 1.2
  });
  const hookPts = [];
  for (let i = 0; i <= 16; i++) {
    const a = -0.35 + (i / 16) * (Math.PI * 1.32);
    const r = 0.060;
    hookPts.push(new THREE.Vector3(0, Math.sin(a) * r + 0.020, -Math.cos(a) * r));
  }
  hookPts.push(new THREE.Vector3(0, -0.045, 0));
  hookPts.push(new THREE.Vector3(0, -stemLen + 0.005, 0));
  const hook = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hookPts), 28, 0.0078, 12, false), hookMat);
  hook.castShadow = true;
  g.add(hook);
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.018, 16), hookMat);
  ferrule.position.set(0, -stemLen + 0.008, 0);
  g.add(ferrule);
  return g;
}

// =============================================================================
// MAIN SHOWROOM ENGINE v4 (VOLUMETRIC 360° INTERACTIVE)
// =============================================================================

export async function createRack3D({
  canvas,
  items = [],
  texBasePath = './assets/brrr/tex',
  initialFocus = 5, // Camel Overcoat center hero!
  railY = 1.16,
  floorY = -1.62,
  onFocusChange = () => {},
  onZoomChange = () => {},
  onFrame = () => {},
  onReady = () => {}
}) {
  const N = items.length;
  const rackSpan = Math.max(9.2, N * 0.72 + 1.55);
  const baseSpacing = (rackSpan - 1.95) / Math.max(1, N - 1);
  const firstX = -((N - 1) * baseSpacing) * 0.5;

  // 1. Renderer (ACESFilmic + sRGB + 4K Ultra-Soft PCF Shadows + 4x MSAA HalfFloat)
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#959ca5');
  scene.fog = new THREE.Fog('#959ca5', 22, 42);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.44;

  const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 80);
  camera.position.set(0, 0.56, 15.8);

  const dpr = Math.min(window.devicePixelRatio, 2);
  const rt = new THREE.WebGLRenderTarget(
    Math.floor(window.innerWidth * dpr),
    Math.floor(window.innerHeight * dpr),
    { type: THREE.HalfFloatType, samples: 4 }
  );
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new OutputPass());

  // 2. Luxury Scandinavian Boutique 4-Light Architectural Rig
  // Balanced cool skylight + warm oak floor bounce
  const hemi = new THREE.HemisphereLight(0xf2f6fc, 0x8f8578, 0.44);
  scene.add(hemi);

  // Main diffused overhead-left studio softbox casting ultra-soft 4K shadows onto limewash wall
  const keyLight = new THREE.DirectionalLight(0xfff7ec, 1.95);
  keyLight.position.set(-4.2, 5.1, 8.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(4096, 4096);
  keyLight.shadow.camera.near = 2.0;
  keyLight.shadow.camera.far = 24.0;
  keyLight.shadow.camera.left = -8.8;
  keyLight.shadow.camera.right = 8.8;
  keyLight.shadow.camera.top = 4.8;
  keyLight.shadow.camera.bottom = -3.6;
  keyLight.shadow.bias = -0.00025;
  keyLight.shadow.normalBias = 0.018;
  keyLight.shadow.radius = 4.4;
  scene.add(keyLight);

  // Soft warm daylight wash from left boutique window (creates gentle atmospheric gradient on plaster & oak!)
  const windowSpot = new THREE.SpotLight(0xfff1dc, 18.0, 26, Math.PI * 0.36, 0.92, 1.35);
  windowSpot.position.set(-7.5, 5.4, 5.2);
  windowSpot.target.position.set(1.2, -0.4, -1.2);
  scene.add(windowSpot);
  scene.add(windowSpot.target);

  // Cool architectural fill from right to softly sculpt 3D rounded sleeves & knit relief
  const fillLight = new THREE.DirectionalLight(0xd9e6f8, 0.72);
  fillLight.position.set(6.0, 1.8, 5.4);
  scene.add(fillLight);

  // Dedicated dynamic rim light that follows the active garment during 360° inspection (lights up wool sheen!)
  const rimLight = new THREE.DirectionalLight(0xfff3e2, 1.35);
  rimLight.position.set(1.4, 4.4, -5.6);
  scene.add(rimLight);

  // 3. Real Architectural Limewash Plaster Wall + Beveled Baseboard + 2K Scandinavian White Oak Floor
  let texturesDone = false;
  let meshesDone = false;
  let readyFired = false;
  let introStartTime = -1;

  const checkReady = () => {
    if (!readyFired && texturesDone && meshesDone) {
      readyFired = true;
      introStartTime = performance.now();
      onReady();
    }
  };
  const loadMgr = new THREE.LoadingManager(() => {
    texturesDone = true;
    checkReady();
  });
  const texLoader = new THREE.TextureLoader(loadMgr);

  const wallZ = -1.36;
  const prepTile = (url, rx, ry, isSRGB) => {
    const t = texLoader.load(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 16;
    if (isSRGB) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const wallAlb = prepTile(`${texBasePath}/wall_albedo.webp`, 2.2, 1.35, true);
  const wallNorm = prepTile(`${texBasePath}/wall_normal.webp`, 2.2, 1.35, false);
  const wallRough = prepTile(`${texBasePath}/wall_rough.webp`, 2.2, 1.35, false);

  const wallMat = new THREE.MeshStandardMaterial({
    map: wallAlb,
    normalMap: wallNorm,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: wallRough,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.14
  });
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(38, 16), wallMat);
  backWall.position.set(0, 3.2, wallZ);
  backWall.receiveShadow = true;
  scene.add(backWall);

  // Two-tier architectural Scandinavian baseboard with subtle top lip + wall/floor contact AO
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0xe6e8eb,
    roughness: 0.68,
    metalness: 0.0,
    envMapIntensity: 0.22
  });
  const baseboardMain = new THREE.Mesh(new THREE.BoxGeometry(38, 0.16, 0.052), baseMat);
  baseboardMain.position.set(0, floorY + 0.08, wallZ + 0.026);
  baseboardMain.receiveShadow = true;
  baseboardMain.castShadow = true;
  const baseboardLip = new THREE.Mesh(new THREE.BoxGeometry(38, 0.022, 0.064), baseMat);
  baseboardLip.position.set(0, floorY + 0.165, wallZ + 0.032);
  baseboardLip.receiveShadow = true;
  scene.add(baseboardMain, baseboardLip);

  // Soft floor contact AO strip right along the baseboard
  const seamAOTex = createLinearAOTex(32, 128, 0.30);
  const seamAO = new THREE.Mesh(
    new THREE.PlaneGeometry(38, 0.58),
    new THREE.MeshBasicMaterial({ map: seamAOTex, transparent: true, depthWrite: false })
  );
  seamAO.rotation.x = -Math.PI / 2;
  seamAO.position.set(0, floorY + 0.002, wallZ + 0.055 + 0.29);
  scene.add(seamAO);

  // Authentic Scandinavian Brushed White Oak Wide-Plank Parquet (2K Albedo + Normal + Roughness + AO!)
  const oakAlb = prepTile(`${texBasePath}/oak_albedo.webp`, 6.2, 4.4, true);
  const oakNorm = prepTile(`${texBasePath}/oak_normal.webp`, 6.2, 4.4, false);
  const oakRough = prepTile(`${texBasePath}/oak_rough.webp`, 6.2, 4.4, false);
  const oakAO = prepTile(`${texBasePath}/oak_ao.webp`, 6.2, 4.4, false);

  const floorGeo = new THREE.PlaneGeometry(42, 28);
  floorGeo.setAttribute('uv2', floorGeo.attributes.uv);
  const floorMesh = new THREE.Mesh(
    floorGeo,
    new THREE.MeshStandardMaterial({
      map: oakAlb,
      normalMap: oakNorm,
      normalScale: new THREE.Vector2(0.72, 0.72),
      roughnessMap: oakRough,
      roughness: 0.86,
      aoMap: oakAO,
      aoMapIntensity: 0.65,
      metalness: 0.02,
      envMapIntensity: 0.44
    })
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, floorY, wallZ + 14.0);
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);

  // 4. Industrial Steel Pipe Rack
  const rackGroup = buildIndustrialRack({ span: rackSpan, railY, floorY });
  scene.add(rackGroup);

  // 5. Build / Load All N Volumetric 3D Garments in Parallel
  const slots = [];
  const pickTargets = [];

  const builtGarments = await Promise.all(
    items.map((item, idx) => Promise.resolve(item.buildGarment({ THREE, item, idx, texLoader })))
  );

  items.forEach((item, idx) => {
    const baseX = firstX + idx * baseSpacing;
    const pivot = new THREE.Group();
    pivot.position.set(baseX, railY, 0);
    scene.add(pivot);

    const spin = new THREE.Group();
    pivot.add(spin);

    const stemLen = item.stemLen ?? 0.24;
    if (!item.photoBuiltInHook) {
      spin.add(buildChromeHook({ stemLen }));
    }

    const garmentGroup = builtGarments[idx];
    // Centered directly on the crossbar z=0 so 360° rotation orbits naturally around the steel hook axis!
    garmentGroup.position.set(0, item.photoBuiltInHook ? 0.068 : -stemLen, 0);
    garmentGroup.traverse(obj => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.userData.garmentIdx = idx;
        pickTargets.push(obj);
      }
    });
    spin.add(garmentGroup);

    const hitH = item.garmentHeight ?? 1.24;
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, hitH + 0.14, 0.44),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(0, item.photoBuiltInHook ? (-hitH * 0.52) : (-stemLen - hitH * 0.5), 0);
    hitBox.userData.garmentIdx = idx;
    spin.add(hitBox);
    pickTargets.push(hitBox);

    // Slight natural showroom stagger on the rail
    const wideAngle = -0.26 + (idx / Math.max(1, N - 1)) * 0.52;
    slots.push({
      idx,
      item,
      baseX,
      curX: baseX,
      curZ: 0,
      pivot,
      spin,
      wideAngle,
      curYaw: wideAngle,
      targetSpin: 0,       // Free 360° angle (in radians) when focused in close mode!
      spinVel: 0,          // Inertial angular velocity after flick/drag
      swayAngle: 0,
      swayVel: 0,
      introKicked: false,
      lastTickQuad: 0,
      garmentBottomOffset: item.photoBuiltInHook ? -(hitH - 0.068) : -(stemLen + hitH)
    });
  });

  // 6. Interactive State & Physics
  let isClose = false;
  let isMacro = false;
  let autoSpin = false;
  let hasInteracted = false;
  let hoverWideIdx = -1;
  let focusIdx = Math.max(0, Math.min(N - 1, initialFocus));

  let camX = 0;
  let camY = 0.56;
  let camZ = 15.8;
  let targetCamX = 0;
  let orbitPitch = 0;        // Vertical camera inspection tilt (-0.28..+0.28 rad)
  let targetOrbitPitch = 0;

  let isDragging = false;
  let dragMode = 'none';     // 'spin' (360° garment spin + tilt) | 'rail' (slide along rack)
  let dragMoved = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragLastX = 0;
  let dragLastY = 0;
  let hoverLockUntil = 0;
  let pointerNX = 0;
  let pointerNY = 0;

  // 7. Procedural Web Audio (soft showroom ambience + crisp metallic hanger clink)
  let audioCtx = null;
  let soundOn = false;
  let ambientGain = null;

  function ensureAudio() {
    if (audioCtx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    ambientGain = audioCtx.createGain();
    ambientGain.gain.value = 0;
    ambientGain.connect(audioCtx.destination);
    const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.22;
    const noise = audioCtx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const filt = audioCtx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 340;
    filt.Q.value = 1.4;
    noise.connect(filt);
    filt.connect(ambientGain);
    noise.start();
  }

  function playHangerTick(idx = 0, soft = false) {
    if (!soundOn || !audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime((soft ? 1220 : 1480) + (idx % 5) * 90, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.055);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(soft ? 0.016 : 0.032, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    osc.connect(g);
    g.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  function setSound(on) {
    soundOn = !!on;
    if (soundOn) {
      ensureAudio();
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
      if (ambientGain) ambientGain.gain.setTargetAtTime(0.05, audioCtx.currentTime, 0.3);
      playHangerTick(focusIdx);
    } else if (ambientGain && audioCtx) {
      ambientGain.gain.setTargetAtTime(0.0, audioCtx.currentTime, 0.2);
    }
  }

  function kickSway(idx, impulse) {
    const s = slots[idx];
    if (s) s.swayVel += impulse;
  }

  function normalizeAngle(rad) {
    let a = rad % (Math.PI * 2);
    if (a < 0) a += Math.PI * 2;
    return a;
  }

  function setFocus(idx, { lockHoverMs = 0, impulse = 0.44 } = {}) {
    const clamped = Math.max(0, Math.min(N - 1, idx));
    const prev = focusIdx;
    if (lockHoverMs > 0) hoverLockUntil = performance.now() + lockHoverMs;
    if (clamped !== focusIdx) {
      slots[prev].targetSpin = 0;
      slots[prev].spinVel = 0;
      isMacro = false;
      targetOrbitPitch = 0;
      const dir = Math.sign(clamped - prev) || 1;
      focusIdx = clamped;
      kickSway(focusIdx, -dir * impulse);
      if (slots[focusIdx - 1]) kickSway(focusIdx - 1, dir * impulse * 0.38);
      if (slots[focusIdx + 1]) kickSway(focusIdx + 1, -dir * impulse * 0.38);
      playHangerTick(focusIdx);
      onFocusChange(focusIdx, items[focusIdx]);
    }
    targetCamX = slots[focusIdx].baseX;
  }

  function setZoom(close, { focus = null } = {}) {
    const next = !!close;
    if (focus !== null) setFocus(focus, { lockHoverMs: 420, impulse: 0.48 });
    if (next !== isClose) {
      isClose = next;
      if (isClose) {
        hasInteracted = true;
        targetCamX = slots[focusIdx].baseX;
        kickSway(focusIdx, 0.42);
        playHangerTick(focusIdx);
      } else {
        slots[focusIdx].targetSpin = 0;
        slots[focusIdx].spinVel = 0;
        isMacro = false;
        autoSpin = false;
        targetOrbitPitch = 0;
      }
      onZoomChange(isClose, focusIdx, items[focusIdx], hasInteracted);
    }
  }

  function flipActive() {
    if (!isClose) {
      setZoom(true);
      return;
    }
    autoSpin = false;
    const s = slots[focusIdx];
    s.spinVel = 0;
    const norm = normalizeAngle(s.targetSpin);
    // Snap cleanly to either Back (PI) or Front (0) via nearest forward 180° step
    const isNearBack = norm > Math.PI * 0.5 && norm < Math.PI * 1.5;
    const baseTurn = Math.round(s.targetSpin / (Math.PI * 2)) * (Math.PI * 2);
    s.targetSpin = isNearBack ? baseTurn : baseTurn + Math.PI;
    kickSway(focusIdx, 0.30);
    playHangerTick(focusIdx);
  }

  function setAutoSpin(on) {
    autoSpin = !!on;
    if (autoSpin && !isClose) setZoom(true);
    if (autoSpin) {
      slots[focusIdx].spinVel = 0;
      kickSway(focusIdx, 0.16);
      playHangerTick(focusIdx, true);
    }
  }

  function setMacro(on) {
    isMacro = !!on;
    if (isMacro && !isClose) setZoom(true);
    kickSway(focusIdx, 0.18);
    playHangerTick(focusIdx, true);
  }

  // 8. Interactions (360° Garment Spin + Vertical Pitch Tilt + Rail Slide + Wheel + Keyboard)
  const raycaster = new THREE.Raycaster();
  const mouseNDC = new THREE.Vector2();

  function pickGarmentAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    mouseNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    mouseNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouseNDC, camera);
    const hits = raycaster.intersectObjects(pickTargets, false);
    if (hits.length > 0 && hits[0].object.userData.garmentIdx !== undefined) {
      return hits[0].object.userData.garmentIdx;
    }
    return -1;
  }

  let wheelCooldown = 0;
  window.addEventListener('wheel', e => {
    e.preventDefault();
    const now = performance.now();
    if (now < wheelCooldown) return;
    if (e.deltaY > 14) {
      if (!isClose) {
        wheelCooldown = now + 260;
        setZoom(true);
      } else if (!isMacro) {
        wheelCooldown = now + 260;
        setMacro(true);
      }
    } else if (e.deltaY < -14) {
      if (isMacro) {
        wheelCooldown = now + 260;
        setMacro(false);
      } else if (isClose) {
        wheelCooldown = now + 260;
        setZoom(false);
      }
    }
  }, { passive: false });

  canvas.addEventListener('pointerdown', e => {
    isDragging = true;
    dragMoved = false;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragLastX = e.clientX;
    dragLastY = e.clientY;

    const hitIdx = pickGarmentAt(e.clientX, e.clientY);
    if (isClose && hitIdx === focusIdx) {
      // Dragging directly on the focused garment spins it freely 360° & tilts inspection pitch!
      dragMode = 'spin';
      autoSpin = false;
      slots[focusIdx].spinVel = 0;
    } else if (isClose) {
      dragMode = 'rail';
    } else {
      dragMode = 'wide';
    }

    canvas.classList.add('is-drag');
    try { canvas.setPointerCapture(e.pointerId); } catch {}
  });

  window.addEventListener('pointermove', e => {
    pointerNX = (e.clientX / window.innerWidth) * 2 - 1;
    pointerNY = (e.clientY / window.innerHeight) * 2 - 1;

    if (isDragging) {
      const dx = e.clientX - dragLastX;
      const dy = e.clientY - dragLastY;
      dragLastX = e.clientX;
      dragLastY = e.clientY;

      if (Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY) > 5) {
        dragMoved = true;
      }

      if (dragMode === 'spin' && dragMoved) {
        const s = slots[focusIdx];
        const rotDelta = dx * 0.0115;
        s.targetSpin += rotDelta;
        s.spinVel = rotDelta * 26.0;
        s.swayVel += dx * 0.0022;
        // Vertical drag gently tilts camera elevation around garment
        targetOrbitPitch = Math.max(-0.26, Math.min(0.26, targetOrbitPitch + dy * 0.0022));

        // Soft metallic hanger tick every 90° of manual spin
        const quad = Math.floor(s.targetSpin / (Math.PI * 0.5));
        if (quad !== s.lastTickQuad) {
          s.lastTickQuad = quad;
          playHangerTick(focusIdx, true);
        }
        return;
      }

      if (dragMode === 'rail' && dragMoved) {
        const panScale = 0.0068 * (window.innerWidth < 740 ? 1.4 : 1.0);
        targetCamX = Math.max(firstX, Math.min(-firstX, targetCamX - dx * panScale));
        let bestIdx = focusIdx;
        let bestDist = Infinity;
        for (let i = 0; i < N; i++) {
          const d = Math.abs(slots[i].baseX - targetCamX);
          if (d < bestDist) { bestDist = d; bestIdx = i; }
        }
        if (bestIdx !== focusIdx) {
          const dir = Math.sign(bestIdx - focusIdx);
          slots[focusIdx].targetSpin = 0;
          slots[focusIdx].spinVel = 0;
          focusIdx = bestIdx;
          isMacro = false;
          targetOrbitPitch = 0;
          kickSway(focusIdx, -dir * 0.48);
          playHangerTick(focusIdx);
          onFocusChange(focusIdx, items[focusIdx]);
        }
        slots.forEach(s => { s.swayVel += dx * 0.0019; });
        return;
      }
      return;
    }

    const hitIdx = pickGarmentAt(e.clientX, e.clientY);
    if (!isClose) {
      if (hitIdx !== hoverWideIdx) {
        hoverWideIdx = hitIdx;
        if (hitIdx >= 0) {
          kickSway(hitIdx, 0.22);
          playHangerTick(hitIdx, true);
          onFocusChange(hitIdx, items[hitIdx]);
        }
      }
      canvas.style.cursor = hitIdx >= 0 ? 'pointer' : 'default';
    } else {
      canvas.style.cursor = hitIdx === focusIdx ? 'grab' : (hitIdx >= 0 ? 'pointer' : 'ew-resize');
    }
  });

  window.addEventListener('pointerup', e => {
    if (!isDragging) return;
    const prevMode = dragMode;
    isDragging = false;
    dragMode = 'none';
    canvas.classList.remove('is-drag');

    if (dragMoved) {
      if (prevMode === 'rail' && isClose) {
        targetCamX = slots[focusIdx].baseX;
      }
      return;
    }

    const hitIdx = pickGarmentAt(e.clientX, e.clientY);
    if (hitIdx >= 0) {
      if (!isClose) {
        setZoom(true, { focus: hitIdx });
      } else if (hitIdx !== focusIdx) {
        setFocus(hitIdx, { lockHoverMs: 420, impulse: 0.48 });
      } else {
        // Short click on focused garment -> smooth 180° flip (Front <-> Back)!
        flipActive();
      }
    }
  });

  window.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') {
      if (!isClose) setZoom(true);
      else setFocus(focusIdx + 1, { lockHoverMs: 420 });
    } else if (e.key === 'ArrowLeft') {
      if (!isClose) setZoom(true);
      else setFocus(focusIdx - 1, { lockHoverMs: 420 });
    } else if (e.key === ' ' && isClose) {
      e.preventDefault();
      setAutoSpin(!autoSpin);
    } else if (e.key === 'Escape') {
      if (isMacro) setMacro(false);
      else if (isClose) setZoom(false);
    }
  });

  function getWideZ() {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    if (aspect < 0.72) return 21.5;
    if (aspect < 1.1) return 16.5;
    return 13.75;
  }

  function getCloseZ() {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    if (aspect < 0.72) return 5.85;
    if (aspect < 1.1) return 4.75;
    return 4.18;
  }

  function onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    const pr = Math.min(window.devicePixelRatio, 2);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);

  // 9. Animation Loop (Intro Rail Wave + Inertial 360° Spin + Dynamic Rim Lighting + Soft Breathing)
  const clock = new THREE.Clock();
  const projVec = new THREE.Vector3();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    const elapsed = clock.elapsedTime;

    // Intro wave across all 12 hangers on load!
    if (introStartTime > 0) {
      const sinceIntro = (performance.now() - introStartTime) * 0.001;
      for (let i = 0; i < N; i++) {
        if (!slots[i].introKicked && sinceIntro >= i * 0.055) {
          slots[i].introKicked = true;
          kickSway(i, 0.34 - i * 0.012);
        }
      }
    }

    const activeSlot = slots[focusIdx];

    // Inertial spin decay & 360° auto-turntable
    if (isClose) {
      if (autoSpin) {
        activeSlot.targetSpin += dt * 0.72;
      } else if (!isDragging && Math.abs(activeSlot.spinVel) > 0.002) {
        activeSlot.targetSpin += activeSlot.spinVel * dt;
        activeSlot.spinVel *= Math.pow(0.08, dt);
      }
    }

    orbitPitch += (targetOrbitPitch - orbitPitch) * 0.10;

    const activeH = items[focusIdx]?.garmentHeight ?? 1.24;
    const extraLen = Math.max(0, activeH - 1.18);
    const baseCloseZ = getCloseZ() + 0.56;
    const macroMul = (isClose && isMacro) ? 0.62 : 1.0;

    const focusY = (0.44 - extraLen * 0.38 - (isMacro ? 0.10 : 0));
    const orbitR = isClose ? ((baseCloseZ + extraLen * 0.74) * macroMul) : getWideZ();

    const desiredCamX = isClose
      ? targetCamX + pointerNX * (isMacro ? 0.10 : 0.07)
      : pointerNX * 0.18;
    const desiredCamY = isClose
      ? (focusY + Math.sin(orbitPitch) * orbitR * 0.55) - pointerNY * (isMacro ? 0.06 : 0.03)
      : 0.42 - pointerNY * 0.05;
    const desiredCamZ = isClose
      ? Math.cos(orbitPitch) * orbitR
      : getWideZ();

    camX += (desiredCamX - camX) * 0.095;
    camY += (desiredCamY - camY) * 0.095;
    camZ += (desiredCamZ - camZ) * 0.095;

    camera.position.set(camX, camY, camZ);
    const lookY = isClose ? focusY : 0.24;
    camera.lookAt(camX * (isClose ? 0.996 : 0.985), lookY, 0);

    // Subtle dynamic key/rim light shift during 360° inspection so wool sheen & folds shimmer alive!
    if (isClose) {
      const spinAngle = activeSlot.curYaw;
      rimLight.position.x = activeSlot.curX + Math.sin(spinAngle * 0.5) * 2.4;
      rimLight.intensity = 1.45 + 0.35 * Math.abs(Math.sin(spinAngle));
    } else {
      rimLight.position.x = 1.4;
      rimLight.intensity = 1.35;
    }

    const spreadGap = isClose ? 0.74 : 0.0;
    for (let i = 0; i < N; i++) {
      const s = slots[i];
      let targetX = s.baseX;
      let targetZ = 0;
      let targetYaw = s.wideAngle;

      if (isClose) {
        if (i === focusIdx) {
          targetX = s.baseX;
          // Bring focused garment slightly forward off the crowded plane for cleaner 360° clearance
          targetZ = 0.04;
          const microLook = (isDragging && dragMode === 'spin') || autoSpin ? 0 : pointerNX * (isMacro ? 0.14 : 0.11);
          targetYaw = s.targetSpin + microLook;
        } else if (i < focusIdx) {
          const dist = focusIdx - i;
          targetX = s.baseX - spreadGap * Math.pow(0.76, dist - 1);
          targetYaw = 0.58 + Math.min(0.24, (dist - 1) * 0.09);
        } else {
          const dist = i - focusIdx;
          targetX = s.baseX + spreadGap * Math.pow(0.76, dist - 1);
          targetYaw = -0.68 - Math.min(0.20, (dist - 1) * 0.08);
        }
      } else {
        // Alive showroom hover on Wide view!
        if (hoverWideIdx >= 0) {
          if (i === hoverWideIdx) {
            targetYaw = pointerNX * 0.18;
            targetZ = 0.06;
          } else if (i === hoverWideIdx - 1) {
            targetX = s.baseX - 0.10;
          } else if (i === hoverWideIdx + 1) {
            targetX = s.baseX + 0.10;
          }
        }
      }

      s.curX += (targetX - s.curX) * 0.11;
      s.curZ += (targetZ - s.curZ) * 0.12;
      s.curYaw += (targetYaw - s.curYaw) * (isClose && i === focusIdx ? 0.16 : 0.11);
      s.pivot.position.x = s.curX;
      s.pivot.position.z = s.curZ;
      s.spin.rotation.y = s.curYaw;

      // Damped spring pendulum sway + gentle boutique air breeze wave
      const accel = -22.0 * s.swayAngle - 4.4 * s.swayVel;
      s.swayVel += accel * dt;
      s.swayAngle += s.swayVel * dt;
      const breeze = Math.sin(elapsed * 1.15 - i * 0.45) * 0.011;
      s.pivot.rotation.z = s.swayAngle + breeze;
      s.pivot.rotation.x = Math.cos(elapsed * 0.85 + i * 0.9) * 0.008;
    }

    const hudIdx = isClose ? focusIdx : (hoverWideIdx >= 0 ? hoverWideIdx : focusIdx);
    const hudSlot = slots[hudIdx];
    projVec.set(hudSlot.curX, railY + hudSlot.garmentBottomOffset - 0.085, 0.14);
    projVec.project(camera);
    const tagX = (projVec.x * 0.5 + 0.5) * window.innerWidth;
    const tagY = (-projVec.y * 0.5 + 0.5) * window.innerHeight;
    const railNorm = Math.max(-1, Math.min(1, camX / Math.max(0.01, Math.abs(firstX))));

    const deg = Math.round((normalizeAngle(activeSlot.curYaw) * 180) / Math.PI) % 360;
    const isBackView = deg > 100 && deg < 260;

    onFrame({
      isClose,
      hasInteracted: hasInteracted || hoverWideIdx >= 0,
      focusIdx: hudIdx,
      tagX,
      tagY,
      railNorm,
      isBackView,
      isMacro,
      autoSpin,
      spinDeg: deg
    });

    composer.render();
  }

  meshesDone = true;
  checkReady();
  setTimeout(() => { if (!readyFired) { readyFired = true; introStartTime = performance.now(); onReady(); } }, 2500);
  animate();
  onFocusChange(focusIdx, items[focusIdx]);
  onZoomChange(isClose, focusIdx, items[focusIdx], hasInteracted);

  return {
    setFocus: (idx) => setFocus(idx, { lockHoverMs: 450 }),
    next: () => setFocus(focusIdx + 1, { lockHoverMs: 450 }),
    prev: () => setFocus(focusIdx - 1, { lockHoverMs: 450 }),
    setZoom,
    setSound,
    flipActive,
    setAutoSpin,
    setMacro,
    setActiveSpin: (rad) => {
      autoSpin = false;
      slots[focusIdx].spinVel = 0;
      slots[focusIdx].targetSpin = rad;
      slots[focusIdx].curYaw = rad;
    },
    setOrbitPitch: (rad) => {
      targetOrbitPitch = rad;
      orbitPitch = rad;
    },
    getState: () => ({
      isClose,
      isMacro,
      autoSpin,
      focusIdx,
      hasInteracted,
      spinDeg: Math.round((normalizeAngle(slots[focusIdx].curYaw) * 180) / Math.PI) % 360
    })
  };
}
