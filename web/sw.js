/* B-Board 오프라인 웹 앱 — 한 번 열면 앱 파일을 모두 저장해 두고, 그 뒤에는 인터넷 없이 실행 */
var CACHE = 'bboard-348ce556e1';
var FILES = ["./", "./bb.css", "./bb_local.js", "./bb_zip.js", "./icons/bboard-167.png", "./icons/bboard-180.png", "./icons/bboard-192.png", "./icons/bboard-512.png", "./icons/bboard-favicon.png", "./icons/bboard-maskable-512.png", "./index.html", "./manifest.webmanifest", "./mind/md.css", "./mind/md_core.js", "./mind/md_tpl.css", "./mind/md_ui.js", "./mind/md_view.js", "./vendor/pdfjs/LICENSE.txt", "./vendor/pdfjs/pdf.min.js", "./vendor/pdfjs/pdf.worker.min.js"];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('bboard-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); })
    .then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request; if (r.method !== 'GET') return;
  var u = new URL(r.url); if (u.origin !== location.origin) return;
  if (r.mode === 'navigate') {   // 주소 뒤 ?tpl= · #b= 가 붙어도 같은 첫 화면
    e.respondWith(caches.match('./index.html', { cacheName: CACHE }).then(function (m) { return m || fetch(r); }));
    return;
  }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(function (m) { return m || fetch(r); }));
});
