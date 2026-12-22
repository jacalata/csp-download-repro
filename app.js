(function () {
  var VARIANTS = [
    ['oneclick', 'One-click export: a hidden link with a download attribute on a blob, clicked for you'],
    ['dialog-self', 'Dialog link: a visible link with a download attribute on a blob, target _self. You tap it'],
    ['dialog-blank', 'Dialog link: a visible link with a download attribute on a blob, target _blank. You tap it'],
    ['url-download', 'Control: a visible link with a download attribute on a plain file URL, no blob. You tap it']
  ];

  function el(tag, props, text) {
    var e = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) { e[k] = props[k]; });
    if (text) e.textContent = text;
    return e;
  }

  var out = el('pre', { id: 'out' });
  function log(m) { out.textContent += m + '\n'; }

  document.addEventListener('securitypolicyviolation', function (e) {
    log('CSP VIOLATION in this document: ' + e.violatedDirective + ' blocked ' + e.blockedURI);
  });

  function anchor(href) { var a = document.createElement('a'); a.href = href; return a; }

  function run(variant, slot) {
    var name = 'sample.csv';
    slot.textContent = '';
    log('--- ' + variant);

    if (variant === 'url-download') {
      var u = anchor(name);
      u.download = name;
      u.id = 'dlg-' + variant;
      u.textContent = 'Tap to download (' + variant + ')';
      u.style.fontSize = '18px';
      slot.appendChild(u);
      log('Tap the link.');
      return;
    }

    var blobUrl = URL.createObjectURL(new Blob(['a,b\n1,2\n'], { type: 'text/csv' }));
    if (variant === 'oneclick') {
      var a = anchor(blobUrl);
      a.style.display = 'none';
      a.download = name;
      document.body.appendChild(a);
      a.click();
      URL.revokeObjectURL(blobUrl);
      document.body.removeChild(a);
      log('clicked hidden download anchor');
    } else {
      var d = anchor(blobUrl);
      d.id = 'dlg-' + variant;
      d.download = name;
      d.target = variant === 'dialog-self' ? '_self' : '_blank';
      d.textContent = 'Tap to download (' + variant + ')';
      d.style.fontSize = '18px';
      slot.appendChild(d);
      log('Tap the link.');
    }
  }

  VARIANTS.forEach(function (v) {
    var row = el('div', { className: 'row' });
    var btn = el('button', { id: 'run-' + v[0] }, 'Run ' + v[0]);
    var slot = el('div', { id: 'slot-' + v[0] });
    btn.addEventListener('click', function () { run(v[0], slot); });
    row.appendChild(btn);
    row.appendChild(el('div', { className: 'what' }, v[1]));
    row.appendChild(slot);
    document.body.appendChild(row);
  });
  document.body.appendChild(out);
})();
