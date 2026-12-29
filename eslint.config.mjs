// Vaktposter for feil som har skjedd før. Kjør: npx eslint@10.17.0 .
import { readFileSync, readdirSync } from 'node:fs';

const les = f => readFileSync(new URL(f, import.meta.url), 'utf8');
// Navn spillet selv definerer. Får du «is not defined» på et nytt navn som finnes i spillet, legg det til i fila.
const spill = JSON.parse(les('./spill-globaler.json'));
// Lagene deler funksjoner via globalThis og ytterste nivå. Navnene leses fra koden, så ingen må vedlikeholde en liste.
const treff = (f, re) => [...les('./' + f).matchAll(re)].map(m => m[1]);
const filer = readdirSync(new URL('.', import.meta.url)).filter(f => /\.m?js$/.test(f));
const delt = [
  ...filer.flatMap(f => treff(f, /\b(?:globalThis|window|G|g)\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)),
  ...filer.filter(f => f === 'bot.js').flatMap(f => treff(f, /^(?:async )?function ([\w$]+)/gm)),
];
const nettleser = `window document location localStorage sessionStorage history screen innerWidth innerHeight alert confirm prompt
  getComputedStyle requestAnimationFrame MouseEvent KeyboardEvent PointerEvent MutationObserver HTMLElement Element Node NodeFilter
  DOMParser Image XMLHttpRequest CSS unsafeWindow GM_info GM_openInTab GM_setValue GM_getValue GM_xmlhttpRequest GM_addStyle`.split(/\s+/);
const globals = Object.fromEntries([...Object.getOwnPropertyNames(globalThis), ...nettleser, ...spill, ...delt,
  'process', 'tab', 'browser', 'KORTDATA', 'BOT_SR_GAMBLE', 'GOAL'].map(n => [n, 'writable']));

// S, dayOf og resten av spillet finnes bare i nettsiden. I Node må de stå i en funksjon som sendes til siden.
const spillnavn = new Set(spill);
// Hjelpere som sender en funksjon til siden, f.eks. const X = (fn, arg) => tab.evaluate(fn, arg). Leses fra koden.
const sendere = new Set(['evaluate', 'evaluateOnNewDocument', 'waitForFunction', '$eval', '$$eval',
  ...filer.flatMap(f => treff(f, /\bconst ([\w$]+) = \(fn, arg\) => (?:tab|page)\.evaluate\(/g))]);
const tilSiden = node => {
  for (let p = node; p; p = p.parent) {
    if (!/Function/.test(p.type) || p.parent?.type !== 'CallExpression' || !p.parent.arguments.includes(p)) continue;
    const c = p.parent.callee;
    if (sendere.has(c.name ?? c.property?.name)) return true;
  }
  return false;
};
const bareISpillet = {
  meta: { type: 'problem', schema: [] },
  create: ctx => ({
    'Program:exit'(node) {
      const scope = ctx.sourceCode.getScope(node);
      const refs = [...scope.through, ...scope.variables.filter(v => !v.defs.length).flatMap(v => v.references)];
      for (const { identifier: i } of refs) {
        const typeofSjekk = i.parent.type === 'UnaryExpression' && i.parent.operator === 'typeof';
        if (spillnavn.has(i.name) && !typeofSjekk && !tilSiden(i)) ctx.report({ node: i, message: `'${i.name}' finnes bare i spillsiden. Bruk X(() => ...) eller les verdien fra siden først.` });
      }
    },
  }),
};
const hjemmemappe = sel => ({ selector: `${sel}[value${sel === 'TemplateElement' ? '.raw' : ''}=/\\/home\\/(?!ai\\/)/]`, message: 'Stien peker på en annen brukers hjemmemappe.' });
const rules = {
  'no-undef': 'error', 'no-redeclare': ['error', { builtinGlobals: false }], 'no-dupe-keys': 'error', 'no-dupe-else-if': 'error',
  'no-duplicate-case': 'error', 'no-const-assign': 'error', 'no-func-assign': 'error', 'use-isnan': 'error', 'valid-typeof': 'error',
  'no-restricted-syntax': ['error', hjemmemappe('Literal'), hjemmemappe('TemplateElement')],
};
const sprak = sourceType => ({ sourceType, ecmaVersion: 'latest', globals });
export default [
  { linterOptions: { reportUnusedDisableDirectives: 'off' } },
  { files: ['**/*.js'], languageOptions: sprak('script'), rules },
  { files: ['**/*.mjs', 'probe-guest1.js', 'pump-*.js'], languageOptions: sprak('module'), rules }, // skript med await på toppnivå
  { files: ['**/*.js', '**/*.mjs'], ignores: ['*.user.js', '*.tpl.js', 'skjerm-embed.js', 'probe-guest1.js', 'pump-*.js'],
    plugins: { lg: { rules: { 'bare-i-spillet': bareISpillet } } }, rules: { 'lg/bare-i-spillet': 'error' } },
];
