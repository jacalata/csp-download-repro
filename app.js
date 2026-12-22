(function () {
  var PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

  var VARIANTS = [
    ['oneclick', 'oneclick: hidden a[download] on a blob, click, revoke'],
    ['nodownload', 'nodownload: hidden a on a blob, target=_self, no download attribute'],
    ['dialog-self', 'dialog-self: visible a[download] on a blob, target=_self'],
    ['dialog-blank', 'dialog-blank: visible a[download] on a blob, target=_blank'],
    ['url-download', 'url-download: visible a[download] on a plain file URL (control, no blob)'],
    ['data-url', 'data-url: visible a[download] on a data: URL (no blob)'],
    ['sw-download', 'sw-download: hand the bytes to a service worker, tap a plain same-origin URL it serves'],
    ['sw-download-auto', 'sw-download-auto: same, but the link is clicked for you right after the worker has the bytes'],
    ['share', 'share: navigator.share with a File (share sheet; no blob URL, no frame)']
  ];
  var TYPES = ['csv', 'png'];

  function el(tag, props, text) {
    var e = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) { e[k] = props[k]; });
    if (text) e.textContent = text;
    return e;
  }

  var variantSel = el('select', { id: 'variant' });
  VARIANTS.forEach(function (v) { variantSel.appendChild(el('option', { value: v[0] }, v[1])); });
  var typeSel = el('select', { id: 'type' });
  TYPES.forEach(function (t) { typeSel.appendChild(el('option', { value: t }, t)); });
  var goBtn = el('button', { id: 'go' }, 'Run');
  var slot = el('div', { id: 'slot' });
  var out = el('pre', { id: 'out' });
  [variantSel, document.createTextNode(' '), typeSel, document.createTextNode(' '), goBtn, slot, out]
    .forEach(function (n) { document.body.appendChild(n); });

  function log(m) { out.textContent += m + '\n'; }

  document.addEventListener('securitypolicyviolation', function (e) {
    log('CSP VIOLATION in this document: ' + e.violatedDirective + ' blocked ' + e.blockedURI);
  });

  function makeBlob(type) {
    if (type === 'png') {
      var bin = atob(PNG_B64);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new Blob([bytes], { type: 'image/png' });
    }
    return new Blob(['a,b\n1,2\n'], { type: 'text/csv' });
  }

  function anchor(href) { var a = document.createElement('a'); a.href = href; return a; }

  function ensureServiceWorker() {
    return navigator.serviceWorker.register('sw.js')
      .then(function () { return navigator.serviceWorker.ready; })
      .then(function () {
        if (navigator.serviceWorker.controller) return;
        return new Promise(function (resolve, reject) {
          var timer = setTimeout(function () {
            reject(new Error('this page is not controlled by the service worker yet; reload the page and run again'));
          }, 3000);
          navigator.serviceWorker.addEventListener('controllerchange', function () {
            clearTimeout(timer);
            resolve();
          }, { once: true });
        });
      });
  }

  goBtn.addEventListener('click', function () {
    var variant = variantSel.value;
    var type = typeSel.value;
    var name = 'sample.' + type;
    slot.textContent = '';
    log('--- ' + variant + ' / ' + type);

    if (variant === 'url-download') {
      var u = anchor(name);
      u.download = name;
      u.id = 'dlg';
      u.textContent = 'Tap to download (' + variant + ')';
      u.style.fontSize = '18px';
      slot.appendChild(u);
      log('Tap the link.');
      return;
    }

    if (variant === 'data-url') {
      var dataB64 = type === 'png' ? PNG_B64 : btoa('a,b\n1,2\n');
      var du = anchor('data:' + (type === 'png' ? 'image/png' : 'text/csv') + ';base64,' + dataB64);
      du.id = 'dlg';
      du.download = name;
      du.textContent = 'Tap to download (' + variant + ')';
      du.style.fontSize = '18px';
      slot.appendChild(du);
      log('Tap the link.');
      return;
    }

    if (variant === 'share') {
      var shareBlob = makeBlob(type);
      var file = new File([shareBlob], name, { type: shareBlob.type });
      if (!navigator.share) { log('navigator.share is not available here'); return; }
      if (navigator.canShare && !navigator.canShare({ files: [file] })) { log('canShare({files}) is false'); return; }
      navigator.share({ files: [file] }).then(
        function () { log('share resolved'); },
        function (e) { log('share rejected: ' + e.name + ': ' + e.message); });
      log('share called');
      return;
    }

    if (variant === 'sw-download' || variant === 'sw-download-auto') {
      if (!('serviceWorker' in navigator)) { log('no service worker support here'); return; }
      var swBlob = makeBlob(type);
      var id = String(Date.now());
      ensureServiceWorker().then(function () {
        return swBlob.arrayBuffer();
      }).then(function (buf) {
        return new Promise(function (resolve) {
          var channel = new MessageChannel();
          channel.port1.onmessage = function () { resolve(); };
          navigator.serviceWorker.controller.postMessage({ id: id, name: name, type: swBlob.type, buf: buf }, [channel.port2, buf]);
        });
      }).then(function () {
        var s = anchor('download/' + id + '/' + name);
        s.id = 'dlg';
        s.download = name;
        s.textContent = 'Tap to download (' + variant + ')';
        s.style.fontSize = '18px';
        slot.appendChild(s);
        if (variant === 'sw-download-auto') {
          log('service worker has the bytes. Clicking the link now.');
          s.click();
        } else {
          log('service worker has the bytes. Tap the link.');
        }
      }).catch(function (e) { log('service worker step failed: ' + e.message); });
      return;
    }

    var blobUrl = URL.createObjectURL(makeBlob(type));
    if (variant === 'oneclick') {
      var a = anchor(blobUrl);
      a.style.display = 'none';
      a.download = name;
      document.body.appendChild(a);
      a.click();
      URL.revokeObjectURL(blobUrl);
      document.body.removeChild(a);
      log('clicked hidden download anchor');
    } else if (variant === 'nodownload') {
      var b = anchor(blobUrl);
      b.style.display = 'none';
      b.target = '_self';
      document.body.appendChild(b);
      b.click();
      URL.revokeObjectURL(blobUrl);
      document.body.removeChild(b);
      log('clicked hidden anchor without download attribute');
    } else {
      var d = anchor(blobUrl);
      d.id = 'dlg';
      d.download = name;
      d.target = variant === 'dialog-self' ? '_self' : '_blank';
      d.textContent = 'Tap to download (' + variant + ')';
      d.style.fontSize = '18px';
      slot.appendChild(d);
      log('Tap the link.');
    }
  });
})();
