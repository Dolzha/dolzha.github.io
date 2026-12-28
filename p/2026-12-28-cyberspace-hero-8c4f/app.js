// ================= 1. HERO: КОСМОС И ПАРАЛЛАКС (ЗАМОРОЖЕН) =================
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

// ================= 2. КОСМОС 1: ЗАТМЕНИЕ-ГОРИЗОНТ (3 ДЕЛИКАТНЫХ ВАРИАНТА С 10 РОДНЫМИ АСТЕРОИДАМИ!) =================
const s1Stage = document.getElementById('space1Stage');
const ecFrame = document.getElementById('eclipseFrame');
const s1Cv = document.getElementById('space1Canvas');
const s1Ctx = s1Cv.getContext('2d');
let s1W = 0, s1H = 0, s1Mode = 1, s1Stars = [], s1Dust = [];

function resizeSpace1() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  s1W = s1Stage.clientWidth; s1H = s1Stage.clientHeight;
  s1Cv.width = s1W * dpr; s1Cv.height = s1H * dpr;
  s1Ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  s1Stars = [];
  for (let i = 0; i < 110; i++) {
    s1Stars.push({ x: Math.random() * s1W, y: Math.random() * s1H * 0.58, r: 0.5 + Math.random() * 1.1, a: 0.18 + Math.random() * 0.56, ph: Math.random() * 6.28, sp: 0.015 + Math.random() * 0.025 });
  }
  s1Dust = [];
  for (let i = 0; i < 42; i++) {
    s1Dust.push({ x: Math.random() * s1W, y: s1H * (0.36 + Math.random() * 0.32), vx: 0.12 + Math.random() * 0.25, vy: (Math.random() - 0.5) * 0.14, r: 0.7 + Math.random() * 1.3, ph: Math.random() * 6.28 });
  }
}
document.querySelectorAll('[data-s1-pick]').forEach(btn => {
  btn.addEventListener('click', () => {
    s1Mode = parseInt(btn.dataset.s1Pick, 10);
    s1Stage.dataset.mode = String(s1Mode);
    document.querySelectorAll('[data-s1-pick]').forEach(b => b.classList.toggle('is-active', b === btn));
  });
});

function renderSpace1(t, prog) {
  const c = s1Ctx;
  c.clearRect(0, 0, s1W, s1H);
  const px = (curX - 0.5) * (s1Mode === 3 ? -26 : -10);
  const py = prog * (s1Mode === 3 ? -34 : -14) + (curY - 0.5) * (s1Mode === 3 ? -14 : -6);
  ecFrame.style.transform = 'translate3d(calc(-50% + ' + px.toFixed(1) + 'px), calc(-50% + ' + py.toFixed(1) + 'px), 0)';

  // Режим 2: Мягкие рассеянные лучи короны затмения + тихие звёзды
  if (s1Mode === 2) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.filter = 'blur(22px)';
    const cx = s1W * 0.5, cy = s1H * 0.57;
    for (let i = 0; i < 7; i++) {
      const ang = -Math.PI * 0.86 + i * (Math.PI * 0.72 / 6) + Math.sin(t * 0.008 + i) * 0.04;
      const len = Math.min(s1W, s1H) * (0.46 + 0.10 * Math.sin(t * 0.014 + i * 1.3));
      const g = c.createLinearGradient(cx, cy, cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
      g.addColorStop(0, 'rgba(218, 242, 255, 0.14)');
      g.addColorStop(0.45, 'rgba(130, 198, 255, 0.05)');
      g.addColorStop(1, 'rgba(4, 7, 13, 0)');
      c.strokeStyle = g; c.lineWidth = 34 + (i % 3) * 16; c.lineCap = 'round';
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len); c.stroke();
    }
    c.filter = 'none';
    c.restore();
  }

  // Тонкое мерцание звёзд в верхнем космосе (во всех 3 режимах, деликатно)
  const starMul = s1Mode === 1 ? 0.55 : 0.92;
  for (let i = 0; i < s1Stars.length; i++) {
    const s = s1Stars[i];
    const a = s.a * starMul * (0.52 + 0.48 * Math.sin(t * s.sp + s.ph));
    c.fillStyle = 'rgba(218, 240, 255, ' + a.toFixed(3) + ')';
    c.beginPath(); c.arc(s.x + px * 0.45, s.y + py * 0.35, s.r, 0, 6.283); c.fill();
  }

  // Режим 3: Редкая плывущая космическая пыль в зоне горизонта
  if (s1Mode === 3) {
    for (let i = 0; i < s1Dust.length; i++) {
      const d = s1Dust[i];
      d.x += d.vx; d.y += d.vy + Math.sin(t * 0.018 + d.ph) * 0.18;
      if (d.x > s1W + 10) d.x = -10;
      const a = 0.25 + 0.35 * Math.sin(t * 0.025 + d.ph);
      c.fillStyle = 'rgba(206, 236, 255, ' + a.toFixed(3) + ')';
      c.beginPath(); c.arc(d.x, d.y, d.r, 0, 6.283); c.fill();
    }
  }
}

// ================= 3. КОСМОС 2: МЛЕЧНЫЙ ПУТЬ (3 КАЧЕСТВЕННЫХ ВАРИАНТА, 0 КРУЖКОВ!) =================
const s2Stage = document.getElementById('space2Stage');
const mwFrame = document.getElementById('mwFrame');
const s2Cv = document.getElementById('space2Canvas');
const s2Ctx = s2Cv.getContext('2d');
let s2W = 0, s2H = 0, s2Mode = 1, s2Stars = [];

function resizeSpace2() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  s2W = s2Stage.clientWidth; s2H = s2Stage.clientHeight;
  s2Cv.width = s2W * dpr; s2Cv.height = s2H * dpr;
  s2Ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  s2Stars = [];
  for (let i = 0; i < 200; i++) {
    // Плотнее вдоль диагональной полосы Млечного Пути!
    const u = Math.random();
    const spread = (Math.random() - 0.5) * (Math.random() > 0.35 ? 0.36 : 0.92);
    const x = u * s2W;
    const y = s2H * (0.72 - u * 0.44 + spread);
    s2Stars.push({ x, y, r: 0.45 + Math.random() * 1.25, a: 0.22 + Math.random() * 0.72, ph: Math.random() * 6.28, sp: 0.014 + Math.random() * 0.026, d: 0.35 + Math.random() * 1.15 });
  }
}
document.querySelectorAll('[data-s2-pick]').forEach(btn => {
  btn.addEventListener('click', () => {
    s2Mode = parseInt(btn.dataset.s2Pick, 10);
    s2Stage.dataset.mode = String(s2Mode);
    document.querySelectorAll('[data-s2-pick]').forEach(b => b.classList.toggle('is-active', b === btn));
  });
});

function renderSpace2(t, prog) {
  const c = s2Ctx;
  c.clearRect(0, 0, s2W, s2H);
  const time = t * 0.010;
  const px = (curX - 0.5) * -18;
  const py = prog * -28 + (curY - 0.5) * -10;
  mwFrame.style.transform = 'translate3d(calc(-50% + ' + px.toFixed(1) + 'px), calc(-50% + ' + py.toFixed(1) + 'px), 0)';

  // Живое звёздное поле с параллаксом глубины
  for (let i = 0; i < s2Stars.length; i++) {
    const s = s2Stars[i];
    const sx = s.x + px * s.d * 0.85;
    const sy = s.y + py * s.d * 0.65;
    const a = s.a * (0.50 + 0.50 * Math.sin(t * s.sp + s.ph));
    c.fillStyle = 'rgba(218, 240, 255, ' + a.toFixed(3) + ')';
    c.beginPath(); c.arc(sx, sy, s.r, 0, 6.283); c.fill();
  }

  // Режимы 1 и 3: Плавные перетекающие голубые световые потоки вдоль Млечного Пути (0 кружков!)
  if (s2Mode === 1 || s2Mode === 3) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    const count = s2Mode === 3 ? 34 : 18;
    const steps = 60;
    const opScale = s2Mode === 3 ? 1.0 : 0.46;
    const bandSpread = s2Mode === 3 ? 0.52 : 0.34;
    for (let i = 0; i < count; i++) {
      const norm = i / (count - 1);
      const offset = (norm - 0.5) * s2H * bandSpread;
      const isBright = (i % 5 === 2);
      c.beginPath();
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const x = -24 + u * (s2W + 48);
        // Диагональ рукава Млечного Пути снизу-слева кверху-справа + мягкая органическая волна
        const diagY = s2H * (0.72 - u * 0.44) + offset;
        const pinch = 0.68 + 0.52 * Math.sin(u * Math.PI);
        const wave = Math.sin(u * 4.6 + time + norm * 4.2) * 28 * pinch
                   + Math.cos(u * 2.8 - time * 0.72 + norm * 5.6) * 18;
        const y = diagY + wave + (curY - 0.5) * -18 * (norm - 0.5);
        if (s === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      const env = Math.sin(norm * Math.PI);
      const alpha = (isBright ? 0.44 : (0.10 + env * 0.20)) * opScale;
      c.strokeStyle = isBright
        ? 'rgba(216, 242, 255, ' + alpha.toFixed(3) + ')'
        : 'rgba(110, 188, 255, ' + alpha.toFixed(3) + ')';
      c.lineWidth = isBright ? 1.65 : 1.0;
      c.stroke();
    }
    c.restore();
  }
}

// ================= 4. КОСМОС 3: РЕАЛЬНАЯ HD ЧЁРНАЯ ДЫРА (3 ДЕЛИКАТНЫХ ВАРИАНТА MOTION!) =================
const s3Stage = document.getElementById('space3Stage');
const bhFrame = document.getElementById('bhFrame');
const s3Cv = document.getElementById('space3Canvas');
const s3Ctx = s3Cv.getContext('2d');
let s3W = 0, s3H = 0, s3Mode = 1, bhStars = [];

function resizeSpace3() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  s3W = s3Stage.clientWidth; s3H = s3Stage.clientHeight;
  s3Cv.width = s3W * dpr; s3Cv.height = s3H * dpr;
  s3Ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bhStars = [];
  for (let i = 0; i < 95; i++) {
    const x = Math.random() * s3W, y = Math.random() * s3H;
    // Не ставим звёзды на центр горизонта событий
    if (Math.hypot(x - s3W * 0.5, y - s3H * 0.5) < Math.min(s3W, s3H) * 0.28) continue;
    bhStars.push({ x, y, r: 0.45 + Math.random() * 1.1, a: 0.16 + Math.random() * 0.55, ph: Math.random() * 6.28, sp: 0.014 + Math.random() * 0.022 });
  }
}
document.querySelectorAll('[data-s3-pick]').forEach(btn => {
  btn.addEventListener('click', () => {
    s3Mode = parseInt(btn.dataset.s3Pick, 10);
    s3Stage.dataset.mode = String(s3Mode);
    document.querySelectorAll('[data-s3-pick]').forEach(b => b.classList.toggle('is-active', b === btn));
  });
});

function renderSpace3(t, prog) {
  const c = s3Ctx;
  c.clearRect(0, 0, s3W, s3H);
  const mx = (curX - 0.5) * (s3Mode === 3 ? -24 : -8);
  const my = prog * (s3Mode === 3 ? -32 : -12) + (curY - 0.5) * (s3Mode === 3 ? -16 : -6);
  bhFrame.style.transform = 'translate3d(calc(-50% + ' + mx.toFixed(1) + 'px), calc(-50% + ' + my.toFixed(1) + 'px), 0)';

  // Режим 2 и 3: тихое мерцание далёких звёзд по периферии космоса (сам снимок чёрной дыры остаётся чистым!)
  const mul = s3Mode === 1 ? 0.38 : 0.82;
  for (let i = 0; i < bhStars.length; i++) {
    const s = bhStars[i];
    const a = s.a * mul * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph));
    c.fillStyle = 'rgba(210, 236, 255, ' + a.toFixed(3) + ')';
    c.beginPath(); c.arc(s.x + mx * 0.35, s.y + my * 0.35, s.r, 0, 6.283); c.fill();
  }
}

// ================= 5. ГЛАВНЫЙ ЕДИНЫЙ 60FPS ЦИКЛ (ТОЛЬКО ДЛЯ ВИДИМЫХ СЦЕН) =================
let frame = 0;
function tickAll() {
  frame++;
  curX += (mouseX - curX) * 0.05;
  curY += (mouseY - curY) * 0.05;
  const vh = window.innerHeight;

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

  const r1 = s1Stage.getBoundingClientRect();
  if (r1.bottom > -140 && r1.top < vh + 140) renderSpace1(frame, ((r1.top + r1.height * 0.5) - vh * 0.5) / vh);

  const r2 = s2Stage.getBoundingClientRect();
  if (r2.bottom > -140 && r2.top < vh + 140) renderSpace2(frame, ((r2.top + r2.height * 0.5) - vh * 0.5) / vh);

  const r3 = s3Stage.getBoundingClientRect();
  if (r3.bottom > -140 && r3.top < vh + 140) renderSpace3(frame, ((r3.top + r3.height * 0.5) - vh * 0.5) / vh);

  requestAnimationFrame(tickAll);
}
window.addEventListener('resize', () => { initHeroSky(); resizeSpace1(); resizeSpace2(); resizeSpace3(); });
initHeroSky(); resizeSpace1(); resizeSpace2(); resizeSpace3();
tickAll();

// ================= 6. ИНТЕРАКТИВ: REVEAL, ПРОЖЕКТОР, 3D-TILT, ПЕРЕКЛЮЧАТЕЛИ =================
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

// ================= 7. ЗОНЫ (ЗАМОРОЖЕН) =================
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

// ================= 8. ЖЕЛЕЗО (ЖИВЫЕ ТЕКСТЫ ПОСЛЕ РЕДАКТУРЫ В CHATGPT) =================
const HW_TIERS = {
  standard: {
    gpu: ['RTX 3090 24 ГБ', 'Core i7-10700F и 32 ГБ DDR4 Kingston Fury. Высокий FPS в CS2, Valorant и Dota 2.'],
    mon: ['ASUS TUF Gaming 27" 165 Гц', 'IPS-матрица с чистой цветопередачей. В общем зале 20 игровых мест.'],
    kb:  ['Новые механики и Logitech G102', 'Механические клавиатуры обновили в 2026 году. В паре - проверенные мыши Logitech G102.'],
    hs:  ['Redragon Zeus', 'Хорошая передача шагов и чистый микрофон. Слышно игру, собеседников и команду.'],
    ch:  ['20 кресел Cougar', '4 ряда по 5 ПК в основном зале. Чай и вода бесплатно.']
  },
  vip: {
    gpu: ['RTX 3090 24 ГБ', 'Core i7-10700F и 32 ГБ DDR4 Kingston Fury. Всё это в отдельной закрытой комнате.'],
    mon: ['ASUS TUF Gaming 27" 280 Гц', 'Быстрая картинка для CS2, Valorant и других шутеров.'],
    kb:  ['MCHOSE G75 Pro', 'Кастомная механическая клавиатура с мягким ходом и быстрым откликом.'],
    hs:  ['Logitech G PRO X', 'Плотная шумоизоляция и чистый микрофон. Можно сосредоточиться на игре и общении.'],
    ch:  ['2 закрытых буткемпа по 5 ПК', 'В каждом - отдельная комната и кресла Cougar для своей команды.']
  },
  prime: {
    gpu: ['2 ПК на NVIDIA RTX 4090', 'Core i7-10700F и 32 ГБ DDR4. Обе станции находятся в отдельной комнате.'],
    mon: ['ASUS TUF 27" 280 Гц и ТВ 50"', 'Два монитора 280 Гц и ТВ 50" с PlayStation 5. Можно играть на ПК или переключиться на консоль.'],
    kb:  ['MCHOSE G75 Pro', 'Кастомная механика и лёгкие мыши на обеих станциях. Всё необходимое для игры уже в комнате.'],
    hs:  ['Logitech G PRO X и акустика', 'Гарнитуры для игры и отдельная акустика для комнаты. Можно играть в наушниках или включить музыку.'],
    ch:  ['Приватная комната с диваном и PS5', '1 500 р в час за всю комнату, сколько бы вас ни пришло.']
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

// ================= 9. ЦЕНЫ (БУДНИ / ВЫХОДНЫЕ НА ЗАКРЕПЛЁННЫХ «ЧИСТЫХ ФОТО 3+1») =================
let curDay = 'weekday';
function syncPrices() {
  const isWe = curDay === 'weekend';
  document.querySelectorAll('[data-day]').forEach(b => b.classList.toggle('is-active', b.dataset.day === curDay));
  document.querySelectorAll('[data-wd]').forEach(el => { el.textContent = isWe ? el.dataset.we : el.dataset.wd; });
}
document.querySelectorAll('[data-day]').forEach(b => b.addEventListener('click', () => { curDay = b.dataset.day; syncPrices(); }));
syncPrices();
