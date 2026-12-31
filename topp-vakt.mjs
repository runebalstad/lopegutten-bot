#!/usr/bin/env node
// topp-vakt.mjs — overvåker «Hvem styrer Oslo?»-listene (lopegutten.com/api) og varsler
// hvis Onkel-Akan ikke ligger nr 1. Ren HTTP, ingen browser-økt (ikke noe kort opptatt).
//
//   start: nohup node topp-vakt.mjs >> ~/.local/share/lopegutten-bot/toppvakt.log 2>&1 &
//   cron:  @reboot (settes i crontab)
//
// Varsel-terskel: når det gjenstår ≤ LG_TOPP_TVARL (default 7 t) til en liste lukker
// og Onkel ikke er nr 1, skrives ALARM-linje + TOPPVAKT-ALARM-fil som panel/krasjvakt kan se.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const DIR = join(homedir(), '.local/share/lopegutten-bot');
const API = process.env.LG_TOPP_API || 'https://lopegutten.com/api';
const PID = process.env.LG_TOPP_PID || 'deameyfujwjmw2rt31k'; // kun oppslags-pid; radene er globale
const ONKEL = /onkel/i;
const VARSEL = Number(process.env.LG_TOPP_TVARL || 7) * 3600e3;      // 7 t
const INTV = Number(process.env.LG_TOPP_INTV || 10) * 60e3;          // hvert 10. min
const ALARMFIL = process.env.LG_TOPP_ALARM || join(DIR, 'TOPPVAKT-ALARM');
const ROOT = dirname(fileURLToPath(import.meta.url));
const SUBMIT_T = Number(process.env.LG_TOPP_SUBMIT_T || 30) * 60e3; // maks ett auto-submit per halvtime
let sistSubmit = 0;
// Auto-submit: alarm = Onkel ikke nr 1 → kort økt på Onkel-profilen som submitter
// frisk makt til submit.php. Datterjobben spretter selv hvis kortet er opptatt.
const submitOnkel = () => new Promise(res => {
  if (Date.now() - sistSubmit < SUBMIT_T) return res('throttle');
  sistSubmit = Date.now();
  const p = spawn('node', [join(ROOT, 'submit-onkel.mjs')], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  let ut = '';
  p.stdout.on('data', d => { ut += d }); p.stderr.on('data', d => { ut += d });
  p.on('close', k => { log('auto-submit ferdig (kode ' + k + ')' + (ut.trim() ? ': ' + ut.trim().split('\n').slice(-2).join(' | ') : '')); res(k) });
  p.on('error', e => { log('auto-submit feil: ' + e.message); res(-1) });
});
const log = (...a) => console.log(new Date().toISOString().slice(0, 16), 'TOPPVAKT', ...a);
const sove = s => new Promise(r => setTimeout(r, s));
const get = async p => { const r = await fetch(`${API}/${p}`, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() };
const timer = ms => { const m = Math.round(ms / 60e3); return m >= 60 ? `${Math.floor(m / 60)}t${m % 60}m` : `${m}m` };

async function sjekk() {
  const [top, fame, uke] = await Promise.all([get('top.php?pid=' + PID), get('fame.php?pid=' + PID), get('uke.php?pid=' + PID)]);
  const naa = Date.now();
  const ut = { ts: naa };

  // Æresgalleriet (all-time, nullstilles aldri)
  const f1 = (fame.rows || [])[0];
  ut.fame = { leder: f1 && f1.name, pts: f1 && f1.pts, erOnkel: !!(f1 && ONKEL.test(f1.name || '')) };

  // Månedens beste runde (top.php) — lukker ved month-end
  const raderT = top.rows || [];
  const t1 = raderT[0];
  const onkelT = raderT.find(r => ONKEL.test(r.name || ''));
  const maktLeder = (t1 && t1.makt) | 0, maktOnkel = (onkelT && onkelT.makt) | 0;
  const topIgjen = ((top.ends | 0) * 1000 || 0) - naa;   // ends er i sekunder
  ut.top = { leder: t1 && t1.name, makt: maktLeder, onkelPos: onkelT ? raderT.indexOf(onkelT) + 1 : 0, onkelMakt: maktOnkel,
             slutt: top.ends, tIgjen: topIgjen, behov: Math.max(0, maktLeder + 1 - maktOnkel),
             sesong: top.label, alarm: false };

  // Ukas liste (uke.php)
  const raderU = uke.rows || [];
  const u1 = raderU[0];
  const onkelU = raderU.find(r => ONKEL.test(r.name || ''));
  const gainLeder = (u1 && u1.gain) | 0, gainOnkel = (onkelU && onkelU.gain) | 0;
  const ukeIgjen = ((uke.ends | 0) * 1000 || 0) - naa;
  ut.uke = { leder: u1 && u1.name, gain: gainLeder, onkelPos: onkelU ? raderU.indexOf(onkelU) + 1 : 0, onkelGain: gainOnkel,
             slutt: uke.ends, tIgjen: ukeIgjen, behov: Math.max(0, gainLeder + 1 - gainOnkel), alarm: false };

  // Vurder alarm: ≤ VARSEL igjen og Onkel ikke nr 1
  let alarmer = [];
  if (ut.top.tIgjen > 0 && ut.top.tIgjen <= VARSEL && ut.top.onkelPos !== 1) {
    ut.top.alarm = true;
    alarmer.push(`BESTE RUNDE (${ut.top.sesong}): Onkel #${ut.top.onkelPos || 'utenfor'} ${maktOnkel} — leder ${ut.top.leder} ${maktLeder}. Trenger +${ut.top.behov} makt, ${timer(topIgjen)} igjen`);
  }
  if (ut.uke.tIgjen > 0 && ut.uke.tIgjen <= VARSEL && ut.uke.onkelPos !== 1) {
    ut.uke.alarm = true;
    alarmer.push(`UKA ${uke.wk}: Onkel #${ut.uke.onkelPos || 'utenfor'} ${gainOnkel} — leder ${ut.uke.leder} ${gainLeder}. Trenger +${ut.uke.behov} gain, ${timer(ukeIgjen)} igjen`);
  }
  if (!ut.fame.erOnkel) alarmer.push(`ÆRESLISTA: leder er ${ut.fame.leder} (${ut.fame.pts}), ikke Onkel`);

  if (alarmer.length) {
    log('ALARM |', alarmer.join(' | '));
    writeFileSync(ALARMFIL, new Date().toISOString() + '\n' + alarmer.join('\n') + '\n');
    if (ut.top.alarm || ut.uke.alarm) await submitOnkel(); // alle lister med frist — Onkel må opp
  } else if (existsSync(ALARMFIL)) {
    log('alt i mål — fjerner alarm');
    try { (await import('node:fs')).unlinkSync(ALARMFIL); } catch (_) {}
  }
  if (!alarmer.length) {
    log(`ok: æres #${ut.fame.erOnkel ? 1 : '?'} · runde ${ut.top.onkelPos || 'u'} (${maktOnkel} vs ${maktLeder}, +${ut.top.behov}, ${timer(topIgjen)}) · uke ${ut.uke.onkelPos || 'u'} (${gainOnkel} vs ${gainLeder}, ${timer(ukeIgjen)})`);
  }
  writeFileSync(join(DIR, 'toppvakt.json'), JSON.stringify(ut) + '\n');
  return ut;
}

(async () => {
  log('starter — hvert ' + Math.round(INTV / 60e3) + ' min, varsel ved ≤ ' + Math.round(VARSEL / 3600e3) + ' t');
  for (;;) {
    try { await sjekk() } catch (e) { log('feil:', String(e && e.message || e)) }
    await sove(INTV);
  }
})();
