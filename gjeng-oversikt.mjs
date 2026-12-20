// Imperiet-oversikt for alle kort: leser saveI (imperiet-lagringen) fra hvert kort sin
// browser-profil uten å starte spillet. Kortene leses fra cards.txt (samme kilde som gang-all.mjs).
// Usage: node gjeng-oversikt.mjs  (LG_CARDS overstyrer kortfila)
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const D = '/home/rune/.local/share/lopegutten-bot/';
const FILE = process.env.LG_CARDS || `${process.env.HOME}/.config/lopegutten-bot/cards.txt`;
const cards = readFileSync(FILE, 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(l => { const p = l.split(/\s+/); return [p[0], p.slice(1).join(' ') || p[0]] });
for (const [code, navn] of cards) {
  let browser;
  try {
    browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: true, userDataDir: D + 'card-' + code, protocolTimeout: 120000, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
    const page = (await browser.pages())[0] || await browser.newPage();
    await page.goto('https://lopegutten.com/', { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => typeof store !== 'undefined', { timeout: 90000 });
    await sleep(5000);
    const r = await page.evaluate(() => {
      const si = store.get('saveI', null); const Sx = si && si.S;
      return Sx ? { dag: Sx.day, rank: Sx.rankIdx, nick: Sx.dyn?.nick || '-', fam: Sx.dyn?.fam || '-', money: Math.round(Sx.money || 0), swiss: Sx.swiss ? Math.round(Sx.swiss.bal || 0) : 0, over: !!Sx.over } : { tom: 1 };
    });
    console.log(navn + ' (' + code + '): ' + JSON.stringify(r));
  } catch (e) { console.log(navn + ': FEIL ' + String(e).slice(0, 50)) }
  finally { if (browser) await browser.close().catch(() => {}) } // ellers blir profilen låst til neste kjøring
}
