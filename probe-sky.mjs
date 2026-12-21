import puppeteer from 'puppeteer-core';
const PROFILE = process.argv[2];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', userDataDir: PROFILE, headless: true, args: ['--no-sandbox','--disable-gpu','--window-size=420,900'] });
try {
  const page = await browser.newPage();
  await page.goto('https://lopegutten.com/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => typeof store !== 'undefined', { timeout: 120000 });
  await new Promise(r => setTimeout(r, 6000));
  const dump = await page.evaluate(() => {
    const svInfo = (v) => { try { const f = window.svInfo || null; return f ? f(v) : null } catch (_) { return null } };
    const slot = k => { const v = store.get(k, null); if (!v || !v.S) return null; const s = v.S; return { day: s.day, over: !!s.over, imp: !!s.imp, money: Math.round(s.money), gid: s.gid, wk: !!s.wk } };
    const slip = document.querySelector('#slip.skyslip');
    return {
      skyDev: store.get('skyDev',''), cardCode: (store.get('cardCode','')||'').slice(0,4)+'…',
      rev: store.get('skyRev',{}), dirty: store.get('skyDirty',{}),
      save: slot('save'), saveI: slot('saveI'),
      dialog: slip ? slip.innerText.slice(0, 500) : null,
    };
  });
  console.log(JSON.stringify(dump, null, 1));
} finally { await browser.close() }
