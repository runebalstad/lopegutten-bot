// Rekordsalg på Onkel-Akan (Imperiet, Gudfar): fyll lageret uten å selge, ligg lavt til midten av mai,
// og ta hele salget på én dag i 15.–19. mai (lørdag 19. mai 2040 er beste dag: helg × mai-uka).
// Bare spillets egne knapper. Bruk: node rekord-akan.mjs [plan|kjør] [minutter]
//   plan : leser tilstanden og skriver planen, klikker ingenting
//   kjør : spiller planen til salget er gjort eller tida er ute
import puppeteer from 'puppeteer-core';
import { sikkerSlutt } from './sikker-slutt.mjs';
import { appendFileSync, readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PROFILE = process.env.LG_PROFILE || '/home/rune/.local/share/lopegutten-bot/chrome';
const CARD4 = '6YEG'; // Onkel-Akan
const MODE = process.argv[2] || 'plan';
const MINUTES = Number(process.argv[3] || 240);
const REC = Number(process.env.LG_REC || 72579319); // rekorden som skal slås


const LOGD = '/home/rune/.local/share/lopegutten-bot/onkel'; mkdirSync(LOGD, { recursive: true });
const LOGF = `${LOGD}/rekord.log`;
const say = (...a) => { const l = new Date().toISOString().slice(11, 19) + ' ' + a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); process.stdout.write(l + '\n'); appendFileSync(LOGF, l + '\n') };
console.log = say;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: true, userDataDir: PROFILE, handleSIGINT: false, handleSIGTERM: false, protocolTimeout: 600000, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
const page = (await browser.pages())[0] || await browser.newPage();
page.setDefaultTimeout(60000);
const close = sikkerSlutt({ browser, page, say, lagre: async () => { try { if (S && S.imp && !S.over) { saveGame(); await skyPush('saveI'); await skyPush('prof') } } catch (e) {} } });
page.on('pageerror', e => say('PAGEERR', String(e).slice(0, 200)));
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await page.goto('https://lopegutten.com/', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => typeof impResume === 'function' && typeof store !== 'undefined', { timeout: 120000 });
await sleep(3000);
const card = await page.evaluate(() => (store.get('cardCode', '') || '').slice(0, 4));
if (card !== CARD4) { say('FEIL KORT', card, '– stopper'); await close(); process.exit(2) }
for (let n = 0; n < 6; n++) {
  // «TO SPILL, ÉN SPILLER»: aldri velge – bare stoppe
  if (await page.evaluate(() => { const v = document.querySelector('#veil'); return !!(v && !v.hidden && /TO SPILL|TWO GAMES/i.test(document.querySelector('#slip')?.innerText || '')) })) {
    // Bare når eieren har sagt ja for akkurat denne kjøringen (LG_CONFLICT=pc): fortsett det nyeste spillet fra den andre enheten.
    if (process.env.LG_CONFLICT !== 'pc') { say('KONFLIKT – stopper uten å velge'); await close(); process.exit(5) }
    const t = await page.evaluate(() => { const b = [...document.querySelectorAll('#slip footer button, #slip .body button')].find(b => /FORTSETT DET FRA/i.test(b.innerText)); if (!b) return null; b.click(); return b.innerText.trim() });
    say('KONFLIKT – valgte', t); if (!t) { await close(); process.exit(5) }
    await sleep(4000); continue;
  }
  const c = await page.evaluate(() => { const v = document.querySelector('#veil'); if (!v || v.hidden) return null; const b = [...document.querySelectorAll('#slip footer button')].filter(b => !b.disabled); const x = b.find(b => /SENERE|LUKK|OK|FORTSETT/i.test(b.innerText)) || b[0]; if (x) { x.click(); return x.innerText } return 'none' });
  if (!c) break; await sleep(1000);
}
if (MODE === 'plan') await page.evaluate(() => { window.saveGame = () => {}; window.skyPush = async () => {} }); // plan: ingen lagring
await page.evaluate(() => impResume());
await sleep(4000);
if (!(await page.evaluate(() => !!(S && S.imp && !S.over && S.rankIdx === 5)))) { say('Fant ikke Gudfar-spillet i Imperiet – stopper'); await close(); process.exit(3) }

const tab = { evaluate: (fn, a) => page.evaluate(fn, a), select: (s, v) => page.select(s, v), fill: async s => { await page.$eval(s, el => { el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })) }) }, type: (s, t) => page.type(s, t, { delay: 15 }) };
globalThis.browser = { tab: () => tab }; globalThis.tab = tab; globalThis.print = (...a) => say(...a); globalThis.EX_SAY = s => say('EX', s);
for (const f of ['bot.js', 'bergen.js', 'tromso.js', 'extra.js']) (0, eval)(readFileSync(join(ROOT, f), 'utf8'));
globalThis.COAST = false; globalThis.LATE_TRADE = true; globalThis.TRIBUTE = false; globalThis.BG_IMP = false; globalThis.TR = false; globalThis.NOPROT = true;
const E = (fn, a) => page.evaluate(fn, a);

// Mål per vare: det mest gata kan ta på beste dag (lørdag i mai-uka), maks 10 000.
const st0 = () => E((MINLEAD) => {
  // neste lørdag i 15.–19. mai som er minst 40 dager unna (tid til handleturer); mai-uka starter 15. mai samme år
  let dSale = null, y = dayDate(S.day).getFullYear();
  for (; y < dayDate(S.day).getFullYear() + 12 && dSale == null; y++) for (let d = 15; d <= 19; d++) { const n = dayOf(y, 5, d); if (dayDate(n).getDay() === 6 && n - S.day >= MINLEAD) { dSale = n; break } }
  const dWin = dSale - (dayDate(dSale).getDate() - 15);
  const DM = 20, CAP = 500 * DM, out = { day: S.day, date: dayDate(S.day).toISOString().slice(0, 10), money: Math.round(S.money), heat: Math.round(S.heat || 0), dSale, dWin, saleDate: dayDate(dSale).toISOString().slice(0, 10), goods: {} };
  for (const g of GOODS) {
    const dm = demMult(g.id), target = Math.min(CAP, Math.round(200 * DM * 1.5 * 1.5 * dm));
    out.goods[g.id] = { base: g.price, target, inv: S.inv[g.id] | 0, stash: (S.stash && S.stash[g.id]) | 0 };
  }
  out.countries = COUNTRIES.filter(c => !c.minRank || S.rankIdx >= c.minRank).map(c => ({ id: c.id, days: c.days, cost: c.cost, m: c.m }));
  return out;
}, Number(process.env.LG_MINLEAD ?? 40));
// salgsdagen låses ved start, så den ikke hopper et år når det er under 40 dager igjen
let FIX = null;
const st = async () => { const s = await st0(); if (FIX) Object.assign(s, FIX); return s };
const missing = s => Object.fromEntries(Object.entries(s.goods).map(([id, g]) => [id, Math.max(0, g.target - g.inv - g.stash)]));
const missVal = s => { const m = missing(s); return Object.entries(m).reduce((a, [id, n]) => a + n * s.goods[id].base, 0) };
function pickCountry(s) {
  const m = missing(s); let best = null;
  for (const c of s.countries) {
    const val = Object.keys(c.m).reduce((a, id) => a + (m[id] || 0) * s.goods[id].base * (1 - c.m[id]), 0); // forventet fortjeneste på det som mangler
    const score = val / (c.days * 2 + 4);
    if (val > 300000 && (!best || score > best.score)) best = { id: c.id, days: c.days, val: Math.round(val), score };
  }
  return best;
}

const s0 = await st(); FIX = { dSale: s0.dSale, dWin: s0.dWin, saleDate: s0.saleDate };
say('TILSTAND', { date: s0.date, salgsdag: s0.saleDate, money: s0.money, heat: s0.heat, dagerTilSalg: s0.dSale - s0.day, mangler: Math.round(missVal(s0)) });
for (const [id, g] of Object.entries(s0.goods)) say(' ', id.padEnd(3), 'mål', g.target, 'har', g.inv, '+ lager', g.stash);
say('FØRSTE TUR', pickCountry(s0));
if (MODE === 'plan') { await close(); process.exit(0) }

// ---- overstyringer: ingen salg før mai-uka, kjøp bare det som mangler ----
let trip = null, sold = false, salesBefore = null, clickDay = null; // sold blir sann først når spillet har bokført salget (S.st.sales øker)
globalThis.route = () => (trip && trip.id) || 'nl';
globalThis.buyDialogAct = async () => {
  const s = await st(), m = missing(s);
  const rows = await E(() => [...document.querySelectorAll('#slip tbody tr')].map(tr => { const n = tr.querySelector('input[type=number]'); if (!n) return null; const c = tr.querySelectorAll('td'); return { id: n.dataset.id, price: +c[1].innerText.replace(/\D/g, '') } }).filter(Boolean));
  let budget = Math.max(0, s.money - 4e6); // behold 4 mill til ventedager, muldyr og kausjon
  const q = {};
  for (const r of rows.filter(r => m[r.id] > 0 && r.price > 0).sort((a, b) => s.goods[b.id].base / b.price - s.goods[a.id].base / a.price)) {
    const n = Math.min(m[r.id], Math.floor(budget / r.price)); if (n > 0) { q[r.id] = n; budget -= n * r.price }
  }
  await E(q => { for (const [id, v] of Object.entries(q)) { const n = document.querySelector('#slip #n_' + id); if (!n) continue; n.value = v; n.dispatchEvent(new Event('input', { bubbles: true })) } }, q);
  const ok = await E(() => { const b = document.querySelector('#buyOk'); if (b && !b.disabled) { b.click(); return true } document.querySelector('#slip footer button').click(); return false });
  say('KJØP', trip && trip.id, q, ok ? '' : '(ingenting)'); trip = null;
  return 'buy ' + JSON.stringify(q);
};
globalThis.sellAct = async () => {
  const s = await st();
  const rows = await E(() => [...document.querySelectorAll('#slip tbody tr')].map(tr => { const n = tr.querySelector('input[type=number]'); if (!n || n.disabled) return null; const c = tr.querySelectorAll('td'); return { id: n.dataset.id, have: +c[1].innerText.replace(/\D/g, ''), demand: +(c[2].innerText.match(/\d+/) || [0])[0], price: +c[3].innerText.split(/[▲▼]/)[0].replace(/\D/g, '') } }).filter(Boolean));
  const sellable = rows.reduce((a, r) => a + Math.min(r.have, r.demand) * r.price, 0);
  const go = sellable > REC || s.day >= s.dSale;
  say('SALG?', s.date, 'kan selge for kr', sellable.toLocaleString('nb-NO'), go ? '→ SELGER' : '→ venter (rekord ' + REC.toLocaleString('nb-NO') + ')');
  if (!go) { await E(() => document.querySelector('#slip .x, #slip [data-x], #slip footer button')?.click()); await globalThis.closeAll(); return 'sell-skip' }
  await E(() => document.querySelector('#sellAll').click()); await sleep(200);
  await E(() => { const ok = document.querySelector('#sellOk'); if (ok && !ok.disabled) ok.click() });
  clickDay = s.day; salesBefore = await E(() => S.st.sales | 0); say('SALG KLIKKET – venter til spillet har bokført det'); return 'sell-clicked';
};
let lastSellCheck = -1;
globalThis.mainAction = async () => {
  if (salesBefore != null) { await sleep(1500); return "venter-på-salg" } // salget er i gang: ikke start noe nytt
  const s = await st(), m = missing(s);
  // 1) lager → koffert, så alt kan selges i ett salg
  const fromStash = Object.entries(s.goods).find(([id, g]) => g.stash > 0 && g.inv < g.target);
  if (fromStash) { say('LAGER→KOFFERT', fromStash[0], fromStash[1].stash); return await globalThis.stashMove(fromStash[0], 'case') }
  // 2) handletur så lenge det mangler noe verdt det, og turen rekker hjem før mai-uka
  const c = pickCountry(s);
  if (c && s.dWin - s.day <= 90 && s.day + c.days * 2 + 3 < s.dWin && s.money > 6e6) { trip = c; say('TUR', c, 'mangler', Math.round(missVal(s))); await E(() => document.querySelector('#aBuy').click()); return 'buy' }
  // 3) ligg lavt til mai-uka (søkelyset synker, lavere arrestrisiko på salget)
  if (s.day < s.dWin) {
    const left = s.dWin - s.day, w = left >= 7 ? 7 : 1;
    await E(() => document.querySelector('#layLowBtn').click()); await sleep(600);
    const ok = await E(w => { const b = document.querySelector(`#slip [data-w="${w}"]`); if (b && !b.disabled) { b.click(); return true } return false }, w);
    if (!ok) { await globalThis.closeAll(); return 'STUCK' }
    return 'laylow ' + w;
  }
  // 4) mai-uka: se på salget hver dag, selg ved rekord eller på lørdagen
  if (lastSellCheck !== s.day) { lastSellCheck = s.day; await E(() => document.querySelector('#aSell').click()); return 'sell' }
  await E(() => document.querySelector('#layLowBtn').click()); await sleep(600);
  const ok = await E(() => { const b = document.querySelector('#slip [data-w="1"]'); if (b && !b.disabled) { b.click(); return true } return false });
  if (!ok) { await globalThis.closeAll(); return 'STUCK' }
  return 'wait1';
};

// ---- kjør ----
const stopAt = Date.now() + MINUTES * 60000;
let decideN = 0;
while (Date.now() < stopAt && !sold) {
  const r = await globalThis.run(60, async () => (sold = salesBefore != null && await E(b => (S.st.sales | 0) > b, salesBefore)));
  await E(() => { try { if (S && !S.over) saveGame() } catch (e) {} });
  const s = await st();
  say('TICK', r.stop, { date: s.date, money: s.money, heat: s.heat, mangler: Math.round(missVal(s)) });
  if (r.stop === 'decide' || r.stop === 'stuck') { if (++decideN > 6) { say('STÅR FAST – stopper'); break } await globalThis.closeAll(); await sleep(3000) } else decideN = 0;
  if (await E(() => !S || S.over || !S.imp)) { say('Spillet er ikke lenger i Imperiet – stopper'); break }
  if (salesBefore != null && !sold && s.day > clickDay + 10) { say('Salget ble aldri bokført (trolig arrestert under salget) – stopper'); break }
}
await sleep(sold ? 8000 : 1000); // la rekord-beskjeden komme
const fin = await E(() => ({ date: dayDate(S.day).toISOString().slice(0, 10), money: Math.round(S.money), biggest: S.st && S.st.biggest }));
say(sold ? 'SOLGT' : 'SLUTT UTEN SALG', fin);
await E(async () => { try { saveGame(); await skyPush('saveI'); await skyPush('prof') } catch (e) {} });
await close();
