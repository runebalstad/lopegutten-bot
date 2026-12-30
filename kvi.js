// Kvinesdal («bygda») — legges over bot.js/extra.js. Alt går gjennom spillets egne knapper og vinduer:
// ingen direkte serverkall, ingen kall til spillets kjøps-/jobbfunksjoner og ingen skriving i S.
// Ett øyeblikksbilde (SE) leses fra siden per steg; beslutningene tas her i laget.
//   LG_KVI=0         av
//   LG_KVI_MIN=60    minutter mellom rutinebesøk (jobber, leveranser og Oslo-kampen: 10 min)
//   LG_KVI_KEEP=6e8  kontanter som skal stå igjen etter ordfører-/klubbkjøp
//   LG_KVI_KORT=0|1  angrepskort som koster penger (helikopter 20 mill, Stavanger-kofferten 40 mill):
//                    0 = aldri, 1 = alle kort, ikke satt = bare på Onkel-Akans kort
//   LG_KVI_BRYGG=1   kjøp muskelbrygg for videresalg også utenom Oslo-kampen
// Aldri: gaver til ordføreren i gjengkampen, prisskiltet, «Ei drink til».
// kviOppsett.bareVindu = true (settes av userscriptet utenom 👑 Onkel-løkka): laget svarer bare på bygdas vinduer
// og tar figuren hjem hvis den står i bygda. Ingen besøk, kjøp, bombeturer eller Oslo-kamp.
// Husregel 6: flåtekort tar bare bygdepoeng som holder dem bak Onkel-Akan på gjengens bidragsliste.
const KE = (fn, arg) => tab.evaluate(fn, arg);
const TALL = (v, d) => (v == null || v === '' || isNaN(+v) ? d : +v);
const KVI = {
  av: process.env.LG_KVI === '0',
  min: Math.max(5, TALL(process.env.LG_KVI_MIN, 60)),
  keep: Math.max(0, TALL(process.env.LG_KVI_KEEP, 6e8)),
  kort: process.env.LG_KVI_KORT === '0' ? 'nei' : process.env.LG_KVI_KORT === '1' ? 'ja' : 'onkel',
  brygg: process.env.LG_KVI_BRYGG === '1',
  bareVindu: false,
};
// Lagets minne (lever så lenge prosessen/siden lever)
const K = { iBesok: false, neste: 0, hast: 0, slag: 0, dagbok: { dato: '' }, selgVent: 0, selgDag: -1, selgSte: -1, lopVent: 0, ventN: 0, status: '', statusT: 0, bom: 0, bomNeste: 0, bomSagt: 0, bomGrunn: '', lever: 0, kampT: 0, lukker: 0 };
globalThis.kviOppsett = KVI; globalThis.kviMinne = K;

const ISAY = (...a) => { const f = globalThis.EX_SAY || globalThis.say; if (!f) return; try { f('KVI ' + a.map(x => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')) } catch (_) {} };
const W = ms => (globalThis.wait ? globalThis.wait(ms) : new Promise(r => setTimeout(r, ms)));
const mill = n => (Math.abs(n) >= 1e9 ? (n / 1e9).toFixed(1).replace('.', ',') + ' mrd' : Math.round(n / 1e6) + ' mill');
const feiltekst = e => String((e && e.message) || e).slice(0, 120);

// ---------- lese: ett øyeblikksbilde av bygda og det åpne vinduet (leser bare) ----------
const SE = async () => {
  try {
    return await KE(() => {
      try {
        if (typeof S === 'undefined' || !S) return { ok: false, hvorfor: 'ingen S' };
        const d = document, q = (s, r) => (r || d).querySelector(s), qa = (s, r) => [...(r || d).querySelectorAll(s)];
        const txt = e => ((e && e.innerText) || '').replace(/\s+/g, ' ').trim();
        const har = (c, n) => new RegExp('(^|\\s)' + n + '(\\s|$)').test(c);
        const veil = q('#veil'), slip = q('#slip'), game = q('#game'), apen = !!(veil && !veil.hidden && slip);
        let v = null;
        if (apen) {
          const cls = String(slip.className || ''), ft = q('footer', slip), skjult = !!ft && getComputedStyle(ft).visibility === 'hidden';
          const N = q('#kvN', slip), ste = q('#n_ste', slip), nb = q('#n_bom', slip), sw = q('#sellWait', slip);
          v = {
            cls, kv: har(cls, 'kvslip'), ts: har(cls, 'tsslip'), tittel: txt(q('h3', slip)).slice(0, 80),
            fot: qa('footer button', slip).map((b, i) => ({ i: b.dataset.i != null ? +b.dataset.i : i, t: txt(b).slice(0, 50), dis: !!b.disabled || skjult, prim: b.classList.contains('primary') })),
            rute: qa('.kvopt[data-r]', slip).map(b => b.dataset.r),
            valg: qa('.kvopt[data-x]', slip).length,
            fc: qa('.kvfc[data-f]', slip).length,
            brygg: N ? { max: +N.max || 0 } : null,
            navn: !!q('#kvNm', slip),
            drink: !!q('.kvdrink', slip),
            panel: har(cls, 'kdslip') ? qa('.kdopts [data-v]', slip).map(b => ({ v: b.dataset.v, dis: !!b.disabled })) : null,
            kdk: qa('.kdk[data-c]', slip).map(b => ({ c: b.dataset.c, dis: !!b.disabled })),
            opp: qa('.kdopp .kvopt[data-i]', slip).map(b => ({ i: +b.dataset.i, p: parseInt(txt(q('em', b)), 10) || 0, t: txt(q('.gtg', b)) })),
            selg: q('#sellOk', slip) ? { ste: ste && !ste.disabled ? +ste.max || 0 : 0, bom: nb && !nb.disabled ? +nb.max || 0 : 0, vent: !!(sw && !sw.disabled) } : null,
          };
        }
        const k = S.kv || {}, kvok = typeof kvOk === 'function' && !!kvOk(), fn = f => typeof f === 'function';
        const o = {
          ok: true, dag: S.day | 0, penger: +S.money || 0, heat: +S.heat || 0, over: !!S.over, spill: !!(game && !game.hidden), apen, v, kvok,
          on: kvok && !!k.on, her: kvok && !!kvHere(), trv: !!k.trv,
          borte: !!((fn(stvHere) && stvHere()) || (fn(ktsHere) && ktsHere()) || (fn(bgHere) && bgHere()) || (fn(nordHere) && nordHere()) || (fn(kvOther) && kvOther())),
          kortet: !!q('#kvCard:not(.kvlock)'), fliser: qa('#kvHere [data-k]').map(b => b.dataset.k),
          job: k.job | 0, perm: k.perm | 0, lv: (k.club && k.club.lv) | 0, cool: k.cool | 0, arr: !!k.arr, won: !!k.won,
          tank: k.tank ? { q: k.tank.q | 0, eta: k.tank.eta | 0 } : null, st4: !!(k.st4 && k.st4.on), st4n: k.st4 ? k.st4.n | 0 : 0, stubN: 0, osl: null,
          ste: S.inv.ste | 0, bom: S.inv.bom | 0, lire: (S.flire && S.flire.where) || null, pot: 0, cap: 0, pris: 0, odds: null, permPris: 0, klubb: null,
          vent: 0, inn: false, kd: null, kort: [], vunnet: Object.keys(k.kort || {}), viet: !!k.viet,
          erOnkel: typeof hsName === 'function' && /onkel/i.test(hsName() || ''),
        };
        if (!kvok) return o;
        o.stubN = kvStubN(); o.vent = waitCost(); o.inn = !!kdInn();
        if (k.osl && k.osl.on) o.osl = { du: k.osl.you | 0, d0: k.osl.d0 == null ? null : k.osl.d0 | 0, han: kvHim() };
        if (k.on) { // kjelen: samme regnestykke som spillet, uten å skrive (2 000 kurer per dag opp til taket)
          o.cap = kvPotCap(); o.pris = kvPris();
          const p = k.pot; let n = p ? Math.max(0, Math.floor(+p.q || 0)) : o.cap;
          if (p && S.day > p.d && n < o.cap) n = Math.min(o.cap, n + (S.day - p.d) * 2000);
          o.pot = n;
        }
        const J = KV_JOB[o.job], P = KV_PERM[o.perm], C = KV_CL[o.lv + 1];
        if (J && J.o) o.odds = J.o.map(x => +x[1] || 0);
        if (P) o.permPris = P.p;
        if (C) o.klubb = { p: C.p, q: C.q };
        if (typeof KD !== 'undefined' && KD) {
          const M = KD.mine, U = KD.u || {}, onk = ((M && Array.isArray(M.mem) && M.mem) || []).find(x => x && /onkel/i.test(x.name || ''));
          o.kd = { apen: !!KD.open, med: !!M, q: M ? M.q | 0 : 0, need: M ? M.need | 0 : 0, musd: !!U.musd, atkd: !!U.atkd, poeng: +U.pts || 0, onkel: onk ? +onk.p || 0 : null, vakt: kdVakt() | 0 };
        }
        o.kort = KD_KORT.map(c => { let s = 0; try { s = c.s() | 0 } catch (_) {} return { id: c.id, str: s, heat: c.heat | 0, cost: c.cost | 0, pts: kdPts(s) | 0 } });
        return o;
      } catch (e) { return { ok: false, hvorfor: String((e && e.message) || e).slice(0, 160) } }
    });
  } catch (e) { return { ok: false, hvorfor: feiltekst(e) } }
};

// ---------- handle: bare klikk og skriving i feltene spillet selv viser ----------
// Trykk én knapp. I et vindu: bare hvis det fortsatt er samme vindu (tittel) og samme knapp (tekst).
const KLIKK = o => KE(o => {
  const veil = document.querySelector('#veil'), slip = document.querySelector('#slip'), apen = !!(veil && !veil.hidden);
  const txt = e => ((e && e.innerText) || '').replace(/\s+/g, ' ').trim();
  if (o.hjemme) { if (apen) return 'vindu åpent' } else { if (!apen || !slip) return 'ingen vindu'; if (txt(slip.querySelector('h3')).slice(0, 80) !== o.tittel) return 'annet vindu' }
  const b = o.fot != null ? [...slip.querySelectorAll('footer button')].find((x, i) => (x.dataset.i != null ? +x.dataset.i : i) === o.fot) : document.querySelector(o.sel);
  if (!b) return 'mangler'; if (b.disabled) return 'sperret';
  if (o.tekst != null && txt(b).slice(0, 50) !== o.tekst) return 'annen knapp';
  b.click(); return 'ok';
}, o);
// Lukk vinduet med krysset oppe til høyre (eller Escape, spillets egen avbryt-tast). Brukes der bunnknappen ikke er trygg.
const LUKK = tittel => KE(tittel => {
  const veil = document.querySelector('#veil'), slip = document.querySelector('#slip');
  if (!veil || veil.hidden || !slip) return 'ingen vindu';
  if (((slip.querySelector('h3') || {}).innerText || '').replace(/\s+/g, ' ').trim().slice(0, 80) !== tittel) return 'annet vindu';
  const x = slip.querySelector('.slipx');
  if (x && !x.disabled) { x.click(); return 'ok' }
  if (slip.dataset.cancel) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'ok' }
  return 'mangler';
}, tittel);
// Slåsskampen: prøv hvert kort, les sjansen på skiva, og la det beste stå valgt.
const PROV_KORT = () => KE(() => {
  const s = document.querySelector('#slip'); if (!s) return null;
  const les = () => parseInt((s.querySelector('.kvdial b') || {}).textContent, 10) || 0, ut = [];
  for (const b of s.querySelectorAll('.kvfc[data-f]')) { if (b.disabled) continue; b.click(); if (b.classList.contains('on')) ut.push({ f: b.dataset.f, p: les() }) }
  ut.sort((a, b) => b.p - a.p);
  if (!ut.length) return { ut, valgt: null };
  const b = s.querySelector('.kvfc[data-f="' + ut[0].f + '"]'); b.click();
  return { ut, valgt: b.classList.contains('on') && les() === ut[0].p ? ut[0] : null };
});
// Muskelbrygg: skriv antallet i spillets eget felt og les summen spillet regner ut.
const SETT_BRYGG = n => KE(n => {
  const s = document.querySelector('#slip'), N = s && s.querySelector('#kvN'), ok = s && s.querySelector('#kvOkB'), sm = s && s.querySelector('#kvSm');
  if (!N || !ok || !sm) return null;
  N.value = n; N.dispatchEvent(new Event('input', { bubbles: true }));
  return { q: +N.value || 0, sum: +String(sm.textContent || '').replace(/\D/g, '') || 0, dis: !!ok.disabled };
}, n);
// Ventevinduet hjemme: én dag (aldri sju), ellers avbryt.
const VENT_DAG = () => KE(() => {
  const v = document.querySelector('#veil'), s = document.querySelector('#slip');
  if (!v || v.hidden || !s || !/(^|\s)waitslip(\s|$)/.test(s.className)) return 'ikke ventevindu';
  const b = s.querySelector('[data-w="1"]');
  if (b && !b.disabled) { b.click(); return 'ok' }
  const c = s.querySelector('footer button'); if (c) c.click();
  return 'sperret';
});
// Salg mens stubben står: alt byen vil ha, men ikke de bombene Biffen skal ha (skriver i spillets egne antallsfelt).
const SELG_UTEN_BOMBER = behold => KE(behold => {
  const s = document.querySelector('#slip'), ok = s && s.querySelector('#sellOk'); if (!ok) return null;
  let n = 0;
  for (const f of s.querySelectorAll('tbody input[type=number]')) {
    if (f.disabled) continue;
    const v = f.dataset.id === 'bom' ? Math.max(0, Math.min(+f.max || 0, (S.inv.bom | 0) - behold)) : +f.max || 0;
    f.value = v; f.dispatchEvent(new Event('input', { bubbles: true })); n += v;
  }
  if (n > 0 && !ok.disabled) { ok.click(); return { n, solgt: true } }
  return { n, solgt: false };
}, behold);

// ---------- regler ----------
const JA = {
  dit: /^(Bli med Terje|Go with Terje)/i,
  jobb: /^(Ta jobben|Take the job|Bli med|Join in|Ta oppdraget|Lever bombene|Deliver the bombs|Ta kampen|Take the fight)/i,
  ordforer: /^(Gi ham kr|Give him kr)/i,
  klubb: /^(Kjøp låven|Buy the barn|Bygg ut|Expand)/i,
  gjeng: /^(Send dem|Send them)/i,
  hjem: /^(Dra hjem|Go home)/i,
};
const godkjent = (s, mal, m) => (mal === 'ordforer' ? s.permPris > 0 && s.penger - s.permPris >= KVI.keep
  : mal === 'klubb' ? !!s.klubb && s.penger - s.klubb.p >= KVI.keep
    : mal === 'gjeng' ? !!m.vakt : true);
// Husregel 6: et flåtekort tar bare poeng som holder det bak Onkel-Akan på «Bidrag i gjengen».
// Kan lista ikke leses (eller Onkel står ikke der ennå), holdes kortet unna.
const bakOnkel = (s, vinst) => s.erOnkel || (!!s.kd && s.kd.onkel != null && s.kd.poeng + vinst < s.kd.onkel);
const holdt = s => (s.erOnkel ? '' : `holder igjen bak Onkel-Akan (${s.kd ? s.kd.poeng : '?'} poeng, Onkel ${s.kd && s.kd.onkel != null ? s.kd.onkel : 'ikke på lista'})`);
// Rom for vakthold og angrep i dag. Vaktpoengene (0 når ukestaket er nådd) og kortenes poeng er kjent hjemme også.
const rom = s => ({ mus: (!s.kd || s.kd.vakt > 0) && bakOnkel(s, s.kd ? s.kd.vakt : 100), atk: s.kort.some(c => c.str > 0 && bakOnkel(s, c.pts)) });
const maVente = s => !s.erOnkel && !!s.kd && s.kd.med && !rom(s).mus && !rom(s).atk;   // flåtekort som venter på Onkel-Akan
const betalKort = s => KVI.kort === 'ja' || (KVI.kort === 'onkel' && s.erOnkel);
// Angrepskort: ubrukt, helst ett vi ikke har vunnet med (kv_imp), helikopteret først (kv_viet), så styrke.
// Kort som koster penger bare når kassa er minst fem ganger prisen. Aldri over 85 i søkelys.
const velgKort = (s, kdk, avvist) => {
  const rang = c => (s.vunnet.includes(c.id) ? 0 : 1000) + (c.id === 'heli' && !s.viet ? 500 : 0) + c.str;
  return kdk.filter(b => !b.dis).map(b => s.kort.find(c => c.id === b.c)).filter(c => c && c.str > 0 && !avvist.includes(c.id))
    .filter(c => !c.cost || (betalKort(s) && s.penger >= 5 * c.cost)).filter(c => s.heat + c.heat <= 85 && bakOnkel(s, c.pts))
    .sort((a, b) => rang(b) - rang(a))[0] || null;
};
// Gjengkampen: ett vaktskift og ett angrep per døgn (norsk tid). Rune besøkes høyst tre ganger i døgnet.
const gjengPlan = s => {
  const d = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' }), b = K.dagbok;
  if (b.dato !== d) Object.assign(b, { dato: d, vakt: false, angrep: false, sett: 0, stengt: false });
  if (b.stengt || b.sett >= 3 || (b.vakt && b.angrep)) return null;
  if (s.kd && b.sett >= 1 && (!s.kd.apen || !s.kd.med || s.kd.q < s.kd.need)) return null;
  if (s.kd && s.kd.med) { const r = rom(s); if (!((!b.vakt && r.mus) || (!b.angrep && r.atk))) return null }   // ingenting å hente (flåtekort: ikke uten å gå forbi Onkel-Akan)
  return { vakt: !b.vakt, angrep: !b.angrep };
};
// Neste gjøremål i bygda, eller null. g = det som er forsøkt i dette besøket. fram = verdt en egen tur.
const nesteMal = (s, g) => {
  if (s.job < 5 && s.dag >= s.cool && !g.jobbslutt) {
    if ((s.job === 0 || s.job === 2) && !g['jobb' + s.job]) return { navn: 'jobb', id: 'jobb' + s.job, hva: `jobb ${s.job + 1} av 5`, fram: 1 };
    if (s.job === 1 && !g.jobb1 && Date.now() >= K.slag && s.heat < 80) return { navn: 'jobb', id: 'jobb1', hva: 'jobb 2 av 5 (slåsskampen)', fram: 1 };
    if (s.job === 3 && !s.st4 && !g.stub) return { navn: 'jobb', id: 'stub', hva: 'jobb 4 av 5: ta stubben', fram: 1 };
    if (s.job === 3 && s.st4 && s.stubN >= 20 && !g.lever) return { navn: 'jobb', id: 'lever', hva: 'jobb 4 av 5: lever bombene', fram: 1 };
    if (s.job === 4 && !s.osl) { // Oslo-kampen tas først når det første lasset er sikret
      if (s.ste + (s.tank ? s.tank.q : 0) >= 10000) { if (!g.osl) return { navn: 'jobb', id: 'osl', hva: 'jobb 5 av 5: ta Oslo-kampen', fram: 1 } }
      else if (!s.tank && !g.brygg && s.pot + s.ste >= 10000 && s.penger >= (10000 - s.ste) * 2500 + 2e7) return { navn: 'brygg', id: 'brygg', hva: 'brygg til Oslo-kampen', antall: 10000 - s.ste, maksPris: 2500, behold: 2e7, fram: 1 };
    }
  }
  if (s.osl && !s.tank && !g.brygg) { // kampen går: fyll opp til ett fullt salg (10 000) eller det som mangler
    const n = Math.min(20000 - s.osl.du, 10000) - s.ste;
    if (n > 0 && s.pot >= n && s.penger >= n * 2500 + 2e7) return { navn: 'brygg', id: 'brygg', hva: 'påfyll til Oslo-kampen', antall: n, maksPris: 2500, behold: 2e7, fram: 1 };
  }
  if (s.permPris && !g.ordforer && s.penger - s.permPris >= KVI.keep) return { navn: 'ordforer', id: 'ordforer', hva: `tillatelse ${s.perm + 1} av 3 (kr ${mill(s.permPris)})`, fram: 1 };
  if (s.klubb && !g.klubb && s.perm >= s.klubb.q && s.penger - s.klubb.p >= KVI.keep) return { navn: 'klubb', id: 'klubb', hva: `klubbhus nivå ${s.lv + 1} (kr ${mill(s.klubb.p)})`, fram: 1 };
  if (s.inn && !g.gjeng) { const p = gjengPlan(s); if (p) return { navn: 'gjeng', id: 'gjeng', hva: 'gjengkampen', ...p } }
  if (KVI.brygg && !s.osl && s.job >= 1 && !s.tank && !g.brygg && s.cap > 0 && s.pot >= .6 * s.cap && s.pris > 0 && s.pris <= 2000 && s.penger >= 3 * s.pot * s.pris)
    return { navn: 'brygg', id: 'brygg', hva: 'brygg for videresalg', antall: s.pot, maksPris: 2000, behold: 2 * s.pot * s.pris };
  return null;
};

// Vinduer som ikke hører bygda til (årsrapport, telefoner, razzia …): botens vanlige regler.
const fremmed = async m => {
  const inf = await globalThis.info2(); if (!inf) return null;
  // husregel 4: «TO SPILL, ÉN SPILLER» → aldri velg. handle() stopper prosessen i Node; i siden lar vi vinduet stå.
  if (/TO SPILL, ÉN SPILLER|TWO GAMES, ONE PLAYER/i.test(inf.title + ' ' + inf.body)) { m.avbryt = 'to spill, én spiller'; await globalThis.handle(inf); return null }
  let h = await globalThis.handle(inf);
  if (h === 'decide') h = inf.btns.length && inf.btns.every(b => b.dis) ? null : await globalThis.fallback(inf);
  return h ? `[${String(inf.title).replace(/\s+/g, ' ').slice(0, 30)}] ${h}` : null;
};
// Ett trykk i det åpne vinduet. Struktur først, så knappetekst (norsk|engelsk). Gir en kort beskrivelse, eller null (venter).
const vindu = async (s, mal, m) => {
  const v = s.v, T = v.tittel, kn = v.fot.filter(b => !b.dis);
  const fot = async (b, hva) => (b && await KLIKK({ fot: b.i, tittel: T, tekst: b.t }) === 'ok' ? hva || `«${b.t}»` : null);
  const kropp = async (sel, hva) => (await KLIKK({ sel: '#slip ' + sel, tittel: T }) === 'ok' ? hva : null);
  const forste = hva => fot(kn[0], hva);
  if (v.ts) return kropp('#tsStage', 'reisefilmen');
  if (!v.kv) return fremmed(m);
  if (v.drink) return forste();                                       // «Ei drink til» er primærknappen her: aldri
  if (v.rute.length) { const fly = v.rute.includes('fly') && s.penger >= 104500; return mal === 'dit' ? kropp(`.kvopt[data-r="${fly ? 'fly' : 'volvo'}"]`, fly ? 'fly' : 'Volvoen') : forste() }
  if (v.valg) { // de to vanlige jobbene: svaret med best sjanse
    if (mal !== 'jobb' || !s.odds || s.odds.length !== v.valg) return forste();
    const i = s.odds.indexOf(Math.max(...s.odds));
    return kropp(`.kvopt[data-x="${i}"]`, `svar ${i + 1} (${Math.round(s.odds[i] * 100)} %)`);
  }
  if (v.fc) { // slåsskampen: bare med minst 60 % på skiva, ellers stikk av og vent seks timer
    if (mal !== 'jobb') return forste();
    const r = await PROV_KORT(), b = r && r.valgt, go = kn.find(x => /^(Slåss|Fight)$/i.test(x.t));
    if (b && b.p >= 60 && go) return fot(go, `slåss med «${b.f}» (${b.p} %)`);
    K.slag = Date.now() + 6 * 3600e3; m.stopp = true;
    return forste(`stikker av (beste kort ${b ? b.p : 0} %), prøver igjen om seks timer`);
  }
  if (v.brygg) { // ett forsøk per besøk; åpner vinduet seg igjen etter en serverfeil, avbryter vi
    if (mal !== 'brygg' || m.provd) return forste();
    m.provd = true;
    const n = Math.min(v.brygg.max, m.antall), r = n > 0 ? await SETT_BRYGG(n) : null;
    if (!r || r.dis || r.q !== n || !(r.sum > 0) || r.sum / n > m.maksPris || s.penger - r.sum < m.behold) return forste(`kjøper ikke (${r ? 'kr ' + Math.round(r.sum / Math.max(1, n)) + ' per kur' : 'ingenting å kjøpe'})`);
    return kropp('#kvOkB', `fyller tanken: ${n} kurer for kr ${mill(r.sum)}`);
  }
  if (v.navn) { const p = mal === 'klubb' && kn.find(b => b.prim); return p ? fot(p, 'skiltet (standardnavn)') : forste() }
  if (v.panel) { // Rullings Rune: vakthold og angrep, aldri kofferten til ordføreren
    m.panel = v.panel;
    const kan = id => mal === 'gjeng' && v.panel.some(b => b.v === id && !b.dis);
    const fri = rom(s);
    if (m.vakt && !m.vaktProvd && kan('mus') && fri.mus) { m.vaktProvd = true; return kropp('.kdopts [data-v="mus"]', 'vakthold') }
    if (m.angrep && !m.angrepProvd && kan('atk') && fri.atk) { m.angrepProvd = true; return kropp('.kdopts [data-v="atk"]', 'angrep') }
    m.slutt = true;
    const bak = !s.erOnkel && ((m.vakt && !m.vaktProvd && kan('mus') && !fri.mus) || (m.angrep && !m.angrepProvd && kan('atk') && !fri.atk));
    return fot(v.fot.find(b => b.i === 0 && !b.dis), bak ? `ferdig hos Rune, ${holdt(s)}` : 'ferdig hos Rune');
  }
  if (v.kdk.length) {
    m.kort = mal === 'gjeng' && m.angrep ? velgKort(s, v.kdk, m.avvist || []) : null;
    return m.kort ? kropp(`.kdk[data-c="${m.kort.id}"]`, `kort «${m.kort.id}» (styrke ${m.kort.str}${m.kort.cost ? ', kr ' + mill(m.kort.cost) : ''})`) : forste('ingen kort å bruke');
  }
  if (v.opp.length) { // motstander med best sjanse; under 55 % (75 % for kort som koster) prøves neste kort
    const k = mal === 'gjeng' ? m.kort : null, b = v.opp.slice().sort((x, y) => y.p - x.p)[0];
    m.kort = null;
    if (k && b.p >= (k.cost ? 75 : 55)) return kropp(`.kdopp .kvopt[data-i="${b.i}"]`, `angriper [${b.t}] (${b.p} %)`);
    // FELLE: «Tilbake» i dette vinduet sender angrepet mot første motstander (spillet binder alle [data-i], også
    // bunnknappen). Eneste trygge vei ut er krysset. Derfra åpner Rune panelet igjen, og neste kort kan prøves.
    if (k) { (m.avvist = m.avvist || []).push(k.id); m.angrepProvd = false }
    return await LUKK(T) === 'ok' ? (k ? `for dårlig sjanse med «${k.id}» (${b.p} %)` : 'lukker motstandervalget') : null;
  }
  if (!kn.length) return null;                                        // ingen knapper ennå (slagscene): vent
  if (kn.length === 1) return forste();
  const ja = kn.find(b => b.prim) || (mal && godkjent(s, mal, m) && kn.find(b => JA[mal].test(b.t)));
  return ja ? fot(ja) : forste();
};

// ---------- drive ett gjøremål: åpne, svare på vinduene til flyten er over ----------
const endring = s => [s.job, s.cool, s.st4, !!s.osl, !!s.tank, s.perm, s.lv].join();
const MAL = {
  dit: { apne: '#kvCard', taal: 12000, maks: 180e3, ferdig: s => s.her && s.fliser.length > 0 },
  hjem: { apne: '#layLowBtn', taal: 12000, maks: 180e3, ferdig: s => !s.her && !s.trv },
  jobb: { apne: '#kvHere [data-k="biff"]', taal: 8000, maks: 300e3 },
  brygg: { apne: '#kvHere [data-k="ste"]', taal: 12000, maks: 120e3 },
  ordforer: { apne: '#kvHere [data-k="ord"]', taal: 4000, maks: 60e3 },
  klubb: { apne: '#kvHere [data-k="club"]', taal: 4000, maks: 90e3 },
  gjeng: { apne: '#kvHere [data-k="rune"]', taal: 12000, maks: 180e3, ferdig: (s, m) => !!m.slutt },
};
const driv = async (navn, m) => {
  const D = MAL[navn], t0 = Date.now(), logg = [];
  let apnet = false, ro = 0, forrige = '', like = 0, e0 = null, s = null;
  for (;;) {
    s = await SE();
    if (!s || !s.ok || s.over) return { ok: false, s, logg, hvorfor: 'ingen spilltilstand' };
    if (e0 == null) e0 = endring(s);
    if (Date.now() - t0 > D.maks) return { ok: false, s, logg, hvorfor: 'tok for lang tid' };
    if (s.apen && s.v) {
      ro = 0;
      const sig = s.v.cls + '|' + s.v.tittel + '|' + s.v.fot.map(b => b.t + (b.dis ? '-' : '')).join('/');
      like = sig === forrige ? like + 1 : 0; forrige = sig;
      if (like > 60) return { ok: false, s, logg, hvorfor: `står fast i «${s.v.tittel}»` };
      const a = await vindu(s, navn, m);
      if (m.avbryt) return { ok: false, s, logg, hvorfor: m.avbryt };
      if (a) logg.push(a);
      await W(a ? 450 : 350);
      continue;
    }
    if (!ro) ro = Date.now();
    const stille = Date.now() - ro, ferdig = D.ferdig ? D.ferdig(s, m) : endring(s) !== e0;
    if (!apnet) {
      if (ferdig) return { ok: true, s, logg };
      if (stille < 700) { await W(250); continue }                    // la ventende vinduer komme fram først
      const r = await KLIKK({ hjemme: 1, sel: D.apne });
      if (r !== 'ok') return { ok: false, s, logg, hvorfor: `fikk ikke åpnet (${r})` };
      apnet = true; ro = 0; await W(450); continue;
    }
    if (ferdig && stille >= 1200) return { ok: true, s, logg };
    if (stille >= D.taal) return { ok: ferdig, s, logg, hvorfor: ferdig ? '' : 'ingen endring' };
    await W(300);
  }
};
const utfall = (f, s, r) => {
  if (s.job > f.job) return `gjort, ${s.job} av 5 jobber`;
  if (s.cool > f.cool) return `gikk ikke, ny sjanse dag ${s.cool}`;
  if (s.st4 && !f.st4) return 'stubben er tatt, 20 bomber hentes i Russland';
  if (s.osl && !f.osl) return 'Oslo-kampen er i gang';
  if (s.tank && !f.tank) return `tanken er fylt (${s.tank.q} kurer)`;
  if (s.perm > f.perm) return `innvilget, ${s.perm} av 3`;
  if (s.lv > f.lv) return `klubbhuset er på nivå ${s.lv}`;
  return r.hvorfor || 'ferdig';
};

// ---------- besøket: dit, gjøremål etter tur, og alltid hjem ----------
const besok = async (grunn, bareHjem) => {
  if (K.iBesok) return null;
  K.iBesok = true;
  const g = {}; let s = await SE(), avbrutt = '';
  ISAY(`besøk: ${grunn} · dag ${s.dag}, kr ${mill(s.penger)}, jobber ${s.job}/5, tillatelser ${s.perm}/3, klubbhus ${s.lv}/5`);
  try {
    if (!s.her) {
      const m = {}, r = await driv('dit', m); s = r.s;
      if (!r.ok) { avbrutt = m.avbryt || ''; ISAY(`kom ikke fram: ${r.hvorfor}${r.logg.length ? ' (' + r.logg.join(' → ') + ')' : ''}`); return 'kvi:ikke-fram' }
      ISAY(`framme: ${r.logg.join(' → ')}`);
    }
    for (let n = 0; n < 12 && !bareHjem; n++) {
      s = await SE(); if (!s.ok || s.over || !s.her) break;
      const m = nesteMal(s, g); if (!m) break;
      g[m.id] = 1;
      const f = s, r = await driv(m.navn, m); s = r.s && r.s.ok ? r.s : f;
      ISAY(`${m.hva}: ${r.logg.join(' → ') || 'ingenting å trykke'} ⇒ ${utfall(f, s, r)}`);
      if (m.navn === 'gjeng') { const b = K.dagbok, p = m.panel || []; b.sett++; if (!p.length) b.stengt = true; if (m.vaktProvd || !p.some(x => x.v === 'mus' && !x.dis)) b.vakt = true; if (m.angrepProvd || !p.some(x => x.v === 'atk' && !x.dis)) b.angrep = true }
      if ((m.id === 'ordforer' || m.id === 'klubb') && (s.perm > f.perm || s.lv > f.lv)) delete g[m.id];   // gikk det, kan neste tas i samme besøk
      if (m.stopp) g.jobbslutt = 1;
      if (m.avbryt) { avbrutt = m.avbryt; break }
    }
    // Turen gjaldt gjengkampen, men stillingen (kjent først her) viser at kortet må vente på Onkel-Akan: si det, og tell turen.
    if (grunn === 'gjengkampen' && !g.gjeng && s && s.ok && s.her && maVente(s)) { K.dagbok.sett = (K.dagbok.sett | 0) + 1; ISAY(`gjengkampen: ${holdt(s)}`) }
  } catch (e) { ISAY('feil i besøket: ' + feiltekst(e)) } finally {
    try {
      s = await SE();
      if (s && s.ok && s.her && !avbrutt) { const r = await driv('hjem', {}); ISAY(r.ok ? `hjemme igjen: dag ${r.s.dag}, kr ${mill(r.s.penger)}, jobber ${r.s.job}/5` : `kom ikke hjem: ${r.hvorfor}`) }
    } catch (e) { ISAY('feil på hjemreisen: ' + feiltekst(e)) }
    K.iBesok = false; K.neste = Date.now() + KVI.min * 60e3; K.hast = Date.now() + (s && s.osl ? .75 : 10) * 60e3;
    if (avbrutt) K.neste = K.hast = Date.now() + 6 * 3600e3;
  }
  return 'kvi:besøk';
};

// ---------- Oslo-kampen (jobb 5) går hjemme: fullt lass, selg, fyll på ----------
// Klokka går fra vi er hjemme med første lass: Kjøttkverna selger rundt 900 kurer om dagen (20 000 på ca. 22 dager),
// og hvert salg tar 4–7 dager. Mens kampen står, eier laget derfor hovedhandlingen: ingen handelsturer eller
// byopphold som brenner dager. stille() holder boten i ro uten å bruke spilldager; står den i ro i seks minutter,
// slipper standardreglene til igjen (da er noe galt, og løkka skal ikke henge).
const stille = async hvorfor => {
  if (!K.kampT) K.kampT = Date.now();
  if (Date.now() - K.kampT > 6 * 60e3) { K.kampT = 0; ISAY(`Oslo-kampen: i ro for lenge (${hvorfor}), slipper til standardreglene`); return null }
  await W(700);
  return 'kvi:kamp-ro';
};
const enDag = async hvorfor => {
  if (K.lopVent >= 12 || await KLIKK({ hjemme: 1, sel: '#layLowBtn' }) !== 'ok') return stille(hvorfor);
  await W(600);
  if (await VENT_DAG() !== 'ok') return stille(hvorfor);
  K.lopVent++; K.kampT = 0;
  ISAY(`Oslo-kampen: venter en dag (${hvorfor})`);
  return 'kvi:kamp-vent';
};
const lop = async s => {
  const o = s.osl, igjen = 20000 - o.du;
  if (o.d0 == null || igjen <= 0 || s.tank) return stille('spillet oppdaterer');   // spillet tegner/avgjør selv
  const mangler = Math.min(igjen, 10000) - s.ste, raad = s.penger >= mangler * 2500 + 2e7;
  if (mangler <= 0 || (s.ste > 0 && !raad)) {                         // fullt lass (eller blakk): selg
    if (K.selgDag === s.dag && K.selgSte === s.ste) return enDag('ingen kjøpere i dag');
    if (await KLIKK({ hjemme: 1, sel: '#aSell' }) !== 'ok') return stille('fikk ikke åpnet salget');
    K.selgDag = s.dag; K.selgSte = s.ste; K.kampT = 0;
    ISAY(`Oslo-kampen: selger · ${s.ste} kurer på lager, ${o.du} av 20 000 solgt, Kjøttkverna ${o.han}`);
    return 'kvi:kamp-selg';
  }
  if (!raad) return null;                                             // tomt lager og tom kasse: la handelen tjene penger
  if (s.pot >= mangler) {
    if (Date.now() < K.hast || !s.kortet) return stille('venter på neste tur til bygda');
    K.kampT = 0;
    return besok('påfyll til Oslo-kampen');
  }
  return enDag(`kjelen har ${s.pot} kurer, trenger ${mangler}`);       // kjelen brygger 2 000 kurer om dagen
};
// Stubben (jobb 4 av 5): de 20 bombene må kjøpes i Russland etter at jobben er tatt, og ligge på lager ved levering.
// Mangler det noen (ikke kjøpt ennå, solgt eller tatt i tollen), starter laget en handelstur dit.
// Turen venter når søkelyset er 70 eller mer (standardboten får det ned: ligger lavt, dagene går), og når spaneren
// Lire står i Russland (dobbel tollrisiko der; rutevalget går da et annet sted, og han flytter seg hver uke).
// Det sjekkes hver runde, men sies bare når grunnen er ny, og ellers høyst hvert kvarter.
const bomber = async s => {
  if (Date.now() < K.bomNeste) return null;
  const sagt = (grunn, hva) => { if (grunn !== K.bomGrunn || Date.now() >= K.bomSagt) { K.bomGrunn = grunn; K.bomSagt = Date.now() + 15 * 60e3; ISAY('stubben: ' + hva) } return null };
  if (s.heat >= 70) return sagt('lys', `venter med bombeturen (søkelys ${Math.round(s.heat)}, må under 70)`);
  if (s.lire === 'ru') return sagt('lire', 'venter med bombeturen (spaneren Lire står i Russland denne uka)');
  if (s.penger < 3e6) return sagt('kr', 'venter med bombeturen (for lite kontanter)');
  const r = await KLIKK({ hjemme: 1, sel: '#aBuy' });
  if (r !== 'ok') { K.bomNeste = Date.now() + 60e3; return sagt('klikk', `fikk ikke åpnet handelen (${r}), prøver igjen hvert minutt`) }
  K.bomNeste = Date.now() + 15 * 60e3; K.bom = Date.now() + 3 * 60e3; K.lever = 0; K.bomGrunn = '';
  ISAY(`stubben: handelstur til Russland etter ${20 - s.stubN} bomber`);
  return 'kvi:stubb-handel';
};
const status = s => {
  const bak = s.inn && maVente(s);                                         // flåtekort som venter på Onkel-Akan
  const key = [s.job, s.st4 ? s.stubN : -1, s.osl ? Math.floor(s.osl.du / 5000) : -1, s.dag < s.cool, s.perm, s.lv, s.inn, bak].join();
  if (key === K.status && Date.now() - K.statusT < 3600e3) return;
  K.status = key; K.statusT = Date.now();
  ISAY(`status: jobber ${s.job}/5${s.st4 ? `, stubben ${s.stubN}/20 bomber` : ''}${s.osl ? `, Oslo-kampen ${s.osl.du}/20 000 (Kjøttkverna ${s.osl.han})` : ''}${s.job < 5 && s.dag < s.cool ? `, ny sjanse dag ${s.cool}` : ''} · tillatelser ${s.perm}/3${s.permPris ? ` (neste kr ${mill(s.permPris)})` : ''} · klubbhus ${s.lv}/5${s.klubb ? ` (neste kr ${mill(s.klubb.p)})` : ''} · kontanter kr ${mill(s.penger)}, buffer kr ${mill(KVI.keep)}${bak ? ` · gjengkampen: ${holdt(s)}` : s.inn ? ' · med i gjengkampen' : ''}`);
};
// Hjemme, uten åpent vindu: er det noe å gjøre i bygda nå?
const hjemmevakt = async () => {
  if (KVI.av || K.iBesok) return null;
  const s = await SE();
  if (!s || !s.ok || s.over || !s.kvok || !s.spill || s.apen) return null;
  if (s.her) return besok(KVI.bareVindu ? 'står i bygda, drar rett hjem' : 'står i bygda', KVI.bareVindu);   // omstart midt i et besøk, eller Terjes Volvo
  if (KVI.bareVindu || !s.on || s.borte || s.trv) return null;
  status(s);
  if (s.osl) return lop(s);
  K.lopVent = 0; K.selgVent = 0;
  if (s.job === 3 && s.st4 && s.stubN < 20) { const r = await bomber(s); if (r) return r }
  const m = s.arr ? nesteMal(s, {}) : { hva: 'første tur', fram: 1 };
  if (!m || !s.kortet) return null;
  const haster = m.id === 'lever' && K.lever < 3;                     // bombene skal til Biffen før boten selger eller lagrer dem
  if (!haster && Date.now() < (m.fram ? K.hast : K.neste)) return null;
  if (haster) K.lever++;
  return besok(m.hva);
};

// ---------- innkobling ----------
// Samme navn som før, kalt fra driftsløkkene. Gjengkampen går nå gjennom Rune i besøket, så kviTick er tom.
globalThis.kviGrind = async () => { try { return await hjemmevakt() } catch (e) { ISAY('feil: ' + feiltekst(e)); return null } };
globalThis.kviTick = async () => null;

const _ma = globalThis.mainAction;
globalThis.mainAction = async () => {
  try { const r = await hjemmevakt(); if (r) return r } catch (e) { ISAY('feil: ' + feiltekst(e)) }
  return _ma();
};
// Bygdevinduer som dukker opp utenom besøk (Terje ringer, avisa, kampen avgjort): samme regler, uten mål.
const _h = globalThis.handle;
globalThis.handle = async inf => {
  try {
    if (!KVI.av && !K.iBesok && inf && /(^|\s)kvslip(\s|$)/.test(inf.cls || '')) {
      const s = await SE();
      if (s && s.ok && s.apen && s.v && s.v.kv) {
        const a = await vindu(s, null, {});
        if (a) { K.ventN = 0; ISAY(`vindu «${s.v.tittel}»: ${a}`); return 'kvi ' + a }
        // Motstandervalget gis aldri videre til standardreglene: bunnknappen der er et angrep (se vindu()).
        if (s.v.opp.length) { if (++K.ventN === 25) ISAY(`vindu «${s.v.tittel}»: får ikke lukket motstandervalget, lar det stå`); await W(300); return 'kvi venter' }
        if (++K.ventN < 25) { await W(300); return 'kvi venter' }
        K.ventN = 0;
      }
    }
  } catch (e) { ISAY('feil i vindu: ' + feiltekst(e)) }
  return _h(inf);
};
// closeAll() trykker siste knapp i hvert åpne vindu. I bygdas vinduer er siste knapp alltid «ja» (Bli med Terje,
// Ta jobben, Gi ham kr …, Bygg ut, Send dem, Lever kofferten, Sett prisen, Ei drink til), og i motstandervalget er
// «Tilbake» et angrep. Mens closeAll() går, får bygdas vinduer derfor lagets svar uten mål (avslå / kvitter ut) i
// stedet for trykket. Andre vinduer går som før, også gjennom vaktene i lagene under (ach2.js verner ransvinduene).
const _ca = globalThis.closeAll, _ci = globalThis.clickIdx;
globalThis.closeAll = async () => {
  if (KVI.av) return _ca();
  K.lukker++;
  try { return await _ca() } finally { K.lukker-- }
};
globalThis.clickIdx = async i => {
  if (!K.lukker || KVI.av) return _ci(i);
  const j = await globalThis.info2();
  if (!j || !/(^|\s)kvslip(\s|$)/.test(j.cls || '')) return _ci(i);
  const s = await SE(), a = s && s.ok && s.apen && s.v && s.v.kv ? await vindu(s, null, {}) : null;
  if (a) ISAY(`vindu «${s.v.tittel}»: ${a} (i stedet for siste knapp)`);
  return null;                                                        // ingenting trygt å trykke: vinduet står
};
// Oslo-kampen: selg når brygget går unna (minst 80 % av lasset), ellers vent en dag på ny etterspørsel (høyst fire ganger).
const _sell = globalThis.sellAct;
globalThis.sellAct = async () => {
  try {
    const s = KVI.av || KVI.bareVindu ? null : await SE();
    if (s && s.ok && s.job === 3 && s.st4 && s.v && s.v.selg && s.v.selg.bom > 0 && s.bom - s.v.selg.bom < 20) {   // «Selg alt» ville tatt Biffens bomber
      const r = await SELG_UTEN_BOMBER(20);
      if (r && r.solgt) { ISAY(`stubben: selger lasset, men holder igjen ${Math.min(20, s.bom)} bomber til Biffen`); return 'kvi:selg-uten-bomber' }
      if (r && !r.n) {                                                 // bare bombene er etterspurt i dag: avbryt, som boten gjør uten kjøpere
        if (globalThis.STATE) globalThis.STATE.noSellDay = s.dag;
        if (await KLIKK({ fot: 0, tittel: s.v.tittel }) === 'ok') { ISAY('stubben: bare bombene er etterspurt i dag, selger ingenting'); return 'kvi:selg-avbrutt' }
      }
    }
    if (s && s.ok && s.osl && s.osl.d0 != null && s.v && s.v.selg && s.ste > 0) {
      const vil = Math.min(s.ste, 20000 - s.osl.du, 10000), kan = s.v.selg.ste;
      if (vil > 0 && kan < vil * .8 && K.selgVent < 4 && s.v.selg.vent && s.penger > 5000 + s.vent) {
        K.selgVent++; K.selgDag = -1;
        if (await KLIKK({ sel: '#slip #sellWait', tittel: s.v.tittel }) === 'ok') { ISAY(`Oslo-kampen: byen vil bare ha ${kan} av ${vil} kurer i dag, venter en dag (${K.selgVent}/4)`); return 'kvi:kamp-etterspørsel' }
      } else if (kan > 0) {
        K.selgVent = 0;
        if (await KLIKK({ sel: '#slip #sellAll', tittel: s.v.tittel }) === 'ok') {
          await W(200);
          await KE(() => { const ok = document.querySelector('#slip #sellOk'); if (ok && !ok.disabled) ok.click() });
          ISAY(`Oslo-kampen: solgte ${Math.min(kan, s.ste)} kurer (${s.osl.du + Math.min(kan, vil)} av 20 000)`);
          return 'kvi:kamp-solgt';
        }
      }
    }
  } catch (e) { ISAY('feil i salget: ' + feiltekst(e)) }
  return _sell();
};
// Stubben (jobb 4): bombene må kjøpes i Russland etter at jobben er tatt. Legg dem i handelen boten likevel gjør.
// Kort som ellers ikke handler («kyst»-regelen for gudfedre utenfor Imperiet), kjøper bare bombene.
const _buy = globalThis.buyDialogAct;
globalThis.buyDialogAct = async () => {
  try {
    const r = KVI.av || KVI.bareVindu ? null : await KE(() => {
      try {
        const t = typeof S !== 'undefined' && S && S.kv && S.kv.st4, d = document, f = d.querySelector('#slip #n_bom'), h = d.querySelector('#slip header'), h3 = d.querySelector('#slip h3');
        if (!t || !t.on || !f || f.disabled || !/RUSSLAND|RUSSIA/i.test((h && h.innerText) || '')) return null;
        const vil = 20 - Math.min(20, t.n | 0, S.inv.bom | 0), n = f.max ? Math.min(vil, +f.max || 0) : vil;
        if (n <= 0 || +f.value >= n) return null;
        f.value = n; f.dispatchEvent(new Event('input', { bubbles: true }));
        return { n: +f.value || 0, tittel: ((h3 && h3.innerText) || '').replace(/\s+/g, ' ').trim().slice(0, 80) };
      } catch (_) { return null }
    });
    if (r && r.n > 0) {
      K.bom = 0; K.lever = 0;
      const gi = await globalThis.gameInfo();
      if (gi && gi.rank >= 5 && !gi.imp && globalThis.COAST !== false) {
        if (await KLIKK({ sel: '#slip #buyOk', tittel: r.tittel }) === 'ok') { ISAY(`stubben: kjøper ${r.n} bomber i Russland (kortet handler ellers ikke)`); return 'kvi:bomber ' + r.n }
      } else ISAY(`stubben: legger ${r.n} bomber i Russland-handelen`);
    }
  } catch (e) { ISAY('feil i bombehandelen: ' + feiltekst(e)) }
  return _buy();
};
// Mens bombeturen er i gang, går handelsturen til Russland (ellers botens vanlige rutevalg).
const _route = globalThis.route;
globalThis.route = gi => (Date.now() < K.bom && gi && gi.flire !== 'ru' ? 'ru' : _route(gi));
