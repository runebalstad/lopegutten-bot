// Adopterer serverens lagring i «To spill, én spiller»-dialogen («FORTSETT DET FRA PC-EN»).
import puppeteer from 'puppeteer-core';
const PROFILE = process.argv[2];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', userDataDir: PROFILE, headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--window-size=420,900'] });
try {
  const page = (await browser.pages())[0] || await browser.newPage();
  await page.goto('https://lopegutten.com/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => typeof store !== 'undefined', { timeout: 120000 });
  await new Promise(z => setTimeout(z, 9000));
  for (let i = 0; i < 6; i++) {
    let r;
    try {
      r = await page.evaluate(() => {
        const slip = document.querySelector('#slip.skyslip');
        if (!slip) return 'ingen-dialog';
        const btn = [...slip.querySelectorAll('button')].find(b => /FORTSETT DET FRA|PC-EN/i.test(b.innerText));
        if (!btn) return 'ingen-fortsett-knapp: ' + [...slip.querySelectorAll('button')].map(b => b.innerText).join(' | ');
        btn.click(); return 'klikket FORTSETT';
      });
    } catch (_) { r = 'kontekst-død (reload) — sjekk på nytt' }
    console.log(i, r);
    if (r === 'ingen-dialog' && i >= 2) break;
    await new Promise(z => setTimeout(z, 3000));
  }
  const end = await page.evaluate(() => ({ dirty: store.get('skyDirty', {}), slip: !!document.querySelector('#slip.skyslip') }));
  console.log(JSON.stringify(end));
} catch (e) { console.log('FEIL', String(e && e.message || e).slice(0, 140)) }
finally { await new Promise(z => setTimeout(z, 1500)); await browser.close().catch(() => {}) }
