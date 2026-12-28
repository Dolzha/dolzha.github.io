// ================= 1. КОСМОС И ПАРАЛЛАКС =================
const heroStage = document.getElementById('top');
const islandStage = document.getElementById('islandStage');
const planetNodes = Array.from(document.querySelectorAll('.space-planet'));
const fabPlanet = document.getElementById('fabPlanet');
let mouseX = 0.5, mouseY = 0.5, curX = 0.5, curY = 0.5;
window.addEventListener('mousemove', (e) => {
  mouseX = e.clientX / window.innerWidth;
  mouseY = e.clientY / window.innerHeight;
});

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
  W = heroStage.clientWidth;
  H = heroStage.clientHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  measurePlanetZones();

  stars = [];
  const minDist = 28;
  for (let attempt = 0; attempt < 5500 && stars.length < 280; attempt++) {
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
  for (let i = 0; i < 26; i++) {
    energySparks.push({
      x: W * (0.26 + Math.random() * 0.48),
      y: H * (0.48 + Math.random() * 0.38),
      vy: -0.22 - Math.random() * 0.34,
      vx: (Math.random() - 0.5) * 0.18,
      r: 1.0 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      life: Math.random()
    });
  }
}

function spawnMeteor() {
  meteors.push({
    x: W * (0.22 + Math.random() * 0.72),
    y: H * (0.04 + Math.random() * 0.25),
    vx: -7.4 - Math.random() * 4.0,
    vy: 2.5 + Math.random() * 2.0,
    life: 1.0
  });
}

let frame = 0;
function renderSky() {
  frame++;
  curX += (mouseX - curX) * 0.04;
  curY += (mouseY - curY) * 0.04;

  islandStage.style.transform = 'translate3d(calc(-50% + ' + ((curX - 0.5) * -16).toFixed(1) + 'px), ' + ((curY - 0.5) * -9).toFixed(1) + 'px, 0)';
  for (let i = 0; i < planetNodes.length; i++) {
    const p = planetNodes[i];
    const dep = parseFloat(p.dataset.depth || '0.8');
    p.style.transform = 'translate3d(' + ((curX - 0.5) * -14 * dep).toFixed(1) + 'px, ' + ((curY - 0.5) * -10 * dep).toFixed(1) + 'px, 0)';
  }
  fabPlanet.style.transform = 'translate3d(' + ((curX - 0.5) * 8).toFixed(1) + 'px, ' + ((curY - 0.5) * 8).toFixed(1) + 'px, 0)';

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
    if (c.life >= 1 || c.y < H * 0.28) {
      c.x = W * (0.26 + Math.random() * 0.48); c.y = H * (0.58 + Math.random() * 0.26); c.life = 0;
    }
    ctx.fillStyle = 'rgba(206,236,255,' + (Math.sin(c.life * Math.PI) * 0.62).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
  }
  requestAnimationFrame(renderSky);
}
window.addEventListener('resize', initSky);
initSky();
renderSky();

// ================= УНИВЕРСАЛЬНЫЙ ПЕРЕКЛЮЧАТЕЛЬ КОНЦЕПЦИЙ 1 / 2 / 3 =================
document.querySelectorAll('[data-sw-target]').forEach(sw => {
  const target = document.getElementById(sw.dataset.swTarget);
  const btns = Array.from(sw.querySelectorAll('.var-btn'));
  btns.forEach(btn => {
    btn.addEventListener('click', () => {
      if (target) target.dataset.v = btn.dataset.pick;
      btns.forEach(b => b.classList.toggle('is-active', b === btn));
    });
  });
});

// ================= 2. БЛОК ЗОНЫ: СОФИТ НА МЕСТЕ + ОГРОМНАЯ ПРАВАЯ КАРТОЧКА + 3 НИЖНИХ РЯДА =================
const ZONES_INFO = {
  default: {
    img: 'assets/photos_clean/reception_cs.jpg',
    title: 'Cyber Space на Героев, 31',
    price: 'От 140 р в час',
    spec: '32 игровых ПК на RTX 3090 и 4090, два буткемпа VIP, приватный зал Prime, консоли PS5 и кальянный бар 24/7'
  },
  standard: {
    img: 'assets/photos_clean/hall_stars_center.jpg',
    title: 'Общий зал 20 ПК',
    price: 'От 140 р в час',
    spec: 'RTX 3090 24 ГБ, Core i7-10700F, 32 ГБ DDR4, экраны ASUS TUF 27" 165 Гц, новые механики и кресла Cougar'
  },
  vip: {
    img: 'assets/photos_clean/hall_row_wide.jpg',
    title: 'Буткемп VIP (2 зала по 5 ПК)',
    price: 'От 250 р в час',
    spec: 'Две закрытые комнаты по 5 ПК, RTX 3090 24 ГБ, мониторы 280 Гц, клавиатуры MCHOSE G75 Pro и Logitech G PRO X'
  },
  prime: {
    img: 'assets/photos_clean/zone_prime_wide.jpg',
    title: 'Комната Prime',
    price: '1 500 р в час',
    spec: 'Приватный зал целиком: 2 ПК на RTX 4090 и 280 Гц, PlayStation 5, плазма 50", диван и своя акустика'
  },
  ps5: {
    img: 'assets/photos_clean/zone_ps5_wide.jpg',
    title: 'Приставки PS5',
    price: 'От 400 р в час',
    spec: 'Две диванные зоны с PS5, Xbox, EA FC 26, UFC 5, Mortal Kombat 1. Дополнительный геймпад 250 р на всю игру'
  },
  lounge: {
    img: 'assets/photos_clean/hookah_bar.jpg',
    title: 'Лаундж и бар',
    price: 'Кальян 1 500 р',
    spec: 'Кальяны на Black Burn, Darkside, MustHave и Duft, горячие бургеры и завтраки прямо к ПК, бесплатный чай'
  }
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

// ================= 3. ЖЕЛЕЗО: РЕНТГЕН + ОРБИТА + КИНЕТИЧЕСКИЕ ПОЛОСЫ =================
const HW_TIERS = {
  standard: {
    label: 'Общий зал (20 ПК)',
    gpu: { title: 'NVIDIA RTX 3090 24 ГБ', desc: 'Стабильный высокий FPS в CS2, Valorant, Dota 2 и новинках в связке с Intel Core i7-10700F и 32 ГБ DDR4 Kingston Fury.', img: 'assets/photos_clean/pc_rtx_blue.jpg' },
    mon: { title: 'ASUS TUF Gaming 27" 165 Гц', desc: 'Быстрая игровая IPS-матрица с минимальным откликом для чёткой картинки в динамичных шутерах.', img: 'assets/photos_clean/gamer_cs2_wide.jpg' },
    kb:  { title: 'Новые механические клавиатуры', desc: 'Полностью обновили парк клавиатур в феврале 2026 года, в паре с проверенными мышами Logitech G102.', img: 'assets/photos_clean/seat12_closeup.jpg' },
    hs:  { title: 'Гарнитура Redragon Zeus', desc: 'Объёмный звук для точного позиционирования шагов и чистый микрофон для командной связи.', img: 'assets/photos_clean/gamer_cs2_wide.jpg' },
    ch:  { title: 'Кресла Cougar + бесплатный чай', desc: 'Эргономичная посадка для долгих ночных каток, бесплатная питьевая вода и чай прямо в зале.', img: 'assets/photos_clean/hall_stars_center.jpg' }
  },
  vip: {
    label: 'Буткемп VIP (2 зала по 5 ПК)',
    gpu: { title: 'NVIDIA RTX 3090 24 ГБ', desc: 'Флагманская производительность на Core i7-10700F и 32 ГБ DDR4 Kingston Fury в изолированной командной комнате.', img: 'assets/photos_clean/pc_rtx_blue.jpg' },
    mon: { title: 'ASUS TUF Gaming 27" 280 Гц', desc: 'Киберспортивная герцовка 280 Гц - максимальная плавность прицеливания на турнирном уровне.', img: 'assets/photos_clean/hall_row_wide.jpg' },
    kb:  { title: 'Механика MCHOSE G75 Pro', desc: 'Точная кастомная механика с мягким ходом клавиш, идеально подходит для праков и фейсита.', img: 'assets/photos_clean/seat12_closeup.jpg' },
    hs:  { title: 'Наушники Logitech G PRO X', desc: 'Турнирный стандарт киберспорта: шумоизоляция и чёткий микрофон Blue VO!CE.', img: 'assets/photos_clean/gamer_cs2_wide.jpg' },
    ch:  { title: 'Закрытая комната на 5 человек', desc: 'Два отдельных буткемпа с креслами Cougar - играете своей пятёркой без лишнего шума.', img: 'assets/photos_clean/vip_corridor.jpg' }
  },
  prime: {
    label: 'Комната Prime (приват)',
    gpu: { title: 'NVIDIA RTX 4090', desc: 'Два флагманских компьютера на RTX 4090, Core i7-10700F и 32 ГБ DDR4 Kingston Fury внутри приватной комнаты.', img: 'assets/photos_clean/zone_prime_wide.jpg' },
    mon: { title: 'ASUS TUF Gaming 27" 280 Гц + ТВ 50"', desc: 'Два киберспортивных монитора 280 Гц и огромная плазма 50" с PlayStation 5 в одной комнате.', img: 'assets/photos_clean/zone_prime_wide.jpg' },
    kb:  { title: 'Механика MCHOSE G75 Pro', desc: 'Топовая игровая периферия на каждом из двух флагманских мест комнаты Prime.', img: 'assets/photos_clean/seat12_closeup.jpg' },
    hs:  { title: 'Logitech G PRO X + своя акустика', desc: 'Киберспортивные гарнитуры для игры и отдельная аудиосистема для отдыха компании на диване.', img: 'assets/photos_clean/zone_prime_wide.jpg' },
    ch:  { title: 'Приватный зал с диваном и PS5', desc: 'Вся комната в вашем распоряжении за 1 500 р в час - можно играть на ПК и отдыхать на диване.', img: 'assets/photos_clean/zone_prime_wide.jpg' }
  }
};

let curHwTier = 'vip', curHwPart = 'gpu';
function syncHw() {
  const tier = HW_TIERS[curHwTier];
  const part = tier[curHwPart];
  document.querySelectorAll('.hw-tier-btn').forEach(b => b.classList.toggle('is-active', b.dataset.tier === curHwTier));
  document.querySelectorAll('[data-hw-part]').forEach(el => el.classList.toggle('is-active', el.dataset.hwPart === curHwPart));

  document.getElementById('xrayKicker').textContent = tier.label;
  document.getElementById('xrayTitle').textContent = part.title;
  document.getElementById('xrayDesc').textContent = part.desc;

  document.getElementById('orbImg').setAttribute('src', part.img);
  document.getElementById('orbKicker').textContent = tier.label;
  document.getElementById('orbTitle').textContent = part.title;
  document.getElementById('orbDesc').textContent = part.desc;

  document.getElementById('kinImg').setAttribute('src', part.img);
  document.getElementById('kinGpu').textContent = tier.gpu.title;
  document.getElementById('kinMon').textContent = tier.mon.title;
  document.getElementById('kinKb').textContent = tier.kb.title;
  document.getElementById('kinHs').textContent = tier.hs.title;
  document.getElementById('kinCh').textContent = tier.ch.title;
}
document.querySelectorAll('.hw-tier-btn').forEach(b => b.addEventListener('click', () => { curHwTier = b.dataset.tier; syncHw(); }));
document.querySelectorAll('[data-hw-part]').forEach(el => {
  el.addEventListener('mouseenter', () => { curHwPart = el.dataset.hwPart; syncHw(); });
  el.addEventListener('click', () => { curHwPart = el.dataset.hwPart; syncHw(); });
});
syncHw();

// ================= 4. ЦЕНЫ: КАЛЬКУЛЯТОР + ТАБЛО + СЛОИ =================
const PR_MATRIX = {
  standard: {
    label: 'Общий зал 20 ПК',
    packs: {
      h1:    { name: '1 час',               wd: '140 р',   we: '180 р',   note: 'Базовый часовой тариф, RTX 3090 и 165 Гц' },
      h3:    { name: '3 часа Трипл Килл',   wd: '350 р',   we: '450 р',   note: 'Выгода на вечернюю сессию (117-150 р/час)' },
      h5:    { name: '5 часов Эйс',         wd: '550 р',   we: '700 р',   note: 'Пакет на полноценную катку (110-140 р/час)' },
      h12:   { name: '12 часов Ультра килл',wd: '1 150 р', we: '1 500 р', note: 'Максимум времени за компьютером' },
      morn:  { name: 'Утро (08:00-13:00)',  wd: '250 р',   we: '300 р',   note: '5 утренних часов по самой низкой цене' },
      day:   { name: 'День (13:00-18:00)',  wd: '500 р',   we: '650 р',   note: '5 дневных часов в общем зале' },
      night: { name: 'Ночь (22:00-08:00)',  wd: '950 р',   we: '1 200 р', note: '10 часов ночной игры с бесплатным чаем' }
    }
  },
  vip: {
    label: 'Буткемп VIP (5 ПК)',
    packs: {
      h1:    { name: '1 час',               wd: '250 р',   we: '300 р',   note: 'Закрытая комната, 280 Гц и Logitech G PRO X' },
      h3:    { name: '3 часа',              wd: '650 р',   we: '800 р',   note: 'Командный пакет на 3 часа в тишине' },
      h5:    { name: '5 часов',             wd: '950 р',   we: '1 200 р', note: '5 часов на турнирных экранах 280 Гц' },
      h12:   { name: '12 часов',            wd: '1 550 р', we: '2 000 р', note: 'Полдня командных тренировок в VIP' },
      morn:  { name: 'Утро (08:00-13:00)',  wd: '650 р',   we: '800 р',   note: '5 утренних часов в закрытом буткемпе' },
      day:   { name: 'День (13:00-18:00)',  wd: '850 р',   we: '1 100 р', note: '5 дневных часов в VIP-комнате' },
      night: { name: 'Ночь (22:00-08:00)',  wd: '1 550 р', we: '1 700 р', note: '10 часов ночной катки в закрытом зале' }
    }
  },
  prime: {
    label: 'Комната Prime (весь зал)',
    packs: {
      h1:    { name: '1 час (вся комната)', wd: '1 500 р', we: '1 500 р', note: '2 ПК на RTX 4090, PS5, ТВ 50", диван и акустика' },
      h3:    { name: '3 часа (вся комната)',wd: '4 500 р', we: '4 500 р', note: 'Приватный зал для компании на 3 часа' },
      h5:    { name: '5 часов (вся комната)',wd:'7 500 р', we: '7 500 р', note: 'Приватный зал на весь вечер' },
      h12:   { name: 'Почасовая бронь',     wd: '1 500 р', we: '1 500 р', note: 'Оплата за всю комнату целиком, без доплат за гостей' },
      morn:  { name: '1 час утром',         wd: '1 500 р', we: '1 500 р', note: 'Единый тариф круглосуточно 24/7' },
      day:   { name: '1 час днём',          wd: '1 500 р', we: '1 500 р', note: 'Единый тариф круглосуточно 24/7' },
      night: { name: '1 час ночью',         wd: '1 500 р', we: '1 500 р', note: 'Единый тариф круглосуточно 24/7' }
    }
  },
  ps5: {
    label: 'Приставки PS5 / Xbox',
    packs: {
      h1:    { name: '1 час',               wd: '400 р',   we: '550 р',   note: 'Диванная зона с большим ТВ. Доп. геймпад 250 р' },
      h3:    { name: '3 часа',              wd: '1 200 р', we: '1 650 р', note: 'EA FC 26, UFC 5, Mortal Kombat 1, NHL 25' },
      h5:    { name: '5 часов',             wd: '2 000 р', we: '2 750 р', note: 'Большой игровой вечер компанией на диванах' },
      h12:   { name: 'Почасовая бронь',     wd: '400 р',   we: '550 р',   note: 'Дополнительный геймпад 250 р на всю игру' },
      morn:  { name: '1 час утром',         wd: '400 р',   we: '550 р',   note: 'Работаем круглосуточно 24/7' },
      day:   { name: '1 час днём',          wd: '400 р',   we: '550 р',   note: 'Работаем круглосуточно 24/7' },
      night: { name: '1 час ночью',         wd: '400 р',   we: '550 р',   note: 'Кальян можно заказать прямо к дивану (1 500 р)' }
    }
  }
};

let curDay = 'weekday', curPrZone = 'standard', curPrPack = 'h3';
function syncPrices() {
  const isWe = curDay === 'weekend';
  document.querySelectorAll('[data-day]').forEach(b => b.classList.toggle('is-active', b.dataset.day === curDay));
  document.querySelectorAll('[data-pr-zone]').forEach(b => b.classList.toggle('is-active', b.dataset.prZone === curPrZone));
  document.querySelectorAll('[data-pr-pack]').forEach(b => b.classList.toggle('is-active', b.dataset.prPack === curPrPack));

  const z = PR_MATRIX[curPrZone];
  const p = z.packs[curPrPack];
  document.getElementById('prOrbZone').textContent = z.label + ' - ' + (isWe ? 'Пт-Вс' : 'Пн-Чт');
  document.getElementById('prOrbNum').textContent = isWe ? p.we : p.wd;
  document.getElementById('prOrbSub').textContent = p.name + '. ' + p.note;

  document.querySelectorAll('[data-wd]').forEach(el => {
    el.textContent = isWe ? el.dataset.we : el.dataset.wd;
  });
}
document.querySelectorAll('[data-day]').forEach(b => b.addEventListener('click', () => { curDay = b.dataset.day; syncPrices(); }));
document.querySelectorAll('[data-pr-zone]').forEach(b => b.addEventListener('click', () => { curPrZone = b.dataset.prZone; syncPrices(); }));
document.querySelectorAll('[data-pr-pack]').forEach(b => {
  b.addEventListener('mouseenter', () => { curPrPack = b.dataset.prPack; syncPrices(); });
  b.addEventListener('click', () => { curPrPack = b.dataset.prPack; syncPrices(); });
});
syncPrices();

// ================= 5. ЛАУНДЖ: ПАНОРАМНЫЙ ПЕРЕКЛЮЧАТЕЛЬ 3 СЦЕН =================
const LG_SCENES = {
  hookah: { img: 'assets/photos_clean/hookah_bar.jpg', title: 'Кальянный бар - 1 500 р', desc: 'Собираем чаши на Black Burn, Darkside, MustHave, Duft, Banger, Element, Spectrum и Sebero. Можно отдохнуть у бара или взять кальян к дивану PS5.' },
  food:   { img: 'assets/photos_clean/lounge_hookah_player.jpg', title: 'Горячая кухня прямо к ПК по QR-коду', desc: 'Принесём прямо за игровой стол бургеры, бифштекс, кесадилью, английский завтрак, картофель фри или айдахо - не нужно прерывать катку.' },
  drinks: { img: 'assets/photos_clean/reception_cs.jpg', title: 'Бар и холодильник 24/7', desc: 'Всегда холодные Burn, Adrenaline Rush, Lit Energy, газировки, снэки, сэндвичи, шаверма и рамен. Чай и питьевая вода в зале бесплатные.' }
};
const lgPanoBtns = Array.from(document.querySelectorAll('[data-lg-scene]'));
lgPanoBtns.forEach(btn => {
  const apply = () => {
    const d = LG_SCENES[btn.dataset.lgScene];
    lgPanoBtns.forEach(b => b.classList.toggle('is-active', b === btn));
    document.getElementById('lgPanoImg').setAttribute('src', d.img);
    document.getElementById('lgPanoTitle').textContent = d.title;
    document.getElementById('lgPanoDesc').textContent = d.desc;
  };
  btn.addEventListener('mouseenter', apply);
  btn.addEventListener('click', apply);
});

// ================= 6. АКЦИИ V3: АККОРДЕОН (0 ОТКРЫТО ЗАРАНЕЕ) =================
document.querySelectorAll('.of-acc-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const item = btn.closest('.of-acc-item');
    const wasOpen = item.classList.contains('is-open');
    document.querySelectorAll('.of-acc-item').forEach(i => i.classList.remove('is-open'));
    if (!wasOpen) item.classList.add('is-open');
  });
});
