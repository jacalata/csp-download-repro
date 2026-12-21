// Holds bytes handed over by the page and serves them at /download/<id>/<name> with
// Content-Disposition: attachment, so the download is a plain same-origin URL (no blob:).
var store = {};

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('message', function (e) {
  var d = e.data;
  store[d.id] = { name: d.name, type: d.type, buf: d.buf };
  if (e.ports && e.ports[0]) e.ports[0].postMessage('stored');
});

self.addEventListener('fetch', function (e) {
  var m = new URL(e.request.url).pathname.match(/\/download\/([^/]+)\/([^/]+)$/);
  if (!m || !store[m[1]]) return;
  var f = store[m[1]];
  e.respondWith(new Response(f.buf, {
    headers: {
      'Content-Type': f.type,
      'Content-Disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(f.name)
    }
  }));
});
