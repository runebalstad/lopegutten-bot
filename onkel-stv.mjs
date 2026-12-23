// Stavanger-#1-runner for Onkel-Akan (basert på onkel/ach-imp.mjs).
// Mål: bygge Stavanger-verdi over listetoppen (Thorstb 41,37 mrd 21.12) og sky-synce FØRST da.
// Usage: node onkel-stv.mjs [minutter]   Stop nå: touch onkel/STOP-stv
// Regel: «TO SPILL, ÉN SPILLER» → STOPP (aldri velg). Kortkoder aldri i loggen.
import os from 'node:os';
import { createRequire } from 'node:module';
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
try { os.setPriority(0, 19) } catch (_) {}

const puppeteer = (await import(createRequire(new URL('file://' + process.cwd() + '/package.json')).resolve('puppeteer-core'))).default;
const D = '/home/ai/.local/share/lopegutten-bot', O = `${D}/onkel`, LOG = `${O}/stv.log`;
const MIN = Number(process.argv[2] || 600);
const STV_MAL = Number(process.env.LG_STV_MAL || 41.4e9); // sky-sync kun når verdien slår #1
const STV_TAK = Number(process.env.LG_STV_TAK || 42e9);   // ach3 bygger til denne verdien
const say = (...a) => { const l = new Date().toTimeString().slice(0, 8) + ' ' + a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); console.log(l); try { appendFileSync(LOG, l + '\n') } catch (_) {} };
const sleep = ms => new Promise(r => setTimeout(r, ms));
if (existsSync(`${O}/STOP-stv`)) { say('STOP-stv finnes'); process.exit(3) }
if (!process.env.LG_PROFILE) { say('LG_PROFILE mangler'); process.exit(5) }

const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: true, userDataDir: process.env.LG_PROFILE, protocolTimeout: 240000, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', ...(process.env.LG_PROXY ? ['--proxy-server=' + process.env.LG_PROXY] : [])] });
const page = (await browser.pages())[0] || await browser.newPage();
page.setDefaultTimeout(60000);
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await page.goto('https://lopegutten.com/', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => typeof store !== 'undefined' && typeof loadSave === 'function' && typeof impResume === 'function', { timeout: 120000 });
await sleep(4000);

// konflikt: STOPP, aldri velg (husregel 4)
const cf = await page.evaluate(() => { const v = document.querySelector('#veil'); return !!(v && !v.hidden && /TO SPILL|to spill/i.test(v.innerText || '')) });
if (cf) { say('TO SPILL, ÉN SPILLER — stopper uten å velge'); await browser.close(); process.exit(5) }

const tab = { evaluate: (fn, arg) => page.evaluate(fn, arg), select: (s, v) => page.select(s, v), fill: async (s, v) => { await page.type(s, v) } };
globalThis.browser = { tab: () => tab }; globalThis.print = () => {}; globalThis.tab = tab;
globalThis.say = say; globalThis.EX_SAY = s => say(s);
globalThis.EX_CFG = { deposit: false, stvTak: STV_TAK };
for (const f of ['bot.js', 'bergen.js', 'tromso.js', 'extra.js', 'ach2.js', 'ach3.js']) (0, eval)(readFileSync(new URL('file://' + process.cwd() + '/' + f), 'utf8'));
globalThis.COAST = false; globalThis.LATE_TRADE = true; globalThis.TRIBUTE = false;
globalThis.endgameStep = async () => null;

await globalThis.closeAll();
const res = await page.evaluate(() => { if (!impSaved()) return 'ingen saveI'; impResume(); return 'ok' });
if (res !== 'ok') { say('Ingen Imperiet-lagring på profilen — stopper'); await browser.close(); process.exit(4) }
await sleep(4000); await globalThis.closeAll();

const st = () => page.evaluate(() => S ? { nick: S.dyn && S.dyn.nick, day: S.day, imp: !!S.imp, over: !!S.over, kr: Math.round((S.money || 0) / 1e6) + 'M', stv: S.stv ? Math.round(((typeof stvGoals === 'function' ? stvGoals().val : S.stv.val) || 0) / 1e9 * 100) / 100 + ' mrd' : 'ikke startet' } : null);
const stvVal = () => page.evaluate(() => { try { if (typeof S === 'undefined' || !S || !S.stv) return 0; return Math.round((typeof stvGoals === 'function' ? stvGoals().val : S.stv.val) || 0) } catch (_) { return 0 } });
const trykk = async (grunn) => { // sky-sync KUN når vi slår listetoppen (svakere save overskriver listeraden!)
  const v = await stvVal().catch(() => 0);
  if (v >= STV_MAL) { await page.evaluate(async () => { try { if (S && !S.over) { saveGame(); await skyPush('saveI') } } catch (e) {} }); say('SKY-PUSH', grunn, Math.round(v / 1e9 * 100) / 100 + ' mrd — #1-slag!') }
  else say('IKKE-SYNC', grunn, 'verdi ' + Math.round(v / 1e9 * 100) / 100 + ' mrd < mål ' + Math.round(STV_MAL / 1e9 * 100) / 100 + ' mrd');
};
say('START', await st());
setInterval(() => say('HB'), 45000);
let lastDay = -1, sameDay = 0, stuck = 0, lastPush = 0;
const stopAt = Date.now() + MIN * 60000;
async function reattach() {
  try {
  try { const old = page; page = await browser.newPage(); try { await old.close() } catch (_) {} } catch (_) { page = await browser.newPage() }
  page.setDefaultTimeout(60000);
  await page.goto('https://lopegutten.com/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => typeof store !== 'undefined' && typeof impResume === 'function', { timeout: 120000 });
  await sleep(4000);
  await page.evaluate(() => { try { if (impSaved()) impResume(); else if (!document.querySelector('#title').hidden) resumeGame() } catch (e) {} });
  await sleep(3500); return true;
  } catch (e) { try { say('re-attach feil: ' + String(e).slice(0, 70)) } catch (_) {} ; try { await browser.close() } catch (_) {}; return false }
}
while (Date.now() < stopAt) {
  if (existsSync(`${O}/STOP-stv`)) { say('STOP-fil'); break }
  if (Date.now() - lastPush > 10 * 60000) { lastPush = Date.now(); await trykk('10-min') }
  const rr = await globalThis.run(120, null).catch(e => ({ stop: 'err', msg: String(e).slice(0, 80) }));
  try { await page.evaluate(() => { try { if (S && !S.over) saveGame() } catch (e) {} }) } catch (e) { say('ramme-feil — re-attach'); if (!(await reattach())) { say('re-attach feilet — stopper'); break } }
  let s; try { s = await st() } catch (e) { say('lese-feil — re-attach'); if (!(await reattach())) { say('re-attach feilet — stopper'); break } }
  if (!s || s.over) { say('FERDIG/game over', s); break }
  if (s.day === lastDay) {
    sameDay++;
    if (sameDay >= 4) {
      const diag = await globalThis.info2();
      say('SPIN-WARN', { day: s.day, sameDay, stop: rr.stop, slip: diag ? { cls: diag.cls, title: diag.title, btns: diag.btns && diag.btns.slice(0, 4) } : null });
      if (sameDay >= 10) { say('SPIN-ABORT: dag ' + s.day); await trykk('abort'); await browser.close(); process.exit(6) }
      if (diag) { try { await globalThis.fallback(diag) } catch (_) {} }
      try { await globalThis.closeAll() } catch (_) {}
      await sleep(800);
    }
  } else {
    if (lastDay < 0 || Math.floor(s.day / 90) !== Math.floor(lastDay / 90)) say('TICK', s, await globalThis.acCheck ? '' : '');
    lastDay = s.day; sameDay = 0;
  }
  if (rr.stop === 'decide' || rr.stop === 'stuck') { const i = await globalThis.info2(); say('STOP', i && i.title, i && i.btns) }
  await sleep(150);
}
say('END', await st().catch(() => null));
await trykk('slutt');
await browser.close();
