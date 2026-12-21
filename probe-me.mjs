import puppeteer from 'puppeteer-core';
const PROFILE = process.argv[2];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', userDataDir: PROFILE, headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--window-size=420,900'] });
try {
  const page = (await browser.pages())[0] || await browser.newPage();
  await page.goto('https://lopegutten.com/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => typeof store !== 'undefined' && typeof gPost !== 'undefined', { timeout: 120000 });
  await new Promise(z => setTimeout(z, 8000));
  const me = await page.evaluate(async () => {
    const m = await gPost('me');
    const g = m.gang || {};
    return { respToday: m.respToday, monthPaid: g.monthPaid, monthResp: g.monthResp, paid: g.paid, kasse: g.kasse, role: m.role, rank: g.rank };
  });
  console.log(PROFILE.split('card-')[1].slice(0, 8), JSON.stringify(me));
} catch (e) { console.log('FEIL', String(e && e.message || e).slice(0, 140)) }
finally { await new Promise(z => setTimeout(z, 1200)); await browser.close().catch(() => {}) }
