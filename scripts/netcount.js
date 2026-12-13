// Counts what each main page asks the network for, on the live site, as the test account (docs/STANDARDS.md budgets).
//   node scripts/netcount.js          (needs Playwright: in DJ's cloud sessions, NODE_PATH=$(npm root -g) node scripts/netcount.js)
// Read only: saves are answered locally and never reach the server. Takes about 3 minutes. Prints, per page, the
// number of requests by host, the data as sent, and any address fetched more than once. ESPN's sizes show as 0 in
// some setups; its request counts are right. Run it on a night with live games to compare with the Dec 12, 2026 baseline.
const { chromium, devices } = require('playwright');
// The test account's passcode: SLATE_PASS, or DJ's Claude project file. Never put it in the repo.
const fs = require('fs');
const pw = (process.env.SLATE_PASS || (fs.existsSync('/mnt/project-files/test-account/passcode') ? fs.readFileSync('/mnt/project-files/test-account/passcode', 'utf8') : '')).trim();
if (!pw) { console.error('Set SLATE_PASS to the test account passcode'); process.exit(1); }
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 14'], serviceWorkers: 'block' });
  await ctx.addInitScript("try{localStorage.setItem('slate-view-only','1');sessionStorage.setItem('slate-uname-later','1')}catch(e){}");
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page); await cdp.send('Network.enable');
  let reqs = [], sizes = {};
  cdp.on('Network.requestWillBeSent', e => reqs.push({ id: e.requestId, url: e.request.url, m: e.request.method }));
  cdp.on('Network.loadingFinished', e => { sizes[e.requestId] = e.encodedDataLength; });
  await page.route('**/api/save', r => r.fulfill({ status: 200, body: '{"ok":true}' }));
  await page.route('**/rpc/save_doc', r => r.fulfill({ status: 200, body: 'null' }));
  const snap = (label) => {
    const by = {}; let tot = 0;
    for (const r of reqs) { const h = new URL(r.url).host + (r.url.includes('/api/') ? new URL(r.url).pathname : ''); const s = sizes[r.id] || 0; by[h] = by[h] || [0, 0]; by[h][0]++; by[h][1] += s; tot += s; }
    console.log(label, 'requests', reqs.length, 'KB', Math.round(tot / 1024), JSON.stringify(Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v[0] + '/' + Math.round(v[1] / 1024) + 'KB']))));
    const dup = {}; reqs.forEach(r => { if (r.m === 'GET') dup[r.url] = (dup[r.url] || 0) + 1; });
    const d = Object.entries(dup).filter(x => x[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[1] + 'x ' + x[0].slice(0, 110));
    if (d.length) console.log('   repeats:', d.join('\n            '));
    reqs = []; sizes = {};
  };
  const t0 = Date.now();
  await page.goto('https://slate.djvillhard.workers.dev/#pass=' + pw, { waitUntil: 'domcontentloaded' });
  const dcl = Date.now() - t0;
  await page.waitForTimeout(8000);
  const nav = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; const p = performance.getEntriesByType('paint').map(x => x.name + '=' + Math.round(x.startTime)); return { ttfb: Math.round(n.responseStart), dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), paint: p, dom: document.querySelectorAll('*').length, v: window.SLATE_VERSION || '' }; });
  console.log('first load', JSON.stringify(nav), 'dcl wall', dcl);
  snap('slate (first load, 8s)');
  for (const v of ['games', 'news', 'tv', 'teams', 'moments', 'settings']) {
    await page.evaluate(k => SlateApp.go(k), v); await page.waitForTimeout(6000); snap(v + ' (6s)');
  }
  await page.evaluate(() => SlateApp.go('lineup')); await page.waitForTimeout(2000); reqs = []; sizes = {};
  await page.waitForTimeout(60000); snap('slate idle 60s');
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { get: () => 'hidden' }); Object.defineProperty(document, 'hidden', { get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(3000); reqs = []; sizes = {};
  await page.waitForTimeout(60000); snap('hidden 60s');
  await b.close();
})();
