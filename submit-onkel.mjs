#!/usr/bin/env node
// submit-onkel.mjs — kort økt på Onkel-profilen som lar spillet regne ut makta og
// submitter til submit.php (600/Norgeslista). Kalles av topp-vakt.mjs når alarm sier
// at Onkel-Akan ikke er nr 1. SPRETTER hvis kortet er opptatt (spiller/AIøkt) —
// «TO SPILL, ÉN SPILLER»: mens du selv spiller, submitter spillet selv.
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

const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: true, userDataDir: PROFIL, protocolTimeout: 240000, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
try {
  const page = (await browser.pages())[0] || await browser.newPage();
  await page.goto('https://lopegutten.com/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => typeof store !== 'undefined' && typeof loadSave === 'function' && typeof impResume === 'function', { timeout: 120000 });
  await sleep(4000);
  const lagring = await page.evaluate(() => { try { const d = store.get('saveI', null); return d && d.S && !d.S.over } catch (_) { return false } });
  if (!lagring) { log('ingen levende Imperiet-lagring'); process.exit(4) }
  page.setDefaultTimeout(60000);
  // konflikt: STOPP, aldri velg (husregel 4)
  const cf = await page.evaluate(() => { const v = document.querySelector('#veil'); return !!(v && !v.hidden && /TO SPILL|TWO GAMES/i.test(document.querySelector('#slip')?.innerText || '')) });
  if (cf) { log('TO SPILL, ÉN SPILLER — stopper uten å velge'); process.exit(5) }
  // resume robust
  let sOk = false;
  for (let k = 0; k < 8 && !sOk; k++) {
    await page.evaluate(() => { try { if (impSaved()) impResume(); else if (typeof resumeGame === 'function' && !document.querySelector('#title').hidden) resumeGame() } catch (_) {} });
    await sleep(1500);
    await page.evaluate(() => { try { const b = [...document.querySelectorAll('#veil button, #slip button')].find(x => /behold dette|behold lokal/i.test(x.textContent || '')); if (b) b.click() } catch (_) {} });
    await sleep(1500);
    sOk = await page.evaluate(() => { try { return typeof S !== 'undefined' && !!S && !!S.day } catch (_) { return false } });
  }
  if (!sOk) { log('fikk ikke resumet spillet'); process.exit(3) }
  await sleep(5000); // la spillet lande (ladning/tekst-TV), så makta er fersk
  const ut = await page.evaluate(async () => {
    try {
      if (typeof S === 'undefined' || !S || S.over) return { feil: 'ingen spill' };
      const m = (typeof makt === 'function' ? makt() : 0) | 0;
      const e = (typeof hsEntry === 'function') ? hsEntry(0) : {
        pid: hsPid(), gid: S.gid || '', name: hsName(), makt: m, rank: S.rankIdx | 0,
        dist: Object.keys(S.dist || {}).length, bad: (typeof gfBadges === 'function' ? gfBadges() | 0 : 7),
        year: dayDate(S.day).getFullYear(), ts: Date.now(), end: S.over ? dayDate(S.day).getFullYear() : 0,
        god: !!S.godUsed, st: S.realStart || 0, days: S.day | 0, gv: S.rules != null ? (S.rules >= 2 ? 2 : 1) : 2
      };
      if (S.wk) e.wk = S.wk;
      e.makt = m; // frisk makt, ikke ev. cached
      // Rundar som har spilt forbi år 2000 sender year > 2000 → serveren svarer «range».
      // Klem til 2000 (ferdig-runde-formatet) så submiten i det minste lander.
      if ((e.year | 0) > 2000) e.year = 2000;
      const r = await fetch((typeof HS_API !== 'undefined' && HS_API || '/api') + '/submit.php', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...e, key: hsKey() }) });
      return { makt: m, navn: hsName(), dag: S.day | 0, svar: await r.json() };
    } catch (e) { return { feil: String(e && e.message || e).slice(0, 80) } }
  });
  log('resultat:', JSON.stringify(ut));
  if (ut && ut.svar && ut.svar.old) log('MERK: runden er gammel-sesong (startet før denne måneden) — den teller IKKE på månedens «beste runde». Fersk runde i måneden er veien til 1. plass.');
  process.exit(ut && ut.svar && ut.svar.ok ? 0 : 6);
} finally { try { await browser.close() } catch (_) {} }
