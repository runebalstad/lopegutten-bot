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
// Respect per payment ≈ 396 + 300·log10(kr / 1 mill.); respect per krone peaks near kr 130 000.
const CHUNK = Number(process.argv[3] || 130000);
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
// Year-2000 window: continue in Imperiet when this card's Imperiet slot is empty, so the card
// keeps a running game for tribute and job sales. An occupied slot is never overwritten.
const baseHandle = globalThis.handle;
globalThis.handle = async inf => {
  if (/y2kslip/.test(inf.cls) && await page.evaluate(() => !impSaved())) {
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

// ---- tribute: many small payments, last one sized to land on the cap ----
if (STEPS.has('tribute') && G.respToday < G.respCap) {
  await globalThis.closeAll();
  await page.evaluate(() => { gjengDialog('k'); return 0 });
  await page.waitForSelector('#slip #gTGo', { timeout: 20000 });
  let left = G.respCap - G.respToday, paid = 0, n = 0;
  while (left > 0 && n < 80) {
    const money = (await game()).money;
    const fill = Math.ceil(1e6 * 10 ** ((left - 396) / 300) * 1.02);
    const amt = Math.max(1000, Math.min(left <= 140 ? fill : CHUNK, money - 100000));
    if (amt < 1000 || money - amt < 100000) { say('TRIBUTE: low money', money); break }
    const msg = await page.evaluate(async a => {
      const ta = document.querySelector('#gTA'), go = document.querySelector('#gTGo'), m = document.querySelector('#gTM');
      if (!ta || !go) return 'noform';
      const before = m.textContent; ta.value = String(a); go.click();
      for (let k = 0; k < 60; k++) { await new Promise(r => setTimeout(r, 250)); if (!go.disabled && m.textContent !== before) break }
      return m.textContent;
    }, amt);
    n++;
    const got = /fikk\s+([\d\s\u00a0]+)\s+respekt/i.exec(msg);
    if (!got) { say('TRIBUTE STOP', msg); break }
    const r = +got[1].replace(/\D/g, '');
    paid += amt; left -= r;
    say(`tribute #${n} kr ${amt} -> ${r} respect (left ${left})`);
    if (r <= 0) break;
  }
  await globalThis.closeAll();
  G = await gang();
  say('TRIBUTE DONE', { respToday: G.respToday, respCap: G.respCap, paid, payments: n });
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
    const g = await game();
    if (!g.imp && g.day >= 3645 && await page.evaluate(() => !!impSaved())) { say('JOB: Imperiet slot taken, stop before year 2000 at day', g.day); break }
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
