// Daily gang chores for one player card: tribute up to the daily respect cap,
// the daily street fight, and this member's daily share of the weekly sales job.
// Usage: LG_CARD=XXXXXXXXXXXX node gang.mjs [prot,tribute,fight,job] [chunk]
// Each card gets its own browser profile, so several cards can run in parallel.
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync } from 'node:fs';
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

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium', headless: true, userDataDir: PROFILE, protocolTimeout: 180000,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
});
const page = (await browser.pages())[0] || await browser.newPage();

// Kræsj-nett: prøv å tømme ventende sky-lagring før vi dør (ellers gaffeler lagringen)
const crashFlush = () => {
  try { page.evaluate(async () => { try { if (typeof S !== 'undefined' && S && !S.over) saveGame(); for (const s of ['save', 'saveW', 'saveI']) if (store.get('skyDirty', {})[s]) await skyPush(s) } catch (_) {} }).catch(() => {}) } catch (_) {}
  setTimeout(() => process.exit(9), 6000);
};
process.on('uncaughtException', e => { say('CRASH', String(e && e.message || e).slice(0, 150)); crashFlush() });
process.on('unhandledRejection', e => { say('REJECT', String(e && e.message || e).slice(0, 150)); crashFlush() });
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

const gang = () => page.evaluate(async () => {
  for (let k = 0; k < 6; k++) {
    const d = await gPost('me');
    if (d && d.ok) { GJ = d; GJt = Date.now(); return d.gang ? { respToday: d.respToday, respCap: d.respCap, job: d.job && { kind: d.job.kind, good: d.job.good, prog: d.job.prog, target: d.job.target, done: d.job.done, perDay: d.job.perDay, myToday: d.job.myToday } } : null }
    await new Promise(r => setTimeout(r, 1500 * (k + 1)));
  }
  return null;
});
let G = await gang();
if (!G) { say('NOT IN A GANG'); await browser.close(); process.exit(3) }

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
const bankPhase = async (reason) => {
  const r = await page.evaluate((keep, openFee, chunk) => {
    try {
      if (S.rank < 4) return 'rank-for-lav';
      if (!S.swiss) { if (S.money < openFee) return 'ikke-raad-til-apning'; S.money -= openFee; S.swiss = { bal: 0, pend: [] } }
      const dep = Math.floor(S.money - keep);
      if (dep > 0) { S.money -= dep; S.swiss.bal += dep }
      let out = 0;
      while (S.swiss.bal >= chunk) { S.swiss.bal -= chunk; (S.swiss.pend ??= []).push({ a: Math.round(chunk * 0.98), day: S.day + 7 }); out += chunk }
      return { sattInn: dep, tattUt: out, bal: S.swiss.bal, paaVei: (S.swiss.pend || []).reduce((x, p) => x + p.a, 0), haand: Math.round(S.money) };
    } catch (e) { return 'feil: ' + e }
  }, Number(process.env.LG_TRIBUTE_KEEP || 1e7), 250000, Number(process.env.LG_BANK_PAY || 1e9));
  say('BANK', reason, r);
  return r;
};
const KEEP = Number(process.env.LG_TRIBUTE_KEEP || 1e7);     // behold på hånden (arbeidskapital til jobben — 6,6 mill nådde salgstaket)

// ---- tribute: (1) store pakker til respekt-taket — respekt per betaling vokser logaritmisk,
// så store pakker gir mest KASSE-PENGER under taket på 3000/dag. (2) ETTER taket fortsetter
// vi å betale: penger lander i kassa uten respekt (verifisert live: ok:true, resp:0), til
// dagens figur-grense (tcap, ca. 100+ mill/dag, PZUD stoppet ved ~40–50) nekter flere.
// (3) Resten settes i banken og hentes ut 1 mrd om gangen når den har det.
if (STEPS.has('tribute')) {
  await globalThis.closeAll();
  await page.evaluate(() => { gjengDialog('k'); return 0 });
  await page.waitForSelector('#slip #gTGo', { timeout: 20000 });
  const CHUNK = Number(process.env.LG_TRIBUTE_CHUNK || 1e7); // pakke-størrelse i respekt-fasen
  const REST = Number(process.env.LG_TRIBUTE_REST || 1e8);   // pakke-størrelse etter taket (tømming)
  let paid = 0, n = 0, prev = G.respToday;
  while (n < 120) {
    const money = (await game()).money;
    const amt = Math.min(G.respToday < G.respCap ? CHUNK : REST, money - KEEP);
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
  await bankPhase('etter-tributt');
  stWrite();
}

// ---- daily street fight: district with the best expected control gain ----
if (STEPS.has('fight')) {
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
    say('FIGHT', result || 'no result');
    FIGHTST = 'used';
    await globalThis.closeAll();
    }
  }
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
await page.evaluate(async () => { try { if (S && !S.over) saveGame(); await skyPush(S && S.imp ? 'saveI' : 'save'); await skyPush('prof') } catch (e) {} });
say('END', await game(), G);
await browser.close();
