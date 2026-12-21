// Lager en tvilling-profil av et kort som allerede er koblet, slik at to økter kan
// spille samme kort samtidig (imp-økt på saveI, nor-økt på save). Klonen får ny
// enhets-ID (skyDev) så sky-synken behandler dem som to enheter — per slot, ingen
// «To spill, én spiller»-konflikt så lenge øktene holder seg til hver sin slot.
// Bruk: node twin.mjs <KODE> <imp|nor>   (original-profilen må ikke kjøre ved kloning)
import { cpSync, existsSync, unlinkSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.LG_PROFILE_BASE || `${homedir()}/.local/share/lopegutten-bot`;
const CODE = (process.argv[2] || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const SLOT = process.argv[3] || 'imp';
if (!CODE) throw new Error('kode mangler');
const SRC = process.env.LG_PROFILE || join(BASE, `card-${CODE}`);
const DST = join(BASE, `card-${CODE}-${SLOT}`);
if (!existsSync(SRC)) throw new Error(`original finnes ikke: ${SRC}`);
if (/-imp$|-nor$/.test(basename(SRC))) throw new Error('ikke klon en klon');
if (existsSync(DST)) console.log(`finnes fra før — nullstiller bare skyDev: ${DST}`);
else {
  cpSync(SRC, DST, { recursive: true, force: false, errorOnExist: true });
  for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) { try { unlinkSync(join(DST, f)) } catch (_) {} }
  console.log('klonet til', DST);
}

const exe = process.env.LG_CHROME || '/usr/bin/chromium';
const browser = await puppeteer.launch({
  executablePath: exe,
  userDataDir: DST,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=420,900'],
});
try {
  const page = await browser.newPage();
  await page.goto('https://lopegutten.com/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => typeof store !== 'undefined', { timeout: 120000 });
  await page.evaluate(() => {
    try {
      localStorage.removeItem('skyDev');
      localStorage.removeItem('skyMeta');
      localStorage.removeItem('skyDirty'); // arvede «usynkronisert»-flagg gir falsk konflikt (TO SPILL)
    } catch (_) {}
  });
  console.log('skyDev nullstillet — klonegen er nå sin egen enhet');
} finally { await browser.close() }
