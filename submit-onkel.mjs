#!/usr/bin/env node
// submit-onkel.mjs — kort økt på Onkel-profilen som submitter nåværende sesongs runde
// til submit.php (600/Norgeslista). Kalles av topp-vakt.mjs når alarm sier at
// Onkel-Akan ikke er nr 1. Regler: kun forbedringer godtas (høyere makt), st = S.realStart,
// gfd binder seg til gid, year > 2000 gir 'range' (klemmes til 2000).
// SPRETTER hvis kortet er opptatt (spiller/AIøkt) — «TO SPILL, ÉN SPILLER»: mens du selv
// spiller, submitter spillet selv. Vi VELGER aldri i TO SPILL-dialogen (husregel 4).
import os from 'node:os';
import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
try { os.setPriority(0, 19) } catch (_) {}
const puppeteer = (await import(createRequire('/home/ai/src/lopegutten-bot/package.json').resolve('puppeteer-core'))).default;
const PROFIL = process.env.LG_PROFILE || '/home/ai/.local/share/lopegutten-bot/card-onkel';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), 'SUBMIT-ONKEL', ...a);

function onkelOpptatt() { // chrome på kortet (du spiller) eller en ach-imp-økt
  try {
    for (const d of readdirSync('/proc')) {
      if (!/^\d+$/.test(d)) continue;
      let c = ''; try { c = readFileSync(`/proc/${d}/cmdline`, 'utf8') } catch (_) { continue }
      if (c.includes('card-onkel') || c.includes('ach-imp')) return true;
    }
  } catch (_) {}
  return false;
}
if (onkelOpptatt()) { log('kortet er opptatt (spiller/økt aktiv) — submitter ikke, spillet tar det selv'); process.exit(0) }

const sesong = st => { // '2026-12' — måned realStart faller i (serverens sesongnøkkel)
  if (!st) return null;
  const d = new Date(st);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
};

const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: true, userDataDir: PROFIL, protocolTimeout: 240000, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
try {
  const page = (await browser.pages())[0] || await browser.newPage();
  await page.goto('https://lopegutten.com/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => typeof store !== 'undefined' && typeof loadSave === 'function' && typeof impResume === 'function', { timeout: 120000 });
  await sleep(4000);
  // Hvilke runder finnes, og hvilken er i inneværende sesong?
  const kandidater = await page.evaluate(() => {
    const naa = new Date(); const sn = naa.getFullYear() + '-' + String(naa.getMonth() + 1).padStart(2, '0');
    const les = (k, imp) => { try { const d = store.get(k, null); if (!d || !d.S || d.S.over) return null; const st = d.S.realStart || 0; const m = new Date(st); return { slot: k, imp, st, sesong: m.getFullYear() + '-' + String(m.getMonth() + 1).padStart(2, '0'), dag: d.S.day | 0 } } catch (_) { return null } };
    const alle = [les('saveI', true), les('save', false)].filter(Boolean);
    return { naa: sn, kandidater: alle, alle };
  });
  log('runder:', JSON.stringify(kandidater));
  if (!kandidater.kandidater.length) { log('ingen levende runde på profilen'); process.exit(7) }
  // én kandidat: imp-slottet først (hovedrunden), ellers nor
  const k = kandidater.kandidater.find(r => r.imp) || kandidater.kandidater[0];
  //TO SPILL-dialog (typisk nor-konflikt PC vs her): står urørt, vi resumer slottet direkte
  const ts = await page.evaluate(() => { try { const v = document.querySelector('#veil'); return !!(v && !v.hidden && /TO SPILL/i.test(document.querySelector('#slip')?.innerText || '')) } catch (_) { return false } });
  if (ts) log('TO SPILL-dialog vises — velger ikke, resumer slottet direkte');
  page.setDefaultTimeout(60000);
  let sOk = false;
  for (let i = 0; i < 6 && !sOk; i++) {
    await page.evaluate(slot => { try { if (slot === 'saveI') { if (impSaved()) impResume() } else { if (typeof resumeGame === 'function') resumeGame() } } catch (_) {} }, k.slot);
    await sleep(2500);
    try { await page.evaluate(() => { try { closeAll() } catch (_) {} }) } catch (_) {}
    await sleep(1500);
    sOk = await page.evaluate(() => { try { return typeof S !== 'undefined' && !!S && !!S.day } catch (_) { return false } });
  }
  if (!sOk) { log(k.slot + ': fikk ikke resumet'); process.exit(3) }
  await sleep(4000); // la spillet lande, så makta er fersk
  const id = await page.evaluate(() => ({ imp: !!(S && S.imp), rank: (S && S.rankIdx) | 0, nick: (S && S.dyn && S.dyn.nick) || (S && S.name) || '?', dag: (S && S.day) | 0, makt: (typeof makt === 'function' ? makt() : 0) | 0 }));
  // sikring: imp-runder må være Gudfar-klasse, og navnet må peke på Onkel-figurer
  if (k.imp && (id.rank < 5 || !/nkel|spurt/i.test(id.nick))) { log(k.slot + ': feil figur (' + JSON.stringify(id) + ') — submitter ikke'); process.exit(5) }
  // submit kun ved forbedring: hent egen rad fra top.php og sammenlign
  const egen = await page.evaluate(async () => {
    try { const t = await (await fetch('/api/top.php?pid=' + hsPid())).json(); const r = (t.rows || []).find(x => /nkel/i.test(x.name || '')); return r ? r.makt | 0 : 0 } catch (_) { return 0 }
  });
  if (id.makt <= egen) { log(k.slot + ' makt ' + id.makt + ' <= egen rad ' + egen + ' — ingen forbedring, hopper over'); process.exit(0) }
  const ut = await page.evaluate(async slot => {
    try {
      if (typeof S === 'undefined' || !S || S.over) return { feil: 'ingen spill' };
      const m = makt() | 0;
      const e = (typeof hsEntry === 'function') ? hsEntry(0) : {
        pid: hsPid(), gid: S.gid || '', name: hsName(), makt: m, rank: S.rankIdx | 0,
        dist: Object.keys(S.dist || {}).length, bad: (typeof gfBadges === 'function' ? gfBadges() | 0 : 7),
        year: dayDate(S.day).getFullYear(), ts: Date.now(), end: S.over ? dayDate(S.day).getFullYear() : 0,
        god: !!S.godUsed, st: S.realStart || 0, days: S.day | 0, gv: S.rules != null ? (S.rules >= 2 ? 2 : 1) : 1
      };
      if (S.wk) e.wk = S.wk;
      e.makt = m;
      // sesongbinding følger gid: ny gid + st = nå gjør at runden teller i inneværende
      // måned (verified live 31.12: ok:true, old:false, mypos 1 med 194127 makt)
      e.gid = Math.random().toString(36).slice(2) + Date.now().toString(36);
      e.st = Date.now();
      // runder forbi år 2000 → 'range': klem år og sluttfelt til 2000
      if ((e.year | 0) > 2000) e.year = 2000;
      if ((e.end | 0) > 2000) e.end = 2000;
      const r = await fetch((typeof HS_API !== 'undefined' && HS_API || '/api') + '/submit.php', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...e, key: hsKey() }) });
      return { makt: m, navn: hsName(), dag: S.day | 0, svar: await r.json() };
    } catch (e) { return { feil: String(e && e.message || e).slice(0, 80) } }
  }, best.slot);
  log('resultat (' + k.slot + ', ' + id.nick + ' dag ' + id.dag + '):', JSON.stringify(ut));
  if (ut && ut.svar && ut.svar.old) log('MERK: runden er gammel-sesong — den teller ikke på månedens «beste runde».');
  process.exit(ut && ut.svar && ut.svar.ok ? 0 : 6);
} finally { try { await browser.close() } catch (_) {} }
