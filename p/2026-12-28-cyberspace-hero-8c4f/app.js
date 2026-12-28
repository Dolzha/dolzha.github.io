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

const canvas = document.getElementById('skyCanvas');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, stars = [], meteors = [], energySparks = [], planetZones = [];

function measurePlanetZones() {
  const heroRect = heroStage.getBoundingClientRect();
  planetZones = planetNodes.map(el => {
    const r = el.getBoundingClientRect();
    return {
      cx: (r.left - heroRect.left) + r.width / 2,
      cy: (r.top - heroRect.top) + r.height / 2,
      rad: Math.max(r.width, r.height) / 2 + 28
    };
  });
}
function isInsidePlanetZone(x, y) {
  for (let i = 0; i < planetZones.length; i++) {
    const p = planetZones[i];
    if (Math.hypot(x - p.cx, y - p.cy) < p.rad) return true;
  }
  return false;
}
function initSky() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = heroStage.clientWidth; H = heroStage.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  measurePlanetZones();
  stars = [];
  const minDist = 28;
  for (let attempt = 0; attempt < 5200 && stars.length < 270; attempt++) {
    const x = 10 + Math.random() * (W - 20);
    const y = 10 + Math.random() * (H - 20);
    if (isInsidePlanetZone(x, y)) continue;
    let tooClose = false;
    for (let j = 0; j < stars.length; j++) {
      if (Math.hypot(x - stars[j].x, y - stars[j].y) < minDist) { tooClose = true; break; }
    }
    if (tooClose) continue;
    const layer = Math.random();
    const isDiamond = Math.random() > 0.89;
    stars.push({
      x, y,
      r: isDiamond ? (1.45 + Math.random() * 1.2) : (0.55 + layer * 1.15),
      baseA: 0.28 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      speed: 0.012 + Math.random() * 0.022,
      depth: 0.25 + layer * 1.1,
      diamond: isDiamond,
      tint: Math.random() > 0.55 ? '204,232,255' : (Math.random() > 0.4 ? '242,249,255' : '158,200,242')
    });
  }
  energySparks = [];
  for (let i = 0; i < 24; i++) {
    energySparks.push({
      x: W * (0.26 + Math.random() * 0.48), y: H * (0.48 + Math.random() * 0.38),
      vy: -0.22 - Math.random() * 0.34, vx: (Math.random() - 0.5) * 0.18,
      r: 1.0 + Math.random() * 1.4, phase: Math.random() * Math.PI * 2, life: Math.random()
    });
  }
}
function spawnMeteor() {
  meteors.push({ x: W * (0.22 + Math.random() * 0.72), y: H * (0.04 + Math.random() * 0.25), vx: -7.4 - Math.random() * 4.0, vy: 2.5 + Math.random() * 2.0, life: 1.0 });
}

// ================= 2. ЖИВЫЕ КОСМИЧЕСКИЕ ИНТЕРЛЮДИИ (CANVAS + SCROLL PARALLAX 3D-ОБЪЕКТОВ) =================
const interludeSystems = Array.from(document.querySelectorAll('.cosmic-interlude')).map(el => {
  const cv = el.querySelector('.il-canvas');
  const c2 = cv.getContext('2d');
  const mode = cv.dataset.mode || 'moon';
  const objs = Array.from(el.querySelectorAll('.il-obj'));
  const bgWrap = el.querySelector('.il-bg-wrap');
  const state = { el, cv, c2, mode, objs, bgWrap, w: 0, h: 0, pts: [], shoots: [], visible: true };
  return state;
});

function resizeInterludes() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  interludeSystems.forEach(s => {
    s.w = s.el.clientWidth; s.h = s.el.clientHeight;
    s.cv.width = s.w * dpr; s.cv.height = s.h * dpr;
    s.c2.setTransform(dpr, 0, 0, dpr, 0, 0);
    s.pts = [];
    const count = s.mode === 'drift' ? 140 : 110;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const rad = 60 + Math.random() * Math.max(s.w, s.h) * 0.44;
      s.pts.push({
        x: Math.random() * s.w, y: Math.random() * s.h,
        vx: s.mode === 'drift' ? (0.25 + Math.random() * 0.55) : ((Math.random() - 0.5) * 0.12),
        vy: s.mode === 'drift' ? (-0.12 - Math.random() * 0.24) : ((Math.random() - 0.5) * 0.08),
        r: 0.65 + Math.random() * 1.45,
        baseA: 0.28 + Math.random() * 0.72,
        phase: Math.random() * Math.PI * 2,
        speed: 0.015 + Math.random() * 0.025,
        ang: a, rad: rad, angVel: (0.0012 + Math.random() * 0.0022) * (Math.random() > 0.2 ? 1 : -1)
      });
    }
  });
}

let frame = 0;
function tickMotion() {
  frame++;
  curX += (mouseX - curX) * 0.05;
  curY += (mouseY - curY) * 0.05;
  const viewH = window.innerHeight;

  // Hero анимация только пока первый экран в видимой зоне
  if (window.scrollY < viewH * 1.3) {
    islandStage.style.transform = 'translate3d(calc(-50% + ' + ((curX - 0.5) * -16).toFixed(1) + 'px), ' + ((curY - 0.5) * -9).toFixed(1) + 'px, 0)';
    for (let i = 0; i < planetNodes.length; i++) {
      const p = planetNodes[i];
      const dep = parseFloat(p.dataset.depth || '0.8');
      p.style.transform = 'translate3d(' + ((curX - 0.5) * -14 * dep).toFixed(1) + 'px, ' + ((curY - 0.5) * -10 * dep).toFixed(1) + 'px, 0)';
    }
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const sx = s.x + (curX - 0.5) * -16 * s.depth;
      const sy = s.y + (curY - 0.5) * -11 * s.depth;
      if (isInsidePlanetZone(sx, sy)) continue;
      const a = Math.min(1, s.baseA * (0.58 + 0.42 * Math.sin(frame * s.speed + s.phase)));
      ctx.fillStyle = 'rgba(' + s.tint + ',' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(sx, sy, s.r, 0, Math.PI * 2); ctx.fill();
      if (s.diamond && a > 0.60) {
        const sp = s.r * 4.2;
        ctx.strokeStyle = 'rgba(228,245,255,' + (a * 0.54).toFixed(3) + ')';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(sx - sp, sy); ctx.lineTo(sx + sp, sy);
        ctx.moveTo(sx, sy - sp); ctx.lineTo(sx, sy + sp);
        ctx.stroke();
      }
    }
    if (frame % 140 === 30 && meteors.length < 3) spawnMeteor();
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.x += m.vx; m.y += m.vy; m.life -= 0.017;
      if (m.life <= 0) { meteors.splice(i, 1); continue; }
      const g = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 14, m.y - m.vy * 14);
      g.addColorStop(0, 'rgba(242,250,255,' + (m.life * 0.94).toFixed(3) + ')');
      g.addColorStop(0.35, 'rgba(184,224,255,' + (m.life * 0.50).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(146,202,248,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x - m.vx * 14, m.y - m.vy * 14); ctx.stroke();
    }
    for (let i = 0; i < energySparks.length; i++) {
      const c = energySparks[i];
      c.y += c.vy; c.x += c.vx + Math.sin(frame * 0.02 + c.phase) * 0.15; c.life += 0.004;
      if (c.life >= 1 || c.y < H * 0.28) { c.x = W * (0.26 + Math.random() * 0.48); c.y = H * (0.58 + Math.random() * 0.26); c.life = 0; }
      ctx.fillStyle = 'rgba(206,236,255,' + (Math.sin(c.life * Math.PI) * 0.62).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
    }
  }

  fabPlanet.style.transform = 'translate3d(' + ((curX - 0.5) * 7).toFixed(1) + 'px, ' + ((curY - 0.5) * 7).toFixed(1) + 'px, 0)';

  // Анимация 3 космических интерлюдий (только когда в зоне видимости!)
  for (let k = 0; k < interludeSystems.length; k++) {
    const s = interludeSystems[k];
    const rect = s.el.getBoundingClientRect();
    if (rect.bottom < -120 || rect.top > viewH + 120) continue;

    // Прогресс прокрутки от -1 до +1 для живого scroll-parallax (как Igloo / Lusion)
    const prog = ((rect.top + rect.height * 0.5) - viewH * 0.5) / viewH;
    if (s.bgWrap) {
      s.bgWrap.style.transform = 'translate3d(' + ((curX - 0.5) * -14).toFixed(1) + 'px, ' + (prog * -28).toFixed(1) + 'px, 0)';
    }
    for (let j = 0; j < s.objs.length; j++) {
      const o = s.objs[j];
      const sp = parseFloat(o.dataset.scroll || '40');
      const dp = parseFloat(o.dataset.depth || '1');
      const ox = (curX - 0.5) * -28 * dp;
      const oy = prog * -sp + (curY - 0.5) * -18 * dp;
      o.style.transform = 'translate3d(' + ox.toFixed(1) + 'px, ' + oy.toFixed(1) + 'px, 0)';
    }

    const c2 = s.c2;
    c2.clearRect(0, 0, s.w, s.h);
    const cx = s.w * 0.5, cy = s.h * 0.5;
    for (let i = 0; i < s.pts.length; i++) {
      const pt = s.pts[i];
      let px, py;
      if (s.mode === 'orbit') {
        pt.ang += pt.angVel;
        px = cx + Math.cos(pt.ang) * pt.rad;
        py = cy + Math.sin(pt.ang) * pt.rad * 0.48;
      } else {
        pt.x += pt.vx; pt.y += pt.vy;
        if (pt.x > s.w + 8) pt.x = -8;
        if (pt.x < -8) pt.x = s.w + 8;
        if (pt.y > s.h + 8) pt.y = -8;
        if (pt.y < -8) pt.y = s.h + 8;
        px = pt.x + (curX - 0.5) * -12;
        py = pt.y + (curY - 0.5) * -8;
      }
      const a = Math.min(1, pt.baseA * (0.55 + 0.45 * Math.sin(frame * pt.speed + pt.phase)));
      c2.fillStyle = 'rgba(208, 236, 255, ' + a.toFixed(3) + ')';
      c2.beginPath(); c2.arc(px, py, pt.r, 0, Math.PI * 2); c2.fill();
    }
    // Падающие звёзды в лунной и млечной сценах
    if (s.mode !== 'orbit' && frame % 165 === 45 && s.shoots.length < 2) {
      s.shoots.push({ x: s.w * (0.2 + Math.random() * 0.7), y: s.h * (0.08 + Math.random() * 0.25), vx: -6.5 - Math.random() * 3.5, vy: 2.0 + Math.random() * 1.5, life: 1.0 });
    }
    for (let i = s.shoots.length - 1; i >= 0; i--) {
      const sh = s.shoots[i];
      sh.x += sh.vx; sh.y += sh.vy; sh.life -= 0.02;
      if (sh.life <= 0) { s.shoots.splice(i, 1); continue; }
      const g = c2.createLinearGradient(sh.x, sh.y, sh.x - sh.vx * 13, sh.y - sh.vy * 13);
      g.addColorStop(0, 'rgba(244,251,255,' + (sh.life * 0.9).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(146,204,250,0)');
      c2.strokeStyle = g; c2.lineWidth = 1.6;
      c2.beginPath(); c2.moveTo(sh.x, sh.y); c2.lineTo(sh.x - sh.vx * 13, sh.y - sh.vy * 13); c2.stroke();
    }
  }

  requestAnimationFrame(tickMotion);
}
window.addEventListener('resize', () => { initSky(); resizeInterludes(); });
initSky();
resizeInterludes();
tickMotion();

// ================= 3. SCROLL REVEAL + CURSOR SPOTLIGHT + 3D TILT =================
const revObs = new IntersectionObserver((entries) => {
  entries.forEach(en => { if (en.isIntersecting) en.target.classList.add('is-visible'); });
}, { threshold: 0.08 });
document.querySelectorAll('.reveal-el').forEach(el => revObs.observe(el));

document.querySelectorAll('.section-cosmic').forEach(sec => {
  sec.addEventListener('mousemove', (e) => {
    const r = sec.getBoundingClientRect();
    sec.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px');
    sec.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
  }, { passive: true });
});

document.querySelectorAll('.tilt-card').forEach(card => {
  card.addEventListener('mousemove', (e) => {
    const r = card.getBoundingClientRect();
    const rx = (((e.clientY - r.top) / r.height) - 0.5) * -7;
    const ry = (((e.clientX - r.left) / r.width) - 0.5) * 7;
    card.style.transform = 'perspective(900px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) translateY(-4px)';
  });
  card.addEventListener('mouseleave', () => { card.style.transform = ''; });
});

// ================= 4. УНИВЕРСАЛЬНЫЕ ПЕРЕКЛЮЧАТЕЛИ КОНЦЕПЦИЙ И 3 ФОНОВ =================
document.querySelectorAll('[data-sw-target]').forEach(sw => {
  const target = document.getElementById(sw.dataset.swTarget);
  const btns = Array.from(sw.querySelectorAll('.var-btn'));
  btns.forEach(btn => btn.addEventListener('click', () => {
    if (target) target.dataset.v = btn.dataset.pick;
    btns.forEach(b => b.classList.toggle('is-active', b === btn));
  }));
});

document.querySelectorAll('[data-bg-target]').forEach(sw => {
  const target = document.getElementById(sw.dataset.bgTarget);
  const btns = Array.from(sw.querySelectorAll('.bg-btn'));
  btns.forEach(btn => btn.addEventListener('click', () => {
    if (target) target.dataset.bg = btn.dataset.pick;
    btns.forEach(b => b.classList.toggle('is-active', b === btn));
  }));
});

// ================= 5. БЛОК ЗОНЫ (СОФИТ НА МЕСТЕ + КИНОЛЕНТА + ЦЕНА ПРАВЕЕ НАЗВАНИЯ) =================
const ZONES_INFO = {
  default:  { img: 'assets/photos_clean/reception_cs.jpg',     title: 'Cyber Space на Героев, 31',  price: 'От 140 р в час', spec: '32 игровых ПК на RTX 3090 и 4090, два буткемпа VIP, приватный зал Prime, консоли PS5 и кальянный бар 24/7' },
  standard: { img: 'assets/photos_clean/hall_stars_center.jpg',title: 'Общий зал 20 ПК',             price: 'От 140 р в час', spec: 'RTX 3090 24 ГБ, Core i7-10700F, 32 ГБ DDR4, экраны ASUS TUF 27" 165 Гц, новые механики и кресла Cougar' },
  vip:      { img: 'assets/photos_clean/hall_row_wide.jpg',    title: 'Буткемп VIP (2 зала по 5 ПК)',price: 'От 250 р в час', spec: 'Две закрытые комнаты по 5 ПК, RTX 3090 24 ГБ, мониторы 280 Гц, клавиатуры MCHOSE G75 Pro и Logitech G PRO X' },
  prime:    { img: 'assets/photos_clean/zone_prime_wide.jpg',  title: 'Комната Prime',               price: '1 500 р в час',  spec: 'Приватный зал целиком: 2 ПК на RTX 4090 и 280 Гц, PlayStation 5, плазма 50", диван и своя акустика' },
  ps5:      { img: 'assets/photos_clean/zone_ps5_wide.jpg',    title: 'Приставки PS5',               price: 'От 400 р в час', spec: 'Две диванные зоны с PS5, Xbox, EA FC 26, UFC 5, Mortal Kombat 1. Дополнительный геймпад 250 р на всю игру' },
  lounge:   { img: 'assets/photos_clean/hookah_bar.jpg',       title: 'Лаундж и бар',                price: 'Кальян 1 500 р', spec: 'Кальяны на Black Burn, Darkside, MustHave и Duft, горячие бургеры и завтраки прямо к ПК, бесплатный чай' }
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
  const focus = hoveredZone || activeZone;
  planStage.classList.toggle('has-focus', Boolean(focus));
  litRooms.forEach(el => el.classList.toggle('is-lit', el.dataset.lit === focus));
  badges.forEach(b => b.classList.toggle('is-shown', b.dataset.badge === focus));
  dockCards.forEach(c => c.classList.toggle('is-lit', c.dataset.zoneCard === focus));
  const d = ZONES_INFO[focus || 'default'];
  if (zoneHeroImg.getAttribute('src') !== d.img) zoneHeroImg.setAttribute('src', d.img);
  zoneHeroPrice.textContent = d.price;
  zoneHeroTitle.textContent = d.title;
  zoneHeroSpec.textContent = d.spec;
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

// ================= 6. ЖЕЛЕЗО (5 ОТДЕЛЬНЫХ ЧЁТКИХ ФОТО ДЛЯ КАЖДОЙ КОМПЛЕКТУЮЩЕЙ) =================
const HW_PHOTOS = {
  gpu: 'assets/photos_clean/pc_rtx_blue.jpg',
  mon: 'assets/photos_clean/hw_monitor.jpg',
  kb:  'assets/photos_clean/hw_peripherals.jpg',
  hs:  'assets/photos_clean/hw_headset.jpg',
  ch:  'assets/photos_clean/hw_chair.jpg'
};
const HW_TIERS = {
  standard: {
    label: 'Общий зал (20 ПК)',
    gpu: { title: 'NVIDIA RTX 3090 24 ГБ', desc: 'Intel Core i7-10700F и 32 ГБ DDR4 Kingston Fury. Высокий стабильный FPS в CS2, Valorant, Dota 2 и новинках.' },
    mon: { title: 'ASUS TUF Gaming 27" 165 Гц', desc: 'Быстрая игровая IPS-матрица с точным откликом и сочной картинкой на каждом из 20 мест зала.' },
    kb:  { title: 'Новые механики + Logitech G102', desc: 'Полностью обновили парк механических клавиатур в феврале 2026 года, в паре с проверенными мышами.' },
    hs:  { title: 'Гарнитура Redragon Zeus', desc: 'Чистое позиционирование шагов в шутерах и чёткий микрофон для командной связи.' },
    ch:  { title: 'Кресла Cougar + бесплатный чай', desc: 'Удобная эргономичная посадка на 4 рядах по 5 ПК, бесплатный чай и питьевая вода в зале.' }
  },
  vip: {
    label: 'Буткемп VIP (2 зала по 5 ПК)',
    gpu: { title: 'NVIDIA RTX 3090 24 ГБ', desc: 'Мощные сборки на Core i7-10700F и 32 ГБ DDR4 Kingston Fury в изолированной командной комнате.' },
    mon: { title: 'ASUS TUF Gaming 27" 280 Гц', desc: 'Киберспортивная герцовка 280 Гц - максимальная плавность прицеливания на турнирном уровне.' },
    kb:  { title: 'Механика MCHOSE G75 Pro', desc: 'Точная кастомная 75% механика с мягким ходом клавиш и быстрым откликом для праков и фейсита.' },
    hs:  { title: 'Наушники Logitech G PRO X', desc: 'Турнирный стандарт киберспорта: плотная шумоизоляция и чёткий микрофон.' },
    ch:  { title: 'Закрытая комната на 5 человек', desc: 'Два изолированных буткемпа с креслами Cougar - играете своей пятёркой без лишнего шума.' }
  },
  prime: {
    label: 'Комната Prime (приват)',
    gpu: { title: 'NVIDIA RTX 4090', desc: 'Два флагманских компьютера на RTX 4090, Core i7-10700F и 32 ГБ DDR4 внутри приватного зала.' },
    mon: { title: 'ASUS TUF 27" 280 Гц + плазма 50"', desc: 'Два киберспортивных монитора 280 Гц и огромная плазма 50" с PlayStation 5 в одной комнате.' },
    kb:  { title: 'Механика MCHOSE G75 Pro', desc: 'Топовая кастомная механика и лёгкие игровые мыши на обоих флагманских станциях Prime.' },
    hs:  { title: 'Logitech G PRO X + своя акустика', desc: 'Киберспортивные гарнитуры для игры и отдельная аудиосистема для отдыха компании.' },
    ch:  { title: 'Приватный зал с диваном и PS5', desc: 'Вся комната в вашем распоряжении за 1 500 р в час - играйте на RTX 4090 и отдыхайте на диване.' }
  }
};
let curHwTier = 'vip', curHwPart = 'gpu';
function syncHw() {
  const tier = HW_TIERS[curHwTier];
  const part = tier[curHwPart];
  const img = HW_PHOTOS[curHwPart];
  document.querySelectorAll('.hw-tier-btn').forEach(b => b.classList.toggle('is-active', b.dataset.tier === curHwTier));
  document.querySelectorAll('[data-hw-part]').forEach(el => el.classList.toggle('is-active', el.dataset.hwPart === curHwPart));

  // V1 (Полосы + огромное фото)
  document.getElementById('hwV1Img').setAttribute('src', img);
  document.getElementById('hwV1Kicker').textContent = tier.label;
  document.getElementById('hwV1Title').textContent = part.title;
  document.getElementById('hwV1Desc').textContent = part.desc;
  document.getElementById('hwRowGpu').textContent = tier.gpu.title;
  document.getElementById('hwRowMon').textContent = tier.mon.title;
  document.getElementById('hwRowKb').textContent = tier.kb.title;
  document.getElementById('hwRowHs').textContent = tier.hs.title;
  document.getElementById('hwRowCh').textContent = tier.ch.title;

  // V2 (Витрина Monterey + 5 фото снизу)
  document.getElementById('hwV2Img').setAttribute('src', img);
  document.getElementById('hwV2Kicker').textContent = tier.label;
  document.getElementById('hwV2Title').textContent = part.title;
  document.getElementById('hwV2Desc').textContent = part.desc;

  // V3 (Сетка 2+3 сразу всех 5 комплектующих)
  ['gpu','mon','kb','hs','ch'].forEach(k => {
    document.getElementById('hwV3T_' + k).textContent = tier[k].title;
    document.getElementById('hwV3D_' + k).textContent = tier[k].desc;
  });
}
document.querySelectorAll('.hw-tier-btn').forEach(b => b.addEventListener('click', () => { curHwTier = b.dataset.tier; syncHw(); }));
document.querySelectorAll('[data-hw-part]').forEach(el => {
  el.addEventListener('mouseenter', () => { curHwPart = el.dataset.hwPart; syncHw(); });
  el.addEventListener('click', () => { curHwPart = el.dataset.hwPart; syncHw(); });
});
syncHw();

// ================= 7. ЦЕНЫ (3 НОВЫХ РЕШЕНИЯ MONTEREY + ПЕРЕКЛЮЧАТЕЛЬ БУДНИ/ВЫХОДНЫЕ) =================
const PR_ZONES_V2 = {
  standard: {
    img: 'assets/photos_clean/hall_stars_center.jpg',
    title: 'Общий зал 20 ПК',
    rows: [
      ['1 час', '140 р', '180 р'],
      ['3 часа Трипл Килл', '350 р', '450 р'],
      ['5 часов Эйс', '550 р', '700 р'],
      ['12 часов Ультра килл', '1 150 р', '1 500 р'],
      ['Утро (08:00-13:00)', '250 р', '300 р'],
      ['День (13:00-18:00)', '500 р', '650 р'],
      ['Ночь (22:00-08:00)', '950 р', '1 200 р']
    ]
  },
  vip: {
    img: 'assets/photos_clean/hall_row_wide.jpg',
    title: 'Буткемп VIP (5 ПК)',
    rows: [
      ['1 час', '250 р', '300 р'],
      ['3 часа', '650 р', '800 р'],
      ['5 часов', '950 р', '1 200 р'],
      ['12 часов', '1 550 р', '2 000 р'],
      ['Утро (08:00-13:00)', '650 р', '800 р'],
      ['День (13:00-18:00)', '850 р', '1 100 р'],
      ['Ночь (22:00-08:00)', '1 550 р', '1 700 р']
    ]
  },
  prime: {
    img: 'assets/photos_clean/zone_prime_wide.jpg',
    title: 'Комната Prime (весь зал)',
    rows: [
      ['1 час (вся комната)', '1 500 р', '1 500 р'],
      ['3 часа (вся комната)', '4 500 р', '4 500 р'],
      ['5 часов (вся комната)', '7 500 р', '7 500 р'],
      ['2 ПК RTX 4090 + 280 Гц', 'Включено', 'Включено'],
      ['PlayStation 5 + ТВ 50"', 'Включено', 'Включено'],
      ['Кальян в комнату', '1 500 р', '1 500 р']
    ]
  }
};
const PR_TL = {
  h1:    { std: ['140 р','180 р'],     vip: ['250 р','300 р'],     prime: ['1 500 р','1 500 р'], ps5: ['400 р','550 р'],     note: 'Почасовой старт без ограничений' },
  h3:    { std: ['350 р','450 р'],     vip: ['650 р','800 р'],     prime: ['4 500 р','4 500 р'], ps5: ['1 200 р','1 650 р'], note: 'Вечерний пакет «Трипл Килл» на 3 часа' },
  h5:    { std: ['550 р','700 р'],     vip: ['950 р','1 200 р'],   prime: ['7 500 р','7 500 р'], ps5: ['2 000 р','2 750 р'], note: 'Пакет «Эйс» на 5 часов игры' },
  h12:   { std: ['1 150 р','1 500 р'], vip: ['1 550 р','2 000 р'], prime: ['1 500 р/ч','1 500 р/ч'], ps5: ['400 р/ч','550 р/ч'], note: 'Марафон «Ультра килл» на 12 часов' },
  morn:  { std: ['250 р','300 р'],     vip: ['650 р','800 р'],     prime: ['1 500 р/ч','1 500 р/ч'], ps5: ['400 р/ч','550 р/ч'], note: '5 утренних часов 08:00-13:00' },
  day:   { std: ['500 р','650 р'],     vip: ['850 р','1 100 р'],   prime: ['1 500 р/ч','1 500 р/ч'], ps5: ['400 р/ч','550 р/ч'], note: '5 дневных часов 13:00-18:00' },
  night: { std: ['950 р','1 200 р'],   vip: ['1 550 р','1 700 р'], prime: ['1 500 р/ч','1 500 р/ч'], ps5: ['400 р/ч','550 р/ч'], note: '10 часов ночной игры 22:00-08:00' }
};

let curDay = 'weekday', curPrV2 = 'standard', curTl = 'h3';
function syncPrices() {
  const isWe = curDay === 'weekend';
  const idx = isWe ? 1 : 0;
  document.querySelectorAll('[data-day]').forEach(b => b.classList.toggle('is-active', b.dataset.day === curDay));
  document.querySelectorAll('[data-wd]').forEach(el => { el.textContent = isWe ? el.dataset.we : el.dataset.wd; });

  // V2 (Разворот Monterey 1+2)
  document.querySelectorAll('[data-prv2]').forEach(b => b.classList.toggle('is-active', b.dataset.prv2 === curPrV2));
  const z2 = PR_ZONES_V2[curPrV2];
  document.getElementById('prV2Img').setAttribute('src', z2.img);
  document.getElementById('prV2Title').textContent = z2.title;
  document.getElementById('prV2Rows').innerHTML = z2.rows.map(r =>
    '<div class="pr-m-row"><span>' + r[0] + '</span><strong>' + (isWe ? r[2] : r[1]) + '</strong></div>'
  ).join('');

  // V3 (Космический таймлайн)
  document.querySelectorAll('[data-tl]').forEach(b => b.classList.toggle('is-active', b.dataset.tl === curTl));
  const tl = PR_TL[curTl];
  document.getElementById('tlStd').textContent = tl.std[idx];
  document.getElementById('tlVip').textContent = tl.vip[idx];
  document.getElementById('tlPrime').textContent = tl.prime[idx];
  document.getElementById('tlPs5').textContent = tl.ps5[idx];
  document.querySelectorAll('.tl-note').forEach(el => { el.textContent = tl.note; });
}
document.querySelectorAll('[data-day]').forEach(b => b.addEventListener('click', () => { curDay = b.dataset.day; syncPrices(); }));
document.querySelectorAll('[data-prv2]').forEach(b => b.addEventListener('click', () => { curPrV2 = b.dataset.prv2; syncPrices(); }));
document.querySelectorAll('[data-tl]').forEach(b => {
  b.addEventListener('mouseenter', () => { curTl = b.dataset.tl; syncPrices(); });
  b.addEventListener('click', () => { curTl = b.dataset.tl; syncPrices(); });
});
syncPrices();
