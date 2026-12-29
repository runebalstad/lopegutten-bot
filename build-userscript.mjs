// Bygger det samlede Tampermonkey-skriptet (👑 Onkel, 🤝 Gjeng, 🏛 Ordfører) fra spill-lagene og lopegutten.user.tpl.js.
// Bruk: node build-userscript.mjs [ut]   (standard ~/lopegutten.user.js)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] || `${process.env.HOME}/lopegutten.user.js`;
// Lagene skriver hjelpere til globalThis; i siden ville det overskrive spillets globale, så de havner på BOT.
// Hver fil får sin egen blokk (toppnivå-const kolliderer), og toppnivå-funksjoner blir BOT-egenskaper, så et
// senere lag som overstyrer f.eks. BOT.handle blir sett av bot.js sine egne kall.
const layer = f => readFileSync(join(ROOT, f), 'utf8').replaceAll('globalThis.', 'BOT.')
  .replace(/^(async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/gm, (m, a, n) => `;BOT.${n} = ${a || ''}function ${n}(`)
  // kvi.js leser process.env.LG_KVI*; i siden blir det BOT.LG_KVI, BOT.LG_KVI_MIN, BOT.LG_KVI_KEEP, BOT.LG_KVI_KORT og
  // BOT.LG_KVI_BRYGG (ikke satt = standardverdiene, som i node). Den andre erstatningen tar alle LG_KVI_*-navnene.
  .replaceAll('process.env.LG_KVI_BRYGG', 'BOT.LG_KVI_BRYGG').replaceAll('process.env.LG_KVI', 'BOT.LG_KVI');
const LAYERS = ['bot.js', 'bergen.js', 'tromso.js', 'extra.js', 'ach3.js', 'kvi.js'];
const src = LAYERS.map(f => `// ---- ${f} ----\n{\n${layer(f)}\n}`).join('\n');
const tpl = readFileSync(join(ROOT, 'lopegutten.user.tpl.js'), 'utf8');
for (const mark of ["/*SRC*/''", '/*CARDS*/[]']) if (!tpl.includes(mark)) throw new Error('template marker missing: ' + mark);
// Kortkodene ligger utenfor repoet, så de havner aldri i git.
let cards = '[]'; try { cards = JSON.stringify(JSON.parse(readFileSync(`${process.env.HOME}/.config/lopegutten-bot/userscript-cards.json`, 'utf8'))) } catch (_) {}
writeFileSync(out, tpl.replace("/*SRC*/''", () => JSON.stringify(src)).replace('/*CARDS*/[]', () => cards));
console.log('wrote', out, `(${LAYERS.join(', ')})`);
