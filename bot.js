// Løpegutten bot – drives the game only through its UI (buttons, dialogs).
globalThis.tab = browser.tab('lg2');
globalThis.wait = (ms) => new Promise(r => setTimeout(r, ms));
const E = (fn, arg) => tab.evaluate(fn, arg);

globalThis.info2 = () => E(() => {
  const veil = document.querySelector('#veil'); if (!veil || veil.hidden) return null;
  const s = document.querySelector('#slip'); const vis = e => e && !e.hidden && e.offsetParent !== null;
  const r = { title: (s.querySelector('header')?.innerText || '').replace(/\n/g, ' / '), body: (s.querySelector('.body')?.innerText || '').slice(0, 3000), cls: s.className,
    btns: [...s.querySelectorAll('footer button')].map((b, i) => ({ i, t: b.innerText.trim(), dis: b.disabled, primary: b.classList.contains('primary'), danger: b.classList.contains('danger'), id: b.id })) };
  r.scn = !!s.querySelector('.scn');
  if (r.scn) { const ch = s.querySelector('.scnchoices'); r.choicesOn = !!(ch && ch.classList.contains('on')); r.choices = ch ? [...ch.querySelectorAll('[data-c]')].map(b => ({ c: b.dataset.c, t: b.innerText.trim() })) : []; }
  r.bodyBtns = [...s.querySelectorAll('.body button')].filter(vis).map(b => b.innerText.trim().replace(/\n/g, ' – ').slice(0, 80)).filter(x => x).slice(0, 30);
  return r;
});
globalThis.clickIdx = (i) => E((i) => { const b = document.querySelectorAll('#slip footer button')[i]; if (b && !b.disabled) { b.click(); return b.innerText.trim() } return null }, i);
globalThis.scnStep = () => E(() => { const s = document.querySelector('#slip');
  const out = s.querySelector('.scnout'); if (out && !out.hidden && out.querySelector('.sbtn')) { out.querySelector('.sbtn').click(); return 'out' }
  const it = s.querySelector('.scnitem.on .sbtn'); if (it) { it.click(); return 'item' }
  const nb = [...s.querySelectorAll('.body button')].find(b => b.offsetParent && !b.disabled && /^(VIDERE|OK|NESTE)$/i.test(b.innerText.trim())); if (nb) { nb.click(); return 'next' }
  const ch = s.querySelector('.scnchoices.on [data-c]'); if (ch) { ch.click(); return 'choice' }
  s.querySelector('.scn')?.click(); return 'step' });
globalThis.st = () => E(() => ({ money: Math.round(S.money), day: S.day, date: (d => isFinite(d) ? d.toISOString().slice(0, 10) : 'ugyldig')(dayDate(S.day)), rank: S.rankIdx, status: S.status, heat: Math.round(S.heat || 0), prot: protection(), over: S.over, dyn: S.dyn && S.dyn.nick, inv: Object.fromEntries(Object.entries(S.inv).filter(([k, v]) => v)) }));
globalThis.gameInfo = () => E(() => ({ rank: S.rankIdx, nBuy: S.nBuy || 0, money: S.money, inv: { ...S.inv }, gp: Object.fromEntries(GOODS.map(g => [g.id, g.price])), heat: S.heat || 0, flire: S.flire ? S.flire.where : null, day: S.day, loan: S.loan ? loanRepay() : 0, dcap: S.dist ? dealerCap() : 0, stashVal: S.stash ? dlStashVal() : 0, own: !!(S.dist && Object.keys(S.dist).length), waitCost: waitCost(), jobs: (S.jobs || []).map(j => ({ k: j.k, g: j.g, q: j.q, c: j.c })), wages: Object.values(S.dist || {}).reduce((a, d) => a + (d.dealers || 0) * 8000, 0), imp: !!S.imp }));
globalThis.invValue = gi => Object.entries(gi.inv).reduce((a, [k, v]) => a + v * gi.gp[k], 0);
globalThis.STATE = { waits: 0, lastBuyVal: 0, gaveAt: -99, invDay: -99, mv: {} };
globalThis.LOG = [];
const DMs = [1, 2, 3, 5, 10, 20], DMULT = { pis: .15, bom: .28, via: .4 }, BADB = new Set(['mar', 'her', 'spr', 'lsd', 'amf', 'kok']);
const COSTS = { se: 100, gb: 1400, nl: 1200, de: 1000, pl: 900, pt: 1800, it: 1600, tr: 2400, ru: 3000, co: 15000 };

globalThis.route = (gi) => { if (gi.rank >= 5 && !gi.imp) return 'co'; if (gi.rank >= 5) return gi.flire === 'ru' ? 'pl' : 'ru'; const pref = { 0: ['se'], 1: ['pl', 'de', 'se'], 2: ['pl', 'de', 'se'], 3: ['ru', 'pl', 'de'], 4: ['ru', 'pl', 'de'], 5: ['ru', 'pl', 'de'] }[gi.rank]; return pref.find(c => c !== gi.flire) || pref[0]; };
const reserveOf = gi => Math.max(2000, gi.money * (gi.rank >= 1 ? 0.12 : 0.03)) + gi.wages + (gi.rank >= 4 ? 200000 : 0);

async function buyDialogAct() {
  const gi = await gameInfo();
  // Colombia / Thailand: ansett Pedro (#fbHire) og kjøp Flodhest (#ctHipB) når tilgjengelig
  const ctExtras = await E(async () => {
    const out = [];
    const w = ms => new Promise(r => setTimeout(r, ms));
    const isCo = !!document.querySelector('#slip.ctrw-co') || /COLOMBIA/i.test(document.querySelector('#slip header')?.innerText || '');
    const isTh = !!document.querySelector('#slip.ctrw-th') || /THAILAND/i.test(document.querySelector('#slip header')?.innerText || '');
    if (isCo || isTh) {
      // Vent kort på at fbCard/ctHipCard skal monteres i modalen (de bruker setInterval)
      for (let k = 0; k < 10; k++) {
        if (document.querySelector('#slip #fbHire, #slip #ctHipB, #slip #ctTigB')) break;
        await w(100);
      }
      const fh = document.querySelector('#slip #fbHire');
      if (fh && !fh.disabled) { fh.click(); out.push('pedro-ansatt'); await w(250) }
      const hb = document.querySelector('#slip #ctHipB');
      if (hb && !hb.disabled) { hb.click(); out.push('flodhest-kjopt'); await w(250) }
      const tb = document.querySelector('#slip #ctTigB');
      if (tb && !tb.disabled) { tb.click(); out.push('tiger-kjopt'); await w(250) }
    }
    const fb = (S && S.fb && S.fb.cur && typeof FB_O !== 'undefined') ? FB_O[S.fb.cur.id] : null;
    const cid = isCo ? 'co' : isTh ? 'th' : null;
    const needFb = (fb && cid && fb.c === cid) ? { id: S.fb.cur.id, g: fb.g, q: fb.q } : null;
    return { out, needFb, cid };
  });
  if (gi.rank >= 5 && !gi.imp && globalThis.COAST !== false && !ctExtras.needFb && !STATE.spNeedSpr && !ctExtras.out.length) { await E(() => document.querySelector('#slip footer button').click()); return 'coast-nobuy'; }
  const rows = await E(() => [...document.querySelectorAll('#slip tbody tr')].map(tr => { const n = tr.querySelector('input[type=number]'); if (!n) return null; const c = tr.querySelectorAll('td'); return { id: n.dataset.id, price: +c[1].innerText.replace(/\D/g, '') } }).filter(Boolean));
  const title = (await info2()).title;
  const mult = /RUSSLAND/i.test(title) ? 450 : 250, DM = DMs[gi.rank];
  const curMoney = await E(() => S.money);
  let budget = Math.max(0, curMoney - reserveOf({ ...gi, money: curMoney })); if (budget < 500) budget = Math.max(0, curMoney - 300);
  const B0 = budget, ids = rows.map(r => r.id);
  const items = rows.map(r => ({ ...r, margin: (gi.gp[r.id] - r.price) / r.price, target: Math.max(0, Math.round(mult * DM * (DMULT[r.id] || 1) * (r.id === 'her' && gi.rank >= 4 ? 1.3 : 1)) - gi.inv[r.id]) }))
    .filter(r => r.margin > (gi.rank >= 2 ? 0.9 : 0.4)).sort((a, b) => b.margin * gi.gp[b.id] - a.margin * gi.gp[a.id]);
  const q = {};
  // Familiens bestilling (f.eks. Flodhesten Pedro: minst 20 000 g kokain) — alltid prioritet #1
  if (ctExtras.needFb && ids.includes(ctExtras.needFb.g)) {
    const r = rows.find(x => x.id === ctExtras.needFb.g);
    const maxAff = Math.floor(Math.max(0, curMoney - 500000) / r.price);
    const want = Math.max(ctExtras.needFb.q, Math.min(maxAff, Math.round(ctExtras.needFb.q * 1.05)));
    const n = Math.min(want, maxAff);
    if (n > 0) { q[ctExtras.needFb.g] = n; budget = Math.max(0, budget - n * r.price) }
  }
  // Spania-intro: trenger 2 000 l sprit til Sol-Bent
  if (STATE.spNeedSpr && ids.includes('spr')) {
    const r = rows.find(x => x.id === 'spr');
    const needSpr = Math.max(0, 2200 - (gi.inv.spr | 0));
    const n = Math.min(needSpr, Math.floor(Math.max(0, curMoney - 100000) / r.price));
    if (n > 0) { q.spr = (q.spr || 0) + n; budget = Math.max(0, budget - n * r.price) }
    if ((gi.inv.spr | 0) + (q.spr || 0) >= 2000) STATE.spNeedSpr = false;
  }
  // Diagnose: logg hvert marked med vareliste og stubbe-tilstand (botene må göra 20 ru-bomber)
  let stubOn = false, bomLager = 0;
  try { stubOn = !!(await E(() => S.kv && S.kv.st4 && S.kv.st4.on)); if (stubOn) bomLager = (await E(() => S.inv.bom | 0)) | 0 } catch (_) {}
  try { const L = globalThis.EX_SAY || globalThis.say; L && L('MARKED ' + String(title || '?').slice(0, 30) + ' · ' + ids.join(',') + ' · st4 ' + (stubOn ? 'på, bom-lager ' + bomLager : 'av')) } catch (_) {}
  // Kvinesdal-stubben: Biffen trenger 20 russiske bomber I LAGERET ved levering
  // (kvStubN = min(job-fremdrift, S.inv.bom)) — kjøpes i RU uansett margin
  if (ids.includes('bom')) {
    const manko = stubOn ? Math.max(0, 20 - bomLager) : 0;
    if (manko > 0) {
      const r = rows.find(x => x.id === 'bom');
      const n = Math.min(manko, Math.floor(Math.max(0, curMoney - 500000) / (r && r.price ? r.price : 1e9)));
      if (n > 0) { q.bom = (q.bom || 0) + n; budget = Math.max(0, budget - n * (r ? r.price : 0)) }
    }
  }
  for (const j of gi.jobs) if (j.k === 'fetch' && ids.includes(j.g)) { const r = rows.find(r => r.id === j.g); const n = Math.min(j.q, Math.floor(budget / r.price)); if (n > 0) { q[j.g] = (q[j.g] || 0) + n; budget -= n * r.price } }
  for (const pass of [0, 1]) for (const it of items) { const have = q[it.id] || 0; const capVal = pass === 0 ? (BADB.has(it.id) ? .4 : .6) * B0 : (BADB.has(it.id) ? .5 : .8) * B0; const room = Math.floor((capVal - have * it.price) / it.price); const n = Math.max(0, Math.min(it.target - have, room, Math.floor(budget / it.price))); if (n > 0) { q[it.id] = have + n; budget -= n * it.price } }
  await E((q) => { for (const [id, v] of Object.entries(q)) { const n = document.querySelector('#slip #n_' + id); if (!n) continue; n.value = v; n.dispatchEvent(new Event('input', { bubbles: true })) } }, q);
  STATE.lastBuyVal = Object.entries(q).reduce((a, [k, n]) => a + n * gi.gp[k], 0) + invValue(gi);
  const ok = await E(() => { const b = document.querySelector('#buyOk'); if (b && !b.disabled) { b.click(); return true } document.querySelector('#slip footer button').click(); return false });
  return 'buy ' + (ctExtras.out.length ? '[' + ctExtras.out.join(',') + '] ' : '') + JSON.stringify(q) + (ok ? '' : ' (none)');
}

async function muleAct() {
  const d = await E(() => ({ money: S.money, rank: S.rankIdx, everCaught: !!S.everCaught, nb: S.nBuy || 0 }));
  await E(() => { for (const id of ['stu', 'pen', 'pro', 'con']) for (let k = 0; k < 6; k++) document.querySelector(`#slip [data-m="${id}"][data-d="-1"]`)?.click() });
  const t0 = await E(() => document.querySelector('#mSum').innerText);
  const V = +((t0.match(/Du bærer selv:\s*kr\s?([\d\s]+)/) || [])[1] || '0').replace(/\D/g, '');
  const step = Math.max(1000, Math.round(V / 400)); const vals = []; for (let v = 0; v <= V + step; v += step) vals.push(v);
  const P = await E((vals) => vals.map(v => baseCustomsP(v)), vals);
  const p = v => Math.min(.95, P[Math.min(P.length - 1, Math.round(v / step))]);
  const types = [{ id: 'stu', cost: 2000, cap: 20000, risk: 1.4 }, { id: 'pen', cost: 5000, cap: 15000, risk: .7 }, { id: 'pro', cost: 20000, cap: 150000, risk: .3 }, { id: 'con', cost: 150000, cap: 1e13, risk: .25 }];
  let best = null;
  for (let a = 0; a <= 5; a++) for (let b = 0; b <= 5; b++) for (let c = 0; c <= 5; c++) for (let e = 0; e <= (d.rank >= 4 ? 1 : 0); e++) {
    if (d.rank < 2 && c > 0) continue;
    const n = { stu: a, pen: b, pro: c, con: e }; let rem = V, cost = 0, loss = 0, bad = false;
    for (const ty of types) for (let i = 0; i < n[ty.id]; i++) { if (rem <= 0) { bad = true; break } const l = Math.min(ty.cap, rem); rem -= l; cost += ty.cost; loss += p(l) * ty.risk * l * 2.5 }
    if (bad || cost > d.money) continue;
    if (rem > 0) { let ps = p(rem); if (!d.everCaught && d.nb >= 6 && d.nb <= 11) ps = Math.max(ps, .2); loss += ps * rem * 2.5 }
    if (!best || cost + loss < best.obj) best = { n, obj: cost + loss, cost };
  }
  for (const id of ['stu', 'pen', 'pro', 'con']) for (let k = 0; k < best.n[id]; k++) await E((id) => document.querySelector(`#slip [data-m="${id}"][data-d="1"]`)?.click(), id);
  const go = await E(() => { const g = document.querySelector('#mGo'); if (g && !g.disabled) { g.click(); return true } return false });
  if (!go) await clickIdx(0);
  return 'mules ' + JSON.stringify(best.n) + ' V=' + V;
}

async function sellAct() {
  const gi = await gameInfo(); const DM = DMs[gi.rank];
  const rows = await E(() => [...document.querySelectorAll('#slip tbody tr')].map(tr => { const n = tr.querySelector('input[type=number]'); if (!n || n.disabled) return null; const c = tr.querySelectorAll('td'); return { id: n.dataset.id, have: +c[1].innerText.replace(/\D/g, ''), demand: +(c[2].innerText.match(/\d+/) || [0])[0], price: +c[3].innerText.split(/[▲▼]/)[0].replace(/\D/g, '') } }).filter(Boolean));
  let sellable = 0, potential = 0;
  for (const r of rows) { sellable += Math.min(r.have, r.demand) * r.price; potential += Math.min(r.have, 100 * DM * (DMULT[r.id] || 1)) * gi.gp[r.id] }
  if (sellable < .45 * potential && STATE.waits < 2 && gi.money > 5000 + gi.waitCost) { STATE.waits++; await E(() => document.querySelector('#sellWait').click()); return 'wait' }
  STATE.waits = 0;
  if (sellable <= 0) { STATE.noSell = (STATE.noSell||0)+1; if (STATE.noSell <= 3 && gi.money > gi.waitCost*2) { await E(() => document.querySelector('#sellWait').click()); return 'wait-nodemand' } STATE.noSellDay = gi.day; STATE.noSell = 0; await E(() => document.querySelector('#slip footer button').click()); return 'cancel-sell' }
  STATE.noSell = 0;
  // Stubben: bomber må ligge i lageret ved levering — beskytt ALLE bomber mens jobben er aktiv
  // (ellers selger Oslo dem av som vanlig vare før sprinten rekker å levere)
  const beskyttBom = await E(() => !!(S.kv && S.kv.st4 && S.kv.st4.on));
  if (beskyttBom) {
    const nonBom = await E(() => { let n = 0; for (const id in S.inv) if (id !== 'bom' && (S.inv[id] | 0) > 0) n += Math.min(S.inv[id] | 0, demand[id] | 0); return n });
    if (nonBom <= 0) { // bare bomber i lageret — ingenting å selge, ellers spinner salgsløkka
      STATE.noSellDay = gi.day; // mainAction hopper over salg resten av dagen
      await E(() => { const b = document.querySelector('#slip footer button'); if (b) b.click() });
      return 'venter — bare bomber på lager (stubben)';
    }
    await E((gp) => { for (const id in S.inv) { const n = document.querySelector('#slip #n_' + id); if (!n || n.disabled) continue;
      const mx = Math.min(S.inv[id] | 0, demand[id] | 0); n.value = id === 'bom' ? 0 : mx;
      n.dispatchEvent(new Event('input', { bubbles: true })); } }, gi.gp);
    await E(() => { const ok = document.querySelector('#sellOk'); if (ok && !ok.disabled) ok.click() });
    await wait(200);
    return 'sold (bom beskyttet til stubben)';
  }
  // «Selg alt» selger med ett trykk (klikker #sellOk selv); klikk Selg bare hvis dialogen fortsatt står
  await E(() => document.querySelector('#sellAll').click()); await wait(200);
  await E(() => { const ok = document.querySelector('#sellOk'); if (ok && !ok.disabled) ok.click() });
  return 'sold ' + Math.round(sellable);
}

// ---- HQ helpers ----
globalThis.closeAll = async () => { for (let n = 0; n < 8; n++) { const j = await info2(); if (!j) return; const en = j.btns.filter(b => !b.dis); if (!en.length) return; await clickIdx(en[en.length - 1].i); await wait(400) } };
globalThis.hqBuy = async (sel) => {
  const ok = await E((sel) => { const b = document.querySelector('#slip ' + sel); if (!b || b.disabled) return false; b.click(); return true }, sel);
  if (!ok) return sel + ':n/a'; await wait(900);
  for (let k = 0; k < 12; k++) { const i = await info2(); if (!i) return sel + ':closed'; if (/HOVEDKVARTERET/.test(i.title)) return sel + ':ok';
    if (i.scn) await scnStep(); else { const c = await E(() => { const b = [...document.querySelectorAll('#slip button')].find(b => b.offsetParent && !b.disabled && /TILBAKE|VIDERE|OK|LUKK|FORTSETT/i.test(b.innerText.trim())); if (b) { b.click(); return 1 } return 0 }); if (!c) await E(() => document.querySelector('#slip')?.click()) }
    await wait(600) }
  return sel + ':?';
};
globalThis.openRoom = async (room, syn) => { await closeAll(); await E(() => document.querySelector('#aEmp').click()); await wait(900); await E(() => document.querySelector('#slip [data-hqhome]')?.click()); await wait(700); await E((r) => document.querySelector(`#slip [data-room="${r}"]`)?.click(), room); await wait(800); if (syn) { await E((s) => document.querySelector(`#slip [data-syn="${s}"]`)?.click(), syn); await wait(800) } };
globalThis.protBuy = async (steps) => { await closeAll(); await E(() => document.querySelector('#aProt').click()); await wait(900); const out = [];
  for (const s of steps) { if (s === 'weap') { await E(() => document.querySelector('#slip [data-tab="v"]')?.click()); await wait(700); out.push('kp:' + await E(() => { const b = document.querySelector('#slip [data-wfill="kp"]'); if (b && !b.disabled) { b.click(); return 1 } return 0 })); await wait(900); continue }
    out.push(await hqBuy(s)); if (!(await E(() => !!document.querySelector('#slip [data-tab="k"]')))) { await closeAll(); await E(() => document.querySelector('#aProt').click()); await wait(900) } }
  await closeAll(); return out.join(',') };
globalThis.stashMove = async (id, to) => { await openRoom('gata', 'stash'); const ok = await E(([id, to]) => { const b = document.querySelector(`#slip [data-mv="${id}"][data-to="${to}"]`); if (b && !b.disabled) { b.click(); return true } return false }, [id, to]); await wait(400); await closeAll(); return `mv ${id}->${to} ${ok}` };
globalThis.giveGoods = async (gi) => {
  const need = gi.dcap * 1.2 - gi.stashVal; if (need < 20000) return null; const DM = DMs[gi.rank]; const plan = {}; let left = need;
  const cands = Object.entries(gi.inv).filter(([k, v]) => v > 0).map(([k, v]) => ({ k, spare: v - Math.round(150 * DM * (DMULT[k] || 1)), unit: gi.gp[k] * .9 })).filter(c => c.spare > 0).sort((a, b) => b.unit * b.spare - a.unit * a.spare);
  for (const c of cands) { const n = Math.min(c.spare, Math.ceil(left / c.unit)); if (n > 0) { plan[c.k] = n; left -= n * c.unit } if (left <= 0) break }
  if (!Object.keys(plan).length) return null;
  await E(() => document.querySelector('#aSell').click()); await wait(700);
  if (!(await E(() => { const g = document.querySelector('#slip [data-give]'); if (g) { g.click(); return true } return false }))) { await closeAll(); return null }
  await wait(700);
  await E((plan) => { for (const [id, v] of Object.entries(plan)) { const n = document.querySelector('#slip #gn_' + id); if (!n) continue; n.value = v; n.dispatchEvent(new Event('input', { bubbles: true })) } }, plan); await wait(200);
  const ok = await E(() => { const b = document.querySelector('#giveOk'); if (b && !b.disabled) { b.click(); return true } document.querySelector('#slip footer button')?.click(); return false });
  return ok ? 'give ' + JSON.stringify(plan) : null;
};
globalThis.vgBuy = async (id) => {
  await closeAll(); await E(() => { setTimeout(() => vgDialog(), 10) }); await wait(2000); let res = 'n/a';
  for (let k = 0; k < 30; k++) { const i = await info2(); if (!i) { await wait(500); continue }
    if (/VEIEN TIL GUDFAR$/.test(i.title.trim())) { if (await E((id) => S.vg && S.vg[id], id)) break; res = await E((id) => { const b = document.querySelector(`#slip [data-vg="${id}"]`); if (b && !b.disabled) { b.click(); return 'clicked' } return 'nobtn' }, id); if (res === 'nobtn') break; await wait(1500); continue }
    if (i.scn) await scnStep(); else { const en = i.btns.filter(b => !b.dis); if (en.length) await clickIdx((en.find(b => b.primary) || en[0]).i); else await E(() => { const b = [...document.querySelectorAll('#slip .body button')].find(b => b.offsetParent && !b.disabled); if (b) b.click(); else document.querySelector('#slip .body')?.click() }) }
    await wait(800) }
  await closeAll(); return 'vg ' + id + ':' + (await E((id) => !!(S.vg && S.vg[id]), id));
};
async function autoInvest() {
  const s = await E(() => ({ r: S.rankIdx, m: S.money, prot: protection(), st: S.status, day: S.day, dist: Object.fromEntries(Object.entries(S.dist || {}).map(([k, v]) => [k, v.dealers])), dmax: Object.fromEntries(Object.keys(S.dist || {}).map(k => [k, typeof distMax === 'function' ? distMax(k) : 3])), fac: Object.fromEntries(Object.entries(S.fac || {}).map(([k, v]) => [k, v.dead ? 0 : v.lvl])), fronts: Object.keys(S.fronts || {}), ins: !!S.insider, vg: S.vg || {}, people: people(), weap: weaponCount(), lawyer: S.lawyer }));
  if (s.r >= 4) { const want = (!s.vg.forn && s.m > 25e6) ? 'forn' : (!s.vg.by && s.m > 20e6) ? 'by' : (!s.vg.villa && s.m > 30e6) ? 'villa' : null; if (want) return await vgBuy(want) }
  if (s.day - STATE.invDay < 20) return null; STATE.invDay = s.day;
  const acts = []; let m = s.m;
  const take = async (d, dealers) => {
    await openRoom('gata', 'street');
    if (!s.dist[d]) {
      if (await E(d => !!document.querySelector(`#slip [data-take="${d}"]`), d)) { acts.push(await hqBuy(`[data-take="${d}"]`)); await openRoom('gata', 'street') }
      else if (await E(d => { const b = document.querySelector(`#slip [data-atk="${d}"]`); if (!b || b.disabled) return false; const p = typeof winP === 'function' && typeof slag === 'function' && typeof rivalStr === 'function' ? winP(slag(), rivalStr(d) || 20) : 0; if (p < 0.65) return false; b.click(); return true }, d)) {
        await wait(700);
        for (let k = 0; k < 12; k++) { const i = await info2(); if (!i || /HOVEDKVARTERET/i.test(i.title)) break; await handle(i); await wait(500) }
        acts.push('atk:' + d);
      }
    }
    if (await E(d => !!(S.dist && S.dist[d]), d)) {
      for (let k = await E(d => S.dist[d].dealers || 1, d); k < dealers; k++) {
        const ok = await E((d) => { const b = document.querySelector(`#slip [data-dd="${d}"][data-n="1"]`); if (b && !b.disabled && S.dist[d].dealers < (typeof distMax === 'function' ? distMax(d) : 3)) { b.click(); return true } return false }, d);
        if (!ok) break;
        await wait(300);
      }
    }
    await closeAll();
  };
  const front = async (f) => { await openRoom('biz', 'fronts'); acts.push(await hqBuy(`[data-front="${f}"]`)); await closeAll() };
  const fac = async (sel) => { await openRoom('biz', 'prod'); acts.push(await hqBuy(sel)); await closeAll() };
  if (!globalThis.NOPROT && s.r >= 2 && s.prot < 45 && m > 150000) acts.push(await protBuy(['[data-cfill="t"]', '[data-cfill="g"]', 'weap']));
  if (!globalThis.NOPROT && s.r >= 3 && s.prot < 88 && m > 800000) acts.push(await protBuy(['[data-hire="l"]', '[data-cfill="r"]', '[data-cfill="t"]', '[data-cfill="g"]', 'weap']));
  else if (s.r >= 2 && s.weap < s.people && m > 100000) acts.push(await protBuy(['weap']));
  if (s.r >= 2 && m > 350000 && !s.dist.gron) { await take('gron', 1); await take('toyen', 1); m -= 110000 }
  if (s.r >= 3 && m > 1000000 && s.fac.farm === undefined) { await fac('[data-buyfac="farm"]'); m -= 250000 }
  if (s.r >= 3 && m > 3000000) {
    if (s.fac.lab === undefined) { await fac('[data-buyfac="lab"]'); m -= 600000 }
    if (s.fac.farm === 1) { await fac('[data-upfac="farm"]'); m -= 150000 }
    if (!s.fronts.includes('bil')) { await front('bil'); m -= 300000 }
    if (!s.dist.lokka) { for (const d of ['lokka', 'tveita', 'gron', 'toyen']) await take(d, 2); m -= 200000 }
  }
  if (s.r >= 4 && m > 5500000) {
    if (s.fac.finca === undefined) { await fac('[data-buyfac="finca"]'); m -= 3000000 }
    if (!s.ins) { await openRoom('biz', 'fronts'); await E(() => document.querySelector('#slip [data-ins="1"]')?.click()); await wait(500); await closeAll(); acts.push('insider') }
    for (const f of ['video', 'sol']) if (!s.fronts.includes(f)) { await front(f); m -= 200000 }
    for (const d of ['gron', 'toyen', 'lokka', 'tveita']) if ((s.dist[d] || 0) < (s.dmax[d] || 3)) await take(d, s.dmax[d] || 3);
  }
  if (s.r >= 4 && m > 9000000) { if (s.fac.finca === 1) { await fac('[data-upfac="finca"]'); m -= 3000000 } for (const f of ['club', 'wash', 'pizza']) if (!s.fronts.includes(f)) { await front(f); m -= 1000000 } }
  if (s.r >= 4 && s.st >= 35 && m > 3000000 && (s.dist.plata || 0) < (s.dmax.plata || 3)) await take('plata', s.dmax.plata || 3);
  if (s.r >= 5 && s.lawyer < 5 && m > 2000000 && !(globalThis.GOAL && GOAL.noLawyer)) { await closeAll(); await E(() => document.querySelector('#aProt').click()); await wait(900); await E(() => document.querySelector('#slip [data-syn="law"]')?.click()); await wait(800); acts.push(await hqBuy('[data-hire="5"]')); await closeAll() }
  return acts.length ? 'invest: ' + acts.join(' | ') : null;
}
async function mainAction() {
  const gi = await gameInfo();
  // I Kvinesdal: doSell/doBuy er wrappet til bygda-modaler («Selg i Oslo»/«BØ!») —
  // salg/kjøp her spinner i det uendelige. Reis hjem FØRST (sprinten gjør bygdearbeidet).
  const iBygda = await E(() => !!(S && S.kv && S.kv.here));
  if (iBygda) {
    // Sprinten har hensikt å jobbe i bygda? Da venter drift i ro (ingen klikk, ingen salg).
    const fersk = await E(() => { try { return Date.now() - ((window.__kviInn | 0) || 0) < 25 * 60e3 } catch (_) { return false } });
    if (fersk) return 'kv-vent';
    await E(() => { try { kvHome() } catch (_) {} });
    return 'kv-hjem';
  }
  // Kristiansand (des. 2026): #aBuy/#aSell åpner K-Town-scener boten ikke kan kjøre — reis hjem til Oslo først.
  // «GO HOME»-modalen: «Bli» er ikke-primary, vi vil alltid hjem, så klikk primary (GO HOME) og lukk meldinga.
  if (!gi.imp && await E(() => !!(S.kts && S.kts.here))) {
    await E(() => document.querySelector('#layLowBtn')?.click()); await wait(800);
    await E(() => { const b = [...document.querySelectorAll('#slip footer button, #slip .body button')].find(b => !b.disabled && b.classList.contains('primary')); if (b) b.click() }); await wait(1200);
    await closeAll();
    return 'kts-home';
  }
  if (gi.loan && gi.money > gi.loan * 2.5 + 20000) { await E(() => document.querySelector('#aLoan').click()); await wait(600); const i = await info2(); const b = i && i.btns.find(b => /BETAL TILBAKE/i.test(b.t) && !b.dis); if (b) { await clickIdx(b.i); return 'repaid' } await closeAll(); }
  const inv = await autoInvest(); if (inv) return inv;
  if (gi.rank >= 5 && !gi.imp && globalThis.COAST !== false) {
    const g = Object.entries(gi.inv).find(([k, v]) => v > 0);
    if (g && !STATE.mv[g[0]]) { STATE.mv[g[0]] = 1; return await stashMove(g[0], 'stash') }
    await E(() => document.querySelector('#aBuy').click()); return 'coast';
  }
  if (gi.heat >= (globalThis.LAYLOW_AT ?? 50) && gi.money > gi.waitCost * 7 * 6) { await E(() => document.querySelector('#layLowBtn').click()); await wait(600); await E(() => document.querySelector('#slip [data-w="7"]')?.click()); return 'laylow' }
  const s2 = await E(() => ({ sv: S.stash ? dlStashVal() : 0, dcap: S.dist ? dealerCap() : 0, stash: { ...(S.stash || {}) } }));
  if (gi.own && s2.sv > 1.5 * s2.dcap) { const c = Object.entries(s2.stash).filter(([k, v]) => v > 0).sort((a, b) => b[1] * gi.gp[b[0]] - a[1] * gi.gp[a[0]])[0]; if (c && c[1] * gi.gp[c[0]] > .3 * s2.dcap) return await stashMove(c[0], 'case') }
  if (gi.own && gi.day - STATE.gaveAt > 3) { STATE.gaveAt = gi.day; const r = await giveGoods(gi); if (r) return r }
  const v = invValue(gi), cid = route(gi);
  const canBuy = gi.money - reserveOf(gi) >= Math.max(1500, 4 * COSTS[cid]);
  if ((v > Math.max(3000, .3 * STATE.lastBuyVal) || (!canBuy && v > 0)) && STATE.noSellDay !== gi.day) { await E(() => document.querySelector('#aSell').click()); return 'sell' }
  if (!canBuy && gi.money < COSTS[cid] + 200) {
    // Blakk: prøv å hente varer fra stash først, ellers vent 1 gratis dag så selgere/produksjon gir kontanter
    const stItem = Object.entries(s2.stash || {}).filter(([, q]) => q > 0).sort((a, b) => b[1] * gi.gp[b[0]] - a[1] * gi.gp[a[0]])[0];
    if (stItem) return await stashMove(stItem[0], 'case');
    if (await E(() => !!document.querySelector('#layLowBtn'))) {
      await E(() => document.querySelector('#layLowBtn').click()); await wait(600);
      const ok = await E(() => { const b = document.querySelector('#slip [data-w="1"]'); if (b && !b.disabled) { b.click(); return true } return false });
      if (ok) return 'wait-broke';
      await closeAll();
    }
    return 'STUCK';
  }
  await E(() => document.querySelector('#aBuy').click()); return 'buy';
}

// ---- modal decisions ----
globalThis.FIG = [ // [regex on title+body, choice text regex]
  [/JERMUND KAPPELEM/i, /BETAL JERMUND|^Betal/i], [/KAPPELEM KOMMER/i, /SELG TIL HAM/i], [/RØMLINGEN/i, /GI HAM KR/i], [/KUNSTTYVEN/i, /SI NEI/i],
  [/MC-KRIGEN/i, /HOLD DEG UNNA/i], [/TOMATER FRA SPANIA/i, /IKKE DENNE/i], [/HAN SA INGENTING/i, /BETAL FOR DEN BESTE/i], [/KNESKÅLEN/i, /ETTERGI/i],
  [/Journalisten har bilder/i, /Kjøp bildene/i], [/Valgkampen/i, /Støtt|Gi |Ja/i],
];
globalThis.BTN = [ // [regex, button text regex or fn]
  [/TOLLKONTROLL|SALG FULLFØRT|NY RANG|GRATULERER/i, null, 'primary'],
  [/NORGESLISTA!|SPILLERKORT/i, /SENERE/i], [/NYTT I HOVEDKVARTERET/i, /SENERE/i], [/SALGET DENNE MÅNEDEN/i, /LA SELGERNE/i],
  [/NOKDA/i, /KJØP DEN/i], [/SPANER SVENDSEN/i, /VIS HAM VEIEN/i], [/GULLMEDALJEN/i, /LUKTER JUKS/i],
  [/VIDEOSJAPPA TIL ARVID/i, /KJØP SJAPPA|NEI/i], [/SPESIALOPPDRAG/i, /NEI TAKK|DET VAR FISK/i], [/BERGEN-BLANDING/i, /KJØR, ALI/i], [/HUSLEIA TIL ALI/i, /BETAL DEN DOBLE/i],
  [/NØKKELEN ER DIN|VILLAEN/i, /SENERE/i], [/Helikopteret står på taket/i, /Bli og ta/i], [/sharkslip|NOTATBOKA/i, /TA LÅNET/i], [/LÅNEHAIEN \/ PERSONSØKEREN/i, /GÅ TIL LÅNEHAIEN/i],
  [/TEKST-TV/i, /^Videre$/i],
  // Olsens svinegård: pølsa koster ingen dager eller penger; «Takk, jeg er mett» er trygt, deretter OK på regelkortet
  [/SVINEGÅRDEN/i, /^(TAKK, JEG ER METT|SPIS DEN|OK)$/i],
];
async function handle(inf) {
  const text = inf.title + ' || ' + inf.body;
  // husregel 4: «TO SPILL, ÉN SPILLER» → velg aldri, stopp boten (eieren spiller kanskje på en annen enhet)
  if (/TO SPILL, ÉN SPILLER|TWO GAMES, ONE PLAYER/i.test(text)) { console.log('TO SPILL, ÉN SPILLER – stopper uten å velge'); if (typeof process !== 'undefined' && process.exit) process.exit(5); return 'decide' }
  // year 2000 window: go home (keep the Imperiet slot untouched)
  if (/y2kslip/.test(inf.cls)) { const b = inf.btns.find(b => !b.primary && !b.dis) ; await clickIdx(b ? b.i : 0); return 'y2k-home ' + (b && b.t) }
  // special interactive slips
  const sp = await E(() => { const s = document.querySelector('#slip');
    for (const id of ['#acNext', '#fNext', '#kpNext']) { const b = s.querySelector(id); if (b) { b.click(); return 'next' + id } }
    const plea = s.querySelector('.choice[data-v="plea"]:not([disabled])'); if (plea) { plea.click(); return 'trial-plea' }
    if (/gfrival/.test(s.className)) { const b = s.querySelector('.choice[data-v="buy"]:not([disabled])'); if (b) { b.click(); return 'swe-buy' } }
    return null });
  if (sp) return sp;
  if (/copslip/.test(inf.cls) && await E(() => !!document.querySelector('#slip .opt[data-o]'))) {
    // advokat → kausjon → soning, det første som er mulig. Ingen bestikkelse (den sto på kr 100 og ga evig løkke når pengene ikke rakk).
    const o = await E(() => { for (const k of ['law', 'bail', 'jail']) { const b = document.querySelector(`#slip .opt[data-o="${k}"]`); if (!b || b.disabled || b.classList.contains('off')) continue; if (k === 'bail') { const amt = +(b.querySelector('.num')?.textContent || '').replace(/\D/g, ''); if (!(S.money >= amt)) continue } b.click(); return k } const back = document.querySelector('#slip #brBack'); if (back) back.click(); return null });
    return 'arrest ' + (o || '?');
  }
  if (/bmslip/.test(inf.cls) && await E(() => !!document.querySelector('#slip .body button[data-v="pay"]'))) {
    const gi = await gameInfo(); const amt = +((inf.body.match(/De krever\s*KR\s*([\d\s]+)/i) || [])[1] || '0').replace(/\D/g, '');
    const illegal = Object.entries(gi.inv).filter(([k, v]) => v > 0 && !['spr', 'tob'].includes(k)).reduce((a, [k, v]) => a + v * gi.gp[k], 0);
    const exp = /Bocco/i.test(inf.body) ? .65 * (invValue(gi) + 5000) : /Loco/i.test(inf.body) ? .65 * invValue(gi) * .5 : .65 * (illegal + 7500);
    const c = (exp < amt || gi.money < amt) ? 'ignore' : 'pay'; await E((c) => document.querySelector(`#slip .body button[data-v="${c}"]`).click(), c); return 'blackmail ' + c;
  }
  // Tjenester (favslip):
  // - «En bønn til Gudfaren» (favorScene): «Hjelp» gir tjenestekort i S.favP (Enke, Bakermester Bøe, Kioskeier, Treneren);
  //   «Krev noe tilbake» gir ingen tjeneste. Velg Hjelp når mulig, ellers Krev noe tilbake (aldri Avslå).
  // - Imperiet-tjenester (Journalisten / Politikeren): klikk primary («Stopp saken» / «Ring ham»).
  if (/favslip/.test(inf.cls)) {
    const en0 = inf.btns.filter(b => !b.dis);
    const helpB = en0.find(b => /^Hjelp\b|^Help\b/i.test(b.t));
    const demB = en0.find(b => /Krev noe tilbake|Demand something back/i.test(b.t));
    const useB = en0.find(b => /Stopp saken|Ring ham|Stop the story|Call him/i.test(b.t));
    const pick = useB || helpB || demB || en0.find(b => b.primary) || en0[0];
    if (pick) { await clickIdx(pick.i); return 'fav ' + pick.t.slice(0, 28) }
  }
  // Innkalling av tjeneste (tjslip med pay/thank/press): betal når råd (0 % lekkasje), ellers takk, så bekreft
  if (/tjslip/.test(inf.cls) && await E(() => !!document.querySelector('#slip [data-ch]'))) {
    const ch = await E(() => {
      const p = document.querySelector('#slip [data-ch="pay"]:not([disabled])');
      const tk = document.querySelector('#slip [data-ch="thank"]:not([disabled])');
      const b = p || tk;
      if (b) b.click();
      const ok = document.querySelector('#slip footer button.primary:not([disabled])');
      if (ok) { ok.click(); return b ? b.dataset.ch : 'ok' }
      return null;
    });
    if (ch) return 'fav-call ' + ch;
  }
  // Familiens bestillinger (inkl. Flodhesten Pedro): alltid velg «Avtale»
  if (/fbslip|fbres/.test(inf.cls) || /FAMILIENS BESTILLINGER|Flodhesten Pedro/i.test(text)) {
    const en0 = inf.btns.filter(b => !b.dis);
    const av = en0.find(b => /Avtale|Deal/i.test(b.t)) || en0.find(b => b.primary) || en0[0];
    if (av) { await clickIdx(av.i); return 'fb ' + av.t.slice(0, 28) }
  }
  // Byggesjef Bjarne i Stavanger: alltid gi ham konvolutten
  if (/BYGGESJEF BJARNE|Byggesjefen har et forslag|grævla mykje/i.test(text)) {
    const en0 = inf.btns.filter(b => !b.dis);
    const g = en0.find(b => /Gi ham konvolutten|konvolutt/i.test(b.t));
    if (g) { await clickIdx(g.i); return 'bjarne-konvolutt' }
  }
  // Reiser: bruk alltid fly når reisevalg-modal står oppe
  if (await E(() => !!document.querySelector('#slip .bg2rt[data-v="fly"]:not([disabled]):not(.off), #slip .stvrt[data-v="fly"]:not([disabled]), #slip .ktsrt[data-v="fly"]:not([disabled]), #slip .ngo[data-v="fly"]:not([disabled])'))) {
    const fl = await E(() => { const b = document.querySelector('#slip .bg2rt[data-v="fly"]:not([disabled]):not(.off), #slip .stvrt[data-v="fly"]:not([disabled]), #slip .ktsrt[data-v="fly"]:not([disabled]), #slip .ngo[data-v="fly"]:not([disabled])'); if (b) { b.click(); return b.className } return null });
    if (fl) return 'travel-fly ' + fl;
  }
  if (/bzfight|\bsk2\b/.test(inf.cls) || /VIL HA DEN TILBAKE/i.test(inf.title)) { // sk2 / bzFight: alltid bruk helikopteret (1 gang/mnd), ellers alltid send alt
    if (await E(() => !!document.querySelector('#slip.skshake, #slip .skbig'))) { await wait(400); return 'sk-anim' }
    const d = await E(() => {
      let fz = null;
      for (const k of ['heli', 'alt', 'vapen', 'torp', 'venner']) { const c = document.querySelector(`#slip .fzc[data-fz="${k}"]:not(.off):not([disabled])`); if (c) { c.click(); fz = k; break } }
      const dm = (document.querySelector('#slip .fa-dial b')?.textContent || '').match(/(\d{1,3})\s*%/);
      if (dm) return { p: +dm[1], fz };
      const t = document.querySelector('#slip .body')?.innerText || '';
      const m = t.match(/(\d{1,3})\s*%\s*sjanse/i) || t.match(/VINNE\s*(\d{1,3})\s*%/i);
      const mp = document.querySelector('#slip .skmeter')?.dataset?.p;
      return { p: m ? +m[1] : (mp ? +mp : null), fz };
    });
    const good = d.fz === 'heli' || (d.p != null && d.p >= 50); // slåss alltid når vi er sterkest (med helikopter er vi alltid sterkest)
    const r = await E((g) => { const b = document.querySelector(g ? '#skR' : '#skL'); if (b && !b.disabled) { b.click(); return true } return false }, good);
    if (good && r) await wait(700);
    return 'sk ' + (good ? 'forsvar' : 'gi-fra') + ' (' + (d.fz || 'std') + ' ' + (d.p == null ? '?' : d.p + '%') + ')' + (r ? '' : ' ?');
  }
  if (/fightslip/.test(inf.cls) && await E(() => !!document.querySelector('#slip .choice[data-c]:not([disabled])'))) {
    const d = await E(() => { const t = document.querySelector('#slip .body').innerText; const m = t.match(/SJANSE FOR Å VINNE\s*(\d+)\s*%/i) || t.match(/(\d{1,3})\s*%\s*sjanse/i); const sl = t.match(/Dere\s*(\d+)\s*mot\s*De\s*(\d+)/i) || t.match(/DIN STYRKE\s*(\d+)\s*DERES\s*(\d+)/i); return { p: m ? +m[1] / 100 : null, mine: sl ? +sl[1] : null, opp: sl ? +sl[2] : null } });
    const fight = d.p != null && d.p >= .6 && (d.mine == null || d.opp == null || d.mine >= d.opp); // standoff-dialoger (sveip) har kun prosent; flykt medmindre oddsen er god // There is no «yield» choice: prefer getting away, then paying, then any other enabled choice, and fight only as a last resort.
    const picked = await E((want) => { const cs = [...document.querySelectorAll('#slip .choice[data-c]:not([disabled])')]; const f = cs.find(c => c.dataset.c === 'fight'); const b = want ? (f || cs[0]) : (['flee', 'run', 'hide', 'pay', 'buy'].map(k => cs.find(c => c.dataset.c === k)).find(Boolean) || cs.find(c => c !== f) || f); if (!b) return null; b.click(); return b.dataset.c }, fight); return 'fight ' + (fight ? 'yes' : 'no') + ' (' + picked + ')';
  }
  if (/ANGRIPER/i.test(inf.title) && inf.btns.some(b => !b.dis)) { // bydel angripes: forsvare bare når oddsen er god, ellers gi fra deg bydelen (boten tar den tilbake senere)
    const d = await E(() => { const t = document.querySelector('#slip .body').innerText || ''; const m = t.match(/(?:VINNE\s*(\d{1,3})\s*%|(\d{1,3})\s*%\s*sjanse)/i); const sl = t.match(/Din slagkraft\s*(\d+)[\s\S]{0,40}?VS[\s\S]{0,40}?(\d+)/i) || t.match(/DIN STYRKE\s*(\d+)[\s\S]{0,200}?FORSVARET\s*(\d+)/i); return { p: m ? +(m[1] || m[2]) : null, mine: sl ? +sl[1] : null, opp: sl ? +sl[2] : null } });
    const good = d.p != null ? d.p >= 60 : (d.mine != null && d.opp != null ? d.mine >= d.opp : false);
    const b = inf.btns.find(b => (good ? /FORSVAR|SLÅSS/i : /GI FRA|STIKK/i).test(b.t) && !b.dis) || inf.btns.find(b => !b.dis && !b.primary);
    if (b) { await clickIdx(b.i); return 'turf ' + (good ? 'forsvar' : 'gi-fra') } }
  if (/fmslip/.test(inf.cls)) { const c = await E(() => { const cs = [...document.querySelectorAll('#slip .body .choice:not([disabled])')]; if (!cs.length) return null; const a = cs.find(c => /ALIS RÅD/i.test(c.innerText)) || cs.find(c => c.classList.contains('primary')) || cs[0]; a.click(); return 'fm' }); if (c) return c }
  // figure choices by rule
  for (const [re, ch] of FIG) if (re.test(text)) { const c = await E((src) => { const re = new RegExp(src, 'i'); const cs = [...document.querySelectorAll('#slip .body .choice:not([disabled]), #slip .scnchoices.on [data-c], #slip .body button')].filter(b => b.offsetParent); const c = cs.find(c => re.test(c.innerText.trim())); if (c) { c.click(); return c.innerText.split('\n')[0] } return null }, ch.source); if (c) return 'fig ' + c }
  if (inf.scn) { if (!inf.choicesOn) return 'scn ' + await scnStep(); }
  const en = inf.btns.filter(b => !b.dis);
  for (const [re, bre, mode] of BTN) if (re.test(text)) { const b = mode === 'primary' ? en.find(b => b.primary) : en.find(b => bre.test(b.t)); if (b) { await clickIdx(b.i); return 'btn ' + b.t } }
  { const b = en.find(b => /TA OPPDRAGET/i.test(b.t)); if (b) { await clickIdx(b.i); return 'job' } }
  { const b = en.find(b => /^LÅN HAM KR 20/i.test(b.t)); if (b) { await clickIdx(b.i); return 'tore' } }
  if (/TAXI-TORE/.test(inf.title)) { const bet = en.filter(b => /^SPILL PÅ/i.test(b.t)); if (bet.length) { await clickIdx(bet[bet.length - 1].i); return 'bet' } }
  if (en.length === 1 && !en[0].danger) { await clickIdx(en[0].i); return null }
  if (!en.length) {
    const c = await E(() => { const b = [...document.querySelectorAll('#slip .body button')].find(b => b.offsetParent && !b.disabled && /^(VIDERE|OK|NESTE|LUKK|FORTSETT|JEG ER KLAR)$/i.test(b.innerText.trim())); if (b) { b.click(); return b.innerText.trim() } return null });
    if (c) return null;
    if (inf.bodyBtns.some(t => /^HOPP OVER$/i.test(t))) { await E(() => [...document.querySelectorAll('#slip .body button')].find(b => /^HOPP OVER$/i.test(b.innerText.trim()))?.click()); return null }
    if (await E(() => !!document.querySelector('#cNext'))) { await E(() => { document.querySelector('#cSkip')?.click(); const b = document.querySelector('#cNext'); if (!b.disabled) b.click() }); return null }
  }
  return 'decide';
}
async function fallback(inf) {
  const en = inf.btns.filter(b => !b.dis && !b.danger);
  const amt = t => { const m = t.match(/KR\s*([\d\s]+)/i); return m ? +m[1].replace(/\D/g, '') : 0 };
  if (en.length) {
    // Buttons such as «GJENGEN» open another menu instead of answering; picking them loops forever.
    const NAV = /^(GJENGEN|GJENG|SE GJENGEN|ÅPNE GJENGEN|KARTET|HOVEDKVARTERET)$/i;
    let pool = en.filter(b => !NAV.test(b.t)); if (!pool.length) pool = en;
    // Same dialog and same pick again and again: rotate through the other buttons.
    const key = inf.title + '|' + inf.btns.map(b => b.t).join('/');
    const R = STATE.fbRep = STATE.fbRep && STATE.fbRep.key === key ? STATE.fbRep : { key, n: 0 };
    R.n++;
    const pay = pool.find(b => /^(BETAL|LÅN HAM|KJØP|SPONS|HJELP)/i.test(b.t) && amt(b.t) <= 2000000);
    let b = pay || pool.find(b => !b.primary) || pool[0];
    if (R.n > 3) b = pool[(pool.indexOf(b) + Math.floor((R.n - 1) / 3)) % pool.length];
    if (R.n > 3 * pool.length + 3) { await closeAll(); R.n = 0; return 'fb-close ' + inf.title }
    await clickIdx(b.i); return 'fb ' + b.t
  }
  const c = await E(() => { const cs = [...document.querySelectorAll('#slip .body .choice:not([disabled]), #slip .scnchoices.on [data-c]')].filter(b => b.offsetParent); const bs = cs.length ? cs : [...document.querySelectorAll('#slip .body button')].filter(b => b.offsetParent && !b.disabled && b.innerText.trim().length > 3); if (!bs.length) return null;
    const s = bs.find(c => /IKKE|NEI|LA (HAM|ALI|DEM)|HOLD DEG|AVSLÅ|AVVIS|ETTERGI/i.test(c.innerText)) || bs.find(c => c.classList.contains('primary')) || bs[bs.length - 1]; s.click(); return s.innerText.trim().replace(/\n/g, ' ').slice(0, 50) });
  return c ? 'fb-body ' + c : null;
}
globalThis.run = async (maxSteps, stop) => {
  const out = []; let same = { t: null, n: 0 };
  for (let k = 0; k < maxSteps; k++) {
    try {
      if (await E(() => !S || S.over)) return { stop: 'over', out };
      if (stop && await stop()) return { stop: 'cond', out };
      const inf = await info2();
      if (!inf) { const a = await mainAction(); out.push(a); if (a === 'STUCK') return { stop: 'stuck', out }; await wait(300); continue }
      const key = inf.title + inf.body.slice(0, 80); if (same.t === key) same.n++; else same = { t: key, n: 0 };
      if (/HVOR VIL DU KJØPE/i.test(inf.title)) { const gi = await gameInfo(); const cid = route(gi);
        await E((cid) => { document.querySelector('#mapTipOk')?.click(); document.querySelector(`#slip .countrylist button[data-id="${cid}"]`)?.click() }, cid); await wait(300);
        await E(() => [...document.querySelectorAll('#slip button')].find(b => /REIS HIT/i.test(b.innerText))?.click()); out.push('go ' + cid); await wait(400); continue }
      if (/KJØP I /i.test(inf.title) && await E(() => !!document.querySelector('#buyOk'))) { out.push(await buyDialogAct()); await wait(400); continue }
      if (/HVEM BÆRER/i.test(inf.title)) { out.push(await muleAct()); await wait(300); continue }
      if (/SELG I NORGE/i.test(inf.title) && await E(() => !!document.querySelector('#sellOk'))) { out.push(await sellAct()); await wait(400); continue }
      // K-Town-handelsscener (Markens/Havna, des. 2026): boten kjører dem ikke — lukk, ellers spinner løkka
      if (/ktsslip/.test(inf.cls) && await E(() => !!document.querySelector('#slip .ktswant, #slip #ktsBuy'))) { await E(() => { const x = document.querySelector('#slip .slipx') || [...document.querySelectorAll('#slip .sbtn')].find(b => /CLOSE|LUKK/i.test(b.innerText)); if (x) x.click() }); out.push('kts-close'); await wait(400); continue }
      let h = await handle(inf);
      if (h === 'decide') { if (same.n < 15 && inf.btns.length && inf.btns.every(b => b.dis)) { await wait(800); continue } h = await fallback(inf); if (!h) { if (same.n > 40) return { stop: 'decide', inf, out }; await wait(500); continue } LOG.push([inf.title.slice(0, 60), h]) }
      if (h) out.push(h);
      await wait(150);
    } catch (e) { out.push('ERR ' + String(e.message).slice(0, 60)); await wait(1500) }
  }
  return { stop: 'steps', out };
};
globalThis.startFig = async (name, fig, fam = 'BAK') => {
  let i = await info2();
  if (!(i && /SLEKTEN/.test(i.title))) {
    await closeAll();
    if (!(await E(() => !document.querySelector('#title').hidden))) { await E(() => document.querySelector('#newBtn')?.click()); await wait(900); i = await info2(); if (i && i.btns.length === 2) await clickIdx(1); await wait(1200) }
    await E(() => document.querySelector('#tStart').click()); await wait(1500);
    i = await info2(); if (i && i.btns.length === 2 && /nytt spill|starte et nytt/i.test(i.title)) { await clickIdx(1); await wait(1500) }
  }
  /* NY FLYT (2026): intro-historier (#hkff, #hkst, gatenavn) klikkes gjennom til spillet står */
  for (let k = 0; k < 60; k++) {
    const up = await E(() => {
      if (document.querySelector('#slip.dyslip')) return 'dy-vindu'; // slektsvinduet tar hånden under (navn + arv + START)
      const sk = document.querySelector('#hkff .hkskip, #hkst .hkskip');
      if (sk) { sk.click(); return 'hopp over intro' }
      const gn = document.querySelector('#gnIn');
      if (gn) { gn.value = name || gn.value || 'Kas-Gjest'; gn.dispatchEvent(new Event('input', { bubbles: true })); { const go = [...document.querySelectorAll('#slip footer button,#slip .body button')].find(b => !b.disabled && b.offsetParent); if (go) { go.click(); return 'gatenavn: ok (' + gn.value + ')' } } }
      const v = document.querySelector('#veil');
      if (v && !v.hidden) {
        const b = [...document.querySelectorAll('#slip footer button,#slip .body button')].filter(b => !b.disabled && b.offsetParent && !/gi opp/i.test(b.innerText || ''));
        const x = b.find(b => b.classList.contains('primary')) || b[b.length - 1];
        if (x) { x.click(); return 'klikk:' + (x.innerText || '').trim().slice(0, 24) }
      }
      if (typeof S !== 'undefined' && S && !document.querySelector('#title').hidden) return 'startet';
      return null;
    });
    if (up === 'startet' || up === 'dy-vindu') break;
    if (up) { const L = globalThis.EX_SAY || globalThis.print; L && L('intro: ' + up); }
    await wait(1000);
  }
  /* NY FLYT (2026): tStart starter vanlig spill uten slektsvindu — S.name er nick */
  if (await E(() => !document.querySelector('#dyNick') && typeof S !== 'undefined' && S && S.name)) {
    Object.assign(STATE, { waits: 0, lastBuyVal: 0, gaveAt: -99, invDay: -99, mv: {} });
    return { pre: null, famSet: 'plain', figSet: null, dyn: await E(() => S ? { nick: S.name, fam: (S.dyn && S.dyn.fam) || 'BAK', fig: null, money: Math.round(S.money) } : null) };
  }
  const famSet = await E((fam) => {
    const s = document.querySelector('#dyFam');
    if (!s) return 'no-select';
    const has = [...s.options].some(o => o.value === fam);
    if (has) { s.value = fam; s.dispatchEvent(new Event('change', { bubbles: true })); return 'pick'; }
    s.value = '__ny'; s.dispatchEvent(new Event('change', { bubbles: true }));
    const i = document.querySelector('#dyFamNew');
    if (!i) return 'no-new';
    i.hidden = false; i.value = fam; i.dispatchEvent(new Event('input', { bubbles: true }));
    return 'new';
  }, fam);
  await wait(800);
  const figSet = await E((f) => {
    const slots = [...document.querySelectorAll('#dyGrid [data-f]')];
    const want = slots.find(s => s.dataset.f === String(f) && !s.classList.contains('tk'));
    const open = want || slots.find(s => !s.classList.contains('tk'));
    if (!open) return null;
    open.click();
    return +open.dataset.f;
  }, fig);
  await wait(400);
  await E(() => { const b = document.querySelector('#slip [data-a="blessing"]'); if (b && !b.disabled) b.click(); }); await wait(300);
  // Navnet kan avvises (opptatt av annen spiller / duplikat i slekta / for kort) — prøv varianter til noe slår til
  let pre = null, dynOk = false;
  for (let forsok = 0; forsok < 6; forsok++) {
    const nm = forsok ? `${name}${forsok + 1}`.slice(0, 12) : name;
    await tab.fill('#dyNick', ''); await tab.type('#dyNick', nm); await wait(400);
    pre = await E(() => document.querySelector('#slip .body').innerText.match(/GREN NR\.[^\n]*\n[^\n]*/)?.[0]);
    await E(() => document.querySelector('#dyOk').click());
    for (let k = 0; k < 8; k++) { await wait(1000); if (await E(() => !!(S && S.dyn && S.dyn.nick && document.querySelector('#title').hidden))) { dynOk = true; break } }
    if (dynOk) break;
    const feil = await E(() => (document.querySelector('#dyMsg') || {}).textContent || '');
    if (feil && feil.trim()) print('dyn-navn avvist («' + feil.trim().slice(0, 70) + '») — prøver «' + (forsok ? `${name}${forsok + 1}`.slice(0, 12) : name) + '»');
    if (!(await E(() => !!document.querySelector('#dyOk')))) break; // vinduet lukket på annet vis
  }
  if (!dynOk) await wait(1500);
  Object.assign(STATE, { waits: 0, lastBuyVal: 0, gaveAt: -99, invDay: -99, mv: {} });
  return { pre, famSet, figSet, dyn: await E(() => S && S.dyn ? { nick: S.dyn.nick, fam: S.dyn.fam, fig: S.dyn.fig, money: Math.round(S.money) } : null) };
};
globalThis.branches = () => E(() => { const d = dynStore(); const key = (S && S.dyn && S.dyn.fam) || 'BAK'; const f = d.fams[key]; return f ? Object.values(f.b).map(b => b.n + ':' + b.e) : [] });
print('bot loaded');

globalThis.payTribute = async () => {
  await closeAll(); await E(() => document.querySelector('#aGjeng').click()); await wait(2500);
  await E(() => document.querySelector('#slip [data-tab="k"]')?.click()); await wait(2500);
  if (!(await E(() => !!document.querySelector('#slip #gTGo')))) { await closeAll(); return 'tribute: no form' }
  await E(() => document.querySelector('#slip [data-tp="100"]').click()); await wait(300);
  const amt = await E(() => document.querySelector('#gTA').value);
  await E(() => document.querySelector('#gTGo').click());
  let msg = ''; for (let k = 0; k < 20; k++) { await wait(700); msg = await E(() => document.querySelector('#gTM')?.innerText || ''); if (!/^Du har kr/.test(msg)) break }
  await closeAll(); STATE.tribDone = true; return 'tribute ' + amt + ': ' + msg;
};
const _mainA = mainAction;
globalThis.mainAction = async () => {
  const s = await E(() => ({ r: S.rankIdx, day: S.day, m: S.money, imp: !!S.imp }));
  if (s.r >= 5 && s.day >= 3610 && !s.imp && globalThis.LATE_TRADE !== true) {
    if (s.day >= 3649 && globalThis.TRIBUTE === true && !STATE.tribDone) return await payTribute();
    await E(() => document.querySelector('#layLowBtn').click()); await wait(600);
    const ok = await E(() => { const b = document.querySelector('#slip [data-w="1"]'); if (b && !b.disabled) { b.click(); return true } return false });
    if (!ok) await closeAll();
    return 'wait1';
  }
  return await _mainA();
};
const _startF = startFig; globalThis.startFig = async (...a) => { const r = await _startF(...a); STATE.tribDone = false; return r };
globalThis.REP = globalThis.REP || [];
globalThis.driver = async (ms) => {
  const t0 = Date.now();
  while (Date.now()-t0 < ms) {
    const over = await tab.evaluate(()=>!S || S.over);
    if (over) {
      for (let k=0;k<25;k++){ const i=await info2(); if(!i){ await wait(800); if(!(await info2())) break; continue;} const h=await handle(i); if(h==='decide'){ const f=await fallback(i); if(!f) break; } await wait(700); }
      REP.push('branches '+JSON.stringify(await branches()));
      const nx = (globalThis.QUEUE||[]).shift(); if (!nx) { REP.push('queue empty'); return 'done'; }
      REP.push('start '+JSON.stringify(await startFig(nx[0], nx[1], nx[2]||'BAK')));
      REP.push('fame '+(await tab.evaluate(async()=>(await fameTop(true)).mine)));
    }
    const r = await run(300, null);
    if (r.stop==='decide' || r.stop==='stuck') { REP.push(r.stop+' '+(r.inf?r.inf.title:'')); return r.stop; }
  }
  return 'time';
};
