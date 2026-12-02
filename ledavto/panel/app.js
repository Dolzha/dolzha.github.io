/* Панель управления ЛедАвто (PHP + Demo GitHub Pages).
   Вкладки: Цены и услуги, Работы До/После, Отзывы, Главный и контакты, Копии + Живой предпросмотр. */
(function () {
  var I = window.LAI || {};
  var D = null, BK = [], tab = 'srv', flt = 'all', q = '', lastWhen = '';
  var txDraft = null, txDirty = false;
  var prevMode = 'phone', prevFrame = null, prevSection = '';
  var pane = document.getElementById('pane');
  var fileInput = document.getElementById('file');
  var onFilePicked = null;

  var TABS = [
    ['srv', 'Цены', 'Цены', 'price'],
    ['wk', 'Работы', 'Работы', 'works'],
    ['rv', 'Отзывы', 'Отзывы', 'reviews'],
    ['tx', 'Тексты', 'Тексты', 'texts'],
    ['bk', 'Копии', 'Копии', 'backups']
  ];

  var LAG = window.LA_LAG || 'изменения сразу на сайте';
  var BASE = window.LA_BASE || '../';
  var SITE_URL = window.LA_SITE_URL || '../index.html';

  function $(s, r) { return (r || document).querySelector(s); }
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function imgSrc(p) {
    if (!p) return BASE + 'img/hero_b.jpg';
    if (/^(blob:|data:|https?:)/.test(p)) return p;
    if (typeof window.LA_SRC === 'function') return window.LA_SRC(p);
    return BASE + p;
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function uid(prefix) { return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  var toastTimer;
  function say(text, isErr) {
    var el = $('#toast');
    el.textContent = text;
    el.className = 'on' + (isErr ? ' err' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = ''; }, isErr ? 6000 : 2800);
  }

  /* ───── API ───── */
  function apiLoad() {
    return fetch('api.php?do=load', { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) {
        if (r.status === 401) { location.reload(); throw new Error('auth'); }
        return r.json();
      })
      .then(function (r) {
        if (!r.ok) throw new Error(r.error || 'Не удалось загрузить данные');
        D = r.data;
        BK = r.backups || [];
      });
  }

  function apiSave(nextData, note) {
    return fetch('api.php?do=save', {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'X-CSRF': window.CSRF || '' },
      body: JSON.stringify({ data: nextData, note: note || 'Правка сайта' })
    })
      .then(function (r) {
        if (r.status === 401) { location.reload(); throw new Error('auth'); }
        return r.json();
      })
      .then(function (r) {
        if (!r.ok) { say(r.error || 'Не сохранилось', true); throw new Error(r.error); }
        if (r.data) D = r.data;
        if (r.backups) BK = r.backups;
        if (r.when) lastWhen = r.when;
        say('Сохранено - ' + LAG);
        navs();
        return r;
      }, function (e) {
        if (e && e.message !== 'auth') say('Нет связи с сервером, правка не сохранилась', true);
        throw e;
      });
  }

  function apiRestore(file) {
    return fetch('api.php?do=restore', {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'X-CSRF': window.CSRF || '' },
      body: JSON.stringify({ file: file })
    })
      .then(function (r) {
        if (r.status === 401) { location.reload(); throw new Error('auth'); }
        return r.json();
      })
      .then(function (r) {
        if (!r.ok) { say(r.error || 'Не удалось восстановить', true); throw new Error(r.error); }
        D = r.data;
        BK = r.backups || [];
        lastWhen = r.when || '';
        say('Версия восстановлена - ' + LAG);
        navs();
        draw();
      });
  }

  function compressImage(file) {
    return new Promise(function (resolve) {
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(url);
        var max = 1800, w = img.naturalWidth, h = img.naturalHeight;
        if (w > max || h > max) {
          if (w >= h) { h = Math.round(h * max / w); w = max; }
          else { w = Math.round(w * max / h); h = max; }
        }
        var c = document.createElement('canvas');
        c.width = w; c.height = h;
        var ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        c.toBlob(function (blob) {
          resolve(blob || file);
        }, 'image/jpeg', 0.86);
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  }

  function uploadFile(file) {
    return compressImage(file).then(function (blob) {
      var fd = new FormData();
      fd.append('photo', blob, 'photo.jpg');
      return fetch('api.php?do=upload', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'X-CSRF': window.CSRF || '' },
        body: fd
      });
    })
      .then(function (r) {
        if (r.status === 401) { location.reload(); throw new Error('auth'); }
        return r.json();
      })
      .then(function (r) {
        if (!r.ok) { say(r.error || 'Ошибка загрузки фото', true); throw new Error(r.error); }
        return r.src;
      });
  }

  function pickPhoto(cb) {
    onFilePicked = cb;
    fileInput.value = '';
    fileInput.click();
  }
  fileInput.addEventListener('change', function () {
    var f = fileInput.files && fileInput.files[0];
    if (!f || !onFilePicked) return;
    var cb = onFilePicked;
    onFilePicked = null;
    say('Загружаю и сжимаю фото...');
    uploadFile(f).then(function (src) {
      say('Фото загружено');
      cb(src);
    }).catch(function () {});
  });

  /* ───── НАВИГАЦИЯ И HUD ───── */
  function countBadge(k) {
    if (!D) return '';
    if (k === 'srv') return '<span class="cnt">' + D.services.length + '</span>';
    if (k === 'wk') return '<span class="cnt">' + D.works.length + '</span>';
    if (k === 'rv') return '<span class="cnt">' + D.reviews.length + '</span>';
    if (k === 'bk' && BK.length) return '<span class="cnt">' + BK.length + '</span>';
    return '';
  }

  function navs() {
    $('#tabs').innerHTML = TABS.map(function (t) {
      return '<button type="button" class="tab' + (t[0] === tab ? ' on' : '') + '" data-tab="' + t[0] + '">' +
        (I[t[3]] || '') + '<span>' + t[2] + '</span>' + countBadge(t[0]) + '</button>';
    }).join('');
    $('#bnav').innerHTML = TABS.map(function (t) {
      return '<button type="button" class="' + (t[0] === tab ? 'on' : '') + '" data-tab="' + t[0] + '">' +
        (I[t[3]] || '') + '<span>' + t[1] + '</span></button>';
    }).join('');
    var pb = $('#open-prev');
    if (pb) pb.innerHTML = (I.preview || '') + '<span class="t-lbl">Предпросмотр</span>';
    var sl = $('#site-link');
    if (sl) sl.innerHTML = (I.site || '') + '<span class="t-lbl">Сайт</span>';
    var ol = $('#out-link');
    if (ol) {
      var isDemo = ol.dataset.demo === '1';
      ol.innerHTML = (isDemo ? (I.reset || '') : (I.out || '')) + '<span class="t-lbl">' + (isDemo ? 'Сбросить' : 'Выйти') + '</span>';
    }
  }

  function hudHtml() {
    var srvOn = D.services.filter(function (x) { return !x.off; }).length;
    var rowsTotal = D.services.reduce(function (a, s) { return a + (s.rows ? s.rows.length : 0); }, 0);
    var wkOn = D.works.filter(function (x) { return !x.off; }).length;
    var rvOn = D.reviews.filter(function (x) { return !x.off; }).length;
    return '<div class="hud">' +
      '<div class="kpi gl"><div class="kpi-ic">' + (I.price || '') + '</div><div><div class="kpi-v">' + srvOn + ' / ' + rowsTotal + '</div><div class="kpi-l">Карточек и строк прайса</div></div></div>' +
      '<div class="kpi gl"><div class="kpi-ic">' + (I.works || '') + '</div><div><div class="kpi-v">' + wkOn + ' пар</div><div class="kpi-l">Работ До/После на сайте</div></div></div>' +
      '<div class="kpi gl"><div class="kpi-ic">' + (I.reviews || '') + '</div><div><div class="kpi-v">' + rvOn + '</div><div class="kpi-l">Опубликовано отзывов</div></div></div>' +
      '<div class="kpi gl"><div class="kpi-ic">' + (I.backups || '') + '</div><div><div class="kpi-v">' + (lastWhen || (BK[0] ? BK[0].when.slice(11, 16) : 'Свежо')) + '</div><div class="kpi-l">Копий в истории: ' + BK.length + '</div></div></div>' +
      '</div>';
  }

  function goTab(next) {
    if (tab === 'tx' && txDirty && !confirm('На вкладке текстов есть несохранённые правки. Перейти без сохранения?')) return;
    txDraft = null; txDirty = false;
    tab = next; flt = 'all'; q = '';
    navs(); draw(); scrollTo(0, 0);
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tab]');
    if (b) { goTab(b.dataset.tab); return; }
    if (e.target.closest('#open-prev')) { openPreview(tabToSection(tab)); }
  });

  function tabToSection(t) {
    return { srv: 'ceny', wk: 'raboty', rv: 'otzyvy', tx: 'glavnaya', bk: 'glavnaya' }[t] || 'glavnaya';
  }

  function draw() {
    removeSaveBar();
    ({ srv: drawServices, wk: drawWorks, rv: drawReviews, tx: drawTexts, bk: drawBackups })[tab]();
  }

  /* ───── 1. ЦЕНЫ И УСЛУГИ ───── */
  function drawServices() {
    var all = D.services || [];
    var cntOn = all.filter(function (x) { return !x.off; }).length;
    var cntOff = all.length - cntOn;
    var list = all.filter(function (s) {
      if (flt === 'on' && s.off) return false;
      if (flt === 'off' && !s.off) return false;
      if (q) {
        var hay = (s.title + ' ' + s.desc + ' ' + (s.rows || []).map(function (r) { return r.name + ' ' + r.price; }).join(' ')).toLowerCase();
        if (hay.indexOf(q.toLowerCase()) < 0) return false;
      }
      return true;
    });

    var cards = list.map(function (s) {
      var idx = all.indexOf(s);
      var rowsHtml = (s.rows || []).map(function (r) {
        var pr = esc(r.price || '');
        if (pr && !/₽|Р|р/.test(pr)) pr += ' ₽';
        return '<div class="srv-row"><span class="rn">' + esc(r.name) + '</span><span class="rp">' + (r.from ? '<small>от</small>' : '') + pr + '</span></div>';
      }).join('');
      return '<article class="srv-card gl' + (s.off ? ' off' : '') + '">' +
        '<div class="srv-pic" data-edit-srv="' + esc(s.id) + '">' +
          '<img src="' + esc(imgSrc(s.img)) + '" alt="" loading="lazy">' +
          '<div class="srv-top-bar">' +
            '<button type="button" class="st-pill' + (s.off ? ' off' : '') + '" data-tog-srv="' + esc(s.id) + '"><span class="d"></span>' + (s.off ? 'Скрыта' : 'На сайте') + '</button>' +
            '<div class="mv-grp">' +
              '<button type="button" class="ic-btn" data-mv-srv="-1" data-id="' + esc(s.id) + '"' + (idx === 0 ? ' disabled' : '') + ' title="Сдвинуть левее">' + (I.left || '') + '</button>' +
              '<button type="button" class="ic-btn" data-mv-srv="1" data-id="' + esc(s.id) + '"' + (idx === all.length - 1 ? ' disabled' : '') + ' title="Сдвинуть правее">' + (I.right || '') + '</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="srv-body">' +
          '<h3 class="srv-ttl" data-edit-srv="' + esc(s.id) + '">' + esc(s.title) + '</h3>' +
          '<p class="srv-desc">' + esc(s.desc) + '</p>' +
          '<div class="srv-rows">' + (rowsHtml || '<span class="hint">Позиции прайса не добавлены</span>') + '</div>' +
          '<div class="srv-foot">' +
            '<span class="srv-cnt">' + (s.rows ? s.rows.length : 0) + ' поз. в прайсе</span>' +
            '<button type="button" class="bsec sm" data-edit-srv="' + esc(s.id) + '">' + (I.edit || '') + 'Изменить</button>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');

    pane.innerHTML = hudHtml() +
      '<div class="ph">' +
        '<div><h2>Цены и услуги</h2><p>Карточки выглядят как на сайте. Нажмите на любую, чтобы поменять цены, фото или описание</p></div>' +
        '<div class="ph-r">' +
          '<button type="button" class="bsec" id="prev-ceny">' + (I.preview || '') + 'Посмотреть блок</button>' +
          '<button type="button" class="bmain" id="add-srv">' + (I.add || '') + 'Новая карточка</button>' +
        '</div>' +
      '</div>' +
      '<div class="bar-flt">' +
        '<div class="chips">' +
          '<button type="button" class="chip' + (flt === 'all' ? ' on' : '') + '" data-flt="all">Все <i>' + all.length + '</i></button>' +
          '<button type="button" class="chip' + (flt === 'on' ? ' on' : '') + '" data-flt="on">На сайте <i>' + cntOn + '</i></button>' +
          '<button type="button" class="chip' + (flt === 'off' ? ' on' : '') + '" data-flt="off">Скрытые <i>' + cntOff + '</i></button>' +
        '</div>' +
        '<div class="srch">' + (I.search || '') + '<input id="srv-q" type="search" placeholder="Поиск по услугам и ценам..." value="' + esc(q) + '"></div>' +
      '</div>' +
      '<div class="srv-grid">' + cards +
        '<button type="button" class="add-card" id="add-srv-2">' + (I.add || '') + '<span>Добавить карточку услуги</span></button>' +
      '</div>';

    var sq = $('#srv-q');
    if (sq) {
      sq.oninput = function () { q = sq.value; drawServices(); var el = $('#srv-q'); if (el) { el.focus(); el.setSelectionRange(q.length, q.length); } };
    }
  }

  function openServiceModal(id) {
    var orig = id ? D.services.filter(function (x) { return x.id === id; })[0] : null;
    var isNew = !orig;
    var item = orig ? clone(orig) : {
      id: uid('srv'),
      img: 'img/linzy.jpg',
      title: '',
      desc: '',
      rows: [{ name: '', from: true, price: '' }]
    };

    var dim = document.createElement('div');
    dim.className = 'dim';
    document.body.appendChild(dim);

    function renderMod() {
      var rowsHtml = item.rows.map(function (r, idx) {
        return '<div class="pr-ed" data-ridx="' + idx + '">' +
          '<input class="inp pr-n" type="text" placeholder="Название работы" value="' + esc(r.name) + '">' +
          '<button type="button" class="from-btn' + (r.from ? ' on' : '') + '" data-rfrom="' + idx + '" title="Подставлять слово «от» перед ценой">от</button>' +
          '<input class="inp pr-p" type="text" placeholder="5 000" value="' + esc(r.price) + '">' +
          '<div class="pr-tools">' +
            '<button type="button" class="ic-btn" data-rmv="-1" data-idx="' + idx + '"' + (idx === 0 ? ' disabled' : '') + '>' + (I.up || '') + '</button>' +
            '<button type="button" class="ic-btn" data-rmv="1" data-idx="' + idx + '"' + (idx === item.rows.length - 1 ? ' disabled' : '') + '>' + (I.down || '') + '</button>' +
            '<button type="button" class="bdel sm" data-rdel="' + idx + '" title="Удалить строку">' + (I.trash || '') + '</button>' +
          '</div>' +
        '</div>';
      }).join('');

      dim.innerHTML = '<div class="mod">' +
        '<div class="mod-side">' +
          '<div class="mod-photo">' +
            '<img src="' + esc(imgSrc(item.img)) + '" alt="">' +
            '<button type="button" class="bmain sm cam-btn" data-pick="srv">' + (I.cam || '') + 'Заменить фото</button>' +
          '</div>' +
          '<div class="mod-side-info">' +
            '<div><b>Показывать на сайте</b><small>' + (item.off ? 'Сейчас скрыта от посетителей' : 'Видна в блоке «Цены»') + '</small></div>' +
            '<button type="button" class="sw' + (item.off ? '' : ' on') + '" id="m-vis" aria-label="Показывать на сайте"></button>' +
          '</div>' +
        '</div>' +
        '<div class="mod-mh">' +
          '<h3>' + (isNew ? 'Новая карточка услуги' : 'Редактирование услуги') + '</h3>' +
          '<button type="button" class="xb" id="m-x" aria-label="Закрыть">' + (I.close || '') + '</button>' +
        '</div>' +
        '<div class="mod-body">' +
          '<div class="mob-photo-box">' +
            '<div class="bg-pick"><img src="' + esc(imgSrc(item.img)) + '" alt=""><button type="button" class="bmain sm cam-btn" data-pick="srv">' + (I.cam || '') + 'Фото</button></div>' +
          '</div>' +
          '<label class="lbl">Название направления</label>' +
          '<input class="inp" id="m-ttl" type="text" placeholder="Например: Установка Bi-LED линз" value="' + esc(item.title) + '">' +
          '<label class="lbl">Короткое описание</label>' +
          '<textarea class="inp" id="m-desc" placeholder="Пара предложений, что входит в работу и какой результат">' + esc(item.desc) + '</textarea>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;margin-top:14px;margin-bottom:6px">' +
            '<span class="lbl" style="margin:0">Строки прайса</span>' +
            '<button type="button" class="bsec sm" id="m-addrow">' + (I.add || '') + 'Добавить цену</button>' +
          '</div>' +
          '<div class="pr-list">' + rowsHtml + '</div>' +
          '<p class="hint">Знак рубля подставляется сам. Кнопка «от» включает приставку перед ценой.</p>' +
        '</div>' +
        '<div class="mod-acts">' +
          (!isNew ? '<button type="button" class="bdel" id="m-del" title="Удалить карточку">' + (I.trash || '') + '</button>' : '') +
          '<div class="sp"></div>' +
          '<button type="button" class="bsec" id="m-cancel">Отмена</button>' +
          '<button type="button" class="bmain" id="m-save">' + (I.check || '') + 'Сохранить</button>' +
        '</div>' +
      '</div>';
    }

    function syncFields() {
      var t = $('#m-ttl', dim); if (t) item.title = t.value;
      var d = $('#m-desc', dim); if (d) item.desc = d.value;
      dim.querySelectorAll('.pr-ed').forEach(function (el) {
        var i = +el.dataset.ridx;
        if (item.rows[i]) {
          item.rows[i].name = $('.pr-n', el).value;
          item.rows[i].price = $('.pr-p', el).value;
        }
      });
    }

    function close() { dim.remove(); }

    dim.addEventListener('click', function (e) {
      if (e.target === dim || e.target.closest('#m-x, #m-cancel')) { close(); return; }
      if (e.target.closest('[data-pick="srv"]')) {
        syncFields();
        pickPhoto(function (src) { item.img = src; renderMod(); });
        return;
      }
      if (e.target.closest('#m-vis')) {
        syncFields();
        if (item.off) delete item.off; else item.off = 1;
        renderMod();
        return;
      }
      var fb = e.target.closest('[data-rfrom]');
      if (fb) {
        syncFields();
        var fi = +fb.dataset.rfrom;
        item.rows[fi].from = !item.rows[fi].from;
        renderMod();
        return;
      }
      var mv = e.target.closest('[data-rmv]');
      if (mv) {
        syncFields();
        var i = +mv.dataset.idx, j = i + (+mv.dataset.rmv);
        if (j >= 0 && j < item.rows.length) {
          var tmp = item.rows[i]; item.rows[i] = item.rows[j]; item.rows[j] = tmp;
          renderMod();
        }
        return;
      }
      var rd = e.target.closest('[data-rdel]');
      if (rd) {
        syncFields();
        item.rows.splice(+rd.dataset.rdel, 1);
        renderMod();
        return;
      }
      if (e.target.closest('#m-addrow')) {
        syncFields();
        item.rows.push({ name: '', from: true, price: '' });
        renderMod();
        return;
      }
      if (e.target.closest('#m-del')) {
        if (!confirm('Удалить карточку «' + item.title + '» с сайта?')) return;
        var next = clone(D);
        next.services = next.services.filter(function (x) { return x.id !== item.id; });
        apiSave(next, 'Удалена услуга: ' + item.title).then(function () { close(); draw(); });
        return;
      }
      if (e.target.closest('#m-save')) {
        syncFields();
        item.title = item.title.trim();
        item.desc = item.desc.trim();
        if (!item.title) { say('Напишите название направления', true); return; }
        item.rows = item.rows
          .map(function (r) { return { name: r.name.trim(), from: !!r.from, price: r.price.trim() }; })
          .filter(function (r) { return r.name || r.price; });
        var next = clone(D);
        var idx = next.services.findIndex(function (x) { return x.id === item.id; });
        if (idx >= 0) next.services[idx] = item; else next.services.push(item);
        apiSave(next, (isNew ? 'Добавлена услуга: ' : 'Правка услуги: ') + item.title).then(function () { close(); draw(); });
      }
    });

    renderMod();
  }

  /* ───── 2. РАБОТЫ ДО/ПОСЛЕ ───── */
  function drawWorks() {
    var all = D.works || [];
    var cards = all.map(function (w, idx) {
      return '<div class="wk-card gl' + (w.off ? ' off' : '') + '">' +
        '<div class="wk-ba" style="--p:50%">' +
          '<img src="' + esc(imgSrc(w.do)) + '" alt="" loading="lazy">' +
          '<img class="po" src="' + esc(imgSrc(w.po)) + '" alt="" loading="lazy">' +
          '<div class="bar"></div><div class="knob"></div>' +
          '<span class="lb l">ДО</span><span class="lb r">ПОСЛЕ</span>' +
        '</div>' +
        '<div class="wk-foot">' +
          '<span class="wk-lbl">' + esc(w.label || ('Работа ' + (idx + 1))) + '</span>' +
          '<button type="button" class="st-pill' + (w.off ? ' off' : '') + '" data-tog-wk="' + esc(w.id) + '"><span class="d"></span>' + (w.off ? 'Скрыта' : 'На сайте') + '</button>' +
          '<div class="mv-grp">' +
            '<button type="button" class="ic-btn" data-mv-wk="-1" data-id="' + esc(w.id) + '"' + (idx === 0 ? ' disabled' : '') + '>' + (I.left || '') + '</button>' +
            '<button type="button" class="ic-btn" data-mv-wk="1" data-id="' + esc(w.id) + '"' + (idx === all.length - 1 ? ' disabled' : '') + '>' + (I.right || '') + '</button>' +
          '</div>' +
          '<button type="button" class="bsec sm" data-edit-wk="' + esc(w.id) + '">' + (I.edit || '') + 'Фото</button>' +
        '</div>' +
      '</div>';
    }).join('');

    pane.innerHTML = hudHtml() +
      '<div class="ph">' +
        '<div><h2>Работы До / После</h2><p>Ползунок работает прямо здесь - потяните линию, чтобы проверить совпадение кадра до и после</p></div>' +
        '<div class="ph-r">' +
          '<button type="button" class="bsec" id="prev-rab">' + (I.preview || '') + 'Посмотреть блок</button>' +
          '<button type="button" class="bmain" id="add-wk">' + (I.add || '') + 'Добавить пару фото</button>' +
        '</div>' +
      '</div>' +
      '<div class="wk-grid">' + cards +
        '<button type="button" class="add-card" id="add-wk-2">' + (I.add || '') + '<span>Добавить работу До / После</span></button>' +
      '</div>';

    /* Живой ползунок прямо в админке */
    pane.querySelectorAll('.wk-ba').forEach(function (d) {
      var set = function (x) {
        var r = d.getBoundingClientRect();
        d.style.setProperty('--p', Math.max(0, Math.min(100, (x - r.left) / r.width * 100)) + '%');
      };
      var drag = false;
      d.addEventListener('pointerdown', function (e) { drag = true; d.setPointerCapture(e.pointerId); set(e.clientX); });
      d.addEventListener('pointermove', function (e) { if (drag) set(e.clientX); });
      d.addEventListener('pointerup', function () { drag = false; });
      d.addEventListener('pointercancel', function () { drag = false; });
    });
  }

  function openWorkModal(id) {
    var orig = id ? D.works.filter(function (x) { return x.id === id; })[0] : null;
    var isNew = !orig;
    var item = orig ? clone(orig) : {
      id: uid('w'),
      do: 'img/r1_do.jpg',
      po: 'img/r1_po.jpg',
      label: 'Работа ' + ((D.works || []).length + 1)
    };

    var dim = document.createElement('div');
    dim.className = 'dim';
    document.body.appendChild(dim);

    function renderMod() {
      dim.innerHTML = '<div class="mod narrow">' +
        '<div class="mod-mh">' +
          '<h3>' + (isNew ? 'Новая работа До / После' : 'Редактирование пары фото') + '</h3>' +
          '<button type="button" class="xb" id="w-x">' + (I.close || '') + '</button>' +
        '</div>' +
        '<div class="mod-body">' +
          '<div class="ba-pair">' +
            '<div class="ba-slot">' +
              '<div class="ba-slot-pic"><img src="' + esc(imgSrc(item.do)) + '" alt=""><span class="ba-slot-tag">ДО</span></div>' +
              '<div class="ba-slot-bar"><span class="hint" style="margin:0">Исходное состояние</span><button type="button" class="bsec sm" data-wpick="do">' + (I.cam || '') + 'Загрузить</button></div>' +
            '</div>' +
            '<div class="ba-slot">' +
              '<div class="ba-slot-pic"><img src="' + esc(imgSrc(item.po)) + '" alt=""><span class="ba-slot-tag">ПОСЛЕ</span></div>' +
              '<div class="ba-slot-bar"><span class="hint" style="margin:0">После работы</span><button type="button" class="bsec sm" data-wpick="po">' + (I.cam || '') + 'Загрузить</button></div>' +
            '</div>' +
          '</div>' +
          '<label class="lbl">Подпись для себя (и alt для поисковиков)</label>' +
          '<input class="inp" id="w-lbl" type="text" placeholder="Например: BMW X5 - установка Bi-LED" value="' + esc(item.label || '') + '">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;margin-top:16px;padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08)">' +
            '<div><b style="font-size:14px">Показывать на сайте</b><div class="hint" style="margin:2px 0 0">Можно временно скрыть без удаления</div></div>' +
            '<button type="button" class="sw' + (item.off ? '' : ' on') + '" id="w-vis"></button>' +
          '</div>' +
        '</div>' +
        '<div class="mod-acts">' +
          (!isNew ? '<button type="button" class="bdel" id="w-del">' + (I.trash || '') + '</button>' : '') +
          '<div class="sp"></div>' +
          '<button type="button" class="bsec" id="w-cancel">Отмена</button>' +
          '<button type="button" class="bmain" id="w-save">' + (I.check || '') + 'Сохранить</button>' +
        '</div>' +
      '</div>';
    }

    function close() { dim.remove(); }
    dim.addEventListener('click', function (e) {
      if (e.target === dim || e.target.closest('#w-x, #w-cancel')) { close(); return; }
      var pk = e.target.closest('[data-wpick]');
      if (pk) {
        var lb = $('#w-lbl', dim); if (lb) item.label = lb.value;
        var side = pk.dataset.wpick;
        pickPhoto(function (src) { item[side] = src; renderMod(); });
        return;
      }
      if (e.target.closest('#w-vis')) {
        var lb = $('#w-lbl', dim); if (lb) item.label = lb.value;
        if (item.off) delete item.off; else item.off = 1;
        renderMod();
        return;
      }
      if (e.target.closest('#w-del')) {
        if (!confirm('Удалить эту работу с сайта?')) return;
        var next = clone(D);
        next.works = next.works.filter(function (x) { return x.id !== item.id; });
        apiSave(next, 'Удалена работа До/После').then(function () { close(); draw(); });
        return;
      }
      if (e.target.closest('#w-save')) {
        item.label = ($('#w-lbl', dim).value || '').trim() || 'Работа студии';
        var next = clone(D);
        var idx = next.works.findIndex(function (x) { return x.id === item.id; });
        if (idx >= 0) next.works[idx] = item; else next.works.push(item);
        apiSave(next, isNew ? 'Добавлена работа До/После' : 'Обновлена работа До/После').then(function () { close(); draw(); });
      }
    });
    renderMod();
  }

  /* ───── 3. ОТЗЫВЫ ───── */
  function drawReviews() {
    var all = D.reviews || [];
    var list = all.filter(function (r) {
      if (!q) return true;
      return (r.author + ' ' + r.text).toLowerCase().indexOf(q.toLowerCase()) >= 0;
    });

    var cards = list.map(function (r) {
      var idx = all.indexOf(r);
      var ch = (r.author || '?').trim().charAt(0).toUpperCase();
      return '<div class="rv-card gl' + (r.off ? ' off' : '') + '">' +
        '<div class="rv-top">' +
          '<div class="rv-av">' + esc(ch) + '</div>' +
          '<div class="rv-name">' + esc(r.author) + '</div>' +
          '<button type="button" class="st-pill' + (r.off ? ' off' : '') + '" data-tog-rv="' + esc(r.id) + '"><span class="d"></span>' + (r.off ? 'Скрыт' : 'На сайте') + '</button>' +
        '</div>' +
        '<p class="rv-txt">' + esc(r.text) + '</p>' +
        '<div class="rv-foot">' +
          '<div class="mv-grp">' +
            '<button type="button" class="ic-btn" data-mv-rv="-1" data-id="' + esc(r.id) + '"' + (idx === 0 ? ' disabled' : '') + '>' + (I.left || '') + '</button>' +
            '<button type="button" class="ic-btn" data-mv-rv="1" data-id="' + esc(r.id) + '"' + (idx === all.length - 1 ? ' disabled' : '') + '>' + (I.right || '') + '</button>' +
          '</div>' +
          '<button type="button" class="bsec sm" style="margin-left:auto" data-edit-rv="' + esc(r.id) + '">' + (I.edit || '') + 'Изменить</button>' +
        '</div>' +
      '</div>';
    }).join('');

    pane.innerHTML = hudHtml() +
      '<div class="ph">' +
        '<div><h2>Отзывы клиентов</h2><p>Реальные отзывы водителей из Яндекс Карт и 2ГИС. Можно добавлять новые и менять порядок</p></div>' +
        '<div class="ph-r">' +
          '<button type="button" class="bsec" id="prev-otz">' + (I.preview || '') + 'Посмотреть блок</button>' +
          '<button type="button" class="bmain" id="add-rv">' + (I.add || '') + 'Новый отзыв</button>' +
        '</div>' +
      '</div>' +
      '<div class="bar-flt">' +
        '<div class="srch" style="margin-left:0">' + (I.search || '') + '<input id="rv-q" type="search" placeholder="Поиск по автору или тексту..." value="' + esc(q) + '"></div>' +
      '</div>' +
      '<div class="rv-grid">' + cards +
        '<button type="button" class="add-card" style="min-height:220px" id="add-rv-2">' + (I.add || '') + '<span>Добавить отзыв клиента</span></button>' +
      '</div>';

    var rq = $('#rv-q');
    if (rq) {
      rq.oninput = function () { q = rq.value; drawReviews(); var el = $('#rv-q'); if (el) { el.focus(); el.setSelectionRange(q.length, q.length); } };
    }
  }

  function openReviewModal(id) {
    var orig = id ? D.reviews.filter(function (x) { return x.id === id; })[0] : null;
    var isNew = !orig;
    var item = orig ? clone(orig) : { id: uid('r'), author: '', text: '' };

    var dim = document.createElement('div');
    dim.className = 'dim';
    document.body.appendChild(dim);

    function renderMod() {
      dim.innerHTML = '<div class="mod narrow">' +
        '<div class="mod-mh">' +
          '<h3>' + (isNew ? 'Новый отзыв' : 'Редактирование отзыва') + '</h3>' +
          '<button type="button" class="xb" id="r-x">' + (I.close || '') + '</button>' +
        '</div>' +
        '<div class="mod-body">' +
          '<label class="lbl">Имя клиента</label>' +
          '<input class="inp" id="r-au" type="text" placeholder="Например: Алексей К." value="' + esc(item.author) + '">' +
          '<label class="lbl">Текст отзыва</label>' +
          '<textarea class="inp" id="r-tx" style="min-height:140px" placeholder="Дословный текст отзыва из Яндекс Карт или 2ГИС">' + esc(item.text) + '</textarea>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;margin-top:16px;padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08)">' +
            '<div><b style="font-size:14px">Показывать на сайте</b><div class="hint" style="margin:2px 0 0">Можно скрыть без удаления</div></div>' +
            '<button type="button" class="sw' + (item.off ? '' : ' on') + '" id="r-vis"></button>' +
          '</div>' +
        '</div>' +
        '<div class="mod-acts">' +
          (!isNew ? '<button type="button" class="bdel" id="r-del">' + (I.trash || '') + '</button>' : '') +
          '<div class="sp"></div>' +
          '<button type="button" class="bsec" id="r-cancel">Отмена</button>' +
          '<button type="button" class="bmain" id="r-save">' + (I.check || '') + 'Сохранить</button>' +
        '</div>' +
      '</div>';
    }

    function close() { dim.remove(); }
    dim.addEventListener('click', function (e) {
      if (e.target === dim || e.target.closest('#r-x, #r-cancel')) { close(); return; }
      if (e.target.closest('#r-vis')) {
        item.author = $('#r-au', dim).value;
        item.text = $('#r-tx', dim).value;
        if (item.off) delete item.off; else item.off = 1;
        renderMod();
        return;
      }
      if (e.target.closest('#r-del')) {
        if (!confirm('Удалить отзыв от «' + item.author + '»?')) return;
        var next = clone(D);
        next.reviews = next.reviews.filter(function (x) { return x.id !== item.id; });
        apiSave(next, 'Удалён отзыв: ' + item.author).then(function () { close(); draw(); });
        return;
      }
      if (e.target.closest('#r-save')) {
        item.author = $('#r-au', dim).value.trim();
        item.text = $('#r-tx', dim).value.trim();
        if (!item.author || !item.text) { say('Заполните имя и текст отзыва', true); return; }
        var next = clone(D);
        var idx = next.reviews.findIndex(function (x) { return x.id === item.id; });
        if (idx >= 0) next.reviews[idx] = item; else next.reviews.unshift(item);
        apiSave(next, (isNew ? 'Добавлен отзыв: ' : 'Правка отзыва: ') + item.author).then(function () { close(); draw(); });
      }
    });
    renderMod();
  }

  /* ───── 4. ГЛАВНЫЙ ЭКРАН, ТЕКСТЫ И КОНТАКТЫ ───── */
  function drawTexts() {
    if (!txDraft) txDraft = clone(D);
    var H = txDraft.hero, S = txDraft.sections, C = txDraft.contacts;
    var fIcons = [I.bulb || '', I.shield || '', I.wrench || ''];

    var featsHtml = [0, 1, 2].map(function (i) {
      var f = (H.features && H.features[i]) || { l1: '', l2: '' };
      return '<div class="feat-it">' +
        '<div class="feat-ring">' + fIcons[i] + '</div>' +
        '<input class="inp" data-tx="hero.features.' + i + '.l1" placeholder="Строка 1" value="' + esc(f.l1) + '">' +
        '<input class="inp" data-tx="hero.features.' + i + '.l2" placeholder="Строка 2" value="' + esc(f.l2) + '">' +
      '</div>';
    }).join('');

    pane.innerHTML =
      '<div class="ph">' +
        '<div><h2>Главный экран и контакты</h2><p>Телефон, часы работы и ссылки Telegram обновятся сразу везде: в шапке, меню, контактах и подвале</p></div>' +
        '<div class="ph-r">' +
          '<button type="button" class="bsec" id="prev-tx">' + (I.preview || '') + 'Проверить в предпросмотре</button>' +
        '</div>' +
      '</div>' +
      '<div class="tx-grid">' +
        /* Главный экран */
        '<section class="box gl">' +
          '<div class="box-hd"><h3>Главный экран</h3><span>Первый экран сайта</span></div>' +
          '<label class="lbl">Фоновое фото</label>' +
          '<div class="bg-pick"><img id="tx-hero-img" src="' + esc(imgSrc(H.bg)) + '" alt=""><button type="button" class="bmain sm cam-btn" data-txpic="hero.bg">' + (I.cam || '') + 'Заменить фото</button></div>' +
          '<div class="row2">' +
            '<div><label class="lbl">Верхняя строка</label><input class="inp" data-tx="hero.k1" value="' + esc(H.k1) + '"></div>' +
            '<div><label class="lbl">Главный заголовок</label><input class="inp" data-tx="hero.k2" value="' + esc(H.k2) + '"></div>' +
          '</div>' +
          '<label class="lbl">Подзаголовок под названием</label>' +
          '<input class="inp" data-tx="hero.k3" value="' + esc(H.k3) + '">' +
          '<label class="lbl">3 преимущества в красных кругах</label>' +
          '<div class="feat-list">' + featsHtml + '</div>' +
          '<div class="row2">' +
            '<div><label class="lbl">Главная кнопка</label><input class="inp" data-tx="hero.btnText" value="' + esc(H.btnText) + '"></div>' +
            '<div><label class="lbl">Кнопка в шапке</label><input class="inp" data-tx="contacts.headerBtn" value="' + esc(C.headerBtn) + '"></div>' +
          '</div>' +
        '</section>' +

        /* Контакты и ссылки */
        '<section class="box gl">' +
          '<div class="box-hd"><h3>Контакты и мессенджеры</h3><span>Шапка, контакты, подвал</span></div>' +
          '<div class="row2">' +
            '<div><label class="lbl">Телефон студии</label><input class="inp" data-tx="contacts.phone" value="' + esc(C.phone) + '"></div>' +
            '<div><label class="lbl">Часы в шапке (кратко)</label><input class="inp" data-tx="contacts.hoursShort" value="' + esc(C.hoursShort) + '"></div>' +
          '</div>' +
          '<label class="lbl">Адрес студии</label>' +
          '<input class="inp" data-tx="contacts.address" value="' + esc(C.address) + '">' +
          '<label class="lbl">Часы работы (подробно в контактах)</label>' +
          '<input class="inp" data-tx="contacts.hoursFull" value="' + esc(C.hoursFull) + '">' +
          '<label class="lbl">Способы оплаты</label>' +
          '<input class="inp" data-tx="contacts.payment" value="' + esc(C.payment) + '">' +
          '<label class="lbl">Ссылка Telegram (все кнопки записи)</label>' +
          '<input class="inp" data-tx="contacts.telegram" value="' + esc(C.telegram) + '">' +
          '<div class="row2">' +
            '<div><label class="lbl">Ссылка MAX (если нужна)</label><input class="inp" data-tx="contacts.max" value="' + esc(C.max) + '"></div>' +
            '<div><label class="lbl">Ссылка «Маршрут» (Яндекс Карты)</label><input class="inp" data-tx="contacts.mapUrl" value="' + esc(C.mapUrl) + '"></div>' +
          '</div>' +
          '<div class="row2">' +
            '<div><label class="lbl">Широта метки на карте</label><input class="inp" data-tx="contacts.lat" value="' + esc(C.lat) + '"></div>' +
            '<div><label class="lbl">Долгота метки на карте</label><input class="inp" data-tx="contacts.lng" value="' + esc(C.lng) + '"></div>' +
          '</div>' +
          '<label class="lbl">Подпись в подвале сайта</label>' +
          '<input class="inp" data-tx="contacts.footerText" value="' + esc(C.footerText) + '">' +
        '</section>' +

        /* Заголовки блоков */
        '<section class="box gl">' +
          '<div class="box-hd"><h3>Заголовки разделов</h3><span>Тексты над блоками</span></div>' +
          '<div class="row2">' +
            '<div><label class="lbl">Заголовок «Цены»</label><input class="inp" data-tx="sections.cenyTitle" value="' + esc(S.cenyTitle) + '"></div>' +
            '<div><label class="lbl">Кнопка под ценами</label><input class="inp" data-tx="sections.cenyBtn" value="' + esc(S.cenyBtn) + '"></div>' +
          '</div>' +
          '<label class="lbl">Подзаголовок «Цены»</label><input class="inp" data-tx="sections.cenySub" value="' + esc(S.cenySub) + '">' +
          '<div class="row2">' +
            '<div><label class="lbl">Заголовок «Работы»</label><input class="inp" data-tx="sections.rabotyTitle" value="' + esc(S.rabotyTitle) + '"></div>' +
            '<div><label class="lbl">Заголовок «Отзывы»</label><input class="inp" data-tx="sections.otzyvyTitle" value="' + esc(S.otzyvyTitle) + '"></div>' +
          '</div>' +
          '<label class="lbl">Подзаголовок «Работы»</label><input class="inp" data-tx="sections.rabotySub" value="' + esc(S.rabotySub) + '">' +
          '<label class="lbl">Подзаголовок «Отзывы»</label><input class="inp" data-tx="sections.otzyvySub" value="' + esc(S.otzyvySub) + '">' +
          '<label class="lbl">Заголовок «Контакты»</label><input class="inp" data-tx="sections.kontaktyTitle" value="' + esc(S.kontaktyTitle) + '">' +
          '<label class="lbl">Подзаголовок «Контакты»</label><input class="inp" data-tx="sections.kontaktySub" value="' + esc(S.kontaktySub) + '">' +
        '</section>' +

        /* Фоновые фото секций */
        '<section class="box gl">' +
          '<div class="box-hd"><h3>Атмосферные фоны блоков</h3><span>Размытый фон за стеклом</span></div>' +
          '<label class="lbl">Фон блока «Отзывы»</label>' +
          '<div class="bg-pick"><img src="' + esc(imgSrc(S.otzyvyBg)) + '" alt=""><button type="button" class="bmain sm cam-btn" data-txpic="sections.otzyvyBg">' + (I.cam || '') + 'Заменить</button></div>' +
          '<label class="lbl" style="margin-top:16px">Фон блока «Контакты»</label>' +
          '<div class="bg-pick"><img src="' + esc(imgSrc(S.kontaktyBg)) + '" alt=""><button type="button" class="bmain sm cam-btn" data-txpic="sections.kontaktyBg">' + (I.cam || '') + 'Заменить</button></div>' +
        '</section>' +
      '</div>';

    ensureSaveBar();
    updateSaveBar();
  }

  function setByPath(obj, path, val) {
    var parts = path.split('.'), cur = obj;
    for (var i = 0; i < parts.length - 1; i++) {
      var k = parts[i];
      if (!(k in cur)) cur[k] = {};
      cur = cur[k];
    }
    cur[parts[parts.length - 1]] = val;
  }

  function ensureSaveBar() {
    if ($('#savebar')) return;
    var sb = document.createElement('div');
    sb.id = 'savebar';
    sb.className = 'savebar gl';
    sb.innerHTML = '<div class="sb-t">Есть несохранённые правки<small>Нажмите сохранить, чтобы обновить сайт</small></div>' +
      '<button type="button" class="bsec sm" id="sb-cancel">Отменить</button>' +
      '<button type="button" class="bmain sm" id="sb-save">' + (I.check || '') + 'Сохранить</button>';
    document.body.appendChild(sb);
    sb.addEventListener('click', function (e) {
      if (e.target.closest('#sb-cancel')) {
        txDraft = clone(D); txDirty = false; drawTexts();
      }
      if (e.target.closest('#sb-save')) {
        txDraft.contacts.lat = Number(txDraft.contacts.lat) || 56.926745;
        txDraft.contacts.lng = Number(txDraft.contacts.lng) || 60.61209;
        apiSave(txDraft, 'Обновлены тексты и контакты').then(function () {
          txDraft = clone(D); txDirty = false; updateSaveBar();
        });
      }
    });
  }
  function updateSaveBar() {
    var sb = $('#savebar');
    if (sb) sb.classList.toggle('on', tab === 'tx' && txDirty);
  }
  function removeSaveBar() {
    var sb = $('#savebar');
    if (sb) sb.classList.remove('on');
  }

  /* ───── 5. РЕЗЕРВНЫЕ КОПИИ ───── */
  function drawBackups() {
    var items = BK.length ? BK.map(function (b) {
      return '<div class="bk-it gl">' +
        '<div class="bk-ic">' + (I.backups || '') + '</div>' +
        '<div class="bk-info"><b>' + esc(b.note || 'Сохранение сайта') + '</b><span>' + esc(b.when) + (b.count ? ' - ' + esc(b.count) : '') + '</span></div>' +
        '<button type="button" class="bsec sm" data-restore="' + esc(b.file) + '">Вернуть эту версию</button>' +
      '</div>';
    }).join('') : '<div class="empty gl">Пока нет сохранённых копий. Первая копия появится автоматически сразу после любого изменения на сайте.</div>';

    pane.innerHTML = hudHtml() +
      '<div class="ph"><div><h2>Резервные копии</h2><p>Перед каждым сохранением панель автоматически делает снимок сайта. В любой момент можно откатиться в один клик</p></div></div>' +
      '<div class="bk-list">' + items + '</div>';
  }

  /* ───── ДЕЛЕГИРОВАНИЕ СОБЫТИЙ PANE ───── */
  pane.addEventListener('input', function (e) {
    var inp = e.target.closest('[data-tx]');
    if (!inp || !txDraft) return;
    setByPath(txDraft, inp.dataset.tx, inp.value);
    txDirty = true;
    updateSaveBar();
  });

  pane.addEventListener('click', function (e) {
    var b;
    if (e.target.closest('#prev-ceny')) { openPreview('ceny'); return; }
    if (e.target.closest('#prev-rab')) { openPreview('raboty'); return; }
    if (e.target.closest('#prev-otz')) { openPreview('otzyvy'); return; }
    if (e.target.closest('#prev-tx')) { openPreview('glavnaya'); return; }

    /* Услуги */
    if ((b = e.target.closest('[data-flt]'))) { flt = b.dataset.flt; drawServices(); return; }
    if (e.target.closest('#add-srv, #add-srv-2')) { openServiceModal(null); return; }
    if ((b = e.target.closest('[data-tog-srv]'))) {
      e.stopPropagation();
      var next = clone(D);
      var s = next.services.filter(function (x) { return x.id === b.dataset.togSrv; })[0];
      if (!s) return;
      if (s.off) delete s.off; else s.off = 1;
      apiSave(next, (s.off ? 'Скрыта услуга: ' : 'Показана услуга: ') + s.title).then(draw);
      return;
    }
    if ((b = e.target.closest('[data-mv-srv]'))) {
      e.stopPropagation();
      var next = clone(D), dir = +b.dataset.mvSrv;
      var i = next.services.findIndex(function (x) { return x.id === b.dataset.id; });
      var j = i + dir;
      if (i < 0 || j < 0 || j >= next.services.length) return;
      var t = next.services[i]; next.services[i] = next.services[j]; next.services[j] = t;
      apiSave(next, 'Изменён порядок услуг').then(draw);
      return;
    }
    if ((b = e.target.closest('[data-edit-srv]'))) { openServiceModal(b.dataset.editSrv); return; }

    /* Работы */
    if (e.target.closest('#add-wk, #add-wk-2')) { openWorkModal(null); return; }
    if ((b = e.target.closest('[data-edit-wk]'))) { openWorkModal(b.dataset.editWk); return; }
    if ((b = e.target.closest('[data-tog-wk]'))) {
      var next = clone(D);
      var w = next.works.filter(function (x) { return x.id === b.dataset.togWk; })[0];
      if (!w) return;
      if (w.off) delete w.off; else w.off = 1;
      apiSave(next, w.off ? 'Скрыта работа До/После' : 'Показана работа До/После').then(draw);
      return;
    }
    if ((b = e.target.closest('[data-mv-wk]'))) {
      var next = clone(D), dir = +b.dataset.mvWk;
      var i = next.works.findIndex(function (x) { return x.id === b.dataset.id; });
      var j = i + dir;
      if (i < 0 || j < 0 || j >= next.works.length) return;
      var t = next.works[i]; next.works[i] = next.works[j]; next.works[j] = t;
      apiSave(next, 'Изменён порядок работ').then(draw);
      return;
    }

    /* Отзывы */
    if (e.target.closest('#add-rv, #add-rv-2')) { openReviewModal(null); return; }
    if ((b = e.target.closest('[data-edit-rv]'))) { openReviewModal(b.dataset.editRv); return; }
    if ((b = e.target.closest('[data-tog-rv]'))) {
      var next = clone(D);
      var r = next.reviews.filter(function (x) { return x.id === b.dataset.togRv; })[0];
      if (!r) return;
      if (r.off) delete r.off; else r.off = 1;
      apiSave(next, (r.off ? 'Скрыт отзыв: ' : 'Показан отзыв: ') + r.author).then(draw);
      return;
    }
    if ((b = e.target.closest('[data-mv-rv]'))) {
      var next = clone(D), dir = +b.dataset.mvRv;
      var i = next.reviews.findIndex(function (x) { return x.id === b.dataset.id; });
      var j = i + dir;
      if (i < 0 || j < 0 || j >= next.reviews.length) return;
      var t = next.reviews[i]; next.reviews[i] = next.reviews[j]; next.reviews[j] = t;
      apiSave(next, 'Изменён порядок отзывов').then(draw);
      return;
    }

    /* Фото фонов на вкладке Тексты */
    if ((b = e.target.closest('[data-txpic]'))) {
      var path = b.dataset.txpic;
      pickPhoto(function (src) {
        if (!txDraft) txDraft = clone(D);
        setByPath(txDraft, path, src);
        txDirty = true;
        drawTexts();
      });
      return;
    }

    /* Восстановление копии */
    if ((b = e.target.closest('[data-restore]'))) {
      if (!confirm('Вернуть сайт к этой резервной копии? Текущее состояние тоже сохранится в истории.')) return;
      apiRestore(b.dataset.restore);
    }
  });

  function mapPreviewData(raw) {
    var d = clone(raw);
    if (typeof window.LA_SRC !== 'function') return d;
    var fix = function (p) {
      if (!p || /^(blob:|data:|https?:)/.test(p)) return p;
      var u = window.LA_SRC(p);
      return /^(blob:|data:|https?:)/.test(u) ? u : p;
    };
    if (d.hero && d.hero.bg) d.hero.bg = fix(d.hero.bg);
    if (d.sections) {
      if (d.sections.otzyvyBg) d.sections.otzyvyBg = fix(d.sections.otzyvyBg);
      if (d.sections.kontaktyBg) d.sections.kontaktyBg = fix(d.sections.kontaktyBg);
    }
    (d.services || []).forEach(function (s) { if (s.img) s.img = fix(s.img); });
    (d.works || []).forEach(function (w) { if (w.do) w.do = fix(w.do); if (w.po) w.po = fix(w.po); });
    return d;
  }

  /* ───── ЖИВОЙ ПРЕДПРОСМОТР (ТЕЛЕФОН / ПК) ───── */
  function openPreview(section) {
    prevSection = section || 'glavnaya';
    var dim = document.createElement('div');
    dim.className = 'dim';
    dim.id = 'prev-dim';
    var liveData = mapPreviewData((tab === 'tx' && txDraft) ? txDraft : D);

    dim.innerHTML = '<div class="prev-mod">' +
      '<div class="prev-hd">' +
        '<b>Живой предпросмотр сайта</b>' +
        '<div class="seg">' +
          '<button type="button" class="' + (prevMode === 'phone' ? 'on' : '') + '" data-pm="phone">' + (I.phone || '') + 'Телефон 390px</button>' +
          '<button type="button" class="' + (prevMode === 'desk' ? 'on' : '') + '" data-pm="desk">' + (I.desk || '') + 'Компьютер</button>' +
        '</div>' +
        '<div class="prev-jumps">' +
          '<button type="button" data-pj="glavnaya">Главная</button>' +
          '<button type="button" data-pj="ceny">Цены</button>' +
          '<button type="button" data-pj="raboty">Работы</button>' +
          '<button type="button" data-pj="otzyvy">Отзывы</button>' +
          '<button type="button" data-pj="kontakty">Контакты</button>' +
        '</div>' +
        '<button type="button" class="xb" style="margin-left:auto" id="prev-x" aria-label="Закрыть">' + (I.close || '') + '</button>' +
      '</div>' +
      '<div class="prev-stage">' +
        '<div class="prev-frame-wrap ' + (prevMode === 'phone' ? 'phone' : '') + '" id="prev-wrap">' +
          '<iframe id="prev-iframe" src="' + esc(SITE_URL + (SITE_URL.indexOf('?') >= 0 ? '&' : '?') + 'preview=' + Date.now()) + '" title="Предпросмотр ЛедАвто"></iframe>' +
        '</div>' +
      '</div>' +
    '</div>';
    document.body.appendChild(dim);
    prevFrame = $('#prev-iframe', dim);

    function pushData(sec) {
      if (!prevFrame || !prevFrame.contentWindow) return;
      prevFrame.contentWindow.postMessage({ type: 'ledavto-preview', data: liveData, section: sec || '' }, '*');
    }
    prevFrame.addEventListener('load', function () {
      setTimeout(function () { pushData(prevSection); }, 120);
    });

    dim.addEventListener('click', function (e) {
      if (e.target === dim || e.target.closest('#prev-x')) { prevFrame = null; dim.remove(); return; }
      var pm = e.target.closest('[data-pm]');
      if (pm) {
        prevMode = pm.dataset.pm;
        dim.querySelectorAll('[data-pm]').forEach(function (x) { x.classList.toggle('on', x === pm); });
        $('#prev-wrap', dim).classList.toggle('phone', prevMode === 'phone');
        return;
      }
      var pj = e.target.closest('[data-pj]');
      if (pj) { pushData(pj.dataset.pj); }
    });
  }

  window.addEventListener('message', function (e) {
    if (e.data && e.data.type === 'ledavto-preview-ready' && prevFrame && prevFrame.contentWindow) {
      var liveData = mapPreviewData((tab === 'tx' && txDraft) ? txDraft : D);
      prevFrame.contentWindow.postMessage({ type: 'ledavto-preview', data: liveData, section: prevSection }, '*');
    }
  });

  window.addEventListener('beforeunload', function (e) {
    if (txDirty) { e.preventDefault(); e.returnValue = ''; }
  });

  /* ───── СТАРТ ───── */
  navs();
  apiLoad().then(function () {
    navs();
    draw();
  }).catch(function () {
    pane.innerHTML = '<div class="empty gl">Не удалось загрузить данные сайта. Обновите страницу.</div>';
  });
})();
