// Runs gang.mjs for every card in LG_CARDS (default ~/.config/lopegutten-bot/cards.txt),
// a few at a time so the game server is not flooded. Card codes never live in the repo.
// Usage: node gang-all.mjs [steps] [chunk]   (steps default: tribute,fight,job)
// LG_BOTH=1: to økter per kort — imp-økten (rik figur) følger de valgte stegene:
// natt (uten args) gir default tribute,fight,job (tømming), dag (fight,job) gir INGEN
// tributt — ellers tømmes figuren til arbeidskapital hver 30. min og maskinen sulter.
// normal-økten gjør alltid fight,job og holder den vanlige figuren i live mot år 2000 (grener).
// Hver økt får eget profil-katalog (card-KODE-imp / card-KODE-nor).
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const FILE = process.env.LG_CARDS || `${process.env.HOME}/.config/lopegutten-bot/cards.txt`;
const PAR = Number(process.env.LG_PAR || 3);
const BOTH = process.env.LG_BOTH === '1';
const SLOTS = process.env.LG_SLOTS === 'imp' || process.env.LG_SLOTS === 'nor' ? process.env.LG_SLOTS : null; // filter: kjør kun én slot-type
const args = process.argv.slice(2);
const BASE = process.env.LG_PROFILE_BASE || `${homedir()}/.local/share/lopegutten-bot`;
const isPaused = code => existsSync(`${BASE}/pause-${code.slice(0, 4)}`);
const cards = readFileSync(FILE, 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(l => l.split(/\s+/)[0]).filter(c => {
  if (isPaused(c)) { process.stdout.write(`[${c.slice(0, 4)}] PAUSET (pause-fil) — hopper over\n`); return false }
  return true;
});
const one = async (code, slot) => {
  const env = { ...process.env, LG_CARD: code };
  if (slot) {
    env.LG_PROFILE = `${BASE}/card-${code}-${slot}`;
    if (slot === 'imp') env.LG_PREFER_IMP = '1';
  }
  const p = spawn(process.execPath, [join(ROOT, 'gang.mjs'), ...(slot === 'nor' ? ['fight,job'] : args)], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.on('data', d => process.stdout.write(d));
  p.stderr.on('data', d => process.stdout.write(`[${code.slice(0, 4)}${slot ? '-' + slot : ''}] ERR ${d}`));
  // spawn-feil (EMFILE/EAGAIN osv.) må aldri henge syklusen: logg og løs løftet
  p.on('error', e => {
    process.stdout.write(`[${code.slice(0, 4)}${slot ? '-' + slot : ''}] SPAWN-FEIL ${e && e.message || e}\n`);
    try { p.kill('SIGKILL') } catch (_) {}
    try { p.stdout.destroy() } catch (_) {} try { p.stderr.destroy() } catch (_) {}
  });
  // LG_SESJON_TID (ms): hard tidsbrudd per økt — en hengende økt må aldri blokkere hele
  // syklusen. Default 0 (aldri) så gjengjobbs lange nattøkter får kjøre ferdig; drift setter den.
  const sesjonTid = Number(process.env.LG_SESJON_TID || 0);
  let t = null;
  if (sesjonTid > 0) t = setTimeout(() => {
    process.stdout.write(`[${code.slice(0, 4)}${slot ? '-' + slot : ''}] TID ${Math.round(sesjonTid / 60000)} min — dreper hengende økt\n`);
    try { p.kill('SIGKILL') } catch (_) {}
  }, sesjonTid);
  return await new Promise(res => p.on('close', c => { if (t) clearTimeout(t); res(c) }));
};
const jobs = BOTH ? cards.flatMap(c => (SLOTS ? [[c, SLOTS]] : [[c, 'imp'], [c, 'nor']])) : cards.map(c => [c, null]);
const failed = [];

// forfase: sikre at alle tvilling-profiler finnes (sekvensielt, én og én)
if (BOTH) {
  for (const c of cards) for (const s of ['imp', 'nor']) {
    if (existsSync(`${BASE}/card-${c}-${s}`)) continue;
    const t = spawn('node', [join(ROOT, 'twin.mjs'), c, s], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    t.stdout.on('data', d => process.stdout.write(`[${c.slice(0, 4)}-${s}] ${d}`));
    t.stderr.on('data', d => process.stdout.write(`[${c.slice(0, 4)}-${s}] TWIN-ERR ${d}`));
    if (await new Promise(res => t.on('close', res)) !== 0) failed.push(`${c}:${s}:twin`);
  }
}
// hopp over jobber hvis tvillingen aldri ble laget
const runJobs = BOTH ? jobs.filter(([c, s]) => !s || existsSync(`${BASE}/card-${c}-${s}`)) : jobs;
const queue = [...runJobs];
const SPRED = Number(process.env.LG_START_SPREAD || 400); // ms mellom oppstarter (IP-venlig tempo)
await Promise.all(Array.from({ length: Math.min(PAR, queue.length) }, async () => {
  for (let j; (j = queue.shift());) {
    await new Promise(r => setTimeout(r, SPRED)); // avstand mellom oppstarterne
    const code = await one(j[0], j[1]);
    // exit 2 på :nor betyr «NO NORMAL GAME» (kortet har kun Imperiet) — ikke tell som feil
    if (code !== 0 && !(code === 2 && j[1] === 'nor')) failed.push(j[0].slice(0, 4) + (j[1] ? ':' + j[1] : ''));
  }
}));
console.log(`done ${new Date().toISOString()} · ${runJobs.length - failed.length}/${runJobs.length} ok${failed.length ? ' · failed: ' + failed.join(' ') : ''}`);
