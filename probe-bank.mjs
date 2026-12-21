import puppeteer from 'puppeteer-core';
const PROFILE = process.argv[2];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', userDataDir: PROFILE, headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--window-size=420,900'] });
try {
  const page = (await browser.pages())[0] || await browser.newPage();
  await page.goto('https://lopegutten.com/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => typeof store !== 'undefined', { timeout: 120000 });
  await new Promise(z => setTimeout(z, 7000));
  const r = await page.evaluate(() => {
    const f = k => { try { const v = store.get(k, null); return v && v.S ? { swiss: v.S.swiss || null, money: Math.round(v.S.money) } : null } catch (_) { return null } };
    return { save: f('save'), saveI: f('saveI') };
  });
  console.log(PROFILE.split('card-')[1].slice(0, 8), JSON.stringify(r));
} catch (e) { console.log('FEIL', String(e && e.message || e).slice(0, 140)) }
finally { await new Promise(z => setTimeout(z, 1200)); await browser.close().catch(() => {}) }
