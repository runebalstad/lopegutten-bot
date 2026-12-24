{
  const X = (fn, arg) => tab.evaluate(fn, arg);
  // ===== Prestasjons-grind for Imperiet (Kuppkongen): Stavanger (stv), Familiens bestillinger (fb),
  // LSD/kok-volume (soldQ) og K-Town-støtte. Klikker BARE spillets egne knapper via clickIdx/selector.
  const STV = globalThis.ACH3 = Object.assign({ t: {}, washD: -9, mongD: -9, buyD: -9, tipD: -9, lsdD: -9, fbD: -9, s88: 0 }, globalThis.ACH3 || {});
  const say = s => { try { (globalThis.EX_SAY || (() => {}))('A3 ' + s) } catch (_) {} };
  // Utbyggingstak (regler 21.12: flåten skal henge rett bak Onkel-Akan på stv-lista,
  // aldri foran). Settes via EX_CFG.stvTak (drift-imp: 40,85 mrd); 0 = intet tak (bygg alle 6 bygg + oljerigger til nivå 5).
  const rawTak = Number((globalThis.EX_CFG || {}).stvTak) || 0;
  const TAK = rawTak > 0 ? Math.max(rawTak, 3.2e9) : 0;
  // TAK må også finnes i page-scope (X-kallene) — injiser som window.__STV_TAK (uten await: eval er ikke async)
  try { X(t => { window.__STV_TAK = t }, TAK).catch(() => {}) } catch (_) {}

  const clickSel = sel => X(src => { const b = document.querySelector(src); if (b && !b.disabled && !b.classList.contains('no') && !b.classList.contains('off')) { b.click(); return true } return false }, sel);
  const clickBtn = re => X(src => { const r = new RegExp(src, 'i'); const b = [...document.querySelectorAll('#slip footer button, #slip .body button')].find(b => !b.disabled && b.offsetParent !== null && r.test(b.innerText)); if (b) { b.click(); return b.innerText.trim().slice(0, 40) } return null }, re.source);

  // ---------- STAVANGER: dialoger ----------
  async function stvDialog(inf) {
    const t = await X(() => { const e = document.querySelector('#slip .hd, #slip h3, #slip .title'); return ((e && e.innerText) || '').trim() || String((inf && inf.title) || '').trim() });
    try {
      const has = await X(() => !!(typeof S !== 'undefined' && S && S.stv));
      if (!has) return null;
      // Intro / reise-modaler: primær = reis / vis tomtene (rute-modal: Fly først)
      const fly = inf.btns.find(b => /Fly til Sola|Vis meg tomtene/i.test(b.t || '') && !b.dis);
      if (fly) { await globalThis.clickIdx(fly.i); say('stv: flyr/åpner tomter'); return 'stv-go' }
      if (/STAVANGER|SOLA LUFTHAVN/i.test((inf && inf.eyebrow) || '') || /Kystbussen|Taxi-Tore over fjellet/i.test(inf.btns.map(b => b.t).join(' '))) {
        const b = inf.btns.filter(b => !b.dis).slice(-1)[0]; if (b) { await globalThis.clickIdx(b.i); say('stv: ' + (t || 'reise')); return 'stv-go' }
        return null;
      }
      if (/Roy og Ronny|Noen står på tomta/i.test(t)) { // Roy & Ronny: 50 000 er billigere enn 8 byggedager
        const pay = inf.btns.find(b => /Betal dem/i.test(b.t || '') && !b.dis); if (pay) { await globalThis.clickIdx(pay.i); say('stv: betalte Roy og Ronny'); return 'stv-rr-pay' }
      }
      if (/Madla-mafiaen vil ha villaen/i.test(t)) { // SLÅSS med helikopter (95 %) — aldri gi bort villaen
        const hb = inf.btns.find(b => /helikopter/i.test(b.t || '') && !b.dis); if (hb) { await globalThis.clickIdx(hb.i); say('stv: Madla med helikopter'); return 'stv-madla-heli' }
        const all = inf.btns.find(b => /Send alt/i.test(b.t || '') && !b.dis); if (all) { await globalThis.clickIdx(all.i); say('stv: Madla (uten heli)'); return 'stv-madla-all' }
      }
      if (/Streik på byggeplassen/i.test(t)) { // konvolutt 200k–2 % (mistanke +4) i stedet for +8 dager
        const p = inf.btns.find(b => /Konvolutt/i.test(b.t || '') && !b.dis); if (p) { await globalThis.clickIdx(p.i); say('stv: streikekonvolutt'); return 'stv-streik-pay' }
        const w = inf.btns.find(b => /Vent den ut/i.test(b.t || '') && !b.dis); if (w) { await globalThis.clickIdx(w.i); return 'stv-streik-vent' }
      }
      if (/Byggesjef|BJARNE|grævla mykje/i.test(t + ' ' + ((inf && inf.body) || ''))) { // Bjarne: alltid gi ham konvolutten (−40 % byggetid)
        const g = inf.btns.find(b => /Gi ham konvolutten|konvolutt/i.test(b.t || '') && !b.dis); if (g) { await globalThis.clickIdx(g.i); say('stv: Bjarne-konvolutt'); return 'stv-bjarne-pay' }
        const n = inf.btns.find(b => /Nei takk/i.test(b.t || '') && !b.dis); if (n) { await globalThis.clickIdx(n.i); return 'stv-bjarne-nei' }
      }
      if (/Revisor Rønnaug/i.test(t)) { // revisjon: bestå med mis>60 = Side 88. Makuler først når mis>60, ellers kaffe/papirene
        const mis = await X(() => { try { return S.stv.mis | 0 } catch (_) { return 0 } });
        const c = inf.btns.find(b => /Moen tar det/i.test(b.t || '') && !b.dis);
        const m = inf.btns.find(b => /Makuler/i.test(b.t || '') && !b.dis);
        const k = inf.btns.find(b => /kaffe/i.test(b.t || '') && !b.dis);
        const b = c || (mis > 60 ? m : null) || k; if (b) { await globalThis.clickIdx(b.i); if (mis > 60) STV.s88 = 1; say('stv: revisjon (mis ' + mis + ') ' + (b.t || '').slice(0, 30)); return 'stv-aud' }
      }
      if (/Bestått|Strøk/i.test(t)) { const b = inf.btns.filter(b => !b.dis).slice(-1)[0]; if (b) { await globalThis.clickIdx(b.i); return 'stv-aud-ut' } }
      if (/Kåre Mongstad/i.test(t)) { // tipset: betal (25 % rabatt rigg+lisens, +20 mistanke = side88-materiale)
        const tip = await X(() => { try { const v = S.stv; return !!(v.tip && v.tip.until > S.day) } catch (_) { return false } });
        if (!tip) {
          const pay = inf.btns.find(b => /Betal kr/i.test(b.t || '') && !b.dis); if (pay) { await globalThis.clickIdx(pay.i); say('stv: Mongstad-tips innløst'); return 'stv-mong' }
        }
        const ok = inf.btns.find(b => !b.dis && (b.primary || /lukk|nei/i.test(b.t || ''))); if (ok) { await globalThis.clickIdx(ok.i); return 'stv-mong-ut' }
      }
      if (/er åpnet|er bygd ut|Snorklipping/i.test(t)) { const b = inf.btns.filter(b => !b.dis).slice(-1)[0]; if (b) { await globalThis.clickIdx(b.i); return 'stv-ribbon' } }
      if (/Stavanger er fullført/i.test(t)) { const b = inf.btns.filter(b => !b.dis).slice(-1)[0]; if (b) { await globalThis.clickIdx(b.i); say('STAVANGER FERDIG ✔'); return 'stv-ferdig' } }
      if (/Byggene i Stavanger/i.test(t)) { // oversikten: enten er kjøp i gang (stvStep), ellers lukk — aldri Zürich-knappen
        const c = await clickBtn(/^Lukk|^Close/); if (c) return 'stv-bs-lukk';
        return null;
      }
      // ukjent stvslip: primær/lukk
      const b = inf.btns.find(b => b.primary && !b.dis) || inf.btns.filter(b => !b.dis).slice(-1)[0];
      if (b && /Videre|Neste|OK|Javel|Lukk|Kjør videre|Vis meg/i.test(b.t || '')) { await globalThis.clickIdx(b.i); return 'stv-ut ' + (b.t || '').slice(0, 18) }
    } catch (e) { say('STV ERR ' + String(e).slice(0, 90)) }
    return null;
  }

  // ---------- STAVANGER: driveren (i Node — S via X) ----------
  async function stvStep() {
    try {
      const st = await X(() => { if (typeof stvOn !== 'function' || !S || !S.stv) return null; const v = S.stv, b = v.b || {};
        const vifOwn = !!(S.vif && S.vif.own);
        const tak = window.__STV_TAK || 0;
        const g = (typeof stvGoals === 'function') ? stvGoals() : null;
        // Neste bygg/utbygging: alle 6 bygg (inkl. borerigg, lisens PL 069 og villa) til nivå 5 (STV_LV)
        let next = null;
        const want = ['supply', 'kons', 'rigg', 'felt', 'villa', 'hotell'];
        for (const id of want) { const t = stvT(id); if (t && !b[id]) { next = { id, cost: stvCost(t, 1) }; break } }
        if (!next && !(tak > 0 && g && g.val >= tak)) {
          const exp = want.map(id => { const t = stvT(id); const bb = b[id]; if (!t || !bb || !stvBuilt(bb) || (bb.lv | 0) >= STV_LV) return null; return { id, cost: stvCost(t, (bb.lv | 0) + 1) } }).filter(Boolean);
          if (exp.length) {
            // Prioriter borerigg og oljefelt (lisens PL 069) når vi har råd, ellers billigste neste oppgradering
            const oil = exp.find(e => (e.id === 'rigg' || e.id === 'felt') && stvWh() >= e.cost);
            next = oil || exp.reduce((a, c) => c.cost < a.cost ? c : a);
          }
        }
        const allMax = typeof STV_T !== 'undefined' && STV_T.every(t => b[t.id] && stvBuilt(b[t.id]) && (b[t.id].lv | 0) >= STV_LV);
        const capDone = allMax || (tak > 0 && g && g.types >= 4 && g.val >= tak && !!v.won);
        return { on: !!stvOn(), here: !!stvHere(), vifOwn, imp: !!S.imp, wh: (typeof stvWh === 'function') ? stvWh() : 0, capLeft: (typeof stvCapLeft === 'function') ? stvCapLeft() : 0, mis: v.mis | 0, done: !!v.won,
          goals: g, tip: !!(v.tip && v.tip.until > S.day), dagD: v.dagD | 0, money: Math.round(S.money), day: S.day,
          builds: Object.entries(b).filter(([, x]) => x && x.bld).map(([k, x]) => k + ':' + (x.bld.d0 + x.bld.dur - S.day)),
          next, allMax, capDone } });
      if (!st || !st.on) return null;
      // Prioriter pengemaskinen (Vålerenga 540M) FØRST i Imperiet: aldri vask/bruk penger i Stavanger før Vålerenga er kjøpt!
      if (st.imp && !st.vifOwn) {
        if (st.here) {
          await globalThis.closeAll();
          await X(() => { try { stvHome() } catch (_) {} return 1 }); await globalThis.wait(900);
          say('stv: drar hjem til Oslo — kjøper Vålerenga (540M) først'); return 'stv-hjem-vif';
        }
        return null;
      }
      if (st.here) {
        // 1) Mongstad-tips når tilgjengelig (25 % rabatt på rigg+lisens)
        if (!st.tip && st.wh >= 35e6 && STV.tipD !== st.day) { STV.tipD = st.day; await X(() => { try { stvMongstad() } catch (_) {} return 1 }); return 'stv-mongstad' }
        // 2) Kjøp neste tomt / utbygging (alle 6 bygg inkl. alle oljerigger til nivå 5)
        if (st.next && st.wh >= st.next.cost && STV.buyFail !== st.day) {
          const open = await X(() => { const v = document.querySelector('#veil'); return !!(v && !v.hidden && document.querySelector('#slip')) });
          if (!open) {
            await globalThis.closeAll(); await X(() => { try { stvBuild() } catch (_) {} return 1 }); await globalThis.wait(900);
            let ok = false;
            for (let k = 0; k < 6 && !ok; k++) {
              await X(id => { try { const b = document.querySelector(`#slip [data-buy="${id}"]`); if (b && !b.disabled) { b.click(); return 1 } return 0 } catch (_) { return 0 } }, st.next.id);
              await globalThis.wait(900);
              await X(n => { try { const nm = document.querySelector('#slip #stvNm'); if (nm) { nm.value = n; nm.dispatchEvent(new Event('input', { bubbles: true })); return 1 } return 0 } catch (_) { return 0 } }, 'Ocean Baron');
              await globalThis.wait(200);
              await X(() => { try { const cb = document.querySelector('#slip #stvAnb'); if (cb && !cb.checked && !cb.disabled) { cb.click(); return 1 } return 0 } catch (_) { return 0 } });
              const go = await X(() => { const b = document.querySelector('#slip #stvGoB'); if (b && !b.disabled && b.offsetParent !== null) { b.click(); return 1 } return 0 });
              if (go) { for (let w = 0; w < 6; w++) { await globalThis.wait(700); const done = await X(id => { try { const b = (S.stv.b || {})[id]; return !!(b && b.bld) } catch (_) { return false } }, st.next.id); if (done) { ok = true; break } } }
              else await globalThis.wait(600);
            }
            if (ok) { say('stv: kjøpt + bygging i gang: ' + st.next.id); return 'stv-buy ' + st.next.id }
            STV.buyFail = st.day; say('stv: kjøp ' + st.next.id + ' feilet i dag — prøver i morgen'); await globalThis.closeAll(); return 'stv-buyfail ' + st.next.id;
          }
        }
        // 3) Hvitvask i Zürich: vask opp mot neste utbyggingskostnad (minst 3,4 mrd)
        const whTarget = Math.max(34e8, st.next ? st.next.cost + 50e6 : 0);
        if (st.day !== STV.washD && !st.capDone && st.wh < whTarget && st.capLeft > 0) {
          const dirty = await X(() => (Math.max(0, Math.round(S.money) - 3e6) > 0 || (typeof stvDirty === 'function' && stvDirty() > 0)) && stvCapLeft() > 0);
          if (dirty) {
            STV.washD = st.day; await globalThis.closeAll(); await X(() => { try { bankDialog() } catch (_) {} return 1 }); await globalThis.wait(900);
            await clickSel('#slip #bankWrap [data-in="0.5"]') || await clickSel('#slip #bankWrap [data-in="0.25"]'); await globalThis.wait(700);
            await clickSel('#stvZur [data-wash="1"]'); await globalThis.wait(700);
            say('stv: bank + vask'); await globalThis.closeAll(); return 'stv-wash';
          }
        }
        // 4) Ferdig utbygd (eller nådd taket, eller ingenting bygger og mangler hvitt/vaskekapasitet) → reis hjem til Oslo
        const needHome = (st.capDone && !st.builds.length) || (!st.builds.length && st.next && st.wh < st.next.cost && (st.capLeft <= 0 || st.money < 5e6));
        if (needHome) {
          await globalThis.closeAll();
          await X(() => { try { stvHome() } catch (_) {} return 1 }); await globalThis.wait(900);
          const gone = await X(() => { try { return stvHere() ? 0 : 1 } catch (_) { return 0 } });
          if (!gone) { await X(() => { const s = [...document.querySelectorAll('#slip footer button,#slip .body button')].find(b => !b.disabled && /reis hjem|hjem til oslo/i.test(b.innerText)); if (s) s.click() }); await globalThis.wait(900) }
          say('stv: reiser hjem (' + (st.capDone ? 'fullt utbygd' : 'venter på mer hvitt/kap') + ')'); return 'stv-hjem';
        }
        // 5) Bygg pågår eller trenger dag-avansering i Stavanger: vent dagen videre
        if (STV.waitD !== st.day) {
          STV.waitD = st.day;
          await X(() => Promise.race([stvWaitDay(), new Promise(r => setTimeout(r, 15000))]).catch(() => 1));
          return 'stv-vent-dag';
        }
      } else {
        // Reis til Stavanger med fly når det er utbygging/vasking å gjøre under taket
        const away = await X(() => { try { return !!(bgHere && bgHere()) || !!(ktsHere && ktsHere()) || !!(nordHere && nordHere()) } catch (_) { return false } });
        const open = await X(() => { const v = document.querySelector('#veil'); return !!(v && !v.hidden && document.querySelector('#slip')) });
        if (away || open || st.capDone) return null;
        const canDo = st.builds.length > 0 || (st.next && st.wh >= st.next.cost) || (st.capLeft > 0 && st.money > 15e6) || (!st.done && st.wh >= 30e6);
        if (canDo && st.money > 20000 && STV.buyD !== st.day) {
          STV.buyD = st.day; await globalThis.closeAll(); await X(() => { try { stvGo() } catch (_) {} return 1 });
          for (let k = 0; k < 7; k++) { await globalThis.wait(800); if (await clickSel('#slip .stvrt[data-v="fly"]')) break }
          say('stv: reiste (fly)'); return 'stv-travel';
        }
      }
    } catch (e) { say('STV STEP ERR ' + String(e).slice(0, 90)) }
    return null;
  }

  // ---------- FAMILIENS BESTILLINGER ----------
  async function fbDialog(inf) {
    const t = await X(() => { const e = document.querySelector('#slip .hd, #slip h3, #slip .title'); return ((e && e.innerText) || (inf && inf.title) || '').trim() });
    try {
      if (/FAMILIENS BESTILLINGER|BESTILLING/i.test((inf && inf.eyebrow) || '') || /Avtale|Ikke nå/i.test(inf.btns.map(b => b.t).join(' '))) {
        if (/Bestilling|BESTILLING/i.test(t)) { // bestillingsmodal: Avtale
          const a = inf.btns.find(b => /Avtale/i.test(b.t || '') && !b.dis); if (a) { await globalThis.clickIdx(a.i); say('fb: JA på ' + t.slice(0, 30)); return 'fb-ja' }
        }
      }
      if (/Kurér nr\. 1|FLODHEST|Pedro/i.test(t)) { const h = inf.btns.find(b => /Ansett Pedro|Ansett/i.test(b.t || '') && !b.dis); if (h) { await globalThis.clickIdx(h.i); say('fb: Pedro ansatt'); return 'fb-hire' } }
      if (/Levering|BETALT|Beslaglagt|PABLO|Familien/i.test(t)) { const b = inf.btns.find(b => b.primary && !b.dis); if (b) { await globalThis.clickIdx(b.i); return 'fb-ut' } }
    } catch (e) { say('FB ERR ' + String(e).slice(0, 90)) }
    return null;
  }

  async function fbStep() {
    try {
      const st = await X(() => { if (typeof fbLive !== 'function' || !S) return null; const F = S.fb; if (!fbGF() || !fbLive()) return null;
        const away = (typeof bgHere === 'function' && bgHere()) || (typeof nordHere === 'function' && nordHere()) || (typeof stvHere === 'function' && stvHere()) || (typeof ktsHere === 'function' && ktsHere());
        return { cur: F && F.cur ? { id: F.cur.id, g: FB_O[F.cur.id].g, c: FB_O[F.cur.id].c, q: FB_O[F.cur.id].q, until: F.cur.until } : null, away, money: Math.round(S.money), day: S.day } });
      if (!st || !st.cur || st.away) return null;
      if (STV.fbD !== st.day && !STV.want) {
        const open = await X(() => { const v = document.querySelector('#veil'); return !!(v && !v.hidden && document.querySelector('#slip')) });
        if (open) return null;
        STV.fbD = st.day;
        // bot.js + extra.js (STATE.fbDest) velger landet, klikker REIS HIT, ansetter Pedro (#fbHire), kjøper Flodhest (#ctHipB) og kjøper >= o.q!
        if (globalThis.STATE) globalThis.STATE.fbDest = st.cur.c;
        say('fb: bestilling ' + st.cur.id + ' — starter reise til ' + st.cur.c);
        await globalThis.closeAll();
        await X(() => { document.querySelector('#aBuy')?.click() });
        return 'fb-travel';
      }
    } catch (e) { say('FB STEP ERR ' + String(e).slice(0, 90)) }
    return null;
  }

  // ---------- LSD/KOK: volum i stash (bydelene selger hver måned automatisk) ----------
  // Åpner kjøpsvinduet mot Nederland (billigste LSD 0,4×87). buyDialog klikkes i buyDialogStep.
  async function volumeStep() {
    try {
      const st = await X(() => { if (!S) return null; return { lsd: ((S.stash && S.stash.lsd) | 0) + ((S.inv && S.inv.lsd) | 0), kok: ((S.stash && S.stash.kok) | 0) + ((S.inv && S.inv.kok) | 0), money: Math.round(S.money), day: S.day, imp: !!S.imp, vifOwn: !!(S.vif && S.vif.own), here: !!(bgHere && bgHere()) || !!(ktsHere && ktsHere()) || !!(nordHere && nordHere()) || !!(stvHere && stvHere()) } });
      if (!st || st.here || (st.imp && !st.vifOwn)) return null; // ikke hamstre LSD før Vålerenga (540M) er kjøpt
      const open = await X(() => { const v = document.querySelector('#veil'); return !!(v && !v.hidden && document.querySelector('#slip')) });
      if (open) return null; // aldri steng andres modaler
      if (st.lsd < 130000 && st.money > 2e7 && STV.lsdD !== st.day && !STV.want) {
        STV.lsdD = st.day; STV.want = 'lsd'; say('vol: lsd ' + st.lsd + ' — kjøpstur Nederland');
        await globalThis.closeAll(); await X(() => { try { doBuy() } catch (e) { say('vol: doBuy ' + String(e).slice(0, 50)) } return 1 }); return 'vol-lsd-tur';
      }
    } catch (e) { say('VOL ERR ' + String(e).slice(0, 90)) }
    return null;
  }

  // ---------- land-velger + kjøpsdialog (brukes av volumeStep) ----------
  async function buyDialogStep() {
    try {
      if (!STV.want) return null;
      const st = await X(() => { const sl = document.querySelector('#slip'); if (!sl) return null;
        const c = sl.querySelector('#buyOk') || sl.classList.contains('buydlg') ? 'buy' : (sl.querySelector('.countrylist') ? 'land' : null);
        if (!c) return null;
        return { mode: c, want: 'lsd', money: Math.round(S.money) } });
      if (!st) return null;
      if (st.mode === 'land') { // velg Nederland + klikk REIS HIT
        const ok = await X(id2 => { try { document.querySelector('#mapTipOk')?.click(); const b = document.querySelector(`#slip .countrylist button[data-id="${id2}"]`); if (!b || b.classList.contains('lk') || b.disabled) return 0; b.click(); return 1 } catch (_) { return 0 } }, 'nl');
        if (!ok) { STV.want = null; await globalThis.closeAll(); return 'buy:land-nei' }
        await globalThis.wait(300);
        await X(() => [...document.querySelectorAll('#slip button')].find(b => /REIS HIT/i.test(b.innerText))?.click());
        await globalThis.wait(600); return 'buy:land nl';
      }
      // buydlg: ansett Pedro (#fbHire) + kjøp Flodhest (#ctHipB) hvis i Colombia, deretter kjøp ønsket vare + #buyOk
      const r = await X(async g => { try { const sl = document.querySelector('#slip');
        const w = ms => new Promise(res => setTimeout(res, ms));
        const fh = sl.querySelector('#fbHire'); if (fh && !fh.disabled) { fh.click(); await w(250) }
        const hb = sl.querySelector('#ctHipB'); if (hb && !hb.disabled) { hb.click(); await w(250) }
        const mx = sl.querySelector(`[data-max="${g}"]`); if (mx && !mx.disabled) { mx.click(); await w(200) }
        const ok = sl.querySelector('#buyOk');
        if (ok && !ok.disabled) { ok.click(); return 'videre' }
        const nx = [...sl.querySelectorAll('footer button,.body button')].find(b => !b.disabled && /videre|neste|ferdig|ok|kjøp/i.test(b.innerText || '')); if (nx) { nx.click(); return 'videre' }
        return null } catch (_) { return null } }, st.want);
      if (r) { if (r === 'videre') STV.want = null; await globalThis.wait(500); return 'buy:' + r + ' ' + st.want }
    } catch (e) { say('BUY ERR ' + String(e).slice(0, 90)) }
    return null;
  }

  // ---------- innkopling i bot-lagene ----------
  const _h = globalThis.handle;
  globalThis.handle = async inf => {
    try {
      const cls = inf.cls || '';
      // våre egne kjøpsdialoger: bot.js skal ikke røre dem mens A3 eier flyten
      if (STV.want && /nmslip|buydlg/.test(cls)) return 'a3-buy-pending';
      if (/stvslip/.test(cls)) { const r = await stvDialog(inf); if (r) return r }
      if (/fbslip|fbres/.test(cls)) { const r = await fbDialog(inf); if (r) return r }
    } catch (e) { say('ERR ' + String(e).slice(0, 100)) }
    return _h(inf);
  };
  const _ma = globalThis.mainAction;
  globalThis.mainAction = async () => {
    try {
      // rekkefølge: åpen kjøpsdialog først, deretter Stavanger/bestillinger/volum
      const r = (await buyDialogStep()) || (await stvStep()) || (await fbStep()) || (await volumeStep());
      if (r) return r;
    } catch (e) { say('A3 MAIN ERR ' + String(e).slice(0, 100)); try { await globalThis.closeAll() } catch (_) {} }
    return _ma();
  };
  globalThis.ach3Info = () => X(() => { try { return { achN: (typeof achStore === 'function') ? Object.keys(achStore()).length : 0, stv: S.stv ? { on: !!S.stv.on, here: !!S.stv.here, mis: S.stv.mis | 0, won: !!S.stv.won, madlaWin: !!S.stv.madlaWin, madlaHeli: !!S.stv.madlaHeli, sandM: S.stv.sandM | 0, dagN: S.stv.dagN | 0, spent: Math.round(S.stv.spent || 0), builds: Object.entries(S.stv.b || {}).filter(([, b]) => b && b.bld).map(([k, b]) => k + ':' + (b.bld.d0 + b.bld.dur - S.day)) } : null,
    goals: (typeof stvGoals === 'function') ? stvGoals() : null, wh: (typeof stvWh === 'function') ? stvWh() : 0,
    fb: S.fb ? { cur: S.fb.cur ? S.fb.cur.id : null, done: S.fb.done || {} } : null,
    soldQ: S.soldQ ? { lsd: S.soldQ.lsd | 0, kok: S.soldQ.kok | 0, has: S.soldQ.has | 0 } : null } } catch (e) { return { err: String(e).slice(0, 60) } } });
}
