// Legger nye spillnavn i spill-globaler.json når boten tar i bruk noe nytt fra spillet.
// Bruk: node oppdater-spill-globaler.mjs <lagret-spillkilde.html>
// Bare navn som spillet selv definerer blir lagt til. Skrivefeil og feil scope blir stående som lintfeil.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const kilde = readFileSync(process.argv[2], 'utf8');
const lint = spawnSync('npx', ['--yes', 'eslint@10.17.0', '.', '-f', 'json'], { encoding: 'utf8', maxBuffer: 1e8 });
const ukjente = new Set(JSON.parse(lint.stdout).flatMap(f => f.messages)
  .filter(m => m.ruleId === 'no-undef').map(m => m.message.match(/'(.+?)'/)[1]));
const iSpillet = n => {
  const navn = n.replace(/\$/g, '\\$&');
  // Andre linje: funksjoner etter komma, som «const A=20,navn=()=>...»
  return new RegExp(`(?:function\\*?|const|let|var|class)\\s+${navn}(?![\\w$])`).test(kilde)
    || new RegExp(`,\\s*${navn}\\s*=\\s*(?:async\\s*)?(?:function|\\([^()]*\\)\\s*=>|[\\w$]+\\s*=>)`).test(kilde);
};
const nye = [...ukjente].filter(iSpillet);
const fil = new URL('./spill-globaler.json', import.meta.url);
const alle = [...new Set([...JSON.parse(readFileSync(fil, 'utf8')), ...nye])].sort();
writeFileSync(fil, JSON.stringify(alle, null, 0).replaceAll(',', ',\n') + '\n');
console.log('Lagt til:', nye.join(' ') || 'ingen');
console.log('Ikke i spillet, må rettes:', [...ukjente].filter(n => !nye.includes(n)).join(' ') || 'ingen');
