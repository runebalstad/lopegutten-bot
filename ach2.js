// Prestasjoner fra desember 2026: ranene (OL-kuppet 1994, Norges Bank nyttårsaften 1999), Bergen v2
// (første bydel, Buekorps MC, Sludd Engler MC, seier på en tørr dag), nynazistene + helikopter,
// og alle seks bydelene ved tusenårsnatta.
// Lastes etter bot.js og extra.js. Bare spillets egne knapper. Bestikkelser er lov KUN i ransoppgavene
// (eieren sa ja 2026-12-03); alle andre forbud gjelder.
{
const X = (fn, arg) => tab.evaluate(fn, arg);
const AST = globalThis.ACH2 = Object.assign({ task: null, rnDay: -9, bgDay: -9, heliDay: -9, lateDay: -9, skip: {} }, globalThis.ACH2 || {});
const say = s => { try { (globalThis.EX_SAY || (() => {}))('A2 ' + s) } catch (_) {} };
// Beskytt ransdialoger (.rnslip) mot å bli lukket av closeAll() i bakgrunnssteg når rnQueue åpner kassett midt i en pause
const _ca = globalThis.closeAll;
globalThis.closeAll = async () => {
  if (await X(() => !!document.querySelector('#veil:not([hidden]) #slip.rnslip') && !!document.querySelector('#slip.rncasx, #slip .rnfolder, #slip .rnplans, #slip .rndil, #slip .rnopt, #slip .rntasks, #slip .rnhot2, #slip .rnnews'))) return;
  return _ca();
};
const clickSel = sel => X(s => { const b = document.querySelector(s); if (b && !b.disabled && !b.classList.contains('no') && !b.classList.contains('off')) { b.click(); return true } return false }, sel);
const clickBtn = re => X(src => { const r = new RegExp(src, 'i'); const b = [...document.querySelectorAll('#slip footer button, #slip .body button')].find(b => !b.disabled && b.offsetParent !== null && r.test(b.innerText)); if (b) { b.click(); return b.innerText.trim().slice(0, 40) } return null }, re.source);

// ---------- ran ----------
const RN_SKIP = new Set(['vest', 'kr']);
function rnPickOpt(t, opts, left) {
  const ok = i => opts.find(o => o.i == i && !o.dis);
  const rx = re => opts.find(o => !o.dis && re.test(o.t));
  if (t === 'vap') return ok(0);
  if (t === 'bil') return (left >= 6 && ok(2)) || ok(0);
  if (t === 'ins') return rx(/Bestikk|Ring |Nattevakt/i);
  if (t === 'radio') return ok(0) || ok(1);
  if (t === 'fork') return (left >= 7 && ok(2)) || ok(0);
  if (t === 'nok') return (left >= 8 && ok(1)) || ok(2) || ok(0);
  if (t === 'nisse') return (left >= 9 && ok(2)) || ok(0);
  if (t === 'skilt') return (left >= 6 && ok(1)) || ok(2);
  if (t === 'tunn') return (left >= 10 && ok(1)) || ok(2) || ok(0);
  if (t === 'hvelv') return (left >= 10 && ok(0)) || ok(2);
  if (t === 'kr') { const st = rx(/Bomber fra lageret|from your stock/i); return st || ok(0) } // lager-bomber med en gang, ellers Grorud (5 dager); aldri reis-og-kjøp
  if (['dress', 'tegn', 'strom', 'kort', 'akkr', 'ski', 'y2k'].includes(t)) return ok(0);
  return null;
}

async function buyAg3() {
  await globalThis.closeAll();
  if (!(await clickSel('#aProt'))) return 'rn-ag3:noprot';
  await globalThis.wait(900);
  const ppl = await X(() => typeof people === 'function' ? people() : 0);
  if (ppl < 4) {
    await clickSel('#slip [data-tab="k"]'); await globalThis.wait(500);
    for (let i = ppl; i < 4; i++) { if (!(await clickSel('#slip [data-hire="f"]'))) break; await globalThis.wait(300) }
  }
  await clickSel('#slip [data-tab="v"]'); await globalThis.wait(700);
  for (let k = 0; k < 4; k++) {
    const w = await X(() => ({ ak: (S.weapons && S.weapons.ak) | 0, wc: weaponCount(), ppl: people(), m: S.money,
      cheap: ['kp', 'mag', 'sg1', 'sg2'].find(id => ((S.weapons && S.weapons[id]) | 0) > 0) || null }));
    if (w.ak >= 4 || w.m < 60000) break;
    if (w.wc >= w.ppl) {
      if (!w.cheap) break;
      await X(id => { const ws = document.querySelector(`#slip [data-wsell="${id}"]`); const d = ws && ws.closest('.wmore')?.querySelector('.wdots'); if (d) d.click() }, w.cheap);
      await globalThis.wait(200);
      await X(id => { const ws = document.querySelector(`#slip [data-wsell="${id}"]`); if (ws && !ws.disabled) ws.click() }, w.cheap);
      await globalThis.wait(350);
    }
    const klikk = await clickSel('#slip [data-wbuy="ak"]');
    if (!klikk) { // DIAG: hvorfor klikker ikke AK-kjøpet?
      const d = await X(() => {
        const slip = document.querySelector('#slip');
        const btns = [...document.querySelectorAll('#slip [data-wbuy]')].map(b => (b.dataset.wbuy) + (b.disabled ? '(deaktivert)' : ''));
        const tabs = [...document.querySelectorAll('#slip [data-tab]')].map(b => b.dataset.tab + (b.disabled ? '!' : ''));
        return 'knapper=' + JSON.stringify(btns) + ' faner=' + JSON.stringify(tabs) + ' · ' + ((slip || {}).innerText || '').replace(/\s+/g, ' ').slice(0, 130);
      });
      return 'rn-ag3:diag ' + d;
    }
    await globalThis.wait(350);
  }
  const ak = await X(() => (S.weapons && S.weapons.ak) | 0);
  await globalThis.closeAll();
  if (ak >= 4) AST.rnDay = -9;
  if (ak < 1) { // DIAG: hvorfor ble det 0 AK? dump våpenraden
    const d = await X(() => {
      const rows = [...document.querySelectorAll('#slip [data-wbuy]')].map(b => ({ id: b.dataset.wbuy, dis: b.disabled, tekst: (b.innerText || '').trim().slice(0, 25), kontekst: (b.closest('.wmore, .wrow, .wlist, div') || {}).className }));
      return JSON.stringify(rows).slice(0, 400) + ' · wc=' + (typeof weaponCount === 'function' ? weaponCount() : '?') + ' ppl=' + (typeof people === 'function' ? people() : '?');
    });
    say('ran: AG-3-diag ' + d);
  }
  say('ran: kjøpte AG-3 -> ' + ak);
  return 'rn-ag3:' + ak;
}

let rnLast = '';
async function legacyPick() {
  const r = await X(() => { const s = document.querySelector('#slip'); if (!s || !s.classList.contains('legslip')) return null;
    const b = [...s.querySelectorAll('[data-leg]')].filter(b => b.offsetParent)[0];
    if (!b) return null;
    const law = s.querySelector('[data-leg="lawyer"]');
    const pick = law || b;
    pick.click(); return (law ? 'advokat' : (pick.innerText || '').trim().slice(0, 30)) });
  if (r) { say('arv: valgte ' + r); return 'legacy ' + r }
  return null;
}
let ENDGAME = false;
async function endgameStep(inf) {
  if (typeof S === 'undefined' || !S || S.day < 3650 || S.over) { ENDGAME = false; return null }
  if (!ENDGAME) { ENDGAME = true; say('ENDGAME: ' + inf.title.slice(0, 50)) }
  // broke-ved-3652: avbryt reisemodal, ring slekta (callStep betaler 300k+ ved broke)
  if (S.money < 30000) {
    await X(() => { const b = [...document.querySelectorAll('#slip footer button')].filter(b => !b.disabled && /avbryt|lukk|sener/i.test(b.innerText)); if (b[0]) b[0].click() });
    await sleep(800);
    const call = await X(() => { const b = document.querySelector('#aCall') || document.querySelector('#aGjeng'); if (b) { b.click(); return 1 } return 0 });
    if (call) { await sleep(2500); await closeAll(); }
    return 'endgame: hentet slekt-finansiering';
  }
  const c = await X(() => { const s = document.querySelector('#slip'); if (!s) return null;
    const btns = [...s.querySelectorAll('footer button,.body button')].filter(b => b.offsetParent && !b.disabled);
    const x = btns.find(b => /^(OK|VIDERE|NESTE|FORTSETT|SENERE|JEG ER KLAR|VENT PÅ MIDNATT|SLÅSS|GÅ TIL ANGREP)$/i.test(b.innerText.trim())) || btns.find(b => b.classList.contains('primary')) || btns[btns.length - 1];
    if (x) { x.click(); return x.innerText.trim().slice(0, 30) }
    const inp = s.querySelector('input:not([disabled])'); if (inp && !inp.value) { inp.value = 'Kuppkongen'; inp.dispatchEvent(new Event('input', { bubbles: true })); return 'navn satt' }
    return 'ingen knapp' });
  if (c && c !== 'ingen knapp') { say('endgame: ' + c); return 'endgame ' + c }
  return null;
}
async function rnDialog(inf) {
  { const k = inf.title + '|' + inf.btns.map(b => b.t).join(','); if (k !== rnLast) { rnLast = k; say('ran-dialog: ' + inf.title.slice(0, 60) + ' [' + inf.btns.map(b => b.t + (b.dis ? '(av)' : '')).join(' / ').slice(0, 120) + ']') } }
  // SPINELEN: klikk via rammeverkets clickIdx (inf.btns er live snapshot) — direkte selectorer feiler
  // fordi slippen kan ha blukket/rendret annerledes enn snapshot-en. Fiksen som får «Jeg er med» til å tre.
  {
    const jb = inf.btns.find(b => !b.dis && /Jeg er med|Bli med|MED PÅ/i.test(b.t));
    if (jb) { await globalThis.clickIdx(jb.i); say('ran: MED på ' + inf.title.slice(0, 44)); return 'rn-join' }
    const kb = inf.btns.find(b => !b.dis && /Spill av|Åpne mappa/i.test(b.t));
    if (kb && /TVEITA-GUTTA|KASSETT/i.test(inf.title.toUpperCase())) { await globalThis.clickIdx(kb.i); say('ran: kassett → ' + kb.t); return 'rn-kassett' }
  }
  const v = await X(() => { const s = document.querySelector('#slip'); if (!s) return null; const C = S && S.rn && S.rn.cur;
    return { plan: !!s.querySelector('.rnplan[data-rp]'), tasks: [...s.querySelectorAll('.rntask button[data-rt]')].filter(b => !b.disabled).map(b => b.dataset.rt),
      opts: [...s.querySelectorAll('.rnopt[data-ro]')].map(b => ({ i: b.dataset.ro, t: b.innerText.replace(/\s+/g, ' ').slice(0, 110), dis: b.disabled || b.classList.contains('off') })),
      ag3: (S && S.weapons && S.weapons.ak) | 0, hp: C ? C.plan : null, bom: (S && S.inv) ? (S.inv.bom | 0) : 0, left: C ? Math.max(0, C.dd - S.day) : 30 } });
  if (!v) return null;
  if (v.plan) {
    if ((await clickSel('#slip .rnplan[data-rp="stille"]')) || (await clickSel('#slip .rnplan[data-rp="rask"]'))) { say('ran: valgte plan'); return 'rn-plan' }
  }
  if (v.opts.length) {
    const rei = v.opts.find(o => /Reidar/i.test(o.t)); if (rei) { await clickSel(`#slip .rnopt[data-ro="${rei.i}"]`); say('ran: baggen til Reidar'); return 'rn-reidar' }
    const t = AST.task; let o = t ? rnPickOpt(t, v.opts, v.left) : null;
    if (!o && /PROBLEM|TROUBLE/i.test(inf.title)) { const pick = /dynamitt|tusen2|Rådhusplassen/i.test(inf.body) ? '1' : '0'; o = v.opts.find(o => o.i === pick && !o.dis) || v.opts.find(o => !o.dis) }
    if (!o) o = v.opts.find(o => !o.dis && !/Press|Stjel|Kjøp AG-3|Kjøp den|Reis og kjøp|Travel and buy/i.test(o.t)) || null;
    if (o) { await clickSel(`#slip .rnopt[data-ro="${o.i}"]`); say(`ran: ${t || 'valg'} → ${o.t.slice(0, 50)}`); AST.task = null; return 'rn-opt' }
    if (t) AST.skip[t] = (globalThis.__day | 0); AST.task = null;
    const c = await clickBtn(/^Lukk|^Close/); if (c) return 'rn-optclose';
  }
  if (v.tasks.length) {
    const want = v.tasks.filter(t => (t === 'kr' ? v.hp === 'hard' : !RN_SKIP.has(t)) && AST.skip[t] !== (globalThis.__day | 0)); // kr er påkrevd på HVELVET/BILDØRA (hard)
    if (want.includes('vap') && v.ag3 < 4) { AST.needAg3 = true; want.splice(want.indexOf('vap'), 1) }
    const order = ['ins', 'bil', 'radio', 'akkr', 'ski', 'y2k', 'hvelv', 'fork', 'nok', 'dress', 'tegn', 'nisse', 'skilt', 'strom', 'kort', 'tunn', 'vap'];
    const t = order.find(x => want.includes(x)) || want[0];
    if (t) { AST.task = t; await clickSel(`#slip .rntask button[data-rt="${t}"]`); say('ran: oppgave ' + t); return 'rn-task' }
    const c = await clickBtn(/^Lukk|^Close/); if (c) return 'rn-winclose';
  }
  // EKSPLISITT: trykk «Jeg er med» på ran/transport-dialoger (aldri Nei takk)
  const joinBtn = await X(() => { const s = document.querySelector('#slip'); if (!s) return null;
    const b = [...s.querySelectorAll('footer button,.body button')].filter(b => b.offsetParent && !b.disabled && /Jeg er med|Bli med|MED PÅ/i.test(b.innerText))[0];
    if (b) { b.click(); return 1 } return 0 });
  if (joinBtn) { say('ran: MED (eksplisitt) på ' + inf.title.slice(0, 44)); return 'rn-join' }
  if (/TVEITA-GUTTA|TRANSPORT/i.test(inf.title.toUpperCase())) {
    const ok = await X(() => { const s = document.querySelector('#slip'); if (!s) return null;
      const b = [...s.querySelectorAll('footer button,.body button')].filter(b => b.offsetParent && !b.disabled && !/nei takk|avbryt|lukk|senere|ta alt|take.*now|søkelys|heat/i.test(b.innerText))[0];
      if (b) { b.click(); return 1 } return 0 });
    if (ok) { say('transport: med på kuppet'); return 'rn-transport' }
  }
  const c = await clickBtn(/Jeg er med|Spill av|Åpne mappa|Vent \(anbefalt\)|^Vent$|Videre|Neste|^Lukk/);
  if (c) { if (/jeg er med/i.test(c)) say('ran: med på ' + inf.title); return 'rn ' + c }
  return null;
}

async function rnStep(s) {
  const r = await X(() => { const R = S.rn, C = R && R.cur; if (!C) return null; return { ag3: (S.weapons && S.weapons.ak) | 0 } });
  if (!r) return null;
  if (AST.needAg3 && r.ag3 < 4 && s.money > 300000) { AST.needAg3 = false; return await buyAg3() }
  if (AST.rnDay === s.day) return null; AST.rnDay = s.day;
  if (await clickSel('#rnBox')) { await globalThis.wait(700); return 'rn-window' }
  return null;
}

// ---------- tidlig helikopter (slik at Luftstøtte mot nynazistene er klar så tidlig som mulig) ----------
async function heliEarlyStep(s) {
  if (s.rank < 4 || s.imp || s.wk || s.money < 4.5e6 || s.day - AST.heliDay < 5) return null;
  AST.heliDay = s.day;
  const need = await X(() => typeof HELI !== 'undefined' && S && !S.heli && S.rankIdx >= HELI.rank && S.money >= HELI.price + 1e6);
  if (!need) return null;
  await globalThis.closeAll();
  if (!(await clickSel('#aProt'))) return null;
  await globalThis.wait(900);
  await clickSel('#slip [data-tab="v"]'); await globalThis.wait(700);
  const ok = await clickSel('#slip [data-heli="buy"]');
  await globalThis.wait(700); await globalThis.closeAll();
  if (ok) { say('kjøpte helikopter tidlig'); return 'a2-heli' }
  return null;
}

// ---------- Bergen v2 ----------
const BG_ORDER = ['nyg', 'aas', 'fis', 'san', 'nor'];
async function bgState() { return X(() => { if (!S || !S.bg || !S.bg.on || typeof bgHere !== 'function') return null; const b = S.bg, d = b.d || {};
  const has = k => !!(d[k] && !d[k].old);
  const rnBlock = !!(S.rn && (S.rn.cur || S.rn.offer)) || (S.day >= dayOf(1993, 12, 10) && S.day <= dayOf(1994, 3, 5)) || S.day >= dayOf(1999, 9, 1);
  return { here: !!bgHere(), dry: typeof bgRain === 'function' ? !bgRain() : false, won: b.wonN | 0, buek: has('nyg'), sludd: has('aas'), dryWin: !!b.dryWin, heli: !!S.heli, rnBlock,
    // Bergen v2 (oppdatert live-spill): b.next = rolig-periode etter hver vinn, fDay = kamp brukt i dag, cool = per-bydel-cooldown
    rolig: Math.max(0, (b.next | 0) - S.day), fIdag: b.fDay === S.day,
    cool: Math.max(0, ...Object.values(b.cool || {}).map(v => (v | 0) - S.day)), eide: Object.keys(d).filter(k => !d[k].old) } }) }
const bgDone = g => g && g.won >= 1 && g.buek && g.sludd && g.dryWin;

async function bgDialog(inf) {
  const g = await bgState();
  if (!g) return null;
  if (/BERGEN\s*→\s*OSLO/i.test(inf.title + ' ' + inf.body) || inf.btns.some(b => /Blir litt til|Reis hjem/i.test(b.t))) {
    const wantHome = bgDone(g) || g.rnBlock;
    const b = inf.btns.find(x => !x.dis && (wantHome ? x.primary : !x.primary)) || inf.btns.find(x => !x.dis);
    if (b) { await globalThis.clickIdx(b.i); if (wantHome) say('Bergen: reiser hjem til Oslo'); return wantHome ? 'bg-home-ok' : 'bg-stay' }
  }
  if (await X(() => !!document.querySelector('#slip .bg2rt'))) {
    const ok = (await clickSel('#slip .bg2rt[data-v="fly"]')) || (await clickSel('#slip .bg2rt[data-v="bane"]'));
    if (ok) { say('Bergen: reiser vestover'); return 'bg-route' }
  }
  if (g.here && await X(() => !!document.querySelector('#slip .bg2list'))) {
    if (bgDone(g) || g.rnBlock) { const c = await clickBtn(/^Lukk|^Close/); if (c) return 'bg-dist-close' }
    const rows = await X(() => [...document.querySelectorAll('#slip button.bg2ta[data-f]')].filter(b => !b.disabled).map(b => ({ f: b.dataset.f, def: !!b.dataset.def })));
    const def = rows.find(r => r.def);
    if (def) { await clickSel(`#slip button.bg2ta[data-f="${def.f}"]`); say('Bergen: forsvarer ' + def.f); return 'bg-def ' + def.f }
    const open = rows.map(r => r.f);
    // Bergen v2: rolig-periode / kamp brukt i dag / kun-cooldown ⇒ ingen angrep nå. Lukk slippet og la dagene gå –
    // «Vent»-knappen brygger IKKE dagen, så Vent-spam låser figuren fast på samme dag.
    if (!open.length || g.rolig > 0 || g.fIdag || g.cool > 0) {
      const c = await clickBtn(/^Lukk|^Close/);
      if (c) { say(`Bergen: ${g.rolig > 0 ? 'rolig ' + g.rolig + ' d' : g.fIdag ? 'kamp brukt i dag' : 'cooldown ' + g.cool + ' d'} – lukker og venter`); return 'bg-rolig-close' }
    }
    const needOnlyDry = g.won >= 1 && g.buek && g.sludd;
    let f = null;
    if (!(needOnlyDry && !g.dry)) f = (!g.buek && open.includes('nyg') && 'nyg') || (!g.sludd && open.includes('aas') && 'aas') || ((g.dry || g.won < 1) && BG_ORDER.find(x => open.includes(x))) || null;
    if (f) { await clickSel(`#slip button.bg2ta[data-f="${f}"]`); say(`Bergen: angriper ${f}${g.dry ? ' (opphold)' : ''}`); return 'bg-fight ' + f }
    const w = await clickBtn(/Vent|Wait/i); if (w) return 'bg-wait';
    const c = await clickBtn(/^Lukk|^Close/); if (c) return 'bg-close';
  }
  return null;
}

async function bgStep(s) {
  if (s.rank < 4 || s.imp || s.wk) return null;
  const g = await bgState(); if (!g) return null;
  if (g.here) {
    await globalThis.closeAll();
    if (bgDone(g) || g.rnBlock) {
      if (await clickSel('#layLowBtn')) { await globalThis.wait(700); return 'bg-home-ask' }
      return 'bg-here-done';
    }
    // rolig-periode/cooldown: ingen vinning mulig i dag – reis hjem og spill normalt til perioden er over
    if (g.rolig > 0 || g.cool > 0) {
      if (await clickSel('#bgCard')) {
        await globalThis.wait(800);
        const h = await clickBtn(/Reis hjem|Hjem til Oslo|Oslo/i);
        await globalThis.wait(800);
        if (h) { say(`Bergen: rolig ${g.rolig || g.cool} d – reiser hjem`); return 'bg-hjem' }
      }
      await globalThis.closeAll();
      // 2. forsøk: klikk enhver synlig 'Reis hjem'-knapp direkte, ellers STÅ HER – aldri åpne bydeler i rolig-periode
      const h2 = await clickBtn(/Reis hjem til Oslo|Reis hjem/i);
      if (h2) { await globalThis.wait(800); say('Bergen: rolig – reiser hjem (fallback)'); return 'bg-hjem' }
      say('Bergen: rolig ' + (g.rolig || g.cool) + ' d – venter i byen');
      return 'bg-rolig-sitt';
    }
    if (await clickSel('.bgat-dist')) { await globalThis.wait(800); return 'bg-open-dist' }
    if (await clickSel('#bg2Here')) { await globalThis.wait(800); return 'bg-open-here' }
    return 'bg-here-idle';
  }
  if (bgDone(g) || g.rnBlock) return null;
  if (g.rolig > 0 || g.cool > 0) return null; // rolig-periode: ingenting å hente i Bergen – spill i Oslo til den er over
  if (s.rank < 5 && s.day < 2000) return null; // vent til Gudfar (full styrke + helikopter)
  if (!g.heli && s.day < 2200) return null;
  if (s.money < 6e6 || AST.bgDay === s.day) return null;
  AST.bgDay = s.day;
  await globalThis.closeAll();
  if (await clickSel('#bgCard')) {
    await globalThis.wait(800);
    const c = await clickBtn(/Reis til Bergen|Go there|Vestover/i);
    await globalThis.wait(800);
    if (c) {
      const ok = (await clickSel('#slip .bg2rt[data-v="fly"]')) || (await clickSel('#slip .bg2rt[data-v="bane"]'));
      say('reiser til Bergen ' + ok); return 'bg-go';
    }
    await globalThis.closeAll();
  }
  return null;
}

// ---------- sluttspillet 1999: kjøp ut Svensken og hold alle 6 bydeler til midnatt ----------
async function otDialog(inf) {
  const r = await X(() => {
    const s = document.querySelector('#slip'); if (!s) return null;
    const plea = s.querySelector('[data-x="plea"]:not([disabled])'); if (plea) { plea.click(); return 'plea' }
    const go = s.querySelector('[data-x="go"]:not([disabled])') || s.querySelector('[data-x="no"]:not([disabled])'); if (go) { go.click(); return 'ali-' + go.dataset.x }
    const nx = s.querySelector('.otopt button.nx:not([disabled])'); if (nx) { nx.click(); return 'nx' }
    return null;
  });
  if (r === 'plea') say('Operasjon Tusenår: inngikk forlik (unngår fengsel før nyttår)');
  return r ? 'ot-' + r : null;
}

async function lateStep(s) {
  if (s.rank < 5 || s.imp || s.wk || s.day < 3438 || s.day - AST.lateDay < 4) return null; // fra juni 1999
  AST.lateDay = s.day;
  const st = await X(() => {
    const sweOn = !!(S.swe && S.swe.on && !S.swe.done);
    const bc = typeof svBuyCost === 'function' ? svBuyCost() : 5e7;
    const free = DISTRICTS.filter(d => !(S.dist || {})[d.id] && !(typeof svOwn === 'function' && svOwn(d.id))).map(d => d.id);
    return { sweOn, canBuySwe: sweOn && S.money >= bc + 5e6, free, m: S.money };
  });
  if (st.canBuySwe) {
    await globalThis.openRoom('gata', 'swe');
    if (await clickSel('#slip [data-sv="buy"]')) {
      await globalThis.wait(700);
      const i = await globalThis.info2();
      const b = i && i.btns.find(x => x.primary && !x.dis);
      if (b) { await globalThis.clickIdx(b.i); await globalThis.wait(1500) }
      await globalThis.closeAll();
      say('kjøpte ut Kronprinsen (sikrer bydelene til tusenårsnatta)');
      return 'swe-buyout';
    }
    await globalThis.closeAll();
  }
  if (st.free.length && st.m > 6e6) {
    const out = [];
    for (const id of st.free.slice(0, 3)) {
      if ((await X(() => S.money)) < 5e6) break;
      await globalThis.openRoom('gata', 'street');
      const odds = await X(() => { const s = document.querySelector('#slip'); if (!s) return null;
        const m = s.querySelector('.skmeter'); const pc = m ? +(m.dataset.p || 0) : null;
        const oddsEl = s.querySelector('.odds'); const o2 = oddsEl ? +((oddsEl.innerText || '').match(/(\d+)\s*%/)?.[1] || 0) : 0;
        return pc ?? o2 });
      if (odds != null && odds < 55) { await globalThis.closeAll(); continue }
      out.push(id + ':' + await globalThis.hqBuy(`[data-take="${id}"]`));
      await globalThis.closeAll();
    }
    if (out.length) { say('tok bydeler til 1999: ' + out.join(',')); return 'late-dist' }
  }
  return null;
}

// ---------- kamper (sk2 / bzfight / fightslip): fikser spin-loop på gatekamper + nynazister + Bergen + 1999 ----------
async function skDialog(inf) {
  const done = await X(() => { const n = document.querySelector('#slip #fNext'); if (n && n.offsetParent !== null && !n.disabled) { n.click(); return true } return false });
  if (done) return 'sk-next';
  if (!(await X(() => !!document.querySelector('#slip #skR')))) return null;
  await X(async () => { if (document.querySelector('#slip .fa-head') && !document.querySelector('#slip .fz')) await new Promise(r => setTimeout(r, 80)) });
  const st = await X(() => {
    const s = document.querySelector('#slip'), txt = (s?.innerText || '').slice(0, 1600);
    const late = !!(S && typeof dayOf === 'function' && S.day >= dayOf(1999, 6, 1));
    const bg = !!(typeof bgHere === 'function' && bgHere()) || /BERGEN|Sløyer|Buekorps|Sludd|Tørrfisk|Losegjeng|Hansa|Nygård|Åsane|Sandviken|Nordnes|Bryggen/i.test(txt);
    const nazi = /nynazist|neo-nazi|bomberjakk/i.test(txt);
    const swe = /Kronprins|Svensk|Stockholm|lagom/i.test(txt);
    const naziDone = !!(S && (S.naziDone || S.nzWin));
    const fz = [...s.querySelectorAll('.fzc[data-fz]')].filter(b => !b.disabled && !b.classList.contains('off')).map(b => b.dataset.fz);
    return { late, bg, nazi, swe, naziDone, fz };
  });
  const order = st.nazi ? ['heli', 'alt', 'vapen', 'torp', 'venner', 'bare']
    : (st.late || st.swe) ? ['kabh', 'kab', 'heli', 'kurt', 'alt', 'vapen', 'torp', 'venner', 'bare']
    : ['alt', 'vapen', 'torp', 'venner', 'bare'];
  let chosen = order.find(k => st.fz.includes(k)) || null;
  if (chosen) await clickSel(`#slip .fzc[data-fz="${chosen}"]`);
  let odds = await X(() => {
    const s = document.querySelector('#slip');
    const d = (s?.querySelector('.fa-dial b')?.innerText || '').match(/(\d+)/); if (d) return +d[1];
    const m = s?.querySelector('.skmeter')?.dataset?.p; if (m) return +m;
    const t = (s?.innerText || '').match(/(\d{1,3})\s*%\s*(?:sjanse|chance)/i);
    return t ? +t[1] : 50;
  });
  if (st.bg && (odds < 85 || st.naziDone) && st.fz.includes('heli') && chosen !== 'heli') {
    chosen = 'heli'; await clickSel('#slip .fzc[data-fz="heli"]'); odds = 95;
  }
  const mustFight = st.nazi || st.bg || st.late || st.swe;
  const fight = mustFight || odds >= 55;
  const ok = await X(f => { const b = document.querySelector(f ? '#slip #skR' : '#slip #skL'); if (b && !b.disabled) { b.click(); return true } return false }, fight);
  if (!ok) return null;
  if (mustFight) say(`kamp: slåss (${chosen || 'std'}, ${odds}%)${st.nazi ? ' [NAZI]' : st.bg ? ' [Bergen]' : st.swe ? ' [Svensken]' : ' [1999]'}`);
  await globalThis.wait(fight ? 1600 : 400);
  await X(() => { const n = document.querySelector('#slip #fNext'); if (n && n.offsetParent !== null && !n.disabled) n.click() });
  return fight ? 'sk-fight' : 'sk-left';
}

// ---------- Kristiansand (kts_*): hele kjeden automatisk — Havna, Roy, Gulltann, M113, lab, Møvik ----------
async function ktsInfo() { return X(() => {
  if (typeof S === 'undefined' || !S || S.over || S.wk) return null;
  if (typeof ktsOn !== 'function') return null; // spillet har ikke Kristiansand
  const k = S.kts || {}, g = k.g || {}, hv = k.hv || {};
  let summer = false; try { summer = ktsSummer() } catch (_) {}
  const cityVal = ['kok', 'her', 'lsd', 'ecs'].reduce((a, id) => a + ((S.inv && S.inv[id]) | 0) * (typeof G !== 'undefined' && G[id] ? G[id].price : 0), 0);
  const cityN = ['kok', 'her', 'lsd', 'ecs'].reduce((a, id) => a + ((S.inv && S.inv[id]) | 0), 0);
  return { on: !!k.on, here: !!k.here, st: k.st | 0, hvN: hv.n | 0, hvTon: !!hv.ton, amfTot: k.amfTot | 0,
    m113: !!S.m113, lab: !!k.lab, labOwned: !!(S.fac && S.fac.lab && !S.fac.lab.dead), kan: !!k.kan, smeig: !!k.smeig,
    spr: (S.inv && S.inv.spr) | 0, lev: !!g.lev, levN: g.levN | 0, dag: !!g.dag, dd: g.dd | 0, bru: !!g.bru,
    c: Object.keys(g.c || {}), cool: ((g.cool | 0) > (S.day | 0)), money: S.money | 0, summer, rank: S.rankIdx | 0,
    royCool: !!(k.roy && (k.roy.cool | 0) > (S.day | 0)), royLost: !!k.roy && !!k.roy.lost, kvartN: hv.n | 0,
    cityVal, cityN, day: S.day | 0, chemist: !!S.chemist } }) }

async function ktsMangler() { return X(() => { try {
  const got = achStore();
  return ACH.filter(a => /^kts_/.test(a.id) && !got[a.id]).map(a => a.id);
} catch (_) { return [] } }) }

// klikk i et åpent ktsslip: data-attributter, id eller tekst
async function ktsClick(sel, desc) {
  const ok = await X(src => { try {
    if (src.startsWith('#') || src.startsWith('.')) { const b = document.querySelector('#slip ' + src); if (b && !b.disabled && b.offsetParent !== null) { b.click(); return true } return false }
    const b = [...document.querySelectorAll('#slip button')].find(b => !b.disabled && b.offsetParent !== null && (b.dataset.v === src || b.dataset.c === src || b.dataset.t === src || b.dataset.m === src || b.dataset.l === src || (b.dataset.mx === src) || new RegExp(src, 'i').test(b.innerText)));
    if (b) { b.click(); return true } return false;
  } catch (_) { return false } }, sel);
  if (ok && desc) say('K-Town: ' + desc);
  return ok;
}

// MAKS på alle vare-rader + handlingsknapp (KJØP i Havna / SELG i Markens)
async function ktsMaks(kjopSel) {
  return X(src => { try {
    document.querySelectorAll('#slip [data-mx]').forEach(b => { if (!b.disabled) b.click() });
    const b = document.querySelector('#slip ' + src);
    if (b && !b.disabled) { b.click(); return true } return false;
  } catch (_) { return false } }, kjopSel);
}

async function ktsDialog(inf) {
  const t = await X(() => { const e = document.querySelector('#slip .hd, #slip h3, #slip .title'); return ((e && e.innerText) || (inf && inf.title) || '').trim(); }); // LIVE tittel — modalen kan ha skiftet siden snapshotet
  try {
    const st = await ktsInfo(); if (!st) return null;
    if (inf.btns.some(b => /^Bli$/.test((b.t || '').trim())) && inf.btns.some(b => /heim|hjem|Reis/i.test(b.t || ''))) { // ktsHomeAsk: reis hjem
      const g = inf.btns.filter(b => /heim|hjem|Reis/i.test(b.t || '') && !b.dis).slice(-1)[0];
      if (g) { await globalThis.clickIdx(g.i); say('K-Town: reiser hjem'); return 'kts-hjem-reis' }
    }
    if ((st.rank | 0) < 4) { // for lav rank: aldri K-Town-arbeid — lukk modaler, ktsStep drar hjem
      const c = inf.btns.filter(b => !b.dis).slice(-1)[0]; if (c) { await globalThis.clickIdx(c.i); return 'kts-lavrank-lukk' }
      return null;
    }
    // intro/reiser/papirer: primærknappen
    if (/Et brev|Sørlandsskrekken|^E18|Toller Tønnessen|Gulltann forlot|BEDEHUSET STENGT|Labben er flyttet|Markens gate er din|Kupp|Kanonen på Møvik/.test(t) && !/FORARBEID/.test(t)) {
      const b = inf.btns.filter(b => !b.dis).slice(-1)[0];
      if (b) { await globalThis.clickIdx(b.i); return 'kts-videre' }
    }
    if (/Fadis All Star Pizza/i.test(t)) { // dag-avansering når ingenting er åpent denne dagen
      const v = inf.btns.find(b => !b.dis && /Vent til i morgen/i.test(b.t || ''));
      if (v) { await globalThis.clickIdx(v.i); AST.ktsVentDag = st.day; return 'kts-vent-dag' }
      const c = inf.btns.filter(b => !b.dis).slice(-1)[0]; if (c) { await globalThis.clickIdx(c.i); return 'kts-fadi-ut' }
      return null;
    }
    if (/OSLO → KRISTIANSAND/.test(t)) {
      const ok = await X(() => { const b = [...document.querySelectorAll('#slip .ktsrt')].find(x => x.dataset.v === 'fly') || document.querySelector('#slip .ktsrt'); if (b) { b.click(); return true } return false });
      if (ok) { // SJEFA OVERTAR: Kristiansand tas manuelt — stopp hele kjeden her
        try { require('fs').writeFileSync('/home/rune/.local/share/lopegutten-bot/onkel/STOP-ach', 'kts handed over at ' + new Date().toISOString()) } catch (_) {}
        say('K-TOWN: OVERLATER KRISTIANSAND TIL SJEFA — kjeden stopper. Dag ' + (S.day | 0));
        setTimeout(() => process.exit(7), 1200);
        return 'kts-overlevert';
      }
      const c = inf.btns.filter(b => !b.dis).slice(-1)[0]; if (c) { await globalThis.clickIdx(c.i); return 'kts-reise-avbrutt' }
    }
    if (/^Havna$/) {
      if (!st.st && !st.hvTon && inf.btns.some(b => /115 000|reker/.test(b.t))) { if (await ktsClick('1', 'bestikker Toller Tønnessen (Rægår)')) return 'kts-toll' }
      // kjøp: klikk MAKS-knappene (aktiverer KJØP via spillet sin oppdatering) og trykk KJØP — med intern retry og diagnostikk
      const r = await X(() => {
        const q = s => document.querySelector('#slip ' + s);
        for (let k = 0; k < 5; k++) {
          [...document.querySelectorAll('#slip [data-mx]')].forEach(b => { if (!b.disabled) b.click() });
          const b = q('#ktsBuy') || [...document.querySelectorAll('#slip footer button.primary')].find(b => !b.disabled && b.offsetParent !== null && !/lukk/i.test(b.innerText || ''));
          if (b && !b.disabled) { const t = (b.innerText || '').trim().slice(0, 20); b.click(); return 'kjopt:' + t }
        }
        const mxs = [...document.querySelectorAll('#slip [data-mx]')];
        const kb = q('#ktsBuy');
        const ttl = (document.querySelector('#slip .hd, #slip h3, #slip .title') || {}).innerText || '?'; return 'diag[' + ttl.replace(/\s+/g, ' ').slice(0, 40) + '] mx=' + mxs.length + ' dis=' + mxs.filter(b => b.disabled).length + ' kjop=' + (kb ? String(kb.disabled) : 'mangler') + ' · ' + ((q('.ktslist') || q('#slip') || {}).innerText || '').replace(/\s+/g, ' ').slice(0, 150);
      });
      if (String(r).startsWith('kjopt')) { say('K-Town Havna-handel: ' + r); return 'kts-havna-kjop' }
      AST.ktsHavnaDag = st.day; // tomt/umulig i dag — ikke spam Havna på nytt
      say('K-Town Havna tom i dag — ' + r);
      const c = await X(() => { const b = [...document.querySelectorAll('#slip footer button,#slip .body button')].find(b => b.offsetParent && !b.disabled && /^lukk$/i.test((b.innerText || '').trim())); if (b) { b.click(); return 1 } return 0 });
      if (!c && inf.btns.length) { const b2 = inf.btns.filter(b => !b.dis).slice(-1)[0]; if (b2) await globalThis.clickIdx(b2.i) }
      return 'kts-havna-tom'
    }
    if (/bedehusgjengen/i.test(t)) { // Markens før Roy er slått
      if (inf.btns.some(b => /115 000|bestik/i.test(b.t))) { if (await ktsClick('1', 'bestikker Toller Tønnessen fra Markens')) return 'kts-toll2' }
      if (!AST.ktsKol && st.cityN > 0 && inf.btns.some(b => /SELG/.test(b.t))) {
        if (await ktsMaks('#ktsSell')) { AST.ktsKol = 1; say('K-Town: selger i Markens under kollekten'); return 'kts-kollekt' }
      }
      if (inf.btns.some(b => !b.dis && b.t && /OPPGJ/.test(b.t))) {
        if (await ktsClick('f', null)) { say('K-Town: slåss mot Bedehusgjengen'); return 'kts-roy' }
      }
      if (inf.btns.some(b => !b.dis && /Vent til i morgen|VENT/.test(b.t))) { const v = inf.btns.filter(b => !b.dis && /Vent til i morgen|VENT/.test(b.t)).slice(-1)[0]; await globalThis.clickIdx(v.i); AST.ktsVentDag = st.day; return 'kts-vent' }
      const cm = inf.btns.filter(b => !b.dis).slice(-1)[0]; if (cm) { await globalThis.clickIdx(cm.i); return 'kts-markens-ut0' }
    }
    if (/markens/i.test(t)) { // etter Roy
      if (st.st >= 3 && !st.kan && st.money >= 20e6 && await X(() => !!document.querySelector('#slip [data-kan]:not([disabled])'))) { await ktsClick('kan', 'åpner Møvik-planen'); return 'kts-kanon' }
      if (st.summer && !st.smeig && st.cityVal >= 800000 && await ktsMaks('#ktsSell')) { say('K-Town: sommersalg i Markens'); return 'kts-smeig' }
      const c = inf.btns.filter(b => !b.dis).slice(-1)[0]; if (c) { await globalThis.clickIdx(c.i); return 'kts-markens-ut' }
    }
    if (/FORARBEID/.test(t) || t === 'Dyreparken') { // Gulltann-grinden
      if (!st.lev) {
        if (st.spr > 0 && await ktsClick('l', 'lever sprit til Gulltann')) return 'kts-leverandor';
        const c = inf.btns.filter(b => !b.dis).slice(-1)[0]; if (c) { await globalThis.clickIdx(c.i); say('K-Town: trenger sprit fra Havna først'); return 'kts-dyr-sprit' }
      }
      if (!st.dag && st.lev) { if (await ktsClick('dag', 'kjøper Dagny (300k)')) return 'kts-dagny' }
      if (st.dag) {
        const n = await X(() => { const bs = [...document.querySelectorAll('#slip button[data-c]')].filter(b => !b.disabled && b.dataset.c !== 'dag'); if (bs.length) { bs[0].click(); return bs[0].dataset.c } return '' });
        if (n) { say('K-Town: kjøpte forberedelse (' + n + ')'); return 'kts-prep' }
        if (st.bru && st.c.length >= 3 && !st.cool) {
          const b = inf.btns.find(b => !b.dis && /OPPGJ/.test(b.t));
          if (b) { await globalThis.clickIdx(b.i); say('K-Town: OPPGJØRET mot Gulltann!'); return 'kts-gulltann' }
        }
        const c = inf.btns.filter(b => !b.dis).slice(-1)[0]; if (c) { await globalThis.clickIdx(c.i); return 'kts-dyr-vent' } // timer ikke ferdige — Vent tar dagen via Fadi
      }
    }
    if (t === 'Dyreparken er din') {
      if (!st.lab && st.labOwned && st.money >= 1e6 && await ktsClick('m', 'flytter labben til Dyreparken')) return 'kts-labb-flytt';
      const c = inf.btns.filter(b => !b.dis).slice(-1)[0]; if (c) { await globalThis.clickIdx(c.i); return 'kts-dyrmine-ut' }
    }
    if (t === 'Kanonen på Møvik') {
      const amat = await X(() => { try { const got = achStore(); return !!got.kts_amat } catch (_) { return false } });
      if (!amat) await X(() => { const b = document.querySelector('#slip [data-cw="hj"]'); if (b && !b.classList.contains('on')) { b.click(); return true } return false }); // hjerne OFF = 50 % sjansen for «Amatører altså»
      if (await ktsClick('#ktsGoK', 'KJØR, LEIF! — kanon-kuppet')) return 'kts-kanon-go';
      const c = inf.btns.filter(b => !b.dis).slice(-1)[0]; if (c) { await globalThis.clickIdx(c.i); return 'kts-kanon-vent' }
    }
    if (/Fadis All Star Pizza/.test(t)) { // byens hub — Vent til i morgen brygger dagene
      const arbeid = ktsArbeid(st);
      const trengerHjem = !arbeid && st.amfTot >= 10000 && (st.cityVal < 800000 || !st.summer || st.smeig);
      if (arbeid === 'kan' && await ktsClick('kan', null)) return 'kts-kanon';
      if (trengerHjem) { const c = inf.btns.filter(b => !b.dis).slice(-1)[0]; if (c) { await globalThis.clickIdx(c.i); say('K-Town: må hjem etter varer/ting — reiser'); return 'kts-fadi-hjem' } }
      if (!arbeid) { const w = inf.btns.find(b => !b.dis && /Vent til i morgen/.test(b.t)); if (w) { await globalThis.clickIdx(w.i); return 'kts-vent' } }
      const c = inf.btns.filter(b => !b.dis).slice(-1)[0]; if (c) { await globalThis.clickIdx(c.i); return 'kts-fadi-ut' }
    }
    // kanon-veistoppen («Kjør videre»/«Videre») og annet ukjent med stopp-knapper
    const stopp = inf.btns.find(b => !b.dis && /^(Kjør videre|Videre|Javel)$/.test((b.t || '').trim()));
    if (stopp) { await globalThis.clickIdx(stopp.i); return 'kts-stopp' }
  } catch (e) { say('K-TOWN ERR ' + String(e).slice(0, 90)) }
  return null;
}

// har byen arbeid i dag? (brukes av Fadi-Vent-loopen)
function ktsArbeid(st) {
  if (st.st < 1) return st.hvN < 3 ? 'havna' : '';
  if (st.st < 2) return (!AST.ktsKol && st.cityN > 0) || !st.cool ? 'roy' : '';
  if (st.st < 3) {
    if (!st.lev) return st.spr > 0 ? 'dyr' : '';
    if (!st.dag) return 'dyr';
    if (st.c.length < 3 && st.day >= st.dd + 7) return 'dyr'; // C3 ulåst til dels
    if (st.bru && st.c.length >= 3 && !st.cool) return 'dyr';
    return '';
  }
  if (!st.lab && st.labOwned && st.money >= 1e6) return 'dyrmine';
  if (!st.kan && st.money >= 20e6) return 'kan';
  if (st.amfTot < 10000) return 'havna';
  if (st.summer && !st.smeig && st.cityVal >= 800000) return 'markens';
  return '';
}

// driveren: kjøres i mainAction når ingen dialog står åpen
async function ktsStep() {
  try {
    // OBS: denne kjører i Node — S/ktsOn finnes bare på siden; bruk ktsInfo() (page-evaluate)
    const st = await ktsInfo(); if (!st || !st.on) return null; // ktsInfo returnerer null ved over/wk og når spillet ikke har Kristiansand
    if (st.day >= 3592 && st.day <= 3660) return null; // steng kun i selve millenniumsvinduet ( figur forbi 2000 skal fortsatt kunne ta Kristiansand) (1. nov 1999)
    if (st.rank < 4) { // for lav rank: ingen K-Town — men hent figuren hjem hvis den er fast der
      if (st.here) { await X(() => { try { ktsHomeAsk() } catch (_) {} return 1 }); say('K-Town: krever rank 4 — reiser hjem'); return 'kts-hjem-lavrank' }
      return null;
    }
    const mangler = await ktsMangler();
    if (!mangler || !mangler.length) return null;
    if (!st.on) { await X(() => { try { ktsIntro() } catch (_) {} return 1 }); return 'kts-intro' }
    if (!st.here) {
      if (!st.m113 && st.rank >= 5 && st.money >= 30e6) {
        await X(() => { try { heliBuy('m113buy') } catch (_) {} return 1 });
        const has = await X(() => !!(S && S.m113));
        if (has) { say('K-Town: M113 kjøpt — Haslemoen ✓'); return 'kts-m113' }
      }
      if (!st.labOwned && st.rank >= 3 && st.money >= 22e6) {
        await X(() => { try { empireDialog('prod') } catch (_) {} return 1 }); await globalThis.wait(700);
        const b = await X(() => { const b = document.querySelector('[data-buyfac="lab"]'); if (b && !b.disabled) { b.click(); return true } return false });
        await globalThis.wait(500);
        if (b) { const ok = await X(() => !!(S && S.fac && S.fac.lab)); if (ok) { say('K-Town: labben er kjøpt i Hovedkvarteret ✓'); await globalThis.closeAll(); return 'kts-labb' } }
        await globalThis.closeAll();
      }
      if (ktsArbeid(st) && AST.ktsReisDag !== st.day) { AST.ktsReisDag = st.day; await X(() => { try { ktsGo() } catch (_) {} return 1 }); return 'kts-reis' } // maks én søkken-reise per dag — handelen kan ellers reise hjem/tilbake i pingpong
      return null;
    }
    // i byen — åpne neste sted
    if (st.st < 1) {
      if (AST.ktsHavnaDag !== st.day) { await X(() => { try { ktsHavna() } catch (_) {} return 1 }); return 'kts-havna' }
      await X(() => { try { ktsFadi() } catch (_) {} return 1 }); return 'kts-fadi-vent'; // tomt i dag — gå til Fadi og avanser dagen
    }
    else if (st.st < 2) { await X(() => { try { ktsMarkens() } catch (_) {} return 1 }); return 'kts-markens' }
    else if (st.st < 3) { await X(() => { try { ktsDyr() } catch (_) {} return 1 }); return 'kts-dyr' }
    else if (!st.lab && st.labOwned) { await X(() => { try { ktsDyrMine() } catch (_) {} return 1 }); return 'kts-labb-flytt' }
    else if (!st.kan && st.money >= 20e6) { await X(() => { try { ktsMarkens() } catch (_) {} return 1 }); return 'kts-kanon' }
    else if (st.amfTot < 10000 && AST.ktsHavnaDag !== st.day) { await X(() => { try { ktsHavna() } catch (_) {} return 1 }); return 'kts-amf' }
    else if (st.summer && !st.smeig && st.cityVal >= 800000) { await X(() => { try { ktsMarkens() } catch (_) {} return 1 }); return 'kts-smeig' }
    else if (mangler.some(id => id !== 'kts_kaptein' && id !== 'kts_amat')) return null; // noe som må gjøres hjemme — la handelen gå
    else { await X(() => { try { ktsHomeAsk() } catch (_) {} return 1 }); say('K-Town: alt gjort her — drar hjem (kaptein kommer om sommeren)'); return 'kts-hjem' }
    return null;
  } catch (e) { say('KTS ERR ' + String(e).slice(0, 90)); return null }
}

const _h = globalThis.handle;
globalThis.handle = async inf => {
  try {
    const eg = await endgameStep(inf); if (eg) return eg
    if (/legslip/.test(inf.cls)) { const r = await legacyPick(); if (r) return r }
    if (/rnslip/.test(inf.cls)) { const r = await rnDialog(inf); if (r) return r }
    if (/bg2slip/.test(inf.cls)) { const r = await bgDialog(inf); if (r) return r }
    if (/ktsslip/.test(inf.cls)) { const r = await ktsDialog(inf); if (r) return r }
    if (/otslip/.test(inf.cls)) { const r = await otDialog(inf); if (r) return r }
    if (/bzfight|fightslip|\bsk2\b/.test(inf.cls)) { const r = await skDialog(inf); if (r) return r }
    if (/ANGRIPER/i.test(inf.title) && await X(() => S && S.day >= dayOf(1999, 6, 1))) { const b = inf.btns.find(b => /FORSVAR/i.test(b.t) && !b.dis); if (b) { await globalThis.clickIdx(b.i); say('forsvarer bydelen (1999)'); return 'turf-def' } }
  } catch (e) { say('ERR ' + String(e).slice(0, 100)) }
  return _h(inf);
};
const _ma = globalThis.mainAction;
globalThis.mainAction = async () => {
  // Hvis rnQueue har en ventende kassett/hendelse (500–800 ms timer), vent den inn så ingen annen dialog overskriver den
  if (await X(() => typeof rnWaitC !== 'undefined' && (rnWaitC || Object.values(typeof rnQ !== 'undefined' ? rnQ : {}).some(Boolean)))) {
    await globalThis.wait(950);
    return 'rn-wait-q';
  }
  const s = await X(() => S ? { day: S.day, rank: S.rankIdx, money: S.money, imp: !!S.imp, wk: !!S.wk } : null);
  if (s && !s.wk) {
    // ---- tempo-lås: aldri sprint gjennom spillet (> 25 spilledager/min stoppes med et andepause) ----
    const na = Date.now();
    if (AST.d0 == null || s.day < AST.d0) { AST.d0 = s.day; AST.t0 = na }
    const tempo = (s.day - AST.d0) / Math.max(0.5, (na - AST.t0) / 60000); // dager per minutt
    if (tempo > 25 && na - (AST.tVent || 0) > 5000) { AST.tVent = na; await globalThis.wait(3000); return 'tempo-vent' }
    // ---- 1999-porten: ingen figur får sprinte gjennom 1999 under nattlig kjøring ----
    if (!s.imp && s.day >= 3400 && s.day <= 3652 && !AST.y2kArm && !process.env.LG_Y2KARM) {
      say('HARD STOPP foran 1999 (dag ' + s.day + ') — 1999-prepp (Norges Bank m.m.) gjøres under tilsyn');
      process.exit(9);
    }
    globalThis.__day = s.day;
    try {
      const r = (await rnStep(s)) || (await heliEarlyStep(s)) || (await bgStep(s)) || (await ktsStep()) || (await lateStep(s));
      if (r) return r;
    } catch (e) { say('ERR ' + String(e).slice(0, 100)); try { await globalThis.closeAll() } catch (_) {} }
    // Nyttårsaften 1999: aldri reise (turen låste seg i Cartagena). Ligg lavt én dag i Oslo, så tusenårsnatta starter med bydelene på plass.
    if (!s.imp && await X(() => S.day >= dayOf(1999, 12, 1) && !S.ynDone)) { // fra 1. des. 1999: ingen turer, så figuren er hjemme ved midnatt
      await clickSel('#layLowBtn'); await globalThis.wait(700);
      const ok = await clickSel('#slip [data-w="1"]');
      say((await X(() => S.day >= dayOf(1999, 12, 31))) ? "nyttårsaften: ligger lavt én dag" : "desember 1999: ligger lavt (ingen turer)");
      if (!ok) await globalThis.closeAll();
      return 'y2k-wait';
    }
  }
  return _ma();
};
globalThis.ach2Info = () => X(() => S ? { rn: S.rn ? { won: S.rn.won, cur: S.rn.cur ? S.rn.cur.o : null, y: S.rn.y, offer: S.rn.offer || null, hist: (S.rn.hist || []).length, fails: S.rn.fails, elig: S.rn.elig ?? null, spec: typeof rnSpecBusy === 'function' ? rnSpecBusy() : null } : null,
  bg: S.bg ? { won: S.bg.wonN | 0, d: Object.keys(S.bg.d || {}), dry: !!S.bg.dryWin } : null,
  kts: S.kts ? { on: !!S.kts.on, here: !!S.kts.here, st: S.kts.st | 0, m113: !!S.m113, lab: !!S.kts.lab, kan: !!S.kts.kan, smeig: !!S.kts.smeig, amf: S.kts.amfTot | 0 } : null,
  nazi: { done: !!S.naziDone, win: !!S.nzWin, heli: !!S.nzHeli }, dist: Object.keys(S.dist || {}).length, heli: !!S.heli, y2kN: S.y2kN | 0 } : null);
}
