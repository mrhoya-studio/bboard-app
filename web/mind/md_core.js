/* B-Board (구 MindBoard) v15.5 — 상태 · 서버 동기화 · 되돌리기 · 기하 · 마인드맵 정렬 · 템플릿 */
(function () {
  'use strict';
  var B = window.MD_BOOT || {};
  var MD = window.MD = {
    bid: B.bid, me: B.me || {}, role: B.role || 'view', meta: {}, users: {}, items: {}, comments: {},
    rev: 0, peers: [], sel: new Set(), view: { x: 0, y: 0, z: 1 }, tool: 'select', toolOpt: {},
    L: {},            // 마인드맵 노드 계산 위치 {id:{x,y,w,h}}
    H: {},            // 글자 항목 실제 높이
    showResolved: false, editing: null, hooks: {}
  };
  MD.canEdit = function () { return MD.role === 'owner' || MD.role === 'edit'; };
  MD.canComment = function () { return !B.solo && (MD.canEdit() || MD.role === 'comment'); };   // v18.20 B.solo = 단독 실행판(댓글 없음)
  MD.$ = function (s, r) { return (r || document).querySelector(s); };
  MD.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  MD.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  MD.uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  MD.clone = function (o) { return o == null ? o : JSON.parse(JSON.stringify(o)); };
  MD.uname = function (id) { var u = MD.users[id]; return u ? u.name : '알 수 없음'; };
  MD.emit = function (k, a) { (MD.hooks[k] || []).forEach(function (f) { f(a); }); };
  MD.on = function (k, f) { (MD.hooks[k] = MD.hooks[k] || []).push(f); };

  // ------------------------------------------------------------------ 색
  MD.STICKY = ['#FFF9B1', '#F5D128', '#FF9D48', '#D5F692', '#C9DF56', '#93D275', '#67C6C0', '#FFCEE0', '#EA94BB', '#C6A2D2', '#F0939D', '#A6CCF5', '#6CD8FA', '#9EA9FF', '#E6E6E6', '#1A1A1A'];
  MD.FILL = ['#FFFFFF', '#FFF9B1', '#FFD9A8', '#D5F692', '#C1F0E9', '#CDE3FF', '#E3D7FF', '#FFD6E4', '#F0939D', '#FFD02F', '#FF9D48', '#8FD14F', '#12CDD4', '#2D9BF0', '#9510AC', '#050038', 'transparent'];
  // v18.14 트렌드 팔레트 (6색 × 9묶음 — 2022 런웨이 컬러 스와치 참고)
  MD.TREND = [
    ['#C3D82E', '#D2D43A', '#E6E77E', '#B5DF7A', '#CDE58E', '#EEF0A8'],   // 라임 · 옐로
    ['#A57B70', '#C99A7A', '#D2A47C', '#8E6A4E', '#C29582', '#D8B2A0'],   // 브라운
    ['#CDBFA6', '#D9CEB6', '#E4DFD4', '#DCD5CA', '#E2DED8', '#ECEAE5'],   // 뉴트럴
    ['#F1D6A4', '#E8C3AA', '#F7C6AE', '#A84B5C', '#7D6A9B', '#C8B7D7'],   // 베이지 · 퍼플
    ['#F07B76', '#F2736C', '#F59C8E', '#EF6C79', '#F69DA6', '#F8B9C0'],   // 코럴 · 레드
    ['#E8659B', '#EE92B5', '#F3AAC7', '#E7A1C2', '#F1BBD3', '#EAC4E0'],   // 핑크
    ['#F47B3B', '#F79652', '#F8A23F', '#FBAF33', '#F9C540', '#F3B954'],   // 오렌지
    ['#CFC260', '#5F8B87', '#A89B6C', '#6D604F', '#9BA46F', '#8BAA70'],   // 올리브 · 그린
    ['#1E7FB7', '#1F8BC3', '#3097C2', '#138BC8', '#30A4D6', '#3BB6E1']    // 블루
  ];
  MD.INK = ['#1A1A1A', '#4262FF', '#F24726', '#12B76A', '#FAC710', '#9510AC', '#DA0063', '#8C8C8C', '#FFFFFF'];
  MD.BRANCH = ['#F24726', '#4262FF', '#12B76A', '#DA0063', '#FAC710', '#9510AC', '#FF9D48', '#12CDD4'];
  // v18.9 투명도: #RRGGBB + 0.1~1 → rgba
  MD.rgba = function (c, op) {
    if (op == null || op >= 1 || !c || c[0] !== '#' || c.length < 7) return c;
    var r = parseInt(c.substr(1, 2), 16), g = parseInt(c.substr(3, 2), 16), b = parseInt(c.substr(5, 2), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + Math.max(0.05, +op).toFixed(2) + ')';
  };
  MD.FONTS = ['맑은 고딕', '나눔고딕', '나눔명조', '나눔바른고딕', '나눔스퀘어', '나눔손글씨 펜', '나눔손글씨 붓', 'Pretendard', 'Noto Sans KR', '굴림', '돋움', '바탕', '궁서', 'Arial', 'Segoe UI', 'Georgia', 'Times New Roman', 'Consolas', 'Comic Sans MS', 'Impact'];
  MD.ffCss = function (f) { return f ? "'" + String(f).replace(/['"\\<>;&]/g, '') + "','Pretendard','Malgun Gothic',sans-serif" : ''; };
  MD.darkBg = function (c) {
    if (!c || c === 'transparent' || c[0] !== '#' || c.length < 7) return false;
    var r = parseInt(c.substr(1, 2), 16), g = parseInt(c.substr(3, 2), 16), b = parseInt(c.substr(5, 2), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 < 120;
  };

  // ------------------------------------------------------------------ 서버
  MD.api = function (url, body, raw) {
    var o = { credentials: 'same-origin', headers: { 'X-Requested-With': 'fetch', 'Accept': 'application/json' } };
    if (raw) { o.method = 'POST'; o.body = raw; }
    else if (body !== undefined) { o.method = 'POST'; o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(body); }
    return fetch(url, o).then(function (r) {
      if (r.status === 401 || (r.redirected && /\/login/.test(r.url))) { location.href = '/login?next=' + encodeURIComponent(location.pathname); throw new Error('login'); }
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.error || j.message || j.description || ('오류 ' + r.status)); e.status = r.status; throw e; } return j;
      });
    });
  };
  var base = '/mind/api/' + MD.bid;
  var queue = {}, flushT = 0, inflight = false, lastEdit = {}, syncT = 0, syncing = false, failN = 0;
  function setSync(t, err) { var s = MD.$('#mdSync'); if (s) { s.textContent = t; s.classList.toggle('err', !!err); } }
  MD.setSync = setSync;

  MD.load = function () {
    return MD.api(base + '/state').then(function (j) {
      MD.meta = j.meta; MD.role = j.meta.role; MD.rev = j.rev;
      (j.users || []).forEach(function (u) { MD.users[u.id] = u; });
      MD.items = {}; (j.items || []).forEach(function (it) { MD.items[it.id] = it.d; });
      MD.comments = {}; (j.comments || []).forEach(function (c) { MD.comments[c.id] = c; });
      MD.peers = j.peers || [];
      MD.emit('meta'); MD.emit('change', { all: true });
    });
  };

  MD.queueOp = function (id, data) {
    queue[id] = data ? { op: 'put', id: id, data: data } : { op: 'del', id: id };
    lastEdit[id] = Date.now();
    MD.flushSoon(250);
  };
  MD.flushSoon = function (ms) { clearTimeout(flushT); flushT = setTimeout(MD.flush, ms || 250); setSync('저장 중…'); };
  MD.flush = function () {
    if (inflight) { MD.flushSoon(150); return Promise.resolve(); }
    var ops = Object.keys(queue).map(function (k) { return queue[k]; });
    if (!ops.length) { setSync('저장됨'); return Promise.resolve(); }
    queue = {}; inflight = true;
    return MD.api(base + '/ops', { ops: ops }).then(function () { inflight = false; failN = 0; if (!Object.keys(queue).length) setSync('저장됨'); })
      .catch(function (e) {
        inflight = false; ops.forEach(function (o) { if (!queue[o.id]) queue[o.id] = o; });
        failN++; setSync(e.status === 403 ? '편집 권한 없음' : '저장 실패 · 다시 시도', true);
        if (e.status !== 403) MD.flushSoon(Math.min(10000, 1500 * failN)); else queue = {};
      });
  };
  MD.pending = function () { return Object.keys(queue).length > 0 || inflight; };

  // 서버에서 바뀐 것 받기 + 내 커서 알리기
  MD.cursor = null;
  MD.sync = function () {
    if (syncing) return; syncing = true;
    var body = { rev: MD.rev, cur: MD.cursor, sel: Array.from(MD.sel).slice(0, 50), edit: MD.editing || '' };
    MD.api(base + '/sync', body).then(function (j) {
      syncing = false;
      MD.peers = j.peers || []; MD.emit('peers');
      if (j.items || j.comments) {
        var now = Date.now(), ch = {};
        (j.items || []).forEach(function (it) {
          if (queue[it.id] || (lastEdit[it.id] && now - lastEdit[it.id] < 2500 && it.by === MD.me.id)) return;   // 내가 방금 고친 것은 내 화면 우선
          if (it.del) { if (MD.items[it.id]) { delete MD.items[it.id]; MD.sel.delete(it.id); ch[it.id] = 1; } }
          else if (JSON.stringify(MD.items[it.id]) !== JSON.stringify(it.d)) { MD.items[it.id] = it.d; ch[it.id] = 1; }
        });
        (j.comments || []).forEach(function (c) { if (c.del) delete MD.comments[c.id]; else MD.comments[c.id] = c; });
        if (j.meta) { var oldRole = MD.role; MD.meta = j.meta; MD.role = j.meta.role; MD.emit('meta'); if (oldRole !== MD.role) MD.emit('role'); }
        if (Object.keys(ch).length) MD.emit('change', { ids: ch, remote: true });
        if ((j.comments || []).length) MD.emit('comments');
      }
      MD.rev = Math.max(MD.rev, j.rev || 0);
    }).catch(function (e) { syncing = false; if (e.status === 404 || e.status === 403) { MD.toast('이 보드에 더 이상 들어올 수 없습니다.'); clearInterval(syncT); } });
  };
  MD.startSync = function () {
    var tick = function () { if (!document.hidden || Date.now() % 5000 < 900) MD.sync(); };
    syncT = setInterval(tick, 800);
    window.addEventListener('beforeunload', function () {
      MD.flush();
      try { navigator.sendBeacon && fetch(base + '/sync', { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' }, body: JSON.stringify({ rev: MD.rev, leave: true }) }); } catch (e) {}
    });
  };

  // ------------------------------------------------------------------ 바꾸기 · 되돌리기
  var undo = [], redo = [];
  MD.get = function (id) { return MD.items[id]; };
  MD.setLocal = function (id, data) {           // 화면 · 서버 (되돌리기 기록 없이)
    if (data) MD.items[id] = data; else { delete MD.items[id]; MD.sel.delete(id); }
    MD.queueOp(id, data);
  };
  /* changes: [{id, before, after}] — before/after 가 null 이면 없음(새로 만듦/지움) */
  MD.commit = function (changes, opt) {
    changes = changes.filter(function (c) { return JSON.stringify(c.before) !== JSON.stringify(c.after); });
    if (!changes.length) return;
    var ids = {};
    changes.forEach(function (c) { MD.setLocal(c.id, MD.clone(c.after)); ids[c.id] = 1; });
    if (!(opt && opt.noUndo)) { undo.push(changes); if (undo.length > 150) undo.shift(); redo = []; }
    MD.emit('change', { ids: ids });
  };
  MD.put = function (id, data, opt) { MD.commit([{ id: id, before: MD.clone(MD.items[id] || null), after: data }], opt); };
  MD.patch = function (ids, fn, opt) {           // 여러 항목을 한꺼번에 고치기: fn(copy) 가 copy 를 고침
    var ch = [];
    ids.forEach(function (id) { var o = MD.items[id]; if (!o) return; var n = MD.clone(o); fn(n, id); ch.push({ id: id, before: MD.clone(o), after: n }); });
    MD.commit(ch, opt);
  };
  MD.pushUndo = function (changes) {
    changes = changes.filter(function (c) { return JSON.stringify(c.before) !== JSON.stringify(c.after); });
    if (changes.length) { undo.push(changes); redo = []; }
  };
  function apply(list, back) {
    var ids = {};
    list.slice().reverse().forEach(function (c) { var d = back ? c.before : c.after; MD.setLocal(c.id, MD.clone(d)); ids[c.id] = 1; });
    MD.emit('change', { ids: ids });
  }
  MD.undo = function () { var c = undo.pop(); if (!c) return MD.toast('되돌릴 것이 없습니다.'); apply(c, true); redo.push(c); };
  MD.redo = function () { var c = redo.pop(); if (!c) return; apply(c, false); undo.push(c); };

  // 지우기: 마인드맵 하위 · 붙은 연결선까지
  MD.removeIds = function (ids) {
    var all = {}, add = function (id) { if (all[id] || !MD.items[id]) return; all[id] = 1; MD.childrenOf(id).forEach(add); };
    ids.forEach(add);
    Object.keys(MD.items).forEach(function (k) {
      var o = MD.items[k]; if (o.t === 'line' && ((o.a && all[o.a.id]) || (o.b && all[o.b.id]))) all[k] = 1;
    });
    MD.commit(Object.keys(all).map(function (k) { return { id: k, before: MD.clone(MD.items[k]), after: null }; }));
    MD.sel.clear(); MD.emit('sel');
  };
  MD.maxZ = function () { var m = 0; for (var k in MD.items) m = Math.max(m, MD.items[k].z || 0); return m; };
  MD.minZ = function () { var m = 0; for (var k in MD.items) m = Math.min(m, MD.items[k].z || 0); return m; };

  // ------------------------------------------------------------------ 기하
  MD.box = function (id) {
    var o = MD.items[id]; if (!o) return null;
    if (o.t === 'mind') { var l = MD.L[id]; return l ? { x: l.x, y: l.y, w: l.w, h: l.h } : { x: o.x || 0, y: o.y || 0, w: 120, h: 40 }; }
    if (o.t === 'line') {
      var a = MD.endPt(o.a, o.b), b = MD.endPt(o.b, o.a);
      return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x) || 1, h: Math.abs(a.y - b.y) || 1 };
    }
    if (o.t === 'text') return { x: o.x, y: o.y, w: o.w || 200, h: MD.H[id] || o.h || 40 };
    return { x: o.x || 0, y: o.y || 0, w: o.w || 100, h: o.h || 100 };
  };
  MD.center = function (b) { return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; };
  MD.ROT = { sticky: 1, shape: 1, text: 1, image: 1, card: 1, frame: 1 };   // v18.14 돌릴 수 있는 항목 (v18.15 프레임도)
  MD.rotPt = function (p, c, deg) { if (!deg) return { x: p.x, y: p.y }; var a = deg * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), dx = p.x - c.x, dy = p.y - c.y; return { x: c.x + dx * co - dy * si, y: c.y + dx * si + dy * co }; };
  MD.rotOf = function (id) { var o = MD.items[id]; return o && MD.ROT[o.t] && o.r ? +o.r || 0 : 0; };
  MD.sidePt = function (b, s) {
    if (s === 't') return { x: b.x + b.w / 2, y: b.y };
    if (s === 'b') return { x: b.x + b.w / 2, y: b.y + b.h };
    if (s === 'l') return { x: b.x, y: b.y + b.h / 2 };
    return { x: b.x + b.w, y: b.y + b.h / 2 };
  };
  MD.autoSide = function (b, p) {
    var c = MD.center(b), dx = (p.x - c.x) / (b.w || 1), dy = (p.y - c.y) / (b.h || 1);
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'b' : 't');
  };
  var NRM = { t: [0, -1], b: [0, 1], l: [-1, 0], r: [1, 0] };
  // 연결선 끝점 (항목에 붙었으면 그 변의 가운데)
  MD.endInfo = function (e, other) {
    if (!e) return { x: 0, y: 0, s: null };
    if (e.id && MD.items[e.id]) {
      var b = MD.box(e.id), op;
      if (other && other.id && MD.items[other.id]) op = MD.center(MD.box(other.id)); else op = other ? { x: other.x || 0, y: other.y || 0 } : MD.center(b);
      var rr = MD.rotOf(e.id), cc = MD.center(b);   // v18.14 돌린 항목: 변의 가운데 · 방향도 같이 돌림
      var s = e.s || MD.autoSide(b, MD.rotPt(op, cc, -rr));
      var p = MD.rotPt(MD.sidePt(b, s), cc, rr), out = { x: p.x, y: p.y, s: s };
      if (rr) { var nv = MD.rotPt({ x: NRM[s][0], y: NRM[s][1] }, { x: 0, y: 0 }, rr); out.n = [nv.x, nv.y]; }
      return out;
    }
    return { x: e.x || 0, y: e.y || 0, s: null };
  };
  MD.endPt = function (e, o) { return MD.endInfo(e, o); };
  /* 연결선 경로: {d, mid, tipA:{x,y,ang}, tipB} */
  MD.linePath = function (o) {
    var a = MD.endInfo(o.a, o.b), b = MD.endInfo(o.b, o.a), st = o.st || 'curve', d, mid, aa, ab;
    var dist = Math.hypot(b.x - a.x, b.y - a.y);
    var na = a.n || (a.s ? NRM[a.s] : null), nb = b.n || (b.s ? NRM[b.s] : null);
    if (st === 'straight') {
      d = 'M' + a.x + ' ' + a.y + 'L' + b.x + ' ' + b.y; mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      aa = Math.atan2(a.y - b.y, a.x - b.x); ab = Math.atan2(b.y - a.y, b.x - a.x);
    } else if (st === 'elbow') {
      var g = 18, p1 = na ? { x: a.x + na[0] * g, y: a.y + na[1] * g } : a, p3 = nb ? { x: b.x + nb[0] * g, y: b.y + nb[1] * g } : b, pts;
      var horiz = na ? na[1] === 0 : Math.abs(b.x - a.x) > Math.abs(b.y - a.y);
      if (horiz) { var mx = (p1.x + p3.x) / 2; pts = [a, p1, { x: mx, y: p1.y }, { x: mx, y: p3.y }, p3, b]; }
      else { var my = (p1.y + p3.y) / 2; pts = [a, p1, { x: p1.x, y: my }, { x: p3.x, y: my }, p3, b]; }
      d = 'M' + pts.map(function (p) { return p.x + ' ' + p.y; }).join('L');
      mid = { x: (pts[2].x + pts[3].x) / 2, y: (pts[2].y + pts[3].y) / 2 };
      aa = Math.atan2(pts[0].y - pts[1].y, pts[0].x - pts[1].x) || (na ? Math.atan2(-na[1], -na[0]) : 0);
      ab = Math.atan2(pts[5].y - pts[4].y, pts[5].x - pts[4].x);
      if (pts[5].x === pts[4].x && pts[5].y === pts[4].y) ab = nb ? Math.atan2(-nb[1], -nb[0]) : 0;
      if (pts[0].x === pts[1].x && pts[0].y === pts[1].y) aa = na ? Math.atan2(na[1], na[0]) + Math.PI : 0;
    } else {
      var k = Math.max(30, dist * 0.4);
      var c1 = na ? { x: a.x + na[0] * k, y: a.y + na[1] * k } : { x: a.x + (b.x - a.x) / 3, y: a.y + (b.y - a.y) / 3 };
      var c2 = nb ? { x: b.x + nb[0] * k, y: b.y + nb[1] * k } : { x: b.x - (b.x - a.x) / 3, y: b.y - (b.y - a.y) / 3 };
      d = 'M' + a.x + ' ' + a.y + 'C' + c1.x + ' ' + c1.y + ' ' + c2.x + ' ' + c2.y + ' ' + b.x + ' ' + b.y;
      mid = { x: 0.125 * a.x + 0.375 * c1.x + 0.375 * c2.x + 0.125 * b.x, y: 0.125 * a.y + 0.375 * c1.y + 0.375 * c2.y + 0.125 * b.y };
      aa = Math.atan2(a.y - c1.y, a.x - c1.x); ab = Math.atan2(b.y - c2.y, b.x - c2.x);
    }
    return { d: d, mid: mid, a: a, b: b, angA: aa, angB: ab };
  };
  MD.arrowHead = function (p, ang, sz) {
    var s = sz || 10, l = ang + Math.PI - 0.45, r = ang + Math.PI + 0.45;
    return 'M' + p.x + ' ' + p.y + 'L' + (p.x + Math.cos(l) * s) + ' ' + (p.y + Math.sin(l) * s) + 'L' + (p.x + Math.cos(r) * s) + ' ' + (p.y + Math.sin(r) * s) + 'Z';
  };
  MD.hitItems = function (r) {        // 사각형 r 안(겹침)에 있는 항목
    var out = [];
    for (var id in MD.items) {
      var o = MD.items[id]; if (o.t === 'timer') continue;
      var b = MD.box(id); if (!b) continue;
      if (b.x < r.x + r.w && b.x + b.w > r.x && b.y < r.y + r.h && b.y + b.h > r.y) {
        if (o.t === 'frame' && !(b.x >= r.x && b.y >= r.y && b.x + b.w <= r.x + r.w && b.y + b.h <= r.y + r.h)) continue;   // 프레임은 다 들어와야
        out.push(id);
      }
    }
    return out;
  };
  MD.bounds = function (ids) {
    var x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    ids.forEach(function (id) { var b = MD.box(id); if (!b) return; x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y); x2 = Math.max(x2, b.x + b.w); y2 = Math.max(y2, b.y + b.h); });
    return isFinite(x1) ? { x: x1, y: y1, w: x2 - x1, h: y2 - y1 } : null;
  };
  MD.rbounds = function (ids) {   // v18.15 돌린 항목은 돌린 네 모서리까지 넣은 바깥 상자
    var x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    ids.forEach(function (id) { var b = MD.box(id); if (!b) return; var r = MD.rotOf(id), c = MD.center(b);
      [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].forEach(function (q) { var p = MD.rotPt({ x: q[0], y: q[1] }, c, r); x1 = Math.min(x1, p.x); y1 = Math.min(y1, p.y); x2 = Math.max(x2, p.x); y2 = Math.max(y2, p.y); }); });
    return isFinite(x1) ? { x: x1, y: y1, w: x2 - x1, h: y2 - y1 } : null;
  };
  MD.inFrame = function (fid) {      // 프레임 안에 있는 항목 (가운데가 들어 있으면)
    var f = MD.box(fid), out = [];
    for (var id in MD.items) {
      if (id === fid) continue; var o = MD.items[id];
      if (o.t === 'line' || o.t === 'timer' || (o.t === 'mind' && o.p)) continue;
      if (o.t === 'frame' && (o.z || 0) <= (MD.items[fid].z || 0)) continue;
      var c = MD.center(MD.box(id)); if (c.x >= f.x && c.x <= f.x + f.w && c.y >= f.y && c.y <= f.y + f.h) out.push(id);
    }
    return out;
  };
  MD.s2w = function (sx, sy) { var r = MD.stageRect || { left: 0, top: 0 }; return { x: (sx - r.left - MD.view.x) / MD.view.z, y: (sy - r.top - MD.view.y) / MD.view.z }; };
  MD.w2s = function (x, y) { return { x: x * MD.view.z + MD.view.x, y: y * MD.view.z + MD.view.y }; };

  // ------------------------------------------------------------------ 마인드맵
  MD.childrenOf = function (id) {
    var out = [];
    for (var k in MD.items) { var o = MD.items[k]; if (o.t === 'mind' && o.p === id) out.push(k); }
    return out.sort(function (a, b) { return ((MD.items[a].ord || 0) - (MD.items[b].ord || 0)) || (a < b ? -1 : 1); });
  };
  MD.mindRoot = function (id) { var o = MD.items[id], g = 0; while (o && o.p && MD.items[o.p] && g++ < 200) { id = o.p; o = MD.items[id]; } return id; };
  MD.mindColor = function (id) {
    var o = MD.items[id], g = 0;
    while (o && g++ < 200) { if (o.color) return o.color; if (!o.p) return '#4262FF'; o = MD.items[o.p]; }
    return '#4262FF';
  };
  var mc = document.createElement('canvas').getContext('2d');
  function textW(t, fs, bold, ff) {
    mc.font = (bold ? '700 ' : '400 ') + fs + 'px ' + (ff ? MD.ffCss(ff) : '"Pretendard","Malgun Gothic","Apple SD Gothic Neo",system-ui,sans-serif');
    return Math.max.apply(null, String(t || ' ').split('\n').map(function (l) { return mc.measureText(l || ' ').width; }));
  }
  MD.textW = textW;
  function nodeSize(id) {
    var o = MD.items[id], root = !o.p, fs = o.fs || (root ? 22 : 16);
    var lines = String(o.text || ' ').split('\n').length;
    var w = Math.min(420, Math.max(root ? 120 : 40, textW(o.text || '주제', fs, root, o.ff) + (root ? 44 : 16)));
    var h = lines * fs * 1.35 + (root ? 28 : 12);
    return { w: Math.ceil(w), h: Math.ceil(h) };
  }
  var HG = 56, VG = 16;
  MD.layoutMind = function () {
    var L = {}, sizes = {};
    var size = function (id) { return sizes[id] || (sizes[id] = nodeSize(id)); };
    var kids = function (id) { var o = MD.items[id]; return o && o.c ? [] : MD.childrenOf(id); };
    var sh = {};       // 하위 전체 높이
    var subH = function (id) {
      if (sh[id] != null) return sh[id];
      var ks = kids(id), s = size(id).h;
      if (ks.length) { var t = 0; ks.forEach(function (k, i) { t += subH(k) + (i ? VG : 0); }); s = Math.max(s, t); }
      return (sh[id] = s);
    };
    var place = function (id, x, cy, dir) {     // x = 부모 쪽 끝, dir 1 오른쪽 · -1 왼쪽
      var s = size(id), nx = dir > 0 ? x : x - s.w;
      L[id] = { x: nx, y: cy - s.h / 2, w: s.w, h: s.h, dir: dir };
      var ks = kids(id); if (!ks.length) return;
      var tot = 0; ks.forEach(function (k, i) { tot += subH(k) + (i ? VG : 0); });
      var y = cy - tot / 2, cx = dir > 0 ? nx + s.w + HG : nx - HG;
      ks.forEach(function (k) { var h = subH(k); place(k, cx, y + h / 2, dir); y += h + VG; });
    };
    for (var id in MD.items) {
      var o = MD.items[id]; if (o.t !== 'mind' || o.p) continue;
      if (o.p && !MD.items[o.p]) continue;
      var s = size(id); L[id] = { x: o.x || 0, y: o.y || 0, w: s.w, h: s.h, dir: 0, root: true };
      if (o.c) continue;
      var ks = MD.childrenOf(id), R = [], Lf = [];
      ks.forEach(function (k) { (MD.items[k].side === 'l' ? Lf : R).push(k); });
      [[R, 1], [Lf, -1]].forEach(function (pair) {
        var list = pair[0], dir = pair[1]; if (!list.length) return;
        var tot = 0; list.forEach(function (k, i) { tot += subH(k) + (i ? VG * 2 : 0); });
        var cy = (o.y || 0) + s.h / 2, y = cy - tot / 2, x = dir > 0 ? (o.x || 0) + s.w + HG : (o.x || 0) - HG;
        list.forEach(function (k) { var h = subH(k); place(k, x, y + h / 2, dir); y += h + VG * 2; });
      });
    }
    // 부모를 잃은 노드는 제자리에 (뿌리처럼)
    for (var id2 in MD.items) { var o2 = MD.items[id2]; if (o2.t === 'mind' && !L[id2] && o2.p && !MD.items[o2.p]) { var s2 = size(id2); L[id2] = { x: o2.x || 0, y: o2.y || 0, w: s2.w, h: s2.h, dir: 1, root: true }; } }
    MD.L = L;
  };
  MD.addMindChild = function (pid, text) {
    var p = MD.items[pid]; if (!p) return null;
    var id = MD.uid(), ks = MD.childrenOf(pid), side = 'r';
    if (!p.p) {      // 뿌리 아래: 오른쪽·왼쪽 번갈아
      var r = ks.filter(function (k) { return MD.items[k].side !== 'l'; }).length, l = ks.length - r; side = r > l ? 'l' : 'r';
    } else side = MD.items[pid].side || (MD.L[pid] && MD.L[pid].dir < 0 ? 'l' : 'r');
    var d = { t: 'mind', p: pid, text: text || '', ord: (ks.length ? Math.max.apply(null, ks.map(function (k) { return MD.items[k].ord || 0; })) : 0) + 1, side: side, z: MD.maxZ() + 1 };
    if (!p.p) d.color = MD.BRANCH[ks.length % MD.BRANCH.length];
    MD.put(id, d);
    return id;
  };
  MD.addMindSibling = function (id, text) {
    var o = MD.items[id]; if (!o || !o.p) return MD.addMindChild(id, text);
    var nid = MD.uid(), sib = MD.childrenOf(o.p), idx = sib.indexOf(id), ch = [];
    var nord = (o.ord || 0) + 0.5;
    var d = { t: 'mind', p: o.p, text: text || '', ord: nord, side: o.side, z: MD.maxZ() + 1 };
    if (!MD.items[o.p].p) d.color = MD.BRANCH[(sib.length) % MD.BRANCH.length];
    ch.push({ id: nid, before: null, after: d });
    // 순서를 정수로 다시 매김
    var order = sib.slice(0, idx + 1).concat([nid]).concat(sib.slice(idx + 1));
    order.forEach(function (k, i) { var cur = k === nid ? d : MD.items[k]; if (cur.ord !== i + 1) { var n = MD.clone(cur); n.ord = i + 1; if (k === nid) { d.ord = i + 1; } else ch.push({ id: k, before: MD.clone(cur), after: n }); } });
    MD.commit(ch);
    return nid;
  };

  // ------------------------------------------------------------------ 템플릿 (cx,cy 를 가운데로 한 항목 목록)
  MD.tplItems = function (tpl, cx, cy) {
    var out = [], z = MD.maxZ() + 1, ids = {};
    var add = function (key, d) { var id = MD.uid() + out.length; ids[key || id] = id; d.z = d.t === 'frame' ? MD.minZ() - 1 - out.length : z++; out.push({ id: id, d: d }); return id; };
    var st = function (x, y, text, color, key) { return add(key, { t: 'sticky', x: cx + x, y: cy + y, w: 160, h: 160, text: text, color: color }); };
    var tx = function (x, y, text, fs, w, key) { return add(key, { t: 'text', x: cx + x, y: cy + y, w: w || 260, text: text, fs: fs || 28, b: true }); };
    var sh = function (x, y, w, h, shape, text, fill, key) { return add(key, { t: 'shape', sh: shape, x: cx + x, y: cy + y, w: w, h: h, text: text, fill: fill || '#FFFFFF', stroke: '#1A1A1A', sw: 2, fs: 16 }); };
    var ln = function (a, b, label, stl, sa, sb) { return add(null, { t: 'line', a: { id: a, s: sa || null }, b: { id: b, s: sb || null }, st: stl || 'elbow', eb: true, color: '#1A1A1A', sw: 2, label: label || '' }); };
    var fr = function (x, y, w, h, title, fill) { return add(null, { t: 'frame', x: cx + x, y: cy + y, w: w, h: h, title: title, fill: fill || '#FFFFFF' }); };
    if (tpl === 'brainstorm') {
      var names = [];
      (MD.meta.members || []).forEach(function (m) { if (MD.users[m.id] && names.length < 5) names.push(MD.users[m.id].name); });
      while (names.length < 5) names.push('팀원 ' + (names.length + 1));
      var cols = ['#FFCEE0', '#E6E6E6', '#FFF9B1', '#9EA9FF', '#EA94BB'];
      fr(-560, -330, 1120, 690, '브레인스토밍', '#FFFFFF');
      names.forEach(function (n, i) {
        tx(-520 + i * 210, -300, n, 26, 180);
        for (var r = 0; r < 3; r++) st(-520 + i * 210, -240 + r * 190, r === 0 ? '아이디어를 적어 주세요' : '', cols[i]);
      });
    } else if (tpl === 'mindmap') {
      var root = add('root', { t: 'mind', text: '주제', x: cx - 70, y: cy - 25, fs: 22 });
      var br = [['목표', ['언제까지', '무엇을']], ['아이디어', ['A안', 'B안', 'C안']], ['자료', ['레퍼런스', '참고 링크']], ['할 일', ['담당 정하기', '일정 잡기']]];
      br.forEach(function (b, i) {
        var k = add(null, { t: 'mind', p: root, text: b[0], ord: i + 1, side: i % 2 ? 'l' : 'r', color: MD.BRANCH[i] });
        b[1].forEach(function (c, j) { add(null, { t: 'mind', p: k, text: c, ord: j + 1, side: i % 2 ? 'l' : 'r' }); });
      });
      add(null, { t: 'sticky', x: cx + 120, y: cy - 330, w: 160, h: 160, text: '이 맵은 무엇인가요?', color: '#FFF9B1' });
    } else if (tpl === 'concept') {
      tx(-520, -360, '컨셉 맵', 40, 400);
      var a0 = sh(-520, -60, 170, 120, 'rect', '현재 목표', '#FF9D48');
      var b1 = sh(-180, -260, 170, 110, 'rect', '개념 A', '#D5F692'), b2 = sh(-180, 140, 170, 110, 'rect', '개념 B', '#D5F692');
      var c1 = sh(180, -320, 150, 90, 'rect', '세부 1', '#A6CCF5'), c2 = sh(180, -170, 150, 90, 'rect', '세부 2', '#A6CCF5');
      var c3 = sh(180, 100, 150, 90, 'rect', '세부 3', '#A6CCF5'), c4 = sh(180, 250, 150, 90, 'rect', '세부 4', '#A6CCF5');
      ln(a0, b1, '포함', 'elbow', 'r', 'l'); ln(a0, b2, '포함', 'elbow', 'r', 'l');
      ln(b1, c1, '필요', 'elbow', 'r', 'l'); ln(b1, c2, '포함', 'elbow', 'r', 'l'); ln(b2, c3, '검증', 'elbow', 'r', 'l'); ln(b2, c4, '', 'elbow', 'r', 'l');
    } else if (tpl === 'flow') {
      fr(-620, -260, 1240, 520, '플로우차트', '#FFFFFF');
      var s0 = sh(-580, -40, 140, 70, 'ellipse', '시작', '#A6CCF5');
      var p1 = sh(-390, -45, 150, 80, 'rect', '요청 접수', '#FFF9B1');
      var d1 = sh(-180, -70, 150, 130, 'diamond', '검토 통과?', '#FFCEE0');
      var p2 = sh(40, -45, 150, 80, 'rect', '작업 진행', '#C6A2D2');
      var p3 = sh(240, -45, 150, 80, 'rect', '결과 확인', '#C6A2D2');
      var e0 = sh(440, -40, 140, 70, 'ellipse', '끝', '#A6CCF5');
      var p4 = sh(-180, 120, 150, 80, 'rect', '보완 요청', '#FF9D48');
      ln(s0, p1, '', 'elbow', 'r', 'l'); ln(p1, d1, '', 'elbow', 'r', 'l'); ln(d1, p2, '통과', 'elbow', 'r', 'l');
      ln(p2, p3, '', 'elbow', 'r', 'l'); ln(p3, e0, '', 'elbow', 'r', 'l'); ln(d1, p4, '보완', 'elbow', 'b', 't'); ln(p4, p1, '', 'elbow', 'l', 'b');
    } else if (tpl === 'process') {
      var lanes = ['고객', '영업', '제작'];
      lanes.forEach(function (n, i) { var f = fr(-600, -330 + i * 220, 1200, 210, n, ['#F5F6F8', '#FFFFFF', '#F5F6F8'][i]); out[out.length - 1].d.inner = true; });
      var q1 = sh(-480, -280, 150, 80, 'round', '문의', '#FAC710');
      var q2 = sh(-480, -60, 150, 80, 'round', '견적 작성', '#4262FF');
      var q3 = sh(-220, -80, 130, 120, 'diamond', '조건 맞음?', '#FAC710');
      var q4 = sh(60, -60, 150, 80, 'round', '계약', '#9EA9FF');
      var q5 = sh(60, 160, 150, 80, 'round', '제작 착수', '#4262FF');
      var q6 = sh(320, 160, 150, 80, 'round', '납품', '#8FD14F');
      var q7 = sh(320, -280, 150, 80, 'round', '확인', '#FAC710');
      ln(q1, q2, '', 'elbow', 'b', 't'); ln(q2, q3, '', 'elbow', 'r', 'l'); ln(q3, q4, '예', 'elbow', 'r', 'l'); ln(q3, q1, '아니요', 'elbow', 't', 'r');
      ln(q4, q5, '', 'elbow', 'b', 't'); ln(q5, q6, '', 'elbow', 'r', 'l'); ln(q6, q7, '', 'elbow', 't', 'b');
    } else if (tpl === 'retro') {
      [['Keep · 잘한 점', '#D5F692'], ['Problem · 아쉬운 점', '#FFCEE0'], ['Try · 해볼 것', '#A6CCF5']].forEach(function (c, i) {
        fr(-560 + i * 380, -300, 360, 600, c[0], '#FFFFFF');
        st(-530 + i * 380, -240, '', c[1]); st(-350 + i * 380, -240, '', c[1]);
      });
    }
    return out;
  };

  // ------------------------------------------------------------------ 알림
  var toastT = 0;
  MD.toast = function (t, ms) { var e = MD.$('#mdToast'); if (!e) return; e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { e.classList.remove('on'); }, ms || 2600); };   // v18.12 ms: 오래 보이기
})();
