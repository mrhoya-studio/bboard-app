/* B-Board (구 MindBoard) v15.5 — 도구 · 마우스/터치 · 글자 편집 · 선택 도구줄 · 댓글 · 공유 · 타이머 · 템플릿 · 키보드 */
(function () {
  'use strict';
  var MD = window.MD, $ = MD.$, $$ = MD.$$, esc = MD.esc, B = window.MD_BOOT;
  var stage, raf = 0;
  function repaint() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; MD.paint(); renderCtx(); }); }
  MD.repaint = repaint;

  // ------------------------------------------------------------------ 도구
  var TOOLS = [   // v18.7 선택 · 글자 · 포스트잇 · 도형 · 연결선 · 펜 · 프레임 | 마인드맵 · 카드 · 댓글 · 이미지·영상 · 화면 이동
    ['select', 'V', '선택', '<path d="M6 3.5l12 7.2-5.4 1.5-2.6 5.3z" fill="currentColor"/>'],
    ['text', 'T', '글자', '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>'],
    ['sticky', 'N', '포스트잇', '<path d="M4 4h16v10.5L14.5 20H4z"/><path d="M14 20v-6h6"/>'],
    ['shape', 'S', '도형', '<rect x="3" y="10" width="10" height="10" rx="1"/><circle cx="16" cy="8" r="5"/>'],
    ['line', 'L', '연결선 · 화살표', '<path d="M5 19L19 5M19 5h-7M19 5v7"/>'],
    ['divider', 'D', '구분선 — 가로 · 세로 직선 (항목에 붙지 않음)', '<path d="M3 12h18"/><path d="M3 8.5v7M21 8.5v7" stroke-width="1.4"/>'],   // v18.14
    ['pen', 'P', '펜', '<path d="M6 21L12 3l6 18M8.2 14.5h7.6"/>'],
    ['frame', 'F', '프레임 (영역 묶기)', '<path d="M7 3v18M17 3v18M3 7h18M3 17h18"/>'],
    ['mind', 'M', '마인드맵', '<circle cx="12" cy="12" r="3"/><path d="M15 12h3M6 12h3M18 12c0-4 2-6 3-6M18 12c0 4 2 6 3 6M6 12c0-4-2-6-3-6M6 12c0 4-2 6-3 6"/>'],
    ['card', 'K', '카드 (할 일 · 기한 · 담당)', '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18M7 13h7M7 16h4"/>'],
    ['comment', 'C', '댓글', '<path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/>'],
    ['image', 'I', '이미지 · 영상(mp4) · 문서(pdf·ppt…) 올리기', '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>'],
    ['vlink', 'Y', '영상 링크 (YouTube · Vimeo 주소)', '<rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M10 9.3l5 2.7-5 2.7z" fill="currentColor"/>'],
    ['hand', 'H', '화면 이동 (Space 누른 채 끌기 · 가운데/오른쪽 버튼 끌기)', '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5a1.5 1.5 0 0 1 3 0V11m0-4.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L3.5 14a1.6 1.6 0 0 1 2.6-1.8L8 14"/>']
  ];
  function renderTools() {
    var ed = MD.canEdit(), cm = MD.canComment();
    $('#mdTools').innerHTML = TOOLS.filter(function (t) { return !(t[0] === 'comment' && !cm) && (ed || t[0] === 'select' || t[0] === 'hand' || (t[0] === 'comment' && cm)); }).map(function (t) {
      var kl = keyLabel('tool.' + t[0]);
      return '<button class="md-tool' + (MD.tool === t[0] ? ' on' : '') + '" data-tool="' + t[0] + '" title="' + t[2] + (kl ? ' (' + kl + ')' : '') + '"><svg viewBox="0 0 24 24">' + t[3] + '</svg></button>';
    }).join('') + (ed ? '<span class="md-tsep"></span><button class="md-tool" data-act="tplOpen" title="템플릿"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><path d="M17 13v8M13 17h8"/></svg></button>' : '');
    stage.dataset.tool = MD.tool;
  }
  MD.setTool = function (t) {
    if (t === 'image') { $('#mdFile').click(); return; }
    if (t === 'vlink') { openVlink(); return; }
    MD.tool = t; renderTools(); renderSub();
  };
  function renderSub() {
    var s = $('#mdSub'), o = MD.toolOpt, h = '';
    if (MD.tool === 'sticky') {
      h = MD.STICKY.map(function (c) { return '<button class="sw' + ((o.sticky || MD.STICKY[0]) === c ? ' on' : '') + '" data-opt="sticky" data-v="' + c + '" style="background:' + c + '"></button>'; }).join('') +
        '<span class="md-tsep h"></span><button class="pw txt' + ((o.sshape || 'sq') === 'sq' ? ' on' : '') + '" data-opt="sshape" data-v="sq" title="정사각형 포스트잇">▢ 정사각</button><button class="pw txt' + (o.sshape === 'rect' ? ' on' : '') + '" data-opt="sshape" data-v="rect" title="직사각형 포스트잇">▭ 직사각</button>';
    } else if (MD.tool === 'shape') {
      h = Object.keys(MD.SHAPES).map(function (k) { var w = 28, hh = 20; return '<button class="shp' + ((o.shape || 'rect') === k ? ' on' : '') + '" data-opt="shape" data-v="' + k + '" title="' + MD.SHAPE_NAMES[k] + '"><svg viewBox="-2 -2 32 24" width="30" height="22">' + MD.SHAPES[k](w, hh) + '</svg></button>'; }).join('');
    } else if (MD.tool === 'pen') {
      h = ['#1A1A1A', '#F24726', '#4262FF', '#12B76A', '#FAC710', '#9510AC'].map(function (c) { return '<button class="sw round' + ((o.pen || '#1A1A1A') === c ? ' on' : '') + '" data-opt="pen" data-v="' + c + '" style="background:' + c + '"></button>'; }).join('') +
        '<span class="md-tsep h"></span>' + [2, 4, 8].map(function (w) { return '<button class="pw' + ((o.pw || 3) === w || (!o.pw && w === 2) ? '' : '') + ((o.pw || 4) === w ? ' on' : '') + '" data-opt="pw" data-v="' + w + '" title="굵기 ' + w + '"><i style="height:' + w + 'px"></i></button>'; }).join('') +
        '<button class="pw' + (o.hl ? ' on' : '') + '" data-opt="hl" title="형광펜">🖍</button><button class="pw' + (o.erase ? ' on' : '') + '" data-opt="erase" title="지우개 (펜 자국 지우기)">⌫</button>';
    } else if (MD.tool === 'line') {
      h = [['curve', '곡선'], ['elbow', '꺾은선'], ['straight', '직선']].map(function (x) { return '<button class="pw txt' + ((o.lst || 'curve') === x[0] ? ' on' : '') + '" data-opt="lst" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('');
    }
    s.innerHTML = h; s.hidden = !h;
    if (h) { var b = $('#mdTools [data-tool="' + MD.tool + '"]'); if (b) s.style.top = (b.getBoundingClientRect().top - 4) + 'px'; }
  }


  // ------------------------------------------------------------------ v18.9 단축키 (바꿀 수 있음 · 이 PC 브라우저에 저장)
  var KEYACTS = [   // [id, 묶음, 이름, 기본 키]
    ['tool.select', '도구', '선택', ['V']], ['tool.hand', '도구', '화면 이동', ['H']], ['tool.sticky', '도구', '포스트잇', ['N']], ['tool.text', '도구', '글자', ['T']],
    ['tool.shape', '도구', '도형', ['S']], ['tool.line', '도구', '연결선 · 화살표', ['L']], ['tool.divider', '도구', '구분선 (가로 · 세로)', ['D']], ['tool.pen', '도구', '펜', ['P']], ['tool.frame', '도구', '프레임 (영역)', ['Shift+F']],
    ['tool.mind', '도구', '마인드맵', ['M']], ['tool.card', '도구', '카드 (할 일)', ['K']], ['tool.comment', '도구', '댓글', ['C']], ['tool.image', '도구', '이미지 · 영상 · 문서 올리기', ['I']],
    ['tool.vlink', '도구', '영상 링크 (YouTube · Vimeo)', ['Y']],
    ['undo', '편집', '되돌리기', ['Ctrl+Z']], ['redo', '편집', '다시 하기', ['Ctrl+Shift+Z', 'Ctrl+Y']], ['selectAll', '편집', '모두 고르기', ['Ctrl+A']],
    ['dup', '편집', '복제', ['Ctrl+D']], ['del', '편집', '지우기', ['Delete', 'Backspace']], ['group', '편집', '그룹으로 묶기', ['Ctrl+G']], ['ungroup', '편집', '그룹 풀기', ['Ctrl+Shift+G']],
    ['backdrop', '편집', '프레임으로 묶기 (고른 것 밑에)', ['Ctrl+B']], ['lock', '편집', '잠그기 / 풀기', ['Ctrl+Shift+L']], ['front', '편집', '맨 앞으로', ['Ctrl+]']], ['back', '편집', '맨 뒤로', ['Ctrl+[']],
    ['ink', '편집', '포스트잇 손글씨', ['W']],
    ['search', '보기', '찾기', ['Ctrl+F']], ['fitAll', '보기', '보드 전체 보기', ['A', 'Shift+1', 'Ctrl+1']], ['fitSel', '보기', '고른 것 화면에 맞추기 (마야 F)', ['F', 'Shift+2']], ['zoom100', '보기', '100%', ['Ctrl+0']],
    ['zoomIn', '보기', '확대', ['=', 'Shift+=', 'Num+']], ['zoomOut', '보기', '축소', ['-', 'Num-']], ['help', '보기', '사용법', ['Shift+/']], ['keys', '보기', '단축키 설정', []]
  ];
  var KEYS = {}, krec = null;
  var RESERVED = /^(Ctrl\+[CVXWTNR]|Ctrl\+Shift\+[IJNT]|Escape|Enter|Tab|Space|Shift\+Enter|Shift\+Tab|(Shift\+)?Arrow\w+|F5|F12)$/;
  function loadKeys() {
    var o = {}; try { o = JSON.parse(localStorage.getItem('bboard.keys') || '{}') || {}; } catch (x) {}
    KEYS = {}; KEYACTS.forEach(function (a) { KEYS[a[0]] = Array.isArray(o[a[0]]) ? o[a[0]].slice() : a[3].slice(); });
  }
  function saveKeys() {
    var o = {}; KEYACTS.forEach(function (a) { if (JSON.stringify(KEYS[a[0]]) !== JSON.stringify(a[3])) o[a[0]] = KEYS[a[0]]; });
    try { localStorage.setItem('bboard.keys', JSON.stringify(o)); } catch (x) {}
  }
  function keyName(e) {
    var c = e.code || '', k = e.key || '';
    if (/^Key[A-Z]$/.test(c)) return c.slice(3);
    if (/^Digit\d$/.test(c)) return c.slice(5);
    if (/^Numpad\d$/.test(c)) return 'Num' + c.slice(6);
    var m = { NumpadAdd: 'Num+', NumpadSubtract: 'Num-', NumpadMultiply: 'Num*', NumpadDivide: 'Num/', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backquote: '`' };
    if (m[c]) return m[c];
    if (k === ' ') return 'Space';
    return k.length === 1 ? k.toUpperCase() : k;
  }
  function comboOf(e) { var n = keyName(e); if (!n || /^(Control|Shift|Alt|Meta|Process|Unidentified|HangulMode|HanjaMode)$/.test(n)) return ''; return (e.ctrlKey || e.metaKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey ? 'Shift+' : '') + n; }
  function actOfCombo(c) { for (var i = 0; i < KEYACTS.length; i++) if ((KEYS[KEYACTS[i][0]] || []).indexOf(c) >= 0) return KEYACTS[i][0]; return null; }
  function keyLabel(id) { return (KEYS[id] || [])[0] || ''; }
  function keyActName(id) { var a = KEYACTS.filter(function (x) { return x[0] === id; })[0]; return a ? a[2] : id; }
  MD.keyLabel = keyLabel; MD.comboOf = comboOf;
  loadKeys();

  // ------------------------------------------------------------------ 만들기
  function lastFont() { try { return localStorage.getItem('bboard.ff') || ''; } catch (x) { return ''; } }
  function newItem(d, edit) {
    var id = MD.uid(); d.z = d.t === 'frame' ? MD.minZ() - 1 : MD.maxZ() + 1; d.by = MD.me.id;
    if (/^(sticky|text|shape|mind)$/.test(d.t) || (d.t === 'card' && d.k !== 'link')) { var lf = lastFont(); if (lf && !d.ff) d.ff = lf; }   // v18.9 새 항목은 마지막으로 고른 글꼴
    MD.put(id, d); MD.sel = new Set([id]); MD.emit('sel'); MD.paint();
    if (edit) startEdit(id, true);        // 누른 쪽에서 기본 동작(포커스 옮기기)을 막아 두었음
    return id;
  }
  MD.newItem = newItem;
  function placeAt(p, w, h) { return { x: Math.round(p.x - w / 2), y: Math.round(p.y - h / 2) }; }
  function viewCenter() { var r = MD.stageRect; return MD.s2w(r.left + r.width / 2, r.top + r.height / 2); }
  MD.viewCenter = viewCenter;

  // 이미지 올리기
  function uploadImages(files, at) {
    files = Array.prototype.filter.call(files || [], function (f) { return /^(image|video)\//.test(f.type) || DOC_RX.test(f.name || '') || /\.(mp4|webm|mov|m4v)$/i.test(f.name || ''); });
    if (!files.length) return;
    if (!MD.canEdit()) return MD.toast('편집 권한이 없습니다.');
    var p = at || viewCenter(), n = 0;
    files.forEach(function (f, i) {
      var fd = new FormData(); fd.append('file', f, f.name || 'paste.png');
      var isVid = /^video\//.test(f.type) || /\.(mp4|webm|mov|m4v)$/i.test(f.name || ''), probe = isVid ? probeVideo(f) : null;
      var isDoc = !isVid && !/^image\//.test(f.type) && DOC_RX.test(f.name || '');
      MD.setSync(isVid ? '영상 올리는 중…' : '이미지 올리는 중…');
      MD.api('/mind/api/' + MD.bid + '/upload', undefined, fd).then(function (j) {
        if (isDoc) {   // v18.8 문서·파일 카드 · v18.9 미리보기 (파일 안 미리보기 그림 · PDF 첫 쪽 · 글 파일 앞부분 · 서버 LibreOffice 변환)
          var dext = String(j.ext || (f.name || '').split('.').pop()).toLowerCase(), big = !!j.pv || dext === 'pdf' || !!j.pdfing || /^(txt|csv)$/.test(dext);
          var mk = function (snip) {
            var dq = placeAt({ x: p.x + (i % 4) * 300, y: p.y + Math.floor(i / 4) * (big ? 320 : 96) }, 280, big ? 300 : 76);   // v18.9 여러 개는 나란히
            var dd = { t: 'file', src: j.url, name: f.name || '파일', ext: dext, size: j.size || f.size, x: dq.x, y: dq.y, w: 280, h: big ? 300 : 76 };
            if (j.pv) dd.pv = j.pv; if (j.pdfing) dd.pdfing = 1; if (snip) dd.snip = snip;
            var nid = newItem(dd); MD.setSync('저장됨');
            if (dext === 'pdf' && !j.pv) makePdfThumb(nid, j.url);
          };
          if (/^(txt|csv)$/.test(dext)) { f.slice(0, 6000).arrayBuffer().then(function (b) { mk(decodeText(new Uint8Array(b)).slice(0, 1500)); }).catch(function () { mk(''); }); } else mk('');
          return;
        }
        if (isVid) {   // v18.7 영상 카드: 영상 비율대로 (가로 480) · v18.8 1초쯤 화면을 첫 화면(포스터)으로, 재생 못 하는 형식은 바로 안내
          probe.then(function (pr) {
            var fin = function (poster) {
              var w = 480, h = Math.round(w * (pr.h && pr.w ? pr.h / pr.w : 9 / 16)) + 34, q = placeAt({ x: p.x + i * 30, y: p.y + i * 30 }, w, h), d = { t: 'video', src: j.url, name: f.name || '영상', x: q.x, y: q.y, w: w, h: h };
              if (poster) d.poster = poster; if (j.conv) d.conv = 1; newItem(d); MD.setSync('저장됨');
              if (j.conv) MD.toast('브라우저에서 재생되지 않는 형식(' + (j.codec || '') + ')이라 서버에서 H.264 로 바꾸는 중입니다 — 끝나면 자동으로 바뀝니다.');   // v18.9 ffmpeg 자동 변환
              else if (!pr.ok) MD.toast('이 영상은 브라우저에서 재생할 수 없는 형식일 수 있습니다 (H.265 · ProRes 등) — H.264 mp4로 바꿔 올려 주세요. (관리자가 B-Board 목록 › 서버 도구에서 ffmpeg 위치를 지정하면 자동 변환됩니다)');
            };
            if (!pr.poster) return fin('');
            var fd2 = new FormData(); fd2.append('file', pr.poster, 'poster.jpg');
            MD.api('/mind/api/' + MD.bid + '/upload', undefined, fd2).then(function (j2) { fin(j2.url); }).catch(function () { fin(''); });
          });
          return;
        }
        var im = new Image(); im.onload = function () {
          var w = im.naturalWidth || 480, h = im.naturalHeight || 320;   // v18.14 원본 크기 그대로 (1픽셀 = 보드 1)
          var q = placeAt({ x: p.x + i * 30, y: p.y + i * 30 }, w, h);
          newItem({ t: 'image', src: j.url, x: q.x, y: q.y, w: w, h: h }); n++;
        }; im.src = j.url;
      }).catch(function (e) { MD.toast(e.message); });
    });
  }

  var DOC_RX = /\.(pdf|pptx?|docx?|xlsx?|csv|txt|hwpx?|key|pages|numbers|zip|7z|rar|psd|ai|fbx|obj|ma|mb|blend)$/i;   // v18.8 문서·파일
  function fileHref(o) { return o.src + (String(o.ext).toLowerCase() === 'pdf' ? '' : '?dl=1&n=' + encodeURIComponent(o.name || 'file')); }
  function dlHref(o) { return o.src + '?dl=1&n=' + encodeURIComponent(o.name || 'file'); }
  function decodeText(u8) { try { return new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch (x) { try { return new TextDecoder('euc-kr').decode(u8); } catch (y) { return new TextDecoder().decode(u8); } } }   // 엑셀 CSV(CP949)도
  // v18.8 영상 확인: 브라우저가 풀 수 있는지 + 1초쯤 화면을 JPEG 로 (첫 화면이 검은 영상도 썸네일이 보이게)
  function grabFrame(v, cb) {
    try { var W = Math.min(960, v.videoWidth), H = Math.round(W * v.videoHeight / v.videoWidth), c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(v, 0, 0, W, H); c.toBlob(function (b) { cb(b); }, 'image/jpeg', 0.82); } catch (x) { cb(null); }
  }
  function probeVideo(file) {
    return new Promise(function (res) {
      var u = URL.createObjectURL(file), v = document.createElement('video'), done = false;
      var end = function (r) { if (done) return; done = true; try { URL.revokeObjectURL(u); } catch (x) {} res(r); };
      v.muted = true; v.preload = 'auto'; v.playsInline = true;
      v.onerror = function () { end({ ok: false, w: 0, h: 0 }); };
      v.onloadedmetadata = function () { if (!v.videoWidth) { end({ ok: false, w: 0, h: 0 }); return; } try { v.currentTime = Math.min(1, (v.duration || 3) / 3); } catch (x) {} };
      v.onseeked = function () { grabFrame(v, function (b) { end({ ok: true, w: v.videoWidth, h: v.videoHeight, poster: b }); }); };
      setTimeout(function () { end({ ok: v.videoWidth > 0, w: v.videoWidth, h: v.videoHeight }); }, 9000);
      v.src = u;
    });
  }
  // 예전에 올려 첫 화면이 없는 영상: 편집할 수 있는 사람 화면에서 한 번 만들어 저장
  var posterBusy = {};
  function autoPoster(v) {
    var el = v.closest('.it'), id = el && el.dataset.id, o = id && MD.items[id];
    if (!o || o.t !== 'video' || o.poster || posterBusy[id] || !MD.canEdit() || !v.videoWidth) return;
    posterBusy[id] = 1;
    grabFrame(v, function (b) {
      if (!b) return;
      var fd = new FormData(); fd.append('file', b, 'poster.jpg');
      MD.api('/mind/api/' + MD.bid + '/upload', undefined, fd).then(function (j) { if (MD.items[id] && !MD.items[id].poster) MD.patch([id], function (n) { n.poster = j.url; }, { noUndo: true }); }).catch(function () {});
    });
  }
  function vErr(v, msg) { var el = v.closest('.it'); if (el) el.classList.add('vbad'); if (msg) MD.toast(msg); }

  // ------------------------------------------------------------------ 글자 편집
  function startEdit(id, isNew) {
    var o = MD.items[id], el = MD.el(id); if (!o || !MD.canEdit() || o.lock) return;
    if (o.t === 'line') return editLabel(id);
    if (o.t === 'frame') { var ft = el && el.querySelector('.ft'); if (!ft) return; return editIn(id, ft, 'title', isNew); }
    if (o.t === 'image' || o.t === 'pen' || o.t === 'video' || o.t === 'file' || (o.t === 'card' && o.k === 'link')) return;
    if (!el) { MD.paint(); el = MD.el(id); } if (!el) return;
    var tx = el.querySelector('.tx .txi') || el.querySelector('.tx'); if (!tx) return;   // v18.11 포스트잇은 안쪽 글 상자
    editIn(id, tx, 'text', isNew);
  }
  MD.startEdit = startEdit;
  function editIn(id, tx, field, isNew) {
    finishEdit();
    var o = MD.items[id], before = MD.clone(o);
    MD.editing = id; MD.sync();
    var el = MD.el(id); el.classList.add('editing');
    var rich = field === 'text' && (/^(sticky|text|shape)$/.test(o.t) || (o.t === 'card' && o.k !== 'link'));   // v18.11 글 일부 서식
    if (rich) {
      tx.innerHTML = o.html ? MD.cleanRich(o.html) : esc(o[field] || '').replace(/\n/g, '<br>');
      tx.contentEditable = 'true';
      try { document.execCommand('defaultParagraphSeparator', false, 'div'); document.execCommand('styleWithCSS', false, false); } catch (x) {}
    } else {
      tx.textContent = o[field] || '';
      try { tx.contentEditable = 'plaintext-only'; } catch (e) { tx.contentEditable = 'true'; }
      if (tx.contentEditable !== 'plaintext-only') tx.contentEditable = 'true';
    }
    tx.focus();
    var r = document.createRange(); r.selectNodeContents(tx); if (!isNew) r.collapse(false); var s = getSelection(); s.removeAllRanges(); s.addRange(r);
    var live = function () {      // 마인드맵 · 글자는 쓰는 동안 크기 맞추기
      if (o.t === 'mind' || o.t === 'sticky') { var cur = MD.items[id]; if (!cur) return; cur[field] = tx.innerText.replace(/\n$/, ''); if (o.t === 'mind') { MD.layoutMind(); var b = MD.box(id); el.style.left = b.x + 'px'; el.style.top = b.y + 'px'; el.style.width = b.w + 'px'; el.style.height = b.h + 'px'; } MD.paintOv(); }
    };
    tx.addEventListener('input', live);
    var paste = function (ev) {   // 다른 곳에서 붙여넣은 글은 서식 없이 (웹 페이지 서식 섞임 방지)
      var t = ev.clipboardData && ev.clipboardData.getData('text/plain'); if (t == null) return;
      ev.preventDefault(); try { document.execCommand('insertText', false, t); } catch (x) {}
    };
    if (rich) tx.addEventListener('paste', paste);
    MD.finishEdit = finishEdit;
    editState = { id: id, tx: tx, field: field, before: before, live: live, isNew: isNew, rich: rich, paste: paste };
    renderCtx();   // 고치는 동안 선택 도구줄 숨김
    if (rich) fmtBar();
  }
  var editState = null;
  function keepEditFocus(id) {   // v18.12 만들자마자 바로 글쓰기 — 다시 그리기 · 클릭 뒤에도 입력 칸에 포커스
    [0, 60, 200].forEach(function (ms) { setTimeout(function () {
      if (!editState || editState.id !== id) return;
      if (!editState.tx.isConnected) { var el = MD.el(id); var tx2 = el && (el.querySelector('.tx .txi') || el.querySelector('.tx')); if (tx2) { editState = null; MD.editing = null; startEdit(id, true); } return; }
      if (document.activeElement !== editState.tx) { editState.tx.focus(); var r = document.createRange(); r.selectNodeContents(editState.tx); r.collapse(false); var sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); }
    }, ms); });
  }
  MD.keepEditFocus = keepEditFocus;
  function finishEdit(cancel) {
    var e = editState; if (!e) return null; editState = null; if (MD.dirty) MD.dirty(e.id);
    e.tx.removeEventListener('input', e.live); e.tx.contentEditable = 'false';
    if (e.rich) { e.tx.removeEventListener('paste', e.paste); fmtClose(); }
    var el = MD.el(e.id); if (el) el.classList.remove('editing');
    MD.editing = null;
    var cur = MD.items[e.id];
    if (cur) {
      var v = e.tx.innerText.replace(/\n$/, '');
      var after = MD.clone(cur); after[e.field] = v;
      if (e.rich) { var hh = MD.cleanRich(e.tx.innerHTML); if (v.trim() && MD.richFmt(hh)) after.html = hh; else delete after.html; }   // 꾸밈이 있을 때만 html
      if (cancel) after = e.before;
      MD.items[e.id] = MD.clone(e.before);           // commit 가 before→after 로 기록하게
      MD.commit([{ id: e.id, before: e.before, after: after }]);
    }
    repaint(); $('#mdStage').focus({ preventScroll: true });
    return e.id;
  }
  MD.finishEdit = finishEdit;
  // ------------------------------------------------------------------ v18.11 글 서식 막대 (고치는 중: 고른 글자만 굵게 · 색 …, 정렬은 항목 전체)
  var FMT_COL = ['#1A1A1A', '#F24726', '#E0161B', '#FF9D48', '#FAC710', '#12B76A', '#12CDD4', '#4262FF', '#2D9BF0', '#9510AC', '#DA0063', '#8C8C8C', '#FFFFFF'];
  var FMT_HL = ['#FFF59D', '#FFD6E4', '#C1F0E9', '#CDE3FF', '#E3D7FF', '#FFD9A8', '#D5F692'];
  var fmtRange = null;
  function fmtBar() {
    fmtClose();
    var b = document.createElement('div'); b.id = 'mdFmt'; b.className = 'md-fmt';
    var o = MD.items[editState.id] || {}, al = editState.tx.style.textAlign || o.al || (o.t === 'sticky' || o.t === 'shape' ? 'center' : 'left');
    b.innerHTML = '<button data-fx="bold" title="굵게 (Ctrl+B)"><b>B</b></button><button data-fx="italic" title="기울임 (Ctrl+I)"><i>I</i></button><button data-fx="underline" title="밑줄 (Ctrl+U)"><u>U</u></button><button data-fx="strikeThrough" title="취소선"><s>S</s></button>' +
      '<span class="fsep"></span><span class="fpop"><button data-fpop title="글자 색"><span class="fa">가</span><i class="fbar" id="mdFmtCol"></i></button><span class="fpanel">' + FMT_COL.map(function (c) { return '<button class="sw" data-fcol="' + c + '" style="background:' + c + '" title="' + c + '"></button>'; }).join('') + '<label class="fpick" title="다른 색">＋<input type="color" data-fcolin></label></span></span>' +
      '<span class="fpop"><button data-fpop title="형광펜 (글자 배경)"><span class="fa hl">가</span></button><span class="fpanel">' + FMT_HL.map(function (c) { return '<button class="sw" data-fhl="' + c + '" style="background:' + c + '"></button>'; }).join('') + '<button class="sw none" data-fhl="transparent" title="없애기"></button></span></span>' +
      '<button data-fsz="-1" title="고른 글자 작게">A−</button><button data-fsz="1" title="고른 글자 크게">A+</button>' +
      '<span class="fsep"></span>' + [['left', '왼쪽 정렬', '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>'], ['center', '가운데 정렬', '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>'], ['right', '오른쪽 정렬', '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>']].map(function (x) { return '<button data-fal="' + x[0] + '" class="' + (al === x[0] ? 'on' : '') + '" title="' + x[1] + '"><svg viewBox="0 0 24 24">' + x[2] + '</svg></button>'; }).join('') +
      '<span class="fsep"></span><button data-fx="removeFormat" title="고른 글자의 서식 지우기">⌫ 서식</button><button class="pri" data-fdone title="끝내기 (Esc · Ctrl+Enter)">완료</button>';
    $('#mdApp').appendChild(b);
    ['mousedown', 'pointerdown'].forEach(function (k) { b.addEventListener(k, function (ev) { if (!ev.target.closest('input')) ev.preventDefault(); else fmtSave(); }); });   // 고른 글자를 잃지 않게
    b.addEventListener('click', fmtClick);
    b.addEventListener('input', function (ev) { if (ev.target.matches('[data-fcolin]')) { fmtRestore(); fmtCmd('foreColor', ev.target.value); } });
    placeFmt();
  }
  function fmtClose() { var b = $('#mdFmt'); if (b) b.remove(); fmtRange = null; }
  function placeFmt() {
    var b = $('#mdFmt'); if (!b || !editState) return;
    var el = MD.el(editState.id); if (!el) return;
    var r = el.getBoundingClientRect(), x = r.left + r.width / 2 - b.offsetWidth / 2, y = r.top - b.offsetHeight - 14;
    if (y < 60) y = r.bottom + 14;
    b.style.left = Math.max(8, Math.min(window.innerWidth - b.offsetWidth - 8, x)) + 'px'; b.style.top = Math.min(window.innerHeight - b.offsetHeight - 8, y) + 'px';
  }
  function fmtSave() { var s = getSelection(); if (s.rangeCount && editState && editState.tx.contains(s.anchorNode)) fmtRange = s.getRangeAt(0).cloneRange(); }
  function fmtRestore() { if (!fmtRange || !editState) return; editState.tx.focus(); var s = getSelection(); s.removeAllRanges(); s.addRange(fmtRange); }
  function fmtCmd(cmd, val) {
    if (!editState) return;
    if (document.activeElement !== editState.tx) editState.tx.focus();
    try { document.execCommand('styleWithCSS', false, /^(foreColor|hiliteColor|backColor)$/.test(cmd)); } catch (x) {}
    try { document.execCommand(cmd, false, val == null ? null : val); } catch (x) {}
    if (cmd === 'hiliteColor' && val === 'transparent') try { document.execCommand('backColor', false, 'transparent'); } catch (x) {}
    try { document.execCommand('styleWithCSS', false, false); } catch (x) {}   // Ctrl+B 등 단축키는 <b> 태그로
    editState.live();
  }
  function fmtSize(dir) {   // 고른 글자만 1.25배 / 0.8배 (고른 글자가 없으면 항목 전체 크기)
    var s = getSelection(), tx = editState.tx;
    if (!s.rangeCount || s.isCollapsed || !tx.contains(s.anchorNode)) {
      var cur = MD.items[editState.id]; if (!cur) return;
      var base = cur.fs || parseFloat(getComputedStyle(tx).fontSize) || 16; cur.fs = Math.max(8, Math.min(FS_MAX, Math.round(base * (dir > 0 ? 1.15 : 0.87))));
      (editState.tx.closest('.tx') || tx).style.fontSize = cur.fs + 'px'; placeFmt(); return;
    }
    var r = s.getRangeAt(0), sp = document.createElement('span'); sp.style.fontSize = (dir > 0 ? 1.25 : 0.8) + 'em';
    sp.appendChild(r.extractContents()); r.insertNode(sp);
    var nr = document.createRange(); nr.selectNodeContents(sp); s.removeAllRanges(); s.addRange(nr); editState.live();
  }
  function fmtClick(ev) {
    var b = ev.target.closest('button'); if (!b || !editState) return;
    if (b.hasAttribute('data-fpop')) { var p = b.parentNode, was = p.classList.contains('open'); $$('#mdFmt .fpop.open').forEach(function (x) { x.classList.remove('open'); }); if (!was) p.classList.add('open'); return; }
    if (b.dataset.fx) { fmtCmd(b.dataset.fx); return; }
    if (b.dataset.fcol) { fmtCmd('foreColor', b.dataset.fcol); var cb = $('#mdFmtCol'); if (cb) cb.style.background = b.dataset.fcol; b.closest('.fpop').classList.remove('open'); return; }
    if (b.dataset.fhl) { fmtCmd('hiliteColor', b.dataset.fhl); b.closest('.fpop').classList.remove('open'); return; }
    if (b.dataset.fsz) { fmtSize(+b.dataset.fsz); return; }
    if (b.dataset.fal) {
      var cur = MD.items[editState.id]; if (cur) cur.al = b.dataset.fal;
      (editState.tx.closest('.tx') || editState.tx).style.textAlign = b.dataset.fal;
      $$('#mdFmt [data-fal]').forEach(function (x) { x.classList.toggle('on', x === b); }); return;
    }
    if (b.hasAttribute('data-fdone')) { finishEdit(); return; }
  }
  function editLabel(id) {
    var o = MD.items[id], L = MD.linePath(o), s = MD.w2s(L.mid.x, L.mid.y);
    var inp = document.createElement('input'); inp.className = 'md-lblin'; inp.value = o.label || ''; inp.placeholder = '글자';
    inp.style.left = s.x + 'px'; inp.style.top = s.y + 'px';
    $('#mdApp').appendChild(inp); inp.focus(); inp.select();
    var done = function (ok) { if (!inp.parentNode) return; var v = inp.value.trim(); inp.remove(); if (ok) MD.patch([id], function (n) { n.label = v; }); };
    inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); });
    inp.addEventListener('blur', function () { done(true); });
  }

  // ------------------------------------------------------------------ 마우스 · 터치
  var D = null, ptrs = {}, spaceDown = false;
  MD.drag = null;
  function itemAt(t) {
    if (!t || !t.closest) return null;
    var e = t.closest('#mdItems [data-id], #mdOver [data-id]'); return e ? e.dataset.id : null;
  }
  function itemUnder(x, y, skip) {
    var list = document.elementsFromPoint(x, y);
    for (var i = 0; i < list.length; i++) { var id = itemAt(list[i]); if (id && !(skip && skip[id]) && MD.items[id] && MD.items[id].t !== 'line' && MD.items[id].t !== 'pen') return id; }
    return null;
  }
  var lastMoved = false, linkT = 0, lastSyn = 0;   // v18.10 lastSyn: 터치 두 번 탭으로 만든 dblclick 시각
  function snapOn() { try { return localStorage.getItem('mind.snap') !== '0'; } catch (x) { return true; } }
  function gridMode() { try { return localStorage.getItem('mind.grid') || 'dots'; } catch (x) { return 'dots'; } }
  function applyGrid() { var g = gridMode(); stage.classList.toggle('g-lines', g === 'lines'); stage.classList.toggle('g-none', g === 'none'); }
  function grpOf(id) { var o = MD.items[id]; return o && o.g ? Object.keys(MD.items).filter(function (k) { return MD.items[k].g === o.g; }) : [id]; }
  function withGroups(arr) { var st = new Set(); arr.forEach(function (k) { grpOf(k).forEach(function (x) { st.add(x); }); }); return st; }
  MD.grpOf = grpOf;
  function nearSide(b, p, id) {
    if (id && MD.rotOf(id)) p = MD.rotPt(p, MD.center(b), -MD.rotOf(id));   // v18.14
    var c = [['t', Math.abs(p.y - b.y)], ['b', Math.abs(p.y - b.y - b.h)], ['l', Math.abs(p.x - b.x)], ['r', Math.abs(p.x - b.x - b.w)]];
    c.sort(function (a, b2) { return a[1] - b2[1]; }); return c[0][0];
  }

  // v18.12 연결한 항목끼리 가운데 맞춤 (보드 메뉴에서 끄기)
  function alignOn() { try { return localStorage.getItem('mind.alignLink') !== '0'; } catch (x) { return true; } }
  function linkAlign(lo, end) {   // lo[end] 쪽 항목을 반대쪽 항목의 가운데에 맞춤 → commit 변경 목록
    var oe = end === 'a' ? 'b' : 'a', ti = lo[end] && lo[end].id, si = lo[oe] && lo[oe].id, out = [];
    if (!alignOn() || !ti || !si || ti === si) return out;
    var to = MD.items[ti], so = MD.items[si]; if (!to || !so) return out;
    var bad = function (o) { return o.t === 'mind' || o.t === 'line' || o.t === 'pen'; };
    if (bad(to) || bad(so)) return out;
    var sb = MD.box(si), tb = MD.box(ti), sc = MD.center(sb), tc = MD.center(tb), horiz = Math.abs(tc.x - sc.x) >= Math.abs(tc.y - sc.y);
    lo[oe].s = horiz ? (tc.x > sc.x ? 'r' : 'l') : (tc.y > sc.y ? 'b' : 't');   // 마주 보는 변끼리 → 곧은 선
    lo[end].s = { r: 'l', l: 'r', t: 'b', b: 't' }[lo[oe].s];
    if (to.lock || to.t === 'frame') return out;      // 프레임 · 잠긴 항목은 옮기지 않음
    var dx = horiz ? 0 : Math.round(sc.x - tc.x), dy = horiz ? Math.round(sc.y - tc.y) : 0;
    if (!dx && !dy) return out;
    var gs = grpOf(ti), hit = function (a, c) { return a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h; };
    var clash = gs.some(function (k) { var kb = MD.box(k); if (!kb || /^(line|pen)$/.test(MD.items[k].t)) return false; kb = { x: kb.x + dx, y: kb.y + dy, w: kb.w, h: kb.h };
      return Object.keys(MD.items).some(function (j) { var jo = MD.items[j]; if (gs.indexOf(j) >= 0 || /^(line|pen|frame)$/.test(jo.t)) return false; var jb = MD.box(j); return jb && hit(kb, jb); }); });
    if (clash) return out;   // 옮기면 다른 항목과 겹치면 그대로 둠 (선만 곧게)
    gs.forEach(function (k) { var o = MD.items[k]; if (!o || o.t === 'line' || o.t === 'pen' || o.lock) return; var n = MD.clone(o); n.x = Math.round((o.x || 0) + dx); n.y = Math.round((o.y || 0) + dy); out.push({ id: k, before: MD.clone(o), after: n }); });
    return out;
  }
  function linkPairs(ids) {   // 옮기는 것과 선으로 이어진 바깥 항목
    var set = {}, out = []; ids.forEach(function (k) { set[k] = 1; });
    Object.keys(MD.items).forEach(function (k) { var o = MD.items[k]; if (o.t !== 'line' || !o.a || !o.b || !o.a.id || !o.b.id) return;
      if (set[o.a.id] && !set[o.b.id] && MD.items[o.b.id]) out.push([o.a.id, o.b.id]); else if (set[o.b.id] && !set[o.a.id] && MD.items[o.a.id]) out.push([o.b.id, o.a.id]); });
    return out.filter(function (p) { var m = MD.items[p[0]], n = MD.items[p[1]]; return m.t !== 'frame' && m.t !== 'mind' && n.t !== 'mind'; }).slice(0, 40);
  }
  // v18.15 여러 개 · 그룹 · 프레임 한꺼번에 크기 · 회전
  function xfIds(sel) {   // 고른 것 + 프레임 안 항목 (잠긴 것 제외), 마인드맵 하위 가지는 뿌리만
    var set = {};
    sel.forEach(function (k) { var o = MD.items[k]; if (!o || o.lock || o.t === 'timer') return; set[k] = 1; if (o.t === 'frame') MD.inFrame(k).forEach(function (x) { if (MD.items[x] && !MD.items[x].lock) set[x] = 1; }); });
    Object.keys(set).forEach(function (k) { var x = MD.items[k]; if (x.t === 'mind' && x.p) { delete set[k]; var r = MD.mindRoot(k); if (r !== k && MD.items[r] && !MD.items[r].lock) set[r] = 1; } });
    return Object.keys(set);
  }
  function xfItem(id, b, f) {   // b = 원래 항목, f = {k, ax, ay} (크기) · {th, cx, cy} (회전, 도)
    var o = MD.clone(b), k = f.k || 1, th = f.th || 0;
    var P = function (x, y) { var q = { x: x, y: y }; if (k !== 1) q = { x: f.ax + (q.x - f.ax) * k, y: f.ay + (q.y - f.ay) * k }; if (th) q = MD.rotPt(q, { x: f.cx, y: f.cy }, th); return q; };
    var R = function (v) { return Math.round(v * 10) / 10; };
    if (o.t === 'line') { ['a', 'b'].forEach(function (e) { if (o[e] && !o[e].id) { var q = P(o[e].x, o[e].y); o[e] = { x: R(q.x), y: R(q.y) }; } }); return o; }
    if (o.t === 'pen') {
      var abs = (o.pts || []).map(function (p) { return P(o.x + p[0], o.y + p[1]); }), mx = Math.min.apply(null, abs.map(function (q) { return q.x; })), my = Math.min.apply(null, abs.map(function (q) { return q.y; }));
      o.pts = abs.map(function (q) { return [R(q.x - mx), R(q.y - my)]; }); o.x = R(mx); o.y = R(my);
      o.w = Math.max(1, R(Math.max.apply(null, abs.map(function (q) { return q.x; })) - mx)); o.h = Math.max(1, R(Math.max.apply(null, abs.map(function (q) { return q.y; })) - my));
      if (k !== 1) o.sw = Math.max(1, R((o.sw || 3) * k)); return o;
    }
    var bx = o.t === 'mind' ? MD.box(id) : null, w0 = bx ? bx.w : (o.w || (o.t === 'text' ? 200 : 100)), h0 = bx ? bx.h : (o.t === 'text' ? (MD.H[id] || o.h || 40) : (o.h || 100)), c = P((o.x || 0) + w0 / 2, (o.y || 0) + h0 / 2);
    if (o.t === 'mind') { o.x = Math.round(c.x - w0 / 2); o.y = Math.round(c.y - h0 / 2); return o; }   // 마인드맵은 자리만
    var w = w0 * k, h = h0 * k;
    if (k !== 1) { o.w = Math.max(8, Math.round(w)); if (o.t !== 'text') o.h = Math.max(8, Math.round(h)); if (o.fs) o.fs = Math.max(6, Math.min(600, Math.round(o.fs * k))); if (o.iw) { /* 손글씨는 viewBox 라 그대로 늘어남 */ } }
    if (th && MD.ROT[o.t]) { var nr = Math.round((((+o.r || 0) + th) % 360 + 360) % 360 * 10) / 10; if (nr) o.r = nr; else delete o.r; }
    o.x = Math.round(c.x - w / 2); o.y = Math.round(c.y - h / 2);
    return o;
  }
  function xfApply(ids, f) {   // 도구줄 숫자로 바꾸기 (한 번에 되돌리기)
    var ch = []; ids.forEach(function (k) { var b = MD.items[k]; if (!b) return; var a = xfItem(k, b, f); if (JSON.stringify(a) !== JSON.stringify(b)) ch.push({ id: k, before: MD.clone(b), after: a }); });
    if (ch.length) MD.commit(ch); repaint();
  }
  function onDown(e) {
    var pin = e.target.closest('.cpin[data-thread]'); if (pin) { e.preventDefault(); openPanel(+pin.dataset.thread); return; }
    var mp = e.target.closest('.mplus'); if (mp && e.button === 0) { e.preventDefault(); act(mp.dataset.act); return; }
    if (e.target.closest('.md-ctx,.md-panel,.md-pop,.md-modal,.md-bar,.md-sub,.md-lblin,.cpin,.mplus,.fold,.rx span,.it [data-link],.vplay')) return;
    MD.stageRect = stage.getBoundingClientRect();
    ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (Object.keys(ptrs).length === 2) {          // 두 손가락 = 확대 · 이동
      var p2 = Object.keys(ptrs).map(function (k) { return ptrs[k]; });
      D = { mode: 'pinch', d0: Math.hypot(p2[0].x - p2[1].x, p2[0].y - p2[1].y), z0: MD.view.z, c0: { x: (p2[0].x + p2[1].x) / 2, y: (p2[0].y + p2[1].y) / 2 }, v0: Object.assign({}, MD.view) };
      MD.drag = D; return;
    }
    if (editState && !e.target.closest('.editing')) finishEdit();
    if (editState) return;
    var w = MD.s2w(e.clientX, e.clientY), hid = e.target.dataset && e.target.dataset.h, id = itemAt(e.target);
    if (INK.id) {   // v18.9 손글씨: 그 포스트잇 위에서는 쓰기, 바깥을 누르면 끝내기
      if (e.pointerType === 'pen') MD.pencil = true;
      if (id === INK.id && e.button === 0 && !spaceDown && MD.items[id] && !(e.pointerType === 'touch' && MD.pencil)) {   // v18.10 펜슬을 쓰면 손가락은 화면 이동
        e.preventDefault(); var io = MD.items[id], ip = inkLocal(io, w), iel = MD.el(id), isv = iel && iel.querySelector('svg.ink');
        if (iel && !isv) { iel.insertAdjacentHTML('beforeend', '<svg class="ink" viewBox="0 0 ' + (io.iw || io.w) + ' ' + (io.ih || io.h) + '" preserveAspectRatio="xMidYMid meet"></svg>'); isv = iel.querySelector('svg.ink'); }
        var ipath = document.createElementNS('http://www.w3.org/2000/svg', 'path'); ipath.setAttribute('stroke', INK.c); ipath.setAttribute('stroke-width', INK.w); ipath.setAttribute('d', 'M' + ip[0] + ' ' + ip[1] + 'l0.1 0'); if (isv) isv.appendChild(ipath);
        D = { mode: 'ink', id: id, pts: ip.slice(), path: ipath }; MD.drag = D; return;
      }
      if (e.button === 0 && !spaceDown && !(e.pointerType === 'touch' && MD.pencil)) inkEnd();
    }
    var touchEmpty = e.pointerType === 'touch' && !id && !hid && MD.tool === 'select';
    if (e.pointerType === 'pen') MD.pencil = true;
    var fingerPan = e.pointerType === 'touch' && MD.pencil && (MD.tool === 'pen' || INK.id);   // v18.10 펜 도구 + 펜슬: 손가락 = 화면 이동 (손바닥 오작동 막기)
    if (e.button === 1 || e.button === 2 || MD.tool === 'hand' || spaceDown || touchEmpty || fingerPan) {
      e.preventDefault();
      D = { mode: 'pan', sx: e.clientX, sy: e.clientY, vx: MD.view.x, vy: MD.view.y, moved: false };
      stage.classList.add('panning'); MD.drag = D; return;
    }
    if (e.button !== 0) return;
    var cd = e.target.dataset && e.target.dataset.cdot;
    if (cd && MD.canEdit()) {                       // 연결점에서 선 끌기
      var src = e.target.dataset.cid, lid = MD.uid();
      MD.items[lid] = { t: 'line', a: { id: src, s: cd }, b: { x: w.x, y: w.y }, st: MD.toolOpt.lst || 'curve', eb: true, color: '#1A1A1A', sw: 2, z: MD.maxZ() + 1 };
      D = { mode: 'newline', id: lid, src: src, end: 'b', w0: w, dot: true }; MD.drag = D; repaint(); return;
    }
    if (hid) {                                      // 손잡이
      var sid = Array.from(MD.sel)[0], so = MD.items[sid]; if (!so) return;
      if (hid === 'la' || hid === 'lb') { D = { mode: 'lineEnd', id: sid, end: hid === 'la' ? 'a' : 'b', before: MD.clone(so) }; }
      else if (hid === 'lm') { D = { mode: 'none' }; }
      else if (hid === 'mrot' || /^m-/.test(hid)) {   // v18.15 한꺼번에 회전 · 크기
        var xi = xfIds(Array.from(MD.sel)), xb = MD.rbounds(xi.length ? xi : Array.from(MD.sel)), bf = {}; xi.forEach(function (k) { bf[k] = MD.clone(MD.items[k]); });
        if (!xi.length || !xb) return;
        if (hid === 'mrot') { var xc = MD.center(xb); D = { mode: 'mrotate', ids: xi, before: bf, c: xc, a0: Math.atan2(w.y - xc.y, w.x - xc.x) }; }
        else { var cn = hid.slice(2), hx = cn.indexOf('w') >= 0 ? xb.x : xb.x + xb.w, hy = cn.indexOf('n') >= 0 ? xb.y : xb.y + xb.h, ax = cn.indexOf('w') >= 0 ? xb.x + xb.w : xb.x, ay = cn.indexOf('n') >= 0 ? xb.y + xb.h : xb.y;
          D = { mode: 'mscale', ids: xi, before: bf, ax: ax, ay: ay, hx: hx, hy: hy }; }
      }
      else if (hid === 'rot') { var rcb = MD.center(MD.box(sid)); D = { mode: 'rotate', id: sid, c: rcb, a0: Math.atan2(w.y - rcb.y, w.x - rcb.x), r0: +so.r || 0, before: MD.clone(so) }; }   // v18.14
      else D = { mode: 'resize', id: sid, h: hid, b0: MD.box(sid), w0: w, before: MD.clone(so) };
      MD.drag = D; return;
    }
    var t = MD.tool;
    if (t === 'comment') { if (!MD.canComment()) return; var cid = id && MD.items[id] && MD.items[id].t !== 'line' ? id : ''; MD.pendingPin = cid ? MD.commentPos({ item: cid }) : { x: w.x, y: w.y }; MD.pendingPin.item = cid; MD.paintOv(); openComposer(); MD.setTool('select'); return; }
    if (!MD.canEdit() && t !== 'select') t = 'select';
    if (t === 'sticky' || t === 'text' || t === 'mind') e.preventDefault();
    if (t === 'sticky') { var c = MD.toolOpt.sticky || MD.STICKY[0], sw0 = MD.toolOpt.sshape === 'rect' ? 260 : 160, sh0 = 160, q = placeAt(w, sw0, sh0); newItem({ t: 'sticky', x: q.x, y: q.y, w: sw0, h: sh0, text: '', color: c }, true); MD.setTool('select'); return; }
    if (t === 'card') { var cq = placeAt(w, 280, 150); newItem({ t: 'card', x: cq.x, y: cq.y, w: 280, h: 150, text: '', desc: '', color: '#4262FF' }, true); MD.setTool('select'); return; }   // v18.7
    if (t === 'text') { newItem({ t: 'text', x: Math.round(w.x - 130), y: Math.round(w.y - 14), w: 260, text: '', fs: 20, al: 'center' }, true); MD.setTool('select'); return; }   // v18.11 기본 가운데 정렬
    if (t === 'mind') { var mq = placeAt(w, 140, 50); newItem({ t: 'mind', x: mq.x, y: mq.y, text: '', fs: 22 }, true); MD.setTool('select'); return; }
    if (t === 'shape' || t === 'frame') { D = { mode: 'create', t: t, w0: w, sx: e.clientX, sy: e.clientY }; MD.drag = D; return; }
    if (t === 'line') {
      var a0 = id && MD.items[id].t !== 'line' && MD.items[id].t !== 'pen' ? { id: id, s: nearSide(MD.box(id), w, id) } : { x: w.x, y: w.y };
      var nl = MD.uid(); MD.items[nl] = { t: 'line', a: a0, b: { x: w.x, y: w.y }, st: MD.toolOpt.lst || 'curve', eb: true, color: '#1A1A1A', sw: 2, z: MD.maxZ() + 1 };
      D = { mode: 'newline', id: nl, end: 'b', w0: w, src: a0.id || null }; MD.drag = D; return;
    }
    if (t === 'divider') {   // v18.14 구분선: 연결 · 붙기 없는 가로 / 세로 직선
      e.preventDefault(); var dl = MD.uid(); MD.items[dl] = { t: 'line', dv: 1, a: { x: Math.round(w.x), y: Math.round(w.y) }, b: { x: Math.round(w.x), y: Math.round(w.y) }, st: 'straight', eb: false, color: '#8A8F99', sw: 2, z: MD.maxZ() + 1 };
      D = { mode: 'newline', id: dl, end: 'b', w0: w, dv: true }; MD.drag = D; return;
    }
    if (t === 'pen') {
      if (MD.toolOpt.erase) { D = { mode: 'erase', hit: {} }; MD.drag = D; eraseAt(e); return; }
      var pid = MD.uid(); MD.items[pid] = { t: 'pen', x: w.x, y: w.y, w: 1, h: 1, pts: [[0, 0]], color: MD.toolOpt.pen || '#1A1A1A', sw: (MD.toolOpt.hl ? 14 : (MD.toolOpt.pw || 4)), hl: !!MD.toolOpt.hl, z: MD.maxZ() + 1, by: MD.me.id };
      D = { mode: 'pen', id: pid, ox: w.x, oy: w.y }; MD.drag = D; repaint(); return;
    }
    // 선택 도구
    if (id) {
      var o = MD.items[id];
      var gl = grpOf(id);                           // v18.6 그룹이면 그룹 전체
      if (e.shiftKey || e.ctrlKey || e.metaKey) { var had = MD.sel.has(id); gl.forEach(function (k) { if (had) MD.sel.delete(k); else MD.sel.add(k); }); }
      else if (!MD.sel.has(id)) MD.sel = new Set(gl);
      MD.emit('sel'); repaint();
      if (!MD.canEdit() || o.lock) { D = { mode: 'none' }; MD.drag = D; return; }
      if (o.t === 'line' && MD.sel.size === 1 && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && ((o.a && o.a.id) || (o.b && o.b.id))) {   // v18.9 연결선을 끌면 가까운 끝이 떨어져 따라옴 (BIRDHEAD)
        D = { mode: 'lineGrab', id: id, w0: w, sx: e.clientX, sy: e.clientY, before: MD.clone(o) }; MD.drag = D; return;
      }
      if (o.t === 'mind' && o.p && MD.sel.size === 1) { D = { mode: 'mindDrag', id: id, w0: w, sx: e.clientX, sy: e.clientY }; MD.drag = D; return; }
      var ids = Array.from(MD.sel).filter(function (k) { return MD.items[k] && !MD.items[k].lock; }), set = {};
      ids.forEach(function (k) { set[k] = 1; if (MD.items[k].t === 'frame') MD.inFrame(k).forEach(function (x) { set[x] = 1; }); });
      // 마인드맵 하위 노드는 뿌리를 따라감 → 뿌리만 옮김
      Object.keys(set).forEach(function (k) { var x = MD.items[k]; if (x.t === 'mind' && x.p) { delete set[k]; var r = MD.mindRoot(k); if (r !== k && !set[r]) set[r] = 1; } });
      var before = {}; Object.keys(set).forEach(function (k) { before[k] = MD.clone(MD.items[k]); });
      D = { mode: 'move', ids: Object.keys(set), before: before, w0: w, moved: false, alt: e.altKey }; MD.drag = D; return;
    }
    if (!e.shiftKey) { MD.sel.clear(); MD.emit('sel'); }
    D = { mode: 'marquee', sx: e.clientX, sy: e.clientY, base: new Set(MD.sel) }; MD.drag = D; repaint();
  }
  function eraseAt(e) {
    var list = document.elementsFromPoint(e.clientX, e.clientY);
    list.forEach(function (el) { var id = itemAt(el); if (id && MD.items[id] && MD.items[id].t === 'pen' && !D.hit[id]) D.hit[id] = 1; });
    Object.keys(D.hit).forEach(function (k) { var el = document.querySelector('#mdOver [data-id="' + k + '"]'); if (el) el.style.opacity = 0.15; });
  }
  var lastCur = 0;
  function onMove(e) {
    if (ptrs[e.pointerId]) ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
    var w = MD.s2w(e.clientX, e.clientY);
    if (Date.now() - lastCur > 60) { MD.cursor = { x: w.x, y: w.y }; lastCur = Date.now(); }
    if (!D) {                                       // 연결점 보이기
      var hid = itemAt(e.target);
      if (hid && MD.items[hid] && MD.items[hid].t === 'frame') hid = null;   // v18.6 프레임·묶음 배경 위로 지나가도 보던 항목의 연결점 유지
      if (!hid && e.target.dataset && e.target.dataset.cid) hid = e.target.dataset.cid;
      if (!hid && MD.hoverId && MD.items[MD.hoverId]) { var hb = MD.box(MD.hoverId), g = 30 / MD.view.z; if (hb && w.x > hb.x - g && w.x < hb.x + hb.w + g && w.y > hb.y - g && w.y < hb.y + hb.h + g) hid = MD.hoverId; }
      if (hid !== MD.hoverId) { MD.hoverId = hid; MD.paintOv(); }
      return;
    }
    if (D.mode === 'pinch') {
      var p2 = Object.keys(ptrs).map(function (k) { return ptrs[k]; }); if (p2.length < 2) return;
      var d = Math.hypot(p2[0].x - p2[1].x, p2[0].y - p2[1].y), c = { x: (p2[0].x + p2[1].x) / 2, y: (p2[0].y + p2[1].y) / 2 };
      MD.view = Object.assign({}, D.v0); MD.view.x += c.x - D.c0.x; MD.view.y += c.y - D.c0.y; MD.applyView(); MD.zoomAt(D.z0 * d / D.d0, c.x, c.y); return;
    }
    if (D.mode === 'ink') {
      var io2 = MD.items[D.id]; if (!io2) return; var ip2 = inkLocal(io2, w), P = D.pts;
      if (Math.hypot(ip2[0] - P[P.length - 2], ip2[1] - P[P.length - 1]) < 1.2) return;
      P.push(ip2[0], ip2[1]); var dd = ''; for (var ii = 0; ii + 1 < P.length; ii += 2) dd += (ii ? 'L' : 'M') + P[ii] + ' ' + P[ii + 1]; D.path.setAttribute('d', dd); return;
    }
    if (D.mode === 'lineGrab') {
      if (Math.hypot(e.clientX - D.sx, e.clientY - D.sy) < 5) return;
      var g0 = MD.items[D.id]; if (!g0) return; var GL = MD.linePath(g0);
      D.end = Math.hypot(GL.a.x - D.w0.x, GL.a.y - D.w0.y) < Math.hypot(GL.b.x - D.w0.x, GL.b.y - D.w0.y) ? 'a' : 'b';
      D.wasAttached = !!(g0[D.end] && g0[D.end].id); D.mode = 'lineEnd'; D.grab = true; MD.items[D.id] = MD.clone(g0); renderCtx();
    }
    if (D.mode === 'pan') { D.moved = true; MD.view.x = D.vx + e.clientX - D.sx; MD.view.y = D.vy + e.clientY - D.sy; MD.applyView(); return; }
    if (D.mode === 'marquee') {
      MD.marquee = { x1: D.sx - MD.stageRect.left, y1: D.sy - MD.stageRect.top, x2: e.clientX - MD.stageRect.left, y2: e.clientY - MD.stageRect.top };
      var a = MD.s2w(Math.min(D.sx, e.clientX), Math.min(D.sy, e.clientY)), b = MD.s2w(Math.max(D.sx, e.clientX), Math.max(D.sy, e.clientY));
      var hit = MD.hitItems({ x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y });
      MD.sel = withGroups(Array.from(D.base).concat(hit)); MD.paintOv(); return;
    }
    if (D.mode === 'move') {
      var dx = w.x - D.w0.x, dy = w.y - D.w0.y; if (!D.moved && Math.abs(dx) * MD.view.z < 3 && Math.abs(dy) * MD.view.z < 3) return;
      if (!D.moved && D.alt) {                     // Alt + 끌기 = 복제해서 옮기기
        var map = duplicate(D.ids, 0, 0, true); D.ids = D.ids.map(function (k) { return map[k]; }).filter(Boolean); D.before = {}; D.ids.forEach(function (k) { D.before[k] = MD.clone(MD.items[k]); }); D.dup = true;
      }
      if (!D.moved) D.bb0 = MD.bounds(D.ids);
      D.moved = true;
      if (snapOn() && D.bb0 && !e.ctrlKey && !e.metaKey) {   // v18.7 24px 그리드에 약하게 붙기 (화면 6px 안쪽일 때만)
        var G = 24, tol = 6 / MD.view.z, nx = D.bb0.x + dx, ny = D.bb0.y + dy, gx = Math.round(nx / G) * G, gy = Math.round(ny / G) * G;
        if (Math.abs(gx - nx) < tol) dx += gx - nx; if (Math.abs(gy - ny) < tol) dy += gy - ny;
      }
      if (alignOn() && !e.ctrlKey && !e.metaKey) {   // v18.12 선으로 이어진 항목과 가운데가 맞으면 붙기 (화면 10px 안)
        if (!D.lp) { D.lp = linkPairs(D.ids); D.lc = {}; D.lp.forEach(function (pp) { D.lc[pp[0]] = D.lc[pp[0]] || MD.center(MD.box(pp[0])); }); }
        var lt = 3.5 / MD.view.z, bx = null, by = null;   // v18.18 가운데 붙기 힘 1/3 (10 → 3.5px)
        D.lp.forEach(function (pp) { var mc = D.lc[pp[0]], nc = MD.center(MD.box(pp[1])), ox = nc.x - (mc.x + dx), oy = nc.y - (mc.y + dy);
          if (Math.abs(ox) < lt && (bx === null || Math.abs(ox) < Math.abs(bx))) bx = ox; if (Math.abs(oy) < lt && (by === null || Math.abs(oy) < Math.abs(by))) by = oy; });
        if (bx !== null) dx += bx; if (by !== null) dy += by;
      }
      D.ids.forEach(function (k) {
        var b0 = D.before[k], n = MD.clone(b0);
        if (n.t === 'line') { if (n.a && !n.a.id) { n.a.x = b0.a.x + dx; n.a.y = b0.a.y + dy; } if (n.b && !n.b.id) { n.b.x = b0.b.x + dx; n.b.y = b0.b.y + dy; } }
        else { n.x = Math.round(b0.x + dx); n.y = Math.round(b0.y + dy); }
        MD.items[k] = n;
      });
      // 같이 고른 선의 자유 끝도
      repaint(); return;
    }
    if (D.mode === 'mscale' || D.mode === 'mrotate') {   // v18.15
      var f = {};
      if (D.mode === 'mscale') { var dx0 = D.hx - D.ax, dy0 = D.hy - D.ay, kx = dx0 ? (w.x - D.ax) / dx0 : 0, ky = dy0 ? (w.y - D.ay) / dy0 : 0; f = { k: Math.max(0.05, Math.min(50, Math.max(kx, ky))), ax: D.ax, ay: D.ay }; D.k = f.k; }
      else { var dg = (Math.atan2(w.y - D.c.y, w.x - D.c.x) - D.a0) * 180 / Math.PI; if (e.shiftKey) dg = Math.round(dg / 15) * 15; else { var g90 = Math.round(dg / 90) * 90; if (Math.abs(dg - g90) < 4) dg = g90; } f = { th: Math.round(dg * 10) / 10, cx: D.c.x, cy: D.c.y }; D.th = f.th; }
      D.ids.forEach(function (k) { if (D.before[k]) MD.items[k] = xfItem(k, D.before[k], f); });
      repaint(); return;
    }
    if (D.mode === 'rotate') {   // v18.14 가운데를 중심으로 돌리기 (Shift = 15° 단위, 0·90·180·270° 근처는 붙음)
      var ro = MD.items[D.id]; if (!ro) return;
      var deg = D.r0 + (Math.atan2(w.y - D.c.y, w.x - D.c.x) - D.a0) * 180 / Math.PI;
      if (e.shiftKey) deg = Math.round(deg / 15) * 15; else { var q90 = Math.round(deg / 90) * 90; if (Math.abs(deg - q90) < 4) deg = q90; }
      deg = Math.round(((deg % 360) + 360) % 360 * 10) / 10;
      var rn = MD.clone(ro); if (deg) rn.r = deg; else delete rn.r; MD.items[D.id] = rn; repaint(); return;
    }
    if (D.mode === 'resize') {
      var b0 = D.b0, o = MD.items[D.id], ddx = w.x - D.w0.x, ddy = w.y - D.w0.y, h = D.h, x = b0.x, y = b0.y, W = b0.w, H = b0.h;
      var rr0 = MD.rotOf(D.id); if (rr0) { var ld = MD.rotPt({ x: ddx, y: ddy }, { x: 0, y: 0 }, -rr0); ddx = ld.x; ddy = ld.y; }   // v18.14 돌린 항목은 항목 방향으로
      if (h.indexOf('e') >= 0) W = b0.w + ddx; if (h.indexOf('w') >= 0) { W = b0.w - ddx; x = b0.x + ddx; }
      if (h.indexOf('s') >= 0) H = b0.h + ddy; if (h.indexOf('n') >= 0) { H = b0.h - ddy; y = b0.y + ddy; }
      var min = o.t === 'text' ? 40 : 24;
      if (((o.t === 'image' || o.t === 'video') && h.length === 2 && !e.shiftKey) || (e.shiftKey && h.length === 2 && o.t !== 'image' && o.t !== 'video')) { var k2 = Math.max(W / b0.w, H / b0.h); W = b0.w * k2; H = b0.h * k2; if (h.indexOf('w') >= 0) x = b0.x + b0.w - W; if (h.indexOf('n') >= 0) y = b0.y + b0.h - H; }
      if (W < min) { if (h.indexOf('w') >= 0) x -= min - W; W = min; } if (H < min) { if (h.indexOf('n') >= 0) y -= min - H; H = min; }
      if (rr0) { var c0 = MD.center(b0), cl = MD.rotPt({ x: x + W / 2, y: y + H / 2 }, c0, rr0); x = cl.x - W / 2; y = cl.y - H / 2; }   // 반대쪽 변이 제자리에 남게
      var n2 = MD.clone(o); n2.x = Math.round(x); n2.y = Math.round(y); n2.w = Math.round(W); if (o.t !== 'text') n2.h = Math.round(H);
      MD.items[D.id] = n2; repaint(); return;
    }
    if (D.mode === 'newline' || D.mode === 'lineEnd') {
      var lo = MD.items[D.id]; if (!lo) return;
      if (lo.dv) {   // v18.14 구분선: 반대쪽 끝 기준으로 가로 또는 세로만, 항목에 붙지 않음
        var ot = D.end === 'a' ? lo.b : lo.a, ddx2 = w.x - ot.x, ddy2 = w.y - ot.y;
        lo[D.end] = Math.abs(ddx2) >= Math.abs(ddy2) ? { x: Math.round(w.x), y: ot.y } : { x: ot.x, y: Math.round(w.y) };
        MD.dropTarget = null; repaint(); return;
      }
      var skip = {}; skip[D.id] = 1;
      var tgt = itemUnder(e.clientX, e.clientY, skip), other = D.end === 'a' ? lo.b : lo.a;
      if (tgt) {   // v18.18 붙는 힘 1/3: 큰 항목(화면에서 짧은 변 240px 넘음 — 프레임 · 큰 이미지)은 가장자리 1/3 띠에서만 붙음, 지나가기만 해도 붙던 것 방지
        var tb = MD.box(tgt), tr = MD.rotOf(tgt), lp = tr ? MD.rotPt(w, MD.center(tb), -tr) : w, band = Math.max(16 / MD.view.z, Math.min(tb.w, tb.h) / 6);
        var ed = Math.min(lp.x - tb.x, tb.x + tb.w - lp.x, lp.y - tb.y, tb.y + tb.h - lp.y);
        if (Math.min(tb.w, tb.h) * MD.view.z > 240 && ed > band) tgt = null;
      }
      if (tgt && other && other.id === tgt && (D.mode === 'newline' || D.grab)) tgt = null;
      if (tgt && D.grab && other && other.id && Object.keys(MD.items).some(function (k) { var x = MD.items[k]; return k !== D.id && x.t === 'line' && x.a && x.b && ((x.a.id === tgt && x.b.id === other.id) || (x.b.id === tgt && x.a.id === other.id)); })) tgt = null;   // 이미 이어진 항목으로는 옮기지 않음
      lo[D.end] = tgt ? { id: tgt, s: nearSide(MD.box(tgt), w, tgt) } : { x: w.x, y: w.y };
      MD.dropTarget = tgt; repaint(); return;
    }
    if (D.mode === 'pen') {
      var po = MD.items[D.id], px = w.x - D.ox, py = w.y - D.oy, last = po.pts[po.pts.length - 1];
      if (Math.hypot(px - last[0], py - last[1]) * MD.view.z < 2) return;
      po.pts.push([Math.round(px * 10) / 10, Math.round(py * 10) / 10]); repaint(); return;
    }
    if (D.mode === 'erase') { eraseAt(e); return; }
    if (D.mode === 'create') {
      var x1 = Math.min(D.w0.x, w.x), y1 = Math.min(D.w0.y, w.y);
      MD.ghost = '<div class="ghost" style="left:' + Math.min(D.sx, e.clientX) + 'px;top:' + Math.min(D.sy, e.clientY) + 'px;width:' + Math.abs(e.clientX - D.sx) + 'px;height:' + Math.abs(e.clientY - D.sy) + 'px"></div>';
      D.r = { x: x1, y: y1, w: Math.abs(w.x - D.w0.x), h: Math.abs(w.y - D.w0.y) }; MD.paintOv(); return;
    }
    if (D.mode === 'mindDrag') {
      var mdx = e.clientX - D.sx, mdy = e.clientY - D.sy; if (!D.moved && Math.hypot(mdx, mdy) < 5) return;
      D.moved = true; var el = MD.el(D.id); if (el) { el.style.transform = 'translate(' + mdx / MD.view.z + 'px,' + mdy / MD.view.z + 'px)'; el.classList.add('dragging'); }
      var sk = {}, add = function (k) { sk[k] = 1; MD.childrenOf(k).forEach(add); }; add(D.id);
      var tg = itemUnder(e.clientX, e.clientY, sk); MD.dropTarget = tg && MD.items[tg].t === 'mind' ? tg : null; D.w = w; MD.paintOv(); return;
    }
  }
  function onUp(e) {
    delete ptrs[e.pointerId];
    if (!D) return;
    var d = D; D = null; MD.drag = null; stage.classList.remove('panning');
    MD.marquee = null; MD.dropTarget = null; MD.ghost = null;
    var w = MD.s2w(e.clientX, e.clientY);
    if (d.mode === 'pan' || d.mode === 'pinch' || d.mode === 'none' || d.mode === 'lineGrab') { MD.paintOv(); renderCtx(); return; }
    if (d.mode === 'ink') {
      var ink = d.pts.length >= 2 ? d.pts : null; if (!ink || !MD.items[d.id]) { repaint(); return; }
      if (JSON.stringify(MD.items[d.id]).length + ink.length * 6 > 280000) { MD.toast('손글씨가 너무 많아 더 넣을 수 없습니다 — 새 포스트잇을 쓰세요.'); repaint(); return; }
      MD.patch([d.id], function (n) { if (!n.iw) { n.iw = Math.round(n.w); n.ih = Math.round(n.h); } n.ink = (n.ink || []).concat([{ c: INK.c, w: INK.w, p: ink }]); }); return;
    }
    if (d.mode === 'marquee') { MD.emit('sel'); repaint(); return; }
    lastMoved = d.mode !== 'move' || d.moved;   // v18.7 끌지 않고 누른 것만 링크 열기
    if (d.mode === 'move') {
      if (!d.moved) return repaint();
      var ch = d.ids.map(function (k) { return { id: k, before: d.dup ? null : d.before[k], after: MD.clone(MD.items[k]) }; });
      ch.forEach(function (c) { MD.setLocal(c.id, c.after); }); MD.pushUndo(ch); repaint(); return;
    }
    if (d.mode === 'mscale' || d.mode === 'mrotate') {   // v18.15 한 번에 되돌리기
      var mc = []; d.ids.forEach(function (k) { var a = MD.items[k], b = d.before[k]; if (!a || !b) return; if (JSON.stringify(a) !== JSON.stringify(b)) mc.push({ id: k, before: b, after: MD.clone(a) }); MD.items[k] = b; });
      if (mc.length) MD.commit(mc); else repaint(); renderCtx(); return;
    }
    if (d.mode === 'rotate') { var ra = MD.clone(MD.items[d.id]); MD.items[d.id] = d.before; if ((+ra.r || 0) !== (+d.before.r || 0)) MD.commit([{ id: d.id, before: d.before, after: ra }]); else repaint(); return; }   // v18.14
    if (d.mode === 'resize') { var a = MD.clone(MD.items[d.id]); MD.items[d.id] = d.before; MD.commit([{ id: d.id, before: d.before, after: a }]); return; }
    if (d.mode === 'newline') {
      var lo = MD.items[d.id], len = Math.hypot(w.x - d.w0.x, w.y - d.w0.y);
      delete MD.items[d.id];
      if (!lo || (!lo.b.id && len * MD.view.z < 12)) { repaint(); return; }
      if (lo.dv) { MD.commit([{ id: d.id, before: null, after: lo }]); MD.sel = new Set([d.id]); MD.emit('sel'); MD.setTool('select'); repaint(); return; }   // v18.14 구분선
      var ch2 = [];
      var under0 = itemUnder(e.clientX, e.clientY, {}); if (under0 && MD.items[under0] && MD.items[under0].t === 'frame') under0 = null;   // v18.18 다른 항목 위(붙지 않은 가운데)에는 새 항목을 만들지 않음
      if (!lo.b.id && !under0 && d.dot && d.src && MD.items[d.src] && (MD.items[d.src].t === 'sticky' || MD.items[d.src].t === 'shape') && len > 60) {   // 빈 곳에 놓으면 같은 모양 새 항목
        var so = MD.items[d.src], nid = MD.uid(), nb = MD.clone(so); nb.text = ''; delete nb.re; nb.z = MD.maxZ() + 1;
        var sd = lo.a.s || 'r', nw = nb.w, nh = nb.h;
        nb.x = Math.round(w.x - (sd === 'l' ? nw : sd === 'r' ? 0 : nw / 2)); nb.y = Math.round(w.y - (sd === 't' ? nh : sd === 'b' ? 0 : nh / 2));
        if (alignOn()) { var sbx = MD.box(d.src), scx = MD.center(sbx); if (sd === 'l' || sd === 'r') nb.y = Math.round(scx.y - nh / 2); else nb.x = Math.round(scx.x - nw / 2); }   // v18.12 원래 항목과 가운데 맞춤
        delete nb.html; delete nb.ink; delete nb.iw; delete nb.ih; delete nb.link;
        ch2.push({ id: nid, before: null, after: nb });
        lo.b = { id: nid, s: { r: 'l', l: 'r', t: 'b', b: 't' }[sd] };
        ch2.push({ id: d.id, before: null, after: lo }); MD.commit(ch2); MD.sel = new Set([nid]); MD.paint(); startEdit(nid, true); keepEditFocus(nid); return;
      }
      var al0 = lo.b.id && lo.a.id ? linkAlign(lo, 'b') : [];   // v18.12 연결하면 가운데 맞춤
      MD.commit([{ id: d.id, before: null, after: lo }].concat(al0)); MD.sel = new Set([d.id]); MD.emit('sel'); if (MD.tool === 'line') MD.setTool('select'); repaint(); return;
    }
    if (d.mode === 'lineEnd') {
      var la = MD.clone(MD.items[d.id]);
      if (d.grab && d.wasAttached && la && !la[d.end].id) { MD.items[d.id] = d.before; MD.commit([{ id: d.id, before: d.before, after: null }]); MD.sel.clear(); MD.emit('sel'); MD.toast('연결을 끊었습니다 (Ctrl+Z 로 되돌리기)'); return; }   // v18.9 빈 곳에 놓으면 끊기
      var al1 = d.grab && la && la[d.end] && la[d.end].id && la.a.id && la.b.id ? linkAlign(la, d.end) : [];   // v18.12 다른 항목에 옮겨 붙이면 가운데 맞춤
      MD.items[d.id] = d.before; MD.commit([{ id: d.id, before: d.before, after: la }].concat(al1)); return;
    }
    if (d.mode === 'pen') {
      var po = MD.items[d.id]; delete MD.items[d.id]; if (!po || po.pts.length < 2) { repaint(); return; }
      var xs = po.pts.map(function (p) { return p[0]; }), ys = po.pts.map(function (p) { return p[1]; }), mx = Math.min.apply(null, xs), my = Math.min.apply(null, ys);
      po.pts = po.pts.map(function (p) { return [Math.round((p[0] - mx) * 10) / 10, Math.round((p[1] - my) * 10) / 10]; });
      po.x = Math.round((po.x + mx) * 10) / 10; po.y = Math.round((po.y + my) * 10) / 10; po.w = Math.max(1, Math.max.apply(null, xs) - mx); po.h = Math.max(1, Math.max.apply(null, ys) - my);
      MD.commit([{ id: d.id, before: null, after: po }]); return;
    }
    if (d.mode === 'erase') { var ks = Object.keys(d.hit); if (ks.length) MD.commit(ks.map(function (k) { return { id: k, before: MD.clone(MD.items[k]), after: null }; })); repaint(); return; }
    if (d.mode === 'create') {
      var r = d.r && d.r.w * MD.view.z > 8 ? d.r : null, t = d.t;
      if (t === 'shape') { var sh = MD.toolOpt.shape || 'rect', dw = sh === 'diamond' || sh === 'ellipse' || sh === 'star' ? 140 : 180, dh = sh === 'diamond' || sh === 'star' ? 140 : 100; r = r || Object.assign(placeAt(w, dw, dh), { w: dw, h: dh });
        newItem({ t: 'shape', sh: sh, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(Math.max(r.h, 24)), text: '', fill: sh === 'camera' ? 'transparent' : '#FFFFFF', stroke: '#1A1A1A', sw: sh === 'camera' ? 6 : 2, fs: 16 }, true); }   // v18.18 카메라는 속 비움
      else { r = r || Object.assign(placeAt(w, 800, 500), { w: 800, h: 500 }); newItem({ t: 'frame', x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h), title: '프레임', fill: '#FFFFFF', op: 0.7 }); }   // v18.9 반투명
      MD.setTool('select'); return;
    }
    if (d.mode === 'mindDrag') {
      var el = MD.el(d.id); if (el) { el.style.transform = ''; el.classList.remove('dragging'); }
      if (!d.moved) return repaint();
      var o = MD.items[d.id], tg = itemUnder(e.clientX, e.clientY, (function () { var s = {}, add = function (k) { s[k] = 1; MD.childrenOf(k).forEach(add); }; add(d.id); return s; })());
      if (tg && MD.items[tg].t === 'mind' && tg !== o.p) {                 // 다른 노드 아래로 옮기기
        var tgo = MD.items[tg], ks2 = MD.childrenOf(tg), n = MD.clone(o);
        n.p = tg; n.ord = (ks2.length ? Math.max.apply(null, ks2.map(function (k) { return MD.items[k].ord || 0; })) : 0) + 1;
        if (!tgo.p) { var tb = MD.box(tg); n.side = w.x < tb.x + tb.w / 2 ? 'l' : 'r'; n.color = n.color || MD.BRANCH[ks2.length % MD.BRANCH.length]; } else { delete n.color; n.side = tgo.side || 'r'; }
        var chg = [{ id: d.id, before: MD.clone(o), after: n }];
        var fixSide = function (k, side) { MD.childrenOf(k).forEach(function (c) { var co = MD.items[c]; if (co.side !== side) { var cn = MD.clone(co); cn.side = side; chg.push({ id: c, before: MD.clone(co), after: cn }); } fixSide(c, side); }); };
        fixSide(d.id, n.side); MD.commit(chg); return;
      }
      // 같은 부모 안에서 순서 바꾸기 (뿌리 아래라면 왼쪽·오른쪽도)
      var par = MD.items[o.p], sibs = MD.childrenOf(o.p).filter(function (k) { return k !== d.id; }), pb = MD.box(o.p);
      var side = !par.p ? (w.x < pb.x + pb.w / 2 ? 'l' : 'r') : o.side;
      var same = sibs.filter(function (k) { return (MD.items[k].side || 'r') === (side || 'r'); });
      var idx = same.filter(function (k) { var b = MD.box(k); return b.y + b.h / 2 < w.y; }).length;
      var order = same.slice(0, idx).concat([d.id]).concat(same.slice(idx)), chs = [];
      order.forEach(function (k, i) { var co = MD.items[k], cn = MD.clone(co); cn.ord = i + 1; if (k === d.id) cn.side = side; if (cn.ord !== co.ord || cn.side !== co.side) chs.push({ id: k, before: MD.clone(co), after: cn }); });
      if (side !== o.side) { var fx = function (k) { MD.childrenOf(k).forEach(function (c) { var co = MD.items[c], cn = MD.clone(co); cn.side = side; chs.push({ id: c, before: MD.clone(co), after: cn }); fx(c); }); }; fx(d.id); }
      MD.commit(chs); repaint(); return;
    }
  }
  function onWheel(e) {
    if (e.target.closest('.md-panel,.md-modal,.md-pop,.md-ctx,.md-sub')) return;
    e.preventDefault(); MD.stageRect = stage.getBoundingClientRect();
    if (e.shiftKey && !e.ctrlKey) { MD.view.x -= (e.deltaY || e.deltaX); MD.applyView(); return; }
    if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.2) { MD.view.x -= e.deltaX; MD.view.y -= e.deltaY; MD.applyView(); return; }
    var dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    MD.zoomAt(MD.view.z * Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX, e.clientY);
  }

  // ------------------------------------------------------------------ 복제 · 복사 · 붙여넣기
  function collect(ids) {     // 마인드맵 하위 · 양쪽이 다 들어간 선까지
    var set = {}, add = function (k) { if (set[k] || !MD.items[k]) return; set[k] = 1; if (MD.items[k].t === 'mind') MD.childrenOf(k).forEach(add); };
    ids.forEach(add);
    Object.keys(MD.items).forEach(function (k) { var o = MD.items[k]; if (o.t === 'line' && o.a.id && o.b.id && set[o.a.id] && set[o.b.id]) set[k] = 1; });
    return Object.keys(set);
  }
  function pasteItems(list, dx, dy, noSelect) {     // list: [{id,d}] → 새 id 로
    var map = {}, ch = [], z = MD.maxZ() + 1, gmap = {};
    list.forEach(function (x) { map[x.id] = MD.uid() + Object.keys(map).length; });
    list.forEach(function (x) {
      var n = MD.clone(x.d);
      if (n.t === 'line') { ['a', 'b'].forEach(function (k) { if (n[k].id) { if (map[n[k].id]) n[k].id = map[n[k].id]; else { var p = MD.endInfo(x.d[k], x.d[k === 'a' ? 'b' : 'a']); n[k] = { x: p.x + dx, y: p.y + dy }; } } else { n[k].x += dx; n[k].y += dy; } }); }
      else if (n.t === 'mind' && n.p) { if (map[n.p]) n.p = map[n.p]; else { var b = x.box || { x: 0, y: 0 }; delete n.p; n.x = b.x + dx; n.y = b.y + dy; } }
      else { n.x = (n.x || 0) + dx; n.y = (n.y || 0) + dy; }
      if (n.t !== 'frame') n.z = z++; delete n.re;
      if (n.g) n.g = gmap[n.g] || (gmap[n.g] = 'g' + MD.uid());   // v18.6 복제한 것은 새 그룹
      ch.push({ id: map[x.id], before: null, after: n });
    });
    MD.commit(ch);
    if (!noSelect) { MD.sel = new Set(list.filter(function (x) { return !(x.d.t === 'mind' && x.d.p && map[x.d.p]); }).map(function (x) { return map[x.id]; })); MD.emit('sel'); }
    repaint(); return map;
  }
  function duplicate(ids, dx, dy, noUndoSel) {
    var all = collect(ids);
    return pasteItems(all.map(function (k) { return { id: k, d: MD.items[k], box: MD.box(k) }; }), dx == null ? 30 : dx, dy == null ? 30 : dy, noUndoSel);
  }
  MD.duplicate = duplicate;
  function copySel(e, cut) {
    if (!MD.sel.size || isTyping()) return;
    var all = collect(Array.from(MD.sel)), data = all.map(function (k) { return { id: k, d: MD.items[k], box: MD.box(k) }; });
    var txt = 'MINDBOARD:' + JSON.stringify(data);
    try { localStorage.setItem('mind.clip', txt); } catch (x) {}
    var oneImg = !cut && MD.sel.size === 1 ? MD.items[Array.from(MD.sel)[0]] : null;
    if (oneImg && oneImg.t === 'image') {   // v18.12 이미지 하나 → 다른 프로그램에는 그림만 (보드 정보 글자는 넣지 않음, 보드 안 붙여넣기는 mind.clip)
      var du = imgCache[oneImg.src];
      if (e && e.clipboardData) { e.clipboardData.setData('text/html', imgHtml(oneImg.src)); e.preventDefault(); }
      imgCopied(copyImageAsync(oneImg.src)); return;
    }
    if (e && e.clipboardData) { e.clipboardData.setData('text/plain', txt); e.preventDefault(); }
    if (cut && MD.canEdit()) MD.removeIds(Array.from(MD.sel));
    MD.toast(all.length + '개 복사했습니다.');
  }
  function pasteText(txt, at) {
    if (txt.indexOf('MINDBOARD:') === 0) {
      var list; try { list = JSON.parse(txt.slice(10)); } catch (x) { return; }
      var b = MD.bounds([]) || null, bx = Infinity, by = Infinity, bx2 = -Infinity, by2 = -Infinity;
      list.forEach(function (x) { var q = x.box || x.d; bx = Math.min(bx, q.x); by = Math.min(by, q.y); bx2 = Math.max(bx2, q.x + (q.w || 0)); by2 = Math.max(by2, q.y + (q.h || 0)); });
      var p = at || MD.cursor || viewCenter();
      pasteItems(list, Math.round(p.x - (bx + bx2) / 2), Math.round(p.y - (by + by2) / 2)); return;
    }
    var p2 = at || MD.cursor || viewCenter(), tt = txt.trim();
    if (/^(https?:\/\/|www\.)\S+$/i.test(tt)) { var u0 = /^www\./i.test(tt) ? 'https://' + tt : tt; if (vparse(u0)) { videoLink(u0, p2); return; } linkCard(u0, p2); return; }   // v18.9 영상 주소는 영상 카드   // v18.7 주소 하나만 붙여넣으면 링크 카드
    var q = placeAt(p2, 160, 160);
    newItem({ t: 'sticky', x: q.x, y: q.y, w: 160, h: 160, text: txt.slice(0, 2000), color: MD.toolOpt.sticky || MD.STICKY[0] });
  }

  // ------------------------------------------------------------------ 선택 도구줄
  // v18.14 도구줄 아이콘 (선 아이콘 · 크게)
  var ICONS = {
    check: '<path d="M4.5 12.5l4.6 4.6L19.5 6.8"/>',   // v18.21 체크
    arrange: '<rect x="3.5" y="5" width="5" height="5" rx="1"/><rect x="9.5" y="5" width="5" height="5" rx="1"/><rect x="15.5" y="5" width="5" height="5" rx="1"/><path d="M4 16.5h14.5"/><path d="M16 14l2.8 2.5L16 19"/>',   // v18.21 자동 정렬
    ink: '<path d="M3 20.5c2.2 0 2.8-2.6 4.6-2.6 1.6 0 1.5 1.8 3.3 1.8"/><path d="M12.6 15.6l7.1-7.1a2.1 2.1 0 0 0-3-3l-7.1 7.1-1.1 4.1z"/>',
    copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.2"/><path d="M15.5 8.5V6.2A2.2 2.2 0 0 0 13.3 4H6.2A2.2 2.2 0 0 0 4 6.2v7.1a2.2 2.2 0 0 0 2.2 2.2h2.3"/>',
    out: '<path d="M14 4h6v6"/><path d="M20 4l-8.5 8.5"/><path d="M18 14v3.8A2.2 2.2 0 0 1 15.8 20H6.2A2.2 2.2 0 0 1 4 17.8V8.2A2.2 2.2 0 0 1 6.2 6H10"/>',
    save: '<path d="M12 3.5v11"/><path d="M7.5 10.5l4.5 4.5 4.5-4.5"/><path d="M4 15.5v2.3A2.2 2.2 0 0 0 6.2 20h11.6a2.2 2.2 0 0 0 2.2-2.2v-2.3"/>',
    xf: '<path d="M4 9V5a1 1 0 0 1 1-1h4M20 15v4a1 1 0 0 1-1 1h-4"/><rect x="8" y="8" width="8" height="8" rx="1.2"/><path d="M15.5 4.5a6.5 6.5 0 0 1 4 4"/><path d="M19.8 5.6l-.3 2.9-2.8-.6"/>',
    smile: '<circle cx="12" cy="12" r="8.5"/><path d="M8.3 14.2a4.6 4.6 0 0 0 7.4 0"/><path d="M9.2 9.6h.01M14.8 9.6h.01" stroke-width="2.8"/>',
    frame: '<rect x="3.5" y="5" width="17" height="14.5" rx="2.2"/><path d="M3.5 9.2h17"/>',
    link: '<path d="M10.2 13.8a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.1 1.1"/><path d="M13.8 10.2a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.1-1.1"/>',
    comment: '<path d="M5 4.5h14a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-6.5L7.5 20.5V17H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z"/><path d="M8 9.3h8M8 12.6h5"/>',
    dup: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.2"/><path d="M15.5 8.5V6.2A2.2 2.2 0 0 0 13.3 4H6.2A2.2 2.2 0 0 0 4 6.2v7.1a2.2 2.2 0 0 0 2.2 2.2h2.3"/><path d="M14.2 11.8v4.8M11.8 14.2h4.8"/>',
    front: '<rect x="9" y="9" width="11" height="11" rx="2"/><rect x="4" y="4" width="11" height="11" rx="2" fill="currentColor" fill-opacity=".22"/>',
    back: '<rect x="9" y="9" width="11" height="11" rx="2" fill="currentColor" fill-opacity=".22"/><rect x="4" y="4" width="11" height="11" rx="2"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.2 10.5V7.5a3.8 3.8 0 0 1 7.6 0v3"/><path d="M12 14.6v2.2"/>',
    unlock: '<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.2 10.5V7.5a3.8 3.8 0 0 1 7.3-1.5"/><path d="M12 14.6v2.2"/>',
    del: '<path d="M4 6.8h16"/><path d="M9.2 6.8V4.5h5.6v2.3"/><path d="M6.3 6.8l.9 12.4a1.6 1.6 0 0 0 1.6 1.5h6.4a1.6 1.6 0 0 0 1.6-1.5l.9-12.4"/><path d="M10 10.8v6M14 10.8v6"/>'
  };
  function ic(k) { return '<svg class="ci" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[k] + '</svg>'; }
  var FS_MAX = 300, FS_LIST = [12, 14, 16, 20, 24, 28, 32, 40, 48, 56, 64, 80, 96, 120, 144, 160, 200, 240, 300];   // v18.12 글자 크기 최대 120 → 300
  function selItems() { return Array.from(MD.sel).filter(function (k) { return MD.items[k]; }); }
  function renderCtx() {
    var c = $('#mdCtx'), ids = selItems();
    var keepPop = !c.hidden && c.dataset.sel === ids.join(',') ? $$('#mdCtx .cpop').indexOf(c.querySelector('.cpop.open')) : -1;   // v18.12 열린 팝업 기억 (같은 선택일 때)
    if (!ids.length || MD.drag || editState || !MD.canEdit() || INK.id) { c.hidden = true; return; }
    if (!c.hidden && document.activeElement && /^(mdLinkIn|mdFfIn|mdSwIn|mdXfDeg)$/.test(document.activeElement.id) && c.contains(document.activeElement)) return;   // 링크 · 글꼴 입력 중에는 다시 그리지 않음
    var types = {}; ids.forEach(function (k) { types[MD.items[k].t] = 1; }); var tl = Object.keys(types), one = ids.length === 1 ? MD.items[ids[0]] : null, h = '';
    var only = function (t) { return tl.length === 1 && tl[0] === t; };
    var trend = function (key, cur) {   // v18.14 트렌드 팔레트 54색 (두 묶음씩 한 줄)
      var T = MD.TREND, out = '';
      for (var i = 0; i < T.length; i += 2) out += T[i].concat(T[i + 1] || []).map(function (x) { return '<button class="sw' + (cur && String(cur).toUpperCase() === x ? ' on' : '') + '" data-set="' + key + '" data-v="' + x + '" style="background:' + x + '" title="' + x + '"></button>'; }).join('');
      return '<div class="trend"><small>트렌드 팔레트</small><span class="tgrid">' + out + '</span></div>';
    };
    var sw = function (list, key, cur, round) { return '<span class="cgrp">' + list.map(function (x) { return '<button class="sw' + (round ? ' round' : '') + (cur === x ? ' on' : '') + (x === 'transparent' ? ' none' : '') + '" data-set="' + key + '" data-v="' + x + '" style="background:' + x + '" title="' + x + '"></button>'; }).join('') + '</span>'; };
    var pop = function (label, inner, title) { return '<span class="cpop"><button class="cb" data-cpop title="' + (title || '') + '">' + label + '</button><span class="cpanel">' + inner + '</span></span>'; };
    if (only('sticky')) h += pop('<i class="dot" style="background:' + (one ? one.color : '#FFF9B1') + '"></i>', sw(MD.STICKY, 'color', one && one.color) + trend('color', one && one.color), '색');
    var convPop = function (one) { return pop('◇', '<span class="cgrp">' + Object.keys(MD.SHAPES).map(function (k) { return '<button class="shp' + (one.sh === k ? ' on' : '') + '" data-conv="' + k + '" title="' + MD.SHAPE_NAMES[k] + '"><svg viewBox="-2 -2 32 24" width="26" height="20">' + MD.SHAPES[k](28, 20) + '</svg></button>'; }).join('') + (one.t === 'shape' ? '<button class="cb sm" data-conv="none" title="도형 없이 글자만">쉐잎 없음</button>' : '') + '</span>', one.t === 'shape' ? '쉐잎 바꾸기 · 없애기' : '쉐잎 넣기 (글자를 도형 안에)'); };   // v18.18
    if (only('text') && one) h += convPop(one);
    if (only('shape')) {
      if (one) h += convPop(one);
      h += pop('<i class="dot" style="background:' + (one ? one.fill : '#fff') + '"></i>', sw(MD.FILL, 'fill', one && one.fill) + trend('fill', one && one.fill), '채우기');
      h += pop('<i class="dot ring" style="border-color:' + (one ? one.stroke : '#1A1A1A') + '"></i>', sw(MD.INK.concat(['transparent']), 'stroke', one && one.stroke, true) + '<span class="cgrp">' + [0, 1, 2, 4, 6].map(function (n) { return '<button class="cb sm' + (one && (one.sw == null ? 2 : one.sw) === n ? ' on' : '') + '" data-set="sw" data-v="' + n + '">' + n + '</button>'; }).join('') + '<button class="cb sm' + (one && one.dash ? ' on' : '') + '" data-toggle="dash">점선</button></span>', '테두리');
    }
    if (only('card') && one && one.k !== 'link') {   // v18.7 카드
      h += pop('<i class="dot" style="background:' + (one.color || '#4262FF') + '"></i>', sw(['#4262FF', '#12B76A', '#FAC710', '#F24726', '#9510AC', '#DA0063', '#FF9D48', '#12CDD4', '#8C8C8C', '#1A1A1A'], 'color', one.color, true), '카드 색');
      h += '<label class="ccol" title="기한">기한 <input type="date" data-setc="due" value="' + esc(one.due || '') + '"></label>';
      h += '<label class="ccol" title="담당">담당 <select data-setc="who"><option value="">없음</option>' + Object.keys(MD.users).map(function (k) { var u = MD.users[k]; return '<option value="' + k + '"' + (String(one.who) === String(k) ? ' selected' : '') + '>' + esc(u.name) + (u.dept ? ' · ' + esc(u.dept) : '') + '</option>'; }).join('') + '</select></label>';
    }
    if (only('frame')) h += pop('<i class="dot" style="background:' + (one ? one.fill : '#fff') + '"></i>', sw(MD.FILL, 'fill', one && one.fill) + trend('fill', one && one.fill) +
      '<span class="cgrp"><label class="ccol" title="다른 색 고르기">색 고르기 <input type="color" data-setc="fill" value="' + (one && /^#[0-9a-f]{6}$/i.test(one.fill || '') ? one.fill : '#ffffff') + '"></label></span>', '프레임 색');
    if (only('frame')) h += '<button class="cb' + (one && one.sq ? ' on' : '') + '" data-toggle="sq" title="모서리 각지게 (끄면 둥글게)">⌜ 각지게</button>';   // v18.9
    if (tl.every(function (t) { return t === 'sticky' || t === 'frame'; })) {   // v18.9 투명도
      var opv = Math.round((one && one.op != null ? one.op : 1) * 100);
      h += '<label class="opr" title="투명도 — 낮출수록 뒤가 비쳐 보입니다">투명도 <input type="range" min="10" max="100" step="5" value="' + opv + '" data-op><b>' + opv + '%</b></label>';
    }
    if (one && one.t === 'sticky') h += '<button class="cb' + ((one.ink || []).length ? ' on' : '') + '" data-act="ink" title="손글씨 쓰기 (' + (keyLabel('ink') || '') + ')">' + ic('ink') + '</button>';
    if (one && one.t === 'image') h += '<button class="cb" data-act="imgCopy" title="이미지 복사 — 다른 프로그램에 붙여넣기 (Ctrl+C)">' + ic('copy') + '</button>' +
      '<span class="cb cdrag" title="끌어서 포토샵 · 워드 · 바탕 화면에 놓기"><img src="' + esc(one.src) + '" draggable="true" alt="">' + ic('out') + '</span>' +
      '<a class="cb" href="' + esc(one.src + '?dl=1&n=' + encodeURIComponent(imgFileName(one))) + '" download="' + esc(imgFileName(one)) + '" title="이미지 파일로 저장 (원본)">' + ic('save') + '</a><span class="csep"></span>';   // v18.12
    if (tl.every(function (t) { return /^(sticky|text|shape|mind)$/.test(t); }) || (only('card') && one && one.k !== 'link')) {   // v18.9 글꼴
      var curF = (one && one.ff) || '', fl = MD.FONTS.concat((MD.localFonts || []).filter(function (x) { return MD.FONTS.indexOf(x) < 0; }));
      h += pop('<span style="font-family:' + esc(MD.ffCss(curF) || 'inherit') + ';font-weight:700">가</span>', '<span class="fflist"><button data-ff=""' + (curF ? '' : ' class="on"') + '>기본 글꼴</button>' +
        fl.map(function (f) { return '<button data-ff="' + esc(f) + '" style="font-family:' + esc(MD.ffCss(f)) + '"' + (curF === f ? ' class="on"' : '') + '>' + esc(f) + '</button>'; }).join('') + '</span>' +
        '<span class="ffin"><input id="mdFfIn" placeholder="설치된 글꼴 이름 직접 입력" value="' + esc(curF && fl.indexOf(curF) < 0 ? curF : '') + '"><button class="cb sm" data-act="ffSet">적용</button></span>' +
        ('queryLocalFonts' in window && !MD.localFonts ? '<span class="ffin"><button class="cb sm" data-act="ffLocal">이 PC 글꼴 모두 불러오기</button></span>' : ''), '글꼴' + (curF ? ': ' + curF : ''));
    }
    if (tl.every(function (t) { return t === 'text' || t === 'shape' || t === 'sticky' || t === 'mind'; })) {
      var fsNow = one ? (one.fs || (MD.el(ids[0]) && MD.el(ids[0]).querySelector('.tx') ? Math.round(parseFloat(getComputedStyle(MD.el(ids[0]).querySelector('.tx')).fontSize)) : 0)) : 0;
      h += '<button class="cb" data-fs="-1" title="글자 작게">A−</button>' + pop('<span class="fsn">' + (fsNow || '크기') + '</span>', '<span class="cgrp fsl">' + FS_LIST.map(function (n) { return '<button class="cb sm' + (one && one.fs === n ? ' on' : '') + '" data-fsv="' + n + '">' + n + '</button>'; }).join('') + '</span>', '글자 크기 (최대 ' + FS_MAX + ')') + '<button class="cb" data-fs="1" title="글자 크게">A+</button>';   // v18.12 크기 목록 · 최대 300
      if (tl.every(function (t) { return t !== 'mind'; })) h += '<button class="cb' + (one && one.b ? ' on' : '') + '" data-toggle="b" title="굵게 (항목 전체 — 글 일부는 두 번 눌러 고치면서)"><b>B</b></button>';
      if (tl.every(function (t) { return t === 'text' || t === 'shape' || t === 'mind'; })) h += pop('<i class="dot" style="background:' + (one ? (one.color || one.tc || '#1A1A1A') : '#1A1A1A') + '"></i>', sw(MD.INK, only('shape') ? 'tc' : 'color', one && (one.color || one.tc), true), '글자 색');
    }
    if (tl.every(function (t) { return /^(sticky|text|shape)$/.test(t); }) || (only('card') && one && one.k !== 'link')) {   // v18.11 정렬
      var alc = one ? (one.al || (one.t === 'sticky' || one.t === 'shape' ? 'center' : 'left')) : '';
      h += '<span class="cgrp calign">' + [['left', '왼쪽 정렬', '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>'], ['center', '가운데 정렬', '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>'], ['right', '오른쪽 정렬', '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>']].map(function (x) { return '<button class="cb' + (alc === x[0] ? ' on' : '') + '" data-set="al" data-v="' + x[0] + '" title="' + x[1] + '"><svg viewBox="0 0 24 24">' + x[2] + '</svg></button>'; }).join('') + '</span>';
    }
    if (only('mind')) {
      h += pop('<i class="dot" style="background:' + MD.mindColor(ids[0]) + '"></i>', sw(MD.BRANCH.concat(['#1A1A1A', '#8C8C8C']), 'color', one && one.color, true), '가지 색');
      h += '<button class="cb" data-act="mindChild" title="하위 가지 (Tab)">＋ 하위</button>';
      if (one && MD.childrenOf(ids[0]).length) h += '<button class="cb" data-toggle="c" title="가지 접기/펼치기">' + (one.c ? '펼치기' : '접기') + '</button>';
    }
    if (only('line')) {
      if (!(one && one.dv)) h += '<span class="cgrp">' + [['curve', '곡선'], ['elbow', '꺾은선'], ['straight', '직선']].map(function (x) { return '<button class="cb sm' + (one && (one.st || 'curve') === x[0] ? ' on' : '') + '" data-set="st" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</span>';
      if (!(one && one.dv)) h += '<button class="cb' + (one && one.ea ? ' on' : '') + '" data-toggle="ea" title="시작 화살표">◀</button><button class="cb' + (one && one.eb !== false ? ' on' : '') + '" data-toggle="eb" title="끝 화살표">▶</button>';
      h += pop('<i class="dot" style="background:' + (one ? one.color : '#1A1A1A') + '"></i>', sw(MD.INK, 'color', one && one.color, true) + '<span class="cgrp lsw">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].concat(one && one.dv ? [12, 16, 20, 24, 32, 40] : []).map(function (n) { return '<button class="cb sm' + (one && (one.sw || 2) === n ? ' on' : '') + '" data-set="sw" data-v="' + n + '" title="굵기 ' + n + '">' + n + '</button>'; }).join('') + '<input id="mdSwIn" class="xfin" type="number" min="1" max="80" data-setc="sw" value="' + (one ? (one.sw || 2) : 2) + '" title="굵기 직접 (1~80)"></span><span class="cgrp"><button class="cb sm' + (one && (one.dash || one.fl) ? ' on' : '') + '" data-toggle="dash">점선</button><button class="cb sm' + (one && one.fl ? ' on' : '') + '" data-toggle="fl" title="화살표 방향으로 흐르는 점선">흐르는 점선 ⇢</button></span>', '선 색 · 굵기 · 점선');   // v18.12 굵기 1~9 · 흐르는 점선
      h += '<button class="cb" data-act="lineLabel" title="선에 글자">T</button>';
    }
    if (only('pen')) h += sw(['#1A1A1A', '#F24726', '#4262FF', '#12B76A', '#FAC710', '#9510AC'], 'color', one && one.color, true);
    if (tl.every(function (t) { return t === 'sticky' || t === 'shape' || t === 'image'; })) h += pop(ic('smile'), '<span class="cgrp">' + ['👍', '❤️', '🔥', '😂', '🎉', '👀', '✅', '❓'].map(function (x) { return '<button class="cb em" data-react="' + x + '">' + x + '</button>'; }).join('') + '</span>', '반응');
    var xfOk = tl.some(function (t) { return t !== 'line' && t !== 'timer'; }) && (ids.length > 1 || (one && (MD.ROT[one.t] || one.t === 'frame')));
    if (xfOk) h += pop(ic('xf'), '<div class="xfp"><small>크기</small><span class="cgrp">' + [50, 75, 90, 110, 125, 150, 200].map(function (n) { return '<button class="cb sm" data-xfk="' + n + '">' + n + '%</button>'; }).join('') +
      '</span><small>회전</small><span class="cgrp">' + [-90, -45, -15, 15, 45, 90].map(function (n) { return '<button class="cb sm" data-xfr="' + n + '">' + (n > 0 ? '+' : '') + n + '°</button>'; }).join('') +
      '<input id="mdXfDeg" class="xfin" type="number" step="1" placeholder="°" title="각도를 넣고 Enter"><button class="cb sm" data-xfr0="1" title="돌린 각도 0°로">0°</button></span></div>', '크기 · 회전 (고른 것 모두 — 프레임은 안의 것까지)');   // v18.15
    if (ids.length > 1) h += pop('⫶', '<span class="cgrp">' + [['l', '왼쪽'], ['ch', '가운데'], ['r', '오른쪽'], ['t', '위'], ['cv', '가운데(세로)'], ['b', '아래'], ['dh', '가로 간격 맞춤'], ['dv', '세로 간격 맞춤']].map(function (x) { return '<button class="cb sm" data-align="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</span>', '맞춤');
    // v18.6 그룹 · 묶음 배경 · 링크
    var gs = ids.filter(function (k) { return MD.items[k].g; }), g0 = gs.length ? MD.items[gs[0]].g : null;
    if (ids.length > 1 && !(gs.length === ids.length && gs.every(function (k) { return MD.items[k].g === g0; }))) h += '<button class="cb" data-act="group" title="그룹으로 묶기 (Ctrl+G)">그룹</button>';
    if (gs.length) h += '<button class="cb" data-act="ungroup" title="그룹 풀기 (Ctrl+Shift+G)">그룹 해제</button>';
    if (!only('line') && !only('pen')) h += '<button class="cb" data-act="backdrop" title="프레임으로 묶기 — 고른 것 밑에 프레임 (옮기면 안의 것도 같이, ' + (keyLabel('backdrop') || '') + ')">' + ic('frame') + '<span class="cbt">프레임</span></button>';
    if (arrUnits(ids).length > 1) {   // v18.21 자동 정렬 (겹친 것 · 흩어진 것을 나란히)
      var ag = MD.toolOpt.arrGap != null ? MD.toolOpt.arrGap : 40;
      h += pop(ic('arrange') + '<span class="cbt">자동 정렬</span>', '<div class="xfp"><small>정렬</small><span class="cgrp">' + [['grid', '격자 (자동)'], ['row', '가로 한 줄'], ['col', '세로 한 줄']].map(function (x) { return '<button class="cb sm" data-arr="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
        '</span><small>간격</small><span class="cgrp">' + [0, 20, 40, 80, 120].map(function (n) { return '<button class="cb sm' + (ag === n ? ' on' : '') + '" data-arrgap="' + n + '">' + n + '</button>'; }).join('') + '</span></div>', '자동 정렬 — 고른 것을 겹치지 않게 나란히 (읽는 순서대로)');
    }
    var ckIds = ids.filter(function (k) { var t = MD.items[k].t; return t !== 'line' && t !== 'pen' && t !== 'timer'; });
    if (ckIds.length) {   // v18.21 체크 — 누른 사람마다 하나씩, 숫자로 늘어남
      var ckMine = ckIds.some(function (k) { return (MD.items[k].ck || []).indexOf(MD.me.id) >= 0; }), ckAny = ckIds.some(function (k) { return (MD.items[k].ck || []).length; });
      var ckWho = one && (one.ck || []).length ? '<small class="ckwho">체크: ' + esc(one.ck.map(MD.uname).join(', ')) + '</small>' : '';
      h += pop('<span class="' + (ckMine ? 'ckon' : '') + '">' + ic('check') + '</span>', '<div class="xfp">' + ckWho + '<span class="cgrp"><button class="cb sm" data-ck="add">✓ 체크하기</button>' +
        (ckMine ? '<button class="cb sm" data-ck="me">내 체크 빼기</button>' : '') + (ckAny ? '<button class="cb sm" data-ck="all">체크 모두 지우기</button>' : '') + '</span></div>', ckMine ? '체크함 (눌러서 빼기 · 모두 지우기)' : '체크하기 — 고른 것에 ✓ 표시 (여러 사람이 누르면 숫자가 늘어남)');
    }
    if (one && one.t !== 'line' && one.t !== 'pen') {
      var lv = one.link || (looksLink(one.text) ? String(one.text).trim() : '');
      h += pop('<span class="' + (one.link ? 'lkon' : '') + '">' + ic('link') + '</span>', '<span class="cgrp lnkp"><input id="mdLinkIn" class="lnkin" value="' + esc(lv) + '" placeholder="https://… · \\\\서버\\폴더 · X:\\경로" spellcheck="false"><button class="cb sm" data-act="linkSet">적용</button>' +
        (one.link ? '<button class="cb sm" data-act="linkOpen">열기</button><button class="cb sm" data-act="linkDel">지우기</button>' : '') + '</span>', one.link ? '링크: ' + one.link : '링크 걸기 (인터넷 주소 · 네트워크 경로)');
    }
    if (MD.canComment()) h += '<span class="csep"></span><button class="cb" data-act="comment" title="댓글">' + ic('comment') + '</button>';   // v18.20 단독 실행판은 댓글 없음
    h += '<button class="cb" data-act="dup" title="복제 (Ctrl+D)">' + ic('dup') + '</button><button class="cb" data-act="front" title="맨 앞으로">' + ic('front') + '</button><button class="cb" data-act="back" title="맨 뒤로">' + ic('back') + '</button>';
    h += '<button class="cb' + (one && one.lock ? ' on' : '') + '" data-toggle="lock" title="잠그기 (옮기지 못하게)">' + ic(one && one.lock ? 'lock' : 'unlock') + '</button><button class="cb del" data-act="del" title="지우기 (Delete)">' + ic('del') + '</button>';
    c.innerHTML = h; c.hidden = false; c.dataset.sel = ids.join(',');
    if (keepPop >= 0) { var kp = $$('#mdCtx .cpop')[keepPop]; if (kp) kp.classList.add('open'); }   // v18.12 색·굵기·점선을 바꿔도 메뉴가 열린 채로
    var bb = MD.bounds(ids), s = MD.w2s(bb.x + bb.w / 2, bb.y), r = MD.stageRect, cw = c.offsetWidth;
    var y = s.y + r.top - c.offsetHeight - 18; if (y < 64) y = MD.w2s(0, bb.y + bb.h).y + r.top + 18; if (y > window.innerHeight - c.offsetHeight - 8) y = 64;   // v18.14 큰 항목(원본 크기 이미지)이 화면을 덮으면 위에 고정
    c.style.left = Math.max(8, Math.min(window.innerWidth - cw - 8, s.x + r.left - cw / 2)) + 'px'; c.style.top = Math.max(60, y) + 'px';
  }
  MD.renderCtx = renderCtx;
  function onCtx(e) {
    var b = e.target.closest('button'); if (!b) return;
    var ids = selItems();
    if (b.hasAttribute('data-cpop')) { var p = b.parentNode; var was = p.classList.contains('open'); $$('.md-ctx .cpop.open').forEach(function (x) { x.classList.remove('open'); }); if (!was) p.classList.add('open'); return; }
    if (b.dataset.set) { var k = b.dataset.set, v = b.dataset.v; if (k === 'sw') v = +v; MD.patch(ids, function (n) { if (k === 'color' && n.t === 'shape') n.tc = v; else n[k] = v; }); repaint(); return; }
    if (b.dataset.toggle) { var t = b.dataset.toggle; MD.patch(ids, function (n) { if (t === 'dash' && n.fl) { n.fl = false; n.dash = false; return; } n[t] = t === 'eb' ? n.eb === false : !n[t]; }); repaint(); return; }   // v18.12 흐르는 점선일 때 [점선] = 둘 다 끄기
    if (b.dataset.fs) { var dd = +b.dataset.fs; MD.patch(ids, function (n, k) { var el0 = !n.fs && MD.el(k), base = n.fs || (el0 && el0.querySelector('.tx') ? Math.round(parseFloat(getComputedStyle(el0.querySelector('.tx')).fontSize)) : 0) || (n.t === 'sticky' ? Math.round((n.h || 160) / 7) : n.t === 'mind' ? (n.p ? 16 : 22) : n.t === 'shape' ? 16 : 20); n.fs = Math.max(8, Math.min(FS_MAX, base + dd * (base >= 24 ? Math.max(4, Math.round(base * 0.12)) : 2))); }); repaint(); return; }
    if (b.dataset.fsv) { var fv = +b.dataset.fsv; MD.patch(ids, function (n) { n.fs = Math.max(8, Math.min(FS_MAX, fv)); }); repaint(); return; }   // v18.12 크기 목록
    if (b.dataset.react) { var em = b.dataset.react; MD.patch(ids, function (n) { n.re = n.re || {}; var l = n.re[em] || []; var i = l.indexOf(MD.me.id); if (i >= 0) l.splice(i, 1); else l.push(MD.me.id); n.re[em] = l; if (!l.length) delete n.re[em]; }); repaint(); return; }
    if (b.dataset.conv) { convShape(ids, b.dataset.conv); return; }   // v18.18
    if (b.dataset.align) { align(ids, b.dataset.align); return; }
    if (b.dataset.ck) {   // v18.21 체크하기 · 내 체크 빼기 · 모두 지우기
      var ckm = b.dataset.ck, me = MD.me.id;
      MD.patch(ids.filter(function (k) { var t = MD.items[k].t; return t !== 'line' && t !== 'pen' && t !== 'timer'; }), function (n) {
        var l = (n.ck || []).slice(); var i = l.indexOf(me);
        if (ckm === 'add' && i < 0) l.push(me); else if (ckm === 'me' && i >= 0) l.splice(i, 1); else if (ckm === 'all') l = [];
        if (l.length) n.ck = l; else delete n.ck;
      });
      $$('.md-ctx .cpop.open').forEach(function (x) { x.classList.remove('open'); }); repaint(); return;
    }
    if (b.dataset.arrgap != null) { MD.toolOpt.arrGap = +b.dataset.arrgap; renderCtx(); return; }
    if (b.dataset.arr) { arrange(ids, b.dataset.arr, MD.toolOpt.arrGap != null ? MD.toolOpt.arrGap : 40); return; }
    if (b.dataset.xfk || b.dataset.xfr || b.dataset.xfr0) {   // v18.15 크기 · 회전 (고른 것 가운데 기준)
      var xi2 = xfIds(ids), xb2 = MD.rbounds(xi2); if (!xi2.length || !xb2) return; var xc2 = MD.center(xb2);
      if (b.dataset.xfk) xfApply(xi2, { k: +b.dataset.xfk / 100, ax: xc2.x, ay: xc2.y });
      else if (b.dataset.xfr) xfApply(xi2, { th: +b.dataset.xfr, cx: xc2.x, cy: xc2.y });
      else { MD.patch(xi2.filter(function (k) { return MD.items[k].r; }), function (n) { delete n.r; }); repaint(); }
      return;
    }
    if (b.dataset.ff != null) { setFont(ids, b.dataset.ff); return; }
  }
  // v18.21 자동 정렬: 고른 것을 묶음(그룹 · 프레임과 안의 것) 단위로 읽는 순서대로 나란히 — Ctrl+Z 한 번
  function arrUnits(ids) {
    var inFr = {}, taken = {}, units = [];
    ids.forEach(function (k) { var o = MD.items[k]; if (o && o.t === 'frame') MD.inFrame(k).forEach(function (x) { if (x !== k) inFr[x] = 1; }); });
    ids.forEach(function (k) {
      var o = MD.items[k]; if (!o || taken[k] || inFr[k] || o.lock || o.t === 'line' || o.t === 'timer' || (o.t === 'mind' && o.p)) return;
      var mem = o.g ? Object.keys(MD.items).filter(function (x) { var q = MD.items[x]; return q.g === o.g && q.t !== 'line'; }) : [k], all = {};
      mem.forEach(function (x) { all[x] = 1; if (MD.items[x].t === 'frame') MD.inFrame(x).forEach(function (y) { if (MD.items[y] && MD.items[y].t !== 'line') all[y] = 1; }); });
      var list = Object.keys(all).filter(function (x) { return !taken[x]; }); if (!list.length) return;
      list.forEach(function (x) { taken[x] = 1; });
      var b = MD.rbounds(mem); if (b) units.push({ ids: list, b: b });
    });
    return units;
  }
  function arrange(ids, mode, gap) {
    var U = arrUnits(ids); if (U.length < 2) return;
    var ox = Math.min.apply(null, U.map(function (u) { return u.b.x; })), oy = Math.min.apply(null, U.map(function (u) { return u.b.y; }));
    var cy = function (u) { return u.b.y + u.b.h / 2; }, cx = function (u) { return u.b.x + u.b.w / 2; };
    if (mode === 'row') U.sort(function (a, b) { return cx(a) - cx(b) || cy(a) - cy(b); });
    else if (mode === 'col') U.sort(function (a, b) { return cy(a) - cy(b) || cx(a) - cx(b); });
    else {   // 읽는 순서: 위에서 아래로 줄을 묶고, 줄 안에서는 왼쪽부터
      U.sort(function (a, b) { return cy(a) - cy(b); });
      var avgH = U.reduce(function (s, u) { return s + u.b.h; }, 0) / U.length, rows = [], cur = null;
      U.forEach(function (u) { if (!cur || cy(u) - cur.y > avgH * 0.5) { cur = { y: cy(u), l: [] }; rows.push(cur); } cur.l.push(u); });
      U = []; rows.forEach(function (r) { r.l.sort(function (a, b) { return cx(a) - cx(b); }); U = U.concat(r.l); });
    }
    var pos = [], x = ox, y = oy;
    if (mode === 'row') U.forEach(function (u) { pos.push([x, oy]); x += u.b.w + gap; });
    else if (mode === 'col') U.forEach(function (u) { pos.push([ox, y]); y += u.b.h + gap; });
    else {
      var cols = Math.ceil(Math.sqrt(U.length)), cw = Math.max.apply(null, U.map(function (u) { return u.b.w; }));
      for (var i = 0; i < U.length; i += cols) {
        var row = U.slice(i, i + cols), rh = Math.max.apply(null, row.map(function (u) { return u.b.h; }));
        row.forEach(function (u, j) { pos.push([ox + j * (cw + gap), y]); }); y += rh + gap;
      }
    }
    var off = {};
    U.forEach(function (u, i) { var dx = Math.round(pos[i][0] - u.b.x), dy = Math.round(pos[i][1] - u.b.y); if (dx || dy) u.ids.forEach(function (k) { off[k] = [dx, dy]; }); });
    var ks = Object.keys(off); if (!ks.length) return MD.toast('이미 정렬되어 있습니다.');
    MD.patch(ks, function (n, k) { if (n.x != null) n.x += off[k][0]; if (n.y != null) n.y += off[k][1]; });
    repaint(); MD.toast(U.length + '개를 ' + ({ grid: '격자로', row: '가로 한 줄로', col: '세로 한 줄로' })[mode] + ' 정렬했습니다 (Ctrl+Z 되돌리기)');
  }
  MD.arrange = arrange;
  function addDot(p) {   // v18.18 검은 점(DOT): 작은 원 도형 — 선을 이어 붙일 수 있음
    var r = 9, id = newItem({ t: 'shape', sh: 'ellipse', dot: 1, x: Math.round(p.x - r), y: Math.round(p.y - r), w: r * 2, h: r * 2, text: '', fill: MD.bgDark() ? '#E8E8EC' : '#0B0B2A', stroke: 'transparent', sw: 0, fs: 10 });
    if (id) { MD.sel = new Set([id]); MD.emit('sel'); } repaint(); return id;
  }
  MD.addDot = addDot;
  MD.popAt = popAt; MD.closeMenus = closeMenus; MD.act = act;   // v18.20 단독 실행판에서 씀
  function splitLine(lid, p) {   // v18.19 선 가운데를 두 번 = 그 자리에 DOT, 원래 선은 A → DOT(화살표 없음) + DOT → B(원래 화살표)
    var o = MD.items[lid]; if (!o || o.t !== 'line' || o.dv || !MD.canEdit()) return o && o.dv ? addDot(p) : null;
    var r = 9, did = MD.uid(), nid = MD.uid() + 'd', z = MD.maxZ();
    var dot = { t: 'shape', sh: 'ellipse', dot: 1, x: Math.round(p.x - r), y: Math.round(p.y - r), w: r * 2, h: r * 2, text: '', fill: MD.bgDark() ? '#E8E8EC' : '#0B0B2A', stroke: 'transparent', sw: 0, fs: 10, z: z + 2, by: MD.me.id };
    var l1 = MD.clone(o), l2 = MD.clone(o);
    l1.b = { id: did, s: null }; l1.eb = false;
    l2.a = { id: did, s: null }; l2.ea = false; l2.label = ''; l2.z = z + 1; l2.by = MD.me.id; delete l2.jd;
    MD.commit([{ id: did, before: null, after: dot }, { id: lid, before: MD.clone(o), after: l1 }, { id: nid, before: null, after: l2 }]);   // 한 번에 되돌리기
    MD.sel = new Set([did]); MD.emit('sel'); repaint(); return did;
  }
  MD.splitLine = splitLine;
  function convShape(ids, sh) {   // v18.18 글자 → 도형(쉐잎 지정), 도형 → 다른 쉐잎 / 쉐잎 없음(글자만)
    MD.patch(ids.filter(function (k) { var t = MD.items[k].t; return t === 'text' || t === 'shape'; }), function (n, k) {
      if (sh === 'none') { if (n.t !== 'shape') return; var bx = MD.box(k); n.t = 'text'; n.color = n.tc || '#1A1A1A'; delete n.sh; delete n.fill; delete n.stroke; delete n.sw; delete n.tc; delete n.dash; delete n.h; n.w = Math.max(120, bx.w); n.y = Math.round(bx.y + bx.h / 2 - 16); if (!n.al) n.al = 'center'; return; }
      if (n.t === 'text') { var tb = MD.box(k); n.t = 'shape'; n.tc = n.color || '#1A1A1A'; delete n.color; n.fill = sh === 'camera' ? 'transparent' : '#FFFFFF'; n.stroke = '#1A1A1A'; n.sw = sh === 'camera' ? 6 : 2; n.w = Math.max(140, Math.round(tb.w + 40)); n.h = Math.max(80, Math.round(tb.h + 40)); n.x = Math.round(tb.x + tb.w / 2 - n.w / 2); n.y = Math.round(tb.y + tb.h / 2 - n.h / 2); n.fs = n.fs || 20; }
      n.sh = sh;
    }); repaint(); renderCtx();
  }
  function align(ids, how) {
    ids = ids.filter(function (k) { var t = MD.items[k].t; return t !== 'line' && !(t === 'mind' && MD.items[k].p); });
    var bb = MD.bounds(ids); if (!bb) return;
    if (how === 'dh' || how === 'dv') {
      var h = how === 'dh', list = ids.slice().sort(function (a, b) { return h ? MD.box(a).x - MD.box(b).x : MD.box(a).y - MD.box(b).y; });
      var tot = list.reduce(function (s, k) { return s + (h ? MD.box(k).w : MD.box(k).h); }, 0), gap = ((h ? bb.w : bb.h) - tot) / Math.max(1, list.length - 1), pos = h ? bb.x : bb.y;
      MD.patch(list, function (n, k) { var b = MD.box(k); if (h) n.x = Math.round(pos); else n.y = Math.round(pos); pos += (h ? b.w : b.h) + gap; }); return;
    }
    MD.patch(ids, function (n, k) {
      var b = MD.box(k);
      if (how === 'l') n.x = bb.x; if (how === 'r') n.x = bb.x + bb.w - b.w; if (how === 'ch') n.x = Math.round(bb.x + bb.w / 2 - b.w / 2);
      if (how === 't') n.y = bb.y; if (how === 'b') n.y = bb.y + bb.h - b.h; if (how === 'cv') n.y = Math.round(bb.y + bb.h / 2 - b.h / 2);
    });
  }

  // ------------------------------------------------------------------ 댓글
  function threadsList() {
    var th = {};
    Object.keys(MD.comments).forEach(function (k) { var c = MD.comments[k]; if (!c.thread) th[k] = { c: c, replies: [] }; });
    Object.keys(MD.comments).forEach(function (k) { var c = MD.comments[k]; if (c.thread && th[c.thread]) th[c.thread].replies.push(c); });
    return Object.keys(th).map(function (k) { th[k].replies.sort(function (a, b) { return a.id - b.id; }); return th[k]; })
      .sort(function (a, b) { return (a.c.resolved - b.c.resolved) || (b.c.id - a.c.id); });
  }
  function avatar(uid, sz) { var u = MD.users[uid] || {}; return u.av ? '<img class="av" src="' + esc(u.av) + '" style="width:' + (sz || 26) + 'px;height:' + (sz || 26) + 'px" alt="">' : '<span class="av" style="width:' + (sz || 26) + 'px;height:' + (sz || 26) + 'px">' + esc((u.name || '?').slice(-2)) + '</span>'; }
  function fmtAt(s) { return (s || '').replace(/^\d{4}-/, '').slice(0, 11).replace('T', ' '); }
  function bodyHtml(t) { return esc(t).replace(/@([^\s@,.;:!?()\[\]{}<>]{1,20})/g, '<b class="men">@$1</b>').replace(/\n/g, '<br>'); }
  function renderPanel() {
    var p = $('#mdPanel'); if (p.hidden) return;
    var list = threadsList(), open = MD.openThread && list.filter(function (t) { return t.c.id == MD.openThread; })[0];
    var h = '<div class="ph"><b>댓글</b><label class="meta"><input type="checkbox" id="mdShowRes"' + (MD.showResolved ? ' checked' : '') + '> 해결된 것도</label><button class="md-ib" data-act="panelClose" title="닫기">✕</button></div>';
    if (open) {
      var c = open.c;
      h += '<div class="pthread"><button class="lnk" data-act="threadBack">‹ 모든 댓글</button>' +
        [c].concat(open.replies).map(function (x) { return '<div class="cm">' + avatar(x.uid) + '<div><div class="cmh"><b>' + esc(MD.uname(x.uid)) + '</b><span>' + fmtAt(x.at) + '</span>' + (x.uid === MD.me.id || MD.role === 'owner' ? '<button class="lnk" data-cdel="' + x.id + '" title="지우기">지우기</button>' : '') + '</div><div class="cmb">' + bodyHtml(x.body) + '</div></div></div>'; }).join('') +
        (MD.canComment() ? '<div class="cmin"><textarea id="mdReply" rows="2" placeholder="답글 · @이름 으로 알림"></textarea><div class="cmact"><button class="md-btn" data-act="resolve">' + (c.resolved ? '다시 열기' : '✓ 해결') + '</button><button class="md-btn pri" data-act="reply">답글</button></div></div>' : '') + '</div>';
    } else {
      var vis = list.filter(function (t) { return MD.showResolved || !t.c.resolved; });
      h += vis.length ? vis.map(function (t) { return '<button class="pitem' + (t.c.resolved ? ' done' : '') + '" data-thread="' + t.c.id + '">' + avatar(t.c.uid) + '<div><div class="cmh"><b>' + esc(MD.uname(t.c.uid)) + '</b><span>' + fmtAt(t.c.at) + '</span></div><div class="cmb">' + bodyHtml(t.c.body.slice(0, 140)) + '</div>' + (t.replies.length ? '<div class="meta">답글 ' + t.replies.length + '개</div>' : '') + '</div></button>'; }).join('')
        : '<p class="meta" style="padding:16px">아직 댓글이 없습니다.' + (MD.canComment() ? ' 왼쪽 💬 도구(C)로 보드나 항목을 눌러 남겨 보세요.' : '') + '</p>';
    }
    p.innerHTML = h;
    var ta = $('#mdReply'); if (ta) mentionBox(ta);
  }
  MD.renderPanel = renderPanel;
  function openPanel(thread) { var p = $('#mdPanel'); p.hidden = false; MD.openThread = thread || null; renderPanel(); MD.paintOv();
    if (thread && MD.comments[thread]) { var pos = MD.commentPos(MD.comments[thread]); var s = MD.w2s(pos.x, pos.y), r = MD.stageRect; if (s.x < 60 || s.y < 60 || s.x > r.width - 380 || s.y > r.height - 60) MD.centerOn(pos.x + 150 / MD.view.z, pos.y); } }
  function openComposer() {
    var p = $('#mdPop'), s = MD.w2s(MD.pendingPin.x, MD.pendingPin.y), r = MD.stageRect;
    p.innerHTML = '<div class="cmin"><textarea id="mdNewCom" rows="3" placeholder="댓글을 남기세요 · @이름 으로 알림"></textarea><div class="cmact"><button class="md-btn" data-act="comCancel">취소</button><button class="md-btn pri" data-act="comPost">등록</button></div></div>';
    p.hidden = false; p.style.left = Math.min(window.innerWidth - 320, s.x + r.left + 18) + 'px'; p.style.top = Math.min(window.innerHeight - 180, s.y + r.top - 10) + 'px';
    var ta = $('#mdNewCom'); ta.focus(); mentionBox(ta);
    ta.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) postComment(); if (e.key === 'Escape') closePop(); });
  }
  function closePop() { $('#mdPop').hidden = true; MD.pendingPin = null; MD.paintOv(); }
  function postComment() {
    var ta = $('#mdNewCom'), v = ta && ta.value.trim(); if (!v) return;
    var pin = MD.pendingPin;
    MD.api('/mind/api/' + MD.bid + '/comment', { body: v, x: pin.x, y: pin.y, item: pin.item || '' }).then(function (j) {
      closePop(); MD.sync(); setTimeout(function () { openPanel(j.id); }, 400); MD.toast('댓글을 남겼습니다.');
    }).catch(function (e) { MD.toast(e.message); });
  }
  function mentionBox(ta) {            // @ 입력하면 사람 고르기
    var box = document.createElement('div'); box.className = 'md-men'; box.hidden = true; ta.parentNode.insertBefore(box, ta.nextSibling);
    ta.addEventListener('input', function () {
      var m = /@([^\s@]{0,20})$/.exec(ta.value.slice(0, ta.selectionStart));
      if (!m) { box.hidden = true; return; }
      var q = m[1], list = Object.keys(MD.users).map(function (k) { return MD.users[k]; }).filter(function (u) { return !q || u.name.indexOf(q) >= 0; }).slice(0, 6);
      if (!list.length) { box.hidden = true; return; }
      box.innerHTML = list.map(function (u) { return '<button data-men="' + esc(u.name) + '">' + avatar(u.id, 20) + esc(u.name) + ' <small>' + esc(u.dept) + '</small></button>'; }).join(''); box.hidden = false;
    });
    box.addEventListener('mousedown', function (e) {
      var b = e.target.closest('[data-men]'); if (!b) return; e.preventDefault();
      var pos = ta.selectionStart, pre = ta.value.slice(0, pos).replace(/@([^\s@]{0,20})$/, '@' + b.dataset.men + ' ');
      ta.value = pre + ta.value.slice(pos); ta.selectionStart = ta.selectionEnd = pre.length; box.hidden = true; ta.focus();
    });
  }

  // ------------------------------------------------------------------ 공유 · 팀원 초대
  var ROLE_T = { owner: '주인', edit: '편집', comment: '댓글', view: '보기' };
  function openShare() {
    var m = MD.meta, own = MD.role === 'owner', mem = m.members || [], inv = {};
    mem.forEach(function (x) { inv[x.id] = 1; });
    var h = '<div class="mbox wide"><div class="mh"><b>보드 공유 · 팀원 초대</b><button class="md-ib" data-act="modalClose">✕</button></div>' +
      '<div class="mrow"><label>팀 공개 범위</label><select id="mdTA"' + (own ? '' : ' disabled') + '>' + [['none', '비공개 — 초대한 사람만'], ['view', '팀 전체 보기'], ['comment', '팀 전체 댓글'], ['edit', '팀 전체 편집']].map(function (x) { return '<option value="' + x[0] + '"' + (m.team_access === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>' + (own ? '' : '<span class="meta">보드 주인만 바꿀 수 있습니다</span>') + '</div>' +
      '<div class="mrow"><label>링크</label><input readonly value="' + esc(location.origin + '/mind/' + MD.bid) + '" id="mdLink"><button class="md-btn" data-act="copyLink">복사</button></div>' +
      '<h4>참여자 ' + mem.length + '명</h4><div class="mlist">' + mem.map(function (x) {
        return '<div class="mm">' + avatar(x.id) + '<b>' + esc(MD.uname(x.id)) + '</b><small>' + esc((MD.users[x.id] || {}).dept || '') + '</small><span class="hs"></span>' +
          (x.role === 'owner' ? '<span class="tag">주인</span>' : own ? '<select data-mrole="' + x.id + '">' + ['edit', 'comment', 'view'].map(function (r) { return '<option value="' + r + '"' + (x.role === r ? ' selected' : '') + '>' + ROLE_T[r] + '</option>'; }).join('') + '</select><button class="lnk" data-mrm="' + x.id + '">빼기</button>' : '<span class="tag">' + ROLE_T[x.role] + '</span>') + '</div>';
      }).join('') + '</div>' +
      (MD.canEdit() ? '<h4>팀원 초대</h4><input id="mdUq" placeholder="이름·부서로 찾기"><div class="mpick" id="mdUlist"></div>' +
        '<div class="mrow"><label>권한</label><select id="mdRole"><option value="edit">편집 — 만들기·고치기</option><option value="comment">댓글 — 보기·댓글</option><option value="view">보기만</option></select></div>' +
        '<textarea id="mdInvMsg" rows="2" placeholder="초대 메시지 (선택)"></textarea>' +
        '<div class="mact"><span class="meta">초대한 사람에게 인트라넷 메시지가 갑니다</span><button class="md-btn pri" data-act="invite">초대</button></div>' : '') + '</div>';
    modal(h);
    var ul = $('#mdUlist'), uq = $('#mdUq');
    var draw = function () {
      if (!ul) return; var q = (uq.value || '').trim();
      ul.innerHTML = Object.keys(MD.users).map(function (k) { return MD.users[k]; }).filter(function (u) { return !inv[u.id] && (!q || u.name.indexOf(q) >= 0 || (u.dept || '').indexOf(q) >= 0); })
        .map(function (u) { return '<label class="mu">' + '<input type="checkbox" value="' + u.id + '">' + avatar(u.id, 22) + esc(u.name) + ' <small>' + esc(u.dept) + '</small></label>'; }).join('') || '<p class="meta">초대할 사람이 없습니다.</p>';
    };
    if (uq) { uq.addEventListener('input', draw); draw(); }
  }
  function modal(h) { var m = $('#mdModal'); m.innerHTML = h; m.hidden = false; }
  function closeModal() { $('#mdModal').hidden = true; $('#mdModal').innerHTML = ''; }

  // ------------------------------------------------------------------ 타이머 (보드 전체 공용)
  var beeped = 0;
  function timerData() { return MD.items.timer && MD.items.timer.t === 'timer' ? MD.items.timer : null; }
  function timerLeft(t) { return t.run ? Math.max(0, t.end - Date.now()) : (t.left || 0); }
  function fmtT(ms) { var s = Math.ceil(ms / 1000); return ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + s % 60).slice(-2); }
  function renderTimer() {
    var t = timerData(), el = $('#mdTimer');
    if (!t || (!t.run && !t.left && !t.show)) { el.hidden = true; return; }
    var left = timerLeft(t), ed = MD.canEdit();
    el.hidden = false; el.classList.toggle('end', t.run && left === 0);
    el.innerHTML = '<span class="tt">' + fmtT(left) + '</span>' + (ed ? '<span class="tb"><button data-tm="p1">+1분</button><button data-tm="p5">+5분</button></span><button class="tc" data-tm="' + (t.run ? 'pause' : 'start') + '" title="' + (t.run ? '멈춤' : '시작') + '">' + (t.run ? '❚❚' : '▶') + '</button><button class="tc" data-tm="stop" title="끝내기">■</button>' : '');
    if (t.run && left === 0 && beeped !== t.end) { beeped = t.end; beep(); MD.toast('⏱ 시간이 끝났습니다.'); }
  }
  function beep() { try { var a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(0.2, a.currentTime); o.start(); o.stop(a.currentTime + 0.6); } catch (e) {} }
  function setTimer(fn) { var t = MD.clone(timerData()) || { t: 'timer', run: false, left: 0, end: 0, x: -99999, y: -99999, w: 1, h: 1 }; fn(t); MD.put('timer', t, { noUndo: true }); renderTimer(); }
  function onTimer(k) {
    if (k === 'custom' && !((parseInt(($('#mdTmM') || {}).value, 10) || 0) || (parseInt(($('#mdTmS') || {}).value, 10) || 0))) { MD.toast('분이나 초를 넣어 주세요.'); var fi = $('#mdTmM'); if (fi) fi.focus(); return; }
    setTimer(function (t) {
      var left = timerLeft(t);
      if (k === 'start') { if (!left) left = 5 * 60000; t.run = true; t.end = Date.now() + left; t.show = 1; }
      if (k === 'pause') { t.run = false; t.left = left; }
      if (k === 'stop') { t.run = false; t.left = 0; t.show = 0; }
      if (k === 'p1' || k === 'p5') { var add = (k === 'p1' ? 1 : 5) * 60000; if (t.run) t.end = Math.max(Date.now(), t.end) + add; else t.left = left + add; t.show = 1; }
      if (k === 'custom') { var cm = Math.max(0, Math.min(999, parseInt(($('#mdTmM') || {}).value, 10) || 0)), cs = Math.max(0, Math.min(59, parseInt(($('#mdTmS') || {}).value, 10) || 0)), cms = (cm * 60 + cs) * 1000; if (!cms) return; t.run = true; t.end = Date.now() + cms; t.show = 1; }   // v18.14
      if (/^m\d+$/.test(k)) { var ms = +k.slice(1) * 60000; t.run = true; t.end = Date.now() + ms; t.show = 1; }
    });
    closeMenus();
  }
  setInterval(renderTimer, 500);

  // ------------------------------------------------------------------ 메뉴 · 템플릿 · 도움말
  function popAt(btn, h) { var p = $('#mdPop'); p.innerHTML = h; p.hidden = false; var r = btn.getBoundingClientRect(); p.style.left = Math.min(window.innerWidth - p.offsetWidth - 8, r.left) + 'px'; p.style.top = (r.bottom + 6) + 'px'; }
  function closeMenus() { var p = $('#mdPop'); if (!MD.pendingPin) p.hidden = true; }
  function openTemplates(insert) {
    var T = B.templates || [];
    modal('<div class="mbox wide"><div class="mh"><b>' + (insert ? '템플릿 넣기' : '템플릿') + '</b><button class="md-ib" data-act="modalClose">✕</button></div><p class="meta" style="margin:0 0 12px">보고 있는 화면 가운데에 넣습니다. 넣은 뒤 자유롭게 고치세요.</p><div class="tplgrid">' +
      T.filter(function (t) { return t[0] !== 'blank'; }).map(function (t) { return '<button class="tplc" data-tpl="' + t[0] + '"><span class="tpi tpi-' + t[0] + '"></span><b>' + esc(t[1]) + '</b><small>' + esc(t[2]) + '</small></button>'; }).join('') + '</div></div>');
  }
  function insertTemplate(k) {
    var c = viewCenter(), list = MD.tplItems(k, Math.round(c.x), Math.round(c.y));
    MD.commit(list.map(function (x) { return { id: x.id, before: null, after: x.d }; }));
    MD.sel = new Set(list.filter(function (x) { return !(x.d.t === 'mind' && x.d.p); }).map(function (x) { return x.id; }));
    MD.paint(); MD.fit(list.map(function (x) { return x.id; }), 1); repaint();
  }
  MD.insertTemplate = insertTemplate;
  function openHelp() {
    var K = function (id) { return keyLabel(id) || '—'; };
    var rows = [[K('tool.select') + ' · ' + K('tool.hand'), '선택 · 화면 이동 도구'], [['tool.sticky', 'tool.text', 'tool.shape', 'tool.line', 'tool.divider', 'tool.pen', 'tool.mind', 'tool.frame', 'tool.comment', 'tool.vlink'].map(K).join(' · '), '포스트잇 · 글자 · 도형 · 연결선 · 구분선 · 펜 · 마인드맵 · 프레임 · 댓글 · 영상 링크'], ['휠', '확대·축소 (마우스 위치 기준)'], ['Space·가운데·오른쪽 버튼 끌기', '화면 이동'], ['Shift + 휠', '좌우 이동'], [K('fitAll') + ' · ' + K('fitSel') + ' · ' + K('zoom100'), '모두 보기 · 고른 것 보기 · 100%'],
      ['두 번 클릭 · Enter · F2', '글자 고치기'], ['Tab · Enter (마인드맵)', '하위 가지 · 같은 단계 가지'], ['항목 위 파란 점 끌기', '연결선 (빈 곳에 놓으면 같은 모양 새 항목)'], ['연결선을 누른 채 끌기', '가까운 쪽 끝이 떨어져 따라옴 — 다른 항목에 놓으면 옮기기, 빈 곳에 놓으면 끊기 (Esc 취소)'], ['Alt + 끌기', '복제해서 옮기기'], ['Ctrl+C · X · V · ' + K('dup'), '복사 · 잘라내기 · 붙여넣기 · 복제 (이미지 하나를 Ctrl+C 하면 다른 프로그램에 그림으로 붙여넣기)'], [K('undo') + ' · ' + K('redo'), '되돌리기 · 다시 하기'], [K('del'), '지우기'], ['방향키 (Shift)', '1px (10px) 옮기기'], [K('selectAll') + ' · Esc', '모두 고르기 · 고르기 풀기'], [K('search'), '찾기 — 글자 · 제목 · 파일 이름, ↑↓ 고르고 Enter'],
      ['이미지 끌어 놓기 · Ctrl+V', '이미지 넣기'], [K('tool.card') + ' · 카드 도구', '할 일 카드 (색 띠 · 제목 · 설명 · 기한 · 담당)'], ['주소 붙여넣기 · 끌어 놓기', '링크 카드 (제목 · 대표 이미지), 누르면 새 창'], ['YouTube · Vimeo 주소 붙여넣기 · ' + K('tool.vlink'), '영상 카드 — 썸네일 · 제목, ▶ 를 누르면 재생 창 (Esc 로 닫기)'], ['문서 (pdf · ppt · doc · xls · hwp · zip …) 끌어 놓기', '파일 카드 — 첫 쪽 미리보기, 누르면 미리보기 창 · 받기 (300MB까지)'], ['이미지·영상 도구 · 끌어 놓기', 'mp4·webm·mov 영상 카드 (▶ 재생, 두 번 누르면 크게)'],
      [K('ink') + ' · 도구줄 ✍', '포스트잇에 손글씨 (색 · 굵기 · 마지막 획 지우기 · 완료)'], ['도구줄 투명도', '포스트잇 · 프레임 비치게'], ['도구줄 가', '글꼴 — 새 항목은 마지막으로 고른 글꼴'], [K('group') + ' · ' + K('ungroup'), '그룹으로 묶기 · 그룹 풀기 (그룹은 한 번에 골라지고 같이 움직임)'], [K('backdrop') + ' · 도구줄 ▣ 프레임', '고른 것 밑에 프레임 (색 · 투명도 · 둥근 모서리). 프레임을 고르면 파란 점으로 연결선'], ['도구줄 🔗', '링크 걸기 — 인터넷 주소는 새 탭, \\\\서버\\폴더 · X:\\ 경로는 탐색기'], ['@이름', '댓글에서 그 사람에게 메시지 알림']];
    modal('<div class="mbox"><div class="mh"><b>B-Board 사용법</b><button class="md-btn" data-act="keys" style="margin-left:auto;margin-right:6px">단축키 바꾸기</button><button class="md-ib" data-act="modalClose">✕</button></div><table class="help">' + rows.map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table></div>');
  }
  function exportJson() {
    var data = { mindboard: 1, title: MD.meta.title, items: Object.keys(MD.items).filter(function (k) { return k !== 'timer'; }).map(function (k) { return { id: k, d: MD.items[k] }; }) };
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' })); a.download = (MD.meta.title || 'mindboard') + '.json'; a.click();
  }
  function importJson(f) {
    var r = new FileReader(); r.onload = function () {
      try { var j = JSON.parse(r.result); if (!j.items) throw 0; var c = viewCenter(), b = { x: Infinity, y: Infinity }; j.items.forEach(function (x) { if (x.d.x != null) { b.x = Math.min(b.x, x.d.x); b.y = Math.min(b.y, x.d.y); } });
        pasteItems(j.items, Math.round(c.x - (isFinite(b.x) ? b.x : 0)), Math.round(c.y - (isFinite(b.y) ? b.y : 0))); MD.fit(Array.from(MD.sel)); MD.toast(j.items.length + '개를 가져왔습니다.'); }
      catch (e) { MD.toast('B-Board(MindBoard) 에서 내보낸 JSON 파일이 아닙니다.'); }
    }; r.readAsText(f);
  }
  var bbMode = 'auto';
  function openBB(f) {   // v18.19 .bboard 열기 — auto: 이 인트라넷에서 저장한 파일이고 그 뒤 인트라넷 쪽이 그대로면 원래 보드에 반영, 아니면 새 보드 / into: 이 보드에 반영
    var fd = new FormData(); fd.append('file', f); fd.append('mode', bbMode); fd.append('bid', MD.bid); MD.flush(); MD.toast('파일을 여는 중…');
    MD.api('/mind/import', undefined, fd).then(function (j) {
      try { sessionStorage.setItem('mind.msg', j.how === 'into' ? '파일 내용을 이 보드에 반영했습니다.' : j.how === 'conflict' ? '내려받은 뒤 인트라넷 보드도 바뀌어서, 덮어쓰지 않고 새 보드(로컬 작업본)로 열었습니다.' : '파일을 새 보드로 열었습니다.'); } catch (x) {}
      if (String(j.id) === String(MD.bid)) location.reload(); else location.href = j.url;
    }).catch(function (x) { MD.toast(x.message); });
  }
  function renderPeers() {
    var ps = MD.peers || [], me = MD.me;
    $('#mdPeers').innerHTML = '<span class="pav me" style="--c:' + me.color + '" title="나 (' + esc(me.name) + ')">' + avatar(me.id, 28) + '</span>' +
      ps.map(function (p) { return '<button class="pav" style="--c:' + p.color + '" data-peer="' + p.id + '" title="' + esc(p.name) + (p.edit ? ' · 고치는 중' : '') + ' — 눌러서 그 사람 화면으로">' + (p.av ? '<img class="av" src="' + esc(p.av) + '" style="width:28px;height:28px" alt="">' : '<span class="av" style="width:28px;height:28px">' + esc(p.name.slice(-2)) + '</span>') + '</button>'; }).join('');
  }

  // ------------------------------------------------------------------ 클릭 (버튼)
  function act(a, b, e) {
    if (MD.host && MD.host.act && MD.host.act(a, b, e)) return;   // v18.20 단독 실행판(Windows · 아이패드)이 메뉴 · 파일 동작을 대신함
    var ids = selItems();
    if (a === 'undo') return MD.undo(); if (a === 'redo') return MD.redo();
    if (a === 'zoomIn') return MD.zoomAt(MD.view.z * 1.25); if (a === 'zoomOut') return MD.zoomAt(MD.view.z / 1.25);
    if (a === 'zoomFit') return MD.fit();
    if (a === 'help') return openHelp();
    if (a === 'share') return openShare();
    if (a === 'tplOpen') return openTemplates(true);
    if (a === 'modalClose') return closeModal();
    if (a === 'comments') { var p = $('#mdPanel'); if (!p.hidden && !MD.openThread) { p.hidden = true; return; } return openPanel(null); }
    if (a === 'panelClose') { $('#mdPanel').hidden = true; MD.openThread = null; MD.paintOv(); return; }
    if (a === 'threadBack') { MD.openThread = null; renderPanel(); MD.paintOv(); return; }
    if (a === 'comPost') return postComment();
    if (a === 'comCancel') return closePop();
    if (a === 'reply' || a === 'resolve') {
      var tid = MD.openThread, body = a === 'reply' ? { thread: tid, body: ($('#mdReply').value || '').trim() } : { id: tid, resolved: !MD.comments[tid].resolved };
      if (a === 'reply' && !body.body) return;
      return MD.api('/mind/api/' + MD.bid + '/comment', body).then(function () { MD.sync(); setTimeout(renderPanel, 350); if (a === 'resolve') MD.toast(body.resolved ? '해결로 표시했습니다.' : '다시 열었습니다.'); }).catch(function (x) { MD.toast(x.message); });
    }
    if (a === 'comment') { var bb = MD.bounds(ids); if (!bb || !MD.canComment()) return; MD.pendingPin = ids.length === 1 && MD.items[ids[0]].t !== 'line' ? MD.commentPos({ item: ids[0] }) : { x: bb.x + bb.w, y: bb.y }; MD.pendingPin.item = ids.length === 1 ? ids[0] : ''; MD.paintOv(); return openComposer(); }
    if (a === 'dup') return duplicate(ids);
    if (a === 'del') return MD.removeIds(ids);
    if (a === 'front' || a === 'back') { var z = a === 'front' ? MD.maxZ() + 1 : MD.minZ() - 1; MD.patch(ids, function (n) { n.z = a === 'front' ? z++ : z--; }); return repaint(); }
    if (a === 'lineLabel') return editLabel(ids[0]);
    if (a === 'group') { var gid = 'g' + MD.uid(), gi = ids.filter(function (k) { var o = MD.items[k]; return o.t !== 'timer' && !(o.t === 'mind' && o.p); }); if (gi.length < 2) return MD.toast('두 개 이상 골라 주세요.'); MD.patch(gi, function (n) { n.g = gid; }); MD.toast(gi.length + '개를 그룹으로 묶었습니다.'); return repaint(); }
    if (a === 'ungroup') { var ug = ids.filter(function (k) { return MD.items[k].g; }); MD.patch(ug, function (n) { delete n.g; }); MD.toast('그룹을 풀었습니다.'); return repaint(); }
    if (a === 'backdrop') return addBackdrop(ids);
    if (a === 'vlinkAdd') { var vu = (($('#mdVurl') || {}).value || '').trim(); if (!vparse(vu)) { var ve = $('#mdVerr'); if (ve) ve.textContent = 'YouTube · Vimeo · 영상 파일(mp4 · webm, https) 주소만 넣을 수 있습니다.'; return; } closeModal(); videoLink(vu); return; }
    if (a === 'ffSet') return setFont(ids, (($('#mdFfIn') || {}).value || ''));
    if (a === 'ffLocal') { try { window.queryLocalFonts().then(function (L) { var st = {}; L.forEach(function (f) { st[f.family] = 1; }); MD.localFonts = Object.keys(st).sort(); renderCtx(); MD.toast(MD.localFonts.length + '개 글꼴을 불러왔습니다.'); }).catch(function () { MD.toast('글꼴 목록을 읽지 못했습니다 (브라우저 권한).'); }); } catch (x) {} return; }
    if (a === 'imgCopy') { var io = MD.items[ids[0]]; if (!io || io.t !== 'image') return; prefetchImg(io.src); try { document.execCommand('copy'); } catch (x) {} return; }
    if (a === 'ink') { if (ids.length === 1) inkStart(ids[0]); return; }
    if (a === 'search') return openSearch();
    if (a === 'searchClose') return closeSearch();
    if (a === 'keys') { closeMenus(); return openKeys(); }
    if (a === 'appSettings') { closeMenus(); var na = nativeApp(); if (na) na.postMessage({ cmd: 'settings' }); return; }
    if (a === 'keysReset') { try { localStorage.removeItem('bboard.keys'); } catch (x) {} loadKeys(); renderTools(); MD.toast('단축키를 모두 기본값으로 돌렸습니다.'); return openKeys(); }
    if (a === 'linkSet' || a === 'linkDel') {
      var lv = a === 'linkDel' ? '' : (($('#mdLinkIn') || {}).value || '').trim();
      if (lv && !looksLink(lv)) return MD.toast('인터넷 주소(https://…)나 네트워크·폴더 경로(\\\\서버\\폴더, X:\\…)를 넣어 주세요.');
      if (lv && /^www\./i.test(lv)) lv = 'https://' + lv;
      MD.patch([ids[0]], function (n) { if (lv) n.link = lv; else delete n.link; }); $$('.md-ctx .cpop.open').forEach(function (x) { x.classList.remove('open'); });
      MD.toast(lv ? '링크를 걸었습니다 — 🔗 를 누르면 열립니다.' : '링크를 지웠습니다.'); return repaint();
    }
    if (a === 'linkOpen') return openLink((MD.items[ids[0]] || {}).link);
    if (a === 'mindChild') { var nid = MD.addMindChild(ids[0], ''); if (nid) { var po = MD.items[ids[0]]; if (po.c) MD.patch([ids[0]], function (n) { n.c = false; }); MD.sel = new Set([nid]); MD.paint(); startEdit(nid, true); } return; }
    if (a === 'mindSib') { var sid = MD.addMindSibling(ids[0], ''); if (sid) { MD.sel = new Set([sid]); MD.paint(); startEdit(sid, true); } return; }
    if (a === 'copyLink') { var l = $('#mdLink'); l.select(); try { navigator.clipboard.writeText(l.value); } catch (x) { document.execCommand('copy'); } return MD.toast('링크를 복사했습니다.'); }
    if (a === 'invite') {
      var add = $$('#mdUlist input:checked').map(function (x) { return +x.value; }); if (!add.length) return MD.toast('초대할 사람을 고르세요.');
      return MD.api('/mind/api/' + MD.bid + '/members', { add: add, role: $('#mdRole').value, msg: $('#mdInvMsg').value }).then(function (j) { MD.meta = j.meta; MD.emit('meta'); openShare(); MD.toast(j.invited + '명 초대했습니다' + (j.sent ? ' · 메시지 ' + j.sent + '통' : '')); }).catch(function (x) { MD.toast(x.message); });
    }
    if (a === 'menu') {
      var own = MD.role === 'owner';
      var mh = ('<div class="menu">' + (MD.canEdit() ? '<button data-act="rename">이름 바꾸기</button>' : '') + '<button data-act="zoomFit">모두 보기</button><button data-act="toggleRes">' + (MD.showResolved ? '해결된 댓글 숨기기' : '해결된 댓글 보기') + '</button>' +
        '<hr><button data-act="bgPick">바탕 색…</button><button data-act="navToggle">' + (navOn() ? '✓ ' : '　') + '네비게이터 (오른쪽 아래 미니맵)</button><button data-act="flowToggle">' + (MD.flowOn() ? '✓ ' : '　') + '흐르는 점선 움직이기</button><button data-act="alignToggle">' + (alignOn() ? '✓ ' : '　') + '연결한 항목 가운데 맞추기</button><button data-act="snapToggle">' + (snapOn() ? '✓ ' : '　') + '그리드에 붙이기 (옮길 때 약하게)</button><button data-act="gridMode" data-v="dots">' + (gridMode() === 'dots' ? '✓ ' : '　') + '바닥: 점</button><button data-act="gridMode" data-v="lines">' + (gridMode() === 'lines' ? '✓ ' : '　') + '바닥: 격자</button><button data-act="gridMode" data-v="none">' + (gridMode() === 'none' ? '✓ ' : '　') + '바닥: 무늬 없음</button>' +
        (nativeApp() ? '<hr><button data-act="appSettings">아이패드 앱 설정 (서버 주소)</button>' : '') + '<hr><button data-act="keys">단축키 설정…</button><button data-act="search">찾기 (' + esc(keyLabel('search') || '') + ')</button>' +
        '<hr><button data-act="exportBB">파일로 저장 (.bboard · 로컬 · 아이패드에서 열기)</button><button data-act="openBB">파일 열기 (.bboard)…</button>' + (MD.canEdit() ? '<button data-act="intoBB">파일 내용으로 이 보드 바꾸기…</button>' : '') +   // v18.19 단독 실행 B-Board 와 같은 파일
        '<hr><button data-act="copyBoard">사본 만들기</button><button data-act="exportJson">JSON 내보내기 (백업)</button>' + (MD.canEdit() ? '<button data-act="importJson">JSON 가져오기</button>' : '') +
        '<hr><a href="/mind/">보드 목록</a>' + (own ? '<button class="danger" data-act="delBoard">보드 지우기</button>' : '') + '</div>');
      if (MD.host && MD.host.menu) mh = MD.host.menu(mh);   // v18.20 단독 실행판: 파일 메뉴로 바꿈
      return popAt(b, mh);
    }
    if (a === 'timer') {
      if (!MD.canEdit()) return MD.toast('타이머는 편집 권한이 있는 사람만 정할 수 있습니다.');
      return popAt(b, '<div class="menu tmenu"><b>타이머 — 모든 참여자에게 보입니다</b><div>' + [1, 3, 5, 10, 15, 30].map(function (m) { return '<button data-tm="m' + m + '">' + m + '분</button>'; }).join('') +
        '<span class="tcus" title="직접 정하기 (분 · 초)"><input id="mdTmM" type="number" min="0" max="999" placeholder="분" inputmode="numeric">:<input id="mdTmS" type="number" min="0" max="59" placeholder="초" inputmode="numeric"><button data-tm="custom">시작</button></span>' +   // v18.14 원하는 시간
        '</div><button data-tm="stop">타이머 끄기</button></div>');
    }
    if (a === 'rename') { closeMenus(); var t = $('#mdTitle'); t.focus(); t.select(); return; }
    if (a === 'alignToggle') { try { localStorage.setItem('mind.alignLink', alignOn() ? '0' : '1'); } catch (x) {} closeMenus(); return MD.toast(alignOn() ? '연결하면 서로 가운데로 맞춥니다 (옮길 때도 가운데에 붙음 · Ctrl 누르면 안 붙음).' : '연결한 항목 가운데 맞추기를 껐습니다.'); }
    if (a === 'bgPick') {   // v18.18 보드 바탕 색 (보드마다 저장, 모두에게 같게)
      if (!MD.canEdit()) return MD.toast('편집 권한이 있어야 바꿀 수 있습니다.');
      var BG = [['#1B1B1B', '기본 (어두운 회색)'], ['#141823', '남색'], ['#0E0E10', '검정'], ['#2B2F36', '진회색'], ['#F2F2F4', '밝은 회색'], ['#FFFFFF', '흰색'], ['#EEF1E4', '연두 회색'], ['#E9EEF6', '하늘 회색']];
      return popAt(b, '<div class="menu bgmenu"><b>바탕 색</b><div>' + BG.map(function (x) { return '<button class="bgsw' + (MD.bgColor().toUpperCase() === x[0] ? ' on' : '') + '" data-bg="' + x[0] + '" title="' + x[1] + '" style="background:' + x[0] + '"></button>'; }).join('') + '</div><label class="ccol">직접 고르기 <input type="color" id="mdBgIn" value="' + MD.bgColor() + '"></label></div>');
    }
    if (a === 'navToggle') { try { localStorage.setItem('mind.nav', navOn() ? '0' : '1'); } catch (x) {} closeMenus(); navShow(); return; }
    if (a === 'flowToggle') { try { localStorage.setItem('mind.flow', MD.flowOn() ? '0' : '1'); } catch (x) {} closeMenus(); repaint(); return MD.toast(MD.flowOn() ? '흐르는 점선이 움직입니다.' : '흐르는 점선을 멈췄습니다 (이 PC 에서만, 느린 PC 용).'); }   // v18.14
    if (a === 'snapToggle') { try { localStorage.setItem('mind.snap', snapOn() ? '0' : '1'); } catch (x) {} closeMenus(); return MD.toast(snapOn() ? '그리드에 붙이기를 켰습니다 (Ctrl 누르고 옮기면 안 붙음).' : '그리드에 붙이기를 껐습니다.'); }
    if (a === 'gridMode') { try { localStorage.setItem('mind.grid', b.dataset.v); } catch (x) {} applyGrid(); closeMenus(); return; }
    if (a === 'toggleRes') { MD.showResolved = !MD.showResolved; closeMenus(); renderPanel(); MD.paintOv(); return; }
    if (a === 'exportJson') { closeMenus(); return exportJson(); }
    if (a === 'importJson') { closeMenus(); return $('#mdJson').click(); }
    if (a === 'openBB') { closeMenus(); bbMode = 'auto'; return $('#mdBB').click(); }   // v18.19
    if (a === 'intoBB') { closeMenus(); if (!confirm('고른 .bboard 파일 내용으로 이 보드를 바꿀까요?\n지금 보드의 항목은 파일 내용으로 바뀝니다 (댓글 · 참여자는 그대로).')) return; bbMode = 'into'; return $('#mdBB').click(); }
    if (a === 'exportBB') { closeMenus(); MD.flush(); MD.toast('파일을 만드는 중…'); setTimeout(function () { location.href = '/mind/' + MD.bid + '/export.bboard'; }, 400); return; }
    if (a === 'copyBoard') { closeMenus(); MD.flush(); return MD.api('/mind/' + MD.bid + '/copy', {}).then(function (j) { location.href = j.url; }).catch(function (x) { MD.toast(x.message); }); }
    if (a === 'delBoard') { closeMenus(); if (!confirm('이 보드를 지울까요? 모든 참여자가 더 이상 볼 수 없습니다.')) return; return MD.api('/mind/' + MD.bid + '/delete', {}).then(function () { location.href = '/mind/'; }); }
  }

  // v18.6 링크: 인터넷 주소는 새 탭, 네트워크·폴더 경로는 BIRDHAND 메신저 알림 프로그램으로 탐색기 열기 (없으면 경로 복사)
  function looksLink(t) { t = String(t || '').trim(); return !!t && !/\s/.test(t.replace(/^\\\\[^\\]+\\.*$/, 'x').replace(/^[A-Za-z]:\\.*$/, 'x')) && /^(https?:\/\/\S+|www\.\S+|mailto:\S+|\\\\[^\\\/]+[\\\/].*|[A-Za-z]:[\\\/].*|file:\/\/\S+)$/i.test(t); }
  MD.looksLink = looksLink;
  function copyText(t) { var na = nativeApp(); if (na) { na.postMessage({ cmd: 'copyText', text: String(t) }); return; } var fb = function () { var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (x) {} ta.remove(); }; try { if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(t).catch(fb); return; } } catch (x) {} fb(); }
  function openLink(u) {
    if (!u) return;
    if (/^(https?:|mailto:)/i.test(u) || /^\/[^\/]/.test(u)) { window.open(u, '_blank', 'noopener'); return; }
    var p = u.replace(/^file:\/\/\/?/i, '');
    if (/^[^\\\/:]+\//.test(p) && !/^[A-Za-z]:/.test(p)) p = '//' + p;          // file://서버/공유 → \\서버\공유
    p = p.replace(/\//g, '\\');
    fetch('/chat/api/tray/state', { credentials: 'same-origin', headers: { 'X-Requested-With': 'fetch' } }).then(function (r) { return r.json(); }).catch(function () { return {}; }).then(function (j) {
      if (j && j.tray) { location.href = 'birdhand://open?p=' + encodeURIComponent(p); MD.toast('탐색기에서 엽니다: ' + p); }
      else { copyText(p); MD.toast('경로를 복사했습니다 — 탐색기 주소창에 붙여 넣으세요. (BIRDHAND 메신저 알림 프로그램을 켜 두면 바로 열립니다)'); }
    });
  }
  MD.openLink = openLink;
  // v18.6 묶음 배경: 고른 것 밑에 둥근 배경 판 (프레임 bd) — 옮기면 안의 것도 같이 옮겨짐
  function addBackdrop(ids) {
    ids = ids.filter(function (k) { return MD.items[k] && MD.items[k].t !== 'timer'; });
    var bb = MD.bounds(ids); if (!bb) return;
    var pad = 24, fz = 0, selF = [];
    Object.keys(MD.items).forEach(function (k) { var o = MD.items[k]; if (o.t !== 'frame') return; if (ids.indexOf(k) >= 0) selF.push(o.z || 0); else fz = Math.max(fz, o.z || 0); });
    var id = MD.uid(), z = selF.length ? Math.min.apply(null, selF) - 1 : fz + 1;
    MD.put(id, { t: 'frame', x: Math.round(bb.x - pad), y: Math.round(bb.y - pad), w: Math.round(bb.w + pad * 2), h: Math.round(bb.h + pad * 2), title: '프레임', fill: '#FFFFFF', op: 0.7, z: z });   // v18.12 배경 = 프레임 (이름은 두 번 눌러 고치기, 지우면 숨김)
    MD.sel = new Set([id]); MD.emit('sel'); repaint();
    MD.toast('프레임으로 묶었습니다 — 이름은 두 번 눌러 고치고, 도구줄에서 색 · 투명도를 고르세요.');
  }
  // v18.7 링크 카드: 붙여넣기·끌어 놓기한 주소 → 제목·설명·대표 이미지(유튜브 미리보기)를 서버에서 받아 채움
  function linkCard(url, at) {
    var yt = /(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/.exec(url), w = 320, h = yt ? 300 : 120;
    var q = placeAt(at || viewCenter(), w, h), host = (/^https?:\/\/([^\/?#]+)/i.exec(url) || [0, ''])[1].replace(/^www\./, '');
    var d = { t: 'card', k: 'link', url: url, link: url, title: '', site: yt ? 'YouTube' : host, x: q.x, y: q.y, w: w, h: h };
    if (yt) { d.yt = yt[1]; d.img = 'https://i.ytimg.com/vi/' + yt[1] + '/hqdefault.jpg'; }
    var id = newItem(d);
    MD.api('/mind/api/' + MD.bid + '/unfurl?u=' + encodeURIComponent(url)).then(function (j) {
      if (!MD.items[id]) return;
      MD.patch([id], function (n) { if (j.title) n.title = j.title; if (j.desc) n.desc = j.desc; if (j.image) n.img = j.image; if (j.site) n.site = j.site; if (j.yt) n.yt = j.yt; n.h = n.img ? 300 : (n.desc ? 150 : 120); }, { noUndo: true });
    }).catch(function () {});
    return id;
  }
  MD.linkCard = linkCard;
  // ------------------------------------------------------------------ v18.9 영상 링크 (BIRDHEAD 1.6.0 방식: YouTube · Vimeo · 영상 파일 주소 → 썸네일 카드 · ▶ 재생 창)
  function vparse(u) {
    var e; try { e = new URL(String(u || '').trim()); } catch (x) { return null; }
    if (e.protocol !== 'https:' && e.protocol !== 'http:') return null;
    var h = e.hostname.replace(/^(www|m|music)\./, '').toLowerCase(), url = e.toString().replace(/^http:/, 'https:');
    var ok = function (i) { return i && /^[A-Za-z0-9_-]{6,20}$/.test(i) ? { pv: 'youtube', id: i, url: url } : null; };
    if (h === 'youtu.be') return ok(e.pathname.slice(1).split('/')[0]);
    if (h === 'youtube.com' || h === 'youtube-nocookie.com') { if (e.pathname === '/watch') return ok(e.searchParams.get('v')); var m = /^\/(embed|shorts|live|v)\/([^/?#]+)/.exec(e.pathname); return m ? ok(m[2]) : null; }
    if (h === 'vimeo.com' || h === 'player.vimeo.com') { var m2 = /(?:^|\/)(\d{6,12})(?:$|[/?#])/.exec(e.pathname); return m2 ? { pv: 'vimeo', id: m2[1], url: url } : null; }
    return /\.(mp4|webm|ogv|ogg|m4v|mov)$/i.test(e.pathname) ? { pv: 'file', id: '', url: url } : null;
  }
  MD.vparse = vparse;
  function videoLink(url, at) {
    var v = vparse(url); if (!v) return null;
    if (!MD.canEdit()) { MD.toast('편집 권한이 없습니다.'); return null; }
    var q = placeAt(at || viewCenter(), 480, 304);
    if (v.pv === 'file') return newItem({ t: 'video', src: v.url, name: decodeURIComponent((v.url.split('/').pop() || '영상').split('?')[0]), x: q.x, y: q.y, w: 480, h: 304 });
    var d = { t: 'video', pv: v.pv, vid: v.id, src: v.url, link: v.url, name: '', x: q.x, y: q.y, w: 480, h: 304 };
    if (v.pv === 'youtube') d.poster = 'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg';
    var id = newItem(d);
    MD.api('/mind/api/' + MD.bid + '/vmeta?u=' + encodeURIComponent(url)).then(function (j) {
      if (!MD.items[id]) return;
      MD.patch([id], function (n) { if (j.title) n.name = j.title; if (j.thumb) n.poster = j.thumb; }, { noUndo: true });
    }).catch(function () {});
    return id;
  }
  MD.videoLink = videoLink;
  function embedUrl(o) { return o.pv === 'youtube' ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(o.vid) + '?autoplay=1&rel=0' : o.pv === 'vimeo' ? 'https://player.vimeo.com/video/' + encodeURIComponent(o.vid) + '?autoplay=1' : o.src; }
  function openPlayer(o) {
    closePlayer(); if (!o) return;
    var el = document.createElement('div'); el.className = 'md-player'; el.id = 'mdPlayer';
    el.innerHTML = '<div class="pbox">' + (o.pv === 'youtube' || o.pv === 'vimeo' ? '<iframe src="' + esc(embedUrl(o)) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>' : '<video src="' + esc(o.src) + '" controls autoplay playsinline></video>') +
      '</div><div class="pbar"><b>' + esc(o.name || '') + '</b><a href="' + esc(o.src) + '" target="_blank" rel="noopener">브라우저에서 열기</a><button data-pclose>닫기 (Esc)</button></div>';
    document.body.appendChild(el);
    el.addEventListener('mousedown', function (e) { if (e.target === el) closePlayer(); });
  }
  function closePlayer() { var p = $('#mdPlayer'); if (p) p.remove(); }
  MD.openPlayer = openPlayer;
  function openVlink() {
    if (!MD.canEdit()) return MD.toast('편집 권한이 없습니다.');
    modal('<div class="mbox"><div class="mh"><b>영상 링크 추가</b><button class="md-ib" data-act="modalClose">✕</button></div><p class="meta" style="margin:0 0 10px">YouTube · Vimeo 주소나 mp4 · webm 파일 주소(https)를 넣으세요. 썸네일과 제목이 카드로 들어가고 ▶ 를 누르면 재생 창에서 재생됩니다 (Esc 로 닫기). 주소를 복사해 보드에서 Ctrl+V 해도 됩니다.</p>' +
      '<div class="mrow"><input id="mdVurl" placeholder="https://www.youtube.com/watch?v=…" spellcheck="false" style="flex:1"><button class="md-btn pri" data-act="vlinkAdd">추가</button></div><p id="mdVerr" class="meta" style="color:#c4320a;margin:6px 0 0"></p></div>');
    var i = $('#mdVurl'); i.focus();
    i.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) act('vlinkAdd'); if (e.key === 'Escape') closeModal(); });
  }

  // ------------------------------------------------------------------ v18.9 문서 미리보기 (pdf.js 로 PDF 첫 쪽 → 썸네일, 누르면 미리보기 창)
  var pdfjsP = null, pvBusy = {};
  function pdfjs() {
    if (!pdfjsP) pdfjsP = import((B.vendor || '/mind/vendor/') + 'pdf.min.js').then(function (m) { var L = m.GlobalWorkerOptions ? m : (m.default || window.pdfjsLib); L.GlobalWorkerOptions.workerSrc = (B.vendor || '/mind/vendor/') + 'pdf.worker.min.js'; return L; });
    return pdfjsP;
  }
  function makePdfThumb(id, url) {
    if (pvBusy[id] || !MD.canEdit()) return; pvBusy[id] = 1;
    pdfjs().then(function (L) { return L.getDocument({ url: url, withCredentials: true }).promise; }).then(function (doc) { return doc.getPage(1); }).then(function (pg) {
      var v0 = pg.getViewport({ scale: 1 }), k = Math.min(2, 720 / Math.max(v0.width, v0.height)), vp = pg.getViewport({ scale: k });
      var c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      return pg.render({ canvasContext: g, viewport: vp }).promise.then(function () { return new Promise(function (res) { c.toBlob(res, 'image/jpeg', 0.85); }); });
    }).then(function (b) {
      if (!b) throw new Error('no image');
      var fd = new FormData(); fd.append('file', b, 'preview.jpg');
      return MD.api('/mind/api/' + MD.bid + '/upload', undefined, fd);
    }).then(function (j) {
      if (!MD.items[id] || MD.items[id].pv) return;
      MD.patch([id], function (n) { n.pv = j.url; delete n.pdfing; if ((n.h || 0) < 150) { n.h = 300; n.w = Math.max(n.w || 280, 240); } }, { noUndo: true });
    }).catch(function (e) { pvBusy[id] = 2; if (window.console) console.warn('PDF 미리보기 실패', e); });
  }
  MD.makePdfThumb = makePdfThumb;
  var scanT = 0;
  // v18.18 바탕 색 저장 (특수 항목 bgcfg — 타이머처럼 선택 · 내보내기에서 빠짐)
  function setBg(c) { if (!/^#[0-9a-fA-F]{6}$/.test(c)) return; MD.put('bgcfg', { t: 'timer', bg: c.toUpperCase(), x: -99999, y: -99999, w: 1, h: 1 }, { noUndo: true }); repaint(); }
  // v18.18 네비게이터 (3ds Max Slate 처럼 오른쪽 아래 미니맵 — 누르거나 끌면 그 자리로, 두 번 누르면 전체)
  function navOn() { try { return localStorage.getItem('mind.nav') !== '0'; } catch (x) { return true; } }
  var navEl = null, navCv = null, navRaf = 0, navMap = null;
  function navShow() { if (!navEl) return; navEl.hidden = !navOn(); MD.navDirty(); }
  MD.navDirty = function () { if (!navEl || navEl.hidden || navRaf) return; navRaf = requestAnimationFrame(function () { navRaf = 0; navDraw(); }); };
  function navDraw() {
    var W = navCv.clientWidth, H = navCv.clientHeight, dpr = window.devicePixelRatio || 1; if (!W || !H) return;
    if (navCv.width !== W * dpr) { navCv.width = W * dpr; navCv.height = H * dpr; }
    var g = navCv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    var ids = Object.keys(MD.items).filter(function (k) { var t = MD.items[k].t; return t !== 'timer' && t !== 'line' && t !== 'pen'; }), r = MD.stageRect || stage.getBoundingClientRect();
    var vw = { x: -MD.view.x / MD.view.z, y: -MD.view.y / MD.view.z, w: r.width / MD.view.z, h: r.height / MD.view.z }, b = MD.bounds(ids) || vw;
    var x1 = Math.min(b.x, vw.x), y1 = Math.min(b.y, vw.y), x2 = Math.max(b.x + b.w, vw.x + vw.w), y2 = Math.max(b.y + b.h, vw.y + vw.h), pad = 6;
    var k = Math.min((W - pad * 2) / Math.max(1, x2 - x1), (H - pad * 2) / Math.max(1, y2 - y1)), ox = pad + ((W - pad * 2) - (x2 - x1) * k) / 2 - x1 * k, oy = pad + ((H - pad * 2) - (y2 - y1) * k) / 2 - y1 * k;
    navMap = { k: k, ox: ox, oy: oy };
    ids.sort(function (a, c) { return (MD.items[a].t === 'frame' ? 0 : 1) - (MD.items[c].t === 'frame' ? 0 : 1); }).forEach(function (id) {
      var o = MD.items[id], q = MD.box(id); if (!q) return;
      g.fillStyle = o.t === 'sticky' ? (o.color || '#FFF9B1') : o.t === 'frame' ? (o.fill || '#FFFFFF') : o.t === 'image' || o.t === 'video' ? '#6E7A90' : o.t === 'shape' ? (o.fill && o.fill !== 'transparent' ? o.fill : '#9aa') : '#C8CAD3';
      g.globalAlpha = o.t === 'frame' ? 0.35 : 0.9; g.fillRect(ox + q.x * k, oy + q.y * k, Math.max(1, q.w * k), Math.max(1, q.h * k));
    });
    g.globalAlpha = 1; g.strokeStyle = '#E0161B'; g.lineWidth = 1.5; g.strokeRect(ox + vw.x * k, oy + vw.y * k, vw.w * k, vw.h * k);
  }
  function navInit() {
    navEl = document.createElement('div'); navEl.className = 'md-nav'; navEl.id = 'mdNav';
    navEl.innerHTML = '<div class="nh"><b>Navigator</b><button data-act="fitAll" title="보드 전체 보기 (A)">전체</button><button data-act="navToggle" title="숨기기">–</button></div><canvas></canvas>';
    $('#mdApp').appendChild(navEl); navCv = navEl.querySelector('canvas');
    var go = function (e) { if (!navMap) return; var q = navCv.getBoundingClientRect(); MD.centerOn((e.clientX - q.left - navMap.ox) / navMap.k, (e.clientY - q.top - navMap.oy) / navMap.k); };
    var dn = false;
    navCv.addEventListener('pointerdown', function (e) { dn = true; navCv.setPointerCapture(e.pointerId); go(e); e.preventDefault(); });
    navCv.addEventListener('pointermove', function (e) { if (dn) go(e); });
    navCv.addEventListener('pointerup', function () { dn = false; });
    navCv.addEventListener('dblclick', function () { MD.fit(); });
    navEl.addEventListener('wheel', function (e) { e.preventDefault(); MD.zoomAt(MD.view.z * (e.deltaY < 0 ? 1.15 : 0.87)); }, { passive: false });
    window.addEventListener('resize', MD.navDirty);
    navShow();
  }
  // v18.18 큰 이미지는 작은 미리보기(긴 변 1024, webp)를 만들어 둠 — 화면에 작게 보일 때 그것만 그림 (원본은 그대로)
  var pvImgBusy = {};
  function makeImgPreview(id) {
    var o = MD.items[id]; if (!o || o.pv || pvImgBusy[o.src]) return; pvImgBusy[o.src] = 1;
    var im = new Image(); im.onload = function () {
      var L = Math.max(im.naturalWidth, im.naturalHeight); if (L <= 1400) return;
      var k = 1024 / L, c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      c.toBlob(function (bl) {
        if (!bl) return; var fd = new FormData(); fd.append('file', bl, bl.type === 'image/webp' ? 'pv.webp' : 'pv.jpg');
        MD.api('/mind/api/' + MD.bid + '/upload', undefined, fd).then(function (j) { var cur = MD.items[id]; if (cur && cur.src === o.src && !cur.pv) MD.patch([id], function (n) { n.pv = j.url; }, { noUndo: true }); }).catch(function () {});
      }, 'image/webp', 0.85);
    }; im.src = o.src;
  }
  function scanPreviews() {
    clearTimeout(scanT);
    scanT = setTimeout(function () {
      if (!MD.canEdit()) return;
      Object.keys(MD.items).forEach(function (k) { var o = MD.items[k]; if (o.t === 'image' && !o.pv && o.src && !pvImgBusy[o.src]) makeImgPreview(k); if (o.t === 'file' && !o.pv && !pvBusy[k] && (String(o.ext).toLowerCase() === 'pdf' || o.pdf)) makePdfThumb(k, o.pdf || o.src); });
    }, 1200);
  }
  function openDoc(o) {
    closeDoc(); if (!o) return;
    var ext = String(o.ext || '').toLowerCase(), view = o.pdf || (ext === 'pdf' ? o.src : ''), body;
    if (view) body = '<iframe src="' + esc(view) + '#view=FitH"></iframe>';
    else if (/^(txt|csv)$/.test(ext)) body = '<pre id="mdDocTxt">불러오는 중…</pre>';
    else if (o.pv) body = '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;height:100%;width:100%"><img src="' + esc(o.pv) + '" alt=""><div class="meta">파일 안에 저장된 미리보기 그림입니다 — 전체 내용은 [받기] 로 확인하세요.</div></div>';
    else body = '<div class="dnote"><b>' + esc(ext.toUpperCase()) + '</b> 파일은 미리보기를 만들 수 없습니다.<br>' + (o.pdfing ? '서버에서 미리보기를 만드는 중입니다. 잠시 뒤 다시 눌러 보세요.' : /^(pptx?|docx?|xlsx?|hwpx?|odt|odp|ods|rtf)$/.test(ext) ? '관리자가 B-Board 목록 › 서버 도구에서 LibreOffice 위치를 지정하면 PPT · Word · Excel · 한글 문서도 미리 볼 수 있습니다 (지정한 뒤 새로 올린 파일부터).' : '[받기] 로 내려받아 확인하세요.') + '</div>';
    var el = document.createElement('div'); el.className = 'md-doc'; el.id = 'mdDoc';
    el.innerHTML = '<div class="dbox"><div class="dh"><b>' + esc(o.name || '파일') + '</b>' + (view ? '<a href="' + esc(view) + '" target="_blank" rel="noopener">새 창으로 열기</a>' : '') + '<a href="' + esc(dlHref(o)) + '">받기</a><button data-dclose>닫기 (Esc)</button></div><div class="db">' + body + '</div></div>';
    document.body.appendChild(el);
    el.addEventListener('mousedown', function (e) { if (e.target === el) closeDoc(); });
    if (!view && /^(txt|csv)$/.test(ext)) fetch(o.src, { credentials: 'same-origin' }).then(function (r) { return r.arrayBuffer(); }).then(function (b) { var pe = $('#mdDocTxt'); if (pe) pe.textContent = decodeText(new Uint8Array(b.slice(0, 400000))); }).catch(function () {});
  }
  function closeDoc() { var d = $('#mdDoc'); if (d) d.remove(); }
  MD.openDoc = openDoc;

  // ------------------------------------------------------------------ v18.9 이미지 복사 (Ctrl+C → 다른 프로그램에 붙여넣기)
  var imgCache = {}, imgPub = {};
  function prefetchImg(src) {
    if (src && !imgPub[src]) { imgPub[src] = 'loading'; MD.api('/mind/api/' + MD.bid + '/purl?f=' + encodeURIComponent(src.split('/').pop())).then(function (j) { imgPub[src] = location.origin + j.url; }).catch(function () { delete imgPub[src]; }); }   // v18.15 문서 프로그램이 원본을 받아 갈 주소
    if (!src || imgCache[src]) return;
    imgCache[src] = 'loading';
    fetch(src, { credentials: 'same-origin' }).then(function (r) { return r.blob(); }).then(function (b) {
      if (b.size > 12 * 1024 * 1024) { delete imgCache[src]; return; }
      var fr = new FileReader(); fr.onload = function () { imgCache[src] = fr.result; }; fr.readAsDataURL(b);
    }).catch(function () { delete imgCache[src]; });
  }
  function toPng(src) {
    return new Promise(function (res, rej) {
      var im = new Image(); im.onload = function () { try { localStorage.setItem('mind.clipImg', JSON.stringify({ w: im.naturalWidth, h: im.naturalHeight, at: Date.now() })); } catch (x) {} var c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0); c.toBlob(function (b) { b ? res(b) : rej(new Error('png')); }, 'image/png'); };
      im.onerror = rej; im.src = src;
    });
  }
  function nativeApp() { try { return window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.bboard; } catch (x) { return null; } }   // v18.10 아이패드 앱(Xcode) 안
  MD.nativeApp = nativeApp;
  function copyImageAsync(src) {   // → Promise(true = 그림으로 복사됨) / false (이 주소에서는 브라우저가 막음)
    var na = nativeApp();
    if (na) { var du0 = imgCache[src]; var send = function (d) { na.postMessage({ cmd: 'copyImage', data: d }); }; if (du0 && du0 !== 'loading') send(du0); else fetch(src, { credentials: 'same-origin' }).then(function (r) { return r.blob(); }).then(function (b) { var fr = new FileReader(); fr.onload = function () { send(fr.result); }; fr.readAsDataURL(b); }); return Promise.resolve(true); }
    try {
      if (window.isSecureContext && navigator.clipboard && window.ClipboardItem) {
        var png = /\.png$/i.test(src) ? fetch(src, { credentials: 'same-origin' }).then(function (r) { return r.blob(); }).then(function (b) {   // v18.14 PNG 는 원본 파일 그대로
          return (window.createImageBitmap ? createImageBitmap(b).then(function (bm) { try { localStorage.setItem('mind.clipImg', JSON.stringify({ w: bm.width, h: bm.height, at: Date.now() })); } catch (x) {} }) : Promise.resolve()).then(function () { return new Blob([b], { type: 'image/png' }); });
        }) : toPng(src);
        var ci = { 'image/png': png }; if (imgPub[src] && imgPub[src] !== 'loading') ci['text/html'] = new Blob([imgHtml(src)], { type: 'text/html' });   // v18.15 문서 프로그램용 원본 주소도 같이
        return navigator.clipboard.write([new ClipboardItem(ci)]).then(function () { return true; }, function () { return false; });
      }
    } catch (x) {}
    return false;
  }
  // v18.16 http 주소에서는 브라우저가 그림(비트맵) 복사를 막음 → 이 PC 에서 한 번 실행할 설정 파일(관리자 권한 필요 없음)을 바로 받게
  function clipBat() {
    var A = location.origin, L = ['@echo off', 'REM B-Board image copy setup - run once on this PC (no admin needed)', 'REM Lets Chrome / Edge treat ' + A + ' as a secure address so Ctrl+C copies the picture itself.',
      'set ADDR=' + A,
      'reg add "HKCU\\SOFTWARE\\Policies\\Google\\Chrome\\OverrideSecurityRestrictionsOnInsecureOrigin" /v 98 /t REG_SZ /d "%ADDR%" /f >nul',
      'reg add "HKCU\\SOFTWARE\\Policies\\Microsoft\\Edge\\OverrideSecurityRestrictionsOnInsecureOrigin" /v 98 /t REG_SZ /d "%ADDR%" /f >nul',
      'net session >nul 2>&1 && (',
      '  reg add "HKLM\\SOFTWARE\\Policies\\Google\\Chrome\\OverrideSecurityRestrictionsOnInsecureOrigin" /v 98 /t REG_SZ /d "%ADDR%" /f >nul',
      '  reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge\\OverrideSecurityRestrictionsOnInsecureOrigin" /v 98 /t REG_SZ /d "%ADDR%" /f >nul',
      ')',
      'echo.', 'echo  Done: %ADDR%', 'echo  Close ALL Chrome / Edge windows (and the B-Board app), then open B-Board again.', 'echo  Check: chrome://policy  or  edge://policy', 'pause'];
    return L.join('\r\n') + '\r\n';
  }
  function clipSetup() {
    var u = URL.createObjectURL(new Blob([clipBat()], { type: 'application/octet-stream' }));
    modal('<div class="mbox"><div class="mh"><b>그림 복사 — 이 PC 에서 한 번만 설정</b><button class="md-ib" data-act="modalClose">✕</button></div>' +
      '<p style="margin:0 0 10px;line-height:1.6">사내 주소가 <b>http</b> 라서 브라우저가 그림을 클립보드에 넣지 못하게 막고 있습니다. 그래서 포토샵에는 붙지 않습니다.<br>' +
      '아래 파일을 받아 <b>두 번 눌러 실행</b>한 뒤, 크롬 · 엣지 창(B-Board 앱 포함)을 <b>모두 닫고 다시 열면</b> 그때부터 <b>Ctrl+C → Ctrl+V</b> 로 포토샵 · PPT · 워드 · 한글에 그림 그대로 붙습니다. (관리자 권한 필요 없음)</p>' +
      '<p style="margin:0 0 12px"><a class="md-btn pri" href="' + u + '" download="B-Board_그림복사_설정.bat">⤓ 설정 파일 받기 (B-Board_그림복사_설정.bat)</a></p>' +
      '<p class="meta" style="margin:0;line-height:1.6">지금도 PPT · 워드 · 한글은 Ctrl+V 로 붙을 수 있습니다(원본 주소로 받아 감). 설정 뒤 크롬 설정 화면에 "조직에서 관리" 라고 보이는 것은 이 설정 때문이며 정상입니다.<br>당장 필요하면: 그림 위에서 오른쪽 클릭 › [이미지 복사]</p></div>');
  }
  MD.clipSetup = clipSetup;
  function imgHtml(src) {   // v18.15 HTML 그림: 기한 붙은 원본 주소 우선 (큰 data: 주소는 PPT · 워드에서 잘려 붙던 원인 — 2MB 넘으면 쓰지 않음)
    var pu = imgPub[src], du = imgCache[src];
    var u = pu && pu !== 'loading' ? pu : du && du !== 'loading' && du.length < 2000000 ? du : location.origin + src;
    return '<img src="' + esc(u) + '" alt="">';
  }
  function imgCopied(r) {   // v18.12 결과 안내
    var bad = function () { clipSetup(); };   // v18.16 한 번만 설정하면 Ctrl+C 로 그림 그대로
    if (r && r.then) r.then(function (ok) { if (ok) MD.toast('이미지를 복사했습니다 — 포토샵 · 워드 · 한글 등에서 Ctrl+V'); else bad(); }); else bad();
  }
  function imgFileName(o) { var ext = ((o.src || '').match(/\.([a-z0-9]+)$/i) || [0, 'png'])[1]; var tt = (MD.meta && MD.meta.title || 'B-Board').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40); return (o.name ? String(o.name).replace(/\.[a-z0-9]+$/i, '') : tt + '_' + String(o.src || '').split('/').pop().slice(0, 8)) + '.' + ext; }

  // ------------------------------------------------------------------ v18.9 글꼴
  function setFont(ids, f) {
    f = String(f || '').trim().slice(0, 60);
    ids = ids.filter(function (k) { var o = MD.items[k]; return o && (/^(sticky|text|shape|mind)$/.test(o.t) || (o.t === 'card' && o.k !== 'link')); });
    if (!ids.length) return;
    MD.patch(ids, function (n) { if (f) n.ff = f; else delete n.ff; });
    try { localStorage.setItem('bboard.ff', f); } catch (x) {}
    repaint();   // v18.12 글꼴 메뉴도 열린 채로
  }

  // ------------------------------------------------------------------ v18.9 찾기 (Ctrl+F)
  var srRes = [], srIdx = 0;
  var TNAME = { sticky: '포스트잇', text: '글자', shape: '도형', mind: '마인드맵', frame: '프레임', card: '카드', video: '영상', file: '파일', line: '연결선', image: '이미지' };
  function itemText(o) { return [o.text, o.title, o.desc, o.name, o.label, o.url].filter(Boolean).join(' '); }
  function openSearch() {
    var s = $('#mdSearch');
    if (!s) {
      s = document.createElement('div'); s.id = 'mdSearch'; s.className = 'md-search';
      s.innerHTML = '<div class="sr"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#77778a" stroke-width="2"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg><input id="mdSq" placeholder="보드에서 찾기 — 글자 · 제목 · 파일 이름" spellcheck="false"><span class="sn" id="mdSn"></span><button class="md-ib" data-act="searchClose" title="닫기 (Esc)">✕</button></div><div class="sl" id="mdSl"></div>';
      $('#mdApp').appendChild(s);
      var q = $('#mdSq');
      q.addEventListener('input', doSearch);
      q.addEventListener('keydown', function (e) {
        e.stopPropagation(); if (e.isComposing) return;
        if (e.key === 'Escape') { e.preventDefault(); closeSearch(); }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (srRes.length) { srIdx = (srIdx + (e.key === 'ArrowDown' ? 1 : -1) + srRes.length) % srRes.length; drawSearch(); } }
        else if (e.key === 'Enter') { e.preventDefault(); goSearch(srIdx); }
      });
    }
    s.hidden = false; var q2 = $('#mdSq'); q2.focus(); q2.select(); doSearch();
  }
  function doSearch() {
    var q = ($('#mdSq').value || '').trim().toLowerCase();
    srRes = q ? Object.keys(MD.items).filter(function (k) { var o = MD.items[k]; return o.t !== 'timer' && itemText(o).toLowerCase().indexOf(q) >= 0; }) : [];
    srRes.sort(function (a, b) { var A = MD.box(a) || { y: 0, x: 0 }, Bb = MD.box(b) || { y: 0, x: 0 }; return (A.y - Bb.y) || (A.x - Bb.x); });
    srIdx = 0; drawSearch();
  }
  function drawSearch() {
    var q = ($('#mdSq').value || '').trim();
    $('#mdSn').textContent = q ? (srRes.length ? (srIdx + 1) + ' / ' + srRes.length : '없음') : '';
    $('#mdSl').innerHTML = srRes.slice(0, 60).map(function (k, i) { var o = MD.items[k]; return '<button data-sr="' + i + '" class="' + (i === srIdx ? 'on' : '') + '"><small>' + (TNAME[o.t] || o.t) + '</small>' + esc(itemText(o).replace(/\s+/g, ' ').slice(0, 80)) + '</button>'; }).join('');
    if (srRes.length) focusItem(srRes[srIdx]);
  }
  function focusItem(id) { if (!MD.items[id]) return; MD.sel = new Set([id]); MD.emit('sel'); var b = MD.box(id); if (b) MD.centerOn(b.x + b.w / 2, b.y + b.h / 2); repaint(); }
  function goSearch(i) { if (!srRes.length) return; focusItem(srRes[i]); closeSearch(); }
  function closeSearch() { var s = $('#mdSearch'); if (s) s.hidden = true; stage.focus({ preventScroll: true }); }
  MD.openSearch = openSearch;

  // ------------------------------------------------------------------ v18.9 단축키 설정 창
  function openKeys() {
    var g = '', rows = '';
    KEYACTS.forEach(function (a) {
      if (a[1] !== g) { g = a[1]; rows += '<tr><td colspan="3"><h5>' + g + '</h5></td></tr>'; }
      var cur = KEYS[a[0]] || [], chg = JSON.stringify(cur) !== JSON.stringify(a[3]);
      rows += '<tr><th>' + esc(a[2]) + '</th><td><button class="kb' + (chg ? ' chg' : '') + (krec === a[0] ? ' rec' : '') + '" data-krec="' + a[0] + '">' + (krec === a[0] ? '키를 누르세요… (Esc 취소)' : cur.length ? esc(cur.join('  ,  ')) : '<span style="color:#aab">없음</span>') + '</button></td>' +
        '<td style="white-space:nowrap">' + (cur.length ? '<button class="lnk" data-kclr="' + a[0] + '">지우기</button>' : '') + (chg ? ' <button class="lnk" data-kdef="' + a[0] + '">기본값</button>' : '') + '</td></tr>';
    });
    modal('<div class="mbox wide keys"><div class="mh"><b>단축키 설정</b><button class="md-ib" data-act="modalClose">✕</button></div><p class="meta" style="margin:0 0 8px">칸을 누른 뒤 원하는 키(조합)를 누르세요. 다른 기능에 쓰던 키면 이쪽으로 옮겨집니다. 이 PC · 이 브라우저에 저장되며, 한글 입력 상태에서도 같은 자리의 키로 동작합니다.</p><table class="keyt">' + rows + '</table>' +
      '<div class="mact"><span class="meta">바꿀 수 없는 키: Space 끌기 · 방향키 · Enter/F2 고치기 · Tab · Esc · Ctrl+C/X/V</span><button class="md-btn" data-act="keysReset">모두 기본값</button></div></div>');
  }
  function keyRecord(e) {
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape') { krec = null; openKeys(); return; }
    var c = comboOf(e); if (!c) return;
    if (RESERVED.test(c)) { MD.toast(c + ' 는 바꿀 수 없는 키입니다.'); return; }
    var prev = actOfCombo(c);
    if (prev && prev !== krec) { KEYS[prev] = KEYS[prev].filter(function (x) { return x !== c; }); MD.toast(c + ' 를 「' + keyActName(prev) + '」에서 「' + keyActName(krec) + '」로 옮겼습니다.'); }
    KEYS[krec] = [c]; saveKeys(); krec = null; openKeys(); renderTools();
  }
  function runKey(a, e) {
    var ids = selItems(), ed = MD.canEdit();
    if (a.indexOf('tool.') === 0) { var tl = a.slice(5); if (tl !== 'select' && tl !== 'hand' && !(tl === 'comment' && MD.canComment()) && !ed) return; MD.setTool(tl); return; }
    if (a === 'undo') return MD.undo(); if (a === 'redo') return MD.redo();
    if (a === 'selectAll') { MD.sel = new Set(Object.keys(MD.items).filter(function (x) { var o = MD.items[x]; return o.t !== 'timer' && !(o.t === 'mind' && o.p); })); MD.emit('sel'); repaint(); return; }
    if (a === 'dup') { if (ids.length && ed) duplicate(ids); return; }
    if (a === 'del') { if (ids.length && ed) MD.removeIds(ids); return; }
    if (a === 'group' || a === 'ungroup' || a === 'backdrop' || a === 'front' || a === 'back') { if (ed && ids.length) act(a); return; }
    if (a === 'lock') { if (ed && ids.length) { var lk = !MD.items[ids[0]].lock; MD.patch(ids, function (n) { n.lock = lk; }); repaint(); } return; }
    if (a === 'ink') { if (ed && ids.length === 1 && MD.items[ids[0]].t === 'sticky') inkStart(ids[0]); return; }
    if (a === 'search') return openSearch();
    if (a === 'fitAll') return MD.fit(); if (a === 'fitSel') { if (ids.length) MD.fit(ids, 3); else MD.fit(); return; }   // v18.18 아무것도 안 골랐으면 전체
    if (a === 'zoom100') return MD.zoomAt(1); if (a === 'zoomIn') return MD.zoomAt(MD.view.z * 1.25); if (a === 'zoomOut') return MD.zoomAt(MD.view.z / 1.25);
    if (a === 'help') return openHelp(); if (a === 'keys') return openKeys();
  }

  // ------------------------------------------------------------------ v18.9 포스트잇 손글씨
  var INK = { id: null, c: '#1A1A1A', w: 3 };
  function inkStart(id) {
    inkEnd(); var o = MD.items[id]; if (!o || o.t !== 'sticky' || !MD.canEdit() || o.lock) return;
    if (editState) finishEdit();
    INK.id = id; MD.inkId = id;
    var bar = document.createElement('div'); bar.id = 'mdInk'; bar.className = 'md-ink'; $('#mdApp').appendChild(bar);
    drawInkBar(); repaint(); setTimeout(placeInkBar, 0);
    MD.toast('포스트잇 위에 마우스 · 펜으로 쓰세요 — 끝나면 [완료] 또는 Esc');
  }
  function drawInkBar() {
    var b = $('#mdInk'); if (!b) return;
    b.innerHTML = '<b style="margin-right:4px">✍ 손글씨</b>' + ['#1A1A1A', '#4262FF', '#F24726', '#12B76A', '#9510AC', '#FFFFFF'].map(function (c) { return '<button class="sw' + (INK.c === c ? ' on' : '') + '" data-inkc="' + c + '" style="background:' + c + '" title="' + c + '"></button>'; }).join('') +
      '<span class="sep"></span>' + [[2, '가늘게'], [3, '보통'], [6, '굵게']].map(function (x) { return '<button class="cb' + (INK.w === x[0] ? ' on' : '') + '" data-inkw="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      '<span class="sep"></span><button class="cb" data-inkundo>마지막 획 지우기</button><button class="cb" data-inkclr>모두 지우기</button><button class="cb pri" data-inkdone>완료</button>';
  }
  function placeInkBar() {
    var b = $('#mdInk'), o = INK.id && MD.items[INK.id]; if (!b) return; if (!o) { inkEnd(); return; }
    var bb = MD.box(INK.id), s = MD.w2s(bb.x + bb.w / 2, bb.y), r = MD.stageRect;
    var x = s.x + r.left - b.offsetWidth / 2, y = s.y + r.top - b.offsetHeight - 18;
    if (y < 60) y = MD.w2s(0, bb.y + bb.h).y + r.top + 18;
    b.style.left = Math.max(8, Math.min(window.innerWidth - b.offsetWidth - 8, x)) + 'px'; b.style.top = y + 'px';
  }
  function inkEnd() {
    if (!INK.id) return; INK.id = null; MD.inkId = null;
    var b = $('#mdInk'); if (b) b.remove(); repaint();
  }
  function inkLocal(o, w) {
    var iw = o.iw || o.w, ih = o.ih || o.h, s = Math.min(o.w / iw, o.h / ih) || 1, ox = (o.w - iw * s) / 2, oy = (o.h - ih * s) / 2;
    return [Math.round((w.x - o.x - ox) / s * 10) / 10, Math.round((w.y - o.y - oy) / s * 10) / 10];
  }
  MD.inkStart = inkStart; MD.inkEnd = inkEnd;

  function isTyping() { var a = document.activeElement; return a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); }

  // ------------------------------------------------------------------ 시작
  function boot() {
    stage = $('#mdStage'); MD.initView();
    renderTools(); renderSub(); applyGrid();
    stage.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
    stage.addEventListener('wheel', onWheel, { passive: false });
    var rbImg = null;   // v18.12 그림 위에서 오른쪽 버튼을 끌지 않고 떼면 브라우저 메뉴(이미지 복사 · 이미지 저장) — http 주소에서도 그림 그대로 복사됨
    stage.addEventListener('pointerdown', function (e) { if (rbImg) { rbImg.img.style.pointerEvents = ''; rbImg = null; } if (e.button !== 2) return; var it = e.target.closest && e.target.closest('.it.image'); var im = it && it.querySelector('img'); if (im) { im.style.pointerEvents = 'auto'; rbImg = { img: im, x: e.clientX, y: e.clientY }; } }, true);
    stage.addEventListener('contextmenu', function (e) {
      var r = rbImg; rbImg = null;
      if (r) setTimeout(function () { r.img.style.pointerEvents = ''; }, 0);
      if (r && e.target === r.img && Math.abs(e.clientX - r.x) < 5 && Math.abs(e.clientY - r.y) < 5) return;
      e.preventDefault();
    });
    var midT = 0;     // 리눅스 등에서 가운데 버튼 = 붙여넣기 → 막기
    stage.addEventListener('mousedown', function (e) { if (e.button === 1) { e.preventDefault(); midT = Date.now(); } });
    stage.addEventListener('auxclick', function (e) { if (e.button === 1) { e.preventDefault(); midT = Date.now(); } });
    // v18.10 아이패드: 두 번 탭 = 두 번 클릭 · 두 손가락 탭 = 되돌리기 · 세 손가락 탭 = 다시 하기 · 글 고칠 때 키보드 띄우기
    var tapA = null, gT = null;
    stage.addEventListener('touchstart', function (e) {
      if (!gT) gT = { n: 0, t0: Date.now(), moved: false, s: {} };
      gT.n = Math.max(gT.n, e.touches.length);
      Array.prototype.forEach.call(e.changedTouches, function (t) { gT.s[t.identifier] = [t.clientX, t.clientY]; });
    }, { passive: true });
    stage.addEventListener('touchmove', function (e) {
      if (!gT) return;
      Array.prototype.forEach.call(e.changedTouches, function (t) { var s0 = gT.s[t.identifier]; if (s0 && Math.hypot(t.clientX - s0[0], t.clientY - s0[1]) > 12) gT.moved = true; });
    }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (editState && document.activeElement !== editState.tx) { try { editState.tx.focus(); } catch (x) {} }
      if (e.touches.length || !gT) return;
      var g = gT, now = Date.now(), t = e.changedTouches[0]; gT = null;
      if (g.moved || now - g.t0 > 350 || !t) { tapA = null; return; }
      if (g.n >= 2) {
        tapA = null; if (!MD.canEdit() || editState) return;
        if (g.n === 2) { MD.undo(); MD.toast('되돌리기 — 두 손가락 탭'); } else { MD.redo(); MD.toast('다시 하기 — 세 손가락 탭'); }
        e.preventDefault(); return;
      }
      if (tapA && now - tapA.t < 380 && Math.hypot(t.clientX - tapA.x, t.clientY - tapA.y) < 30) {
        tapA = null; lastSyn = now;
        var tg = document.elementFromPoint(t.clientX, t.clientY) || stage, ev = new MouseEvent('dblclick', { bubbles: true, cancelable: true, clientX: t.clientX, clientY: t.clientY });
        ev.bbSyn = true; tg.dispatchEvent(ev); e.preventDefault(); return;
      }
      tapA = { x: t.clientX, y: t.clientY, t: now };
    });
    stage.addEventListener('touchcancel', function () { gT = null; tapA = null; });
    stage.addEventListener('dblclick', function (e) {
      if (!e.bbSyn && Date.now() - lastSyn < 700) return;   // v18.10 터치로 이미 처리함
      if (!MD.canEdit() || MD.tool !== 'select' || e.target.closest('#mdOv button,.md-ctx,.vplay')) return;
      if (e.target.dataset && e.target.dataset.h === 'lm') { var lmk = Array.from(MD.sel)[0], lmo = MD.items[lmk]; if (lmo && lmo.t === 'line') splitLine(lmk, MD.linePath(lmo).mid); return; }   // v18.18 가운데 손잡이 두 번 = 검은 점
      if (e.target.dataset && e.target.dataset.h === 'rot') { MD.patch(Array.from(MD.sel), function (n) { delete n.r; }); repaint(); return; }   // v18.14 회전 원래대로
      clearTimeout(linkT);   // v18.7 두 번 누르면 링크 열지 않고 고치기
      var did = itemAt(e.target);
      if (MD.inkId) return;
      if (did && MD.items[did] && MD.items[did].t === 'video' && MD.items[did].pv && MD.items[did].pv !== 'file') { openPlayer(MD.items[did]); return; }   // v18.9
      if (did && MD.items[did] && MD.items[did].t === 'file') { openDoc(MD.items[did]); return; }
      if (did && MD.items[did] && MD.items[did].t === 'video') { var fv = MD.el(did) && MD.el(did).querySelector('video'); if (fv) { fv.controls = true; (fv.requestFullscreen || fv.webkitRequestFullscreen || function () {}).call(fv); } return; }
      var cdx = e.target.closest('.it.tcard .cd'); if (did && cdx && !editState) { editIn(did, cdx, 'desc'); return; }
      if (did && MD.items[did] && MD.items[did].t === 'line') { splitLine(did, MD.s2w(e.clientX, e.clientY)); return; }   // v18.18 선을 두 번 = 그 자리에 검은 점(DOT) — 다른 선을 붙일 수 있는 연결점 (글자는 도구줄 T)
      if (did) { if (!editState) startEdit(did); return; }
      if (e.target.dataset && e.target.dataset.h) return;
      var w = MD.s2w(e.clientX, e.clientY), q = placeAt(w, 160, 160);      // 빈 곳 두 번 클릭 = 포스트잇
      newItem({ t: 'sticky', x: q.x, y: q.y, w: 160, h: 160, text: '', color: MD.toolOpt.sticky || MD.STICKY[0] }, true);
    });
    stage.addEventListener('dragover', function (e) { if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') >= 0) e.preventDefault(); });
    stage.addEventListener('dragover', function (e) { if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, 'text/uri-list') >= 0 && MD.canEdit()) e.preventDefault(); });
    var dragOut = false;   // v18.12 도구줄 ⇲ 그림을 밖으로 끄는 중 (보드에 다시 놓으면 무시)
    document.addEventListener('dragstart', function (e) { var im = e.target.closest && e.target.closest('.cdrag'); if (!im) return; dragOut = true; var o = MD.items[selItems()[0]]; if (o && e.dataTransfer) { try { e.dataTransfer.setData('DownloadURL', 'image/' + (((o.src.match(/\.([a-z0-9]+)$/i) || [0, 'png'])[1]).replace('jpg', 'jpeg')) + ':' + imgFileName(o) + ':' + location.origin + o.src + '?dl=1&n=' + encodeURIComponent(imgFileName(o))); } catch (x) {} e.dataTransfer.effectAllowed = 'copy'; } });
    document.addEventListener('dragend', function () { dragOut = false; });
    stage.addEventListener('drop', function (e) {
      if (dragOut) { e.preventDefault(); dragOut = false; return; }
      if (!e.dataTransfer) return; MD.stageRect = stage.getBoundingClientRect();
      if (!e.dataTransfer.files.length) { var u = (e.dataTransfer.getData('text/uri-list') || '').split('\n')[0].trim(); if (u && /^https?:/i.test(u) && MD.canEdit()) { e.preventDefault(); if (vparse(u)) videoLink(u, MD.s2w(e.clientX, e.clientY)); else linkCard(u, MD.s2w(e.clientX, e.clientY)); } return; }   // v18.7 웹 주소 끌어 놓기 = 링크 카드
      e.preventDefault(); uploadImages(e.dataTransfer.files, MD.s2w(e.clientX, e.clientY));
    });
    $('#mdFile').addEventListener('change', function () { uploadImages(this.files); this.value = ''; });
    $('#mdJson').addEventListener('change', function () { if (this.files[0]) importJson(this.files[0]); this.value = ''; });
    $('#mdBB').addEventListener('change', function () { if (this.files[0]) openBB(this.files[0]); this.value = ''; });   // v18.19
    try { var bbm = sessionStorage.getItem('mind.msg'); if (bbm) { sessionStorage.removeItem('mind.msg'); setTimeout(function () { MD.toast(bbm); }, 900); } } catch (x) {}
    // v18.8 영상 상태 (미디어 이벤트는 위로 올라오지 않아 capture 로 받음)
    var vbtn = function (v) { var b = v.parentNode && v.parentNode.querySelector('.vplay'); return b; };
    document.addEventListener('playing', function (e) { var b = e.target.tagName === 'VIDEO' && vbtn(e.target); if (b) { b.classList.add('on'); b.textContent = '❚❚'; } }, true);
    ['pause', 'ended'].forEach(function (k) { document.addEventListener(k, function (e) { var b = e.target.tagName === 'VIDEO' && vbtn(e.target); if (b) { b.classList.remove('on'); b.textContent = '▶'; } }, true); });
    document.addEventListener('error', function (e) { if (e.target.tagName === 'VIDEO' && e.target.closest('.it.video')) vErr(e.target); }, true);
    document.addEventListener('loadeddata', function (e) { if (e.target.tagName === 'VIDEO' && e.target.closest('.it.video')) setTimeout(function () { autoPoster(e.target); }, 300); }, true);
    document.addEventListener('copy', function (e) { if (!isTyping()) copySel(e); });
    document.addEventListener('cut', function (e) { if (!isTyping()) copySel(e, true); });
    document.addEventListener('paste', function (e) {
      if (isTyping() || !MD.canEdit()) return;
      if (Date.now() - midT < 800) { e.preventDefault(); return; }
      var cd = e.clipboardData; if (!cd) return;
      var files = Array.prototype.filter.call(cd.files || [], function (f) { return /^(image|video)\//.test(f.type) || DOC_RX.test(f.name || ''); });
      if (files.length === 1 && /^image\//.test(files[0].type) && window.createImageBitmap) {   // v18.12 방금 보드에서 복사한 그림(같은 크기 · 15분 안)이면 다시 올리지 않고 같은 항목으로
        var ci = null, mc = ''; try { ci = JSON.parse(localStorage.getItem('mind.clipImg') || 'null'); mc = localStorage.getItem('mind.clip') || ''; } catch (x) {}
        if (ci && Date.now() - ci.at < 15 * 60 * 1000 && mc.indexOf('MINDBOARD:') === 0) {
          e.preventDefault(); var f0 = files[0], at0 = MD.cursor;
          createImageBitmap(f0).then(function (bm) { if (bm.width === ci.w && bm.height === ci.h) pasteText(mc, at0); else uploadImages([f0], at0); }, function () { uploadImages([f0], at0); });
          return;
        }
      }
      if (files.length) { e.preventDefault(); uploadImages(files, MD.cursor); return; }
      var t = cd.getData('text/plain'); if (!t) { try { t = localStorage.getItem('mind.clip') || ''; } catch (x) {} }
      if (t) { e.preventDefault(); pasteText(t); }
    });
    // 버튼
    document.addEventListener('click', function (e) {
      // v18.9 재생 창 · 미리보기 창 · 찾기 · 손글씨 막대 · 단축키 설정
      if (e.target.closest('[data-pclose]')) { closePlayer(); return; }
      if (e.target.closest('[data-dclose]')) { closeDoc(); return; }
      var srb = e.target.closest('[data-sr]'); if (srb) { goSearch(+srb.dataset.sr); return; }
      var ikc = e.target.closest('[data-inkc]'); if (ikc) { INK.c = ikc.dataset.inkc; drawInkBar(); return; }
      var ikw = e.target.closest('[data-inkw]'); if (ikw) { INK.w = +ikw.dataset.inkw; drawInkBar(); return; }
      if (e.target.closest('[data-inkundo]')) { if (INK.id && MD.items[INK.id] && (MD.items[INK.id].ink || []).length) MD.patch([INK.id], function (n) { n.ink = n.ink.slice(0, -1); if (!n.ink.length) { delete n.ink; delete n.iw; delete n.ih; } }); return; }
      if (e.target.closest('[data-inkclr]')) { if (INK.id && MD.items[INK.id] && MD.items[INK.id].ink) MD.patch([INK.id], function (n) { delete n.ink; delete n.iw; delete n.ih; }); return; }
      if (e.target.closest('[data-inkdone]')) { inkEnd(); return; }
      var kr = e.target.closest('[data-krec]'); if (kr) { krec = kr.dataset.krec; openKeys(); return; }
      var kc = e.target.closest('[data-kclr]'); if (kc) { KEYS[kc.dataset.kclr] = []; saveKeys(); openKeys(); renderTools(); return; }
      var kd = e.target.closest('[data-kdef]'); if (kd) { KEYS[kd.dataset.kdef] = KEYACTS.filter(function (a) { return a[0] === kd.dataset.kdef; })[0][3].slice(); saveKeys(); openKeys(); renderTools(); return; }
      var vl = e.target.closest('.it .vplay[data-vlink]'); if (vl) { openPlayer(MD.items[itemAt(vl)]); return; }
      var lp = e.target.closest('.it.lcard .lplay'); if (lp && !lastMoved) { var lo2 = MD.items[itemAt(lp)]; if (lo2 && lo2.yt) { clearTimeout(linkT); openPlayer({ pv: 'youtube', vid: lo2.yt, src: lo2.url, name: lo2.title }); return; } }
      var lk = e.target.closest('.it [data-link]'); if (lk) { e.preventDefault(); openLink(lk.dataset.link); return; }
      var vp = e.target.closest('.it [data-vplay]');
      if (vp) {   // v18.8 실제로 재생될 때만 ❚❚, 못 하면 이유 안내
        var vv = vp.parentNode.querySelector('video'); if (!vv) return;
        if (vv.error) { vErr(vv, '이 영상은 브라우저에서 재생할 수 없는 형식입니다 (H.265 · ProRes 등) — H.264 mp4로 바꿔 올려 주세요.'); return; }
        if (vv.paused || vv.ended) { vp.textContent = '…'; vv.play().catch(function (er) { vp.textContent = '▶'; vp.classList.remove('on'); if (er && er.name === 'NotSupportedError') vErr(vv, '이 영상은 브라우저에서 재생할 수 없는 형식입니다 (H.265 · ProRes 등) — H.264 mp4로 바꿔 올려 주세요.'); else MD.toast('재생하지 못했습니다: ' + ((er && er.message) || '알 수 없는 이유')); }); }
        else vv.pause();
        return;
      }
      if (!lastMoved && !editState && !e.shiftKey && !e.ctrlKey && !e.metaKey && e.detail === 1) {
        var ua = e.target.closest('.it a.ul'), iid = itemAt(e.target), io = iid && MD.items[iid];
        if (!ua && io && io.t === 'file') { e.preventDefault(); clearTimeout(linkT); linkT = setTimeout(function () { openDoc(MD.items[iid] || io); }, 280); return; }   // v18.9 누르면 미리보기 창
        var lu = ua ? ua.dataset.href : io && ((io.t === 'card' && io.k === 'link') || (io.t === 'text' && io.link)) ? io.link : '';
        if (lu) { e.preventDefault(); clearTimeout(linkT); linkT = setTimeout(function () { openLink(lu); }, 280); return; }
      }   // v18.6 (#mdStage 에도 data-tool 이 있어 먼저 확인)
      var tb = e.target.closest('[data-tool]'); if (tb) { MD.setTool(tb.dataset.tool); return; }
      var ob = e.target.closest('[data-opt]');
      if (ob) { var k = ob.dataset.opt; if (k === 'hl' || k === 'erase') MD.toolOpt[k] = !MD.toolOpt[k]; else { MD.toolOpt[k] = k === 'pw' ? +ob.dataset.v : ob.dataset.v; if (k === 'pen' || k === 'pw') MD.toolOpt.erase = false; } renderSub(); return; }
      var th = e.target.closest('[data-thread]'); if (th && !th.classList.contains('cpin')) { openPanel(+th.dataset.thread); return; }
      if (e.target.closest('.mplus')) return;
      var tm = e.target.closest('[data-tm]'); if (tm) { onTimer(tm.dataset.tm); return; }
      var bgb = e.target.closest('[data-bg]'); if (bgb) { setBg(bgb.dataset.bg); closeMenus(); return; }   // v18.18
      var tp = e.target.closest('[data-tpl]'); if (tp) { closeModal(); insertTemplate(tp.dataset.tpl); return; }
      var pr = e.target.closest('[data-peer]'); if (pr) { var pe = MD.peers.filter(function (x) { return x.id == pr.dataset.peer; })[0]; if (pe && pe.cur) MD.centerOn(pe.cur.x, pe.cur.y); else MD.toast('그 사람의 커서가 아직 보드 위에 없습니다.'); return; }
      var uf = e.target.closest('[data-unfold]'); if (uf) { MD.patch([uf.dataset.unfold], function (n) { n.c = false; }); return; }
      var rx = e.target.closest('.rx [data-react]'); if (rx && MD.canEdit()) { var id = itemAt(rx), em = rx.dataset.react; MD.patch([id], function (n) { var l = (n.re || {})[em] || []; var i = l.indexOf(MD.me.id); if (i >= 0) l.splice(i, 1); else l.push(MD.me.id); n.re = n.re || {}; n.re[em] = l; if (!l.length) delete n.re[em]; }); return; }
      var cdl = e.target.closest('[data-cdel]'); if (cdl) { if (!confirm('이 댓글을 지울까요?')) return; MD.api('/mind/api/' + MD.bid + '/comment', { id: +cdl.dataset.cdel, delete: 1 }).then(function () { if (+cdl.dataset.cdel === MD.openThread) MD.openThread = null; MD.sync(); setTimeout(renderPanel, 350); }); return; }
      var mrm = e.target.closest('[data-mrm]'); if (mrm) { MD.api('/mind/api/' + MD.bid + '/members', { remove: +mrm.dataset.mrm }).then(function (j) { MD.meta = j.meta; openShare(); }); return; }
      if (e.target.closest('#mdCtx')) { onCtx(e); }
      var b = e.target.closest('[data-act]'); if (b) { act(b.dataset.act, b, e); return; }
      if (!e.target.closest('#mdPop,[data-act="menu"],[data-act="timer"]') && !$('#mdPop').hidden && !MD.pendingPin) closeMenus();
      if (!e.target.closest('.md-ctx')) $$('.md-ctx .cpop.open').forEach(function (x) { x.classList.remove('open'); });
    });
    var opBefore = null;   // v18.9 투명도: 끄는 동안 미리 보기, 놓으면 저장 (되돌리기 한 번)
    document.addEventListener('input', function (e) {
      if (!e.target.matches || !e.target.matches('#mdCtx [data-op]')) return;
      var v = +e.target.value / 100, ids = selItems();
      if (!opBefore) opBefore = ids.map(function (k) { return { id: k, before: MD.clone(MD.items[k]) }; });
      ids.forEach(function (k) { var n = MD.clone(MD.items[k]); if (v >= 1) delete n.op; else n.op = v; MD.items[k] = n; });
      var lb = e.target.nextElementSibling; if (lb) lb.textContent = Math.round(v * 100) + '%';
      MD.paint();
    });
    document.addEventListener('change', function (e) {
      if (e.target.matches && e.target.matches('#mdCtx [data-op]')) { var ob = opBefore || []; opBefore = null; if (ob.length) MD.commit(ob.map(function (c) { var a = MD.clone(MD.items[c.id]); MD.items[c.id] = c.before; return { id: c.id, before: c.before, after: a }; })); repaint(); return; }
      if (e.target.dataset && e.target.dataset.setc && e.target.closest('#mdCtx')) { var ck = e.target.dataset.setc, cv = e.target.value; if (ck === 'who' && cv) cv = +cv || cv; if (ck === 'sw') cv = Math.max(1, Math.min(80, Math.round(+cv) || 2)); MD.patch(selItems(), function (n) { if (cv === '' && ck !== 'fill') delete n[ck]; else n[ck] = cv; }); repaint(); return; }
      if (e.target.id === 'mdTA') MD.api('/mind/api/' + MD.bid + '/meta', { team_access: e.target.value }).then(function (j) { MD.meta = j.meta; MD.toast('공개 범위를 바꿨습니다.'); }).catch(function (x) { MD.toast(x.message); });
      if (e.target.dataset.mrole) MD.api('/mind/api/' + MD.bid + '/members', { set: +e.target.dataset.mrole, role: e.target.value }).then(function (j) { MD.meta = j.meta; MD.toast('역할을 바꿨습니다.'); });
      if (e.target.id === 'mdBgIn') { setBg(e.target.value); return; }   // v18.18
      if (e.target.id === 'mdShowRes') { MD.showResolved = e.target.checked; renderPanel(); MD.paintOv(); }
    });
    $('#mdPop').addEventListener('keydown', function (e) { if (/^mdTm[MS]$/.test(e.target.id) && e.key === 'Enter') { e.preventDefault(); onTimer('custom'); } });   // v18.14
    $('#mdCtx').addEventListener('keydown', function (e) { if (e.target.id === 'mdXfDeg' && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.stopPropagation(); var dv0 = +e.target.value; if (dv0) { var xi3 = xfIds(selItems()), xb3 = MD.rbounds(xi3); if (xb3) { var xc3 = MD.center(xb3); xfApply(xi3, { th: dv0, cx: xc3.x, cy: xc3.y }); } } return; } if (e.target.id === 'mdSwIn') { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); return; } });   // v18.15
    $('#mdCtx').addEventListener('keydown', function (e) { if (e.target.id === 'mdFfIn') { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); act('ffSet'); } return; } if (e.target.id !== 'mdLinkIn') return; e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); act('linkSet'); } if (e.key === 'Escape') { e.target.blur(); $$('.md-ctx .cpop.open').forEach(function (x) { x.classList.remove('open'); }); } });
    $('#mdModal').addEventListener('mousedown', function (e) { if (e.target.id === 'mdModal') closeModal(); });
    // 보드 이름
    var ti = $('#mdTitle'); ti.readOnly = !MD.canEdit();
    ti.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') ti.blur(); if (e.key === 'Escape') { ti.value = MD.meta.title; ti.blur(); } });
    ti.addEventListener('blur', function () { var v = ti.value.trim(); if (!v || v === MD.meta.title) { ti.value = MD.meta.title; return; } MD.api('/mind/api/' + MD.bid + '/meta', { title: v }).then(function (j) { MD.meta = j.meta; document.title = v + ' · B-Board'; }); });
    // 키보드
    document.addEventListener('keydown', function (e) {
      if (krec) { keyRecord(e); return; }   // v18.9 단축키 바꾸는 중
      if (e.key === 'Escape') {
        if ($('#mdPlayer')) { e.preventDefault(); closePlayer(); return; }
        if ($('#mdDoc')) { e.preventDefault(); closeDoc(); return; }
        if (D && D.grab && D.before) { MD.items[D.id] = D.before; D = null; MD.drag = null; MD.dropTarget = null; repaint(); return; }
        if (INK.id && !editState) { inkEnd(); return; }
      }
      if ($('#mdPlayer') || $('#mdDoc')) return;
      if (editState) {
        if (e.key === 'Escape') { e.preventDefault(); finishEdit(); return; }
        var eo = MD.items[editState.id];
        if (eo && eo.t === 'mind' && (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) && !e.isComposing) {
          e.preventDefault(); var id = finishEdit(), nid = e.key === 'Tab' ? MD.addMindChild(id, '') : MD.addMindSibling(id, '');
          if (nid) { MD.sel = new Set([nid]); MD.paint(); startEdit(nid, true); } return;
        }
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); finishEdit(); }
        return;
      }
      if (isTyping()) return;
      var k = e.key, ids = selItems();
      if (k === ' ') { if (!spaceDown) { spaceDown = true; stage.classList.add('space'); } e.preventDefault(); return; }
      if (k === 'Escape') { if (!$('#mdModal').hidden) return closeModal(); if (!$('#mdPop').hidden) return closePop(); MD.sel.clear(); MD.emit('sel'); MD.setTool('select'); repaint(); return; }
      if (ids.length === 1 && MD.canEdit() && !e.ctrlKey && !e.metaKey && !e.altKey) {
        var o = MD.items[ids[0]];
        if (o.t === 'mind' && k === 'Tab') { e.preventDefault(); act('mindChild'); return; }
        if (o.t === 'mind' && k === 'Enter' && o.p && !e.shiftKey) { e.preventDefault(); act('mindSib'); return; }
        if (k === 'Enter' || k === 'F2') { e.preventDefault(); if (o.t === 'video' && o.pv && o.pv !== 'file') openPlayer(o); else if (o.t === 'file') openDoc(o); else startEdit(ids[0]); return; }
      }
      if (/^Arrow/.test(k) && !e.ctrlKey && !e.metaKey && ids.length && MD.canEdit()) {
        e.preventDefault(); var st = e.shiftKey ? 10 : 1, dx = k === 'ArrowLeft' ? -st : k === 'ArrowRight' ? st : 0, dy = k === 'ArrowUp' ? -st : k === 'ArrowDown' ? st : 0;
        MD.patch(ids.filter(function (x) { var o2 = MD.items[x]; return o2.t !== 'line' && !(o2.t === 'mind' && o2.p) && !o2.lock; }), function (n) { n.x += dx; n.y += dy; }); return;
      }
      var ka = actOfCombo(comboOf(e));   // v18.9 단축키 (설정에서 바꿀 수 있음, 한글 입력 상태에서도 키 자리로)
      if (ka) { e.preventDefault(); runKey(ka, e); }
    });
    document.addEventListener('keyup', function (e) { if (e.key === ' ') { spaceDown = false; stage.classList.remove('space'); } });
    MD.on('change', function () { repaint(); });
    MD.on('sel', function () { renderCtx(); var si = selItems(); if (si.length === 1 && MD.items[si[0]].t === 'image') prefetchImg(MD.items[si[0]].src); });
    MD.on('change', function () { scanPreviews(); });
    navInit(); scanPreviews();   // v18.18   // v18.9 PDF 미리보기 그림이 없는 문서 카드
    MD.on('ov', function () { if (INK.id) placeInkBar(); if (editState && editState.rich) placeFmt(); });
    MD.on('peers', function () { renderPeers(); MD.paintOv(); });
    MD.on('comments', function () { renderPanel(); MD.paintOv(); });
    MD.on('meta', function () { var t = $('#mdTitle'); if (document.activeElement !== t) t.value = MD.meta.title || ''; renderPeers(); });
    MD.on('role', function () { renderTools(); ti.readOnly = !MD.canEdit(); MD.toast('이 보드에서의 권한이 ' + (ROLE_T[MD.role] || MD.role) + '(으)로 바뀌었습니다.'); });
    // 미리보기 그림 (목록 썸네일)
    var lastThumb = '', thumbT = 0;
    var saveThumb = function () { if (!MD.canEdit()) return; var png = MD.thumbPng(); if (!png || png === lastThumb) return; lastThumb = png; MD.api('/mind/api/' + MD.bid + '/thumb', { png: png }).catch(function () {}); };
    MD.on('change', function (a) { if (a && a.remote) return; clearTimeout(thumbT); thumbT = setTimeout(saveThumb, 8000); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) { MD.flush(); saveThumb(); } });

    MD.load().then(function () {
      renderTools(); renderPeers(); MD.paint(); MD.fit(null, 1); MD.startSync(); MD.setSync('저장됨');
      var q = new URLSearchParams(location.search), tpl = q.get('tpl');
      if (tpl && MD.canEdit() && !Object.keys(MD.items).filter(function (k) { return k !== 'timer'; }).length) { insertTemplate(tpl); MD.sel.clear(); MD.emit('sel'); repaint(); setTimeout(saveThumb, 1500); }
      if (tpl) history.replaceState(null, '', location.pathname + location.hash);
      var m = /#c=(\d+)/.exec(location.hash); if (m && MD.comments[m[1]]) openPanel(+m[1]);
      stage.focus({ preventScroll: true });
    }).catch(function (e) { MD.toast('보드를 불러오지 못했습니다: ' + e.message); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
