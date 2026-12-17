/* B-Board (구 MindBoard) v15.5 — 그리기 (항목 DOM · 연결선 SVG · 겹쳐 그리는 선택 표시 · 커서 · 댓글 핀) */
(function () {
  'use strict';
  var MD = window.MD, $ = MD.$, esc = MD.esc;
  var stage, world, itemsEl, under, over, ov, flowSvg;
  var els = {};        // id → DOM
  var keys = {};       // id → 마지막으로 그린 데이터
  var SVGNS = 'http://www.w3.org/2000/svg';

  MD.initView = function () {
    stage = $('#mdStage'); world = $('#mdWorld'); itemsEl = $('#mdItems'); under = $('#mdUnder'); over = $('#mdOver'); ov = $('#mdOv');
    flowSvg = $('#mdFlow'); if (!flowSvg && over) { flowSvg = document.createElementNS(SVGNS, 'svg'); flowSvg.id = 'mdFlow'; flowSvg.setAttribute('class', 'md-svg'); over.parentNode.insertBefore(flowSvg, over.nextSibling); }   // v18.14 흐르는 점선만 따로 (다시 그리는 범위를 줄임)
    MD.stageRect = stage.getBoundingClientRect();
    window.addEventListener('resize', function () { MD.stageRect = stage.getBoundingClientRect(); MD.paintOv(); });
  };

  // ------------------------------------------------------------------ 보기 (이동 · 확대)
  var wcT = 0;
  // v18.18 바탕 색 (보드마다, 함께 보기) — 기본 #1B1B1B, 어두우면 검정 선 · 글자를 밝게 보여 줌
  MD.bgColor = function () { var c = MD.items.bgcfg && MD.items.bgcfg.bg; return /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : '#1B1B1B'; };
  MD.bgDark = function () { var c = MD.bgColor(), r = parseInt(c.substr(1, 2), 16), g = parseInt(c.substr(3, 2), 16), b = parseInt(c.substr(5, 2), 16); return (0.299 * r + 0.587 * g + 0.114 * b) < 128; };
  MD.ink = function (c) { c = c || '#1A1A1A'; if (!MD.bgDark()) return c; var u = String(c).toUpperCase(); return (u === '#1A1A1A' || u === '#000000' || u === '#050038' || u === '#000') ? '#E8E8EC' : c; };
  MD.applyBg = function () { if (!stage) return; var dk = MD.bgDark(); stage.style.setProperty('--bbg', MD.bgColor()); stage.style.setProperty('--bdot', dk ? '#3E4658' : '#BFC0CB'); stage.classList.toggle('dk', dk); };
  // v18.18 이미지: 화면에 작게 보일 때는 미리보기(작은 그림), 크게 보면 원본 — 확대를 멈춘 뒤 바꿈
  function imgSrc(o) { return o.pv && (o.w || 0) * MD.view.z * (window.devicePixelRatio || 1) < 900 ? o.pv : o.src; }
  MD.imgSrc = imgSrc;
  MD.lod = function () {
    var r = stage.getBoundingClientRect();
    for (var id in els) { var o = MD.items[id]; if (!o) continue;
      if (o.t === 'image') { var im = els[id].querySelector('img'); if (im) { var want = imgSrc(o); if (im.getAttribute('src') !== want) im.setAttribute('src', want); } }
      else if (o.t === 'video') { var vd = els[id].querySelector('video'); if (vd && !vd.paused) { var q = els[id].getBoundingClientRect(); if (q.right < r.left || q.left > r.right || q.bottom < r.top || q.top > r.bottom) vd.pause(); } }   // 화면 밖 영상은 멈춤
    }
  };
  MD.applyView = function () {
    var v = MD.view;
    world.style.willChange = 'transform'; world.style.transform = 'translate(' + v.x + 'px,' + v.y + 'px) scale(' + v.z + ')';
    stage.classList.add('zooming'); clearTimeout(wcT); wcT = setTimeout(function () { world.style.willChange = 'auto'; stage.classList.remove('zooming'); MD.lod(); }, 350);
    if (MD.navDirty) MD.navDirty();   // v18.14 확대를 멈추면 그 배율로 다시 그려 이미지 · 글자가 흐려지지 않게 (원본 해상도)
    var gs = 24 * v.z; while (gs < 16) gs *= 4; while (gs > 160) gs /= 4;   // v18.18 멀리 · 가까이에서도 점이 보이게 (간격을 4배씩 바꿈)
    stage.style.backgroundSize = gs + 'px ' + gs + 'px';
    stage.style.backgroundPosition = v.x + 'px ' + v.y + 'px';
    stage.classList.toggle('far', v.z < 0.35);
    var zb = $('#mdZoom'); if (zb) zb.textContent = Math.round(v.z * 100) + '%';
    MD.paintOv();
  };
  MD.zoomAt = function (nz, sx, sy) {
    var v = MD.view, r = MD.stageRect; nz = Math.max(0.05, Math.min(6, nz));
    if (sx == null) { sx = r.left + r.width / 2; sy = r.top + r.height / 2; }
    var wx = (sx - r.left - v.x) / v.z, wy = (sy - r.top - v.y) / v.z;
    v.z = nz; v.x = sx - r.left - wx * nz; v.y = sy - r.top - wy * nz;
    MD.applyView();
  };
  MD.fit = function (ids, maxZ) {
    var b = MD.bounds(ids || Object.keys(MD.items).filter(function (k) { return MD.items[k].t !== 'timer'; }));
    var r = MD.stageRect;
    if (!b) { MD.view = { x: r.width / 2, y: r.height / 2, z: 1 }; MD.applyView(); return; }
    var pad = 80, z = Math.min((r.width - pad * 2) / Math.max(b.w, 1), (r.height - pad * 2) / Math.max(b.h, 1), maxZ || 1.5);
    z = Math.max(0.05, z);
    MD.view = { z: z, x: r.width / 2 - (b.x + b.w / 2) * z, y: r.height / 2 - (b.y + b.h / 2) * z };
    MD.applyView();
  };
  MD.centerOn = function (x, y) { var r = MD.stageRect; MD.view.x = r.width / 2 - x * MD.view.z; MD.view.y = r.height / 2 - y * MD.view.z; MD.applyView(); };

  // ------------------------------------------------------------------ 항목 그리기
  var SHAPES = {
    rect: function (w, h) { return '<rect x="1" y="1" width="' + (w - 2) + '" height="' + (h - 2) + '"/>'; },
    round: function (w, h) { var r = Math.min(20, h / 2, w / 2); return '<rect x="1" y="1" rx="' + r + '" width="' + (w - 2) + '" height="' + (h - 2) + '"/>'; },
    ellipse: function (w, h) { return '<ellipse cx="' + w / 2 + '" cy="' + h / 2 + '" rx="' + (w / 2 - 1) + '" ry="' + (h / 2 - 1) + '"/>'; },
    diamond: function (w, h) { return '<path d="M' + w / 2 + ' 1L' + (w - 1) + ' ' + h / 2 + 'L' + w / 2 + ' ' + (h - 1) + 'L1 ' + h / 2 + 'Z"/>'; },
    para: function (w, h) { var k = Math.min(w * 0.2, 30); return '<path d="M' + k + ' 1L' + (w - 1) + ' 1L' + (w - k) + ' ' + (h - 1) + 'L1 ' + (h - 1) + 'Z"/>'; },
    hex: function (w, h) { var k = Math.min(w * 0.22, 34); return '<path d="M' + k + ' 1L' + (w - k) + ' 1L' + (w - 1) + ' ' + h / 2 + 'L' + (w - k) + ' ' + (h - 1) + 'L' + k + ' ' + (h - 1) + 'L1 ' + h / 2 + 'Z"/>'; },
    tri: function (w, h) { return '<path d="M' + w / 2 + ' 1L' + (w - 1) + ' ' + (h - 1) + 'L1 ' + (h - 1) + 'Z"/>'; },
    cyl: function (w, h) { var e = Math.min(16, h * 0.18); return '<path d="M1 ' + e + 'A' + (w / 2 - 1) + ' ' + e + ' 0 0 1 ' + (w - 1) + ' ' + e + 'V' + (h - e) + 'A' + (w / 2 - 1) + ' ' + e + ' 0 0 1 1 ' + (h - e) + 'Z"/><path d="M1 ' + e + 'A' + (w / 2 - 1) + ' ' + e + ' 0 0 0 ' + (w - 1) + ' ' + e + '" fill="none"/>'; },
    star: function (w, h) { var p = [], cx = w / 2, cy = h / 2; for (var i = 0; i < 10; i++) { var r = i % 2 ? 0.42 : 1, a = -Math.PI / 2 + i * Math.PI / 5; p.push((cx + Math.cos(a) * r * (w / 2 - 1)) + ' ' + (cy + Math.sin(a) * r * (h / 2 - 1))); } return '<path d="M' + p.join('L') + 'Z"/>'; },
    camera: function (w, h) {   // v18.18 비디오 카메라 아이콘 (속은 비움 — 알파)
      var bw = w * 0.66, r = Math.min(h * 0.18, bw * 0.18, 18), t0 = h * 0.24, t1 = h * 0.76;
      return '<rect x="2" y="2" width="' + (bw - 3) + '" height="' + (h - 4) + '" rx="' + r + '" fill="none"/><path d="M' + (bw + 2) + ' ' + (h * 0.38) + 'L' + (w - 2) + ' ' + t0 + 'V' + t1 + 'L' + (bw + 2) + ' ' + (h * 0.62) + 'Z" fill="none" stroke-linejoin="round"/>'; },
    bubble: function (w, h) { var t = Math.min(18, h * 0.2); return '<path d="M8 1H' + (w - 8) + 'Q' + (w - 1) + ' 1 ' + (w - 1) + ' 8V' + (h - t - 8) + 'Q' + (w - 1) + ' ' + (h - t - 1) + ' ' + (w - 8) + ' ' + (h - t - 1) + 'H' + (w * 0.35) + 'L' + (w * 0.2) + ' ' + (h - 1) + 'L' + (w * 0.22) + ' ' + (h - t - 1) + 'H8Q1 ' + (h - t - 1) + ' 1 ' + (h - t - 8) + 'V8Q1 1 8 1Z"/>'; }
  };
  MD.SHAPES = SHAPES;
  MD.SHAPE_NAMES = { rect: '사각형', round: '둥근 사각형', ellipse: '원', diamond: '마름모', para: '평행사변형', hex: '육각형', tri: '삼각형', cyl: '원통', star: '별', camera: '카메라', bubble: '말풍선' };

  function rank() {      // z 순서 → z-index
    var ids = Object.keys(MD.items).filter(function (k) { var t = MD.items[k].t; return t !== 'line' && t !== 'pen' && t !== 'timer'; });
    ids.sort(function (a, b) { var A = MD.items[a], Bb = MD.items[b]; var fa = A.t === 'frame' ? 0 : 1, fb = Bb.t === 'frame' ? 0 : 1; return (fa - fb) || ((A.z || 0) - (Bb.z || 0)); });
    var r = {}; ids.forEach(function (k, i) { r[k] = i + 1; }); return r;
  }
  // v18.12 점선 · 흐르는 점선 (굵을수록 점 간격도 넓게, 다시 그려도 흐름이 끊기지 않게 시작 위치를 시각으로 맞춤)
  function dashAttr(o, sw, flow) {
    if (!o.dash && !o.fl) return '';
    var da = sw <= 3 ? 7 : Math.round(sw * 2.4), dg = sw <= 3 ? 5 : Math.round(sw * 1.8), per = da + dg, a = ' stroke-dasharray="' + da + ' ' + dg + '"';
    if (!flow) return a;
    // v18.17 다시 부드럽게(linear, 초당 30px) — 부하는 따로 그린 층 · 이동/확대 중 멈춤으로 줄임. 다시 그려도 끊기지 않게 시작 위치를 시각으로 맞춤
    var dur = Math.max(0.4, per / 30), ph = ((Date.now() / 1000) % dur).toFixed(2), rev = o.ea && o.eb === false;   // 시작 화살표만 있으면 거꾸로
    return a + ' class="flow' + (rev ? ' rev' : '') + '" style="--per:' + per + ';animation-duration:' + dur.toFixed(2) + 's;animation-delay:-' + ph + 's"';
  }
  MD.flowOn = function () { try { return localStorage.getItem('mind.flow') !== '0'; } catch (x) { return true; } };
  function fitSticky(el, o) {           // 포스트잇 글자 크기 자동 맞춤
    var tx = el.firstChild; if (!tx) return;
    if (o.fs) { tx.style.fontSize = o.fs + 'px'; return; }
    var lo = 8, hi = Math.max(12, Math.min(128, (o.h || 160) / 3.2)), best = lo;   // v18.12 자동 맞춤 최대 64 → 128
    tx.classList.remove('brk');
    if (!(o.text || '').trim()) { tx.style.fontSize = Math.min(24, hi) + 'px'; return; }
    for (var i = 0; i < 7; i++) {
      var mid = (lo + hi) / 2; tx.style.fontSize = mid + 'px';
      if (tx.scrollHeight <= tx.clientHeight + 1 && tx.scrollWidth <= tx.clientWidth + 1) { best = mid; lo = mid; } else hi = mid;
    }
    tx.style.fontSize = Math.floor(best) + 'px';
    if (tx.scrollWidth > tx.clientWidth + 1 || tx.scrollHeight > tx.clientHeight + 1) tx.classList.add('brk');   // 아주 긴 낱말만 글자 단위로 끊기
  }
  function reactHtml(o) {
    var r = o.re || {}, ks = Object.keys(r).filter(function (k) { return (r[k] || []).length; });
    if (!ks.length) return '';
    return '<div class="rx">' + ks.map(function (k) { var mine = r[k].indexOf(MD.me.id) >= 0; return '<span class="' + (mine ? 'mine' : '') + '" data-react="' + esc(k) + '" title="' + esc(r[k].map(MD.uname).join(', ')) + '">' + esc(k) + ' ' + r[k].length + '</span>'; }).join('') + '</div>';
  }
  // v18.7 글 안의 인터넷 주소 → 누르면 새 창 (끝의 . , ) 는 빼고)
  function linkify(s) {
    return s.replace(/(https?:\/\/|www\.)[^\s<>"']+/g, function (u) {
      var tail = (u.match(/[.,;:!?)\]]+$/) || [''])[0]; u = u.slice(0, u.length - tail.length);
      var h = (/^www\./i.test(u) ? 'https://' + u : u).replace(/&amp;/g, '&');
      return '<a class="ul" data-href="' + esc(h) + '" title="' + esc(h) + ' — 누르면 새 창">' + u + '</a>' + tail;
    });
  }
  MD.linkify = linkify;
  // v18.11 글 일부 서식 (굵게 · 기울임 · 밑줄 · 취소선 · 글자색 · 형광 · 크기) — 허용한 태그·스타일만 남기는 정리
  var RT = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', S: 's', STRIKE: 's', DEL: 's', SPAN: 'span', FONT: 'span', BR: 'br', DIV: 'div', P: 'div' };
  var RSKIP = /^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|TEMPLATE|NOSCRIPT|TITLE|HEAD|META|LINK|SVG|MATH|TEXTAREA|SELECT|BUTTON|INPUT|IMG|VIDEO|AUDIO|CANVAS)$/;
  var RCOL = /^(#[0-9a-f]{3,8}|rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(,\s*[\d.]+\s*)?\)|[a-z]{3,20})$/i;
  var RCSS = { 'color': RCOL, 'background-color': RCOL, 'font-weight': /^(bold|bolder|normal|[1-9]00)$/, 'font-style': /^(italic|normal)$/,
    'text-decoration': /^[a-z\s-]{1,40}$/, 'text-decoration-line': /^[a-z\s-]{1,40}$/, 'font-size': /^(\d{1,2}(\.\d{1,3})?em|\d{1,3}(\.\d)?px|\d{2,3}%)$/ };
  function cleanStyle(st) {
    var out = [];
    String(st || '').split(';').forEach(function (d) {
      var i = d.indexOf(':'); if (i < 0) return;
      var k = d.slice(0, i).trim().toLowerCase(), v = d.slice(i + 1).trim().replace(/\s*!important$/i, '');
      if (RCSS[k] && RCSS[k].test(v) && !/url|expression|\\/i.test(v)) out.push(k + ':' + v);
    });
    return out.join(';');
  }
  function cleanRich(h) {
    var t = document.createElement('template'); t.innerHTML = String(h || '');
    var out = document.createElement('div');
    (function walk(src, dst, dep) {
      if (dep > 24) return;
      Array.prototype.forEach.call(src.childNodes, function (n) {
        if (n.nodeType === 3) { dst.appendChild(document.createTextNode(n.nodeValue)); return; }
        if (n.nodeType !== 1 || RSKIP.test(n.tagName)) return;
        var tg = RT[n.tagName];
        if (!tg) { walk(n, dst, dep + 1); return; }
        if (tg === 'br') { dst.appendChild(document.createElement('br')); return; }
        var st = cleanStyle(n.getAttribute('style'));
        if (n.tagName === 'FONT' && n.getAttribute('color') && RCOL.test(n.getAttribute('color'))) st = 'color:' + n.getAttribute('color') + (st ? ';' + st : '');
        if (tg === 'span' && !st) { walk(n, dst, dep + 1); return; }   // 꾸밈 없는 span 은 풀기
        var e = document.createElement(tg); if (st) e.setAttribute('style', st);
        walk(n, e, dep + 1); dst.appendChild(e);
      });
    })(t.content, out, 0);
    return out.innerHTML;
  }
  MD.cleanRich = cleanRich;
  MD.richFmt = function (h) { return /<(b|i|u|s|span|div)[\s>]/i.test(h || '') && /<(b|i|u|s|span)[\s>]/i.test(h || ''); };   // 꾸밈이 있을 때만 html 로 저장
  function richTx(o, txt) { return o.html ? linkify(cleanRich(o.html)) : linkify(txt); }
  MD.richTx = richTx;
  function host(u) { var m = /^https?:\/\/([^\/?#]+)/i.exec(u || ''); return m ? m[1].replace(/^www\./, '') : ''; }
  function itemHtml(id, o) {   // v18.6 링크가 있으면 🔗 배지
    var h = itemHtml0(id, o);
    if (h && o.link && !(o.t === 'card' && o.k === 'link')) { h.cls += ' haslink'; h.html += '<a class="lk" data-link="' + esc(o.link) + '" href="' + (/^(https?:|mailto:)/i.test(o.link) ? esc(o.link) : '#') + '" title="링크 열기: ' + esc(o.link) + '" draggable="false">🔗</a>'; }
    if (h && (o.ck || []).length) h.html += '<span class="ckb' + (o.ck.indexOf(MD.me.id) >= 0 ? ' mine' : '') + '" title="체크: ' + esc(o.ck.map(MD.uname).join(', ')) + '">✓' + (o.ck.length > 1 ? '<b>' + o.ck.length + '</b>' : '') + '</span>';   // v18.21 체크 표시 (사람 수)
    return h;
  }
  function ffs(o) { return o.ff ? 'font-family:' + MD.ffCss(o.ff) + ';' : ''; }   // v18.9 글꼴
  function inkSvg(o) {   // v18.9 포스트잇 손글씨 (처음 쓴 크기 기준, 늘이면 비율 유지)
    var L = o.ink || []; if (!L.length) return '';
    var iw = o.iw || o.w || 160, ih = o.ih || o.h || 160;
    return '<svg class="ink" viewBox="0 0 ' + iw + ' ' + ih + '" preserveAspectRatio="xMidYMid meet">' + L.map(function (k) {
      var p = k.p || [], d = ''; for (var i = 0; i + 1 < p.length; i += 2) d += (i ? 'L' : 'M') + p[i] + ' ' + p[i + 1];
      if (p.length === 2) d += 'l0.1 0';
      return '<path d="' + d + '" stroke="' + esc(k.c || '#1A1A1A') + '" stroke-width="' + (+k.w || 3) + '"/>';
    }).join('') + '</svg>';
  }
  MD.inkSvg = inkSvg;
  function vIcon(pv) { return pv === 'youtube' ? '<i class="pvy"></i>' : pv === 'vimeo' ? '<i class="pvv">v</i>' : '<svg viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M10 9.2l5 2.8-5 2.8z"/></svg>'; }
  function itemHtml0(id, o) {
    var t = o.t, txt = esc(o.text || '');
    if (t === 'sticky') {
      var dark = MD.darkBg(o.color);
      return { cls: 'it sticky' + (dark ? ' dark' : '') + (o.op != null && o.op < 1 ? ' seethru' : '') + ((o.ink || []).length ? ' inked' : ''), style: 'background:' + MD.rgba(o.color || '#FFF9B1', o.op) + ';',
        html: '<div class="tx" style="text-align:' + (o.al || 'center') + ';' + (o.b ? 'font-weight:700;' : '') + ffs(o) + '"><div class="txi">' + richTx(o, txt) + '</div></div>' + inkSvg(o) + reactHtml(o) + (o.au ? '<div class="au">' + esc(MD.uname(o.by)) + '</div>' : '') };
    }
    if (t === 'text') return { cls: 'it text', style: 'color:' + MD.ink(o.color) + ';', html: '<div class="tx" style="font-size:' + (o.fs || 20) + 'px;font-weight:' + (o.b ? 700 : 400) + ';text-align:' + (o.al || 'left') + ';' + ffs(o) + '">' + richTx(o, txt || '') + '</div>' };
    if (t === 'shape') {
      var w = o.w || 160, h = o.h || 100, f = o.fill || '#FFFFFF', clr = f === 'transparent' || o.sh === 'camera', sc = clr ? MD.ink(o.stroke) : (o.stroke || '#1A1A1A');   // v18.18 속이 빈 도형은 어두운 바탕에서 선 · 글자 밝게
      var svg = '<svg class="sh" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" style="fill:' + f + ';stroke:' + sc + ';stroke-width:' + (o.sw == null ? 2 : o.sw) + (o.dash ? ';stroke-dasharray:6 4' : '') + '">' + (SHAPES[o.sh] || SHAPES.rect)(w, h) + '</svg>';
      return { cls: 'it shape s-' + (o.sh || 'rect'), style: 'color:' + (clr ? MD.ink(o.tc) : (o.tc || (MD.darkBg(f) ? '#FFFFFF' : '#1A1A1A'))) + ';',
        html: svg + '<div class="tx" style="font-size:' + (o.fs || 16) + 'px;font-weight:' + (o.b ? 700 : 400) + ';' + (o.al ? 'text-align:' + o.al + ';' : '') + ffs(o) + '">' + richTx(o, txt) + '</div>' + reactHtml(o) };
    }
    if (t === 'frame') return { cls: 'it frame' + (o.inner ? ' inner' : '') + (o.bd ? ' bd' : '') + (o.sq ? ' sq' : ''), style: 'background:' + MD.rgba(o.fill || '#FFFFFF', o.op) + ';', html: '<div class="ft">' + esc(o.title || (o.bd ? '' : '프레임')) + '</div>' };   // v18.9 둥근 모서리(기본) · 투명도
    if (t === 'image') return { cls: 'it image', style: '', html: '<img src="' + esc(imgSrc(o)) + '" alt="" draggable="false" decoding="async">' };
    if (t === 'video' && (o.pv === 'youtube' || o.pv === 'vimeo')) return { cls: 'it video vlink pv-' + o.pv, style: '',   // v18.9 YouTube · Vimeo (BIRDHEAD 방식: 썸네일 → ▶ 재생 창)
      html: '<div class="vh">' + vIcon(o.pv) + '<span>' + esc(o.name || (o.pv === 'youtube' ? 'YouTube 영상' : 'Vimeo 영상')) + '</span></div>' +
        '<div class="vb" data-vlink>' + (o.poster ? '<img src="' + esc(o.poster) + '" alt="" draggable="false">' : '<div class="vnone">썸네일 없음</div>') + '<button class="vplay" data-vlink title="재생 (재생 창 · Esc 로 닫기)">▶</button></div>' };
    if (t === 'video') return { cls: 'it video' + (o.conv ? ' vconv' : '') + (o.convfail ? ' vbad' : ''), style: '',       // v18.7 영상 카드
      html: '<div class="vh">' + vIcon('') + '<span>' + esc(o.name || '영상') + '</span></div>' +
        '<div class="vb">' + (o.conv ? '' : '<video src="' + esc(o.src) + (o.poster ? '' : '#t=0.8') + '"' + (o.poster ? ' poster="' + esc(o.poster) + '"' : '') + ' preload="metadata" playsinline></video><button class="vplay" data-vplay title="재생 / 멈춤 (두 번 누르면 크게)">▶</button>') +
        (o.conv ? (o.poster ? '<img src="' + esc(o.poster) + '" alt="" draggable="false">' : '') + '<div class="vcv"><i></i>서버에서 H.264 로 바꾸는 중…<br><small>끝나면 자동으로 재생할 수 있게 바뀝니다</small></div>' : '') +
        '<div class="verr">이 영상은 브라우저에서 재생할 수 없는 형식입니다.<br>H.265 · ProRes 등은 H.264 mp4로 바꿔 올려 주세요.' + (o.convfail ? '<br><small>(서버 자동 변환도 실패했습니다)</small>' : '') + '<br><a href="' + esc(o.src) + '" download="' + esc(o.name || 'video') + '">파일 받기</a></div></div>' };   // v18.8 첫 화면(포스터)·재생 실패 안내 · v18.9 서버 변환 중
    if (t === 'file') {   // v18.8 문서·파일 카드 (누르면 PDF 는 새 창에서 보기, 나머지는 받기)
      var ex = String(o.ext || '').toLowerCase(), fam = /^(pdf)$/.test(ex) ? 'pdf' : /^(ppt|pptx|key)$/.test(ex) ? 'ppt' : /^(doc|docx|hwp|hwpx|pages|txt)$/.test(ex) ? 'doc' : /^(xls|xlsx|csv|numbers)$/.test(ex) ? 'xls' : /^(zip|7z|rar)$/.test(ex) ? 'zip' : 'etc';
      var sz = o.size > 1048576 ? (o.size / 1048576).toFixed(1) + ' MB' : o.size ? Math.max(1, Math.round(o.size / 1024)) + ' KB' : '';
      var pvh = o.pv ? '<div class="fp"><img src="' + esc(o.pv) + '" alt="" draggable="false"></div>' : o.snip ? '<div class="fp txt"><pre>' + esc(o.snip) + '</pre></div>' : (o.pdfing ? '<div class="fp wait"><i></i>미리보기 만드는 중…</div>' : '');   // v18.9 미리보기
      return { cls: 'it file f-' + fam + (pvh ? ' haspv' : ''), style: '', html: pvh + '<div class="fbar"><div class="fi"><b>' + esc(ex.toUpperCase().slice(0, 4)) + '</b></div><div class="fn"><div class="fnm">' + esc(o.name || '파일') + '</div><div class="fsz">' + sz + (sz ? ' · ' : '') + '눌러서 미리보기</div></div></div>' };
    }
    if (t === 'card' && o.k === 'link') {   // v18.7 링크 카드 (유튜브는 미리보기 이미지)
      return { cls: 'it card lcard' + (o.img ? ' hasimg' : ''), style: '',
        html: '<div class="ls">' + (o.yt ? '<i class="yt"></i>' : '<i class="gl"></i>') + '<span>' + esc(o.site || host(o.url)) + '</span></div>' +
          (o.img ? '<div class="li" style="background-image:url(&quot;' + esc(o.img) + '&quot;)">' + (o.yt ? '<b class="lplay"></b>' : '') + '</div>' : '') +
          '<div class="lt">' + esc(o.title || o.url || '') + '</div>' + (o.desc ? '<div class="ld">' + esc(o.desc) + '</div>' : '') + '<div class="lu">' + esc(o.url || '') + '</div>' };
    }
    if (t === 'card') {                     // v18.7 카드 (할 일): 색 띠 · 제목 · 설명 · 기한 · 담당
      var who = o.who ? MD.users[o.who] : null, late = o.due && o.due < new Date().toISOString().slice(0, 10);
      return { cls: 'it card tcard', style: '--cc:' + (o.color || '#4262FF') + ';',
        html: '<div class="tx" style="' + (o.al ? 'text-align:' + o.al + ';' : '') + ffs(o) + '">' + richTx(o, txt) + '</div><div class="cd"' + (o.al ? ' style="text-align:' + o.al + '"' : '') + '>' + linkify(esc(o.desc || '')) + '</div>' +
          '<div class="cf">' + (o.due ? '<span class="cdue' + (late ? ' late' : '') + '">' + esc(o.due.slice(5).replace('-', '/')) + '</span>' : '') +
          (who ? (who.av ? '<img class="cav" src="' + esc(who.av) + '" title="' + esc(who.name) + '" alt="">' : '<span class="cav" title="' + esc(who.name) + '">' + esc(who.name.slice(-2)) + '</span>') : '') + '</div>' };
    }
    if (t === 'mind') {
      var root = !o.p, col = MD.mindColor(id), n = o.c ? MD.childrenOf(id).length : 0;
      return { cls: 'it mind' + (root ? ' root' : ''), style: '--bc:' + col + ';',
        html: '<div class="tx" style="font-size:' + (o.fs || (root ? 22 : 16)) + 'px;' + ffs(o) + '">' + (txt || '<span class="ph">' + (root ? '주제' : '내용') + '</span>') + '</div>' + (n ? '<b class="fold" data-unfold="' + id + '" title="접은 가지 펼치기">' + n + '</b>' : '') };
    }
    return null;
  }

  var lastBg = null;
  MD.paint = function () {
    if (MD.bgColor() !== lastBg) { lastBg = MD.bgColor(); MD.applyBg(); keys = {}; }   // v18.18 바탕이 바뀌면 글자 · 선 색을 다시 그림
    MD.layoutMind();
    var rk = rank(), seen = {};
    for (var id in MD.items) {
      var o = MD.items[id]; if (o.t === 'line' || o.t === 'pen' || o.t === 'timer') continue;
      if (o.t === 'mind' && !MD.L[id]) continue;
      seen[id] = 1;
      var b = MD.box(id), el = els[id], key = o.t === 'video' ? 'v|' + o.src + '|' + (o.name || '') + '|' + (o.link || '') + '|' + (o.poster || '') + '|' + (o.pv || '') + '|' + (o.conv || '') + '|' + (o.convfail || '') + '|' + (o.ck || []).join(',') : JSON.stringify(o) + '|' + (o.t === 'mind' ? MD.mindColor(id) + JSON.stringify(MD.L[id]) + (o.c ? MD.childrenOf(id).length : '') : '');
      if (!el) { el = document.createElement('div'); el.dataset.id = id; itemsEl.appendChild(el); els[id] = el; }
      if (keys[id] !== key && MD.editing !== id) {
        var h = itemHtml(id, o); if (!h) continue;
        el.className = h.cls; el.setAttribute('style', h.style); el.innerHTML = h.html; keys[id] = key;
      }
      el.style.left = b.x + 'px'; el.style.top = b.y + 'px'; el.style.width = b.w + 'px';
      if (o.t !== 'text') el.style.height = b.h + 'px'; else el.style.height = '';
      el.style.zIndex = rk[id] || 1;
      if (MD.ROT[o.t]) el.style.transform = o.r ? 'rotate(' + o.r + 'deg)' : '';   // v18.14 회전
      el.classList.toggle('lock', !!o.lock);
      el.classList.toggle('inking', MD.inkId === id);   // v18.9 손글씨 쓰는 중
      if (o.t === 'sticky' && MD.editing !== id) fitSticky(el, o);
      if (o.t === 'text') MD.H[id] = el.offsetHeight || MD.H[id];
    }
    for (var k in els) if (!seen[k]) { els[k].remove(); delete els[k]; delete keys[k]; delete MD.H[k]; }
    paintSvg();
    MD.paintOv();
    if (MD.navDirty) MD.navDirty();
  };
  MD.el = function (id) { return els[id]; };
  MD.dirty = function (id) { delete keys[id]; };   // v18.7 글 고친 뒤 링크 다시 그리기

  function paintSvg() {
    var u = '', o2 = '', fl = '', fon = MD.flowOn();
    // 마인드맵 가지
    for (var id in MD.L) {
      var o = MD.items[id]; if (!o || !o.p || !MD.L[o.p]) continue;
      var p = MD.L[o.p], c = MD.L[id], col = MD.mindColor(id), dir = c.dir || 1;
      var pr = !MD.items[o.p].p, x1 = dir > 0 ? p.x + p.w : p.x, y1 = pr ? p.y + p.h / 2 : p.y + p.h - 1;
      var x2 = dir > 0 ? c.x : c.x + c.w, y2 = c.y + c.h - 1, mx = (x1 + x2) / 2;
      u += '<path d="M' + x1 + ' ' + y1 + 'C' + mx + ' ' + y1 + ' ' + mx + ' ' + y2 + ' ' + x2 + ' ' + y2 + '" stroke="' + col + '" stroke-width="' + (pr ? 3 : 2) + '" fill="none" stroke-linecap="round"/>';
    }
    // 펜 · 연결선
    var list = Object.keys(MD.items).filter(function (k) { var t = MD.items[k].t; return t === 'line' || t === 'pen'; })
      .sort(function (a, b) { return (MD.items[a].z || 0) - (MD.items[b].z || 0); });
    // v18.17 고른 포스트잇 · 프레임 등에 이어진 선(이어진 트리 전체)을 흐르는 점선으로 — 저장하지 않고 보이기만
    var hot = {}, seeds = fon ? Array.from(MD.sel).filter(function (k) { var x = MD.items[k]; return x && x.t !== 'line' && x.t !== 'pen'; }) : [];
    if (seeds.length) {
      var adj = {}; list.forEach(function (id) { var x = MD.items[id]; if (x.t !== 'line') return; ['a', 'b'].forEach(function (e) { var t = x[e] && x[e].id; if (t) (adj[t] = adj[t] || []).push(id); }); });
      var q = seeds.slice(), seen = {}, n = 0; seeds.forEach(function (k) { seen[k] = 1; });
      while (q.length && n < 400) { var cur = q.shift(); (adj[cur] || []).forEach(function (lid) { if (hot[lid]) return; hot[lid] = 1; n++; var x = MD.items[lid]; ['a', 'b'].forEach(function (e) { var t = x[e] && x[e].id; if (t && !seen[t]) { seen[t] = 1; q.push(t); } }); }); }
    }
    list.forEach(function (id) {
      var o = MD.items[id];
      if (o.t === 'pen') {
        var pts = o.pts || []; if (!pts.length) return;
        var d = 'M' + pts.map(function (p) { return (o.x + p[0]) + ' ' + (o.y + p[1]); }).join('L');
        o2 += '<path class="pen" data-id="' + id + '" d="' + d + '" stroke="' + esc(MD.ink(o.color)) + '" stroke-width="' + (o.sw || 3) + '" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="' + (o.hl ? 0.4 : 1) + '"/>';
        o2 += '<path class="hit" data-id="' + id + '" d="' + d + '"/>';
        return;
      }
      var L = MD.linePath(o), col = esc(MD.ink(o.color)), sw = o.sw || 2;
      o2 += '<g class="ln" data-id="' + id + '"><path class="hit" data-id="' + id + '" d="' + L.d + '"/>' +
        ((o.fl || hot[id]) && fon ? '' : '<path d="' + L.d + '" stroke="' + col + '" stroke-width="' + sw + '" fill="none"' + dashAttr(o, sw) + ' stroke-linejoin="round"/>');
      if ((o.fl || hot[id]) && fon) fl += '<path d="' + L.d + '" stroke="' + col + '" stroke-width="' + sw + '" fill="none"' + dashAttr(o.fl ? o : Object.assign({}, o, { fl: true }), sw, true) + ' stroke-linejoin="round"' + (hot[id] && !o.fl ? ' data-hot="1"' : '') + '/>';
      if (o.eb !== false) o2 += '<path d="' + MD.arrowHead(L.b, L.angB, 8 + sw * 2) + '" fill="' + col + '"/>';
      if (o.ea) o2 += '<path d="' + MD.arrowHead(L.a, L.angA, 8 + sw * 2) + '" fill="' + col + '"/>';
      if (o.jd) o2 += '<circle cx="' + L.mid.x + '" cy="' + L.mid.y + '" r="' + (5 + sw * 1.5) + '" fill="' + (o.jdc || MD.ink('#1A1A1A')) + '"/>';   // v18.18 선 가운데 검은 점
      if (o.label) {
        var w = MD.textW(o.label, 13) + 12;
        o2 += '<rect x="' + (L.mid.x - w / 2) + '" y="' + (L.mid.y - 11) + '" width="' + w + '" height="22" rx="4" class="lbg"/><text x="' + L.mid.x + '" y="' + (L.mid.y + 4.5) + '" text-anchor="middle" class="lbl" data-id="' + id + '">' + esc(o.label) + '</text>';
      }
      o2 += '</g>';
    });
    under.innerHTML = u; over.innerHTML = o2;
    var flk = fl.replace(/animation-delay:-[\d.]+s/g, '');   // 바뀐 게 없으면 다시 넣지 않음
    if (flowSvg && flowSvg.__h !== flk) { flowSvg.innerHTML = fl; flowSvg.__h = flk; }
  }

  // ------------------------------------------------------------------ 겹쳐 그리기 (화면 좌표)
  var ovRaf = 0, lastOv = '', lastCur = '', curEl = null;
  MD.paintOv = function () { if (!ovRaf) ovRaf = requestAnimationFrame(function () { ovRaf = 0; paintOvNow(); }); };
  function sbox(b) { var p = MD.w2s(b.x, b.y); return { x: p.x, y: p.y, w: b.w * MD.view.z, h: b.h * MD.view.z }; }
  function paintOvNow() {
    if (!ov) return;
    var h = '', z = MD.view.z;
    // 다른 사람이 고른 항목
    MD.peers.forEach(function (p) {
      (p.sel || []).forEach(function (id) { var b = MD.box(id); if (!b) return; var s = sbox(b);
        h += '<div class="psel" style="left:' + (s.x - 3) + 'px;top:' + (s.y - 3) + 'px;width:' + (s.w + 6) + 'px;height:' + (s.h + 6) + 'px;--c:' + p.color + '"><i>' + esc(p.name) + '</i></div>'; });
    });
    // 내 선택
    var sel = Array.from(MD.sel).filter(function (id) { return MD.items[id]; });
    if (sel.length) {
      var one = sel.length === 1 ? MD.items[sel[0]] : null;
      if (one && one.t === 'line') {
        var L = MD.linePath(one), a = MD.w2s(L.a.x, L.a.y), b2 = MD.w2s(L.b.x, L.b.y), m = MD.w2s(L.mid.x, L.mid.y);
        h += '<i class="hdl end" data-h="la" style="left:' + a.x + 'px;top:' + a.y + 'px"></i><i class="hdl end" data-h="lb" style="left:' + b2.x + 'px;top:' + b2.y + 'px"></i>';
        h += '<i class="hdl mid" data-h="lm" title="두 번 눌러 글자" style="left:' + m.x + 'px;top:' + m.y + 'px"></i>';
      } else {
        var bb = sel.length > 1 ? MD.rbounds(sel) : MD.bounds(sel), s = sbox(bb), rr = one ? MD.rotOf(sel[0]) : 0, rc = { x: s.x + s.w / 2, y: s.y + s.h / 2 };   // v18.14 돌린 항목은 선택 상자 · 손잡이도 돌림
        if (rr) { var ob = sbox(MD.box(sel[0])); s = ob; rc = { x: s.x + s.w / 2, y: s.y + s.h / 2 }; }
        var RP = function (x, y) { return MD.rotPt({ x: x, y: y }, rc, rr); };
        h += '<div class="selbox" style="left:' + s.x + 'px;top:' + s.y + 'px;width:' + s.w + 'px;height:' + s.h + 'px' + (rr ? ';transform:rotate(' + rr + 'deg)' : '') + '"></div>';
        var gseen = {};   // v18.6 그룹 테두리 (점선)
        sel.forEach(function (id) { var g = MD.items[id].g; if (!g || gseen[g]) return; gseen[g] = 1; var gb = MD.bounds(Object.keys(MD.items).filter(function (k) { return MD.items[k].g === g; })); if (gb) { var gq = sbox(gb); h += '<div class="grpbox" style="left:' + (gq.x - 6) + 'px;top:' + (gq.y - 6) + 'px;width:' + (gq.w + 12) + 'px;height:' + (gq.h + 12) + 'px"><i>그룹</i></div>'; } });
        sel.forEach(function (id) { if (sel.length > 1) { var q = sbox(MD.box(id)); h += '<div class="selone" style="left:' + q.x + 'px;top:' + q.y + 'px;width:' + q.w + 'px;height:' + q.h + 'px"></div>'; } });
        if (one && MD.canEdit() && !one.lock && one.t !== 'mind' && one.t !== 'pen') {
          var hs = one.t === 'text' ? ['e', 'w'] : ['nw', 'ne', 'sw', 'se'].concat(/^(shape|frame|sticky|card|video)$/.test(one.t) ? ['n', 's', 'e', 'w'] : []);   // v18.7 포스트잇·카드도 가로·세로 따로
          hs.forEach(function (k) {
            var q0 = RP(s.x + (k.indexOf('w') >= 0 ? 0 : k.indexOf('e') >= 0 ? s.w : s.w / 2), s.y + (k.indexOf('n') >= 0 ? 0 : k.indexOf('s') >= 0 ? s.h : s.h / 2));
            h += '<i class="hdl r-' + k + '" data-h="' + k + '" style="left:' + q0.x + 'px;top:' + q0.y + 'px"></i>';
          });
          if (MD.ROT[one.t]) { var rq = RP(s.x - 20, s.y + s.h + 20); h += '<i class="hdl rot" data-h="' + (one.t === 'frame' ? 'mrot' : 'rot') + '" title="끌어서 돌리기 (Shift = 15° 단위 · 두 번 누르면 원래대로)' + (rr ? ' — ' + Math.round(rr) + '°' : '') + '" style="left:' + rq.x + 'px;top:' + rq.y + 'px"></i>'; }   // v18.14 회전 손잡이 (왼쪽 아래 - 위쪽은 도구줄과 겹침)
        }
        if (sel.length > 1 && MD.canEdit() && sel.some(function (k) { return !MD.items[k].lock && MD.items[k].t !== 'timer'; })) {   // v18.15 여러 개 · 그룹: 한꺼번에 크기(모서리) · 회전
          ['nw', 'ne', 'sw', 'se'].forEach(function (k) { h += '<i class="hdl r-' + k + '" data-h="m-' + k + '" title="한꺼번에 크기 (비율 유지)" style="left:' + (s.x + (k.indexOf('w') >= 0 ? 0 : s.w)) + 'px;top:' + (s.y + (k.indexOf('n') >= 0 ? 0 : s.h)) + 'px"></i>'; });
          h += '<i class="hdl rot" data-h="mrot" title="한꺼번에 돌리기 (Shift = 15° 단위)" style="left:' + (s.x - 20) + 'px;top:' + (s.y + s.h + 20) + 'px"></i>';
        }
        if (one && one.t === 'mind' && MD.canEdit()) {
          var mb = sbox(MD.box(sel[0])), dir = (MD.L[sel[0]] || {}).dir || 1, px = dir < 0 ? mb.x - 16 : mb.x + mb.w + 16;
          h += '<button class="mplus" data-act="mindChild" style="left:' + px + 'px;top:' + (mb.y + mb.h / 2) + 'px" title="하위 가지 (Tab)">+</button>';
          if (one.p) h += '<button class="mplus sib" data-act="mindSib" style="left:' + (mb.x + mb.w / 2) + 'px;top:' + (mb.y + mb.h + 16) + 'px" title="같은 단계 (Enter)">+</button>';
        }
      }
    }
    // 연결점 (마우스를 올린 항목)
    // v18.6 하나만 고른 항목은 마우스가 떠나도 연결점이 계속 보임 (마인드맵 가지는 + 버튼이 있어 제외)
    var dotIds = [];
    if (MD.canEdit() && MD.tool !== 'pen' && !MD.drag) {
      if (MD.hoverId && MD.items[MD.hoverId]) dotIds.push(MD.hoverId);
      if (sel.length === 1 && sel[0] !== MD.hoverId && MD.items[sel[0]].t !== 'mind') dotIds.push(sel[0]);
    }
    dotIds.forEach(function (did) {
      var ho = MD.items[did];
      if (ho.t !== 'line' && ho.t !== 'pen' && ho.t !== 'timer' && (ho.t !== 'frame' || (sel.length === 1 && sel[0] === did))) {   // v18.12 프레임은 골랐을 때 연결점
        var hb = sbox(MD.box(did)), dr = MD.rotOf(did), dc = { x: hb.x + hb.w / 2, y: hb.y + hb.h / 2 };
        ['t', 'r', 'b', 'l'].forEach(function (sd) {
          var dq = MD.rotPt({ x: sd === 'l' ? hb.x - 14 : sd === 'r' ? hb.x + hb.w + 14 : hb.x + hb.w / 2, y: sd === 't' ? hb.y - 14 : sd === 'b' ? hb.y + hb.h + 14 : hb.y + hb.h / 2 }, dc, dr), x = dq.x, y = dq.y;
          h += '<i class="cdot" data-cdot="' + sd + '" data-cid="' + did + '" style="left:' + x + 'px;top:' + y + 'px" title="끌어서 연결선"></i>';
        });
      }
    });
    if (MD.marquee) { var mq = MD.marquee; h += '<div class="marq" style="left:' + Math.min(mq.x1, mq.x2) + 'px;top:' + Math.min(mq.y1, mq.y2) + 'px;width:' + Math.abs(mq.x2 - mq.x1) + 'px;height:' + Math.abs(mq.y2 - mq.y1) + 'px"></div>'; }
    if (MD.dropTarget) { var dt = MD.box(MD.dropTarget); if (dt) { var ds = sbox(dt); h += '<div class="dropt" style="left:' + (ds.x - 4) + 'px;top:' + (ds.y - 4) + 'px;width:' + (ds.w + 8) + 'px;height:' + (ds.h + 8) + 'px"></div>'; } }
    if (MD.ghost) h += MD.ghost;
    // 댓글 핀
    var threads = {}, tn = 0;
    Object.keys(MD.comments).forEach(function (k) { var c = MD.comments[k]; if (!c.thread) threads[k] = { c: c, n: 1 }; });
    Object.keys(MD.comments).forEach(function (k) { var c = MD.comments[k]; if (c.thread && threads[c.thread]) threads[c.thread].n++; });
    Object.keys(threads).forEach(function (k) {
      var t = threads[k], c = t.c; if (c.resolved && !MD.showResolved) return; if (!c.resolved) tn++;
      var p = MD.commentPos(c), s = MD.w2s(p.x, p.y);
      h += '<button class="cpin' + (c.resolved ? ' done' : '') + (MD.openThread == c.id ? ' on' : '') + '" data-thread="' + c.id + '" style="left:' + s.x + 'px;top:' + s.y + 'px" title="' + esc(MD.uname(c.uid) + ': ' + c.body.slice(0, 60)) + '"><svg viewBox="0 0 32 32"><path class="bb" d="M6 4h20a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H15l-6 5v-5H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"/><path class="ln" d="M10 11h12M10 16h9"/></svg>' + (t.n > 1 ? '<b>' + t.n + '</b>' : '') + '</button>';
    });
    if (MD.pendingPin) { var pp = MD.w2s(MD.pendingPin.x, MD.pendingPin.y); h += '<button class="cpin on new" style="left:' + pp.x + 'px;top:' + pp.y + 'px"><svg viewBox="0 0 32 32"><path class="bb" d="M6 4h20a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H15l-6 5v-5H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"/><path class="ln" d="M10 11h12M10 16h9"/></svg></button>'; }
    if (h !== lastOv) { ov.innerHTML = h; lastOv = h; }
    // 다른 사람 커서 (따로 그려서 핀·손잡이를 자주 다시 만들지 않게)
    h = '';
    MD.peers.forEach(function (p) {
      if (!p.cur) return; var s = MD.w2s(p.cur.x, p.cur.y);
      h += '<div class="pcur" style="left:' + s.x + 'px;top:' + s.y + 'px;--c:' + p.color + '"><svg viewBox="0 0 20 20"><path d="M2 2l6 16 2.5-6.5L17 9z"/></svg><span>' + esc(p.name) + (p.edit ? ' ✎' : '') + '</span></div>';
    });
    if (!curEl) { curEl = document.createElement('div'); curEl.className = 'md-ov md-cur'; ov.parentNode.appendChild(curEl); }
    if (h !== lastCur) { curEl.innerHTML = h; lastCur = h; }
    var cn = $('#mdComN'); if (cn) { cn.hidden = !tn; cn.textContent = tn; }
    MD.emit('ov');
  }
  MD.commentPos = function (c) {
    if (c.item && MD.items[c.item]) { var b = MD.box(c.item); return { x: b.x + b.w - 6, y: b.y - 6 }; }
    return { x: c.x, y: c.y };
  };

  // ------------------------------------------------------------------ 미리보기 그림 (목록 썸네일)
  MD.thumbPng = function () {
    var ids = Object.keys(MD.items).filter(function (k) { return MD.items[k].t !== 'timer'; });
    var b = MD.bounds(ids); if (!b) return null;
    var W = 480, H = 300, c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d'); g.fillStyle = '#F5F6F8'; g.fillRect(0, 0, W, H);
    var k = Math.min((W - 30) / b.w, (H - 30) / b.h, 1.2), ox = (W - b.w * k) / 2 - b.x * k, oy = (H - b.h * k) / 2 - b.y * k;
    var X = function (x) { return ox + x * k; }, Y = function (y) { return oy + y * k; };
    ids.sort(function (a, bb) { var A = MD.items[a], Bb = MD.items[bb]; return ((A.t === 'frame' ? 0 : 1) - (Bb.t === 'frame' ? 0 : 1)) || ((A.z || 0) - (Bb.z || 0)); });
    ids.forEach(function (id) {
      var o = MD.items[id], q = MD.box(id); if (!q) return;
      if (o.t === 'line') { var L = MD.linePath(o); g.strokeStyle = o.color || '#1A1A1A'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(L.a.x), Y(L.a.y)); g.lineTo(X(L.b.x), Y(L.b.y)); g.stroke(); return; }
      if (o.t === 'pen') { g.strokeStyle = o.color || '#1A1A1A'; g.lineWidth = 1; g.beginPath(); (o.pts || []).forEach(function (p, i) { (i ? g.lineTo : g.moveTo).call(g, X(o.x + p[0]), Y(o.y + p[1])); }); g.stroke(); return; }
      var fill = o.t === 'card' || o.t === 'video' || o.t === 'file' ? '#ffffff' : o.t === 'sticky' ? (o.color || '#FFF9B1') : o.t === 'shape' ? (o.fill || '#fff') : o.t === 'frame' ? (o.fill || '#fff') : o.t === 'mind' ? (o.p ? 'transparent' : '#fff') : o.t === 'image' ? '#cfd3da' : 'transparent';
      if (fill !== 'transparent') { g.fillStyle = fill; g.fillRect(X(q.x), Y(q.y), q.w * k, q.h * k); }
      if (o.t === 'shape' || o.t === 'frame' || (o.t === 'mind' && !o.p)) { g.strokeStyle = o.t === 'mind' ? MD.mindColor(id) : '#999'; g.lineWidth = 1; g.strokeRect(X(q.x), Y(q.y), q.w * k, q.h * k); }
      if (o.t === 'mind' && o.p) { g.strokeStyle = MD.mindColor(id); g.beginPath(); g.moveTo(X(q.x), Y(q.y + q.h)); g.lineTo(X(q.x + q.w), Y(q.y + q.h)); g.stroke(); }
      if (o.t === 'text' || o.t === 'mind') { g.fillStyle = '#555'; g.fillRect(X(q.x + 4), Y(q.y + q.h / 2 - 2), Math.max(2, (q.w - 8) * k * 0.8), Math.max(1, 3 * k + 1)); }
    });
    return c.toDataURL('image/png');
  };
})();
