// Checks the service worker keeps the app working when the site is offline or returning errors.
//   node tests/offline.js
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
let mode = 'ok';   // 'ok' | '404' | '500' | 'down'
const server = http.createServer((req, res) => {
  if (mode === 'down') { req.socket.destroy(); return; }
  let file = decodeURIComponent(req.url.split('?')[0]).replace(/^\/driver-clock/, '');
  if (file === '/' || file === '') file = '/index.html';
  if (mode !== 'ok') { res.writeHead(mode === '404' ? 404 : 500, { 'Content-Type': 'text/html' }); res.end('<h1>Site not found</h1>'); return; }
  const full = path.join(ROOT, file);
  if (!full.startsWith(ROOT) || !fs.existsSync(full)) { res.writeHead(404); res.end('nope'); return; }
  const type = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' }[path.extname(full)] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  fs.createReadStream(full).pipe(res);
});

let fails = 0;
const check = (n, c, x = '') => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${!c && x ? '  -> ' + x : ''}`); };

server.listen(0, async () => {
  const url = `http://localhost:${server.address().port}/driver-clock/`;
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto(url);
  await p.waitForFunction(() => navigator.serviceWorker.controller || document.getElementById('offlinePill').style.display === 'inline-block', null, { timeout: 10000 });
  await p.reload();
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 });
  check('service worker in control', true);
  for (const m of ['404', '500', 'down']) {
    mode = m;
    await p.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
    const title = await p.title().catch(() => '');
    const hasApp = await p.evaluate(() => !!document.getElementById('heroCard')).catch(() => false);
    check(`site ${m === 'down' ? 'unreachable' : 'returning ' + m}: app still loads`, hasApp && title === 'GB Driver Duty Clock', title);
  }
  mode = 'ok';
  await p.reload();
  check('site back: app loads normally', await p.evaluate(() => !!document.getElementById('heroCard')));
  mode = '404';
  await p.reload({ waitUntil: 'domcontentloaded' });
  check('saved copy was not overwritten by the error page', await p.evaluate(() => !!document.getElementById('heroCard')));
  await b.close();
  server.close();
  console.log(fails ? `\n${fails} failed` : '\nall passed');
  process.exit(fails ? 1 : 0);
});
