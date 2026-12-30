import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { createCurvedTextCylinder } from './pbr_materials.js';

/**
 * VSKA Modular 360-Degree Luxury Salon 3D Engine
 *
 * Architecture:
 * - One unified 360-degree circular salon with N rooms placed evenly around the perimeter.
 * - PMREMGenerator + RoomEnvironment IBL for realistic reflections on metals, glass, ceramic & leather.
 * - EffectComposer + RenderPass + UnrealBloomPass + OutputPass for genuine HDR specular glints.
 * - Real planar mirror floor via Reflector tinted per active room.
 * - Smooth wheel-scroll & compass navigation between rooms + independent 360-degree drag inspection
 *   of the active exhibit + subtle cursor parallax + optional Web Audio subtle ambience/chimes.
 *
 * To reuse for ANY client niche (watches, cars/wheels, perfume, jewelry, furniture):
 * Pass a new `rooms` array with custom `buildBackdrop()` and `buildExhibit()` functions!
 */
export function createSalon3D({
  canvas,
  rooms = [],
  bloom = { strength: 0.42, radius: 0.52, threshold: 1.25 },
  ringRadius = 3.58,
  ringY = -0.84,
  exhibitY = 0.14,
  exhibitScale = 0.86,
  onRoomChange = () => {}
}) {
  const N = rooms.length;
  const stepAngle = (Math.PI * 2) / N;

  // 1. Renderer (ACES Filmic + sRGB + Soft Architectural Shadows)
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const bgColor = new THREE.Color(rooms[0]?.bg || '#14110e');
  scene.background = bgColor.clone();
  scene.fog = new THREE.FogExp2(bgColor.getHex(), 0.022);

  // 2. Procedural Studio IBL (RoomEnvironment -> PMREM)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.65;

  // 3. Camera (looks toward the center/active room from +Z)
  const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0.36, 8.2);
  camera.lookAt(0, -0.1, 0);

  // 4. Post-Processing Pipeline with 4x MSAA HalfFloat RenderTarget (eliminates jagged/blurry WebGL edges!)
  const dpr = Math.min(window.devicePixelRatio, 2);
  const rt = new THREE.WebGLRenderTarget(
    Math.floor(window.innerWidth * dpr),
    Math.floor(window.innerHeight * dpr),
    { type: THREE.HalfFloatType, samples: 4 }
  );
  const composer = new EffectComposer(renderer, rt);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    bloom.strength,
    bloom.radius,
    bloom.threshold
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  // 5. Dynamic Room Lighting Rig (angled side-rims so matte dials stay crisp while metal bezels catch HDR glints)
  const ambLight = new THREE.AmbientLight(0xffffff, 0.38);
  scene.add(ambLight);

  const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.15);
  keyLight.position.set(-4.5, 5.4, 4.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 26;
  keyLight.shadow.camera.left = -9;
  keyLight.shadow.camera.right = 9;
  keyLight.shadow.camera.top = 8;
  keyLight.shadow.camera.bottom = -6;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0xffdfaa, 14.0, 12, 2.0);
  rimLight.position.set(-2.3, 1.25, 1.15);
  scene.add(rimLight);

  const accentGlint = new THREE.PointLight(0xfff4dd, 11.0, 11, 2.0);
  accentGlint.position.set(2.2, -0.55, 1.1);
  scene.add(accentGlint);

  // 6. Real Reflective Stage Floor (Hi-Res Reflector)
  const floorGeo = new THREE.CircleGeometry(6.8, 96);
  const reflector = new Reflector(floorGeo, {
    clipBias: 0.003,
    textureWidth: Math.min(1536, Math.floor(window.innerWidth * dpr)),
    textureHeight: Math.min(1536, Math.floor(window.innerHeight * dpr)),
    color: 0x646464
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.set(0, -1.55, -2.1);
  scene.add(reflector);

  // Shadow-catching subtle floor overlay (adds real grounded shadows on top of mirror reflection!)
  const floorOverlayMat = new THREE.MeshStandardMaterial({
    color: 0x221c16,
    transparent: true,
    opacity: 0.44,
    roughness: 0.35,
    metalness: 0.18,
    depthWrite: false
  });
  const floorOverlay = new THREE.Mesh(new THREE.CircleGeometry(6.82, 96), floorOverlayMat);
  floorOverlay.rotation.x = -Math.PI / 2;
  floorOverlay.position.set(0, -1.545, -2.1);
  floorOverlay.receiveShadow = true;
  scene.add(floorOverlay);

  // Foreground dark pit apron (exact dark bottom third framing under the curved text!)
  const apron = new THREE.Mesh(
    new THREE.RingGeometry(6.75, 22, 72),
    new THREE.MeshBasicMaterial({ color: 0x090807 })
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(0, -1.54, -2.1);
  scene.add(apron);

  // 7. Rotating Salon Carousel Group (holds curved 3D title cylinder + all N room backdrops)
  const salonGroup = new THREE.Group();
  scene.add(salonGroup);

  const titles = rooms.map(r => r.titleLines);
  const textCylinder = createCurvedTextCylinder({
    radius: ringRadius,
    height: 1.18,
    titles
  });
  textCylinder.position.y = ringY + 0.12;
  salonGroup.add(textCylinder);

  // Build N Room Backdrops positioned at angles around salonGroup, and N Exhibits at center
  const backdropGroups = [];
  const exhibitGroups = [];
  const exhibitUpdaters = [];

  rooms.forEach((room, idx) => {
    // Backdrop stage sits along the room's radial sector (idx=1 at left -90 deg, idx=3 at right +90 deg)
    const sector = new THREE.Group();
    sector.rotation.y = -idx * stepAngle;
    if (typeof room.buildBackdrop === 'function') {
      const bd = room.buildBackdrop({ THREE, room, idx });
      if (bd) sector.add(bd);
    }
    salonGroup.add(sector);
    backdropGroups.push(sector);

    // Exhibit (hero 3D product) lives in a dedicated center pivot so dragging rotates ONLY the product
    const exPivot = new THREE.Group();
    exPivot.position.set(0, exhibitY, 0.35);
    exPivot.visible = idx === 0;
    let updater = null;
    if (typeof room.buildExhibit === 'function') {
      const built = room.buildExhibit({ THREE, room, idx });
      if (built?.group) {
        exPivot.add(built.group);
        updater = built.update || null;
      } else if (built) {
        exPivot.add(built);
      }
    }
    scene.add(exPivot);
    exhibitGroups.push(exPivot);
    exhibitUpdaters.push(updater);
  });

  // 8. State & Physics (continuous salon rotation + smooth watch drag + parallax)
  let targetRoomFloat = 0;
  let curRoomFloat = 0;
  let activeIdx = 0;

  let isDragging = false;
  let dragLastX = 0, dragLastY = 0;
  let exhibitYaw = 0, exhibitTargetYaw = 0;
  let exhibitPitch = 0, exhibitTargetPitch = 0;
  let pointerNX = 0, pointerNY = 0;

  // Optional subtle Web Audio synthesizer (gentle warm pad + subtle transition chime)
  let audioCtx = null;
  let masterGain = null;
  let soundEnabled = false;

  function ensureAudio() {
    if (audioCtx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.0;
    masterGain.connect(audioCtx.destination);

    // Warm soft harmonic pad
    [130.81, 196.0, 261.63].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      g.gain.value = i === 0 ? 0.05 : 0.018;
      const filt = audioCtx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 420;
      osc.connect(filt);
      filt.connect(g);
      g.connect(masterGain);
      osc.start();
    });
  }

  function playChime(roomIndex) {
    if (!soundEnabled || !audioCtx) return;
    const freqs = [392.0, 440.0, 523.25, 349.23];
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freqs[roomIndex % freqs.length];
    g.gain.setValueAtTime(0.001, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.045, audioCtx.currentTime + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 1.1);
    osc.connect(g);
    g.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 1.15);
  }

  function setSound(on) {
    soundEnabled = on;
    if (on) {
      ensureAudio();
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
      if (masterGain) masterGain.gain.setTargetAtTime(0.45, audioCtx.currentTime, 0.35);
      playChime(activeIdx);
    } else if (masterGain && audioCtx) {
      masterGain.gain.setTargetAtTime(0.0, audioCtx.currentTime, 0.25);
    }
  }

  function normalizeIdx(f) {
    return ((Math.round(f) % N) + N) % N;
  }

  function goToRoom(idx) {
    // Shortest modular path to requested room index
    const curMod = ((targetRoomFloat % N) + N) % N;
    let delta = idx - curMod;
    if (delta > N / 2) delta -= N;
    if (delta < -N / 2) delta += N;
    targetRoomFloat += delta;
    exhibitTargetYaw = 0;
    exhibitTargetPitch = 0;
  }

  // Wheel scroll turns the entire salon smoothly
  let wheelAccum = 0;
  let wheelSnapTimer = null;
  window.addEventListener('wheel', e => {
    e.preventDefault();
    const dir = Math.sign(e.deltaY);
    if (!dir) return;
    targetRoomFloat += e.deltaY * 0.0018;
    clearTimeout(wheelSnapTimer);
    wheelSnapTimer = setTimeout(() => {
      targetRoomFloat = Math.round(targetRoomFloat);
      exhibitTargetYaw = 0;
      exhibitTargetPitch = 0;
    }, 180);
  }, { passive: false });

  // Pointer drag rotates ONLY the active hero exhibit 360°
  canvas.addEventListener('pointerdown', e => {
    isDragging = true;
    dragLastX = e.clientX;
    dragLastY = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch {}
  });
  window.addEventListener('pointerup', () => { isDragging = false; });
  window.addEventListener('pointermove', e => {
    pointerNX = (e.clientX / window.innerWidth) * 2 - 1;
    pointerNY = (e.clientY / window.innerHeight) * 2 - 1;
    if (!isDragging) return;
    exhibitTargetYaw += (e.clientX - dragLastX) * 0.011;
    exhibitTargetPitch = Math.max(-0.42, Math.min(0.42, exhibitTargetPitch + (e.clientY - dragLastY) * 0.006));
    dragLastX = e.clientX;
    dragLastY = e.clientY;
  });

  // Keyboard arrows support
  window.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      targetRoomFloat = Math.round(targetRoomFloat) + 1;
      exhibitTargetYaw = 0;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      targetRoomFloat = Math.round(targetRoomFloat) - 1;
      exhibitTargetYaw = 0;
    }
  });

  // Macro / Loupe close-up inspection mode
  let macroMode = false;
  let camZ = 8.2;
  let textOp = 1.0;

  function setMacro(on) {
    macroMode = !!on;
  }

  // Smoothly notify UI of continuous rotation angle so compass hand never jumps backwards on wrap-around
  let onFrame = null;

  function setOnFrame(fn) { onFrame = fn; }

  function onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    const pr = Math.min(window.devicePixelRatio, 2);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  }
  window.addEventListener('resize', onResize);

  // 9. Render Loop
  const clock = new THREE.Clock();
  const tmpColor = new THREE.Color();
  const tmpFloor = new THREE.Color();
  const tmpKey = new THREE.Color();
  const tmpRim = new THREE.Color();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    const elapsed = clock.elapsedTime;

    // Smooth salon rotation (brings sector idx at -idx*stepAngle to front 0 deg)
    curRoomFloat += (targetRoomFloat - curRoomFloat) * 0.075;
    salonGroup.rotation.y = curRoomFloat * stepAngle;

    const nearest = normalizeIdx(curRoomFloat);
    if (nearest !== activeIdx) {
      activeIdx = nearest;
      playChime(activeIdx);
      onRoomChange(activeIdx, rooms[activeIdx]);
    }

    // Distance from exact room center (used to gracefully cross-scale/swap center exhibit)
    const frac = Math.abs(curRoomFloat - Math.round(curRoomFloat));
    const room = rooms[activeIdx];

    // Smoothly interpolate scene background, fog, floor tint & lights for active room
    tmpColor.set(room.bg || '#14110e');
    scene.background.lerp(tmpColor, 0.07);
    scene.fog.color.lerp(tmpColor, 0.07);

    tmpFloor.set(room.floorTint || '#221c16');
    floorOverlayMat.color.lerp(tmpFloor, 0.07);
    floorOverlayMat.opacity += ((room.floorOpacity ?? 0.44) - floorOverlayMat.opacity) * 0.07;

    tmpKey.set(room.keyColor || '#fff3dc');
    keyLight.color.lerp(tmpKey, 0.08);
    keyLight.intensity += ((room.keyIntensity ?? 1.45) - keyLight.intensity) * 0.08;

    tmpRim.set(room.rimColor || '#ffdca4');
    rimLight.color.lerp(tmpRim, 0.08);
    rimLight.intensity += ((room.rimIntensity ?? 9.5) - rimLight.intensity) * 0.08;

    bloomPass.strength += ((room.bloomStrength ?? bloom.strength) - bloomPass.strength) * 0.08;

    // Show ONLY active room backdrop (plus neighboring during turn) so distant rooms never bleed into edges
    backdropGroups.forEach((sec, idx) => {
      let d = Math.abs((((curRoomFloat - idx) % N) + N + N / 2) % N - N / 2);
      sec.visible = d < 0.72;
    });

    // Update exhibit drag rotation + subtle idle breathing
    exhibitYaw += (exhibitTargetYaw - exhibitYaw) * 0.1;
    exhibitPitch += (exhibitTargetPitch - exhibitPitch) * 0.1;

    // Update ALL exhibit clock hands & pass drag velocity for inertial automatic rotor physics!
    const dragVel = exhibitTargetYaw - exhibitYaw;
    exhibitGroups.forEach((grp, idx) => {
      if (exhibitUpdaters[idx]) exhibitUpdaters[idx](elapsed, dt, dragVel);
      const isCur = idx === activeIdx;
      grp.visible = isCur;
      if (isCur) {
        const turnScale = exhibitScale * Math.max(0.62, 1.0 - frac * 0.72);
        grp.scale.setScalar(turnScale);
        grp.position.y = exhibitY + Math.sin(elapsed * 1.15) * (macroMode ? 0.012 : 0.032);
        grp.rotation.y = exhibitYaw + Math.sin(elapsed * 0.55) * (macroMode ? 0.02 : 0.055) + pointerNX * (macroMode ? 0.06 : 0.11);
        grp.rotation.x = exhibitPitch + pointerNY * (macroMode ? 0.03 : 0.045);
      }
    });

    if (onFrame) onFrame({ curRoomFloat, activeIdx });

    // Smooth Macro / Loupe zoom + subtle fade of curved 3D title so it never obstructs close-up
    const targetZ = macroMode ? 5.35 : 8.2;
    camZ += (targetZ - camZ) * 0.08;
    const targetTextOp = macroMode ? 0.12 : 1.0;
    textOp += (targetTextOp - textOp) * 0.08;
    if (textCylinder.userData.setOpacity) textCylinder.userData.setOpacity(textOp);

    const macroOffsetX = (macroMode && window.innerWidth > 740) ? -0.56 : 0;
    const targetCamX = macroOffsetX + pointerNX * (macroMode ? 0.14 : 0.34);
    const targetCamY = (macroMode ? exhibitY : 0.36) - pointerNY * (macroMode ? 0.10 : 0.16);
    camera.position.x += (targetCamX - camera.position.x) * 0.06;
    camera.position.y += (targetCamY - camera.position.y) * 0.06;
    camera.position.z = camZ;
    camera.lookAt(macroOffsetX * 0.85, macroMode ? exhibitY - 0.02 : -0.1, 0);

    composer.render();
  }

  animate();
  onRoomChange(0, rooms[0]);

  return {
    goToRoom,
    setSound,
    setMacro,
    setOnFrame,
    setExhibitAngle: (yaw, pitch = 0) => { exhibitTargetYaw = yaw; exhibitTargetPitch = pitch; },
    resetExhibitView: () => { exhibitTargetYaw = 0; exhibitTargetPitch = 0; },
    getActiveIndex: () => activeIdx,
    getSalonRotation: () => curRoomFloat
  };
}
