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
    if (!(await clickSel('#slip [data-wbuy="ak"]'))) break;
    await globalThis.wait(350);
  }
  const ak = await X(() => (S.weapons && S.weapons.ak) | 0);
  await globalThis.closeAll();
  if (ak >= 4) AST.rnDay = -9;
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

const _h = globalThis.handle;
globalThis.handle = async inf => {
  try {
    const eg = await endgameStep(inf); if (eg) return eg
    if (/legslip/.test(inf.cls)) { const r = await legacyPick(); if (r) return r }
    if (/rnslip/.test(inf.cls)) { const r = await rnDialog(inf); if (r) return r }
    if (/bg2slip/.test(inf.cls)) { const r = await bgDialog(inf); if (r) return r }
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
    globalThis.__day = s.day;
    try {
      const r = (await rnStep(s)) || (await heliEarlyStep(s)) || (await bgStep(s)) || (await lateStep(s));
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
  nazi: { done: !!S.naziDone, win: !!S.nzWin, heli: !!S.nzHeli }, dist: Object.keys(S.dist || {}).length, heli: !!S.heli, y2kN: S.y2kN | 0 } : null);
}
