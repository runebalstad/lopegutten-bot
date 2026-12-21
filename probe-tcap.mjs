// Finner dagens gjenværende tributt-rom ved bisecting (alle ok-betalinger lander i kassa).
import puppeteer from 'puppeteer-core';
const PROFILE = process.argv[2];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', userDataDir: PROFILE, headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--window-size=420,900'] });
try {
  const page = (await browser.pages())[0] || await browser.newPage();
  await page.goto('https://lopegutten.com/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => typeof store !== 'undefined' && typeof gPost !== 'undefined', { timeout: 120000 });
  await new Promise(z => setTimeout(z, 8000));
  let lo = 0, hi = 1e8; // antatt grense et sted i (lo, hi]
  const me = await page.evaluate(async () => { const m = await gPost('me'); return { resp: m.respToday, kasse: m.gang.kasse } });
  console.log('start:', JSON.stringify(me));
  for (let i = 0; i < 12; i++) {
    const amt = Math.floor((lo + hi) / 2);
    if (amt < 1e6 || amt > 1e8) break;
    const r = await page.evaluate(async a => {
      const r = await gPost('tribute', { amount: a });
      return { ok: !!(r && r.ok), err: r && r.err, resp: r && r.resp };
    }, amt);
    if (r.ok) { lo = amt; console.log(`ok  ${amt / 1e6} mill (resp +${r.resp}) — rom ≥ ${(lo / 1e6).toFixed(1)} mill`) }
    else { hi = amt; console.log(`nei ${amt / 1e6} mill (${r.err}) — rom < ${(hi / 1e6).toFixed(1)} mill`); }
    if (hi - lo < 2e6) break;
  }
  const end = await page.evaluate(async () => { const m = await gPost('me'); return { resp: m.respToday, kasse: m.gang.kasse } });
  console.log('slutt:', JSON.stringify(end), '— dagens rom funnet ≈', (lo / 1e6).toFixed(1), 'mill + start');
} catch (e) { console.log('FEIL', String(e && e.message || e).slice(0, 160)) }
finally { await new Promise(z => setTimeout(z, 1500)); await browser.close().catch(() => {}) }
