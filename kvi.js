// ---------- Kvinesdal-lag (lastes sist i drift-imp, etter ach3.js). ----------
// Tvt lag:
//  1) kviTick  — rene server-kall via spillets kdPost (ingen DOM): daglig vakt (mus) og
//     angrep i gjengkampen om bygda (atk) — helikopteret først (≥ 90 %), ellers sterkeste
//     ledige kort, mål med lavest makt. Aldri ved søkelys ≥ 85. LG_KVI_BRYGG=1: kjøp
//     muskelbrygg av Biffen når han selv selger (default av).
//  2) kviGrind — én grind-steg per time mot spillets egne vinduer (kvJobs/kvMayor/kvClub/
//     kvBuy/kvStub/kvOslo): Biffens fem jobber (beste odds, bensinstasjonen bare ved ≥ 60 %),
//     ordførerpapirer og klubbhus kun når kassa på hånden tåler det (KEEP-buffer), brygg til
//     tanken, Oslo-løpet (ta kampen + fyll tanken; selging skjer i vanlig Oslo-syklus).
//     Stubben tar imot oppdraget tidlig så bombekjøp i Russland teller (markedsrutene går
//     via ru for rank ≥ 5), og leverer når 20 russiske bomber er inne.
// LG_KVI=0 slår av alt. Tilstand i spillets localStorage ('kvBot') per kort-profil.
{
  const KE = (fn, arg) => tab.evaluate(fn, arg);
  const ISAY = (...a) => { try { (globalThis.say || globalThis.EX_SAY || (() => {}))(...a) } catch (_) {} };
  let sistKvi = 0, sistGrind = 0, sistGrunn = '';
  const KET = (fn, arg) => Promise.race([ // grind kan henge i en modal som venter på klikk — aldri stall drift-sløyfen
    KE(fn, arg).catch(() => null),
    new Promise(r => setTimeout(() => r(null), 240e3)),
  ]);

  globalThis.kviTick = async () => {
    if (process.env.LG_KVI === '0') return null;
    if (Date.now() - sistKvi < 3600e3) return null; // maks én runde per time
    sistKvi = Date.now();
    const bryggOn = process.env.LG_KVI_BRYGG === '1'; // les node-side — siden har ingen «process»
    const r = await KE(async brygg => {
      const dag = new Date().toISOString().slice(0, 10);
      const lag = (() => { try { return store.get('kvBot', {}) } catch (_) { return {} } })();
      try {
        if (typeof kdPost !== 'function' || typeof kdLoad !== 'function') return { off: 'ingen-kv' };
        if (typeof S === 'undefined' || !S || S.over) return { off: 'ingen-spill' };
        if ((S.heat | 0) >= 85) return { nei: 'søkelys ' + Math.round(S.heat) };
        const KD = await kdLoad(8000);
        if (!KD || !KD.mine) return { off: 'ingen-tilstand' };
        const ut = {};
        // ---- vakt ----
        if (KD.u && !KD.u.musd && lag.mus !== dag) {
          const m = await kdPost('mus', { n: Math.round(slag()) });
          if (m && m.ok) { ut.mus = m.r && m.r.pts != null ? '+' + m.r.pts : 'ok'; lag.mus = dag }
          else if (m) ut.mus = 'nei:' + (m.err || '?');
        }
        // ---- angrep ----
        if (KD.u && !KD.u.atkd && lag.atk !== dag && (KD.u.ran | 0) < 300) {
          const kort = (typeof KD_KORT !== 'undefined' ? KD_KORT : []).map(c => {
            let s = 0; try { s = c.s() | 0 } catch (_) {}
            return { id: c.id, str: s, heat: c.heat | 0, cost: c.cost | 0 };
          }).filter(c => c.str > 0 && S.money >= (c.cost | 0));
          const brukt = KD.u.cards || [];
          const ledige = kort.filter(c => !brukt.includes(c.id));
          const valgt = ledige.find(c => c.id === 'heli') || ledige.sort((a, b) => b.str - a.str)[0];
          const O = (KD.top || []).filter(g => g.gid !== KD.mine.gid).sort((a, b) => (a.ma | 0) - (b.ma | 0));
          if (valgt && O.length) {
            if ((S.heat | 0) + valgt.heat >= 95) ut.atk = 'nei:søkelys';
            else {
              const m = await kdPost('atk', { gid: O[0].gid, card: valgt.id, str: valgt.str });
              if (m && m.ok) { ut.atk = valgt.id + ':' + valgt.str + ' -> ' + (O[0].tag || '?'); lag.atk = dag }
              else if (m) ut.atk = 'nei:' + (m.err || '?');
            }
          } else ut.atk = 'ingen kort/mål';
        }
        // ---- muskelbrygg (Biffen selv selger når ingen holder bygda) ----
        if (brygg && typeof kvHere === 'function' && kvHere()
          && KD.hold && KD.hold.price && !KD.hold.gid && KD.pot && (KD.pot.q | 0) > 0) {
          const q = Math.min(KD.pot.q | 0, 10000), kost = q * KD.hold.price;
          if (q > 0 && S.money > kost * 3) {
            const m = await kdPost('buy', { q, p: KD.hold.price });
            ut.brygg = m && m.ok ? q + ' doser' : 'nei:' + (m && m.err || '?');
          }
        }
        try { store.set('kvBot', lag) } catch (_) {}
        return ut;
      } catch (e) { return { feil: String(e && e.message || e).slice(0, 80) } }
    });
    if (r && Object.keys(r).length) ISAY('KVI', r);
    return r;
  };

  // ---- grind: ett steg per kall, sekvensielt med drift-løkka (ingen run() i mellom) ----
  globalThis.kviGrind = async () => {
    if (process.env.LG_KVI === '0') return null;
    if (Date.now() - sistGrind < 3600e3) return null; // maks ett steg per time
    sistGrind = Date.now();
    let steg = [];
    try {
      steg = await KET(async () => {
        const W = ms => new Promise(r => setTimeout(r, ms));
        try {
          if (typeof S === 'undefined' || !S || S.over) return ['ingen spill S'];
          if ((S.rankIdx | 0) < 5) return ['rank ' + (S.rankIdx | 0) + ' — gudfar kreves']; // kvOk-krav
          if (!S.kv || typeof kvS !== 'function') return ['ingen kv-tilstand (Gudfar ★7 kreves)'];
          if ((S.heat | 0) >= 85) return ['venter: søkelys (heat ' + (S.heat | 0) + ')'];
          const veil = document.querySelector('#veil');
          if (!veil || !veil.hidden) return ['veil åpen — drift tar dialogen']; // noe annet er åpent — drift tar det
          const k = kvS();
          const steg = [];
          const kule = re => [...document.querySelectorAll('#slip footer button')]
            .find(b => re.test((b.textContent || '').trim()) && !b.disabled);
          const trykk = async re => { const b = kule(re); if (!b) return false; b.click(); await W(700); return true };
          const prim = async () => { // lukk resultatvinduer (Bø!/Æsj/Javel/OK/Spill videre)
            for (let i = 0; i < 8; i++) {
              const b = document.querySelector('#slip footer button.primary:not([disabled])') || kule(/^(Bø!|Æsj|OK|Javel|Spill videre)/i);
              if (!b) break; b.click(); await W(800);
            }
          };
          // Terje ringer (første gang): ta imot — han reiser med engang (1 dag)
          if (!k.on) { // Terje ringer: kvIntro venter på klikk — klikk tilbudet selv
            let iv; try { iv = kvIntro() } catch (_) {}
            for (let i = 0; i < 10; i++) { await W(500); if (await trykk(/Bli med Terje|Bli med/)) break }
            try { await iv } catch (_) {}
            await prim(); steg.push('intro'); return steg
          }
          if (k.trv) return ['reiser (trv)'];
          const KEEP = 6e8; // samme buffer som drift-pumpen
          if (!kvHere()) {
            await prim();
            if (kvOther()) return ['i Stavanger — turen til bygda må vente'];
            // Verdt en tur til bygda? jobb klar / stub-levering / ordfører / klubb / Oslo-løpet
            const P = (k.perm < 3) ? KV_PERM[k.perm | 0] : null;
            const vil = (k.job < 5 && S.day >= (k.cool | 0))
              || (k.job === 3 && k.st4 && (kvStubN() | 0) >= KV_BN)
              || (P && S.money > P.p + KEEP)
              || (k.osl && k.osl.on && k.job < 5);
            if (!vil) return ['i Oslo — ingen grunn til tur'];
            try { kvGo(1) } catch (_) {} // Volvo direkte (via=1 → ingen modal)
            return ['reiser til bygda (Volvo, 1 dag · gratis)'];
          }
          const fyllTank = async () => {
            if (k.job < 1 || k.tank) return false;
            const pot = kvPot() | 0, pris = kvPris() | 0;
            if (pot < kvPotCap() * .6 || S.money < pot * pris * 3) return false;
            await kvBuy(); const ok = await trykk(/Fyll tanken/); await prim();
            if (ok) steg.push('brygg: tank fylt (' + kr(pot) + ' kurer à kr ' + kr(pris) + ')');
            return ok;
          };
          // 1) Oslo-løpet i gang: fyll tanken først, så ta kampen (drift selger i Oslo-syklusen)
          if (k.osl && k.osl.on && k.job < 5) {
            await fyllTank(); return steg.length ? steg : ['løpet: venter på Oslo-salg'];
          }
          // 2) Biffens neste jobb
          if (k.job < 5 && S.day >= k.cool) {
            const i = k.job | 0, J = KV_JOB[i];
            if (i === 3 && !k.st4) { // stubben — ta oppdraget nå, bomber telles fra ru-kjøp
              await kvJob(3); await trykk(/Ta oppdraget/); await prim();
              steg.push('jobb4: stubben tatt (20 bomber hentes i Russland)');
              return steg;
            }
            if (i === 3 && k.st4) {
              if ((kvStubN() | 0) >= KV_BN) {
                await kvJob(3); await trykk(/Lever bombene/); await trykk(/La Biffen gjøre det/); await prim();
                steg.push('jobb4: stubben står');
              } else steg.push('jobb4: venter på bomber (' + (kvStubN() | 0) + '/20 ru)');
              return steg;
            }
            if (i === 4) { // Kampen om Oslo
              await fyllTank();
              await kvJob(4); const tok = await trykk(/Ta kampen/); await prim();
              steg.push(tok ? 'jobb5: løpet tatt — 20 000 kurer først vinner Oslo' : 'jobb5: kunne ikke taes');
              return steg;
            }
            await kvJob(i);
            if (i === 1) { // bensinstasjonen: velg beste kort, slåss bare ved ≥ 60 %
              if (await trykk(/Bli med/)) {
                let beste = null, bp = -1;
                for (const b of [...document.querySelectorAll('#slip .kvfc')]) {
                  b.click(); await W(300);
                  const p = parseFloat(((document.querySelector('#slip .kvdial b') || {}).textContent || '').replace(/[^\d.]/g, '')) || 0;
                  if (p > bp) { bp = p; beste = b }
                }
                if (beste && bp >= 60) { beste.click(); await W(300); await trykk(/Slåss/); steg.push('jobb2: slår ved ' + bp + ' %') }
                else { await trykk(/Stikk av/); steg.push('jobb2: avstår (' + bp + ' %)') }
              }
            } else { // statiske scener: velg høyeste sannsynlighet fra KV_JOB[i].o
              const valg = J.o.map((x, xi) => [x[1], xi, x[0]]).sort((a, b) => b[0] - a[0])[0];
              const b = document.querySelector('#slip .kvopt[data-x="' + valg[1] + '"]');
              if (b) { b.click(); await W(900); steg.push('jobb' + (i + 1) + ': «' + valg[2] + '» (' + Math.round(valg[0] * 100) + ' %)') }
            }
            await prim();
            return steg;
          }
          // 3) ordførerpapirer — bare når kassa på hånden tåler det
          if (k.perm < 3) {
            const P = KV_PERM[k.perm | 0];
            if (P && S.money > P.p + KEEP) {
              await kvMayor(); const g = await trykk(/Gi ham/); await prim();
              if (g) steg.push('ordfører: ' + P.t + ' (' + Math.round(P.p / 1e6) + ' mill)');
              return steg;
            }
            if (P && S.money <= P.p + KEEP) { steg.push('ordfører: venter på kassa'); return steg }
          }
          // 4) klubbhuset — passiv inntekt + større kjele
          const nx = KV_CL[k.club.lv + 1];
          if (nx && k.perm >= nx.q && S.money > nx.p + KEEP) {
            await kvClub();
            if (await trykk(/Kjøp låven|Bygg ut/)) {
              steg.push('klubb: nivå ' + (k.club.lv + 1) + ' (' + Math.round(nx.p / 1e6) + ' mill)');
              for (let t = 0; t < 10; t++) { // navnevindu ved første kjøp
                const nm = document.querySelector('#slip #kvNm');
                if (nm) { nm.value = 'Bø Countryklubb'; await W(300); await trykk(/Heng opp skiltet/); break }
                await W(400);
              }
            }
            await prim();
            return steg;
          }
          // 5) fyll tanken med brygg til Oslo (margin ~kr 700 per kur mot Oslo-prisen)
          await fyllTank();
          return steg;
        } catch (e) { return ['feil: ' + String(e && e.message || e).slice(0, 80)] }
      }) || [];
    } catch (_) { steg = ['feil: drift-transport'] }
    if (!steg) steg = ['feil: grind hang (240 s) — modal tømmes'];
    else if (steg.length && steg.every(s => !/^(feil|reiser|intro)/.test(s))) {
      // ferdig i bygda → hjem til Oslo igjen, så drift-syklusen (ru/pl/salg) kan gå som normalt
      try { await KE(() => { try { const kk = kvS(); if (kk && kk.here && typeof kvHome === 'function') kvHome() } catch (_) {} }) } catch (_) {}
    }
    if (steg.some(s => /^feil/.test(s))) { try { await globalThis.closeAll() } catch (_) {} }
    if (steg.length) {
      const grunn = steg.join(' ');
      if (grunn !== sistGrunn || !/^(ingen kv|rank |i Oslo|i Stavanger|reiser \(trv\)|venter: søkelys|veil )/.test(grunn)) ISAY('KVI-GRIND', steg);
      sistGrunn = grunn;
    }
    return steg;
  };
}
