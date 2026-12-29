// Hansen-vakt: flåte-vakt mot Hansen-telefonen. Ligger SIST i drift-imp.mjs sin lagliste
// (etter alle lag) så den wrapper den effektive handle/fallback. Flåten tyster aldri (husregel 2):
// rød (data-t=nei) lukker vanlige samtaler; kanNei-løse 616-samtaler (razzia/uskyldig) lukkes bare
// av grønt (svar) — etterfølges av «La det ligge» / «Legg på», aldri «Pek ut én»/«Tyst».
// Alis samtaler (.gunr / «ALI ·») røres aldri — han svarer selv. Idempotent per økt.
if (!globalThis.__hansenVakt) {
  globalThis.__hansenVakt = true;
  const G = globalThis;
  G.__hvN = {};
  // Hansen-familien har ' rh ' i #slip-klassen (rhTlf/rhM_). Alis jobbdialoger har ' gu ' — la dem passere.
  const erRh = inf => !!inf && /(^|\s)rh(\s|$)/.test(inf.cls || '') && !/(^|\s)gu(\s|$)/.test(inf.cls || '');
  // Telefon-skjermen (rhtlf, tom footer): alt skjer i .body med data-t-kanapper.
  // NB: spillet hacker veil.hidden under reise (CT_BUSY, src 36065) — .hidden leser false for lukkede
  // vinduer. Sjekk den rå attributten, ellers blir lukkede dialoger «zombier» som aldri forsvinner.
  const telefon = async () => tab.evaluate(async () => {
    const sov = ms => new Promise(r => setTimeout(r, ms));
    const vei = () => { const v = document.querySelector('#veil'); return v && !v.hasAttribute('hidden') };
    const s = vei() && document.querySelector('#slip');
    if (!s || !/rhtlf/.test(s.className)) return 'lukket';
    if (s.querySelector('.gunr') || /ALI ·|THE KIOSK/i.test((s.querySelector('.body') || {}).innerText || '')) return 'ali';
    const trykk = t => { const b = s.querySelector('[data-t="' + t + '"]'); if (b) { b.click(); return true } return false };
    const lukt = () => s.querySelector('.tut') || /OPPTATT|BUSY/i.test((s.querySelector('.body') || {}).innerText || '');
    const klikk = () => s.querySelector('.sagt,.klk');
    const blink = () => !!s.querySelector('.blink');
    if (lukt() || klikk()) { trykk('nei'); await sov(600); return vei() ? 'henger' : 'lagt-pa' }
    if (blink()) { // innkommende: nei, nei — kanNei-løse 616 svarer bare med grønt
      trykk('nei'); await sov(700);
      if (vei() && blink()) trykk('nei');
      if (vei() && blink()) { trykk('ja'); await sov(700); return vei() ? 'svar-star' : 'svar' }
      return vei() ? 'henger' : 'nei';
    }
    trykk('nei'); await sov(600); // ukjent tilstand: nei først, ellers svar
    if (!vei()) return 'nei';
    trykk('ja'); await sov(600);
    return vei() ? 'svar-star' : 'svar';
  });
  // Hansen-vinduer med footer: aldri tyste-knapper; foretrukkede trygge knapper først.
  const fot = inf => {
    const en = (inf.btns || []).filter(b => !b.dis);
    if (!en.length) return null;
    const utrygg = /tyst|snitch|pek ut|point at|dette er rotta|this is the rat|forræder|traitor/i;
    const trygge = en.filter(b => !utrygg.test(b.t || ''));
    if (!trygge.length) return null;
    const vil = [/la det ligge|let it go/i, /legg på|hang up/i, /jeg er lojal|i am loyal/i, /hvem var det|who was it/i,
      /skjønner|got it/i, /oppfør deg normalt|act normal/i, /greit|fine\b/i, /^bra$|^good$/i];
    for (const rx of vil) { const b = trygge.find(b => rx.test(b.t || '')); if (b) return b.i }
    return trygge[trygge.length - 1].i;
  };
  // telefon() svarer 'lukket' når den rå attributten viser at vinduet er borte (CT_BUSY-fellen).
  const lukketNå = () => tab.evaluate(() => { const v = document.querySelector('#veil'); return !v || v.hasAttribute('hidden') });
  const _h = G.handle, _fb = G.fallback;
  G.handle = async inf => {
    try {
      if (erRh(inf)) {
        if (await lukketNå()) return 'rh-borte'; // info2() kan løye under reise — vinduet er faktisk lukket
        const nk = (inf.cls || '') + '|' + (inf.title || '');
        G.__hvN[nk] = (G.__hvN[nk] || 0) + 1;
        if (G.__hvN[nk] > 60) return 'rh-gir-opp'; // sikkerhetsventil — la maskineriet ta det
        if (/rhtlf/.test(inf.cls || '')) {
          const r = await telefon();
          if (r === 'ali') return 'rh-ali'; // Ali svarer selv; aldri tastefelt
          return 'rh-tlf ' + r;
        }
        const i = fot(inf);
        if (i != null) return 'rh-fot [' + i + '] ' + await clickIdx(i);
        if (!(inf.btns || []).length) return 'rh-tom';
      }
    } catch (e) { G.EX_SAY && G.EX_SAY('HV err ' + String(e).slice(0, 80)) }
    return _h(inf);
  };
  G.fallback = async inf => {
    try { if (erRh(inf) && !(await lukketNå()) && !(inf.btns || []).filter(b => !b.dis).length) return 'rh-vakt' } catch (_) {}
    return _fb ? _fb(inf) : null;
  };
}
