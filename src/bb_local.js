/* B-Board 단독 실행판 (Windows · 아이패드) — 서버 대신 이 기기 안에 저장
   - 인트라넷 B-Board 코드(mind/md_*.js)를 그대로 쓰고, 그 코드가 부르는 /mind/api/… 를 여기서 가로채 처리
   - 보드 · 파일은 IndexedDB('bboard')에 저장 (인터넷 · 사내망 없이 동작)
   - .bboard = zip(board.json + files/…) — 인트라넷 [파일로 저장] · [파일 열기] 와 같은 형식 */
(function () {
  'use strict';
  var VER = 'v1.0.1';
  var TEMPLATES = [['blank', '빈 보드', '아무것도 없는 넓은 보드'], ['brainstorm', '브레인스토밍', '사람별 칼럼에 포스트잇을 붙여 아이디어 모으기'],
    ['mindmap', '마인드맵', '가운데 주제에서 가지를 뻗어 생각 정리'], ['concept', '컨셉 맵', '개념 상자와 관계 화살표로 구조 그리기'],
    ['flow', '플로우차트', '시작 → 처리 → 판단 → 끝 흐름도'], ['process', '프로세스 맵', '담당(스윔레인)별로 나눈 업무 흐름'], ['retro', '회고 (KPT)', 'Keep · Problem · Try 세 칸']];
  var IMG_EXT = /^(png|jpg|jpeg|gif|webp)$/, VID_EXT = /^(mp4|webm|mov|m4v)$/,
      DOC_EXT = /^(pdf|ppt|pptx|doc|docx|xls|xlsx|csv|txt|hwp|hwpx|key|pages|numbers|zip|7z|rar|psd|ai|fbx|obj|ma|mb|blend)$/;
  var NAME_RE = /^[0-9A-Za-z_-]{1,64}\.[a-z0-9]{1,7}$/;
  var tokMeta = document.querySelector('meta[name="bb-token"]'), TOKEN = tokMeta ? tokMeta.content : '';
  var plat = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.bbhost ? 'ios' : TOKEN ? 'win' : 'web';
  var BB = window.BB = { ver: VER, platform: plat, templates: TEMPLATES };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); };
  var hex32 = function () { var a = new Uint8Array(16); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); };
  document.documentElement.classList.add('bb-' + plat);

  // ------------------------------------------------------------------ IndexedDB
  var dbP = null;
  function db() {
    if (!dbP) dbP = new Promise(function (ok, no) {
      var r = indexedDB.open('bboard', 1);
      r.onupgradeneeded = function () { var d = r.result; if (!d.objectStoreNames.contains('boards')) d.createObjectStore('boards', { keyPath: 'id' }); if (!d.objectStoreNames.contains('files')) d.createObjectStore('files'); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); };
    });
    return dbP;
  }
  function req(store, mode, fn) {
    return db().then(function (d) { return new Promise(function (ok, no) {
      var t = d.transaction(store, mode), s = t.objectStore(store), r = fn(s), out;
      if (r) r.onsuccess = function () { out = r.result; };
      t.oncomplete = function () { ok(out); }; t.onerror = t.onabort = function () { no(t.error || new Error('저장 공간 오류')); };
    }); });
  }
  var S = BB.store = {
    board: function (id) { return req('boards', 'readonly', function (s) { return s.get(id); }); },
    boards: function () { return req('boards', 'readonly', function (s) { return s.getAll(); }); },
    put: function (b) { return req('boards', 'readwrite', function (s) { return s.put(b); }); },
    del: function (id) { return req('boards', 'readwrite', function (s) { return s.delete(id); }); },
    file: function (n) { return req('files', 'readonly', function (s) { return s.get(n); }); },
    putFile: function (n, blob) { return req('files', 'readwrite', function (s) { return s.put(blob, n); }); },
    delFile: function (n) { return req('files', 'readwrite', function (s) { return s.delete(n); }); },
    fileKeys: function () { return req('files', 'readonly', function (s) { return s.getAllKeys(); }); }
  };
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (x) {}

  // ------------------------------------------------------------------ files/… ⇄ 화면용 주소(blob:)
  var REF = /(^|[^\w\/.-])files\/([0-9A-Za-z_-]{1,64}\.[a-z0-9]{1,7})/g;
  var name2url = {}, url2name = {};
  function refsOf(items) { var out = {}, s = JSON.stringify(items || {}), m; REF.lastIndex = 0; while ((m = REF.exec(s))) out[m[2]] = 1; return Object.keys(out); }
  function liveUrl(name, blob) { if (!name2url[name]) { var u = URL.createObjectURL(blob); name2url[name] = u; url2name[u] = name; } return name2url[name]; }
  function toLive(d) { return JSON.parse(JSON.stringify(d).replace(REF, function (m, p, n) { return p + (name2url[n] || 'files/' + n); })); }
  function toStore(d) { return JSON.parse(JSON.stringify(d).replace(/blob:[^"\\\s)]+/g, function (u) { return url2name[u] ? 'files/' + url2name[u] : u; })); }
  function mimeOf(n) { var e = n.split('.').pop(); return { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/mp4', webm: 'video/webm', pdf: 'application/pdf', txt: 'text/plain' }[e] || 'application/octet-stream'; }
  function loadFiles(names) {
    return Promise.all(names.filter(function (n) { return !name2url[n]; }).map(function (n) {
      return S.file(n).then(function (b) { if (b) liveUrl(n, b.type ? b : new Blob([b], { type: mimeOf(n) })); });
    }));
  }

  // ------------------------------------------------------------------ 지금 연 보드 (서버 흉내)
  var cur = null, saveT = 0;
  function saveSoon() { clearTimeout(saveT); saveT = setTimeout(saveNow, 400); }
  function saveNow() { clearTimeout(saveT); if (!cur) return Promise.resolve(); cur.updated = Date.now(); return S.put(cur).catch(function (e) { toast('이 기기에 저장하지 못했습니다: ' + e.message); }); }
  function meta() { return { id: cur.id, title: cur.title, owner_id: 1, team_access: 'none', rev: cur.rev, role: 'owner', members: [] }; }
  function J(o, st) { return new Response(JSON.stringify(o), { status: st || 200, headers: { 'Content-Type': 'application/json' } }); }
  function bodyOf(init) { try { return typeof init.body === 'string' ? JSON.parse(init.body) : {}; } catch (x) { return {}; } }
  function markDirty() { if (!cur) return; cur.fileDirty = true; cur.rev++; saveSoon(); fileBadge(); }

  function api(path, init) {
    var m = /^api\/([^\/]+)\/([a-z]+)/.exec(path), op = m && m[2], b;
    if (!m || !cur) return Promise.resolve(J({ error: '단독 실행판에서는 지원하지 않습니다.' }, 404));
    if (op === 'state') return Promise.resolve(J({ ok: true, meta: meta(), rev: cur.rev, peers: [], comments: [],
      users: [{ id: 1, name: '나', av: '' }], items: Object.keys(cur.items).map(function (k) { return { id: k, d: toLive(cur.items[k]), rev: cur.rev, del: 0, by: 1 }; }) }));
    if (op === 'sync') return Promise.resolve(J({ ok: true, rev: cur.rev, peers: [] }));
    if (op === 'ops') {
      b = bodyOf(init);
      (b.ops || []).forEach(function (o) { if (!o || !o.id) return; if (o.op === 'del') delete cur.items[o.id]; else if (o.data) cur.items[o.id] = toStore(o.data); });
      markDirty(); return Promise.resolve(J({ ok: true, rev: cur.rev }));
    }
    if (op === 'meta') { b = bodyOf(init); if (b.title) { cur.title = String(b.title).slice(0, 80); markDirty(); setDocTitle(); } return Promise.resolve(J({ ok: true, meta: meta() })); }
    if (op === 'thumb') { b = bodyOf(init); if (b.png) { cur.thumb = b.png; saveSoon(); } return Promise.resolve(J({ ok: true })); }
    if (op === 'upload') {
      var f = init.body && init.body.get ? init.body.get('file') : null;
      if (!f) return Promise.resolve(J({ error: '파일이 없습니다.' }, 400));
      var ext = ((f.name || '').split('.').pop() || '').toLowerCase();
      if (!(IMG_EXT.test(ext) || VID_EXT.test(ext) || DOC_EXT.test(ext))) { ext = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'video/quicktime': 'mov', 'video/mp4': 'mp4', 'video/webm': 'webm' })[f.type] || ''; }
      if (!ext) return Promise.resolve(J({ error: '올릴 수 없는 형식입니다.' }, 400));
      var name = hex32() + '.' + ext, blob = f.type ? f : new Blob([f], { type: mimeOf(name) });
      return S.putFile(name, blob).then(function () { return J({ ok: true, url: liveUrl(name, blob), ext: ext, size: f.size, name: f.name }); },
        function (e) { return J({ error: '이 기기에 저장 공간이 부족합니다: ' + e.message }, 507); });
    }
    return Promise.resolve(J({ error: '단독 실행판에서는 지원하지 않습니다 (인터넷 · 공유 기능).' }, 404));
  }
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var u = typeof input === 'string' ? input : (input && input.url) || '';
    if (u.indexOf(location.origin + '/mind/') === 0) u = u.slice(location.origin.length);
    if (u.indexOf('/mind/') === 0 && u.indexOf('/mind/vendor/') !== 0) return api(u.slice(6), init || {});
    return realFetch(input, init);
  };

  // ------------------------------------------------------------------ .bboard 만들기 · 읽기
  function exportBlob(rec) {
    var names = refsOf(rec.items), entries = [], items = Object.keys(rec.items).filter(function (k) { return k !== 'timer'; }).map(function (k) { return { id: k, d: rec.items[k] }; });
    var doc = { format: 'bboard', v: 1, title: rec.title, app: 'B-Board ' + plat + ' ' + VER, at: new Date().toISOString(), bbid: rec.id, items: items };
    if (rec.origin) doc.origin = rec.origin;
    entries.push({ name: 'board.json', data: JSON.stringify(doc) });
    return Promise.all(names.map(function (n) { return S.file(n).then(function (b) { if (b) entries.push({ name: 'files/' + n, data: b }); }); }))
      .then(function () { return BBZip.write(entries); });
  }
  BB.exportBlob = exportBlob;
  function parseFile(buf) {
    var u8 = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
    if (u8[0] === 0x50 && u8[1] === 0x4B) return BBZip.read(buf).then(function (fs) {
      if (!fs['board.json']) throw new Error('board.json 이 없는 파일입니다.');
      return { doc: JSON.parse(new TextDecoder().decode(fs['board.json'])), files: fs };
    });
    return Promise.resolve({ doc: JSON.parse(new TextDecoder().decode(buf).replace(/^﻿/, '')), files: {} });   // 예전 [JSON 내보내기]
  }
  /* buf: ArrayBuffer, info: {name, path} → 라이브러리 보드 id */
  function importBuf(buf, info) {
    info = info || {};
    return parseFile(buf).catch(function () { throw new Error('B-Board 파일(.bboard)이 아닙니다.'); }).then(function (p) {
      var doc = p.doc;
      if (!doc || !Array.isArray(doc.items) || !(doc.format === 'bboard' || doc.mindboard)) throw new Error('B-Board 파일(.bboard)이 아닙니다.');
      return S.boards().then(function (all) {
        var ex = null;
        if (info.path) ex = all.filter(function (b) { return b.file && b.file.path && b.file.path.toLowerCase() === info.path.toLowerCase(); })[0] || null;
        if (!ex && doc.bbid) ex = all.filter(function (b) { return b.id === doc.bbid && !(b.file && b.file.path && info.path && b.file.path !== info.path); })[0] || null;
        if (ex && ex.fileDirty && Object.keys(ex.items).length && !confirm('"' + ex.title + '" 보드에 파일로 저장하지 않은 변경이 있습니다.\n\n[확인] 파일 내용으로 열기 (저장 안 한 변경은 버림)\n[취소] 보드에 있던 내용 그대로 열기')) return ex.id;
        var rec = ex || { id: 'b' + uid(), created: Date.now() };
        var jobs = Object.keys(p.files).map(function (fn) {
          var n = fn.replace(/^files\//, '');
          if (fn.indexOf('files/') !== 0 || !NAME_RE.test(n)) return null;
          return S.putFile(n, new Blob([p.files[fn]], { type: mimeOf(n) }));
        });
        return Promise.all(jobs).then(function () {
          rec.items = {}; doc.items.forEach(function (it) { if (it && it.id && it.d && typeof it.d === 'object' && it.id !== 'timer') rec.items[String(it.id).slice(0, 40)] = it.d; });
          rec.title = String(doc.title || (info.name || '').replace(/\.(bboard|json)$/i, '') || '가져온 보드').slice(0, 80);
          rec.origin = doc.origin || rec.origin || null; rec.rev = (rec.rev || 0) + 1; rec.updated = Date.now();
          rec.file = info.name ? { name: info.name, path: info.path || '' } : (rec.file || null); rec.fileDirty = false;
          return S.put(rec).then(function () { return rec.id; });
        });
      });
    });
  }
  BB.importBuf = importBuf;

  // ------------------------------------------------------------------ 파일 저장 · 열기 (기기별)
  function winApi(path, body, type) {
    return realFetch('/api/' + path, { method: 'POST', headers: { 'X-BB-Token': TOKEN, 'Content-Type': type || 'application/json' }, body: body }).then(function (r) {
      if (!r.ok) return r.text().then(function (t) { throw new Error(t || ('오류 ' + r.status)); }); return r;
    });
  }
  function safeName(t) { return (String(t || '보드').replace(/[\\\/:*?"<>|\r\n]+/g, '_').trim() || '보드').slice(0, 100) + '.bboard'; }
  function deliver(blob, name) {   // 아이패드 · 웹: 공유(파일에 저장) 또는 내려받기
    var file = new File([blob], name, { type: 'application/zip' });
    if (plat === 'web' && navigator.canShare && navigator.share && /iPad|iPhone|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document && navigator.canShare({ files: [file] }))
      return navigator.share({ files: [file], title: name }).catch(function (e) { if (e && e.name === 'AbortError') throw e; return download(blob, name); });
    return download(blob, name);
  }
  function download(blob, name) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 60000); return Promise.resolve();
  }
  function saveRec(rec, asNew) {
    toast('파일을 만드는 중…');
    return exportBlob(rec).then(function (blob) {
      var name = rec.file && rec.file.name || safeName(rec.title);
      if (plat === 'win') {
        var pathP = !asNew && rec.file && rec.file.path ? Promise.resolve(rec.file.path)
          : winApi('dialog/save', JSON.stringify({ name: safeName(rec.title), dir: rec.file && rec.file.path || '' })).then(function (r) { return r.json(); }).then(function (j) { return j.path || null; });
        return pathP.then(function (path) {
          if (!path) return false;
          return winApi('save?p=' + encodeURIComponent(path), blob, 'application/zip').then(function () { rec.file = { name: path.split(/[\\\/]/).pop(), path: path }; return true; });
        });
      }
      return deliver(blob, name).then(function () { rec.file = { name: name, path: '' }; return true; });
    }).then(function (ok) {
      if (!ok) return false;
      rec.fileDirty = false; return S.put(rec).then(function () { if (cur && cur.id === rec.id) { cur.file = rec.file; cur.fileDirty = false; fileBadge(); setDocTitle(); } toast('저장했습니다: ' + rec.file.name); return true; });
    }).catch(function (e) { if (e && e.name === 'AbortError') return false; toast('저장하지 못했습니다: ' + e.message); return false; });
  }
  function pickOpen() {   // → Promise<{buf, name, path}|null>
    if (plat === 'win') return winApi('dialog/open', '{}').then(function (r) { return r.json(); }).then(function (j) { return j.path ? readPath(j.path) : null; });
    return new Promise(function (ok) {
      var i = document.createElement('input'); i.type = 'file';
      if (!(/iPad|iPhone/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))) i.accept = '.bboard,.json,application/zip';   // 아이패드는 확장자 필터를 걸면 .bboard 가 흐리게 나옴
      i.onchange = function () { var f = i.files[0]; if (!f) return ok(null); f.arrayBuffer().then(function (b) { ok({ buf: b, name: f.name, path: '' }); }); };
      document.body.appendChild(i); i.style.display = 'none'; i.click(); setTimeout(function () { i.remove(); }, 120000);
    });
  }
  function readPath(path) {
    return realFetch('/api/read?p=' + encodeURIComponent(path), { headers: { 'X-BB-Token': TOKEN } }).then(function (r) {
      if (!r.ok) return r.text().then(function (t) { throw new Error(t || '파일을 읽지 못했습니다.'); });
      return r.arrayBuffer().then(function (b) { return { buf: b, name: path.split(/[\\\/]/).pop(), path: path }; });
    });
  }
  function openFlow() {
    return pickOpen().then(function (f) { if (!f) return; return importBuf(f.buf, f).then(function (id) { go(id); }); })
      .catch(function (e) { toast(e.message); });
  }
  BB.openIncoming = function (url, name) {   // 아이패드 앱: 파일 앱에서 .bboard 를 눌러 들어온 것
    return realFetch(url).then(function (r) { return r.arrayBuffer(); }).then(function (b) { return importBuf(b, { name: name }); }).then(function (id) { go(id); }).catch(function (e) { toast(e.message); });
  };

  // ------------------------------------------------------------------ 이동
  function go(id, tpl) {
    var qs = tpl && tpl !== 'blank' ? '?tpl=' + encodeURIComponent(tpl) : '', u = location.pathname + qs + (id ? '#b=' + id : '#home');
    if (location.search !== qs) { location.replace(u); return; }   // 주소가 바뀌면 새로 읽힘
    location.replace(u); if (cur || !id) location.reload(); else start();
  }
  function newBoard(tpl) {
    var t = TEMPLATES.filter(function (x) { return x[0] === tpl; })[0];
    var rec = { id: 'b' + uid(), title: t && tpl !== 'blank' ? t[1] : '새 보드', created: Date.now(), updated: Date.now(), items: {}, rev: 1, file: null, fileDirty: false };
    return S.put(rec).then(function () { go(rec.id, tpl); });
  }
  function toast(t) { if (window.MD && MD.toast && cur && !$('#mdApp').hidden) return MD.toast(t); var el = $('#bbToast'); if (!el) return; el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove('on'); }, 3500); }
  BB.toast = toast;

  // ------------------------------------------------------------------ 보드 화면
  function setDocTitle() { if (cur) document.title = (cur.fileDirty && cur.file ? '● ' : '') + (cur.title || '보드') + ' · B-Board'; }
  function fileBadge() {
    var el = $('#bbFile'); if (!el || !cur) return;
    var nm = cur.file && cur.file.name;
    el.innerHTML = nm ? esc(nm) + (cur.fileDirty ? ' <i>● 저장 안 됨</i>' : '') : '<i>' + (plat === 'win' ? '파일로 저장 안 됨' : '이 기기에 저장됨') + '</i>';
    el.title = (cur.file && cur.file.path || nm || '') + (plat === 'win' ? '\n누르면 저장 (Ctrl+S)' : '\n누르면 .bboard 파일로 저장 (파일 앱 · 메일로 보내기)');
    el.classList.toggle('dirty', !!(cur.fileDirty && cur.file)); setDocTitle();
  }
  var host = {
    menu: function (html) {
      var d = document.createElement('div'); d.innerHTML = html; var m = d.firstElementChild;
      ['exportBB', 'openBB', 'intoBB', 'copyBoard', 'delBoard', 'toggleRes', 'appSettings'].forEach(function (a) { var x = m.querySelector('[data-act="' + a + '"]'); if (x) x.remove(); });
      Array.prototype.forEach.call(m.querySelectorAll('a[href]'), function (a) { a.remove(); });
      var fs = '<button data-act="bbSave">파일로 저장 (Ctrl+S)</button><button data-act="bbSaveAs">다른 이름으로 저장…</button><button data-act="bbOpen">파일 열기… (Ctrl+O)</button>' +
        '<button data-act="bbDup">사본 만들기</button><hr><button data-act="bbNew">새 보드</button><button data-act="bbHome">내 보드 목록</button><hr>';
      m.insertAdjacentHTML('afterbegin', fs);
      var kids = Array.prototype.slice.call(m.children), prevHr = true;
      kids.forEach(function (k) { var hr = k.tagName === 'HR'; if (hr && prevHr) k.remove(); prevHr = hr; });
      if (m.lastElementChild && m.lastElementChild.tagName === 'HR') m.lastElementChild.remove();
      m.insertAdjacentHTML('beforeend', '<hr><div class="bbver">B-Board ' + VER + ' · ' + ({ win: 'Windows', ios: '아이패드 앱', web: '오프라인 웹 앱' })[plat] + '</div>');
      return m.outerHTML;
    },
    act: function (a) {
      if (!/^bb/.test(a)) return false;
      MD.closeMenus();
      var flushed = function () { return MD.flush().then(saveNow); };
      if (a === 'bbSave' || a === 'bbSaveAs') flushed().then(function () { saveRec(cur, a === 'bbSaveAs'); });
      else if (a === 'bbOpen') flushed().then(openFlow);
      else if (a === 'bbNew') flushed().then(function () { newBoard('blank'); });
      else if (a === 'bbHome') flushed().then(function () { go(null); });
      else if (a === 'bbDup') flushed().then(function () { var c = JSON.parse(JSON.stringify(cur)); c.id = 'b' + uid(); c.title = (cur.title + ' (사본)').slice(0, 80); c.file = null; c.fileDirty = false; c.created = c.updated = Date.now(); return S.put(c).then(function () { go(c.id); }); });
      return true;
    }
  };
  function loadScript(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { no(new Error(src)); }; document.body.appendChild(s); }); }
  function openBoard(id) {
    return S.board(id).then(function (rec) {
      if (!rec) { go(null); return; }
      cur = rec; cur.items = cur.items || {}; cur.rev = cur.rev || 1;
      return loadFiles(refsOf(cur.items)).then(function () {
        document.documentElement.classList.add('bb-board'); $('#bbHome').hidden = true; $('#mdApp').hidden = false;
        $('#mdTitle').value = cur.title;
        window.MD_BOOT = { bid: cur.id, role: 'owner', me: { id: 1, name: '나', color: '#E0161B', av: '', admin: false }, templates: TEMPLATES, ver: VER, solo: 1,
          vendor: new URL('vendor/pdfjs/', location.href).href };
        fileBadge();
        return loadScript('mind/md_core.js').then(function () { window.MD.host = host; return loadScript('mind/md_view.js'); }).then(function () { return loadScript('mind/md_ui.js'); });
      });
    }).catch(function (e) { alert('보드를 열지 못했습니다: ' + e.message); });
  }

  // ------------------------------------------------------------------ 내 보드 목록 (첫 화면)
  function fmtDate(t) { var d = new Date(t || 0), p = function (n) { return ('0' + n).slice(-2); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }
  function renderHome() {
    document.title = 'B-Board';
    var h = $('#bbHome'); h.hidden = false; $('#mdApp').hidden = true;
    return S.boards().then(function (all) {
      all.sort(function (a, b) { return (b.updated || 0) - (a.updated || 0); });
      var q = ($('#bbQ') && $('#bbQ').value || '').trim().toLowerCase();
      var list = all.filter(function (b) { return !q || (b.title || '').toLowerCase().indexOf(q) >= 0 || (b.file && (b.file.name || '').toLowerCase().indexOf(q) >= 0); });
      $('#bbList').innerHTML = list.length ? list.map(function (b) {
        var n = Object.keys(b.items || {}).filter(function (k) { return k !== 'timer' && k !== 'bgcfg'; }).length;
        return '<div class="bbcard" data-open="' + esc(b.id) + '"><div class="bbth"' + (b.thumb ? ' style="background-image:url(' + esc(b.thumb) + ')"' : '') + '>' + (b.thumb ? '' : '<span>B</span>') + '</div>' +
          '<div class="bbcb"><b>' + esc(b.title || '보드') + '</b><small>' + fmtDate(b.updated) + ' · 항목 ' + n + '</small>' +
          '<small class="bbfn">' + (b.file ? esc(b.file.name) + (b.fileDirty ? ' <i>● 저장 안 됨</i>' : '') : '파일로 저장 안 함') + (b.origin ? ' · <span class="bborg" title="인트라넷에서 저장한 보드 — 인트라넷 [파일 열기]로 올리면 원래 보드에 반영">인트라넷</span>' : '') + '</small></div>' +
          '<button class="bbmore" data-more="' + esc(b.id) + '" title="더 보기">⋯</button></div>';
      }).join('') : '<div class="bbempty">' + (q ? '찾는 보드가 없습니다.' : '아직 보드가 없습니다. [새 보드] 를 누르거나 .bboard 파일을 여세요.') + '</div>';
    });
  }
  function homeMenu(id, btn) {
    var p = $('#bbPop'), r = btn.getBoundingClientRect();
    p.innerHTML = '<button data-h="save">파일로 저장</button><button data-h="rename">이름 바꾸기</button><button data-h="dup">사본 만들기</button><hr><button data-h="del" class="danger">지우기</button>';
    p.dataset.id = id; p.hidden = false; p.style.left = Math.max(8, Math.min(innerWidth - 190, r.right - 180)) + 'px'; p.style.top = Math.min(innerHeight - 170, r.bottom + 4) + 'px';
  }
  function gcFiles() {
    return S.boards().then(function (all) {
      var used = {}; all.forEach(function (b) { refsOf(b.items).forEach(function (n) { used[n] = 1; }); });
      return S.fileKeys().then(function (ks) { return Promise.all(ks.filter(function (k) { return !used[k]; }).map(S.delFile)); });
    }).catch(function () {});
  }
  function homeAct(h, id) {
    $('#bbPop').hidden = true;
    return S.board(id).then(function (b) {
      if (!b) return;
      if (h === 'save') return saveRec(b, false).then(renderHome);
      if (h === 'rename') { var t = prompt('보드 이름', b.title); if (!t || !t.trim()) return; b.title = t.trim().slice(0, 80); b.fileDirty = !!b.file; return S.put(b).then(renderHome); }
      if (h === 'dup') { var c = JSON.parse(JSON.stringify(b)); c.id = 'b' + uid(); c.title = (b.title + ' (사본)').slice(0, 80); c.file = null; c.fileDirty = false; c.created = c.updated = Date.now(); return S.put(c).then(renderHome); }
      if (h === 'del') { if (!confirm('"' + b.title + '" 보드를 이 기기에서 지울까요?' + (b.file && !b.fileDirty ? '\n(저장한 .bboard 파일은 그대로 남습니다)' : '\n파일로 저장하지 않은 내용은 되살릴 수 없습니다.'))) return; return S.del(id).then(gcFiles).then(renderHome); }
    });
  }
  function initHome() {
    $('#bbTpl').innerHTML = TEMPLATES.map(function (t) { return '<button class="bbt" data-tpl="' + t[0] + '"><span class="tpi tpi-' + t[0] + '"></span><b>' + esc(t[1]) + '</b><small>' + esc(t[2]) + '</small></button>'; }).join('');
    $('#bbVer').textContent = VER + ' · ' + ({ win: 'Windows', ios: '아이패드 앱', web: '오프라인 웹 앱' })[plat];
    document.addEventListener('click', function (e) {
      if (!$('#bbHome') || $('#bbHome').hidden) return;
      var t = e.target.closest('[data-tpl]'); if (t) return newBoard(t.dataset.tpl);
      var mo = e.target.closest('[data-more]'); if (mo) { e.stopPropagation(); return homeMenu(mo.dataset.more, mo); }
      var hh = e.target.closest('#bbPop [data-h]'); if (hh) return homeAct(hh.dataset.h, $('#bbPop').dataset.id);
      if (!e.target.closest('#bbPop')) $('#bbPop').hidden = true;
      var o = e.target.closest('[data-open]'); if (o) return go(o.dataset.open);
      if (e.target.closest('[data-bb="open"]')) return openFlow();
      if (e.target.closest('[data-bb="new"]')) return newBoard('blank');
    });
    $('#bbQ').addEventListener('input', renderHome);
    // 끌어 놓아 열기 (Windows · 웹)
    document.addEventListener('dragover', function (e) { if (!$('#bbHome').hidden && e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') >= 0) e.preventDefault(); });
    document.addEventListener('drop', function (e) {
      if ($('#bbHome').hidden) return; var f = e.dataTransfer && e.dataTransfer.files[0]; if (!f) return; e.preventDefault();
      f.arrayBuffer().then(function (b) { return importBuf(b, { name: f.name }); }).then(function (id) { go(id); }).catch(function (x) { toast(x.message); });
    });
  }

  // ------------------------------------------------------------------ 시작
  window.addEventListener('keydown', function (e) {
    var k = (e.key || '').toLowerCase(), c = e.ctrlKey || e.metaKey;
    if (!c || e.altKey) return;
    if (k === 's' && cur) { e.preventDefault(); e.stopPropagation(); host.act(e.shiftKey ? 'bbSaveAs' : 'bbSave'); }
    else if (k === 'o') { e.preventDefault(); e.stopPropagation(); if (cur) host.act('bbOpen'); else openFlow(); }
  }, true);
  window.addEventListener('beforeunload', function (e) {
    if (cur) { try { cur.items && saveNow(); } catch (x) {} }
    if (plat === 'win' && cur && cur.file && cur.fileDirty) { e.preventDefault(); e.returnValue = ''; }
  });
  if (plat === 'win') {   // 프로그램(로컬 서버)이 창이 열려 있는 동안만 켜져 있게
    var WIN = uid(), ping = function () { realFetch('/api/ping', { method: 'POST', headers: { 'X-BB-Token': TOKEN, 'X-BB-Win': WIN } }).catch(function () {}); };
    ping(); setInterval(ping, 5000);
    window.addEventListener('pagehide', function () { try { navigator.sendBeacon('/api/bye?t=' + encodeURIComponent(TOKEN) + '&w=' + WIN); } catch (x) {} });
  }
  function start() {
    var hm = /#b=([\w-]+)/.exec(location.hash), qs = new URLSearchParams(location.search), open = qs.get('open');
    if (open && plat === 'win') {   // 탐색기에서 .bboard 를 두 번 클릭 → 프로그램이 경로를 넘겨 줌
      history.replaceState(null, '', location.pathname);
      return realFetch('/api/opened?k=' + encodeURIComponent(open), { headers: { 'X-BB-Token': TOKEN } }).then(function (r) { return r.json(); })
        .then(function (j) { return readPath(j.path); }).then(function (f) { return importBuf(f.buf, f); }).then(function (id) { go(id); })
        .catch(function (e) { initHome(); renderHome(); toast(e.message); });
    }
    if (hm) return openBoard(hm[1]);
    initHome(); renderHome(); gcFiles();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
