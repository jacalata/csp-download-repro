(function () {
  var PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

  var VARIANTS = [
    ['oneclick', 'oneclick: hidden a[download] on a blob, click, revoke'],
    ['nodownload', 'nodownload: hidden a on a blob, target=_self, no download attribute'],
    ['dialog-self', 'dialog-self: visible a[download] on a blob, target=_self'],
    ['dialog-blank', 'dialog-blank: visible a[download] on a blob, target=_blank'],
    ['url-download', 'url-download: visible a[download] on a plain file URL (control, no blob)']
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
