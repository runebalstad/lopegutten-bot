// Onkel-Akan rekordsalg → 1. plass på rekord.php (rk5, Desember 2026).
// Mål: ett EKTE salg > Rågerts 85 778 208 kr (mål 87 mill + margin), deretter sky-synk.
// Bygger på rekord-akan.mjs, men: (1) aldri salg under mål — sellWait-rerulling i dialogen,
// (2) håndterer forhandlings-modalen (ngScene): +30 % press, «HAN GIKK» = bare én dag tapt,
// (3) bokførings-sjekk på S.st.sales + S.sgx.rec før synk.
// Bruk: node onkel-rekord.mjs [minutter]   (env: LG_TARGET, LG_PROFILE)
import puppeteer from 'puppeteer-core';
import { appendFileSync, readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = dirname(fileURLToPath(import.meta.url));

const PROFILE = process.env.LG_PROFILE || '/home/ai/.local/share/lopegutten-bot/chrome';
const CARD4 = '6YEG'; // Onkel-Akan
const MINUTES = Number(process.argv[2] || 600);
const TARGET = Number(process.env.LG_TARGET || 87000000); // må over server-topp 85 778 208 (Rågert, rk5 des 2026)
const LOGD = '/home/ai/.local/share/lopegutten-bot/onkel'; mkdirSync(LOGD, { recursive: true });
const LOGF = `${LOGD}/rekord2.log`;
const say = (...a) => { const l = new Date().toISOString().slice(11, 19) + ' ' + a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); process.stdout.write(l + '\n'); appendFileSync(LOGF, l + '\n') };
console.log = say;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const LGP = process.env.LG_PROXY || '';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: true, userDataDir: PROFILE, protocolTimeout: 600000, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', ...(LGP ? ['--proxy-server=' + LGP] : [])] });
const page = (await browser.pages())[0] || await browser.newPage();
page.setDefaultTimeout(60000);
page.on('pageerror', e => say('PAGEERR', String(e).slice(0, 200)));
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await page.goto('https://lopegutten.com/', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => typeof store !== 'undefined' && typeof impResume === 'function', { timeout: 120000 });
await sleep(6000);
const card = await page.evaluate(() => (store.get('cardCode', '') || '').slice(0, 4));
if (card !== CARD4) { say('FEIL KORT', card, '– stopper'); await browser.close(); process.exit(2) }
for (let n = 0; n < 8; n++) {
  // «TO SPILL, ÉN SPILLER»: BEHOLD DETTE = eksisterende lokal lagring videre (husregel 3).
  // Det andre spillet blir reserve i en uke + «Tidligere lagringer» — ingenting slettes.
  const r = await page.evaluate(() => {
    const v = document.querySelector('#veil'); if (!v || v.hidden) return null;
    const slip = document.querySelector('#slip'); if (!slip) return null;
    const txt = slip.innerText || '';
    if (/TO SPILL|TWO GAMES/i.test(txt)) {
      const b = [...slip.querySelectorAll('button')].find(b => /BEHOLD DETTE|KEEP THIS/i.test(b.innerText));
      if (b) { b.click(); return 'BEHOLD DETTE' } return 'konflikt-uten-knapp';
    }
    const bs = [...slip.querySelectorAll('footer button')].filter(b => !b.disabled);
    const x = bs.find(b => /SENERE|LUKK|OK|FORTSETT|VIDERE/i.test(b.innerText)) || (bs.length === 1 ? bs[0] : null);
    if (x) { x.click(); return x.innerText.trim().slice(0, 30) } return null;
  });
  if (!r) break; say('DIALOG', r); await sleep(1500);
}
await page.evaluate(() => impResume());
await sleep(5000);
if (!(await page.evaluate(() => !!(S && S.imp && !S.over && S.rankIdx === 5)))) { say('Fant ikke Gudfar-spillet i Imperiet – stopper'); await browser.close(); process.exit(3) }

const tab = { evaluate: (fn, a) => page.evaluate(fn, a), select: (s, v) => page.select(s, v), fill: async s => { await page.$eval(s, el => { el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })) }) }, type: (s, t) => page.type(s, t, { delay: 15 }) };
globalThis.browser = { tab: () => tab }; globalThis.tab = tab; globalThis.print = (...a) => say(...a); globalThis.EX_SAY = s => say('EX', s);
for (const f of ['bot.js', 'bergen.js', 'tromso.js', 'extra.js']) (0, eval)(readFileSync(join(__dirname, f), 'utf8'));
globalThis.COAST = false; globalThis.LATE_TRADE = true; globalThis.TRIBUTE = false; globalThis.BG_IMP = false; globalThis.TR = false; globalThis.NOPROT = true;
const E = (fn, a) => page.evaluate(fn, a);

// Mål per vare: det gata kan ta på beste dag, maks 10 000. Fyll mest mulig av de dyre varene.
const st0 = () => E((MINLEAD) => {
  let dSale = null, y = dayDate(S.day).getFullYear();
  for (; y < dayDate(S.day).getFullYear() + 12 && dSale == null; y++) for (let d = 15; d <= 19; d++) { const n = dayOf(y, 5, d); if (dayDate(n).getDay() === 6 && n - S.day >= MINLEAD) { dSale = n; break } }
  const dWin = dSale - (dayDate(dSale).getDate() - 15);
  const DM = 20, CAP = 500 * DM, out = { day: S.day, date: dayDate(S.day).toISOString().slice(0, 10), money: Math.round(S.money), heat: Math.round(S.heat || 0), dSale, dWin, saleDate: dayDate(dSale).toISOString().slice(0, 10), rec: (S.sgx && S.sgx.rec) | 0, sales: S.st.sales | 0, goods: {} };
  for (const g of GOODS) {
    const dm = demMult(g.id), target = Math.min(CAP, Math.round(200 * DM * 1.5 * 1.5 * dm));
    out.goods[g.id] = { base: g.price, target, inv: S.inv[g.id] | 0, stash: (S.stash && S.stash[g.id]) | 0 };
  }
  out.countries = COUNTRIES.filter(c => !c.minRank || S.rankIdx >= c.minRank).map(c => ({ id: c.id, days: c.days, cost: c.cost, m: c.m }));
  return out;
}, Number(process.env.LG_MINLEAD ?? 30));
let FIX = null;
const st = async () => { const s = await st0(); if (FIX) Object.assign(s, FIX); return s };
const missing = s => Object.fromEntries(Object.entries(s.goods).map(([id, g]) => [id, Math.max(0, g.target - g.inv - g.stash)]));
const missVal = s => { const m = missing(s); return Object.entries(m).reduce((a, [id, n]) => a + n * s.goods[id].base, 0) };
function pickCountry(s) {
  const m = missing(s); let best = null;
  for (const c of s.countries) {
    const val = Object.keys(c.m).reduce((a, id) => a + (m[id] || 0) * s.goods[id].base * (1 - c.m[id]), 0);
    const score = val / (c.days * 2 + 4);
    if (val > 300000 && (!best || score > best.score)) best = { id: c.id, days: c.days, val: Math.round(val), score };
  }
  return best;
}

const s0 = await st(); FIX = { dSale: s0.dSale, dWin: s0.dWin, saleDate: s0.saleDate };
say('TILSTAND', { date: s0.date, money: s0.money, heat: s0.heat, rec: s0.rec, mangler: Math.round(missVal(s0)) });
for (const [id, g] of Object.entries(s0.goods)) say(' ', id.padEnd(3), 'mål', g.target, 'har', g.inv, '+ lager', g.stash);

// ---- overstyringer ----
let trip = null, sold = false, salesBefore = null, clickDay = -1, ngWalks = 0;
globalThis.route = () => (trip && trip.id) || 'nl';
globalThis.buyDialogAct = async () => {
  const s = await st(), m = missing(s);
  const rows = await E(() => [...document.querySelectorAll('#slip tbody tr')].map(tr => { const n = tr.querySelector('input[type=number]'); if (!n) return null; const c = tr.querySelectorAll('td'); return { id: n.dataset.id, price: +c[1].innerText.replace(/\D/g, '') } }).filter(Boolean));
  let budget = Math.max(0, s.money - 4e6);
  const q = {};
  for (const r of rows.filter(r => m[r.id] > 0 && r.price > 0).sort((a, b) => s.goods[b.id].base / b.price - s.goods[a.id].base / a.price)) {
    const n = Math.min(m[r.id], Math.floor(budget / r.price)); if (n > 0) { q[r.id] = n; budget -= n * r.price }
  }
  await E(q => { for (const [id, v] of Object.entries(q)) { const n = document.querySelector('#slip #n_' + id); if (!n) continue; n.value = v; n.dispatchEvent(new Event('input', { bubbles: true })) } }, q);
  const ok = await E(() => { const b = document.querySelector('#buyOk'); if (b && !b.disabled) { b.click(); return true } document.querySelector('#slip footer button').click(); return false });
  say('KJØP', trip && trip.id, q, ok ? '' : '(ingenting)'); trip = null;
  return 'buy ' + JSON.stringify(q);
};
// Forhandlings-modalen (ngScene): slider #ngSl styres med ArrowRight (+1 % per trykk).
// Trykker til +30 %. «HAN GIKK» (ngG-tap) = varene beholdt, bare én dag tapt — prøv igjen i morgen.
async function ngHandle() {
  for (let k = 0; k < 10; k++) {
    const has = await E(() => !!document.querySelector('#slip #ngG'));
    if (!has) { await sleep(700); continue }
    await E(() => { const sl = document.querySelector('#slip #ngSl'); if (!sl) return 0; for (let i = 0; i < 30; i++) sl.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); return 1 });
    await sleep(300);
    const pct = await E(() => { const p = document.querySelector('#slip #ngO'); return p ? (p.textContent.match(/\d+/) || [0])[0] | 0 : -1 });
    say('NG press', pct + ' %');
    await E(() => { const b = document.querySelector('#slip #ngG'); if (b && !b.disabled) b.click(); return 1 });
    await sleep(900);
    const res = await E(() => { const d = document.querySelector('#slip #ngN'); const bad = !!document.querySelector('#slip .ngres.bad'); if (d) { d.click(); return bad ? 'walk' : 'deal' } return null });
    if (res === 'walk') { ngWalks++; say('NG HAN GIKK – varene beholdt, prøver igjen i morgen (walks:', ngWalks, ')'); return 'walk' }
    if (res === 'deal') { say('NG HANDEL +30 % ✔'); return 'deal' }
    await sleep(500);
  }
  return 'ingen-ng';
}
globalThis.sellAct = async () => {
  const s = await st();
  const rows = await E(() => [...document.querySelectorAll('#slip tbody tr')].map(tr => { const n = tr.querySelector('input[type=number]'); if (!n || n.disabled) return null; const c = tr.querySelectorAll('td'); return { id: n.dataset.id, have: +c[1].innerText.replace(/\D/g, ''), demand: +(c[2].innerText.match(/\d+/) || [0])[0], price: +c[3].innerText.split(/[▲▼]/)[0].replace(/\D/g, '') } }).filter(Boolean));
  const sellable = rows.reduce((a, r) => a + Math.min(r.have, r.demand) * r.price, 0);
  if (sellable < TARGET) { // ALDRI selg under mål: bla dager (reruller pris/etterspørsel) mens vi står i dialogen
    const w = await E(() => { const b = document.querySelector('#slip #sellWait'); if (b && !b.disabled) { b.click(); return true } return false });
    say('SALG?', s.date, 'kan selge for kr', Math.round(sellable).toLocaleString('nb-NO'), '→ venter på bedre dag (mål', Math.round(TARGET).toLocaleString('nb-NO') + ')', w ? '' : '(ingen venteknapp)');
    if (!w) { await E(() => document.querySelector('#slip .x, #slip [data-x], #slip footer button')?.click()); await globalThis.closeAll(); return 'sell-ingen-vent' }
    return 'sell-vent-dag';
  }
  say('SALG!', s.date, 'selger for kr', Math.round(sellable).toLocaleString('nb-NO'), '≥ mål', Math.round(TARGET).toLocaleString('nb-NO'));
  await E(() => document.querySelector('#sellAll').click()); await sleep(200);
  salesBefore = await E(() => S.st.sales | 0); clickDay = s.day;
  await E(() => { const ok = document.querySelector('#sellOk'); if (ok && !ok.disabled) ok.click() });
  await sleep(1200);
  const ng = await ngHandle();
  if (ng === 'walk') { salesBefore = null; await globalThis.closeAll(); return 'ng-walk' }
  return 'sell-clicked ' + ng;
};
let lastSellCheck = -1, stuckN = 0;
globalThis.mainAction = async () => {
  const s = await st(), m = missing(s);
  // 0) ferdig? (bokført salg over mål)
  if (s.rec > TARGET && s.sales > 0) return 'FERDIG';
  // 1) lager → koffert
  const fromStash = Object.entries(s.goods).find(([id, g]) => g.stash > 0 && g.inv < g.target);
  if (fromStash) { say('LAGER→KOFFERT', fromStash[0], fromStash[1].stash); return await globalThis.stashMove(fromStash[0], 'case') }
  // 2) handletur så lenge det mangler noe og vi rekker hjem før mai-uka
  const c = pickCountry(s);
  if (c && s.dWin - s.day > 30 && s.day + c.days * 2 + 3 < s.dWin && s.money > 6e6) { trip = c; say('TUR', c, 'mangler', Math.round(missVal(s))); await E(() => document.querySelector('#aBuy').click()); return 'buy' }
  // 3) ligg lavt (søkelys ned før salget) — også utenfor mai-uka
  if (s.dWin - s.day > 25) {
    const left = s.dWin - s.day, w = left >= 7 ? 7 : 1;
    await E(() => document.querySelector('#layLowBtn').click()); await sleep(600);
    const ok = await E(w => { const b = document.querySelector(`#slip [data-w="${w}"]`); if (b && !b.disabled) { b.click(); return true } return false }, w);
    if (!ok) { await globalThis.closeAll(); return 'STUCK' }
    return 'laylow ' + w;
  }
  // 4) mai-uka ±: åpne salg hver dag — sellAct venter/reruller til dagens tall slår målet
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
  say('TICK', r && r.stop, { date: s.date, money: s.money, heat: s.heat, rec: s.rec, mangler: Math.round(missVal(s)) });
  if (s.rec > TARGET) { sold = true; say('REKORD BOKFØRT ✔', s.rec, '> mål', TARGET); break }
  if (r && (r.stop === 'decide' || r.stop === 'stuck')) { if (++decideN > 8) { say('STÅR FAST – lukker alt og prøver videre'); await globalThis.closeAll(); decideN = 0; await sleep(4000) } } else decideN = 0;
  if (await E(() => !S || S.over || !S.imp)) { say('Spillet er ikke lenger i Imperiet – stopper'); break }
  if (salesBefore != null && !sold && s.day > clickDay + 10) { say('Salget ble aldri bokført – nullstiller salgsvakt og fortsetter'); salesBefore = null; await globalThis.closeAll() }
}
await sleep(sold ? 9000 : 1000); // la rekord-festen og sgx-scenen komme
const fin = await E(() => ({ date: dayDate(S.day).toISOString().slice(0, 10), money: Math.round(S.money), rec: (S.sgx && S.sgx.rec) | 0, biggest: S.st ? (S.st.biggest | 0) : null, sales: S.st ? (S.st.sales | 0) : null }));
say(sold ? 'SOLGT ✔' : 'SLUTT UTEN SALG', fin);
// synk så serveren får den nye rekorden (serveren bygger rk/stv-listene fra skylagret save)
await E(async () => { try { saveGame(); await skyPush('saveI'); await skyPush('prof') } catch (e) {} });
await sleep(4000);
const HS_FALL = await page.evaluate(() => (typeof HS_API !== 'undefined' && HS_API) || '/api');
const rkEtter = await page.evaluate(async (fall) => {
  const r = await fetch(fall + '/rekord.php', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ a: 'top', pid: hsPid(), key: hsKey(), rk: S.rankIdx | 0 }) }).then(x => x.json()).catch(e => ({ err: String(e) }));
  const rows = r.rows || []; const i = rows.findIndex(x => x.me);
  return { minPos: i < 0 ? null : i + 1, minRad: i >= 0 ? rows[i] : null, topp: rows.slice(0, 3).map(x => ({ name: x.name, amt: x.amt })), season: r.season || null };
}, HS_FALL);
say('RK-LISTE ETTER:', JSON.stringify(rkEtter));
await browser.close();
