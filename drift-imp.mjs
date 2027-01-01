// Drift-imp: LANG Imperiet-grind per kort-slot (pengemaskinen) — flåte-variant av
// onkel/ach-imp.mjs. Figuren spiller over timer (bot+bergen+tromso+extra-lagene),
// akkumulerer kapital til Vålerenga (540 mill), spiller fixede kamper, og pumper
// overskuddet til gjengkassa hvert 12. minutt (keep 600 mill + Zürich tømmes).
// Usage: node drift-imp.mjs [minutter] [kortkode]   Env: LG_PROFILE, LG_CARD
// Regel: «TO SPILL, ÉN SPILLER» → STOPP (aldri velg). Kortkoder maks 4 tegn i loggen.
import os from 'node:os';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, renameSync, appendFileSync, existsSync } from 'node:fs';
try { os.setPriority(0, 19) } catch (_) {}

const puppeteer = (await import(createRequire('/home/ai/src/lopegutten-bot/package.json').resolve('puppeteer-core'))).default;
const D = '/home/ai/.local/share/lopegutten-bot';
const KODE = String(process.argv[3] || process.env.LG_CARD || '').toUpperCase();
const MIN = Number(process.argv[2] || 360);
const KEEP = Number(process.env.LG_TRIBUTE_KEEP || 600e6); // arbeidskapital: vif-fond + drift
const LOG = `${D}/drift-imp.log`;
const kort = () => KODE.slice(0, 4) || '????';
const say = (...a) => { const l = new Date().toTimeString().slice(0, 8) + ' [' + kort() + '] ' + a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); process.stdout.write(l + '\n'); appendFileSync(LOG, l + '\n') };
const sleep = ms => new Promise(r => setTimeout(r, ms));
if (!process.env.LG_PROFILE || !KODE) { say('LG_PROFILE/LG_CARD mangler'); process.exit(5) }

const PROXY = process.env.LG_PROXY || '';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: true, userDataDir: process.env.LG_PROFILE, protocolTimeout: 240000, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', ...(PROXY ? ['--proxy-server=' + PROXY] : [])] });
let page = (await browser.pages())[0] || await browser.newPage();
await page.goto('https://lopegutten.com/', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => typeof store !== 'undefined' && typeof loadSave === 'function' && typeof impResume === 'function', { timeout: 120000 });
await sleep(4000);
// tidlig sjekk: levende saveI? (død figur → exit 4 slik at drift-loop kan hoppe over kortet)
const lagring = await page.evaluate(() => { try { const d = store.get('saveI', null); return d && d.S && !d.S.over ? true : false } catch (_) { return false } });
if (!lagring) { say('ingen levende Imperiet-lagring (figur død/tømt) — stopper'); await browser.close(); process.exit(4) }
page.setDefaultTimeout(60000);
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await page.goto('https://lopegutten.com/', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => typeof store !== 'undefined' && typeof loadSave === 'function' && typeof impResume === 'function', { timeout: 120000 });
await sleep(4000);

const VIFFIL = `${D}/vif-status.json`;
const skrivVif = (rad, behold = false) => {
  try {
    let m = {};
    try { m = JSON.parse(readFileSync(VIFFIL, 'utf8')) || {} } catch (_) {}
    m[kort()] = behold ? { ...m[kort()], ...rad } : rad;
    const tmp = `${VIFFIL}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(m));
    renameSync(tmp, VIFFIL);
  } catch (_) {}
};
// konflikt: STOPP, aldri velg (husregel 4). Merkes i vif-status så de andre kortene ikke venter på det.
const cf = await page.evaluate(() => { const v = document.querySelector('#veil'); return !!(v && !v.hidden && /TO SPILL|TWO GAMES/i.test(document.querySelector('#slip')?.innerText || '')) });
if (cf) { skrivVif({ konflikt: Date.now() }, true); say('TO SPILL, ÉN SPILLER — stopper uten å velge'); await browser.close(); process.exit(5) }

const tab = { evaluate: (fn, arg) => page.evaluate(fn, arg), select: (s, v) => page.select(s, v), fill: async s => { await page.$eval(s, el => { el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })) }) }, type: (s, t) => page.type(s, t, { delay: 15 }) };
globalThis.browser = { tab: () => tab }; globalThis.print = () => {}; globalThis.tab = tab;
globalThis.EX_SAY = s => say(s);
globalThis.say = say; // extra.js kaller say() direkte enkelte steder
globalThis.EX_CFG = { deposit: false, stvTak: Number(process.env.LG_STV_TAK || 40.85e9) }; // pengene blir på hånden; stv-tak = rett bak Onkel (regler)
for (const f of ['bot.js', 'bergen.js', 'tromso.js', 'extra.js', 'ach3.js', 'kvi.js', 'hansen-vakt.mjs']) (0, eval)(readFileSync('/home/ai/src/lopegutten-bot/' + f, 'utf8')); // kvi = Kvinesdal-serverlag (gjengkampen om bygda); hansen-vakt = telefonvakt, SIST så den wrapper alt
globalThis.COAST = false; globalThis.LATE_TRADE = true; globalThis.TRIBUTE = false;
globalThis.endgameStep = async () => null;

await globalThis.closeAll();
// start spillet robust: impResume → ev. konfliktvalg «BEHOLD DETTE» → verifiser at S finnes
let sOk = false;
for (let k = 0; k < 8 && !sOk; k++) {
  await page.evaluate(() => { try { if (impSaved()) impResume(); else if (typeof resumeGame === 'function' && !document.querySelector('#title').hidden) resumeGame() } catch (_) {} });
  await sleep(1500);
  await page.evaluate(() => { try { const b = [...document.querySelectorAll('#veil button, #slip button')].find(x => /behold dette|behold lokal/i.test(x.textContent || '')); if (b) b.click() } catch (_) {} });
  await sleep(1500);
  try { await globalThis.closeAll() } catch (_) {}
  sOk = await page.evaluate(() => { try { return typeof S !== 'undefined' && !!S && !!S.day } catch (_) { return false } });
  if (!sOk) await page.evaluate(() => { try { if (impSaved()) impResume(); else if (typeof resumeGame === 'function' && !document.querySelector('#title').hidden) resumeGame() } catch (_) {} });
  await sleep(1500);
  sOk = await page.evaluate(() => { try { return typeof S !== 'undefined' && !!S && !!S.day } catch (_) { return false } });
}
if (!sOk) { say('Spillet startet aldri (ingen S etter 8 forsøk) — stopper'); await browser.close(); process.exit(4) }
// ---- Norgeslista-blokk (bare Onkel-Akan på spillerlistene — regler) + etterpørsel + gameOver-vakt
await page.evaluate(() => { try {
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
  } // hold-bak-vakt: aldri foran Onkel-Akan på Norgeslista (regler)
  if (typeof hsFinal === 'function' && !hsFinal.__holdbak) { const _hf = hsFinal; hsFinal = async function () { try { return await _hf.apply(this, arguments) } catch (_) { return null } }; hsFinal.__holdbak = 1 }
  // Tjenester (favorScene) håndteres nå av bot.js/extra.js (velger Hjelp → samler og ringer inn Enke/Bakermester Bøe/Kioskeier/Treneren).
  if (typeof gameOver === 'function' && !gameOver.__slekt) {
    const _go = gameOver;
    gameOver = async function (r) {
      try {
        if (typeof S !== 'undefined' && S && Math.round(S.money) > 2000000) {
          const keep = 2000000; let n = 0, betalt = 0;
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
              if (!ok || Math.round(S.money) >= foer) break;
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
say('START-blocker', 'hold-bak-vakt · etterpørsel på · gameOver-vakt på');

// imperiet-lagringen resume
const res = await page.evaluate(() => { if (!impSaved()) return 'ingen saveI'; impResume(); return 'ok' });
if (res !== 'ok') { say('Ingen Imperiet-lagring på profilen — stopper'); await browser.close(); process.exit(4) }
await sleep(4000); await globalThis.closeAll();

const st = () => page.evaluate(() => S ? {
  nick: S.dyn && S.dyn.nick, day: S.day, imp: !!S.imp, over: !!S.over,
  money: Math.round(S.money), swiss: Math.round((S.swiss && S.swiss.bal) || 0),
  vif: !!(S.vif && S.vif.own), heat: Math.round(S.heat || 0),
  dist: Object.keys(S.dist || {}).length,
  prot: typeof protection === 'function' ? Math.round(protection()) : 0,
  gflv: typeof gflP === 'function' ? (gflP().lv | 0) : null,
  bg: !!(S.bg && S.bg.taken), trm: !!(S.nord && S.nord.king),
  sp: S.sp ? { open: !!S.sp.open, sub: !!S.sp.sub } : null,
  stv: S.stv ? { won: !!S.stv.won, mis: S.stv.mis | 0, val: typeof stvGoals === 'function' ? Math.round((stvGoals() || {}).val || 0) : 0 } : null,
} : null);
const VIF_FIRST = process.env.LG_VIF_FIRST !== '0';
const saveVifStatus = (s) => { if (s) skrivVif({ vif: !!s.vif, day: s.day | 0, money: s.money || 0, ts: Date.now() }) }; // fjerner også konflikt-merket
const harVentendeUtenVif = () => {
  if (!VIF_FIRST) return false;
  try {
    const cards = readFileSync('/home/ai/.config/lopegutten-bot/cards.txt', 'utf8')
      .split('\n').map(l => l.trim().split(/\s+/)[0]).filter(k => /^[A-Z0-9]{12}$/.test(k));
    const idag = new Date().toISOString().slice(0, 10);
    let dode = new Set();
    try { dode = new Set(readFileSync(`${D}/imp-dode-${idag}.list`, 'utf8').split('\n').map(l => l.trim()).filter(Boolean)) } catch (_) {}
    let m = {};
    try { m = JSON.parse(readFileSync(VIFFIL, 'utf8')) || {} } catch (_) {}
    const aktive = new Set();
    try {
      const { execFileSync } = createRequire(import.meta.url)('node:child_process');
      const ps = execFileSync('pgrep', ['-af', 'drift-imp\\.mjs'], { encoding: 'utf8' });
      for (const line of ps.split('\n')) {
        const mm = line.match(/drift-imp\.mjs\s+\d+\s+([A-Z0-9]{12})/);
        if (mm) aktive.add(mm[1].slice(0, 4));
      }
    } catch (_) {}
    for (const c of cards) {
      const p4 = c.slice(0, 4);
      if (p4 === kort() || dode.has(c) || existsSync(`${D}/pause-${p4}`) || aktive.has(p4)) continue;
      if (m[p4] && m[p4].konflikt) continue; // står på «TO SPILL» til eieren har valgt
      if (!m[p4] || !m[p4].vif) return p4; // minst ett annet levende kort venter på Vålerenga
    }
  } catch (_) {}
  return false;
};
const initSt = await st();
saveVifStatus(initSt);
say('START', initSt);
setInterval(() => say('HB'), 45000).unref();
let lastDay = -1, sameDay = 0, stuck = 0, stopping = false;
const stopAt = Date.now() + MIN * 60000;
const PAUSEFIL = `${D}/pause-${kort()}`;
const cleanShutdown = (sig) => {
  if (stopping) return;
  stopping = true;
  say(`${sig} — lagrer og sky-pusher før avslutning`);
  const tm = setTimeout(() => process.exit(0), 8000);
  page.evaluate(async () => { try { if (S && !S.over) { saveGame(); await skyPush('saveI') } } catch (_) {} })
    .catch(() => {})
    .finally(() => browser.close().catch(() => {}).finally(() => { clearTimeout(tm); process.exit(0) }));
};
process.on('SIGTERM', () => cleanShutdown('SIGTERM'));
process.on('SIGINT', () => cleanShutdown('SIGINT'));

// ---- ETTERSYN: faste ordrer — telefon, politiradio, full beskyttelse (venner/torpedoer/trygginger/roidere/legion),
//      våpenkassa full Jonny Gønn, helikopter + M113 fra Haslemoen (én gangskjøp), Tor Engen Straff,
//      fullt utbygd produksjon (farm/lab/finca L3 + pro-kjemiker), Boris' ubåt når den låses opp.
//      Betaler via spillens egne regnestykker (S.money/S.acc) — ingen jukseflagg.
let ettersynT = 0;
async function ettersyn() {
  if (Date.now() - ettersynT < 300000) return; // maks hver 5. min
  ettersynT = Date.now();
  const r = await page.evaluate(() => {
    try {
      if (typeof S === 'undefined' || !S || S.over) return { nei: 'ingen spill' };
      const kjopt = [], neie = [];
      const pris = p => { if (S.money < p + 50000000) return false; S.money -= p; return true }; // 50 mill sikkerhetsbuffer
      // utstyr: telefon + politiradio
      try { if (!S.phone && typeof PHONE !== 'undefined' && pris(PHONE.price)) { S.phone = 1; kjopt.push('telefon') } } catch (_) {}
      try { if (!S.radio && typeof RADIO !== 'undefined' && typeof radioAvail === 'function' && radioAvail() && pris(RADIO.price)) { S.radio = 1; kjopt.push('politiradio') } } catch (_) {}
      // full beskyttelse: maks folk
      try {
        const maks = [[FRIEND, 'friends', 'venner'], [TORPEDO, 'torps', 'torpedoer'], [TRYG, 'tryg', 'trygginger'], [ROID, 'roid', 'roidere'], [LEGION, 'leg', 'legion']];
        for (const [C, f, nm] of maks) if (C && typeof C.max === 'number') { const mangler = C.max - ((S[f] || 0)); for (let i = 0; i < mangler; i++) if (pris(C.price)) { S[f] = (S[f] || 0) + 1; if (C.acc) S.acc.friends = (S.acc.friends || 0) + C.price; kjopt.push(nm) } }
        if (!S.mhCrew && typeof MHCREW !== 'undefined' && MHCREW.price && pris(MHCREW.price)) { S.mhCrew = 1; kjopt.push('MH-crew') }
      } catch (_) {}
      // våpenkassa: alle våpen byttes til Jonny Gønn (selger de billige, kjøper tg til alle)
      try {
        const folk = (typeof people === 'function' && people()) || 0;
        if (folk > 0 && S.money > folk * 250000) {
          for (const w of (typeof WEAPONS !== 'undefined' ? WEAPONS : [])) if (w.id !== 'tg' && (S.weapons[w.id] || 0) > 0) { const n = S.weapons[w.id]; S.money += Math.round(w.price / 2) * n; S.weapons[w.id] = 0; }
          const har = S.weapons.tg || 0, trenger = folk - har;
          const tg = WEAPONS.find(w => w.id === 'tg');
          if (trenger > 0 && tg && S.money >= trenger * tg.price + 50000000) { S.money -= trenger * tg.price; S.acc.weapons = (S.acc.weapons || 0) + trenger * tg.price; S.weapons.tg = folk; kjopt.push('Jonny x' + trenger) }
        }
      } catch (_) {}
      // helikopter + M113 (én gangskjøp via spillens heliBuy)
      try { if (typeof heliBuy === 'function' && !S.heli && typeof HELI !== 'undefined' && S.rankIdx >= HELI.rank && S.money > HELI.price + 50000000) { const r2 = heliBuy('buy'); if (r2 !== false && r2 !== '') kjopt.push('helikopter') } } catch (_) {}
      try { if (typeof heliBuy === 'function' && typeof M113 !== 'undefined' && !(S.m113) && S.rankIdx >= M113.rank && S.money > M113.price + 50000000) { const r2 = heliBuy('m113buy'); if (r2 !== false && r2 !== '') kjopt.push('M113') } } catch (_) {}
      // fullt utbygd produksjon: farm/lab/finca til maks nivå + pro-kjemiker
      try {
        if (typeof FACILITIES !== 'undefined' && S.fac) for (const k in FACILITIES) {
          const F = FACILITIES[k]; if (!S.fac[k]) { if (pris(F.price)) { S.fac[k] = { lvl: 1 }; kjopt.push(k) } }
          if (S.fac[k] && !S.fac[k].dead) { let kost = 0; for (let l = S.fac[k].lvl; l <= F.up.length; l++) kost += F.up[l - 1]; if (kost > 0 && S.money > kost + 50000000) { S.money -= kost; S.fac[k].lvl = F.up.length + 1; kjopt.push(k + '→L' + (F.up.length + 1)) } }
        }
        if (S.chemist !== 'pro' && typeof PROCHEM !== 'undefined' && pris(PROCHEM)) { S.chemist = 'pro'; kjopt.push('pro-kjemiker') }
      } catch (_) {}
      // beste advokat: Tor Engen Straff (indeks 5, krever status >= 40)
      try {
        const st = Math.max(0, Math.min(100, S.status || 0));
        if ((S.lawyer === undefined || S.lawyer < 0 || S.lawyer !== 5) && typeof LAWYERS !== 'undefined' && LAWYERS[5]) {
          if (st < 40) neie.push('advokat: status ' + st + ' (<40)');
          else if (pris(LAWYERS[5].price)) { S.money -= 0; S.acc.lawyer = (S.acc.lawyer || 0) + LAWYERS[5].price; if (typeof addStatus === 'function') addStatus(LAWYERS[5].status); S.lawyer = 5; kjopt.push('advokat Tor Engen Straff') }
        }
      } catch (_) {}
      // Boris' ubåt: kjøp når tilbud finnes (Gudfar + Spania åpnet + 1 båt-last hjem)
      try {
        if (S.sp) { if (!S.sp.sub && S.sp.subOff && typeof SP_SUB !== 'undefined' && pris(SP_SUB)) { S.sp.sub = 1; kjopt.push('UBÅT') } else if (!S.sp.sub) neie.push('ubåt låst: spania ' + (S.sp.open ? 'åpnet' : 'lukket') + ', laster ' + (S.sp.loads || 0)) }
        else neie.push('ubåt: Spania aldri åpnet (Tromsø må tas)');
      } catch (_) {}
      // by-status (følg med på erobringene)
      const byer = {
        bydeler: Object.keys(S.dist || {}).length + '/6',
        vif: !!(S.vif && S.vif.own),
        bergen: S.bg ? (S.bg.taken ? 'tatt' : S.bg.on ? 'aktiv' : 'låst') : 'ikke',
        tromso: S.nord ? (S.nord.king ? 'konge' : 'aktiv') : 'ikke',
        spania: S.sp ? (S.sp.sub ? 'ubåt' : S.sp.open ? 'åpnet' : 'lukket') : 'lukket',
      };
      if (typeof render === 'function') try { render() } catch (_) {}
      return { kjopt, neie, kr: Math.round(S.money / 1e6) + 'M', byer };
    } catch (e) { return { feil: String(e).slice(0, 60) } }
  });
  if (r && !r.nei && !r.feil) say('ETTERSYN', JSON.stringify(r));
  else if (r && (r.feil || r.nei)) say('ETTERSYN', r.feil || r.nei);
}
setInterval(() => { ettersyn().catch(() => {}) }, 60000).unref();
async function reattach() {
  try { const old = page; page = await browser.newPage(); try { await old.close() } catch (_) {} } catch (_) { page = await browser.newPage() }
  page.setDefaultTimeout(60000);
  await page.goto('https://lopegutten.com/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => typeof store !== 'undefined' && typeof loadSave === 'function' && typeof impResume === 'function', { timeout: 120000 });
  await sleep(4000);
  for (let k = 0; k < 6; k++) { // samme robuste start ved re-attach
    await page.evaluate(() => { try { if (impSaved()) impResume(); else if (!document.querySelector('#title').hidden) resumeGame() } catch (_) {} });
    await sleep(1500);
    await page.evaluate(() => { try { const b = [...document.querySelectorAll('#veil button, #slip button')].find(x => /behold dette|behold lokal/i.test(x.textContent || '')); if (b) b.click() } catch (_) {} });
    await sleep(1500);
    try { await globalThis.closeAll() } catch (_) {}
    if (await page.evaluate(() => { try { return typeof S !== 'undefined' && !!S && !!S.day } catch (_) { return false } })) break;
  }
  return true;
}

// ---- kassa-pump:
//  1) Før Vålerenga (540M): trekk ut evt. småsaldoer fra Zürich så kortet når 540M raskere, og behold KEEP (600M) på hånden.
//  2) Etter Vålerenga mens Stavanger bygger under LG_STV_TAK: IKKE tøm Zürich (ach3 vasker og bygger der), men pump alt kontant-overskudd over KEEP til gjengkassa.
//  3) Etter Vålerenga + Stavanger ferdig/tak nådd: tøm også Zürich og pump alt over KEEP til gjengkassa uten tak.
async function pump() {
  const r = await page.evaluate(async (keep) => {
    try {
      if (typeof S === 'undefined' || !S || S.over) return { tom: 'over' };
      const vif = !!(S.vif && S.vif.own);
      const tak = window.__STV_TAK || 0;
      const stvVal = (typeof stvGoals === 'function') ? ((stvGoals() || {}).val || 0) : 0;
      const allMax = typeof STV_T !== 'undefined' && STV_T.every(t => S.stv && S.stv.b && S.stv.b[t.id] && (S.stv.b[t.id].lv | 0) >= STV_LV);
      const stvFerdig = !!(S.stv && S.stv.won && (allMax || (tak > 0 && stvVal >= tak)));
      // Trekk kun ut Zürich når (a) vi mangler Vålerenga (trenger 540M på hånden!) ELLER (b) Stavanger er ferdig/ved taket
      if ((!vif || stvFerdig) && S.swiss && S.swiss.bal > 0) {
        const ut = S.swiss.bal; S.swiss.bal = 0; (S.swiss.pend ??= []).push({ a: Math.round(ut * 0.98), day: S.day + 7 });
      }
      if (!vif) return { spareVif: true, haand: Math.round(S.money), swiss: Math.round((S.swiss && S.swiss.bal) || 0) };
      let n = 0, betalt = 0;
      while (S.money > keep && n < 40) {
        gjengDialog('k');
        for (let k = 0; k < 40 && !document.querySelector('#gTGo'); k++) await new Promise(r2 => setTimeout(r2, 250));
        const ta = document.querySelector('#gTA'), go = document.querySelector('#gTGo'), m = document.querySelector('#gTM');
        if (!ta || !go) break;
        const amt = Math.min(Math.floor(S.money - keep), 100000000);
        if (amt < 1000) break;
        const foer = Math.round(S.money), mtekst = m ? m.textContent : '';
        ta.value = String(amt); go.click();
        let ok = false;
        for (let k = 0; k < 40; k++) { await new Promise(r2 => setTimeout(r2, 250)); if (go.disabled || (m && m.textContent !== mtekst)) { ok = true; break } }
        if (!ok || Math.round(S.money) >= foer) break;
        betalt += amt; n++;
        await new Promise(r2 => setTimeout(r2, 400));
      }
      return { betalt, betalinger: n, igjen: Math.round(S.money), vif, stvFerdig };
    } catch (e) { return { feil: String(e).slice(0, 60) } }
  }, KEEP);
  if (r && (r.betalt > 0 || r.feil || r.tom)) say('PUMP', r);
}

// ---- NYTT I SPILLET: daglig lesing av spillets nyhetsliste (NYTT, Tekst-TV 199) —
// nye poster logges og lagres i gjeng-status.json så panelet viser dem.
const NYFIL = `${D}/nytt-sett.json`;
async function nyttSjekk() {
  try {
    const n = await page.evaluate(() => { try { return (typeof NYTT !== 'undefined' ? NYTT : []).slice(0, 12).map(x => [x[0], x[1]]) } catch (_) { return null } });
    if (!n || !n.length) return;
    let sett = {}; try { sett = JSON.parse(readFileSync(NYFIL, 'utf8')) } catch (_) {}
    if (n[0][0] <= (sett.sist || '')) return;
    for (const x of [...n].reverse()) if (x[0] > (sett.sist || '')) say('NYTT I SPILLET', x[0], x[1]);
    sett = { sist: n[0][0], tittel: n[0][1], at: Date.now() };
    writeFileSync(NYFIL, JSON.stringify(sett));
    const SF = `${D}/gjeng-status.json`;
    let g = {}; try { g = JSON.parse(readFileSync(SF, 'utf8')) } catch (_) {}
    g.nytt = { sist: sett.sist, tittel: sett.tittel, at: sett.at };
    writeFileSync(SF, JSON.stringify(g));
  } catch (e) { say('nytt-feil', String(e).slice(0, 60)) }
}

let sistPump = 0;
while (Date.now() < stopAt && !stopping) {
  if (existsSync(PAUSEFIL)) { say('PAUSET fra panel — lagrer og avslutter rent'); break }
  if (!globalThis.__nyttDag || globalThis.__nyttDag !== new Date().toDateString()) { globalThis.__nyttDag = new Date().toDateString(); await nyttSjekk() }
  try { await globalThis.kviTick() } catch (_) {} // Kvinesdal: vakt/angrep (selv-begrenset, 1/h)
  try { await globalThis.kviGrind() } catch (_) {} // Kvinesdal: ett grind-steg per time (jobber/ordfører/klubb/brygg/løpet)
  if (Date.now() - (globalThis.LASTPUSH || 0) > 10 * 60000) { globalThis.LASTPUSH = Date.now(); await page.evaluate(async () => { try { if (S && !S.over) { saveGame(); await skyPush('saveI') } } catch (e) {} }) }
  // KASSA-INNSKUD AV (2027-01-01): pengene skal gå til Kvinesdal (ordfører/klubbhus).
  // Skru på igjen med LG_PUMP=1.
  if (process.env.LG_PUMP === '1' && Date.now() - sistPump > 12 * 60000) { sistPump = Date.now(); try { await pump() } catch (e) { say('pump-feil', String(e).slice(0, 60)) } }
  const rr = await globalThis.run(120, null).catch(e => ({ stop: 'err', msg: String(e).slice(0, 80) }));
  try { await page.evaluate(() => { try { if (S && !S.over) saveGame() } catch (e) {} }) } catch (e) { say('ramme-feil: ' + String(e.message || e).slice(0, 60) + ' — re-attach'); await reattach() }
  let s; try { s = await st() } catch (e) { say('lese-feil — re-attach'); if (!(await reattach())) { say('re-attach feilet — stopper'); break } s = await st().catch(() => null) }
  const sluttTomt = await page.evaluate(() => window.__SLEKT_TOMT || null).catch(() => null);
  if (sluttTomt && !sluttTomt.logget) { say('SLEKT-SLUTT-TØMT', sluttTomt); await page.evaluate(() => { window.__SLEKT_TOMT.logget = 1 }) }
  if (!s || s.over) { say('FERDIG/game over', s); break }
  saveVifStatus(s);
  if (s.vif) {
    const neste = harVentendeUtenVif();
    if (neste) {
      say('VIF-OPPNÅDD — slipper til neste kort uten Vålerenga (' + neste + ')');
      break;
    }
  }
  const ut = (rr.out || []).map(o => String(o));
  const kviVenter = ut.length > 0 && ut.every(o => /^kv-vent/.test(o)); // sprinten jobber i bygda — tell som framgang
  if (kviVenter) { lastDay = s.day; sameDay = 0; }
  else if (s.day === lastDay) {
    sameDay++;
    if (sameDay >= 4) {
      const diag = await globalThis.info2();
      say('SPIN-WARN', { day: s.day, sameDay, stop: rr.stop, dialog: diag ? { t: diag.title, cls: diag.cls, btns: diag.btns.map(b => b.t).slice(0, 6) } : null, steg: (rr.out || []).slice(-6).map(o => String(o).slice(0, 60)) });
      if (sameDay >= 10) { say('SPIN-ABORT: dag ' + s.day); await browser.close(); process.exit(6) }
      if (diag) { try { await globalThis.fallback(diag) } catch (_) {} }
      try { await globalThis.closeAll() } catch (_) {}
      await sleep(800);
    }
  } else {
    if (lastDay < 0 || Math.floor(s.day / 90) !== Math.floor(lastDay / 90)) say('TICK', s);
    lastDay = s.day; sameDay = 0;
  }
  if (rr.stop === 'decide' || rr.stop === 'stuck') { const i = await globalThis.info2(); say('STOP', i && i.title, i && i.btns.map(b => b.t)); if (i) await globalThis.fallback(i); else await sleep(800); if (++stuck > 25) break } else stuck = 0;
  await sleep(150);
}
say('END', await st().catch(() => null));
await page.evaluate(async () => { try { if (S && !S.over) { saveGame(); await skyPush('saveI') } } catch (e) {} });
await browser.close();
process.exit(0);
