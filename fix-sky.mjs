// Tvinger lokal lagring for et slot ut til skyen (løser bot-vs-bot-gaffel manuelt).
import puppeteer from 'puppeteer-core';
const PROFILE = process.argv[2], SLOT = process.argv[3] || 'save';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', userDataDir: PROFILE, headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--window-size=420,900'] });
try {
  const page = (await browser.pages())[0] || await browser.newPage();
  await page.goto('https://lopegutten.com/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => typeof store !== 'undefined', { timeout: 120000 });
  await new Promise(z => setTimeout(z, 4000));
  const r = await page.evaluate(async (slot) => {
    const d = store.get('skyDirty', {}); d[slot] = 1; store.set('skyDirty', d);
    const rev0 = (store.get('skyRev', {})[slot]);
    try { await skyPush(slot, true) } catch (e) { return 'skyPush feil: ' + e }
    return { rev0, rev1: (store.get('skyRev', {})[slot]), dirtyEtter: store.get('skyDirty', {})[slot] || 0 };
  }, SLOT);
  console.log(PROFILE.split('card-')[1], SLOT, JSON.stringify(r));
} catch (e) { console.log('FEIL', String(e).slice(0, 120)) }
finally { await new Promise(z => setTimeout(z, 2000)); await browser.close().catch(() => {}) }
