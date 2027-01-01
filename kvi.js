// ---------- Kvinesdal-lag (lastes sist i drift-imp, etter ach3.js). ----------
// Tvt lag:
//  1) kviTick  — rene server-kall via spillets kdPost (ingen DOM): daglig vakt (mus) og
//     angrep i gjengkampen om bygda (atk) — helikopteret først (≥ 90 %), ellers sterkeste
//     ledige kort, mål med lavest makt. Aldri ved søkelys ≥ 85. LG_KVI_BRYGG=1: kjøp
//     muskelbrygg av Biffen når han selv selger (default av).
//  2) kviGrind — SPRINT: hele grinden i én økt (maks ~30 min), ikke ett steg per time.
//     Reise inn med Volvo → Biffens fem jobber (beste odds, bensinstasjonen bare ved
//     ≥ 60 %) → ordførerpapirer → klubbhuset (navn «Bø Countryklubb») → brygg-tank →
//     hjem igjen. Stubben tar imot oppdraget tidlig så bombekjøp i Russland teller,
//     og leverer når 20 russiske bomber er inne. Oslo-løpet: fyll tank FØR «Ta kampen»,
//     selging skjer i vanlig Oslo-syklus. Sprint stoppes bare av søkelys ≥ 95.
//     REISE HOME skjer automatisk når ingenting mer kan gjøres (alt gjort / venter på
//     bomber / kassa / 3-dagers cool etter feil jobb).
// Kassa-innskud er av som default: LG_TRIBUTE=1 (gang.mjs) og LG_PUMP=1 (drift-imp)
// skrur dem på igjen — pengene skal gå til ordfører/klubbhus i stedet.
// LG_KVI=0 slår av alt. Tilstand i spillets localStorage ('kvBot') per kort-profil.
{
  const KE = (fn, arg) => tab.evaluate(fn, arg);
  const ISAY = (...a) => { try { (globalThis.say || globalThis.EX_SAY || (() => {}))(...a) } catch (_) {} };
  let sistKvi = 0, sistGrind = 0;
  const KET = (fn, arg) => Promise.race([ // scenen kan henge i en modal som venter på klikk — aldri stall drift-sløyfen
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

  // ---- grind: SPRINT — løp til alt er gjort (se toppkommentar) ----
  globalThis.kviGrind = async () => {
    if (process.env.LG_KVI === '0') return null;
    if (Date.now() - sistGrind < 10 * 60e3) return null; // ny sprint tidligst etter 10 min
    sistGrind = Date.now();
    const t0 = Date.now();
    let siste = [];
    for (let i = 0; i < 60; i++) { // 60 steg er nok til hele grinden; 30 min hard grense
      if (Date.now() - t0 > 30 * 60e3) { ISAY('KVI-SPRINT', 'tidsgrense 30 min — fortsetter neste runde'); break }
      let r = null;
      try { r = await KET(sprintSteg) } catch (_) { r = ['feil: drift-transport'] }
      if (!r) r = ['feil: sprint hang (240 s) — modal tømmes'];
      if (r.some(s => /^feil/.test(s))) { try { await globalThis.closeAll() } catch (_) {} }
      if (r.length) { ISAY('KVI-SPRINT', r); siste = r }
      const grunn = r.join(' ');
      if (!grunn || /^(ingen spill|rank |ingen kv|i Stavanger|reiser|hjem|venter: søkelys|veil |i Oslo)/.test(grunn)) break;
      await new Promise(z => setTimeout(z, 4000));
    }
    return siste;
  };

  // Korreografi: spill-scener (kvIntro/kvJob/kvMayor/kvClub/kvBuy) ÅPNER modaler og
  // VENTER på klikk. Å await'e funksjonen før klikking gir dødlås — fyr derfor av
  // funksjonen først, klikk mens den venter, og vent så forsiktig på at den resolver.
  const sprintSteg = async () => {
    const W = ms => new Promise(r => setTimeout(r, ms));
    const kule = re => [...document.querySelectorAll('#slip footer button')]
      .find(b => re.test((b.textContent || '').trim()) && !b.disabled);
    const trykk = async (re, d = 700) => { const b = kule(re); if (!b) return false; b.click(); await W(d); return true };
    try {
      if (typeof S === 'undefined' || !S || S.over) return ['ingen spill S'];
      if ((S.rankIdx | 0) < 5) return ['rank ' + (S.rankIdx | 0) + ' — gudfar kreves'];
      if (!S.kv || typeof kvS !== 'function') return ['ingen kv-tilstand (Gudfar kreves)'];
      if ((S.heat | 0) >= 95) return ['venter: søkelys (heat ' + (S.heat | 0) + ')'];
      // Tving-reise til Russland når stubben venter på bomber (ruten veksler land — RU kommer for sjelden)
      const kviRuTur = async () => {
        const kart = () => document.querySelector('#slip [data-id="ru"], #slip [data-c="ru"], #slip .countrylist [data-id="ru"]');
        const reisK = () => [...document.querySelectorAll('#slip button')].find(b => /REIS HIT/i.test((b.textContent || '')) && !b.disabled);
        const ab = document.querySelector('#aBuy');
        if (ab && !ab.disabled) { ab.click(); await W(900); }
        for (let i = 0; i < 24; i++) {
          await W(600);
          const lk = kart();
          if (lk) { lk.click(); await W(700); }
          const reis = reisK();
          if (reis) { reis.click(); await W(400); return 'reiser til Russland etter bomber (stubben)'; }
          if (i === 8 && ab && !ab.disabled) ab.click(); // kartet kom kanskje ikke opp — prøv igjen
        }
        return 'feil: ru-tur fant ikke landskartet';
      };
      const veil = document.querySelector('#veil');
      if (!veil || !veil.hidden) {
        // resultatvindu fra forrige steg? lukk det og fortsett. Først Bø!-aktige knapper;
        // deretter kv-modaler (kvslip/#kvOkB/.kvopt) hvor som helst — klikk fram/tilbake —
        // men rør aldri ukjente driftsdialoger eller fareknapper
        for (let i = 0; i < 6; i++) {
          let b = kule(/^(Bø!|Æsj|OK|Javel|Spill videre)/i);
          if (!b) {
            const kvCtx = document.querySelector('#slip.kvslip, #slip #kvOkB, #slip .kvopt, #slip .kvfc');
            if (kvCtx) b = [...document.querySelectorAll('#slip footer button')]
              .find(x => !x.disabled && !/^(Avslutt|Gi opp|Nei|Legg på|Avbryt)/i.test((x.textContent || '').trim()));
          }
          if (!b) break; b.click(); await W(800);
        }
        const v2 = document.querySelector('#veil');
        if (!v2 || !v2.hidden) return ['veil åpen — drift tar dialogen'];
      }
      const k = kvS();
      const steg = [];
      const prim = async () => { // lukk resultatvinduer (Bø!/Æsj/Javel/OK/Spill videre)
        for (let i = 0; i < 8; i++) {
          const b = document.querySelector('#slip footer button.primary:not([disabled])') || kule(/^(Bø!|Æsj|OK|Javel|Spill videre)/i);
          if (!b) break; b.click(); await W(800);
        }
      };
      const fyrv = p => { try { if (p && p.catch) p.catch(() => {}) } catch (_) {} return p }; // fyr av og svelg feil
      const forsiktig = async (p, ms = 30000) => { // vent maks ms på at scenen resolver
        if (!p) return; try { await Promise.race([p, W(ms)]) } catch (_) {}
      };
      const klikkTil = async (re, forsok = 14, d = 500) => { // klikk til knappen finnes og er trykket
        for (let i = 0; i < forsok; i++) { if (await trykk(re)) return true; await W(d) }
        return false;
      };
      const hjem = txt => { try { if (typeof kvHome === 'function' && kvS() && kvS().here) kvHome() } catch (_) {} steg.push(txt || 'hjem til Oslo'); return steg };
      const fyllTank = async () => {
        if ((k.job | 0) < 1 || k.tank) return false;
        const pot = kvPot() | 0, pris = kvPris() | 0;
        if (pot < kvPotCap() * .6 || S.money < pot * pris * 3) return false;
        const p = fyrv(kvBuy());
        await klikkTil(/Fyll tanken/);
        await forsiktig(p); await prim();
        steg.push('brygg: tank fylt (' + kr(pot) + ' kurer à kr ' + kr(pris) + ')');
        return true;
      };
      // Terje ringer (første gang): generisk knapptur gjennom introkjeden (Bli med Terje
      // → reise → velkomstsca «Bø!») — klikk framover til modalene tar slutt.
      if (!k.on) {
        const iv = fyrv(kvIntro());
        for (let i = 0; i < 26; i++) {
          const b = [...document.querySelectorAll('#slip footer button')].find(x =>
            !x.disabled && !/^(Tilbake|Lukk|Nei|Avbryt|Legg på)/i.test((x.textContent || '').trim()));
          if (b) { b.click(); await W(900) } else await W(700);
          if (!document.querySelector('#slip') || !document.querySelector('#slip footer button')) break;
        }
        await forsiktig(iv, 20000); await prim();
        steg.push('intro');
        return steg
      }
      if (k.trv) return ['reiser (trv)'];
      const KEEP = 6e8; // samme buffer som før — VIF-forpliktelser
      if (!kvHere()) {
        await prim();
        if (kvOther()) return ['i Stavanger — turen til bygda må vente'];
        const P = (k.perm < 3) ? KV_PERM[k.perm | 0] : null;
        const nx = KV_CL[(k.club.lv | 0) + 1];
        // jobb4 tatt men bombene mangler i lageret = ingenting å gjøre i bygda — bli hjemme
        // (ping-pong Oslo↔bygda kaster 2 spilledager per runde og fenger drift med «SELG I OSLO»/«BØ!»)
        const bombeVenter = (k.job | 0) === 3 && k.st4 && (kvStubN() | 0) < KV_BN;
        const jobbKlar = k.job < 5 && S.day >= (k.cool | 0) && !bombeVenter;
        const vil = jobbKlar
          || (k.osl && k.osl.on && (k.job | 0) < 5)
          || (P && S.money > P.p + KEEP)
          || (nx && k.perm >= nx.q && S.money > nx.p + KEEP);
        if (!vil) {
          // stubben venter på bomber: tving en RU-tur (ruten veksler land og bombe ligger alltid i RU-utvalget)
          if (bombeVenter) { try { return [await kviRuTur()] } catch (e) { return ['ru-tur feil: ' + (e && e.message || e)] } }
          return ['i Oslo — alt gjort eller ingenting å bruke'];
        }
        try { try { window.__kviInn = Date.now() } catch (_) {} kvGo(1) } catch (_) {} // Volvo direkte (via=1 → ingen modal)
        return ['reiser til bygda (Volvo, 1 dag · gratis)'];
      }
      // 1) Oslo-løpet aktivt: fyll tank, ta kampen når det er jobb 5
      if (k.osl && k.osl.on && (k.job | 0) < 5) {
        const fyl = await fyllTank();
        if ((k.job | 0) === 4) {
          const p = fyrv(kvJob(4));
          await klikkTil(/Ta kampen/);
          await forsiktig(p); await prim();
          steg.push('jobb5: løpet tatt — 20 000 kurer først vinner Oslo');
          return steg;
        }
        if (fyl) return steg; // ellers fall gjennom til andre mål mens leveringen går
      }
      // 2) Biffens neste jobb
      if (k.job < 5 && S.day >= (k.cool | 0)) {
        const i = k.job | 0, J = KV_JOB[i];
        if (i === 3 && !k.st4) { // stubben — ta oppdraget nå, bomber telles fra ru-kjøp
          const p = fyrv(kvJob(3));
          await klikkTil(/Ta oppdraget/);
          await forsiktig(p); await prim();
          steg.push('jobb4: stubben tatt (20 bomber hentes i Russland)');
          return steg;
        }
        if (i === 3 && k.st4) {
          if ((kvStubN() | 0) >= KV_BN) {
            const p = fyrv(kvJob(3));
            await klikkTil(/Lever bombene/);
            await klikkTil(/La Biffen gjøre det/);
            await forsiktig(p); await prim();
            steg.push('jobb4: stubben står');
            return steg;
          }
          steg.push('jobb4: venter på bomber (' + (kvStubN() | 0) + '/20 ru)'); // fall gjennom til ordfører/klubb
        } else if (i === 4) { // Kampen om Oslo (løpet ikke startet ennå)
          await fyllTank();
          const p = fyrv(kvJob(4));
          await klikkTil(/Ta kampen/);
          await forsiktig(p); await prim();
          steg.push('jobb5: løpet tatt — 20 000 kurer først vinner Oslo');
          return steg;
        } else {
          const p = fyrv(kvJob(i));
          await W(900); // la scenen åpne
          if (i === 1) { // bensinstasjonen: velg beste kort, slåss bare ved ≥ 60 %
            await klikkTil(/Bli med/);
            let beste = null, bp = -1;
            for (const b of [...document.querySelectorAll('#slip .kvfc')]) {
              b.click(); await W(300);
              const v = parseFloat(((document.querySelector('#slip .kvdial b') || {}).textContent || '').replace(/[^\d.]/g, '')) || 0;
              if (v > bp) { bp = v; beste = b }
            }
            if (beste && bp >= 60) { beste.click(); await W(300); await klikkTil(/Slåss/); steg.push('jobb2: slår ved ' + bp + ' %') }
            else { await klikkTil(/Stikk av/); steg.push('jobb2: avstår (' + bp + ' %)') }
          } else { // statiske scener: velg høyeste sannsynlighet fra KV_JOB[i].o
            const valg = J.o.map((x, xi) => [x[1], xi, x[0]]).sort((a, b) => b[0] - a[0])[0];
            const lbl = (() => { try { const t = tx(valg[2]); return typeof t === 'string' && t ? t : '?' } catch (_) { return '?' } })();
            const b = document.querySelector('#slip .kvopt[data-x="' + valg[1] + '"]');
            if (b) { b.click(); await W(900); steg.push('jobb' + (i + 1) + ': «' + lbl + '» (' + Math.round(valg[0] * 100) + ' %)') }
          }
          await forsiktig(p); await prim();
          return steg;
        }
      }
      // 3) ordførerpapirer — bare når kassa på hånden tåler det
      if (k.perm < 3) {
        const P = KV_PERM[k.perm | 0];
        if (P && S.money > P.p + KEEP) {
          const p = fyrv(kvMayor());
          await klikkTil(/Gi ham/);
          await forsiktig(p); await prim();
          const tl = (() => { try { const t = tx(P.t); return typeof t === 'string' && t ? t : '?' } catch (_) { return '?' } })();
          steg.push('ordfører: ' + tl + ' (' + Math.round(P.p / 1e6) + ' mill)');
          return steg;
        }
      }
      // 4) klubbhuset — passiv inntekt + større kjele
      const nx = KV_CL[(k.club.lv | 0) + 1];
      if (nx && k.perm >= nx.q && S.money > nx.p + KEEP) {
        const p = fyrv(kvClub());
        await klikkTil(/Kjøp låven|Bygg ut/);
        steg.push('klubb: nivå ' + ((k.club.lv | 0) + 1) + ' (' + Math.round(nx.p / 1e6) + ' mill)');
        for (let t = 0; t < 12; t++) { // navnevindu ved første kjøp
          const nm = document.querySelector('#slip #kvNm');
          if (nm) { nm.value = 'Bø Countryklubb'; await W(300); await klikkTil(/Heng opp skiltet/); break }
          await W(400);
        }
        await forsiktig(p); await prim();
        return steg;
      }
      // 5) fyll tanken med brygg til Oslo (margin ~kr 700 per kur mot Oslo-prisen)
      if (await fyllTank()) return steg;
      // 6) ingenting gjenstår her (alt gjort / venter på bomber, kassa eller cool) → hjem
      return hjem((k.job | 0) < 5 ? 'hjem — venter (cool/bomber/kassa)' : 'hjem — alt gjort');
    } catch (e) { return ['feil: ' + String(e && e.message || e).slice(0, 80)] }
  };
}
