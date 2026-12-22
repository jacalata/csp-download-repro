// Serves bytes handed over by the page at /download/<id>/<name> with
// Content-Disposition: attachment, so the download is a plain same-origin URL (no blob:).
// Bytes are kept in Cache Storage, not in memory: browsers stop idle service workers and a
// restarted worker would lose an in-memory store.
// version 2
var CACHE = 'dl-v2';

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

function key(id) { return new Request(self.registration.scope + '__dl/' + id); }

self.addEventListener('message', function (e) {
  var d = e.data;
  var port = e.ports && e.ports[0];
  var response = new Response(d.buf, {
    headers: {
      'Content-Type': d.type,
      'Content-Disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(d.name)
    }
  });
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.put(key(d.id), response); })
      .then(function () { if (port) port.postMessage('stored'); })
      .catch(function (err) { if (port) port.postMessage('error: ' + err.message); })
  );
});

self.addEventListener('fetch', function (e) {
  var m = new URL(e.request.url).pathname.match(/\/download\/([^/]+)\/([^/]+)$/);
  if (!m) return;
  e.respondWith(
    caches.open(CACHE).then(function (c) { return c.match(key(m[1])); }).then(function (r) {
      return r || new Response('service worker intercepted ' + m[0] + ' but has no stored data for it', {
        status: 410,
        headers: { 'Content-Type': 'text/plain' }
      });
    })
  );
});
