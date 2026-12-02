/* Боевая панель ЛедАвто на GitHub Pages (dolzha.github.io/ledavto/panel/).
   Тот же интерфейс app.js/style.css, что и в PHP-панели admin/, но все сохранения
   уходят коммитом в репозиторий Dolzha/dolzha.github.io через GitHub API.
   Вход защищён паролем: в key.js лежит зашифрованный ключ (AES-GCM + PBKDF2 600 000). */
(function () {
  'use strict';

  var OWNER = 'Dolzha', REPO = 'dolzha.github.io', BRANCH = 'main', BASE = 'ledavto/';
  var API = 'https://api.github.com/repos/' + OWNER + '/' + REPO;
  var RAW = 'https://raw.githubusercontent.com/' + OWNER + '/' + REPO + '/' + BRANCH + '/' + BASE;
  var STORE = 'ledavto_gh_key', MONTH = 30 * 24 * 3600 * 1000;
  var DATA_HEAD = '/* Данные сайта ЛедАвто. Этот файл обновляет панель управления (panel/), руками не править. */\n';

  var nf = window.fetch.bind(window);
  var TOKEN = '';
  var PEND = {};
  var PIC = {};

  function hm(d) {
    return (d || new Date()).toLocaleTimeString('ru-RU', {
      timeZone: 'Asia/Yekaterinburg', hour: '2-digit', minute: '2-digit'
    });
  }
  function day(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString('ru-RU', {
      timeZone: 'Asia/Yekaterinburg', day: '2-digit', month: '2-digit', year: 'numeric'
    }) + ' ' + hm(d);
  }
  function b64(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i += 0x8000) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(s);
  }
  function unb64(s) {
    var b = atob(s), u = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u;
  }

  function parseSiteJs(raw) {
    var idx = String(raw || '').indexOf('window.LEDAVTO');
    if (idx < 0) return null;
    var eq = raw.indexOf('=', idx);
    if (eq < 0) return null;
    try {
      var d = JSON.parse(raw.slice(eq + 1).trim().replace(/;$/, ''));
      return d && typeof d === 'object' ? d : null;
    } catch (e) {
      return null;
    }
  }

  function encodeSiteJs(d) {
    return DATA_HEAD + 'window.LEDAVTO = ' + JSON.stringify(d, null, 2) + ';\n';
  }

  function Fail(status, msg) {
    this.status = status;
    this.message = msg;
  }

  function gh(method, path, body, raw) {
    var h = {
      Authorization: 'Bearer ' + TOKEN,
      Accept: raw ? 'application/vnd.github.raw' : 'application/vnd.github+json'
    };
    if (body) h['Content-Type'] = 'application/json';
    return nf(API + path, {
      method: method,
      headers: h,
      cache: 'no-store',
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      if (r.ok) return raw ? r.text() : r.json();
      return r.text().then(function (t) { throw new Fail(r.status, t.slice(0, 200)); });
    });
  }

  function getFile(p, ref) {
    return gh('GET', '/contents/' + BASE + p + '?ref=' + encodeURIComponent(ref), null, true)
      .catch(function (x) { if (x instanceof Fail && x.status === 404) return ''; throw x; });
  }

  function listBackups() {
    return gh('GET', '/commits?sha=' + BRANCH + '&per_page=31&path=' + encodeURIComponent(BASE + 'data/site.js'))
      .then(function (list) {
        var out = [];
        for (var j = 1; j < list.length; j++) {
          var nextMsg = (list[j - 1].commit.message || '').split('\n')[0];
          var label = nextMsg.indexOf('Панель ЛедАвто: ') === 0
            ? 'До правки: ' + nextMsg.slice(16)
            : 'Версия до обновления';
          out.push({
            file: 'site_' + list[j].sha,
            when: day(list[j].commit.committer.date),
            count: 'коммит ' + list[j].sha.slice(0, 7),
            note: label
          });
        }
        return out;
      });
  }

  var queueTail = Promise.resolve();
  function inQueue(fn) {
    var r = queueTail.then(fn, fn);
    queueTail = r.catch(function () {});
    return r;
  }

  function commitSite(nextData, note) {
    return inQueue(function () {
      var tries = 0;
      function attempt() {
        return gh('GET', '/git/ref/heads/' + BRANCH).then(function (ref) {
          var head = ref.object.sha;
          return gh('GET', '/git/commits/' + head).then(function (commit) {
            var pend = Object.keys(PEND);
            var tree = [{
              path: BASE + 'data/site.js',
              mode: '100644',
              type: 'blob',
              content: encodeSiteJs(nextData)
            }].concat(pend.map(function (p) {
              return { path: BASE + p, mode: '100644', type: 'blob', sha: PEND[p] };
            }));
            return gh('POST', '/git/trees', { base_tree: commit.tree.sha, tree: tree })
              .then(function (t) {
                return gh('POST', '/git/commits', {
                  message: 'Панель ЛедАвто: ' + (note || 'обновление сайта'),
                  tree: t.sha,
                  parents: [head]
                });
              })
              .then(function (c) {
                return gh('PATCH', '/git/refs/heads/' + BRANCH, { sha: c.sha, force: false });
              })
              .then(function () {
                pend.forEach(function (p) { delete PEND[p]; });
                return listBackups().then(function (bks) {
                  return { ok: true, data: nextData, backups: bks, when: hm() };
                }, function () {
                  return { ok: true, data: nextData, when: hm() };
                });
              }, function (x) {
                if (x instanceof Fail && (x.status === 422 || x.status === 409) && ++tries < 5) {
                  return attempt();
                }
                throw x;
              });
          });
        });
      }
      return attempt();
    });
  }

  var ACT = {
    load: function () {
      return Promise.all([getFile('data/site.js', BRANCH), listBackups()]).then(function (res) {
        var d = parseSiteJs(res[0]);
        if (!d) return { ok: false, error: 'Не удалось прочитать data/site.js на сервере' };
        return { ok: true, data: d, backups: res[1] };
      });
    },
    save: function (body) {
      var d = body && body.data;
      if (!d || !d.services || !d.works || !d.reviews || !d.hero || !d.contacts) {
        return Promise.resolve({ ok: false, error: 'Неполный пакет данных' });
      }
      var note = String(body.note || 'обновление сайта').replace(/[\r\n]+/g, ' ').trim().slice(0, 90);
      return commitSite(d, note);
    },
    restore: function (body) {
      var f = String((body && body.file) || '');
      var m = /^site_([0-9a-f]{40})$/.exec(f);
      if (!m) return Promise.resolve({ ok: false, error: 'Некорректная версия для отката' });
      return getFile('data/site.js', m[1]).then(function (raw) {
        var old = parseSiteJs(raw);
        if (!old) return { ok: false, error: 'Не удалось прочитать старую версию' };
        return commitSite(old, 'откат к версии ' + m[1].slice(0, 7));
      });
    },
    upload: function (fd) {
      var f = fd && fd.get ? fd.get('photo') : null;
      if (!f || !f.size) return Promise.resolve({ ok: false, error: 'Фото не получено, попробуйте ещё раз' });
      if (f.size > 15 * 1024 * 1024) return Promise.resolve({ ok: false, error: 'Слишком большой файл, максимум 15 МБ' });
      return f.arrayBuffer().then(function (buf) {
        var u = new Uint8Array(buf), ext = '';
        if (u[0] === 0xFF && u[1] === 0xD8 && u[2] === 0xFF) ext = 'jpg';
        else if (u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4E && u[3] === 0x47) ext = 'png';
        else if (String.fromCharCode.apply(null, u.subarray(0, 4)) === 'RIFF' &&
                 String.fromCharCode.apply(null, u.subarray(8, 12)) === 'WEBP') ext = 'webp';
        if (!ext) return { ok: false, error: 'Поддерживаются только фото JPG, PNG и WebP' };
        var t = new Date(), z = function (n) { return (n < 10 ? '0' : '') + n; };
        var rnd = Array.from(crypto.getRandomValues(new Uint8Array(3))).map(function (b) {
          return (b < 16 ? '0' : '') + b.toString(16);
        }).join('');
        var name = 'img/u/up-' + t.getFullYear() + z(t.getMonth() + 1) + z(t.getDate()) + '-' +
          z(t.getHours()) + z(t.getMinutes()) + z(t.getSeconds()) + '-' + rnd + '.' + ext;
        return gh('POST', '/git/blobs', { content: b64(u), encoding: 'base64' }).then(function (bl) {
          PEND[name] = bl.sha;
          PIC[name] = URL.createObjectURL(new Blob([buf], { type: ext === 'jpg' ? 'image/jpeg' : 'image/' + ext }));
          return { ok: true, src: name };
        });
      });
    }
  };

  function reply(obj, status) {
    return new Response(JSON.stringify(obj), {
      status: status || 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }

  function route(url, opt) {
    var action = new URLSearchParams(url.split('?')[1] || '').get('do') || '';
    if (!ACT[action]) return Promise.resolve(reply({ ok: false, error: 'Неизвестное действие' }, 400));
    var body = opt.body, parsed = {};
    if (typeof body === 'string') {
      try { parsed = JSON.parse(body) || {}; } catch (e) { parsed = {}; }
    }
    return ACT[action](action === 'upload' ? body : parsed).then(
      function (r) { return reply(r); },
      function (x) {
        if (x instanceof Fail) {
          if (x.status === 401) { forget(); return reply({ ok: false, error: 'Нужно войти заново' }, 401); }
          if (x.status === 403 || x.status === 404) {
            return reply({ ok: false, error: 'Ключ доступа истёк или нет прав на запись. Напишите разработчику' });
          }
          if (x.status === 422 || x.status === 409) {
            return reply({ ok: false, error: 'Сайт как раз сохраняли с другого устройства, повторите через минуту' });
          }
          return reply({ ok: false, error: 'Ошибка сохранения (' + x.status + '), повторите через минуту' });
        }
        throw x;
      }
    );
  }

  /* ── ВХОД И ШИФРОВАНИЕ ── */
  function remember(t) {
    try { localStorage.setItem(STORE, JSON.stringify({ t: t, exp: Date.now() + MONTH })); } catch (e) {}
  }
  function forget() {
    try { localStorage.removeItem(STORE); } catch (e) {}
  }
  function savedToken() {
    try {
      var o = JSON.parse(localStorage.getItem(STORE) || 'null');
      return o && o.t && o.exp > Date.now() ? o.t : '';
    } catch (e) { return ''; }
  }

  function unlock(pass) {
    var env = window.LA_KEY || [], enc = new TextEncoder();
    return crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      var i = 0;
      function next() {
        if (i >= env.length) return '';
        var k = env[i++];
        return crypto.subtle.deriveKey(
          { name: 'PBKDF2', salt: unb64(k.s), iterations: k.n, hash: 'SHA-256' },
          base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']
        )
          .then(function (key) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(k.i) }, key, unb64(k.c)); })
          .then(function (plain) { return new TextDecoder().decode(plain); }, next);
      }
      return next();
    });
  }

  function boot() {
    document.body.className = 'app';
    window.CSRF = 'gh';
    window.LA_BASE = '../';
    window.LA_SITE_URL = '../index.html';
    window.LA_LAG = 'сайт обновится за 1-2 минуты';
    window.LA_SRC = function (p) {
      if (PIC[p]) return PIC[p];
      return p.indexOf('img/u/') === 0 ? RAW + p : '../' + p;
    };
    window.fetch = function (u, o) {
      if (typeof u === 'string' && u.indexOf('api.php?') === 0) return route(u, o || {});
      return nf(u, o);
    };
    ['icons.js', 'app.js'].reduce(function (p, f) {
      return p.then(function () {
        return new Promise(function (ok, bad) {
          var s = document.createElement('script');
          s.src = f + '?v=' + (window.LA_V || 1);
          s.onload = ok;
          s.onerror = bad;
          document.body.appendChild(s);
        });
      });
    }, Promise.resolve());
  }

  if (/[?&]out=1/.test(location.search)) {
    forget();
    location.replace('./');
    return;
  }

  TOKEN = savedToken();
  if (TOKEN) {
    boot();
    return;
  }

  var form = document.querySelector('.lform');
  var err = form.querySelector('.err');
  var btn = form.querySelector('button');
  document.body.className = 'login';

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var login = (form.querySelector('#u').value || '').trim().toLowerCase();
    var pass = form.querySelector('#p').value || '';
    err.hidden = true;
    btn.disabled = true;
    btn.textContent = 'Проверяю...';
    var fail = function (t) {
      err.textContent = t;
      err.hidden = false;
      btn.disabled = false;
      btn.textContent = 'Войти в панель';
    };
    Promise.resolve().then(function () { return unlock(login + ':' + pass); }).then(function (t) {
      if (!t) return setTimeout(function () { fail('Неверный логин или пароль'); }, 400);
      TOKEN = t;
      return gh('GET', '/git/ref/heads/' + BRANCH).then(function () {
        remember(t);
        boot();
      }, function (x) {
        TOKEN = '';
        fail(x instanceof Fail && (x.status === 401 || x.status === 403)
          ? 'Логин и пароль верные, но ключ доступа истёк. Напишите разработчику'
          : 'Нет связи с сервером, проверьте интернет');
      });
    }, function () {
      fail('Откройте панель в Chrome или Safari для входа');
    });
  });
})();
