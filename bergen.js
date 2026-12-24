// Bergen: ta hele Bergen inkl. Bryggen («Bergen er din», også ★2-krav).
// Støtter Bergen v2 (bydeler + fly + helikopter/alt) både før år 2000 og i Imperiet,
// med fallback til v1 (Bergensbanen + oppgjør) hvis spillet ikke har bgHere.
const E = (fn, arg) => tab.evaluate(fn, arg);
const BG2_ORDER = ['nyg', 'aas', 'fis', 'san', 'nor', 'bry'];
globalThis.BGLOG = [];

globalThis.bgInfo = () => E(() => {
  if (!S || !S.bg || !S.bg.on) return null;
  const b = S.bg, M = b.m || {};
  const v2 = typeof bgHere === 'function';
  if (v2) {
    const d = b.d || {};
    const rnBlock = !!(S.rn && (S.rn.cur || S.rn.offer));
    const y2kBlock = !S.imp && typeof dayOf === 'function' && S.day >= dayOf(1999, 12, 1);
    const cool = Math.max(0, ...Object.values(b.cool || {}).map(v => (v | 0) - S.day));
    const rolig = Math.max(0, (b.next | 0) - S.day);
    return {
      v2: true, here: !!bgHere(), taken: !!b.taken, day: S.day, money: S.money, rank: S.rankIdx,
      heli: !!S.heli, prot: typeof protection === 'function' ? protection() : 0,
      rolig, cool, fIdag: b.fDay === S.day, hasDef: !!(b.cnt),
      eide: Object.keys(d).filter(k => d[k] && !d[k].old),
      away: (typeof nordHere === 'function' && nordHere()) || (typeof stvHere === 'function' && stvHere()) || (typeof ktsHere === 'function' && ktsHere()),
      block: rnBlock || y2kBlock,
    };
  }
  const ms = k => M[k] ? { st: M[k].st, n: M[k].n | 0, dl: M[k].dl } : null;
  return {
    v2: false, ctl: Math.round(b.ctl * 10) / 10, taken: !!b.taken, ships: (b.ships || []).length,
    sentWk: b.sentWk, wk: Math.floor(S.day / 7), oInv: !!(b.ev && b.ev.oInv), retry: b.retry || 0, day: S.day,
    f: ms('f'), b: ms('b'), n: ms('n'), r: ms('r'),
    inv: { spr: S.inv.spr | 0, ecs: S.inv.ecs | 0, tob: S.inv.tob | 0, kok: S.inv.kok | 0 }, money: S.money,
  };
});

// ---- Bergen v2: ta alle 6 bydelene inkl. Bryggen, alltid fly ----
async function bg2Dialog(inf) {
  const bi = await bgInfo();
  if (!bi || !bi.v2) return null;
  // Reiserute Oslo → Bergen: alltid fly
  if (await E(() => !!document.querySelector('#slip .bg2rt'))) {
    const ok = await E(() => {
      const b = document.querySelector('#slip .bg2rt[data-v="fly"]:not([disabled]):not(.off)') || document.querySelector('#slip .bg2rt:not([disabled]):not(.off)');
      if (b) { b.click(); return b.dataset.v }
      return null;
    });
    if (ok) { BGLOG.push('bg2 go ' + ok); return 'bg2-route ' + ok }
  }
  // Hjemreise-bekreftelse (BERGEN → OSLO)
  if (/BERGEN\s*→\s*OSLO/i.test(inf.title + ' ' + inf.body) || inf.btns.some(b => /Blir litt til|Reis hjem/i.test(b.t))) {
    const wantHome = bi.taken || bi.block || (!bi.hasDef && (bi.rolig > 2 || bi.cool > 2));
    const b = inf.btns.find(x => !x.dis && (wantHome ? /Reis hjem/i.test(x.t) || x.primary : /Blir|Stay/i.test(x.t) || !x.primary)) || inf.btns.find(x => !x.dis);
    if (b) { await clickIdx(b.i); return wantHome ? 'bg2-home-ok' : 'bg2-stay' }
  }
  // Bydelspanelet i Bergen
  if (bi.here && await E(() => !!document.querySelector('#slip .bg2list'))) {
    if (bi.taken || bi.block) {
      await E(() => [...document.querySelectorAll('#slip footer button')].find(b => !b.disabled && /^Lukk|^Close/i.test(b.innerText.trim()))?.click());
      return 'bg2-done-close';
    }
    const rows = await E(() => [...document.querySelectorAll('#slip button.bg2ta[data-f]')].filter(b => !b.disabled).map(b => ({ f: b.dataset.f, def: !!b.dataset.def })));
    const def = rows.find(r => r.def);
    if (def) {
      await E(f => document.querySelector(`#slip button.bg2ta[data-f="${f}"]`)?.click(), def.f);
      BGLOG.push('bg2 def ' + def.f); return 'bg2-def ' + def.f;
    }
    const open = rows.map(r => r.f);
    const next = BG2_ORDER.find(x => open.includes(x));
    if (next && bi.rolig <= 0 && !bi.fIdag) {
      await E(f => document.querySelector(`#slip button.bg2ta[data-f="${f}"]`)?.click(), next);
      BGLOG.push('bg2 atk ' + next); return 'bg2-atk ' + next;
    }
    // Kort pause (<= 2 dager): vent en dag; ellers lukk og dra hjem til Oslo til neste kamp er klar
    if (bi.rolig <= 2 && bi.cool <= 2) {
      const v = await E(() => { const b = [...document.querySelectorAll('#slip footer button, #slip .body button')].find(x => !x.disabled && /^VENT EN DAG|^WAIT A DAY/i.test(x.innerText.trim())); if (b) { b.click(); return true } return false });
      if (v) return 'bg2-wait1';
    }
    await E(() => [...document.querySelectorAll('#slip footer button')].find(b => !b.disabled && /^Lukk|^Close/i.test(b.innerText.trim()))?.click());
    return 'bg2-close-wait';
  }
  // Bergen-kortet mens vi er i Oslo → klikk «Reis til Bergen»
  if (!bi.here && !bi.taken && !bi.block && inf.btns.some(b => /Reis til Bergen|Go there|Vestover/i.test(b.t) && !b.dis)) {
    const b = inf.btns.find(x => !x.dis && /Reis til Bergen|Go there|Vestover/i.test(x.t));
    if (b) { await clickIdx(b.i); return 'bg2-go-btn' }
  }
  return null;
}

const _hB = globalThis.handle;
globalThis.handle = async (inf) => {
  if (/bg2slip/.test(inf.cls || '')) { const r = await bg2Dialog(inf); if (r) return r }
  return _hB(inf);
};

// ---- Bergen v1 (fallback for gammel spillmotor) ----
const need = (bi) => {
  const q = { spr: 2500, ecs: 0, tob: 0 };
  if (!bi.b || bi.b.st === 'on') q.ecs = 1100 - (bi.b ? bi.b.n : 0);
  if (!bi.r || bi.r.st === 'on') q.tob = 350 - (bi.r ? bi.r.n : 0);
  return q;
};
async function bgOpen() { await closeAll(); const ok = await E(() => { const c = document.querySelector('#bgCard'); if (c) { c.click(); return true } return false }); await wait(1200); return ok && !!(await E(() => document.querySelector('#slip.bgslip, #slip .bg'))) }
async function bgSendUI(g, q, r) {
  const has = await E(() => !!document.querySelector('#bgG')); if (!has) return 'no-form';
  const opts = await E(() => [...document.querySelectorAll('#bgG option')].map(o => o.value)); if (!opts.includes(g)) return 'no-' + g;
  await tab.select('#bgG', g); await wait(200);
  await E((r) => document.querySelector(`#slip .rt[data-r="${r}"]`)?.click(), r); await wait(200);
  await E((q) => { const i = document.querySelector('#bgQ'); i.value = String(q); i.dispatchEvent(new Event('input', { bubbles: true })) }, q); await wait(200);
  const ok = await E(() => { const b = document.querySelector('#bgGo'); if (b && !b.disabled) { b.click(); return true } return false }); await wait(1200);
  return ok ? `sent ${q} ${g} via ${r}` : 'send-disabled';
}
globalThis.bergenAct = async (bi) => {
  if (bi.oInv && !bi.taken && !(bi.retry > bi.day)) {
    if (!(await bgOpen())) return null;
    await E(() => document.querySelector('#bgOppg')?.click()); await wait(1200);
    const c = await E(() => { const b = document.querySelector('#slip [data-c="buy"]:not([disabled])') || document.querySelector('#slip [data-c="trick"]:not([disabled])'); if (b) { b.click(); return b.dataset.c } return null });
    BGLOG.push('showdown ' + c); return 'bg-showdown ' + c;
  }
  if (bi.sentWk !== bi.wk && bi.ships < 3) {
    const plan = [];
    if (bi.b && bi.b.st === 'on' && bi.inv.ecs > 0) plan.push(['ecs', Math.min(bi.inv.ecs, 1000 - bi.b.n + 50, 1500)]);
    if (bi.r && bi.r.st === 'on' && bi.inv.tob > 0) plan.push(['tob', Math.min(bi.inv.tob, 300 - bi.r.n + 20)]);
    if (bi.inv.spr > 0) plan.push(['spr', Math.min(bi.inv.spr, 2000)]);
    if (bi.inv.kok > 0) plan.push(['kok', Math.min(bi.inv.kok, 800)]);
    if (!plan.length) return null;
    if (!(await bgOpen())) return null;
    const res = [];
    for (const [g, q] of plan.slice(0, 3 - bi.ships)) { if (q <= 0) continue; res.push(await bgSendUI(g, q, 'bane')); }
    await closeAll(); BGLOG.push(bi.day + ' ctl ' + bi.ctl + ' ' + res.join(', ')); return 'bg ' + res.join(', ');
  }
  return null;
};

const _mainB = globalThis.mainAction;
globalThis.mainAction = async () => {
  const gi = await gameInfo();
  const bi = gi.rank >= 4 ? await bgInfo() : null;
  if (bi && bi.v2) {
    if (bi.here) {
      await closeAll();
      if (bi.taken || bi.block || (!bi.hasDef && (bi.rolig > 2 || bi.cool > 2))) {
        await E(() => document.querySelector('#layLowBtn')?.click()); await wait(700);
        return 'bg2-home-ask';
      }
      if (await E(() => { const b = document.querySelector('#bg2Here'); if (b) { b.click(); return true } return false })) {
        await wait(800); return 'bg2-open';
      }
      return _mainB();
    }
    // I Oslo: fly til Bergen når det er kampklar bydel (eller motangrep) og vi er klare (Gudfar m/ helikopter eller sterk beskyttelse)
    if (!bi.taken && !bi.away && !bi.block && (bi.hasDef || (bi.rolig <= 0 && bi.cool <= 0 && !bi.fIdag))) {
      const strong = (bi.rank >= 5 && (bi.heli || bi.prot >= 85)) || (bi.prot >= 90 && bi.money > 3e6);
      if (strong && bi.money >= 50000 && STATE.bgGoDay !== bi.day) {
        STATE.bgGoDay = bi.day;
        await closeAll();
        const opened = await E(() => {
          if (typeof bg2Go === 'function') { setTimeout(() => bg2Go(), 10); return true }
          const c = document.querySelector('#bgCard'); if (c) { c.click(); return true }
          return false;
        });
        if (opened) {
          await wait(900);
          await E(() => document.querySelector('#slip .bg2rt[data-v="fly"]:not([disabled]):not(.off)')?.click());
          await wait(900);
          BGLOG.push('bg2 fly dag ' + bi.day);
          return 'bg2-fly';
        }
      }
    }
    return _mainB();
  }
  // v1 fallback
  if (bi && !bi.v2 && gi.rank >= 5 && (!gi.imp || globalThis.BG_IMP) && !bi.taken) {
    const a = await bergenAct(bi); if (a) return a;
    const nd = need(bi);
    const short = (bi.inv.spr < 2000 && 'spr') || (nd.ecs > 0 && bi.inv.ecs < nd.ecs && 'ecs') || (nd.tob > 0 && bi.inv.tob < nd.tob && 'tob');
    if (short) { STATE.bgTrip = short === 'ecs' ? 'nl' : 'pl'; await E(() => document.querySelector('#aBuy').click()); return 'bg-trip ' + STATE.bgTrip + ' for ' + short; }
    let ok = null;
    for (let k = 0; k < 2 && !ok; k++) {
      await closeAll();
      await E(() => document.querySelector('#layLowBtn').click()); await wait(600);
      ok = await E(() => { const b = document.querySelector('#slip [data-w="7"]:not([disabled])') || document.querySelector('#slip [data-w="1"]:not([disabled])'); if (b) { b.click(); return b.dataset.w } return null });
    }
    if (!ok) await closeAll(); return 'bg-wait ' + ok;
  }
  return _mainB();
};
const _routeB = globalThis.route;
globalThis.route = (gi) => (gi.rank >= 5 && (!gi.imp || globalThis.BG_IMP) && STATE.bgTrip) ? STATE.bgTrip : _routeB(gi);
globalThis.bgBuyOverride = async () => {
  const gi = await gameInfo(); if (!(gi.rank >= 5 && (!gi.imp || globalThis.BG_IMP) && STATE.bgTrip)) return null;
  const bi = await bgInfo(); if (!bi || bi.v2 || bi.taken) return null;
  const tgt = { spr: 30000, tob: 600, ecs: 2500 };
  const q = {};
  const rows = await E(() => [...document.querySelectorAll('#slip tbody tr')].map(tr => tr.querySelector('input[type=number]')?.dataset.id).filter(Boolean));
  for (const g of Object.keys(tgt)) if (rows.includes(g)) q[g] = Math.max(0, tgt[g] - (gi.inv[g] | 0));
  await E((q) => { for (const [id, v] of Object.entries(q)) { const n = document.querySelector('#slip #n_' + id); if (!n) continue; n.value = v; n.dispatchEvent(new Event('input', { bubbles: true })) } }, q);
  STATE.bgTrip = null;
  const ok = await E(() => { const b = document.querySelector('#buyOk'); if (b && !b.disabled) { b.click(); return true } document.querySelector('#slip footer button').click(); return false });
  return 'bg-buy ' + JSON.stringify(q) + (ok ? '' : ' (none)');
};
const _buyB = globalThis.buyDialogAct;
globalThis.buyDialogAct = async () => (await bgBuyOverride()) || _buyB();
print('bergen loaded');
