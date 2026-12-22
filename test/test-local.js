// Serves the repo root on a local port and runs every variant in Playwright browsers.
// Usage: NODE_PATH=<dir with playwright> node test/test-local.js [webkit,chromium]
const http = require('http');
const fs = require('fs');
const path = require('path');
const playwright = require('playwright');

const ROOT = path.join(__dirname, '..');
const PORT = 4010;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.csv': 'text/csv', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const p = new URL(req.url, 'http://x').pathname.replace(/^\/+/, '') || 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(fs.readFileSync(f));
});

const PAGES = ['top-default', 'iframe-default', 'top-permissive', 'iframe-permissive'];
const VARIANTS = ['oneclick', 'nodownload', 'dialog-self', 'dialog-blank', 'url-download', 'data-url', 'sw-download', 'sw-download-auto', 'share'];
const SECOND_CLICK = new Set(['dialog-self', 'dialog-blank', 'url-download', 'data-url', 'sw-download']);
const names = (process.argv[2] || 'webkit,chromium').split(',');
if (process.argv[3]) {
  const only = process.argv[3].split(',');
  VARIANTS.splice(0, VARIANTS.length, ...VARIANTS.filter((v) => only.includes(v)));
}

async function runCase(browser, page_, variant, type) {
  const ctx = await browser.newContext({ acceptDownloads: true });
  const page = await ctx.newPage();
  const downloads = [];
  const hook = (p) => p.on('download', (d) => downloads.push(d.suggestedFilename()));
  hook(page);
  ctx.on('page', (p) => { if (p !== page) hook(p); });
  try {
    await page.goto(`http://localhost:${PORT}/${page_}.html`);
    let frame = page.mainFrame();
    if (page_.startsWith('iframe')) {
      for (let i = 0; i < 40 && frame === page.mainFrame(); i++) {
        frame = page.frames().find((f) => f.url().endsWith('/viz.html')) || frame;
        await page.waitForTimeout(100);
      }
    }
    await frame.selectOption('#variant', variant);
    await frame.selectOption('#type', type);
    await frame.click('#go');
    if (SECOND_CLICK.has(variant)) await frame.click('#dlg', { timeout: 4000 });
    await page.waitForTimeout(2000);
    let logs = '';
    for (const f of page.frames()) {
      try { logs += await f.evaluate(() => document.body.innerText); } catch (e) { /* navigated away */ }
    }
    if (downloads.length) return 'DOWNLOAD';
    if (logs.includes('CSP VIOLATION')) return 'CSP-BLOCKED';
    return 'NOTHING';
  } catch (e) {
    return 'ERROR';
  } finally {
    await ctx.close();
  }
}

(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  for (const n of names) {
    const browser = await playwright[n].launch();
    console.log(`\n=== ${n} ${browser.version()} ===`);
    console.log('variant/type'.padEnd(26) + PAGES.map((p) => p.padEnd(20)).join(''));
    for (const v of VARIANTS) for (const t of ['csv', 'png']) {
      const cells = [];
      for (const p of PAGES) cells.push((await runCase(browser, p, v, t)).padEnd(20));
      console.log(`${v}/${t}`.padEnd(26) + cells.join(''));
    }
    await browser.close();
  }
  server.close();
})();
