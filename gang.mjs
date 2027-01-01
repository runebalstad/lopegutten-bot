// Daily gang chores for one player card: tribute up to the daily respect cap,
// the daily street fight, and this member's daily share of the weekly sales job.
// Usage: LG_CARD=XXXXXXXXXXXX node gang.mjs [prot,tribute,fight,job] [chunk]
// Each card gets its own browser profile, so several cards can run in parallel.
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const CODE = (process.env.LG_CARD || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
if (!CODE) throw new Error('LG_CARD is empty');
const PROFILE = process.env.LG_PROFILE || `/home/ai/.local/share/lopegutten-bot/card-${CODE}`;
const STEPS = new Set((process.argv[2] || 'tribute,fight,job').split(','));
// Respect per payment ≈ vokser logaritmisk med beløpet; store pakker gir mest penger i kassa.
// Beløp/pakke styres via LG_TRIBUTE_CHUNK (default 10 mill), behold på hånden via LG_TRIBUTE_KEEP.
const JOB_MINUTES = Number(process.env.LG_JOB_MIN || 20);
const tag = CODE.slice(0, 4);
const say = (...a) => process.stdout.write(`[${tag}] ` + a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ') + '\n');
console.log = say;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const PROXY = process.env.LG_PROXY || '';
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium', headless: true, userDataDir: PROFILE, protocolTimeout: 300000,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', ...(PROXY ? ['--proxy-server=' + PROXY] : [])],
});
const page = (await browser.pages())[0] || await browser.newPage();

// Kræsj- og SIGTERM-nett: prøv alltid å lagre + pushe sky-lagring før exit (hindrer TO SPILL-gafler)
let exiting = false;
const gracefulExit = (code, reason) => {
  if (exiting) return;
  exiting = true;
  if (reason) say(reason);
  const done = () => browser.close().catch(() => {}).finally(() => process.exit(code));
  const tm = setTimeout(() => process.exit(code), 8000);
  page.evaluate(async () => {
    try {
      if (typeof S !== 'undefined' && S && !S.over) saveGame();
      for (const s of ['save', 'saveW', 'saveI']) if (store.get('skyDirty', {})[s]) await skyPush(s);
    } catch (_) {}
  }).catch(() => {}).finally(() => { clearTimeout(tm); done() });
};
process.on('uncaughtException', e => gracefulExit(9, 'CRASH ' + String(e && e.message || e).slice(0, 150)));
process.on('unhandledRejection', e => gracefulExit(9, 'REJECT ' + String(e && e.message || e).slice(0, 150)));
process.on('SIGTERM', () => gracefulExit(0, 'SIGTERM — lagrer og avslutter rent'));
process.on('SIGINT', () => gracefulExit(0, 'SIGINT — lagrer og avslutter rent'));
page.setDefaultTimeout(60000);
page.on('pageerror', err => say('PAGEERR', String(err).slice(0, 200)));
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await page.goto('https://lopegutten.com/', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => typeof restoreDialog === 'function' && typeof store !== 'undefined' && typeof gPost === 'function' && typeof skyPull === 'function', { timeout: 120000 });

// Kort-profilene får engelsk grensesnitt (headless/locale), men alle tekst-mønstrene i lagene er norske.
// Tving «no» i localStorage og boot spillet på nytt, ellers passerer ingen kjøp-/salgsdialoger.
await page.evaluate(() => { try { localStorage.setItem('gudfaren.lang', JSON.stringify('no')) } catch (_) {} });
await page.reload({ waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => typeof restoreDialog === 'function' && typeof store !== 'undefined' && typeof gPost === 'function' && typeof skyPull === 'function', { timeout: 120000 });

// ---- player card ----
if (await page.evaluate(() => store.get('cardCode', '')) !== CODE) {
  await page.evaluate(code => { restoreDialog(code); return 0 }, CODE);
  await page.waitForSelector('#kIn');
  for (let i = 0; i < 10 && await page.evaluate(() => store.get('cardCode', '')) !== CODE; i++) {
    await page.evaluate(() => { const go = document.querySelector('#kGo'); if (go && !go.disabled) go.click() });
    await sleep(1500);
  }
  if (await page.evaluate(() => store.get('cardCode', '')) !== CODE) throw new Error('card not linked');
}

// ---- kernel shim so bot.js can drive this page ----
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
// imp-økter laster også extra.js: Vålerenga/Vedde-Glenn (keeper-fiks, odds > 20 = positiv EV),
// produksjon, underbossene, våpen/helikopter — «den klart største kilden» iflg. ERFARINGER
// (~2 mrd per 25 min målt på gjengkort i Imperiet). nor-økter (frem mot 2000) kjører uten.
if (process.env.LG_PREFER_IMP === '1') {
  globalThis.EX_SAY = say;
  (0, eval)(readFileSync(join(ROOT, 'extra.js'), 'utf8'));
  (0, eval)(readFileSync(join(ROOT, 'kvi.js'), 'utf8')); // Kvinesdal: kviTick (vakt/angrep) + kviGrind (ett steg/time)
  say('EX lastet — Vålerenga/Glenn aktiv');
}
// Short trips near the end of 1999, so a sale lands before the year-2000 window when possible.
const baseRoute = globalThis.route;
globalThis.route = gi => (!gi.imp && gi.day >= 3560 ? (gi.flire === 'se' ? 'pl' : 'se') : baseRoute(gi));
// Year-2000 window: always continue in Imperiet, so the card keeps a running game for
// tribute and job sales. A new figure in the slekt on gang cards is fine (eierens valg);
// saveI blir stående, den normale lagringen blir den nye imp-spillingen.
const baseHandle = globalThis.handle;
globalThis.handle = async inf => {
  if (/y2kslip/.test(inf.cls)) {
    const b = inf.btns.find(b => b.primary && !b.dis);
    if (b) { await globalThis.clickIdx(b.i); say('Y2K -> Imperiet'); return 'y2k-imp' }
  }
  return baseHandle(inf);
};
const { info2, handle, fallback } = globalThis;
async function settle(max = 40) {
  for (let k = 0; k < max; k++) {
    const i = await info2(); if (!i) return true;
    if (/gjslip|kgslip/.test(i.cls)) { await globalThis.closeAll(); continue }
    // A dialog the rules cannot answer must not crash the run before the cloud save at the end.
    try { let h = await handle(i); if (h === 'decide') h = await fallback(i) } catch (e) { say('SETTLE ERR', String(e.message || e).slice(0, 120)); await globalThis.closeAll() }
    await sleep(500);
  }
  return !(await info2());
}

// ---- resume this card's normal game from the cloud save ----
const inGame = () => page.evaluate(() => !!(typeof S !== 'undefined' && S && !S.over && !S.wk && !$('#game').hidden));
for (let k = 0; k < 20 && !await inGame(); k++) {
  await settle(10);
  // LG_PREFER_IMP=1: use the Imperiet game first. It usually has the strongest figure (better fight
  // odds) and the most money (tribute and the gang sales job finish faster).
  const r = await page.evaluate(async (preferImp) => {
    if (!store.get('save', null) && !store.get('saveI', null)) { await skyPull('card'); return 'pull' }
    if ($('#title').hidden) return 'wait';
    if (preferImp && impSaved()) { impResume(); return 'imp' }
    if (loadSave()) { resumeGame(); return 'resume' }
    if (impSaved()) { impResume(); return 'imp' }
    return 'nosave';
  }, process.env.LG_PREFER_IMP === '1');
  if (r === 'nosave') break;
  await sleep(1500);
}
if (!await inGame()) { say('NO NORMAL GAME'); await browser.close(); process.exit(2) }
await settle();
const game = () => page.evaluate(() => ({ day: S.day, money: Math.round(S.money), rank: S.rankIdx, imp: !!S.imp }));
say('GAME', await game());

// ---- Norgeslista: botene skal aldri sende inn eller oppdatere lista (regel: 1. plassen
// er onkel-akens alene). hsSubmit/hsFinal erstattes med no-op: ingen serverkontakt, ingen
// nye/oppdaterte listeplasser. Gamle treff synker av seg selv mens andre forbedrer seg.
await page.evaluate(() => { try {
  // Hold-bak-vakt (regler 21.12 18:20): kortene får gå på Norgeslista, men ALDRI foran
  // Onkel-Akan. Sammenligner mot HS.top() — onkel-rad eller dagens toppscore. Kan vi ikke
  // lese lista, holdes det unna (konservativt). hsFinal flyter gjennom voktede hsSubmit.
  if (typeof hsSubmit === 'function' && !hsSubmit.__holdbak) {
    const _hs = hsSubmit;
    hsSubmit = async function (end) {
      try {
        const e = (typeof hsEntry === 'function') ? hsEntry(end) : null;
        const min = (e && e.makt) || (typeof makt === 'function' ? makt() : 0);
        const T = await HS.top();
        const rader = (T && T.rows) || [];
        const onkel = rader.find(r => /onkel/i.test(r.name || ''));
        const grense = Math.max(onkel ? (onkel.makt | 0) : 0, rader.length ? (rader[0].makt | 0) : 0);
        if (min >= grense) {
          try { S.hsRetryAt = Date.now() + 3600e3; window.__HOLDBAK = { min, grense }; window.__HOLDBAK_TELL = (window.__HOLDBAK_TELL | 0) + 1 } catch (_) {}
          return;
        }
        return await _hs.apply(this, arguments);
      } catch (_) { try { S.hsRetryAt = Date.now() + 3600e3 } catch (_) {} }
    };
    hsSubmit.__holdbak = 1;
  }
} catch (_) {} });
say('NORGESLISTA', 'hold-bak-vakt aktiv (aldri foran Onkel-Akan)');

// Tjenester (favorScene) håndteres nå av bot.js/extra.js (velger Hjelp → samler og bruker Enke/Bakermester Bøe/Kioskeier/Treneren).

// ---- slekt-slutt-sikring: fang gameOver — FØR save slettes (clearSave) skal figurens
// penger inn i gjengkassa. Ved år 2000 (tusenårsnatten) ender figuren og et nytt imperium
// starter med tom kasse: penger på hånden (og i Zürich — 7-dagers-regelen gjør dem utilgjengelige
// i siste uke) dø ellers med figuren. Wrappen tømmer hånden side-i-siden mens slutt-scenen står,
// uavhengig av hvorfor figuren ender (millennium, død, osv.).
await page.evaluate(() => { try {
  if (typeof gameOver === 'function' && !gameOver.__slekt) {
    const _go = gameOver;
    gameOver = async function (r) {
      try {
        if (typeof S !== 'undefined' && S && Math.round(S.money) > 2000000) {
          const keep = 2000000; // behold 2 mill arbeidskapital — ny figur arver likevel ingenting
          let n = 0, betalt = 0;
          try {
            if (typeof closeAll === 'function') { try { closeAll() } catch (_) {} }
            await new Promise(r2 => setTimeout(r2, 600));
            gjengDialog('k');
            for (let k = 0; k < 40 && !document.querySelector('#gTGo'); k++) await new Promise(r2 => setTimeout(r2, 250));
            while (S.money > keep && n < 80) {
              const ta = document.querySelector('#gTA'), go = document.querySelector('#gTGo'), m = document.querySelector('#gTM');
              if (!ta || !go) break;
              const amt = Math.min(Math.floor(S.money - keep), 100000000);
              if (amt < 1000) break;
              const foer = Math.round(S.money), mtekst = m ? m.textContent : '';
              ta.value = String(amt); go.click();
              let ok = false;
              for (let k = 0; k < 40; k++) { await new Promise(r2 => setTimeout(r2, 250)); if (go.disabled || (m && m.textContent !== mtekst)) { ok = true; break } }
              if (!ok || Math.round(S.money) >= foer) break; // betalingen gikk ikke gjennom (tcap osv.)
              betalt += amt; n++;
            }
            window.__SLEKT_TOMT = { betalt, betalinger: n, igjen: Math.round(S.money), aarsak: String(r || '').slice(0, 60) };
          } catch (_) {}
        }
      } catch (_) {}
      return _go(r);
    };
    gameOver.__slekt = 1;
  }
} catch (_) {} });
say('SLEKT-SLUTT', 'gameOver-vakt montert — tømmer kassen før save slettes');

// ---- prestasjoner: lås opp alle (profil-globalt i localStorage gudfaren.ach) OG alle
// funksjoner i spillet på lagringen (rank 5 = Gudfar, godfather-flagg, alle bydeler med
// 3 selgere, imperiet) — samme kropp som dev-panelets achAll(). Pengemaskinen og
// kassa-pumping skal først i gang når dette er gjort.
if (process.env.LG_ACH_UNLOCK === '1') {
  const a = await page.evaluate(() => { try {
    const g = JSON.parse(localStorage.getItem('gudfaren.ach') || '{}');
    const forr = Object.keys(g).length;
    ACH.forEach(x => { if (!g[x.id]) g[x.id] = Date.now() });
    localStorage.setItem('gudfaren.ach', JSON.stringify(g));
    let funksjoner = false;
    try {
      ensureEmpire();
      for (const D of DISTRICTS) if (!S.dist[D.id]) S.dist[D.id] = { dealers: 3, m: 0 };
      (S.soldQ ??= {}).kok = Math.max(S.soldQ.kok || 0, typeof CS_HK !== 'undefined' ? CS_HK : 0);
      S.rankIdx = Math.max(S.rankIdx | 0, 5);
      S.godfather = true;
      render();
      // Lagre med en gang (samme skjema som spillets egen rankUpScene-lagring), så
      // Gudfar-ranken sitter i lagringen selv om økten dør før neste autosave.
      try { store.set(SAVE_KEY, { v: 1, t: Date.now(), lang: LANG, S }) } catch (_) {}
      funksjoner = true;
    } catch (_) {}
    return { forr, naa: Object.keys(g).length, alle: ACH.length, funksjoner };
  } catch (e) { return { feil: String(e && e.message || e).slice(0, 100) } } });
  say('ACH', a);
}

const gang = () => page.evaluate(async () => {
  let sist = 'ingen svar';
  for (let k = 0; k < 14; k++) {   // 14 forsøk / ~5 min: 22 parallelle økter kan gjøre serveren treg
    const d = await gPost('me');
    if (d && d.ok) {
      GJ = d; GJt = Date.now();
      if (!d.gang) return { feil: 'ingen-gjeng', detalj: JSON.stringify({ meg: d.meg != null ? 'ja' : 'nei', job: !!d.job }) };
      return { respToday: d.respToday, respCap: d.respCap, job: d.job && { kind: d.job.kind, good: d.job.good, prog: d.job.prog, target: d.job.target, done: d.job.done, perDay: d.job.perDay, myToday: d.job.myToday } };
    }
    sist = (d && d.err) || 'tomt svar';
    await new Promise(r => setTimeout(r, Math.min(20000, 1500 * (k + 1))));
  }
  return { feil: 'svar-ikke', detalj: sist };
});
let G = await gang();
if (!G || G.feil) {
  say('NOT IN A GANG', G
    ? (G.feil === 'ingen-gjeng' ? 'serveren sier figuren mangler gjeng [' + G.detalj + ']' : 'gjeng.php svarer ikke etter 14 forsøk (siste feil: ' + G.detalj + ')')
    : 'hoppet ut av siden før sjekk');
  await browser.close(); process.exit(3);
}

// ---- status: dagens gjengjobb per kort, lest av panelet via den lille statusserveren ----
const STATUSFIL = process.env.LG_STATUS_FILE || join(homedir(), '.local/share/lopegutten-bot/gjeng-status.json');
let FIGHTST = 'ok'; // ok = ikke gjort, used = kamp brukt, spart = spart (leder overalt)
const stWrite = () => {
  try {
    let d = {}; try { d = JSON.parse(readFileSync(STATUSFIL, 'utf8')) } catch (_) {}
    const prev = d[CODE] || {};
    const sameDay = prev.at && Date.now() - prev.at < 20 * 3600e3;
    // Kamp som er brukt eller spart skal ikke skrives tilbake til «ok» samme dag.
    const fight = (sameDay && (prev.fight === 'used' || prev.fight === 'spart') && FIGHTST === 'ok') ? prev.fight : FIGHTST;
    const jt = G.job ? G.job.myToday : null;
    d[CODE] = {
      at: Date.now(),
      resp: Math.max(G.respToday || 0, sameDay ? (prev.resp || 0) : 0),
      cap: G.respCap || prev.cap || 3000,
      jt: jt == null ? (sameDay ? prev.jt : null) : Math.max(jt, sameDay ? (prev.jt || 0) : 0),
      jp: (G.job && G.job.perDay) || prev.jp || null,
      jd: !!(G.job && G.job.done) || !!(sameDay && prev.jd),
      fight
    };
    writeFileSync(STATUSFIL, JSON.stringify(d));
  } catch (e) { say('status-skriv feil', String(e.message || e)) }
};
stWrite();

say('GANG', G);

// ---- ukentlige gjengkasse-kjøp (sjef / høyre hånd): Kampdag (15M) + Bestikkelse (10M) + Kausjonsfond (+2M) ----
try {
  const kasseKjop = await page.evaluate(async () => {
    try {
      if (typeof g2Post !== 'function' || typeof GJ === 'undefined' || !GJ || !['s', 'h'].includes(GJ.role)) return null;
      const st = await g2Post('st', {}, 8000);
      if (!st || !st.ok) return null;
      const B = st.buffs || {}, now = Date.now(), kjopt = [];
      if (!(B.brib && B.brib * 1000 > now)) {
        const r = await g2Post('buy', { item: 'brib' }, 8000);
        if (r && r.ok) kjopt.push('bestikkelse');
      }
      if (!(B.fight && B.fight * 1000 > now)) {
        const r = await g2Post('buy', { item: 'fight' }, 8000);
        if (r && r.ok) kjopt.push('kampdag');
      }
      const bail = st.bail || 500000, fund = st.fund | 0;
      if (fund < bail * 4) {
        const r = await g2Post('buy', { item: 'fund' }, 8000);
        if (r && r.ok) kjopt.push('kausjonsfond');
      }
      return kjopt.length ? { kjopt, kasse: st.kasse } : null;
    } catch (_) { return null }
  });
  if (kasseKjop) say('KASSE-KJØP', kasseKjop);
} catch (_) {}

// ---- beskyttelse: fyll mannskap og våpen til beskyttelse() ligger på taket (95 %).
// Folk og våpen løfter også kgStr — styrken i dagens gatekamp. Dyr mann først: legionær, torpedoer. ----
if (STEPS.has('prot')) {
  const E = (fn, arg) => page.evaluate(fn, arg);
  const cnt = k => E(k2 => ({ l: S.leg | 0, r: S.roid | 0, t: S.torps | 0, f: S.friends | 0, g: S.tryg | 0 })[k2], k);
  const prot = () => E(() => protection() | 0);
  const cash = () => E(() => S.money | 0);
  const before = await prot();
  let rounds = 0, buys = 0;
  while ((await prot()) < 95 && rounds < 6) {
    await globalThis.closeAll();
    await E(() => document.querySelector('#aProt')?.click()); await sleep(1200);
    if (!(await E(() => !!document.querySelector('#slip [data-tab="k"]')))) { say('PROT: fikk ikke åpnet beskyttelsesslipen'); break }
    rounds++;
    let bought = 0;
    const kinds = (await E(() => S.rankIdx | 0)) >= 3 ? ['l', 'r', 't', 'f', 'g'] : ['r', 't', 'f', 'g'];
    for (const kind of kinds) {
      if ((await cash()) < 600000) break;
      const c0 = await cnt(kind);
      await E(k => document.querySelector(`#slip [data-hire="${k}"]`)?.click(), kind); await sleep(700);
      if ((await cnt(kind)) > c0) { bought++; continue }
      for (let i = 0; i < 6; i++) {
        if (!(await E(k => !!document.querySelector(`#slip [data-cfill="${k}"]`), kind))) break;
        const c1 = await cnt(kind);
        await E(k => document.querySelector(`#slip [data-cfill="${k}"]`)?.click(), kind); await sleep(700);
        if ((await cnt(kind)) <= c1) break;
        bought++;
      }
    }
    if ((await cash()) >= 600000) { // våpen til de våpenløse musklene: karatepinner, ett klikk fyller alle
      const w0 = await E(() => weaponCount() | 0);
      await E(() => document.querySelector('#slip [data-tab="v"]')?.click()); await sleep(700);
      await E(() => document.querySelector('#slip [data-wfill="kp"]')?.click()); await sleep(900);
      if ((await E(() => weaponCount() | 0)) > w0) bought++;
    }
    buys += bought;
    await globalThis.closeAll();
    if (!bought) break;
  }
  await globalThis.closeAll();
  say('PROT', { before, after: await prot(), money: await cash(), rounds, buys });
}

// ---- bank: penger som ikke fick betalt i dag (tcap) sover trygt i Zürich til de kan tributteres.
// Innskudd er gratis og umiddelbart; uttak tar 7 dager og koster 2 % (BANK.fee/days).
// Når bankbalansen når 1 mrd (LG_BANK_PAY) tas 1 mrd ut om gangen — den lander på hånden
// om 7 dager og blir tributtert av en senere nattrunde.
const bankPhase = async (reason, noOut, slutt) => { // noOut: ingen 1-mrd-uttak; slutt: figuren nærmer seg slutten
  // ORDRE 21.12: ingen Zürich-innskudd lenger — penger skal vaskes hvite og havne i Stavanger (ach3).
  // LG_BANK_INN=1 setter den gamle oppførselen tilbake.
  const innbetaling = Number(process.env.LG_BANK_INN || 0) > 0;
  const r = await page.evaluate((keep, openFee, chunk, noOut, slutt, inn) => {
    try {
      if (S.rank < 4) return 'rank-for-lav';
      if (!S.swiss) { if (S.money < openFee) return 'ikke-raad-til-apning'; S.money -= openFee; S.swiss = { bal: 0, pend: [] } }
      const dep = (!inn || slutt) ? 0 : Math.floor(S.money - keep);
      if (dep > 0) { S.money -= dep; S.swiss.bal += dep }
      let out = 0;
      // Hvis Stavanger pågår (og ikke slutt-år), la hvite penger i Zürich ligge i fred for Stavanger-utbyggingen
      const stvPaagar = !slutt && !!(S.imp && S.vif && S.vif.own && S.stv && !S.stv.won);
      const hvitt = stvPaagar && typeof stvWh === 'function' ? stvWh() : 0;
      const fritt = Math.max(0, (S.swiss.bal || 0) - hvitt);
      while (!noOut && fritt - out > 0) {
        const igjen = fritt - out;
        const ut = slutt ? igjen : chunk; // slutt: tøm HELE Zürich — småsaldoer under 1 mrd hang ellers der for alltid
        if (!slutt && igjen < chunk) break;
        S.swiss.bal -= ut; (S.swiss.pend ??= []).push({ a: Math.round(ut * 0.98), day: S.day + 7 }); out += ut;
      }
      return { sattInn: dep, tattUt: out, bal: S.swiss.bal, paaVei: (S.swiss.pend || []).reduce((x, p) => x + p.a, 0), haand: Math.round(S.money) };
    } catch (e) { return 'feil: ' + e }
  }, Number(process.env.LG_TRIBUTE_KEEP || 1e7), 250000, Number(process.env.LG_BANK_PAY || 1e9), noOut, slutt, innbetaling);
  say('BANK', reason, r);
  return r;
};
const KEEP = Number(process.env.LG_TRIBUTE_KEEP || 1e7);     // behold på hånden (arbeidskapital til jobben — 6,6 mill nådde salgstaket)

// ---- tribute: (1) store pakker til respekt-taket — respekt per betaling vokser logaritmisk,
// så store pakker gir mest KASSE-PENGER under taket på 3000/dag. (2) ETTER taket fortsetter
// vi å betale: penger lander i kassa uten respekt (verifisert live: ok:true, resp:0), til
// dagens figur-grense (tcap, ca. 100+ mill/dag, PZUD stoppet ved ~40–50) nekter flere.
// (3) Resten settes i banken og hentes ut 1 mrd om gangen når den har det.
// KASSA-INNSKUD AV (2027-01-01): pengene skal gå til Kvinesdal (ordfører/klubbhus).
// Skru på igjen med LG_TRIBUTE=1.
if (STEPS.has('tribute') && process.env.LG_TRIBUTE === '1') {
  // ---- SLUKT: figuren i siste spilleår (1999+) — slutt å parkere penger i Zürich
  // (7-dagers-regelen gjør dem utilgjengelige før tusenårsnatten) og tøm hånden hardere.
  const aarInfo = await page.evaluate(() => { try { return { y: 1990 + Math.floor((S.day || 0) / 365), bal: (S.swiss && S.swiss.bal) | 0 } } catch (_) { return null } });
  const slukt = !!(aarInfo && aarInfo.y >= 1999);
  if (slukt) say('SLUKT', 'figuren i siste år — ingen nye Zürich-innbetalinger, hardere tømming', aarInfo);
  const sluktTomt = await page.evaluate(() => window.__SLEKT_TOMT || null);
  if (sluktTomt) say('SLEKT-SLUTT-TØMT', 'gameOver-vakt tømte hånden til kassa', sluktTomt);
  // ---- kasse-tak FJERNET (brukerbeslutning 21.12: målet er å passere FRP langt på
  // 604 Rikeste gjeng — pump uten stopp; Onkel-Akan er selv med i gjengen, så 1. plassen
  // der er hans). LG_KASSE_TAK>0 kan fortsatt aktivere gammel atferd ved behov.
  const KASSETAK = Number(process.env.LG_KASSE_TAK || 0);
  const kn = await page.evaluate(async () => { try { const d = await gPost('me'); return d && d.ok && d.gang ? { kasse: d.gang.kasse | 0, paid: d.gang.paid | 0 } : null } catch (_) { return null } });
  const takNadd = !!(KASSETAK > 0 && kn && kn.paid >= KASSETAK);
  if (takNadd) say('KASSETAK', 'pumping stoppet (tak satt via LG_KASSE_TAK)', kn);
  if (!takNadd) {
  await globalThis.closeAll();
  await page.evaluate(() => { gjengDialog('k'); return 0 });
  await page.waitForSelector('#slip #gTGo', { timeout: 20000 });
  const CHUNK = Number(process.env.LG_TRIBUTE_CHUNK || 1e7); // pakke-størrelse i respekt-fasen
  const REST = Number(process.env.LG_TRIBUTE_REST || 1e8);   // pakke-størrelse etter taket (tømming)
  const STOP_AT_CAP = process.env.LG_TRIBUTE_STOP_AT_CAP === '1'; // kun fyll opp til 3 000 respekt og stopp
  // Prioriter Vålerenga (540M) før natt-tømming: kort i Imperiet uten Vålerenga sparer opp til 560M
  // slik at de låser opp pengemaskinen (~2 mrd/25 min) i stedet for å tømmes ned til 10M.
  const harVif = await page.evaluate(() => !!(typeof S !== 'undefined' && S && S.vif && S.vif.own));
  const erImp = await page.evaluate(() => !!(typeof S !== 'undefined' && S && S.imp && S.rankIdx >= 5));
  const keepNow = slukt ? 2000000 : (erImp && !harVif ? Math.max(KEEP, 560000000) : KEEP);
  if (erImp && !harVif && !slukt && !STOP_AT_CAP) say('TRIBUTE VIF-SPARING', 'holder av 560M til Vålerenga før tømming');
  let paid = 0, n = 0, prev = G.respToday;
  while (n < 120) {
    if (STOP_AT_CAP && G.respToday >= G.respCap) { say('TRIBUTE RESP-MÅL NÅDD', G.respToday + '/' + G.respCap); break }
    const money = (await game()).money;
    const minKeep = G.respToday < G.respCap ? (slukt || STOP_AT_CAP ? 2000000 : KEEP) : keepNow;
    const amt = Math.min(G.respToday < G.respCap ? CHUNK : REST, money - minKeep);
    if (amt < 1000) { say('TRIBUTE: tømt ned til arbeidskapitalen', money); break }
    const before = money;
    const msg = await page.evaluate(async a => {
      const ta = document.querySelector('#gTA'), go = document.querySelector('#gTGo'), m = document.querySelector('#gTM');
      if (!ta || !go) return 'noform';
      const before = m.textContent; ta.value = String(a); go.click();
      for (let k = 0; k < 60; k++) { await new Promise(r => setTimeout(r, 250)); if (!go.disabled && m.textContent !== before) break }
      return m.textContent;
    }, amt);
    n++;
    const after = (await game()).money;
    if (/noform/.test(msg) || !(await page.$('#slip #gTGo')) || after >= before - amt / 2) {
      // betalingen gikk ikke gjennom (tcap/refusjon/figur tom) — stopp og unngå løkke
      say('TRIBUTE STOP', String(msg).slice(0, 60), { foer: before, etter: after });
      break;
    }
    G = await gang();
    const got = G.respToday - prev;
    prev = G.respToday;
    paid += amt;
    say(`tribute #${n} kr ${amt} -> ${got} resp (today ${G.respToday}/${G.respCap}, hånd ${after})`);
  }
  await globalThis.closeAll();
  G = await gang();
  say('TRIBUTE DONE', { respToday: G.respToday, respCap: G.respCap, paid, payments: n });
  if (!STOP_AT_CAP) await bankPhase(slukt ? 'slukt — uttak-ikke-innbetaling' : 'etter-tributt', false, slukt);
  } else {
  await globalThis.closeAll();
  say('TRIBUTE DONE', { skippet: 'kassetak', kasse: kn && kn.kasse, paid: kn && kn.paid });
  await bankPhase('kassetak — deposit-only', true);
  }
  stWrite();
}

// ---- fight-gate: én gatekamp om gangen på tvers av kort + min. avstand mellom dem.
// Nattflåten nådde fight-steget samtidig (26.–27.12: alle kort fikk HTTP 429 «Fikk ikke
// kontakt med Kampen om Oslo»). Kampen blir ikke brukt på 429 (left forblir 1), så vi
// prøver igjen med backoff. LG_FIGHT_SPREAD=0 slår av hele gaten.
const FIGHTLOCK = process.env.LG_FIGHT_LOCK || join(dirname(STATUSFIL), 'gang-fight-lock');
const FIGHTGAP = Number(process.env.LG_FIGHT_GAP || 60) * 1000;  // min. millisekunder mellom kampslipp
const FIGHTRETRY = Number(process.env.LG_FIGHT_429_TRIES || 3);  // ekstra forsøk på 429 (45s/90s/180s)
const fightGate = async () => {
  const release = async () => {
    try { writeFileSync(FIGHTLOCK + '-sist', String(Date.now())) } catch (_) {}
    try { rmSync(FIGHTLOCK, { recursive: true, force: true }) } catch (_) {}
  };
  if (Number(process.env.LG_FIGHT_SPREAD || 1) === 0) return async () => {};
  for (;;) {
    try { mkdirSync(FIGHTLOCK); writeFileSync(join(FIGHTLOCK, 'owner'), String(process.pid)); break }
    catch (_) {
      let stale = true;
      try {
        const st = statSync(FIGHTLOCK);
        let owner = 0; try { owner = Number(readFileSync(join(FIGHTLOCK, 'owner'), 'utf8').trim()) } catch (_) {}
        if (owner) { try { process.kill(owner, 0); stale = Date.now() - st.mtimeMs > 15 * 60e3 } catch (_) { stale = true } }
        else stale = Date.now() - st.mtimeMs > 30e3; // owner-fil mangler: stole på fersk lås
      } catch (_) {}
      if (stale) { try { rmSync(FIGHTLOCK, { recursive: true, force: true }) } catch (_) {}; continue } // prøv mkdir igjen
      await sleep(15000 + Math.floor(Math.random() * 10000)); // låsen er i live bruk — vent og prøv igjen
    }
  }
  try {
    const sist = Number(readFileSync(FIGHTLOCK + '-sist', 'utf8')) || 0;
    const vent = sist + FIGHTGAP - Date.now();
    if (vent > 0) { say('FIGHT VENT', Math.ceil(vent / 1000) + 's — spretter gatekampene (IP-vennlig)'); await sleep(vent) }
  } catch (_) {}
  return release;
};

// ---- daily street fight: district with the best expected control gain ----
if (STEPS.has('fight')) {
  const fightRelease = await fightGate();
  try {
  const pick = await page.evaluate(async cfg => {
    let m = await kgLoad(true); if (!m || !m.me) return { err: 'nomap' };
    const out = {};
    // ---- duell: svar alltid JA på en innkommende hanske (utfordring om en bydel) ----
    let D = m.gang && m.gang.duel;
    if (D && D.st === 'p' && D.mine === 'b') {
      const R = await kgPost('answer', { yes: 1 });
      out.ans = { ok: !!(R && R.ok), tag: D.A && D.A.tag, d: D.name, err: R && !R.ok ? R.err : null };
      if (out.ans.ok) { const m2 = await kgLoad(true); if (m2 && m2.me) m = m2; D = m.gang && m.gang.duel; }
    }
    if (!(m.left > 0)) { out.err = 'used'; out.left = m.left | 0; return out; }
    const str = kgStr(), rows = [];
    const pre = async id => { for (let k = 0; k < 5; k++) { const P = await kgPost('pre', { d: id, str }); if (P && P.ok) return P; if (P && P.err === 'nogang') return null; await new Promise(r => setTimeout(r, 1500 * (k + 1))) } return null };
    const lead = d => { const mine = (d.pts.find(p => p.gid === m.me.gid) || {}).pts || 0; const oth = Math.max(0, ...d.pts.filter(p => p.gid !== m.me.gid).map(p => p.pts)); return mine - oth };
    for (const d of m.dists) { const P = await pre(d.id); if (P) rows.push({ id: d.id, chance: P.chance, gain: P.gain || m.win, duel: !!P.duel, arch: !!P.arch, def: P.def, left: P.left, lead: lead(d) }); await new Promise(r => setTimeout(r, 300)) }
    rows.sort((a, b) => b.chance * b.gain - a.chance * a.gain);
    // ---- kast hansken (vinneren tar bydelen): bare sjef/høyre hånd (f.eks. Joker), ingen duell denne uka ----
    if (cfg.try && (!D || !D.st) && (m.me.role === 's' || m.me.role === 'h')) {
      const p = rows.filter(r => r.chance >= cfg.min && r.lead < 20).sort((a, b) => b.chance - a.chance)[0];
      if (p) {
        const d = m.dists.find(x => x.id === p.id);
        const top = ((d && d.pts) || []).filter(x => x.gid !== m.me.gid).sort((a, b) => b.pts - a.pts)[0];
        if (top && top.gid) {
          const R = await kgPost('glove', { to: top.gid, d: p.id, pot: cfg.pot });
          out.throw = { ok: !!(R && R.ok), d: p.id, pot: cfg.pot, err: R && !R.ok ? (R.err || 'feil') : null };
        } else out.throw = { ok: false, err: 'fant ingen motstander i ' + p.id };
      }
    }
    return { str, rows, ans: out.ans, throw: out.throw, err: out.err, left: out.left };
  }, { try: process.env.LG_GLOVE !== '0', min: +(process.env.LG_GLOVE_MIN || 0.5), pot: +(process.env.LG_GLOVE_POT || 0) });
  say('FIGHT PICK', pick);
  if (pick.err === 'used') { FIGHTST = 'used'; say('FIGHT USED', 'dagens kamp var alt brukt') }
  if (pick.ans) say('DUELL', pick.ans.ok ? `svarte JA på utfordringen fra [${pick.ans.tag}] om ${pick.ans.d || 'bydelen'}` : `kunne ikke svare: ${pick.ans.err}`);
  if (pick.throw) say('HANSKEN', pick.throw.ok ? `kastet om ${pick.throw.d} (pott kr ${pick.throw.pot}) — vinneren tar bydelen` : `kast feilet: ${pick.throw.err}`);
  if (pick.rows && pick.rows.length) {
    const wanted = process.env.LG_FIGHT || '';
    // LG_FIGHT=duel: ta bydelen som er merket som ukas duell, ellers beste bydel.
    // LG_FIGHT=toyen,gamle[:20]: første bydel i lista der vi ikke leder med minst marginen (standard 20).
    // Leder vi mer enn marginen overalt: INGEN kamp — et tap til en sterk bydel vi allerede eier gir
    // motstanderen +6 mens seier bare gir +4 (Tveita 5/6 → 1/6, 8. des 2026). «gå videre» = spar kampen.
    // Hansken (ukas duell, vinneren tar bydelen): innkommende utfordring besvares ALLTID med JA.
    // Kast gjøres bare av sjef/høyre hånd (Joker) når vi ikke allerede har en duell denne uka.
    // LG_GLOVE=0 slår av kast · LG_GLOVE_POT=pott i kr (0 = bare æren) · LG_GLOVE_MIN=minste sjanse (0.5).
    // LG_NODUEL=1: ukas duell-overstyring av, tvungen LG_FIGHT gjelder.
    const [list, mg] = wanted.split(':'), want = list.split(',').filter(Boolean), margin = +mg || 20;
    // «duel» i lista = bydelen der gjengen er i en akseptert duell (hoppes over når det ikke er noen); en duell vinnes på antall seire, så ingen margin der
    const rowOf = id => id === 'duel' ? pick.rows.find(r => r.duel) : pick.rows.find(r => r.id === id);
    const ok = r => r && (r.duel || r.lead < margin);
    // aktiv duell denne uka overstyrer alt: flest seire i duellbydelen vinner bydelen.
    // LG_NODUEL=1 overstyrer ikke — tvungen LG_FIGHT-liste gjelder (innkommende dueller besvares fortsatt JA).
    const drow = process.env.LG_NODUEL ? null : pick.rows.find(r => r.duel);
    const best = drow ? drow.id
      : (want.length > 1 || (want.length && want[0] !== 'duel'))
      ? want.map(id => ({ id, r: rowOf(id) })).find(x => ok(x.r))?.r?.id
      : (wanted === 'duel' ? rowOf('duel')?.id : (pick.rows.find(ok) || {}).id);
    if (!best) { say('FIGHT SKIP', 'leder overalt med mer enn ' + margin + ' — sparer dagens kamp'); FIGHTST = 'spart' }
    else {
    say('FIGHT TARGET', best, wanted || 'auto');
    await globalThis.closeAll();
    await page.evaluate(id => { kgFight(id); return 0 }, best);
    let result = null;
    for (let forsok = 0; forsok <= FIGHTRETRY; forsok++) {
      if (forsok) {
        const ventS = 45 * 2 ** (forsok - 1); // 45s, 90s, 180s
        say('FIGHT 429-RETRY', forsok + '/' + FIGHTRETRY, ventS + 's — kampen er ikke brukt');
        await sleep(ventS * 1000);
        await globalThis.closeAll();
        await page.evaluate(id => { kgFight(id); return 0 }, best);
      }
      for (let k = 0; k < 40 && !result; k++) {
        await sleep(500);
        result = await page.evaluate(() => {
          const s = document.querySelector('#slip'); if (!s || document.querySelector('#veil').hidden) return null;
          if (!/kgslip/.test(s.className)) return 'MSG: ' + (s.innerText || '').replace(/\s+/g, ' ').slice(0, 200);
          const res = s.querySelector('.kgres'); if (res) return res.textContent.trim() + ' · ' + (s.querySelector('.kgresx')?.textContent || '');
          const go = [...s.querySelectorAll('footer button.primary')].find(b => /SLÅSS|KJEMP|FIGHT|SLÅ/i.test(b.innerText));
          if (go && s.querySelector('.kgchance')) { if (go.disabled) return 'fight button disabled'; go.click() }
          return null;
        });
      }
      if (!result || !/429|ikke kontakt/i.test(result)) break;
      if (forsok === FIGHTRETRY) { result = '429 oppgitt etter ' + (FIGHTRETRY + 1) + ' forsøk'; say('FIGHT 429 OPPGIR', 'serveren nekter fortsatt — prøver igjen neste runde') }
      else result = null;
    }
    say('FIGHT', result || 'no result');
    FIGHTST = 'used';
    await globalThis.closeAll();
    }
  }
  } finally { await fightRelease() }
  stWrite();
}

// ---- weekly job: trade until this member's daily cap is reached ----
if (STEPS.has('job') && G.job && !G.job.done && G.job.myToday < G.job.perDay) {
  if (G.job.kind !== 'sale') say('JOB kind', G.job.kind, '(only sales are driven here; trading still counts goods)');
  const need = G.job.perDay - G.job.myToday;
  const stopAt = Date.now() + JOB_MINUTES * 60000;
  const queued = () => page.evaluate(k => k === 'fight' ? GQ.fight : k === 'good' ? 0 : GQ.sale, G.job.kind);
  let sold = 0;
  while (Date.now() < stopAt) {
    const r = await globalThis.run(40, async () => (await queued()) + sold >= need);
    const q = await queued();
    if (q > 0) { await page.evaluate(() => gFlush()); sold += q }
    if (r.stop === 'over' && sold < need) { await settle(); if (await inGame()) continue }
    if (sold >= need || r.stop === 'over' || r.stop === 'stuck' || r.stop === 'decide') { if (r.stop !== 'cond' && r.stop !== 'steps') say('JOB run stop', r.stop); break }
  }
  await page.evaluate(() => gFlush());
  G = await gang();
  say('JOB DONE', G.job);
  stWrite();
}

// ---- persist: local save and cloud push ----
await settle();
stWrite();

// ---- Ring Ali (server-direkt via gutta.php): hent gutta hvis de er ferdige, ellers send dem
// på hjørnet i 3 døgn (ekte tid) — de jobber mens spillet er lukket. Ingen spaning.
try {
  const ali = await page.evaluate(async () => {
    try {
      if (typeof S === 'undefined' || !S || S.over || (S.rankIdx | 0) < 2) return 'nei:rank';
      if (typeof guPost !== 'function' || typeof guTur !== 'function' || typeof guLast !== 'function' || typeof guNa !== 'function') return 'nei:fn';
      await guLast(true);
      const t = guTur();
      if (t && t.slutt * 1000 <= guNa()) { const j = await guPost('hent', { id: t.id }); return j && j.ok ? 'hentet' : 'nei:' + ((j && j.err) || '?') }
      if (t) return 'ute: ' + Math.max(0, Math.round((t.slutt * 1000 - guNa()) / 36e5)) + ' t igjen';
      const j = await guPost('ut', { t: 'h', min: 4320, varsel: 0 });
      return j && j.ok ? 'sendt: 3 døgn på hjørnet' : 'nei:' + ((j && j.err) || 'nett');
    } catch (e) { return 'feil: ' + String(e && e.message || e).slice(0, 50) }
  }).catch(e => 'feil: ' + String(e).slice(0, 50));
  if (ali) say('ALI', ali);
} catch (_) {}

// Kvinesdal på alle gjengkort: vakt/angrep + ett grind-steg (selv-begrenset til 1/time,
// tilstand i localStorage på kort-profilen — delt trygt med drift-imp mellom økter)
try { const r = await globalThis.kviTick(); if (r && Object.keys(r).length) say('KVI', r) } catch (_) {}
try { const g = await globalThis.kviGrind(); if (g && g.length) say('KVI-GRIND', g) } catch (_) {}

await page.evaluate(async () => { try { if (S && !S.over) saveGame(); await skyPush(S && S.imp ? 'saveI' : 'save'); await skyPush('prof') } catch (e) {} });
const ekstra = await page.evaluate(() => { try { return {
  swiss: (S.swiss && S.swiss.bal) | 0,
  paaVei: (S.swiss && S.swiss.pend || []).reduce((x, p) => x + (p.a || 0), 0),
  stv: S.stv ? { done: !!(S.stv.done || S.stv.won), mis: (S.stv.mis || 0) | 0, val: (typeof stvGoals === 'function') ? Math.round((stvGoals() || {}).val || 0) : 0 } : null,
  slekt: S.dyn ? { fam: S.dyn.fam || '', nick: S.dyn.nick || '', fig: S.dyn.fig || '', done: !!S.dyn.done } : null,
  aar: 1990 + Math.floor((S.day || 0) / 365)
} } catch (_) { return null } });
say('END', Object.assign({}, await game(), ekstra || {}), G);
await browser.close();
