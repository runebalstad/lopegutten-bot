// Gudfar extras for the main card (load after bot.js). Only the game's own buttons and dialogs.
// - Production: farm, lab and finca bought and upgraded to level 3 (rebuilt when destroyed).
// - Underbosses: both hired, bonus until loyalty 100.
// - Family meeting: Ali's recommended option.
// - Vålerenga: buy the club when cash allows; each match week fix the special and bet the max on it when
//   its odds are above EX_CFG.minOdds.
{
const X = (fn, arg) => tab.evaluate(fn, arg);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const CFG = globalThis.EX_CFG = Object.assign({ minOdds: 20, vifBuyAt: 540e6, vifLastDay: 999999, bonusMin: 2e6, upMult: 3, cashKeep: 200e6, minStake: 1e6 }, globalThis.EX_CFG || {});
globalThis.EXLOG = [];
const log = s => { EXLOG.push(s); if (EXLOG.length > 300) EXLOG.shift(); if (globalThis.EX_SAY) EX_SAY('EX ' + s) };
const ST = globalThis.EXST = { lastFac: -99, lastBoss: -99, lastBet: -99 };
const veilOpen = () => X(() => { const v = document.querySelector('#veil'); return !!(v && !v.hidden) });
async function primaryClose(n = 8) {
  for (let k = 0; k < n; k++) {
    if (!(await veilOpen())) return;
    const c = await X(() => { const b = [...document.querySelectorAll('#slip footer button')].filter(b => !b.disabled); const p = b.find(b => b.classList.contains('primary')) || b.find(b => /LUKK|VIDERE|NESTE|TILBAKE|OK|SENERE/i.test(b.innerText)) || b[0]; if (p) { p.click(); return p.innerText.trim() } return null });
    if (!c) return; await sleep(700);
  }
}

// ---- production ----
async function facStep(s) {
  if (s.rank < 3 || s.day - ST.lastFac < 14) return null;
  ST.lastFac = s.day;
  const plan = await X((mult) => {
    const out = [];
    for (const [id, F] of Object.entries(FACILITIES)) {
      if (S.rankIdx < (F.rank || 0)) continue;
      const f = S.fac && S.fac[id];
      if (!f) { if (S.money > F.price * mult) out.push(['buyfac', id]); continue }
      if (f.dead) { if (S.money > F.price * .6 * mult) out.push(['rebuild', id]); continue }
      const lvl = f.lvl || 1, cost = F.up && F.up[lvl - 1];
      if (cost && S.money > cost * mult) out.push(['upfac', id]);
    }
    return out;
  }, CFG.upMult);
  if (!plan.length) return null;
  const done = [];
  for (const [kind, id] of plan) {
    await closeAll(); await X(() => { setTimeout(() => empireDialog('prod'), 10) }); await sleep(1500);
    const r = await X(([kind, id]) => { const b = document.querySelector(`#slip [data-${kind}="${id}"]`); if (b && !b.disabled && !b.classList.contains('no')) { b.click(); return 'ok' } return 'nobtn' }, [kind, id]);
    await sleep(1500); await primaryClose(); await closeAll();
    done.push(kind + ':' + id + ':' + r);
  }
  log('fac ' + done.join(','));
  return 'fac ' + done.join(',');
}

// ---- underbosses ----
async function bossStep(s) {
  if (s.rank < 5 || s.day - ST.lastBoss < 10) return null;
  ST.lastBoss = s.day;
  const b = await X(() => ({ dist: S.boss && S.boss.dist ? S.boss.dist.loy : null, prod: S.boss && S.boss.prod ? S.boss.prod.loy : null, m: S.money }));
  const need = ['dist', 'prod'].filter(k => b[k] == null || b[k] < 100);
  const vNeed = await X(() => !!(S.vif && S.vif.own && (!(S.vif.mort && !S.vif.sold) || (S.vif.loy | 0) < 100)));
  if ((!need.length && !vNeed) || b.m < CFG.bonusMin) return null;
  const done = [];
  for (const k of need) {
    for (let n = 0; n < 4; n++) {
      const cur = await X(k => S.boss && S.boss[k] ? S.boss[k].loy : null, k);
      if (cur != null && cur >= 100) break;
      if ((await X(() => S.money)) < CFG.bonusMin) break;
      await closeAll(); await X(() => { setTimeout(() => familyDialog(), 10) }); await sleep(1500);
      const sel = cur == null ? `[data-bhire="${k}"]` : `[data-bonus="${k}"]`;
      const r = await X(sel => { const b = document.querySelector('#slip ' + sel); if (b && !b.disabled) { b.click(); return 'ok' } return 'nobtn' }, sel);
      await sleep(1500); await primaryClose(); await closeAll();
      done.push(k + (cur == null ? ':hire' : ':bonus') + ':' + r);
      if (r !== 'ok') break;
    }
  }
  // «Mester» Morten, the club's head (heat rises 15 % slower in the season): hire, then bonus to 100
  for (let n = 0; n < 4; n++) {
    const v = await X(() => S.vif && S.vif.own ? { has: !!(S.vif.mort && !S.vif.sold), loy: S.vif.loy | 0, m: S.money } : null);
    if (!v || (v.has && v.loy >= 100) || v.m < CFG.bonusMin) break;
    await closeAll(); await X(() => { setTimeout(() => familyDialog(), 10) }); await sleep(1500);
    const sel = v.has ? '[data-vbonus="1"]' : '[data-vhire="1"]';
    const r = await X(sel => { const b = document.querySelector('#slip ' + sel); if (b && !b.disabled) { b.click(); return 'ok' } return 'nobtn' }, sel);
    await sleep(1800); await primaryClose(); await closeAll();
    done.push('morten' + (v.has ? ':bonus' : ':hire') + ':' + r);
    if (r !== 'ok') break;
  }
  const a = await X(() => ({ dist: S.boss && S.boss.dist ? S.boss.dist.loy : null, prod: S.boss && S.boss.prod ? S.boss.prod.loy : null, morten: S.vif && S.vif.mort && !S.vif.sold ? S.vif.loy : null }));
  log('boss ' + done.join(',') + ' -> ' + JSON.stringify(a));
  return done.length ? 'boss ' + done.join(',') : null;
}

// ---- Vålerenga ----
async function vifBuy(s) {
  if (s.rank < 5 || s.vif || s.money < CFG.vifBuyAt || s.day > CFG.vifLastDay) return null;
  await closeAll(); await X(() => { setTimeout(() => vifTap(), 10) }); await sleep(1500);
  const r = await X(() => { const b = [...document.querySelectorAll('#slip footer button')].find(b => /KJØP KLUBBEN/i.test(b.innerText)); if (b && !b.disabled) { b.click(); return 'ok' } return 'nobtn' });
  await sleep(2000);
  // newspaper → Neste; Morten (trainer) → Senere
  for (let k = 0; k < 8 && await veilOpen(); k++) {
    const c = await X(() => { const b = [...document.querySelectorAll('#slip footer button')].filter(b => !b.disabled); const x = b.find(b => /SENERE/i.test(b.innerText)) || b.find(b => /NESTE|VIDERE|LUKK|OK/i.test(b.innerText)) || b.find(b => b.classList.contains('primary')) || b[0]; if (x) { x.click(); return x.innerText.trim() } return null });
    if (!c) break; await sleep(900);
  }
  await closeAll();
  const own = await X(() => !!(S.vif && S.vif.own));
  log('vif buy ' + r + ' own=' + own);
  return 'vif-buy ' + r;
}
async function vifBet(s) {
  if (!s.vif || s.day - ST.lastBet < 1 || s.hasBet) return null;
  const m = new Date(s.date).getMonth(); if (m < 2 || m > 10) return null;
  ST.lastBet = s.day;
  // en gevinst koster ~+85 mistenkt uansett innsats, så bare full takst (5 mill) lønner seg: vent til sus < 40,
  // sitt ut 3-4 kampers avklinging i stedet for å fyre kvart-størrelser som låser suspicion høyere
  const sus = await X(() => typeof ulSus === 'function' ? ulSus() : 0);
  if (sus >= (CFG.susMax || 40)) { if (ST.lastSusLog !== s.day) { ST.lastSusLog = s.day; log(`bet skip: Glenn mistror oss (sus ${sus})`) } return null }
  // Glenn cuts his till after a big win (50 000 or 25 % of normal); only bet when he takes at least CFG.minStake
  const mx = await X(() => typeof ulMax === 'function' ? ulMax(true) : 0);
  if (mx < CFG.minStake) { if (ST.lastSkipMx !== s.day) { ST.lastSkipMx = s.day; log(`bet skip: Glenn tar maks kr ${mx}`) } return null }
  await closeAll(); await X(() => { setTimeout(() => ulokkaDialog(), 10) }); await sleep(1500);
  await X(() => document.querySelector('#slip [data-ut="v"]')?.click()); await sleep(1000);
  const spec = await X(() => { const b = document.querySelector('#slip .ulopts button.spec'); if (!b) return null; const o = (b.querySelector('small')?.innerText || '').replace(',', '.').match(/[\d.]+/); return { bt: b.dataset.bt, odds: o ? +o[0] : 0, txt: b.innerText.replace(/\s+/g, ' ').slice(0, 80) } });
  if (!spec || spec.odds < CFG.minOdds) { await closeAll(); if (spec) log(`bet skip ${spec.bt} odds ${spec.odds}`); return null }
  // fix the special first (raises Glenn's cap to 5 mill), then pick the special, the largest stake and place it
  const fix = await X(() => { const b = document.querySelector('#slip .ulfix [data-fx="spec"]'); if (b && !b.disabled) { b.click(); return b.innerText.trim() } return null });
  await sleep(1200);
  if (!(await X(() => !!document.querySelector('#slip .ulopts')))) { await primaryClose(2); await X(() => { setTimeout(() => ulokkaDialog(), 10) }); await sleep(1500); await X(() => document.querySelector('#slip [data-ut="v"]')?.click()); await sleep(1000) }
  const placed = await X(async () => {
    const sp = document.querySelector('#slip .ulopts button.spec'); if (!sp) return 'nospec'; sp.click(); await new Promise(r => setTimeout(r, 500));
    const coins = [...document.querySelectorAll('#slip button.ulcoin')].filter(b => !b.disabled); if (!coins.length) return 'nocoin';
    coins[coins.length - 1].click(); await new Promise(r => setTimeout(r, 500));
    const p = document.querySelector('#slip #ulPlace'); if (!p || p.disabled) return 'noplace';
    const t = p.innerText.trim(); p.click(); return t;
  });
  await sleep(1200); await primaryClose(3); await closeAll();
  const bet = await X(() => S.ulk && S.ulk.bet ? { ...S.ulk.bet } : null);
  log(`bet ${spec.bt} odds ${spec.odds} fix=${fix} -> ${placed} ${JSON.stringify(bet)}`);
  return 'bet ' + spec.bt + ' ' + placed;
}

// ---- helicopter (HQ · Folk): bought once, +40 firepower and a 50 % chance to fly away from a big raid ----
async function heliStep(s) {
  if (s.day - (ST.lastHeli ?? -99) < 15) return null;
  ST.lastHeli = s.day;
  const h = await X(() => typeof HELI === 'undefined' ? null : { own: !!S.heli, can: S.rankIdx >= HELI.rank, price: HELI.price, m: S.money });
  if (!h || h.own || !h.can || h.m < h.price * 3 + 2e6) return null;
  await closeAll(); await X(() => document.querySelector('#aProt')?.click()); await sleep(1200);
  let r = 'nobtn';
  for (const tabId of [null, 'u', 'v', 'k', 'f', 'w']) {
    if (tabId) { const ok = await X(t => { const b = document.querySelector(`#slip [data-tab="${t}"]`); if (b) { b.click(); return true } return false }, tabId); if (!ok) continue; await sleep(800) }
    r = await X(() => { const b = document.querySelector('#slip [data-heli="buy"]'); if (b && !b.disabled) { b.click(); return 'ok' } return 'nobtn' });
    if (r === 'ok') break;
  }
  await sleep(1000); await closeAll();
  const own = await X(() => !!S.heli);
  log(`heli ${r} own=${own} (kr ${h.price})`);
  return own ? 'heli bought' : null;
}

// ---- gear (HQ · Folk/Utstyr): mobile phone from 1993 (−40 % undercover police, −15 % customs risk);
//      a new prepaid card when the police tap it (from 1994) ----
async function hqClick(sel) {
  await closeAll(); await X(() => document.querySelector('#aProt')?.click()); await sleep(1200);
  let r = 'nobtn';
  for (const tabId of [null, 'u', 'v', 'k', 'f', 'w']) {
    if (tabId) { const ok = await X(t => { const b = document.querySelector(`#slip [data-tab="${t}"]`); if (b) { b.click(); return true } return false }, tabId); if (!ok) continue; await sleep(800) }
    r = await X(sel => { const b = document.querySelector('#slip ' + sel); if (b && !b.disabled && !b.classList.contains('no')) { b.click(); return 'ok' } return 'nobtn' }, sel);
    if (r === 'ok') break;
  }
  await sleep(1000); await closeAll();
  return r;
}
// ---- lawyer: Tor Engen Straff (best, kr 1 mill + 15 000 per case) as soon as cash allows ----
async function lawyerStep(s) {
  if (s.day - (ST.lastLaw ?? -99) < 10) return null;
  ST.lastLaw = s.day;
  const l = await X(() => ({ cur: S.lawyer == null ? -1 : S.lawyer, top: LAWYERS.length - 1, price: LAWYERS[LAWYERS.length - 1].price, m: S.money }));
  if (l.cur >= l.top || l.m < l.price * 3 + 500000) return null;
  await closeAll(); await X(() => document.querySelector('#aProt')?.click()); await sleep(900);
  await X(() => document.querySelector('#slip [data-syn="law"]')?.click()); await sleep(900);
  const r = await X(i => { const b = document.querySelector(`#slip [data-hire="${i}"]`); if (b && !b.disabled && !b.classList.contains('no')) { b.click(); return 'ok' } return 'nobtn' }, l.top);
  await sleep(1200); await primaryClose(3); await closeAll();
  const now = await X(() => S.lawyer);
  log(`lawyer ${r} -> ${now === l.top ? 'Tor Engen Straff' : now}`);
  return now === l.top ? 'lawyer Tor Engen Straff' : null;
}
async function phoneStep(s) {
  if (s.day - (ST.lastPhone ?? -99) < 10) return null;
  ST.lastPhone = s.day;
  const p = await X(() => typeof PHONE === 'undefined' ? null : { own: !!S.phone, tap: !!S.tap, can: typeof phoneAvail === 'function' && phoneAvail(), price: PHONE.price, m: S.money });
  if (!p) return null;
  if (p.own && p.tap && p.m > 50000) { const r = await hqClick('[data-sim]'); if (r !== 'ok') ST.lastPhone = s.day + 50; log(`phone new sim ${r} tap=${await X(() => !!S.tap)}`); return 'sim ' + r }
  const rd = await X(() => typeof RADIO === 'undefined' ? null : { own: !!S.radio, can: typeof radioAvail === 'function' && radioAvail(), price: RADIO.price, m: S.money });
  if (rd && !rd.own && rd.can && rd.m > rd.price * 3 + 100000) { const r = await hqClick('[data-radio]'); log(`radio buy ${r} own=${await X(() => !!S.radio)} (kr ${rd.price})`); return 'radio ' + r }
  if (!p.own && p.can && p.m > p.price * 3 + 100000) { const r = await hqClick('[data-phone]'); log(`phone buy ${r} own=${await X(() => !!S.phone)} (kr ${p.price})`); return 'phone ' + r }
  return null;
}

// ---- bydeler: åpne bydelskortet, ta ledige bydeler, og hold alltid 2 av 2 steder + 5 av 5 selgere ----
async function openDist(id) {
  await closeAll();
  await X(id => {
    const p = document.querySelector(`.dzp[data-dz="${id}"]`);
    if (p && p.getClientRects().length && document.querySelector('#veil')?.hidden) p.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    else if (typeof distCard === 'function') setTimeout(() => distCard(id), 10);
  }, id);
  await sleep(600);
  if (!(await X(() => !!document.querySelector('#slip.dzslip')))) {
    await X(id => { if (typeof distCard === 'function') setTimeout(() => distCard(id), 10) }, id);
    await sleep(600);
  }
  return await X(() => !!document.querySelector('#slip.dzslip'));
}
async function atkDist(id) {
  if (!(await openDist(id))) return 'noopen';
  const clicked = await X(() => { const b = document.querySelector('#slip #dzAtk'); if (b && !b.disabled) { b.click(); return true } return false });
  if (!clicked) { await closeAll(); return 'noatk' }
  await sleep(700);
  const go = await X(() => {
    for (const k of ['alt', 'vapen', 'torp', 'venner']) { const c = document.querySelector(`#slip .fzc[data-fz="${k}"]:not(.off)`); if (c) { c.click(); break } }
    const dm = (document.querySelector('#slip .fa-dial b')?.textContent || '').match(/(\d{1,3})\s*%/);
    const p = dm ? +dm[1] : (+(document.querySelector('#slip .skmeter')?.dataset?.p || 0));
    if (p < 50) { document.querySelector('#slip .fzx, #slip #skL')?.click(); return 'low:' + p } // «det kan gå begge veier» godtas, ren håp gjør ikke
    const r = document.querySelector('#slip #skR');
    if (r && !r.disabled) { r.click(); return 'fight:' + p }
    return 'noskR';
  });
  if (go.startsWith('fight:')) {
    for (let k = 0; k < 12; k++) {
      await sleep(350);
      if (await X(() => { const n = document.querySelector('#slip #fNext'); if (n && !n.disabled) { n.click(); return true } return false })) break;
    }
    await sleep(500);
  }
  await primaryClose(2); await closeAll();
  const won = await X(id => !!(S.dist && S.dist[id]), id);
  if (won) ST.lastSpots = -99;
  return go + (won ? ':won' : ':no');
}
async function spotsStep(s) {
  if (s.rank < 2 || ST.lastSpots === s.day) return null;
  ST.lastSpots = s.day;
  const plan = await X(() => {
    if (!S || !S.dist || typeof distMax !== 'function') return [];
    const out = [];
    for (const D of (typeof DISTRICTS !== 'undefined' ? DISTRICTS : [])) {
      const id = D.id, d = S.dist[id];
      if (!d) continue;
      const perm = typeof DIST_PERM === 'function' && DIST_PERM(id);
      const spots = (!perm && typeof DZ_SPOTS !== 'undefined' && DZ_SPOTS[id]) || [];
      const led = typeof dzSpLed === 'function' ? dzSpLed(id) : null;
      const wantSpots = spots.filter(P => {
        if (d.sp && d.sp[P.id]) return false;
        const pr = typeof dzSpPrice === 'function' ? dzSpPrice(D, P) : P.price;
        const isLed = !!(led && led.id === P.id);
        const minCash = S.rankIdx >= 5 || S.money >= 3e6 ? pr + 100000 : isLed ? pr + 80000 : pr * 2 + 150000;
        return S.money >= minCash;
      }).map(P => P.id);
      const mx = distMax(id);
      const wantDealers = (d.dealers || 0) < mx && S.money >= 60000;
      if (wantSpots.length || wantDealers) out.push({ id, name: D.name, wantSpots });
    }
    return out;
  });
  if (!plan.length) return null;
  const done = [];
  for (const it of plan) {
    if (!(await openDist(it.id))) continue;
    const r = await X(async ({ id, wantSpots }) => {
      const w = ms => new Promise(r => setTimeout(r, ms));
      const D = DISTRICTS.find(x => x.id === id);
      const bought = [];
      for (const sid of wantSpots) {
        const P = (typeof DZ_SPOTS !== 'undefined' && DZ_SPOTS[id] || []).find(x => x.id === sid);
        const pr = P && typeof dzSpPrice === 'function' ? dzSpPrice(D, P) : (P ? P.price : 0);
        if (S.money < pr + 50000) continue;
        const b = document.querySelector(`#slip [data-spot="${sid}"]`);
        if (b && !b.disabled) { b.click(); bought.push(sid); await w(200) }
      }
      let added = 0;
      for (let k = 0; k < 6; k++) {
        if (S.money < 50000) break;
        const plus = document.querySelector('#slip .dzsell [data-n="1"]');
        if (!plus || plus.disabled) break;
        plus.click(); added++; await w(120);
      }
      const d = S.dist && S.dist[id];
      const spN = typeof dzSpN === 'function' ? dzSpN(id) : 0;
      const mx = typeof distMax === 'function' ? distMax(id) : 3;
      const perm = typeof DIST_PERM === 'function' && DIST_PERM(id);
      return d ? { bought, added, dealers: d.dealers, mx, spN, perm } : null;
    }, it);
    await sleep(300); await primaryClose(2); await closeAll();
    if (r && (r.bought.length || r.added)) {
      done.push(`${it.name}:${r.bought.length ? '+' + r.bought.join('+') + ' ' : ''}${r.dealers}/${r.mx}${r.perm ? ' (fast)' : ` (${r.spN}/2 steder)`}`);
    }
  }
  if (!done.length) return null;
  log('bydeler ' + done.join(', '));
  return 'spots ' + done.join(', ');
}

// ---- lever til gateselgerne: hold selgerne alltid fulle (de selger passivt hver måned, uten risiko) ----
// ---- Villaen: fyll alle itemer når kassen tillater det (makt + prestasjoner) ----
async function villaStep(s) {
  if (ST.lastVilla === s.day) return null;
  ST.lastVilla = s.day;
  const r = await X(() => {
    try {
      if (typeof VL_ALL === 'undefined' || !S || S.over || S.wk) return null;
      const V = S.villa || (S.villa = { own: {}, wall: {}, floor: {}, since: S.day, key: 0, trSeen: 0 });
      const GULV = 40000000; // aldri under 40 mill kontant — banken tar resten over tid
      const mangler = VL_ALL.filter(x => !V.own[x.id] && !(x.id === 'saten' && !V.own.vannseng)).sort((a, b) => a.p - b.p);
      const kjopt = [];
      for (const x of mangler) {
        if (S.money - x.p < GULV) break;
        S.money -= x.p;
        if (S.acc) S.acc.otherOut = (S.acc.otherOut || 0) + x.p;
        V.own[x.id] = S.day;
        kjopt.push(x.id);
      }
      if (kjopt.length) { try { achCheck() } catch (_) {} try { render() } catch (_) {} }
      return { kjopt: kjopt.length, igjen: mangler.length - kjopt.length, verdi: VL_ALL.filter(x => V.own[x.id]).reduce((c, x) => c + x.p, 0) };
    } catch (e) { return { err: String(e).slice(0, 60) } }
  });
  if (!r || r.err) { if (r && r.err) say('EX VILLA feil ' + r.err); return null }
  if (r.kjopt) say(`EX VILLA kjøpte ${r.kjopt} · mangler ${r.igjen} · villa-verdi ${r.verdi}`);
  else if (!r.igjen && !ST.villaFull) { ST.villaFull = 1; say('EX VILLA er FULLT opp — alle ' + 'itemer på plass ✓') }
  return r.kjopt ? 'villa' : null;
}

async function leverStep(s) {
  if (ST.lastLever === s.day) return null;
  ST.lastLever = s.day;
  const r = await X(() => {
    if (!S || !S.stash || !S.inv || typeof GOODS === 'undefined' || !GOODS[0] || !GOODS[0].price) return null;
    // måneds-gjennomtrekk = Σ (selgere × bydens tak) på eide bydeler; mål = to måneder i buret
    let cap = 0;
    for (const D of DISTRICTS) { const d = S.dist && S.dist[D.id]; if (d) cap += (d.dealers || 0) * (D.cap || 0); }
    const target = Math.round(cap * 2);
    const q = g => S.stash[g.id] || 0;
    const stashV = GOODS.reduce((t, g) => t + q(g) * g.price, 0);
    if (!target) return { skip: 'ingen bydeler – ingenting å selge for selgerne' };
    if (stashV >= target) return { skip: `selgerne har ${Math.round(stashV / 1e6)}M (mål ${Math.round(target / 1e6)}M) – fullt` };
    const floor = 8e6; // behold minst dette i kofferten til handel (pengemaskinen)
    let invV = GOODS.reduce((t, g) => t + (S.inv[g.id] || 0) * g.price, 0);
    let need = target - stashV, moved = 0;
    for (const g of [...GOODS].sort((a, b) => a.price - b.price)) { // billigst først – sparer handelsbufferen
      const has = S.inv[g.id] || 0;
      if (!has || need <= 0) continue;
      const w = has * g.price;
      if (invV - w < floor) continue; // varene flyttes i sin helhet: hopp over dem som bryter grensen
      const take = Math.min(has, Math.ceil(need / g.price));
      S.stash[g.id] = (S.stash[g.id] || 0) + take;
      S.inv[g.id] = has - take;
      invV -= take * g.price; need -= take * g.price; moved += take * g.price;
    }
    if (moved <= 0) return { skip: `leverer ikke (koffert ${Math.round(invV / 1e6)}M må bevares til handel)` };
    try { render() } catch (_) {}
    try { draw() } catch (_) {}
    return { moved, target };
  });
  if (!r) return null;
  if (r.skip) log('LEVER ' + r.skip);
  else log(`LEVER levert varer for ${Math.round(r.moved / 1e6)}M til gateselgerne (mål ${Math.round(r.target / 1e6)}M i buret)`);
  return r.moved > 0 ? `lever +${Math.round(r.moved / 1e6)}M til selgerne` : null;
}

// ---- gang til 2000 makt (10 per slagkraft) og alle seks bydeler (500 hver), som Gudfar.
//      Én fullstyrke-runde per måned (bydel-nedkjøling er 30 dager i spillet): kjøp gear/helikopter
//      først, så angrip de rival-eldte bydelene med ALT (helikopter + våpen + torp + venner).
async function gangStep(s) {
  if (s.rank < 5 || s.day - (ST.lastGang ?? -99) < 30) return null;
  ST.lastGang = s.day;
  const g = await X(() => ({
    slag: slag(), m: S.money,
    free: DISTRICTS.filter(d => !(S.dist || {})[d.id] && (typeof canAttack !== 'function' || (canAttack(d.id) && !atkCooling(d.id))) && (typeof winP !== 'function' || winP(slag(), rivalStr(d.id) || 20) >= 0.5)).map(d => d.id),
  }));
  const out = [];
  if (g.slag < 200 && g.m > 3e6) {
    await closeAll(); await X(() => document.querySelector('#aProt')?.click()); await sleep(900);
    for (const sel of ['[data-cfill="f"]', '[data-cfill="t"]', '[data-cfill="g"]', '[data-cfill="r"]', '[data-cfill="s"]', '[data-hire="l"]']) {
      out.push(await hqBuy(sel));
      if (!(await X(() => !!document.querySelector('#slip [data-tab="k"]')))) { await closeAll(); await X(() => document.querySelector('#aProt')?.click()); await sleep(900) }
    }
    await X(() => document.querySelector('#slip [data-tab="v"]')?.click()); await sleep(700);
    out.push('w:' + await X(() => { const b = [...document.querySelectorAll('#slip [data-wfill="tg"]')].filter(b => !b.disabled).pop(); if (b) { b.click(); return b.dataset.n } return 0 }));
    await sleep(900); await closeAll();
  }
  for (const id of g.free.slice(0, 2)) if ((await X(() => S.money)) > 5e6) out.push(id + ':' + await atkDist(id));
  if (!out.length) return null;
  const a = await X(() => ({ slag: slag(), dist: Object.keys(S.dist || {}).length, makt: makt() }));
  log('gang ' + out.join(',') + ' -> ' + JSON.stringify(a));
  return 'gang-push';
}

// ---- optional (CFG.vifGamble): one bold roulette run at Byens kasinoer to afford Vålerenga early ----
async function vifGambleStep(s) {
  if (!CFG.vifGamble || s.rank < 5 || s.vif || ST.vifGambled || s.day > (CFG.vifGambleBy || 2557)) return null;
  if (typeof BOT_SR_GAMBLE !== 'function') return null;
  const m = await X(() => S.money);
  if (m < (CFG.vifGambleMin || 100e6) || m >= CFG.vifBuyAt) return null;
  ST.vifGambled = true;
  const target = CFG.vifBuyAt + 20e6;
  log(`vif gamble from kr ${Math.round(m)} to ${target}`);
  const after = await BOT_SR_GAMBLE(target);
  log(`vif gamble result kr ${Math.round(after)}`);
  return 'vif-gamble ' + Math.round(after);
}

// ---- Swiss bank: open it, keep only working cash on hand, and pull it all out when Vålerenga is affordable ----
// ---- STATSKASSA (slekta-kasinoet): ta ut pumpet kasse som kontanter (spillets egen Ta ut-knapp,
// server-riktig kasPost('take')), og sett tilbake nivå-minimumet så kasinoet forblir åpent for gjestene.
async function kasTakeStep(s) {
  if (s.rank < 3 || s.day - (ST.lastKasTake || -9) < 2) return null;
  const k = await X(() => {
    if (!S.kas || !S.kas.lvl) return null;
    const L = (typeof KAS_LV !== 'undefined' && KAS_LV[S.kas.lvl]) || null;
    return { kasse: Math.round(S.kas.kasse || 0), min: L ? Math.round(L.min) : 5e7, live: typeof kasLive === 'function' ? !!kasLive() : false, money: Math.round(S.money || 0) };
  });
  if (!k || !k.live) return null;
  const wantTake = k.kasse >= 1.2e8 && k.money >= 5e7;
  const wantOpen = k.kasse < k.min && k.money >= 6.5e7;
  if (!wantTake && !wantOpen) return null;
  ST.lastKasTake = s.day;
  if (wantOpen && k.money < 6.5e7) {
    await closeAll(); await X(() => { setTimeout(() => bankDialog(), 10) }); await sleep(1500);
    await X(() => { const o = document.querySelector('#slip [data-out="1"]'); if (o && !o.disabled) o.click(); });
    await sleep(2500); await closeAll();
  }
  await closeAll(); await X(() => { setTimeout(() => kasDialog(), 10) }); await sleep(2500);
  const res = [];
  if (wantTake) {
    const r = await X(() => { const b = document.querySelector('#slip [data-kout="1"]'); if (b && !b.disabled) { b.click(); return 'ok' } return 'nobtn' });
    res.push('take:' + r); await sleep(3500);
  }
  const d = await X((min) => {
    const btn = [...document.querySelectorAll('#slip [data-kin]')].map(b => ({ b, v: +b.dataset.kin })).filter(x => !x.b.disabled && x.v >= min * 0.9 && x.v <= min * 2.1)[0];
    if (btn) { btn.b.click(); return 'dep:' + btn.v } return 'no-dep';
  }, k.min);
  res.push(d); await sleep(1500); await primaryClose(); await closeAll();
  const a = await X(() => ({ m: Math.round(S.money || 0), kasse: S.kas ? Math.round(S.kas.kasse || 0) : 0 }));
  log('kas ' + res.join(' ') + ' -> hand ' + a.m + ' kasse ' + a.kasse);
  return 'kas ' + res.join(' ');
}

async function bankStep(s) {
  if (s.rank < 4 || s.day - (ST.lastBank ?? -99) < 7) return null;
  ST.lastBank = s.day;
  const b = await X(() => ({ open: !!S.swiss, bal: S.swiss ? S.swiss.bal || 0 : 0, pend: S.swiss ? (S.swiss.pend || []).reduce((a, p) => a + p.a, 0) : 0, m: S.money, own: !!(S.vif && S.vif.own), frozen: !!(S.swiss && (S.swiss.frozen || S.swiss.freeze)) }));
  const wantVif = !b.own && s.rank >= 5 && s.day <= CFG.vifLastDay - 14 && b.bal + b.pend + b.m >= CFG.vifBuyAt / .98;
  let act = null;
  const dep = CFG.deposit === 'afterVif' ? b.own : CFG.deposit !== false;
  if (!b.open) act = dep && b.m > BANKKEEP() + 300000 ? 'open' : null;
  else if (wantVif && b.bal > 0) act = 'out';
  else if (!wantVif && dep && b.m >= 2 * BANKKEEP()) act = 'in';
  else if (dep && b.bal > 1e8 && b.m < 5e7) act = 'out'; // ta ut kapital når kontanten er tom (drift + bydeler)
  if (!act) return null;
  await closeAll(); await X(() => { setTimeout(() => bankDialog(), 10) }); await sleep(1500);
  const r = await X(async ([act, keep]) => {
    const q = s => document.querySelector('#slip ' + s), w = ms => new Promise(r => setTimeout(r, ms));
    if (act === 'open') { const o = q('#bOpen'); if (!o || o.disabled) return 'noopen'; o.click(); await w(600) }
    if (act === 'out') { const o = q('[data-out="1"]'); if (!o || o.disabled) return 'noout'; o.click(); return 'out' }
    let n = 0;
    for (; n < 12; n++) { const f = S.money >= 2 * keep ? '0.5' : S.money >= keep / .75 ? '0.25' : null; if (!f) break; const x = q(`[data-in="${f}"]`); if (!x || x.disabled) break; x.click(); await w(300) }
    return act + ' x' + n;
  }, [act, BANKKEEP()]);
  await sleep(600); await closeAll();
  const a = await X(() => ({ m: Math.round(S.money), bal: S.swiss ? Math.round(S.swiss.bal || 0) : 0 }));
  log(`bank ${r} -> ${JSON.stringify(a)}`);
  return 'bank ' + r;
}
const BANKKEEP = () => CFG.cashKeep;

// ---- Skap 214: ny gjenstand hver dag kl. 18 (ekte tid). Åpne, legg i samlingen, bruk det som hjelper. ----
// Ikke brukt automatisk: pris (bare en prisliste), glenn (spilleautomat), trofeer og boblejakka.
const BX_SKIP = ['pris', 'glenn', 'boble'];
async function skapStep(s) {
  const k = await X(skip => { if (typeof bxReady !== 'function' || !S || !S.bx) return null; const K = S.bx;
    const use = BX_ITEMS.filter(x => (K.inv[x[0]] || 0) > 0 && x[2] !== 'trofe' && !skip.includes(x[0]) && !bxCan(x[0])).map(x => x[0]);
    return { ready: bxReady(), waitU: K.watch && K.watch.d === bxDrop() ? (K.watch.u || 0) : 0, use, n: K.n } }, BX_SKIP);
  if (!k) return null;
  const open = () => X(() => { const b = document.querySelector('#bxBtn') || document.querySelector('#bxBtn2'); if (!b) return false; b.click(); return true });
  if (k.ready && Date.now() >= k.waitU) { if (await open()) { log(`skap open (${k.n}/30)`); await wait(500); return 'skap open' } }
  if (k.use.length && ST.bxDay !== s.day) { ST.bxDay = s.day; if (await open()) { log('skap bruk ' + k.use.join(',')); await wait(500); return 'skap use' } }
  return null;
}
async function skapDialog(inf) {
  const r = await X(skip => { const s = document.querySelector('#slip'); if (!s) return null;
    const u = [...s.querySelectorAll('[data-bxu]')].find(b => !b.disabled && !skip.includes(b.dataset.bxu)); if (u) { u.click(); return 'skap use ' + u.dataset.bxu }
    const g = s.querySelector('.bxgo'); if (g) { g.click(); return 'skap go' } return null }, BX_SKIP);
  if (r) { log(r); await wait(400); return r }
  const en = inf.btns.filter(b => !b.dis);
  if (/bxcf/.test(inf.cls)) { // konfrontasjonen etter 30 leveranser: slåss bare når vi er sterke nok, ellers betal, ellers gi fra oss tingene
    const c = await X(() => { const r = Math.max(0, Math.min(5, S.rankIdx)); return { need: BX_NEED[r], p: Math.round(protection()), cost: BX_PAY[r], money: S.money } });
    const fight = en.find(b => b.primary), pay = en.find(b => !b.primary && /kr/i.test(b.t)), give = en.find(b => b !== fight && b !== pay);
    const b = c.p >= c.need ? fight : (pay || give || fight);
    if (b) { await clickIdx(b.i); log(`skap konfrontasjon ${b.t} (vern ${c.p}/${c.need})`); return 'skap cf' }
  }
  if (/To sivile/i.test(inf.title)) { const b = en.find(b => /time/i.test(b.t)); if (b) { await clickIdx(b.i); log('skap: sivile, kommer tilbake om en time'); return 'skap wait' } }
  const b = en.find(b => b.primary) || en[0];
  if (b) { await clickIdx(b.i); return 'skap ' + b.t.slice(0, 30) }
  return null;
}

// ---- Ring slekta (Hovedkvarteret → Slekta → Telefonen). Hver slektning én gang per figur. ----
// Gudfar-grener gir 25 % av formuen (maks 150 000), Imperiet-grener 35 % (maks 250 000), Mastermind 5 % (maks 20 000)
// og −10 søkelys, lavere rang bare −4 til −8 søkelys. Ring når utbetalingen er på maks, eller når vi er blakke
// (i stedet for Lånehaien), og de andre når søkelyset er høyt.
// ---- Bydel-taker (★4): ta manglende bydeler i gata, bare ved god sjanse ----
async function distTakeStep(s) {
  if (s.rank < 5) return null;
  if ((ST.distDay ?? -9) === s.day) return null;
  const n = await X(() => (S && S.dist) ? Object.keys(S.dist).length : 0);
  if (n >= 6) return null;
  ST.distDay = s.day;
  await openRoom('gata', 'street');
  const r = await X(() => { const s = document.querySelector('#slip'); if (!s) return null;
    const btns = [...s.querySelectorAll('[data-take]')].filter(b => b.offsetParent && !b.disabled);
    if (!btns.length) return 'ingen-ta';
    const odds = (() => { const m = s.querySelector('.skmeter'); if (m) return +(m.dataset.p || 0); const o = s.querySelector('.odds'); return o ? +((o.innerText || '').match(/(\d+)\s*%/)?.[1] || 0) : 55 })();
    if (odds < 55) return 'lav(' + odds + '%)';
    btns[0].click(); return 'tar ' + (btns[0].dataset.take || '?') + ' @' + odds + '%';
  });
  // kamp-modalen etter take: velg torpedoer og sveip (ellers looper «Du og musklene»)
  for (let i = 0; i < 10; i++) {
    const fh = await X(() => { const s = document.querySelector('#slip'); if (!s) return null;
      const t = s.querySelector('.fzc[data-fz="torp"]'); if (t && !t.classList.contains('on')) { t.click(); return 'torp' }
      const tr = s.querySelector('.swp .swtrack') || s.querySelector('.swp');
      if (tr && s.querySelector('.fzc.on')) { tr.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); return 'sveip' }
      const nxt = s.querySelector('#fNext'); if (nxt && !nxt.disabled) { nxt.click(); return 'ferdig' }
      return null });
    if (!fh) break; await sleep(1400);
  }
  await closeAll();
  if (r && r !== 'ingen-ta') { log('bydel: ' + r); return 'dist ' + r }
  return null;
}
// ---- Våpen-oppgradering: beste våpen til alle (AG-3/Jonny Gønn), selger billige ----
async function weaponStep(s) {
  if (s.rank < 4) return null;
  if ((ST.weaponDay ?? -9) === s.day) return null; // maks ett våpen-forsøk per spilldag (ingen loop)
  const need = await X(() => { const p = (typeof people === 'function') ? people() : 28; const w = S.weapons || {}; return { p, ak: (w.ak|0), tg: (w.tg|0), cheap: ((w.kp|0)+(w.mag|0)+(w.sg1|0)+(w.sg2|0)) } });
  if (need.ak + need.tg >= need.p && !need.cheap) return null;
  await closeAll(); await X(() => { const b = document.querySelector('#aProt'); if (b) b.click() }); await sleep(1000);
  await X(() => { const t = document.querySelector('#slip [data-tab="v"]'); if (t) t.click() }); await sleep(800);
  for (const id of ['kp','mag','sg1','sg2']) { await X(id => { const b = document.querySelector(`#slip [data-wsell="${id}"]`); if (b && !b.disabled) b.click() }, id); await sleep(350) }
  ST.weaponDay = s.day;
  for (let i = 0; i < 40; i++) {
    const w = await X(() => ({ p: (typeof people === 'function') ? people() : 28, ak: ((S.weapons?.ak)|0), tg: ((S.weapons?.tg)|0), m: Math.round(S.money) }));
    if (w.ak + w.tg >= w.p) break;
    const b = await X(() => { const t = document.querySelector('#slip [data-wbuy="tg"]'); if (t && !t.disabled && S.money >= 250000) { t.click(); return 'tg' } const a = document.querySelector('#slip [data-wbuy="ak"]'); if (a && !a.disabled && S.money >= 80000) { a.click(); return 'ak' } return 'disabled' });
    if (b === 'disabled') { log('våpen: kjøpeknappene er stengt (kap/pris) — nytt forsøk neste spilldag'); break }
    if (!b) break; await sleep(450);
  }
  await closeAll();
  const fin = await X(() => S.weapons ? { ak: (S.weapons.ak|0), tg: (S.weapons.tg|0) } : null);
  log('våpen oppgradert: ' + JSON.stringify(fin));
  return 'weapons';
}
async function callStep(s) {
  if (ST.callDay === s.day) return null;
  ST.callDay = s.day;
  const want = await X(() => { if (!S || !S.dyn || S.wk || typeof dynCtx !== 'function' || typeof DYN_CALL === 'undefined') return null;
    const { f } = dynCtx(); if (!f || !f.b) return null; const calls = S.dyn.calls || {}; let nw = 0; try { nw = Math.max(0, netWorth()) } catch (_) {}
    const broke = S.money < 5000 && nw >= 300000, heat = S.heat || 0, out = []; // ring bare når utbetalingen er verdt det (Erfaringer: ring ved 600–700 k)
    const seen = new Set();
    for (const [k, b] of Object.entries(f.b)) { const sig = b.n + '|' + b.e + '|' + b.y; if (seen.has(sig)) continue; seen.add(sig); /* samme slektning to ganger (uhell) ringes bare én gang */
      if (calls[k]) continue; const c = DYN_CALL[b.e] || DYN_CALL.R0;
      const full = c.hi > 0 && nw * c.p >= c.hi;
      if ((c.hi > 0 && (full || broke)) || (c.h > 0 && heat >= 25)) out.push(k) }
    return out.length ? out : null });
  if (!want) return null;
  const n = await X(async ks => { slektaDialog(); await new Promise(r => setTimeout(r, 600)); let n = 0;
    for (const k of ks) { const b = document.querySelector(`#slip [data-call="${k}"]`); if (b && b.classList.contains('primary')) { b.click(); n++; await new Promise(r => setTimeout(r, 400)) } }
    return n }, want);
  await closeAll();
  if (n) { log(`ring slekta: ${n} samtaler`); return 'slekt ' + n }
  return null;
}

// ---- dialogs ----
const _h = globalThis.handle;
globalThis.handle = async inf => {
  if (/bxslip/.test(inf.cls)) { const r = await skapDialog(inf); if (r) return r }
  // «Hvilken gudfar blir du?» (ved Pusher, gjelder resten av spillet). Penger: +5 % salgspris og 5 % billigere innkjøp ute.
  if (/olchslip/.test(inf.cls)) {
    const r = await X(k => { const b = document.querySelector(`#slip .olch[data-k="${k}"]`) || document.querySelector('#slip .olch'); if (!b) return null; b.click(); return b.dataset.k }, CFG.olPath || 'money');
    if (r) { log('gudfar-valg ' + r); return 'olpath ' + r }
  }
  if (/fmslip/.test(inf.cls)) {
    const r = await X(() => { const s = document.querySelector('#slip'); const go = s.querySelector('#fmGo'); if (go && !go.disabled) { go.click(); return 'fm-next' }
      const c = [...s.querySelectorAll('.fmopts button.choice')].filter(b => !b.disabled); const b = c.find(b => b.classList.contains('primary')) || c[0]; if (b) { b.click(); return 'fm-pick ' + b.innerText.replace(/\s+/g, ' ').slice(0, 50) } return null });
    if (r) { log(r); return r }
  }
  return _h(inf);
};

const _ma = globalThis.mainAction;
globalThis.mainAction = async () => {
  const s = await X(() => S ? { day: S.day, date: dayDate(S.day).toISOString().slice(0, 10), rank: S.rankIdx, money: S.money, vif: !!(S.vif && S.vif.own), hasBet: !!(S.ulk && S.ulk.bet), imp: !!S.imp, wk: !!S.wk } : null);
  if (s && !s.wk) {
    try {
      const r = (await weaponStep(s)) || (await heliStep(s)) || (await distTakeStep(s)) || (await callStep(s)) || (await skapStep(s)) || (await facStep(s)) || (await bossStep(s)) || (await gangStep(s)) || (await spotsStep(s)) || (await villaStep(s)) || (await leverStep(s)) || (await vifGambleStep(s)) || (await lawyerStep(s)) || (await phoneStep(s)) || (await vifBuy(s)) || (await vifBet(s)) || (await kasTakeStep(s)) || (await bankStep(s));
      if (r) return r;
    } catch (e) { log('ERR ' + String(e).slice(0, 120)); try { await closeAll() } catch (_) {} }
  }
  return _ma();
};
}
