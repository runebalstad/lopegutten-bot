// Diagnostikk: hvorfor bidrar jobb-steppen 0? Kjører run-løkka på ett kort med full logging.
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const CODE = (process.argv[2] || '5UQW4DK5Y5UC').toUpperCase();
const PROFILE = `/home/ai/.local/share/lopegutten-bot/card-${CODE}`;
const tag = CODE.slice(0, 4);
const say = (...a) => process.stdout.write(`[${tag}] ` + a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ') + '\n');
console.log = say;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium', headless: true, userDataDir: PROFILE, protocolTimeout: 180000,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
});
const page = (await browser.pages())[0] || await browser.newPage();
page.setDefaultTimeout(60000);
page.on('pageerror', err => say('PAGEERR', String(err).slice(0, 200)));
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await page.goto('https://lopegutten.com/', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => typeof restoreDialog === 'function' && typeof store !== 'undefined' && typeof gPost === 'function' && typeof skyPull === 'function', { timeout: 120000 });

if (await page.evaluate(() => store.get('cardCode', '')) !== CODE) {
  await page.evaluate(code => { restoreDialog(code); return 0 }, CODE);
  await page.waitForSelector('#kIn');
  for (let i = 0; i < 10 && await page.evaluate(() => store.get('cardCode', '')) !== CODE; i++) {
    await page.evaluate(() => { const go = document.querySelector('#kGo'); if (go && !go.disabled) go.click() });
    await sleep(1500);
  }
  if (await page.evaluate(() => store.get('cardCode', '')) !== CODE) throw new Error('card not linked');
}

const shim = {
  evaluate: (fn, arg) => page.evaluate(fn, arg),
  select: (sel, value) => page.select(sel, value),
  fill: async sel => { await page.$eval(sel, el => { el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })) }) },
  type: (sel, text) => page.type(sel, text, { delay: 15 }),
};
globalThis.browser = { tab: () => shim };
globalThis.print = () => {};
(0, eval)(readFileSync(join(ROOT, 'bot.js'), 'utf8'));
globalThis.COAST = false;
globalThis.LATE_TRADE = true;
const baseRoute = globalThis.route;
globalThis.route = gi => (!gi.imp && gi.day >= 3560 ? (gi.flire === 'se' ? 'pl' : 'se') : baseRoute(gi));

// gjenbruk gang.mjs sin spill-start (eksisterende save)
const enter = async () => {
  for (let k = 0; k < 30; k++) {
    const r = await page.evaluate(() => {
      if (typeof S !== 'undefined' && S && !S.over) return 'in';
      const res = resumeGame ? resumeGame(false) : 'no-resume';
      return res === false ? 'nosave' : 'tried';
    });
    if (r === 'in') return true;
    if (r === 'nosave') { say(' Ingen save'); return false }
    await sleep(1500);
  }
  return false;
};
// NB: gang.mjs sin evaluate har signatur (preferImp) – her holder enkel variant
await enter();
if (!(await page.evaluate(() => typeof S !== 'undefined' && S && !S.over))) { say('IKKE I SPILL'); await browser.close(); process.exit(2) }
const E = (fn, ...a) => page.evaluate(fn, ...a);
const game = () => E(() => ({ day: S.day, money: Math.round(S.money), rank: S.rankIdx, inv: S.inv || {}, heat: S.heat || 0 }));
say('GAME', await game());

// gjengjobb-status
const gang = () => page.evaluate(async () => {
  const d = await gPost('me');
  return d && d.ok && d.gang ? { job: d.job && { kind: d.job.kind, good: d.job.good, prog: d.job.prog, target: d.job.target, perDay: d.job.perDay, myToday: d.job.myToday } } : null;
});
const G = await gang();
say('GANG', G);

// GQ-tilstand i spillet
say('GQ', await E(() => (typeof GQ !== 'undefined') ? { sale: GQ.sale, fight: GQ.fight, good: GQ.good, gMember: typeof gMember === 'function' ? !!gMember() : 'ingen fn' } : 'GQ FINNES IKKE'));

// 6 runder med run(40) med full logging av ut
for (let i = 0; i < 6; i++) {
  const g0 = await game();
  const r = await globalThis.run(40, async () => false); // aldri stopp – se hva den gjør på 40 steg
  const g1 = await game();
  say(`RUN${i} stop=${r.stop} dag ${g0.day}→${g1.day} kr ${g0.money}→${g1.money}`, 'out:', r.out.slice(0, 12));
  say('GQ nå', await E(() => ({ sale: GQ.sale, good: GQ.good })));
}
say('SLUTT', await game(), await gang());
await browser.close();
