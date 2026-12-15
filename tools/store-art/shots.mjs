import puppeteer from 'puppeteer-core';
import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
const only = process.argv[2];
const sets = {
  expect: { who: 'mom', look: 'jungle', pages: [['today', '/'], ['kicks', '/kicks', countKicks], ['names', '/care/names'], ['calendar', '/calendar'], ['lists', '/lists'], ['ready', '/care/ready']] },
  baby: { who: 'baby', look: 'classic', pages: [['today', '/'], ['baby', '/kicks'], ['highlights', '/care/highlights'], ['growth', '/care/growth'], ['more', '/more']] },
  crayon: { who: 'mom', look: 'crayon', pages: [['today', '/']] },
};
mkdirSync('raw', { recursive: true });
// Start counting and tap four times, so the picture shows the footprints on their path.
async function countKicks(p) {
  await p.evaluate(() => [...document.querySelectorAll('[role=button],button')].find((b) => /Start counting/.test(b.textContent))?.click());
  await new Promise((r) => setTimeout(r, 5000));
  for (let i = 0; i < 4; i++) { await p.mouse.click(206, 260); await new Promise((r) => setTimeout(r, 900)); }
  await new Promise((r) => setTimeout(r, 2500));
}
for (const [name, s] of Object.entries(sets)) {
  if (only && only !== name) continue;
  const dir = resolve('profile-' + name); rmSync(dir, { recursive: true, force: true });
  const b = await puppeteer.launch({ channel: 'chrome', headless: true, userDataDir: dir });
  const p = await b.newPage();
  await p.setViewport({ width: 412, height: 800, deviceScaleFactor: 2.5, isMobile: true, hasTouch: true });
  // Half past four in the afternoon, so the day looks lived in.
  await p.evaluateOnNewDocument(() => { const R = Date; const t = new R(); t.setHours(16, 30, 0, 0); const shift = t - R.now();
    window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + shift); } static now() { return R.now() + shift; } }; });
  p.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)));
  await p.goto(`http://localhost:8081/seed?who=${s.who}&look=${s.look}`, { waitUntil: 'domcontentloaded' });
  try { await p.waitForFunction(() => /SEEDED|FAILED/.test(document.body.innerText), { timeout: 120000 }); } catch {}
  console.log(name, (await p.evaluate(() => document.body.innerText)).slice(0, 300));
  for (const [n, url, act] of s.pages) {
    for (let i = 0; i < 4; i++) {
      await p.goto('about:blank'); await new Promise((r) => setTimeout(r, 2000));
      await p.goto('http://localhost:8081' + url, { waitUntil: 'domcontentloaded' });
      await new Promise((r) => setTimeout(r, 6000));
      if (!(await p.evaluate(() => /couldn.t be opened/.test(document.body.innerText)))) break;
    }
    if (act) await act(p);
    await p.screenshot({ path: `raw/${name}-${n}.png` });
  }
  await b.close();
}
