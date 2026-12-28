// ================= 1. HERO: КОСМОС И ПАРАЛЛАКС =================
const heroStage = document.getElementById('top');
const islandStage = document.getElementById('islandStage');
const planetNodes = Array.from(document.querySelectorAll('.space-planet'));
const fabPlanet = document.getElementById('fabPlanet');
let mouseX = 0.5, mouseY = 0.5, curX = 0.5, curY = 0.5;
window.addEventListener('mousemove', (e) => {
  mouseX = e.clientX / window.innerWidth;
  mouseY = e.clientY / window.innerHeight;
}, { passive: true });

const skyCanvas = document.getElementById('skyCanvas');
const skyCtx = skyCanvas.getContext('2d');
let W = 0, H = 0, stars = [], meteors = [], energySparks = [], planetZones = [];

function measurePlanetZones() {
  const r0 = heroStage.getBoundingClientRect();
  planetZones = planetNodes.map(el => {
    const r = el.getBoundingClientRect();
    return { cx: (r.left - r0.left) + r.width / 2, cy: (r.top - r0.top) + r.height / 2, rad: Math.max(r.width, r.height) / 2 + 28 };
  });
}
function isInsidePlanetZone(x, y) {
  for (let i = 0; i < planetZones.length; i++) {
    if (Math.hypot(x - planetZones[i].cx, y - planetZones[i].cy) < planetZones[i].rad) return true;
  }
  return false;
}
function initHeroSky() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = heroStage.clientWidth; H = heroStage.clientHeight;
  skyCanvas.width = W * dpr; skyCanvas.height = H * dpr;
  skyCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  measurePlanetZones();
  stars = [];
  for (let attempt = 0; attempt < 5000 && stars.length < 260; attempt++) {
    const x = 10 + Math.random() * (W - 20), y = 10 + Math.random() * (H - 20);
    if (isInsidePlanetZone(x, y)) continue;
    let ok = true;
    for (let j = 0; j < stars.length; j++) if (Math.hypot(x - stars[j].x, y - stars[j].y) < 28) { ok = false; break; }
    if (!ok) continue;
    const layer = Math.random(), isD = Math.random() > 0.89;
    stars.push({
      x, y, r: isD ? (1.45 + Math.random() * 1.15) : (0.55 + layer * 1.15),
      baseA: 0.28 + Math.random() * 0.65, phase: Math.random() * Math.PI * 2,
      speed: 0.012 + Math.random() * 0.022, depth: 0.25 + layer * 1.1, diamond: isD,
      tint: Math.random() > 0.55 ? '204,232,255' : (Math.random() > 0.4 ? '242,249,255' : '158,200,242')
    });
  }
  energySparks = [];
  for (let i = 0; i < 24; i++) {
    energySparks.push({ x: W * (0.26 + Math.random() * 0.48), y: H * (0.48 + Math.random() * 0.38), vy: -0.22 - Math.random() * 0.34, vx: (Math.random() - 0.5) * 0.18, r: 1.0 + Math.random() * 1.4, phase: Math.random() * Math.PI * 2, life: Math.random() });
  }
}

// ================= 2. ФОТОРЕАЛИСТИЧНЫЕ 3D-ПЛАНЕТЫ И 5 УНИКАЛЬНЫХ ЧЁТКИХ CGI-АСТЕРОИДОВ =================
function loadTex(src) { const i = new Image(); i.src = src; return i; }
const TEX_MOON_HD = loadTex('assets/planet_moon.png');
const TEX_HORIZON_HD = loadTex('assets/interlude_3_planet.jpg');
// 3 АБСОЛЮТНО РАЗНЫХ чётких 3D CGI астероида (0 дублей, 0 мелких обрезков!)
const REAL_ROCKS = [
  loadTex('assets/space_rock_1.png'),
  loadTex('assets/space_rock_2.png'),
  loadTex('assets/space_rock_3.png')
];

// Газовый ледяной гигант (фотореалистичные турбулентные полосы атмосферы - 0 мультяшных кружков!)
function buildIceGiantSprite(size) {
  const cv = document.createElement('canvas');
  cv.width = size; cv.height = size;
  const c = cv.getContext('2d');
  const img = c.createImageData(size, size);
  const d = img.data;
  const r = size * 0.46, cx = size * 0.5, cy = size * 0.5;
  const lx = -0.54, ly = -0.48, lz = 0.69;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const nx = (px - cx) / r, ny = (py - cy) / r;
      const dist2 = nx * nx + ny * ny;
      if (dist2 > 1.0) continue;
      const nz = Math.sqrt(1.0 - dist2);
      // Наклонённые плавные облачные пояса газового гиганта
      const lat = ny * 0.94 - nx * 0.34;
      const lon = Math.atan2(nx, nz);
      const swirl = Math.sin(lat * 18 + Math.sin(lon * 3 + lat * 9) * 1.1) * 0.5 + 0.5;
      const fine = Math.sin(lat * 42 + lon * 5) * 0.25 + 0.5;
      const band = swirl * 0.68 + fine * 0.32;
      const ndl = Math.pow(Math.max(0, nx * lx + ny * ly + nz * lz), 0.78);
      const rim = Math.pow(1.0 - nz, 3.0);
      const edgeA = dist2 > 0.965 ? Math.max(0, (1.0 - dist2) / 0.035) : 1.0;

      const shade = 0.05 + ndl * (0.44 + band * 0.48);
      const R = Math.min(255, ((0.38 + band * 0.26) * shade + 0.68 * rim * (0.38 + ndl * 0.72)) * 255);
      const G = Math.min(255, ((0.58 + band * 0.28) * shade + 0.88 * rim * (0.42 + ndl * 0.72)) * 255);
      const B = Math.min(255, ((0.84 + band * 0.16) * shade + 1.00 * rim * (0.55 + ndl * 0.75)) * 255);
      const idx = (py * size + px) * 4;
      d[idx] = R; d[idx + 1] = G; d[idx + 2] = B; d[idx + 3] = Math.round(edgeA * 255);
    }
  }
  c.putImageData(img, 0, 0);
  return cv;
}
const PLANET_ICE_GIANT = buildIceGiantSprite(520);

function drawRealMoonSphere(c, cx, cy, pSize) {
  const rad = pSize * 0.48;
  // Мягкое атмосферное сияние
  const halo = c.createRadialGradient(cx - rad * 0.22, cy - rad * 0.22, rad * 0.72, cx, cy, rad * 1.48);
  halo.addColorStop(0, 'rgba(156, 216, 255, 0.32)');
  halo.addColorStop(0.55, 'rgba(62, 128, 212, 0.10)');
  halo.addColorStop(1, 'rgba(4, 7, 13, 0)');
  c.fillStyle = halo; c.beginPath(); c.arc(cx, cy, rad * 1.48, 0, 6.283); c.fill();

  c.save();
  c.beginPath(); c.arc(cx, cy, rad, 0, 6.283); c.clip();
  if (TEX_MOON_HD.complete && TEX_MOON_HD.naturalWidth > 0) {
    c.drawImage(TEX_MOON_HD, cx - rad * 1.08, cy - rad * 1.08, rad * 2.16, rad * 2.16);
  }
  // Глубокий 3D-терминатор тени (сфера выглядит по-настоящему объёмной!)
  const sh = c.createRadialGradient(cx - rad * 0.36, cy - rad * 0.34, rad * 0.12, cx + rad * 0.18, cy + rad * 0.18, rad * 1.24);
  sh.addColorStop(0, 'rgba(210, 236, 255, 0.10)');
  sh.addColorStop(0.52, 'rgba(4, 7, 13, 0.16)');
  sh.addColorStop(0.84, 'rgba(4, 7, 13, 0.86)');
  sh.addColorStop(1, 'rgba(2, 4, 9, 0.96)');
  c.fillStyle = sh; c.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  c.restore();

  // Тонкий ледяной лимб со стороны света
  c.save();
  c.strokeStyle = 'rgba(206, 238, 255, 0.56)';
  c.lineWidth = 2.0;
  c.shadowColor = 'rgba(146, 212, 255, 0.9)'; c.shadowBlur = 16;
  c.beginPath(); c.arc(cx, cy, rad, Math.PI * 0.92, Math.PI * 1.66); c.stroke();
  c.restore();
}

// ================= 3. КОСМИЧЕСКОЕ ПРОСТРАНСТВО 1 (3 РАЗНЫХ ВАРИАНТА С ПЛАНЕТОЙ И АСТЕРОИДАМИ СПЕРЕДИ/СЗАДИ!) =================
const s1Stage = document.getElementById('space1Stage');
const s1Cv = document.getElementById('space1Canvas');
const s1Ctx = s1Cv.getContext('2d');
let s1W = 0, s1H = 0, s1Mode = 1, s1Stars = [], s1Meteors = [];
const s1Orbits = [
  { rock: 0, a: 0.44, b: 0.14, ang: 0.52, vel: 0.0040, size: 108, rot: 0.2, rvel: 0.0032, tilt: -0.22 },
  { rock: 1, a: 0.36, b: 0.12, ang: 2.55, vel: 0.0052, size: 90,  rot: 1.4, rvel: -0.0038, tilt: -0.18 },
  { rock: 2, a: 0.48, b: 0.16, ang: 4.35, vel: 0.0033, size: 120, rot: 2.6, rvel: 0.0026, tilt: -0.24 }
];
function resizeSpace1() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  s1W = s1Stage.clientWidth; s1H = s1Stage.clientHeight;
  s1Cv.width = s1W * dpr; s1Cv.height = s1H * dpr;
  s1Ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  s1Stars = [];
  for (let i = 0; i < 220; i++) {
    s1Stars.push({ x: Math.random() * s1W, y: Math.random() * s1H, r: 0.55 + Math.random() * 1.4, a: 0.25 + Math.random() * 0.72, ph: Math.random() * 6.28, sp: 0.014 + Math.random() * 0.025, d: 0.3 + Math.random() * 1.1 });
  }
}
document.querySelectorAll('[data-s1-pick]').forEach(btn => {
  btn.addEventListener('click', () => {
    s1Mode = parseInt(btn.dataset.s1Pick, 10);
    document.querySelectorAll('[data-s1-pick]').forEach(b => b.classList.toggle('is-active', b === btn));
  });
});

function renderSpace1(t, prog) {
  const c = s1Ctx;
  c.clearRect(0, 0, s1W, s1H);
  for (let i = 0; i < s1Stars.length; i++) {
    const st = s1Stars[i];
    const sx = st.x + (curX - 0.5) * -22 * st.d;
    const sy = st.y + prog * -30 * st.d + (curY - 0.5) * -12 * st.d;
    const a = st.a * (0.55 + 0.45 * Math.sin(t * st.sp + st.ph));
    c.fillStyle = 'rgba(212,236,255,' + a.toFixed(3) + ')';
    c.beginPath(); c.arc(sx, sy, st.r, 0, 6.283); c.fill();
  }
  if (t % 165 === 40 && s1Meteors.length < 2) {
    s1Meteors.push({ x: s1W * (0.25 + Math.random() * 0.65), y: s1H * (0.08 + Math.random() * 0.24), vx: -7.5, vy: 2.3, life: 1 });
  }
  for (let i = s1Meteors.length - 1; i >= 0; i--) {
    const m = s1Meteors[i]; m.x += m.vx; m.y += m.vy; m.life -= 0.02;
    if (m.life <= 0) { s1Meteors.splice(i, 1); continue; }
    const g = c.createLinearGradient(m.x, m.y, m.x - m.vx * 14, m.y - m.vy * 14);
    g.addColorStop(0, 'rgba(240,250,255,' + m.life.toFixed(2) + ')');
    g.addColorStop(1, 'rgba(130,196,255,0)');
    c.strokeStyle = g; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(m.x, m.y); c.lineTo(m.x - m.vx * 14, m.y - m.vy * 14); c.stroke();
  }

  const cx = s1W * 0.5 + (curX - 0.5) * -18;
  const cy = s1H * 0.53 + prog * -22 + (curY - 0.5) * -12;

  if (s1Mode === 1 || s1Mode === 2) {
    const behind = [], front = [];
    const rxBase = Math.min(s1W * 0.46, 680);
    const ryBase = s1H * 0.28;
    for (let i = 0; i < s1Orbits.length; i++) {
      const o = s1Orbits[i];
      o.ang += o.vel; o.rot += o.rvel;
      const ex = Math.cos(o.ang) * rxBase * (o.a / 0.42);
      const ez = Math.sin(o.ang);
      const ey = ez * ryBase * (o.b / 0.13);
      const px = cx + ex * Math.cos(o.tilt) - ey * Math.sin(o.tilt);
      const py = cy + ex * Math.sin(o.tilt) + ey * Math.cos(o.tilt);
      const scale = 0.62 + (ez + 1) * 0.34;
      const item = { rock: o.rock, x: px, y: py, s: o.size * scale, rot: o.rot, z: ez };
      if (ez < 0) behind.push(item); else front.push(item);
    }
    behind.sort((a, b) => a.z - b.z);
    front.sort((a, b) => a.z - b.z);

    const pSize = Math.min(s1H * 0.72, 470);
    if (s1Mode === 2) drawRings(c, cx, cy, pSize * 1.15, pSize * 0.27, -0.22, true);
    for (let i = 0; i < behind.length; i++) drawRock(c, behind[i]);

    if (s1Mode === 1) {
      drawRealMoonSphere(c, cx, cy, pSize);
    } else {
      const halo = c.createRadialGradient(cx - pSize * 0.12, cy - pSize * 0.12, pSize * 0.35, cx, cy, pSize * 0.76);
      halo.addColorStop(0, 'rgba(136, 206, 255, 0.34)');
      halo.addColorStop(0.55, 'rgba(56, 126, 214, 0.12)');
      halo.addColorStop(1, 'rgba(4, 7, 13, 0)');
      c.fillStyle = halo; c.beginPath(); c.arc(cx, cy, pSize * 0.76, 0, 6.283); c.fill();
      c.drawImage(PLANET_ICE_GIANT, cx - pSize * 0.5, cy - pSize * 0.5, pSize, pSize);
      drawRings(c, cx, cy, pSize * 1.15, pSize * 0.27, -0.22, false);
    }
    for (let i = 0; i < front.length; i++) drawRock(c, front[i]);
  } else {
    // ВАРИАНТ 3: Реальный ультра-чёткий горизонт затмения во всю ширину + 4 разных 3D-астероида (сзади и спереди!)
    if (TEX_HORIZON_HD.complete && TEX_HORIZON_HD.naturalWidth > 0) {
      const iw = TEX_HORIZON_HD.naturalWidth, ih = TEX_HORIZON_HD.naturalHeight;
      const sc = Math.max(s1W / iw, s1H / ih) * 1.06;
      const dw = iw * sc, dh = ih * sc;
      c.save();
      c.globalAlpha = 0.94;
      c.drawImage(TEX_HORIZON_HD, (s1W - dw) * 0.5 + (curX - 0.5) * -14, (s1H - dh) * 0.62 + prog * -20, dw, dh);
      c.restore();
    }
    // Пульсирующая корона затмения на кромке горизонта
    const pulse = 0.85 + 0.25 * Math.sin(t * 0.035);
    const flare = c.createRadialGradient(cx, s1H * 0.62, 10, cx, s1H * 0.62, s1W * 0.30);
    flare.addColorStop(0, 'rgba(236, 248, 255, ' + (0.48 * pulse).toFixed(2) + ')');
    flare.addColorStop(0.35, 'rgba(130, 202, 255, ' + (0.18 * pulse).toFixed(2) + ')');
    flare.addColorStop(1, 'rgba(4, 7, 13, 0)');
    c.save(); c.globalCompositeOperation = 'lighter';
    c.fillStyle = flare; c.fillRect(0, 0, s1W, s1H);
    c.restore();

    // 3 крупных уникальных 3D-астероида на широком полёте (0 дублей, 0 мелкого мусора!)
    for (let i = 0; i < 3; i++) {
      const o = s1Orbits[i];
      o.ang += o.vel * 0.85; o.rot += o.rvel;
      const rx = s1W * (0.18 + i * 0.32) + Math.cos(o.ang) * 75;
      const ry = s1H * (0.36 + (i === 1 ? 0.18 : 0.02)) + Math.sin(o.ang) * 28;
      drawRock(c, { rock: i, x: rx, y: ry, s: 88 + (i === 2 ? 26 : (i === 0 ? 14 : 0)), rot: o.rot, z: i === 1 ? -0.35 : 0.85 });
    }
  }
}

function drawRock(c, item) {
  const img = REAL_ROCKS[item.rock];
  if (!img || !img.complete || img.naturalWidth === 0) return;
  c.save();
  c.translate(item.x, item.y);
  c.rotate(item.rot);
  c.globalAlpha = item.z < 0 ? 0.78 : 1.0;
  c.shadowColor = 'rgba(0, 0, 0, 0.78)'; c.shadowBlur = 18;
  const aspect = img.naturalWidth / img.naturalHeight;
  const dw = aspect >= 1 ? item.s : item.s * aspect;
  const dh = aspect >= 1 ? item.s / aspect : item.s;
  c.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
  c.restore();
}

function drawRings(c, cx, cy, rx, ry, tilt, isBack) {
  c.save();
  c.translate(cx, cy);
  c.rotate(tilt);
  const startA = isBack ? Math.PI : 0;
  const endA = isBack ? Math.PI * 2 : Math.PI;
  const bands = [
    { mul: 1.00, lw: 16, col: 'rgba(142, 206, 255, 0.14)' },
    { mul: 1.14, lw: 4,  col: 'rgba(214, 240, 255, 0.34)' },
    { mul: 1.24, lw: 22, col: 'rgba(104, 174, 240, 0.11)' },
    { mul: 1.38, lw: 2,  col: 'rgba(226, 245, 255, 0.42)' }
  ];
  for (let i = 0; i < bands.length; i++) {
    const b = bands[i];
    c.strokeStyle = b.col; c.lineWidth = b.lw;
    c.beginPath(); c.ellipse(0, 0, rx * b.mul, ry * b.mul, 0, startA, endA); c.stroke();
  }
  c.restore();
}

// ================= 4. КОСМИЧЕСКОЕ ПРОСТРАНСТВО 2 (ОПТИЧЕСКИЕ ГОЛУБЫЕ ЛИНИИ ИЗ ЧЁРНОЙ ПУСТОТЫ В СТИЛЕ PHOSCULT.AI!) =================
const s2Stage = document.getElementById('space2Stage');
const s2Cv = document.getElementById('space2Canvas');
const s2Ctx = s2Cv.getContext('2d');
let s2W = 0, s2H = 0;
function resizeSpace2() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  s2W = s2Stage.clientWidth; s2H = s2Stage.clientHeight;
  s2Cv.width = s2W * dpr; s2Cv.height = s2H * dpr;
  s2Ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function renderSpace2(t, prog) {
  const c = s2Ctx;
  c.clearRect(0, 0, s2W, s2H);
  const time = t * 0.011;

  // 3 подвижных оптических фокуса (линзы как на phoscult.ai, плюс живой отклик на мышь!)
  const l1x = s2W * (0.28 + 0.08 * Math.sin(time * 0.7)) + (curX - 0.5) * 90;
  const l1y = s2H * (0.44 + 0.14 * Math.cos(time * 0.55)) + prog * -30;
  const l2x = s2W * (0.56 + 0.10 * Math.cos(time * 0.6)) + (curX - 0.5) * -70;
  const l2y = s2H * (0.56 + 0.12 * Math.sin(time * 0.8)) + prog * 25;
  const l3x = s2W * (0.76 + 0.07 * Math.sin(time * 0.9 + 1.2)) + (curX - 0.5) * 60;
  const l3y = s2H * (0.38 + 0.14 * Math.cos(time * 0.65 + 0.8));

  // Мягкие голубые каустические очаги света из чёрной пустоты
  [[l1x, l1y, 260, 0.22], [l2x, l2y, 310, 0.26], [l3x, l3y, 240, 0.18]].forEach(f => {
    const g = c.createRadialGradient(f[0], f[1], 10, f[0], f[1], f[2]);
    g.addColorStop(0, 'rgba(176, 228, 255, ' + f[3] + ')');
    g.addColorStop(0.45, 'rgba(72, 148, 232, ' + (f[3] * 0.45).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(4, 7, 13, 0)');
    c.fillStyle = g; c.beginPath(); c.arc(f[0], f[1], f[2], 0, 6.283); c.fill();
  });

  // 34 живые перетекающие световые каустические линии-ленты во всю ширину 100vw
  c.save();
  c.globalCompositeOperation = 'lighter';
  const lines = 34;
  const steps = 64;
  for (let i = 0; i < lines; i++) {
    const norm = i / (lines - 1);
    const baseY = s2H * (0.14 + norm * 0.72);
    const isBright = (i % 5 === 2);
    c.beginPath();
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const x = -20 + u * (s2W + 40);
      // Гладкое волновое течение + оптическое искривление вокруг 3 линз
      let y = baseY
        + Math.sin(u * 5.2 + time + norm * 4.4) * 34
        + Math.cos(u * 3.1 - time * 0.8 + norm * 6.2) * 22;

      const d1 = Math.hypot(x - l1x, y - l1y);
      const d2 = Math.hypot(x - l2x, y - l2y);
      const d3 = Math.hypot(x - l3x, y - l3y);
      y += Math.exp(-d1 * d1 / 38000) * (y - l1y) * 0.52;
      y -= Math.exp(-d2 * d2 / 46000) * (y - l2y) * 0.60;
      y += Math.exp(-d3 * d3 / 36000) * (y - l3y) * 0.48;

      if (s === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    const alpha = isBright ? 0.54 : (0.13 + Math.sin(norm * Math.PI) * 0.20);
    c.strokeStyle = isBright
      ? 'rgba(214, 242, 255, ' + alpha.toFixed(3) + ')'
      : 'rgba(116, 192, 255, ' + alpha.toFixed(3) + ')';
    c.lineWidth = isBright ? 1.8 : 1.05;
    c.stroke();
  }

  // Вторая перекрещивающаяся система диагональных каустических линий (1-в-1 магия phoscult.ai!)
  const vLines = 22;
  for (let i = 0; i < vLines; i++) {
    const norm = i / (vLines - 1);
    const baseX = s2W * (0.04 + norm * 0.92);
    const isBr = (i % 4 === 1);
    c.beginPath();
    for (let s = 0; s <= 40; s++) {
      const u = s / 40;
      const y = -10 + u * (s2H + 20);
      let x = baseX + Math.sin(u * 4.4 + time * 0.9 + norm * 5.1) * 42 + (u - 0.5) * 160;
      const d1 = Math.hypot(x - l1x, y - l1y);
      const d2 = Math.hypot(x - l2x, y - l2y);
      const d3 = Math.hypot(x - l3x, y - l3y);
      x += Math.exp(-d1 * d1 / 42000) * (x - l1x) * 0.45;
      x -= Math.exp(-d2 * d2 / 48000) * (x - l2x) * 0.55;
      x += Math.exp(-d3 * d3 / 38000) * (x - l3x) * 0.42;
      if (s === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    const al = isBr ? 0.34 : (0.09 + Math.sin(norm * Math.PI) * 0.14);
    c.strokeStyle = isBr ? 'rgba(218, 244, 255, ' + al.toFixed(3) + ')' : 'rgba(96, 174, 248, ' + al.toFixed(3) + ')';
    c.lineWidth = isBr ? 1.45 : 0.9;
    c.stroke();
  }

  // Тонкие оптические кольца-линзы (как в Interactive Lab на phoscult.ai!)
  [[l1x, l1y, 56], [l2x, l2y, 74], [l3x, l3y, 48]].forEach(ring => {
    c.strokeStyle = 'rgba(216, 242, 255, 0.36)'; c.lineWidth = 1.1;
    c.beginPath(); c.arc(ring[0], ring[1], ring[2], 0, 6.283); c.stroke();
    c.strokeStyle = 'rgba(142, 206, 255, 0.16)'; c.lineWidth = 1;
    c.beginPath(); c.arc(ring[0], ring[1], ring[2] + 10, 0, 6.283); c.stroke();
  });
  c.restore();
}

// ================= 5. КОСМИЧЕСКОЕ ПРОСТРАНСТВО 3 (ЖИВАЯ ПУЛЬСИРУЮЩАЯ ЧЁРНАЯ ДЫРА «ГАРГАНТЮА» КАК В «ИНТЕРСТЕЛЛАРЕ», 0 СПРАЙТОВ!) =================
const s3Stage = document.getElementById('space3Stage');
const s3Cv = document.getElementById('space3Canvas');
const s3Ctx = s3Cv.getContext('2d');
let s3W = 0, s3H = 0, bhParticles = [], bhStars = [];
function resizeSpace3() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  s3W = s3Stage.clientWidth; s3H = s3Stage.clientHeight;
  s3Cv.width = s3W * dpr; s3Cv.height = s3H * dpr;
  s3Ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bhStars = [];
  for (let i = 0; i < 180; i++) {
    bhStars.push({ x: Math.random() * s3W, y: Math.random() * s3H, r: 0.5 + Math.random() * 1.3, a: 0.22 + Math.random() * 0.65, ph: Math.random() * 6.28 });
  }
  bhParticles = [];
  for (let i = 0; i < 240; i++) {
    const rad = 1.12 + Math.pow(Math.random(), 1.35) * 2.55;
    bhParticles.push({
      ang: Math.random() * 6.283,
      rad: rad,
      vel: 0.022 / Math.pow(rad, 1.35), // Настоящая кеплеровская скорость!
      len: 0.14 + Math.random() * 0.38,
      lw: 0.9 + Math.random() * 2.2,
      bright: 0.25 + Math.random() * 0.75,
      yOff: (Math.random() - 0.5) * 0.08
    });
  }
}

function renderSpace3(t, prog) {
  const c = s3Ctx;
  c.clearRect(0, 0, s3W, s3H);
  const cx = s3W * 0.5 + (curX - 0.5) * -16;
  const cy = s3H * 0.52 + prog * -18 + (curY - 0.5) * -10;
  const pulse = 1.0 + Math.sin(t * 0.032) * 0.045 + Math.sin(t * 0.071) * 0.02;
  const R = Math.min(s3H * 0.22, s3W * 0.13, 138) * pulse;
  const tilt = -0.17;

  // 1. Звёздное поле с гравитационным искажением вокруг чёрной дыры
  for (let i = 0; i < bhStars.length; i++) {
    const st = bhStars[i];
    const dx = st.x - cx, dy = st.y - cy, dist = Math.hypot(dx, dy);
    if (dist < R * 1.15) continue;
    const warp = Math.min(44, (R * R * 0.55) / (dist + 1));
    const sx = st.x + (dx / dist) * warp, sy = st.y + (dy / dist) * warp;
    const a = st.a * (0.55 + 0.45 * Math.sin(t * 0.02 + st.ph));
    c.fillStyle = 'rgba(206,234,255,' + a.toFixed(3) + ')';
    c.beginPath(); c.arc(sx, sy, st.r, 0, 6.283); c.fill();
  }

  // 2. Широкое пульсирующее гравитационное сияние пространства
  const amb = c.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 4.4);
  amb.addColorStop(0, 'rgba(206, 240, 255, ' + (0.42 * pulse).toFixed(3) + ')');
  amb.addColorStop(0.26, 'rgba(116, 188, 252, ' + (0.20 * pulse).toFixed(3) + ')');
  amb.addColorStop(0.58, 'rgba(42, 96, 178, 0.07)');
  amb.addColorStop(1, 'rgba(4, 7, 13, 0)');
  c.fillStyle = amb; c.fillRect(0, 0, s3W, s3H);

  c.save();
  c.translate(cx, cy);
  c.rotate(tilt);

  // 3. Сплошная горящая плазменная гравитационная линза (как у Гаргантюа в «Интерстелларе» - НЕ проволочки!)
  c.globalCompositeOperation = 'lighter';
  // Мягкое сплошное плазменное гало верхней и нижней гравитационных арок
  const topArcG = c.createRadialGradient(0, -R * 0.10, R * 0.96, 0, -R * 0.10, R * 1.95);
  topArcG.addColorStop(0, 'rgba(244, 251, 255, ' + (0.72 * pulse).toFixed(2) + ')');
  topArcG.addColorStop(0.24, 'rgba(154, 218, 255, ' + (0.44 * pulse).toFixed(2) + ')');
  topArcG.addColorStop(0.60, 'rgba(54, 128, 224, ' + (0.14 * pulse).toFixed(2) + ')');
  topArcG.addColorStop(1, 'rgba(4, 7, 13, 0)');
  c.fillStyle = topArcG;
  c.beginPath(); c.arc(0, -R * 0.10, R * 1.95, Math.PI * 1.0, Math.PI * 2.0); c.fill();

  const botArcG = c.createRadialGradient(0, R * 0.12, R * 0.95, 0, R * 0.12, R * 1.65);
  botArcG.addColorStop(0, 'rgba(220, 244, 255, ' + (0.56 * pulse).toFixed(2) + ')');
  botArcG.addColorStop(0.32, 'rgba(116, 192, 252, ' + (0.28 * pulse).toFixed(2) + ')');
  botArcG.addColorStop(1, 'rgba(4, 7, 13, 0)');
  c.fillStyle = botArcG;
  c.beginPath(); c.arc(0, R * 0.12, R * 1.65, 0, Math.PI); c.fill();

  // Мягкая сплошная светящаяся плоскость аккреционного диска (радиальный градиент без жёстких границ!)
  c.save();
  c.scale(4.3, 0.44);
  const diskG = c.createRadialGradient(-R * 0.14, 0, R * 0.08, 0, 0, R);
  diskG.addColorStop(0, 'rgba(232, 248, 255, ' + (0.62 * pulse).toFixed(2) + ')');
  diskG.addColorStop(0.36, 'rgba(148, 214, 255, ' + (0.38 * pulse).toFixed(2) + ')');
  diskG.addColorStop(0.70, 'rgba(66, 140, 228, ' + (0.12 * pulse).toFixed(2) + ')');
  diskG.addColorStop(1, 'rgba(4, 7, 13, 0)');
  c.fillStyle = diskG;
  c.beginPath(); c.arc(0, 0, R, 0, 6.283); c.fill();
  c.restore();

  // 4. Задняя половина вращающихся световых потоков аккреционного диска
  for (let i = 0; i < bhParticles.length; i++) {
    const p = bhParticles[i];
    p.ang += p.vel;
    if (Math.sin(p.ang) >= 0) continue;
    drawBHStream(c, p, R, pulse, 0.75);
  }

  // 5. Сам Горизонт Событий (абсолютно чёрная сфера с пульсацией) + ослепительно тонкое фотонное кольцо!
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#010306';
  c.beginPath(); c.arc(0, 0, R, 0, 6.283); c.fill();

  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = 'rgba(244, 251, 255, ' + (0.94 * pulse).toFixed(3) + ')';
  c.lineWidth = 2.8;
  c.shadowColor = 'rgba(154, 222, 255, 0.98)'; c.shadowBlur = 28 * pulse;
  c.beginPath(); c.arc(0, 0, R * 1.01, 0, 6.283); c.stroke();
  c.shadowBlur = 0;

  // Мягкая газовая плазменная лента аккреционного диска СПЕРЕДИ горизонта событий (0 жёстких полос!)
  c.save();
  c.translate(0, R * 0.08);
  c.scale(3.65, 0.24);
  const fHalo = c.createRadialGradient(-R * 0.14, 0, 0, 0, 0, R);
  fHalo.addColorStop(0, 'rgba(216, 244, 255, ' + (0.48 * pulse).toFixed(2) + ')');
  fHalo.addColorStop(0.42, 'rgba(128, 202, 255, ' + (0.26 * pulse).toFixed(2) + ')');
  fHalo.addColorStop(0.76, 'rgba(64, 138, 226, ' + (0.08 * pulse).toFixed(2) + ')');
  fHalo.addColorStop(1, 'rgba(4, 7, 13, 0)');
  c.fillStyle = fHalo;
  c.beginPath(); c.arc(0, 0, R, 0, 6.283); c.fill();
  c.restore();

  c.save();
  c.translate(0, R * 0.08);
  c.scale(3.05, 0.075);
  const fCore = c.createRadialGradient(-R * 0.16, 0, 0, 0, 0, R);
  fCore.addColorStop(0, 'rgba(255, 255, 255, ' + (0.86 * pulse).toFixed(2) + ')');
  fCore.addColorStop(0.45, 'rgba(198, 236, 255, ' + (0.44 * pulse).toFixed(2) + ')');
  fCore.addColorStop(0.80, 'rgba(116, 192, 255, ' + (0.12 * pulse).toFixed(2) + ')');
  fCore.addColorStop(1, 'rgba(4, 7, 13, 0)');
  c.fillStyle = fCore;
  c.beginPath(); c.arc(0, 0, R, 0, 6.283); c.fill();
  c.restore();

  // 6. Передняя половина вращающихся световых потоков аккреционного диска
  for (let i = 0; i < bhParticles.length; i++) {
    const p = bhParticles[i];
    if (Math.sin(p.ang) < 0) continue;
    drawBHStream(c, p, R, pulse, 1.25);
  }
  c.restore();
}

function drawBHStream(c, p, R, pulse, alphaMul) {
  const rx = R * p.rad * 1.55;
  const ry = R * p.rad * 0.28;
  // Эффект Доплера: левая сторона приближается к зрителю -> ярче и белее!
  const doppler = 0.72 + 0.42 * (-Math.cos(p.ang));
  const a = Math.min(1, p.bright * alphaMul * doppler * 0.56 * pulse);
  c.strokeStyle = p.rad < 1.65
    ? 'rgba(236, 248, 255, ' + a.toFixed(3) + ')'
    : 'rgba(128, 200, 255, ' + a.toFixed(3) + ')';
  c.lineWidth = p.lw;
  c.beginPath();
  c.ellipse(0, p.yOff * R, rx, ry, 0, p.ang, p.ang + p.len);
  c.stroke();
}

// ================= 6. ГЛАВНЫЙ ЕДИНЫЙ 60FPS ЦИКЛ (ТОЛЬКО ДЛЯ ВИДИМЫХ СЦЕН - 0 ЛАГОВ!) =================
let frame = 0;
function tickAll() {
  frame++;
  curX += (mouseX - curX) * 0.05;
  curY += (mouseY - curY) * 0.05;
  const vh = window.innerHeight;

  // Hero
  if (window.scrollY < vh * 1.3) {
    islandStage.style.transform = 'translate3d(calc(-50% + ' + ((curX - 0.5) * -16).toFixed(1) + 'px), ' + ((curY - 0.5) * -9).toFixed(1) + 'px, 0)';
    for (let i = 0; i < planetNodes.length; i++) {
      const p = planetNodes[i], dep = parseFloat(p.dataset.depth || '0.8');
      p.style.transform = 'translate3d(' + ((curX - 0.5) * -14 * dep).toFixed(1) + 'px, ' + ((curY - 0.5) * -10 * dep).toFixed(1) + 'px, 0)';
    }
    skyCtx.clearRect(0, 0, W, H);
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i], sx = s.x + (curX - 0.5) * -16 * s.depth, sy = s.y + (curY - 0.5) * -11 * s.depth;
      if (isInsidePlanetZone(sx, sy)) continue;
      const a = Math.min(1, s.baseA * (0.58 + 0.42 * Math.sin(frame * s.speed + s.phase)));
      skyCtx.fillStyle = 'rgba(' + s.tint + ',' + a.toFixed(3) + ')';
      skyCtx.beginPath(); skyCtx.arc(sx, sy, s.r, 0, 6.283); skyCtx.fill();
      if (s.diamond && a > 0.60) {
        const sp = s.r * 4.2;
        skyCtx.strokeStyle = 'rgba(228,245,255,' + (a * 0.54).toFixed(3) + ')'; skyCtx.lineWidth = 0.85;
        skyCtx.beginPath(); skyCtx.moveTo(sx - sp, sy); skyCtx.lineTo(sx + sp, sy); skyCtx.moveTo(sx, sy - sp); skyCtx.lineTo(sx, sy + sp); skyCtx.stroke();
      }
    }
    if (frame % 140 === 30 && meteors.length < 3) meteors.push({ x: W * (0.22 + Math.random() * 0.72), y: H * (0.04 + Math.random() * 0.25), vx: -7.4 - Math.random() * 4.0, vy: 2.5 + Math.random() * 2.0, life: 1.0 });
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i]; m.x += m.vx; m.y += m.vy; m.life -= 0.017;
      if (m.life <= 0) { meteors.splice(i, 1); continue; }
      const g = skyCtx.createLinearGradient(m.x, m.y, m.x - m.vx * 14, m.y - m.vy * 14);
      g.addColorStop(0, 'rgba(242,250,255,' + (m.life * 0.94).toFixed(3) + ')');
      g.addColorStop(0.35, 'rgba(184,224,255,' + (m.life * 0.50).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(146,202,248,0)');
      skyCtx.strokeStyle = g; skyCtx.lineWidth = 1.8;
      skyCtx.beginPath(); skyCtx.moveTo(m.x, m.y); skyCtx.lineTo(m.x - m.vx * 14, m.y - m.vy * 14); skyCtx.stroke();
    }
    for (let i = 0; i < energySparks.length; i++) {
      const c = energySparks[i];
      c.y += c.vy; c.x += c.vx + Math.sin(frame * 0.02 + c.phase) * 0.15; c.life += 0.004;
      if (c.life >= 1 || c.y < H * 0.28) { c.x = W * (0.26 + Math.random() * 0.48); c.y = H * (0.58 + Math.random() * 0.26); c.life = 0; }
      skyCtx.fillStyle = 'rgba(206,236,255,' + (Math.sin(c.life * Math.PI) * 0.62).toFixed(3) + ')';
      skyCtx.beginPath(); skyCtx.arc(c.x, c.y, c.r, 0, 6.283); skyCtx.fill();
    }
  }

  fabPlanet.style.transform = 'translate3d(' + ((curX - 0.5) * 7).toFixed(1) + 'px, ' + ((curY - 0.5) * 7).toFixed(1) + 'px, 0)';

  // Космос 1 (Планета + астероиды)
  const r1 = s1Stage.getBoundingClientRect();
  if (r1.bottom > -120 && r1.top < vh + 120) renderSpace1(frame, ((r1.top + r1.height * 0.5) - vh * 0.5) / vh);

  // Космос 2 (Голубые оптические линии в стиле phoscult.ai)
  const r2 = s2Stage.getBoundingClientRect();
  if (r2.bottom > -120 && r2.top < vh + 120) renderSpace2(frame, ((r2.top + r2.height * 0.5) - vh * 0.5) / vh);

  // Космос 3 (Живая пульсирующая Чёрная дыра «Гаргантюа»)
  const r3 = s3Stage.getBoundingClientRect();
  if (r3.bottom > -120 && r3.top < vh + 120) renderSpace3(frame, ((r3.top + r3.height * 0.5) - vh * 0.5) / vh);

  requestAnimationFrame(tickAll);
}
window.addEventListener('resize', () => { initHeroSky(); resizeSpace1(); resizeSpace2(); resizeSpace3(); });
initHeroSky(); resizeSpace1(); resizeSpace2(); resizeSpace3();
tickAll();

// ================= 7. ИНТЕРАКТИВ: REVEAL, ПРОЖЕКТОР, 3D-TILT, ПЕРЕКЛЮЧАТЕЛИ =================
const revObs = new IntersectionObserver((entries) => {
  entries.forEach(en => { if (en.isIntersecting) en.target.classList.add('is-visible'); });
}, { threshold: 0.08 });
document.querySelectorAll('.reveal-el').forEach(el => revObs.observe(el));

document.querySelectorAll('.section-nebula').forEach(sec => {
  sec.addEventListener('mousemove', (e) => {
    const r = sec.getBoundingClientRect();
    sec.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px');
    sec.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
  }, { passive: true });
});

document.querySelectorAll('.tilt-card').forEach(card => {
  card.addEventListener('mousemove', (e) => {
    const r = card.getBoundingClientRect();
    const rx = (((e.clientY - r.top) / r.height) - 0.5) * -6.5;
    const ry = (((e.clientX - r.left) / r.width) - 0.5) * 6.5;
    card.style.transform = 'perspective(900px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) translateY(-4px)';
  });
  card.addEventListener('mouseleave', () => { card.style.transform = ''; });
});

document.querySelectorAll('[data-sw-target]').forEach(sw => {
  const target = document.getElementById(sw.dataset.swTarget);
  const btns = Array.from(sw.querySelectorAll('.var-btn'));
  btns.forEach(btn => btn.addEventListener('click', () => {
    if (target) target.dataset.v = btn.dataset.pick;
    btns.forEach(b => b.classList.toggle('is-active', b === btn));
  }));
});

// ================= 8. ЗОНЫ =================
const ZONES_INFO = {
  default:  { img: 'assets/photos_clean/reception_cs.jpg',     title: 'Cyber Space на Героев, 31',  price: 'От 140 р в час', spec: '32 игровых ПК на RTX 3090 и 4090, два буткемпа VIP, приватный зал Prime, консоли PS5 и кальянный бар 24/7' },
  standard: { img: 'assets/photos_clean/hall_stars_center.jpg',title: 'Общий зал 20 ПК',             price: 'От 140 р в час', spec: 'RTX 3090 24 ГБ, Core i7-10700F, 32 ГБ DDR4, экраны ASUS TUF 27" 165 Гц, новые механики и кресла Cougar' },
  vip:      { img: 'assets/photos_clean/hall_row_wide.jpg',    title: 'Буткемп VIP (2 зала по 5 ПК)',price: 'От 250 р в час', spec: 'Две закрытые комнаты по 5 ПК, RTX 3090 24 ГБ, мониторы 280 Гц, клавиатуры MCHOSE G75 Pro и Logitech G PRO X' },
  prime:    { img: 'assets/photos_clean/zone_prime_wide.jpg',  title: 'Комната Prime',               price: '1 500 р в час',  spec: 'Приватный зал целиком: 2 ПК на RTX 4090 и 280 Гц, PlayStation 5, плазма 50", диван и своя акустика' },
  ps5:      { img: 'assets/photos_clean/zone_ps5_wide.jpg',    title: 'Приставки PS5',               price: 'От 400 р в час', spec: 'Две диванные зоны с PS5, Xbox, EA FC 26, UFC 5, Mortal Kombat 1. Дополнительный геймпад 250 р на всю игру' },
  lounge:   { img: 'assets/photos_clean/hookah_bar.jpg',       title: 'Лаундж и бар',                price: 'Кальян 1 500 р', spec: 'Кальяны на Black Burn, Darkside, MustHave и Duft, уютная стойка, подача к диванам PS5 и бесплатный чай' }
};
const planStage = document.getElementById('planStage');
const litRooms = Array.from(document.querySelectorAll('.lit-room'));
const hitGroups = Array.from(document.querySelectorAll('.zone-hit-group'));
const badges = Array.from(document.querySelectorAll('.plan-badge'));
const dockCards = Array.from(document.querySelectorAll('[data-zone-card]'));
const zoneHeroImg = document.getElementById('zoneHeroImg');
const zoneHeroPrice = document.getElementById('zoneHeroPrice');
const zoneHeroTitle = document.getElementById('zoneHeroTitle');
const zoneHeroSpec = document.getElementById('zoneHeroSpec');
let activeZone = null, hoveredZone = null;
function syncZones() {
  const f = hoveredZone || activeZone;
  planStage.classList.toggle('has-focus', Boolean(f));
  litRooms.forEach(el => el.classList.toggle('is-lit', el.dataset.lit === f));
  badges.forEach(b => b.classList.toggle('is-shown', b.dataset.badge === f));
  dockCards.forEach(c => c.classList.toggle('is-lit', c.dataset.zoneCard === f));
  const d = ZONES_INFO[f || 'default'];
  if (zoneHeroImg.getAttribute('src') !== d.img) zoneHeroImg.setAttribute('src', d.img);
  zoneHeroPrice.textContent = d.price; zoneHeroTitle.textContent = d.title; zoneHeroSpec.textContent = d.spec;
}
hitGroups.forEach(g => {
  const z = g.dataset.zone;
  g.addEventListener('mouseenter', () => { hoveredZone = z; syncZones(); });
  g.addEventListener('mouseleave', () => { if (hoveredZone === z) hoveredZone = null; syncZones(); });
  g.addEventListener('click', () => { activeZone = (activeZone === z) ? null : z; syncZones(); });
});
dockCards.forEach(c => {
  const z = c.dataset.zoneCard;
  c.addEventListener('mouseenter', () => { hoveredZone = z; syncZones(); });
  c.addEventListener('mouseleave', () => { if (hoveredZone === z) hoveredZone = null; syncZones(); });
  c.addEventListener('click', () => { activeZone = (activeZone === z) ? null : z; syncZones(); });
});

// ================= 9. ЖЕЛЕЗО (ВСЕ 5 ФОТО 3D) =================
const HW_TIERS = {
  standard: {
    gpu: ['NVIDIA RTX 3090 24 ГБ', 'Intel Core i7-10700F и 32 ГБ DDR4 Kingston Fury. Высокий стабильный FPS в CS2, Valorant и Dota 2.'],
    mon: ['ASUS TUF Gaming 27" 165 Гц', 'Быстрая игровая IPS-матрица с минимальным откликом на каждом из 20 мест общего зала.'],
    kb:  ['Новые механики + Logitech G102', 'Полностью обновлённый в 2026 году парк механических клавиатур в паре с проверенными мышами.'],
    hs:  ['Гарнитура Redragon Zeus', 'Точное позиционирование шагов и чистый микрофон для командной игры.'],
    ch:  ['Кресла Cougar - 20 мест', '4 ряда по 5 ПК, эргономичная посадка, бесплатная питьевая вода и чай прямо в зале.']
  },
  vip: {
    gpu: ['NVIDIA RTX 3090 24 ГБ', 'Флагманские сборки на Core i7-10700F и 32 ГБ DDR4 Kingston Fury в изолированной комнате.'],
    mon: ['ASUS TUF Gaming 27" 280 Гц', 'Киберспортивная герцовка 280 Гц - максимальная плавность прицеливания на турнирном уровне.'],
    kb:  ['Механика MCHOSE G75 Pro', 'Точная кастомная 75% механика с мягким ходом клавиш и быстрым откликом.'],
    hs:  ['Наушники Logitech G PRO X', 'Турнирный стандарт киберспорта: плотная шумоизоляция и чёткий микрофон.'],
    ch:  ['2 закрытых буткемпа по 5 ПК', 'Изолированные комнаты с креслами Cougar для командных тренировок без лишнего шума.']
  },
  prime: {
    gpu: ['NVIDIA RTX 4090', 'Два флагманских компьютера на RTX 4090, Core i7-10700F и 32 ГБ DDR4 внутри приватного зала.'],
    mon: ['ASUS TUF 27" 280 Гц + ТВ 50"', 'Два киберспортивных монитора 280 Гц и большая плазма 50" с PlayStation 5 в одной комнате.'],
    kb:  ['Механика MCHOSE G75 Pro', 'Топовая кастомная механика и лёгкие игровые мыши на обеих станциях Prime.'],
    hs:  ['Logitech G PRO X + акустика', 'Турнирные гарнитуры для игры и отдельная аудиосистема для отдыха компании.'],
    ch:  ['Приватный зал с диваном и PS5', 'Вся комната целиком за 1 500 р в час - играйте на RTX 4090 и отдыхайте на диване.']
  }
};
let curHwTier = 'vip';
function syncHw() {
  const t = HW_TIERS[curHwTier];
  document.querySelectorAll('.hw-tier-btn').forEach(b => b.classList.toggle('is-active', b.dataset.tier === curHwTier));
  ['gpu', 'mon', 'kb', 'hs', 'ch'].forEach(k => {
    document.getElementById('hwV3T_' + k).textContent = t[k][0];
    document.getElementById('hwV3D_' + k).textContent = t[k][1];
  });
}
document.querySelectorAll('.hw-tier-btn').forEach(b => b.addEventListener('click', () => { curHwTier = b.dataset.tier; syncHw(); }));
syncHw();

// ================= 10. ЦЕНЫ (3 НОВЫХ ВАРИАНТА БЕЗ ПЕРЕКРЫТИЯ ФОТО) =================
const PR_ZONES = {
  standard: {
    img: 'assets/photos_clean/hall_stars_center.jpg', tag: '20 ПК - RTX 3090 - 165 Гц', title: 'Общий зал 20 ПК', sub: '4 ряда по 5 ПК',
    rows: [['1 час', '140 р', '180 р'], ['3 часа Трипл Килл', '350 р', '450 р'], ['5 часов Эйс', '550 р', '700 р'], ['12 часов Ультра килл', '1 150 р', '1 500 р'], ['Утро (08:00-13:00)', '250 р', '300 р'], ['День (13:00-18:00)', '500 р', '650 р'], ['Ночь (22:00-08:00)', '950 р', '1 200 р']]
  },
  vip: {
    img: 'assets/photos_clean/hall_row_wide.jpg', tag: '2 зала по 5 ПК - 280 Гц', title: 'Буткемп VIP', sub: 'Изолированные комнаты',
    rows: [['1 час', '250 р', '300 р'], ['3 часа', '650 р', '800 р'], ['5 часов', '950 р', '1 200 р'], ['12 часов', '1 550 р', '2 000 р'], ['Утро (08:00-13:00)', '650 р', '800 р'], ['День (13:00-18:00)', '850 р', '1 100 р'], ['Ночь (22:00-08:00)', '1 550 р', '1 700 р']]
  },
  ps5: {
    img: 'assets/photos_clean/zone_ps5_wide.jpg', tag: '2 диванные зоны 4K', title: 'Приставки PS5', sub: 'EA FC 26, UFC 5, MK1',
    rows: [['1 час игры', '400 р', '550 р'], ['3 часа игры', '1 200 р', '1 650 р'], ['5 часов игры', '2 000 р', '2 750 р'], ['Доп. геймпад (вся игра)', '250 р', '250 р'], ['Кальян к дивану', '1 500 р', '1 500 р']]
  },
  prime: {
    img: 'assets/photos_clean/zone_prime_wide.jpg', tag: 'Приват - 2 ПК RTX 4090 + PS5', title: 'Комната Prime', sub: 'Весь зал целиком',
    rows: [['1 час (вся комната)', '1 500 р', '1 500 р'], ['3 часа (вся комната)', '4 500 р', '4 500 р'], ['5 часов (вся комната)', '7 500 р', '7 500 р'], ['2 ПК RTX 4090 + 280 Гц', 'Включено', 'Включено'], ['PS5 + ТВ 50" + диван', 'Включено', 'Включено']]
  }
};
const PR_TL = {
  h1:    { std: ['140 р','180 р'],     vip: ['250 р','300 р'],     prime: ['1 500 р','1 500 р'], ps5: ['400 р','550 р'],     note: 'Базовый почасовой тариф' },
  h3:    { std: ['350 р','450 р'],     vip: ['650 р','800 р'],     prime: ['4 500 р','4 500 р'], ps5: ['1 200 р','1 650 р'], note: 'Пакет «Трипл Килл» на 3 часа' },
  h5:    { std: ['550 р','700 р'],     vip: ['950 р','1 200 р'],   prime: ['7 500 р','7 500 р'], ps5: ['2 000 р','2 750 р'], note: 'Пакет «Эйс» на 5 часов игры' },
  h12:   { std: ['1 150 р','1 500 р'], vip: ['1 550 р','2 000 р'], prime: ['1 500 р/ч','1 500 р/ч'], ps5: ['400 р/ч','550 р/ч'], note: 'Марафон «Ультра килл» на 12 ч' },
  morn:  { std: ['250 р','300 р'],     vip: ['650 р','800 р'],     prime: ['1 500 р/ч','1 500 р/ч'], ps5: ['400 р/ч','550 р/ч'], note: '5 утренних часов 08:00-13:00' },
  day:   { std: ['500 р','650 р'],     vip: ['850 р','1 100 р'],   prime: ['1 500 р/ч','1 500 р/ч'], ps5: ['400 р/ч','550 р/ч'], note: '5 дневных часов 13:00-18:00' },
  night: { std: ['950 р','1 200 р'],   vip: ['1 550 р','1 700 р'], prime: ['1 500 р/ч','1 500 р/ч'], ps5: ['400 р/ч','550 р/ч'], note: '10 часов ночи 22:00-08:00' }
};
let curDay = 'weekday', curPr1 = 'standard', curTl = 'h3';
function syncPrices() {
  const isWe = curDay === 'weekend', idx = isWe ? 1 : 0;
  document.querySelectorAll('[data-day]').forEach(b => b.classList.toggle('is-active', b.dataset.day === curDay));
  document.querySelectorAll('[data-wd]').forEach(el => { el.textContent = isWe ? el.dataset.we : el.dataset.wd; });

  document.querySelectorAll('[data-pr1]').forEach(b => b.classList.toggle('is-active', b.dataset.pr1 === curPr1));
  const z = PR_ZONES[curPr1];
  document.getElementById('pr1Img').setAttribute('src', z.img);
  document.getElementById('pr1Tag').textContent = z.tag;
  document.getElementById('pr1Title').textContent = z.title;
  document.getElementById('pr1Sub').textContent = z.sub;
  document.getElementById('pr1Head').textContent = z.title;
  document.getElementById('pr1Rows').innerHTML = z.rows.map(r => '<div class="pr-m-row"><span>' + r[0] + '</span><strong>' + (isWe ? r[2] : r[1]) + '</strong></div>').join('');

  document.querySelectorAll('[data-tl]').forEach(b => b.classList.toggle('is-active', b.dataset.tl === curTl));
  const tl = PR_TL[curTl];
  document.getElementById('tlStd').textContent = tl.std[idx];
  document.getElementById('tlVip').textContent = tl.vip[idx];
  document.getElementById('tlPrime').textContent = tl.prime[idx];
  document.getElementById('tlPs5').textContent = tl.ps5[idx];
  document.querySelectorAll('.tl-note').forEach(el => { el.textContent = tl.note; });
}
document.querySelectorAll('[data-day]').forEach(b => b.addEventListener('click', () => { curDay = b.dataset.day; syncPrices(); }));
document.querySelectorAll('[data-pr1]').forEach(b => b.addEventListener('click', () => { curPr1 = b.dataset.pr1; syncPrices(); }));
document.querySelectorAll('[data-tl]').forEach(b => {
  b.addEventListener('mouseenter', () => { curTl = b.dataset.tl; syncPrices(); });
  b.addEventListener('click', () => { curTl = b.dataset.tl; syncPrices(); });
});
syncPrices();

// ================= 11. АКЦИИ V3 (ФОКУС-ПЕРЕКЛЮЧАТЕЛЬ) =================
const OFFERS_V3 = {
  lan:    { kick: 'Киберспорт в клубе', num: 'До 55 000 р', title: 'LAN-турниры CS2 (5x5 и 2x2)', desc: 'Регулярно проводим живые командные турниры в Cyber Space: форматы 5x5 с фондом до 55 000 р, дуэли 2x2 до 30 000 р и годовую премию постоянных резидентов.', btn: 'Анонсы в Telegram', href: 'https://t.me/cyberspacespb' },
  first:  { kick: 'Для новых гостей', num: '1 час', title: 'Первый час бесплатно', desc: 'При первом визите в Cyber Space на Героев, 31 регистрируем аккаунт на ресепшене и сразу дарим первый час игры на мощном ПК.', btn: 'Забронировать визит', href: 'https://t.me/Cyberspace31' },
  friend: { kick: 'Играйте компанией', num: '+1 час', title: 'Программа «Приведи друга»', desc: 'За каждого нового товарища, который впервые регистрируется в клубе по вашей рекомендации, начисляем дополнительный час на ваш баланс.', btn: 'Занять места рядом', href: 'https://t.me/Cyberspace31' },
  taxi:   { kick: 'Ночные сессии', num: 'До 300 р', title: 'Компенсация такси на баланс', desc: 'Приезжаете на ночной пакет 22:00-08:00 на такси? Покажите чек администратору - вернём до 300 р за поездку прямо на ваш игровой счёт.', btn: 'Занять ночь', href: 'https://t.me/Cyberspace31' },
  review: { kick: 'Честная оценка', num: '+1 час', title: 'Подарочный час за отзыв', desc: 'Оставьте отзыв о Cyber Space в 2ГИС или на Яндекс Картах, покажите публикацию администратору и заберите час игры в подарок.', btn: 'Написать в Telegram', href: 'https://t.me/Cyberspace31' }
};
const of3Tabs = Array.from(document.querySelectorAll('[data-of3]'));
of3Tabs.forEach(tab => {
  const apply = () => {
    const d = OFFERS_V3[tab.dataset.of3];
    of3Tabs.forEach(t => t.classList.toggle('is-active', t === tab));
    document.getElementById('of3Kick').textContent = d.kick;
    document.getElementById('of3Num').textContent = d.num;
    document.getElementById('of3Title').textContent = d.title;
    document.getElementById('of3Desc').textContent = d.desc;
    const btn = document.getElementById('of3Btn');
    btn.textContent = d.btn; btn.setAttribute('href', d.href);
  };
  tab.addEventListener('mouseenter', apply);
  tab.addEventListener('click', apply);
});
