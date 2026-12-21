// Runs gang.mjs for every card in LG_CARDS (default ~/.config/lopegutten-bot/cards.txt),
// a few at a time so the game server is not flooded. Card codes never live in the repo.
// Usage: node gang-all.mjs [steps] [chunk]   (steps default: tribute,fight,job)
// LG_BOTH=1: to økter per kort — imp-økten (rik figur) gjør tribute,fight,job,
// normal-økten gjør fight,job og holder den vanlige figuren i live mot år 2000 (grener).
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
const args = process.argv.slice(2);
const cards = readFileSync(FILE, 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(l => l.split(/\s+/)[0]);

const BASE = process.env.LG_PROFILE_BASE || `${homedir()}/.local/share/lopegutten-bot`;
const one = async (code, slot) => {
  const env = { ...process.env, LG_CARD: code };
  if (slot) {
    env.LG_PROFILE = `${BASE}/card-${code}-${slot}`;
    if (slot === 'imp') env.LG_PREFER_IMP = '1';
  }
  const p = spawn('node', [join(ROOT, 'gang.mjs'), ...(slot === 'imp' ? ['tribute,fight,job'] : slot === 'nor' ? ['fight,job'] : args)], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.on('data', d => process.stdout.write(d));
  p.stderr.on('data', d => process.stdout.write(`[${code.slice(0, 4)}${slot ? '-' + slot : ''}] ERR ${d}`));
  return await new Promise(res => p.on('close', res));
};
const jobs = BOTH ? cards.flatMap(c => [[c, 'imp'], [c, 'nor']]) : cards.map(c => [c, null]);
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
await Promise.all(Array.from({ length: Math.min(PAR, queue.length) }, async () => {
  for (let j; (j = queue.shift());) {
    await new Promise(r => setTimeout(r, 400)); // litt avstand mellom oppstarterne
    if (await one(j[0], j[1]) !== 0) failed.push(j.join(':'));
  }
}));
console.log(`done ${new Date().toISOString()} · ${runJobs.length - failed.length}/${runJobs.length} ok${failed.length ? ' · failed: ' + failed.join(' ') : ''}`);
