// ==UserScript==
// @name         Lopegutten Submit (skrivbare endepunkter)
// @namespace    lgg
// @version      1.4
// @description  Manuelle innsendinger til topplistene: 600 Makt, 602 Raskeste gudfar, 603 Ukens Oslo, 604 Tributt. Leseknapper for verifikasjon. Live-forslag på verdiene.
// @match        https://lopegutten.com/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(() => {
  'use strict';
  if (window.__lgSubmit) return; window.__lgSubmit = 1;

  // ---------- hjelpere ----------
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const kr = n => new Intl.NumberFormat('no-NO').format(Math.round(+n || 0));
  const månedSt = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1, 1, 5).getTime(); };
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  const lagre = () => {
    try { if (typeof store === 'object' && store) return { pid: store.get('hsPid') || localStorage.getItem('hsPid') || '', key: store.get('hsKey') || localStorage.getItem('hsKey') || '', navn: store.get('hsName') || localStorage.getItem('hsName') || '' }; } catch (_) { }
    return { pid: localStorage.getItem('hsPid') || '', key: localStorage.getItem('hsKey') || '', navn: localStorage.getItem('hsName') || '' };
  };
  const S_nå = () => { try { if (typeof S !== 'undefined' && S && !S.over) return S; } catch (_) { } return null; };
  const gidFra = () => {
    try {
      for (const k of ['saveI', 'save']) { const v = store.get(k); if (v && v.gid) return v.gid; if (v && v.S && v.S.gid) return v.S.gid; }
    } catch (_) { }
    return '';
  };
  const år = dag => { const d = new Date(1989, 10, 4); d.setDate(d.getDate() + (dag | 0)); return d.getFullYear(); };

  async function api(sti, body) {
    const r = await fetch('/api/' + sti, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
    const t = await r.text(); try { return JSON.parse(t); } catch (_) { return { raw: t.slice(0, 200) }; }
  }

  // ---------- panel ----------
  const css = document.createElement('style'); css.textContent = `
#lgSub{position:fixed;right:14px;bottom:14px;z-index:99999;font:12px/1.45 system-ui,sans-serif;color:#dfe6f3}
#lgSubKnapp{width:40px;height:40px;border-radius:50%;border:1px solid #2b3a55;background:#101828;color:#ffd34d;cursor:pointer;font-size:18px}
#lgSubBoks{width:300px;max-height:70vh;overflow:auto;background:#0b1220;border:1px solid #2b3a55;border-radius:10px;padding:10px;box-shadow:0 6px 24px #0008;display:none}
#lgSubBoks.åpen{display:block}
#lgSub h4{margin:8px 0 4px;color:#8fb4ff;font-size:11px;letter-spacing:.08em;text-transform:uppercase}
#lgSub .rad{display:flex;gap:6px;align-items:center;margin:4px 0}
#lgSub input,#lgSub select{flex:1;min-width:0;background:#0e1730;color:#dfe6f3;border:1px solid #2b3a55;border-radius:6px;padding:5px 6px;font:inherit}
#lgSub button.send{background:#1d4ed8;border:none;color:#fff;border-radius:6px;padding:5px 10px;cursor:pointer;font:inherit}
#lgSub button.les{background:#16305c;border:none;color:#9fc0ff;border-radius:6px;padding:4px 8px;cursor:pointer;font:inherit}
#lgSub button:disabled{opacity:.45;cursor:default}
#lgSub .svar{background:#0a0f1e;border:1px solid #223052;border-radius:6px;padding:5px;margin-top:4px;white-space:pre-wrap;word-break:break-word;max-height:110px;overflow:auto;color:#9fe3a0;font:11px/1.4 ui-monospace,monospace}
#lgSub .liste{margin-top:4px;font-size:11px}
#lgSub .liste .meg{color:#ffd34d}
#lgSub .liten{color:#7d8aa5;font-size:10px}
#lgSub .advarsel{color:#ff9f6b}
`; document.documentElement.appendChild(css);

  const rot = document.createElement('div'); rot.id = 'lgSub';
  rot.innerHTML = `<button id="lgSubKnapp" title="Submit-endepunkter">📤</button><div id="lgSubBoks">
    <div class="liten" id="lgSubStatus">…</div>
    <h4>600 · Makt (måned)</h4>
    <div class="rad"><input id="subMakt" inputmode="numeric" placeholder="makt"><button class="send" id="subMaktS">Send</button></div>
    <div class="liten">tar bare høyere makt · st = månedens 1. kl 01:05</div>
    <h4>602 · Raskeste gudfar</h4>
    <div class="rad"><input id="subGfd" inputmode="numeric" placeholder="spilledager"><button class="send" id="subGfdS">Send</button></div>
    <div class="liten">tar bare lavere (bedre) tid</div>
    <h4>603 · Ukens Oslo</h4>
    <div class="liten" id="subUkeInfo">uke: …</div>
    <div class="rad"><input id="subUke" inputmode="numeric" placeholder="ukegevinst (makt)"><button class="send" id="subUkeS">Send</button></div>
    <div class="liten">bare forbedringer · feil: week_over / slow</div>
    <h4>604 · Tributt (gjengen)</h4>
    <div class="rad"><input id="subTrib" inputmode="numeric" placeholder="beløp i kr (min 1000)"><button class="send" id="subTribS">Betal</button></div>
    <div class="rad">
      <button class="les" data-tp="10">10 %</button><button class="les" data-tp="50">50 %</button><button class="les" data-tp="100">100 %</button>
      <span class="liten" id="subTribInfo"></span>
    </div>
    <div class="liten">inn i GJENGKASSA · pengene er BORTE for alltid · gir respekt + teller på «Rikeste gjenger · totalt innbetalt»</div>
    <div class="liste" id="subGjengInfo">ØBB: …</div>
    <h4>Les (verifikasjon)</h4>
    <div class="rad"><button class="les" data-les="top">600</button><button class="les" data-les="fast">602</button><button class="les" data-les="uke">603</button><button class="les" data-les="mine">mine pos</button><button class="les" data-les="gjeng">604</button></div>
    <div class="liste" id="subListe"></div>
    <div class="svar" id="subSvar" hidden></div>
  </div>`;
  document.body.appendChild(rot);

  const $ = id => document.getElementById(id);
  const boks = $('lgSubBoks'), svar = $('subSvar'), liste = $('subListe'), status = $('lgSubStatus');
  const vis = (t, err) => { svar.hidden = false; svar.style.color = err ? '#ff9f9f' : '#9fe3a0'; svar.textContent = typeof t === 'string' ? t : JSON.stringify(t); };
  const tomSvar = () => { svar.hidden = true; };

  $('lgSubKnapp').onclick = () => { boks.classList.toggle('åpen'); tomSvar(); if (boks.classList.contains('åpen')) oppdaterStatus(); };

  function oppdaterStatus() {
    const { pid, navn } = lagre(); const S = S_nå(); const gid = gidFra();
    status.innerHTML = `pid ${esc(pid ? pid.slice(0, 6) + '…' : 'mangler')} · navn ${esc(navn || '?')} · gid ${esc(gid ? gid.slice(0, 6) + '…' : 'mangler')} ${S ? '' : '· <span class="advarsel">ikke i live spill (kan bare lese)</span>'}${S && S.godUsed ? ' · <span class="advarsel">GOD-flagg</span>' : ''}`;
  }

  // live-forslag hvert 3. sekund på tomme/urørte felter
  const rørt = new Set();
  for (const id of ['subMakt', 'subGfd', 'subUke']) { const el = $(id); el.addEventListener('input', () => rørt.add(id)); }
  setInterval(() => {
    const S = S_nå(); if (!S) return;
    if (!rørt.has('subMakt') && !$('subMakt').value && typeof makt === 'function') { try { const m = Math.round(makt()); if (m > 0) $('subMakt').value = m; } catch (_) { } }
    if (!rørt.has('subGfd') && !$('subGfd').value && (S.gfDay | 0) > 0) $('subGfd').value = S.gfDay | 0;
    if (!rørt.has('subUke') && !$('subUke').value) { /* ukegevinn hentes med uke-info under */ }
    oppdaterStatus();
  }, 3000);

  let ukeLukketMelding = '';
  async function ukeInfo() {
    const { pid } = lagre(); if (!pid) return null;
    const u = await api('uke.php?pid=' + encodeURIComponent(pid));
    const minPos = (u.mypos | 0) || null, minGain = (u.mine | 0) || 0;
    $('subUkeInfo').innerHTML = `uke ${esc(u.wk || '?')} · leder ${kr((u.rows || [])[0]?.gain || 0)}${minPos ? ` · min pos ${minPos} (${kr(minGain)})` : ' · ikke på lista'}${ukeLukketMelding ? ` · <span class="advarsel">${esc(ukeLukketMelding)}</span>` : ''}`;
    if (!rørt.has('subUke') && !$('subUke').value && minGain) $('subUke').value = minGain;
    return u;
  }
  ukeInfo().catch(() => { });
  setInterval(() => ukeInfo().catch(() => { }), 60000);

  // ---------- innsendinger ----------
  function grunnlag() {
    const { pid, key, navn } = lagre(); const S = S_nå(); const gid = gidFra();
    if (!pid || !key) { vis('Mangler pid/key — åpne spillet først.', true); return null; }
    if (!S) { vis('Ikke i et live spill — verdiene kan ikke hentes. Les-lister virker fortsatt.', true); return null; }
    return { pid, key, navn: navn || 'Onkel-Akan', S, gid };
  }

  $('subMaktS').onclick = async () => {
    tomSvar(); const g = grunnlag(); if (!g) return;
    const verdi = Math.round(+$('subMakt').value || 0); if (!verdi) { vis('Skriv en maktverdi.', true); return }
    if (g.S.godUsed && !confirm('Lagringen er god-flagget (S.godUsed) — serveren AVSLÅR. Send likevel?')) return;
    if (!confirm(`600 Makt: send ${kr(verdi)}?`)) return;
    const r = await api('submit.php', { pid: g.pid, gid: g.gid, name: g.navn, makt: verdi, rank: g.S.rankIdx | 0, dist: Object.keys(g.S.dist || {}).length, bad: 7, year: år(g.S.day), ts: Date.now(), end: år(g.S.day), god: !!g.S.godUsed, st: g.S.realStart || månedSt(), days: g.S.day | 0, gv: 2, key: g.key });
    vis(r); ukeInfo().catch(() => { });
  };

  $('subGfdS').onclick = async () => {
    tomSvar(); const g = grunnlag(); if (!g) return;
    const verdi = Math.round(+$('subGfd').value || 0); if (!verdi) { vis('Skriv spilledager (gfd).', true); return }
    if (!g.gid) { vis('Mangler gid (saveI/save) — 602 krever gid.', true); return }
    if (!confirm(`602 Raskeste gudfar: send ${kr(verdi)} dager for gid ${g.gid.slice(0, 6)}…?`)) return;
    const r = await api('submit.php', { pid: g.pid, gid: g.gid, name: g.navn, gfd: verdi, ts: Date.now(), god: !!g.S.godUsed, key: g.key });
    vis(r);
  };

  $('subUkeS').onclick = async () => {
    tomSvar(); const g = grunnlag(); if (!g) return;
    const u = await api('uke.php?pid=' + encodeURIComponent(g.pid));
    if (!u || !u.wk) { vis('Fant ikke gjeldende uke (uke.php).', true); return }
    const verdi = Math.round(+$('subUke').value || 0); if (!verdi) { vis('Skriv en ukegevinst.', true); return }
    if (!confirm(`603 Ukens Oslo: send ${kr(verdi)} for ${u.wk}?`)) return;
    const r = await api('submit.php', { pid: g.pid, gid: g.gid, name: g.navn, makt: verdi, rank: g.S.rankIdx | 0, dist: Object.keys(g.S.dist || {}).length, bad: 7, year: år(g.S.day), ts: Date.now(), end: år(g.S.day), god: !!g.S.godUsed, st: g.S.realStart || månedSt(), days: g.S.day | 0, wk: u.wk, gv: 2, key: g.key });
    if (r && r.ok) { ukeLukketMelding = ''; vis(r); }
    else if (r && /week_over/i.test(JSON.stringify(r))) { ukeLukketMelding = 'uken tar ikke imot'; vis('Uken er LUKKET for innsending (serveren: week_over). Ukens Oslo åpner når neste uke starter — fylles automatisk av uke-vakten. Lese-knappen «603» viser lista.', true); }
    else if (r && /slow/i.test(JSON.stringify(r))) vis('Avslått: for liten forbedring (serveren krever en viss margin oppover).', true);
    else vis('Avslått: ' + feilTekst(r), true);
    ukeInfo().catch(() => { });
  };

  const feilTekst = r => { try { if (typeof gErr === 'function') return gErr(r); } catch (_) { } return (r && (r.err || r.error)) || 'ukjent feil'; };

  $('subTribS').onclick = async () => {
    tomSvar(); const S = S_nå();
    if (typeof gPost !== 'function') { vis('gPost finnes ikke i denne konteksten.', true); return }
    let a = Math.floor(+$('subTrib').value || 0);
    if (S) a = Math.min(a, Math.floor(S.money));
    if (a < 1000) { vis('Minst 1000 kr (og du må ha pengene).', true); return }
    if (!confirm(`Betal ${kr(a)} kr inn i gjengkassa?\n\nPengene er BORTE for alltid — du får dem aldri tilbake.\nDu får respekt (Månedens gjenger) og det teller på «Rikeste gjenger · totalt innbetalt».`)) return;
    try {
      const r = await gPost('tribute', { amount: a });
      if (r && r.ok) { vis(`Betalt inn: ${kr(r.amount)} kr er nå i gjengkassa (borte fra deg). ` + JSON.stringify(r).slice(0, 150)); if (S) { S.money -= r.amount; try { render() } catch (_) { } } gjengInfo().catch(() => { }); }
      else vis('Avslått: ' + feilTekst(r), true);
    } catch (e) { vis('Tributt-feil: ' + e, true); }
  };
  for (const tp of rot.querySelectorAll('[data-tp]')) tp.onclick = () => { const S = S_nå(); if (!S) { vis('Ikke i live spill — ingen kasse å ta prosent av.', true); return } $('subTrib').value = Math.floor(S.money * (+tp.dataset.tp) / 100); };
  setInterval(() => { const S = S_nå(); $('subTribInfo').textContent = S ? `kasse: ${kr(S.money)} kr` : ''; }, 3000);

  // ---------- gjenglistene (604): ØBB på måned + totalt ----------
  const ossGjeng = r => /bad\s*boys|øverlykkja/i.test(r.name || r.n || '') || String(r.tag || r.t || '').toUpperCase() === 'ØBB';
  const gjengVerdi = r => r.kr ?? r.money ?? r.value ?? r.v ?? r.cash ?? r.gain ?? r.pts ?? 0;
  async function hentGjeng() {
    try { if (typeof gPost === 'function') return await gPost('lists'); } catch (_) { }
    return await api('gjeng.php', { a: 'lists' });
  }
  const gRendr = lst => (lst || []).slice(0, 20).map((r, i) => {
    const nm = r.name || r.n || '?'; const j = ossGjeng(r) ? ' class="meg"' : '';
    return `<div${j}>${i === 0 ? '♛ ' : ''}${i + 1}. ${esc(nm)} — ${kr(gjengVerdi(r))}</div>`;
  }).join('') || '<i>tom</i>';
  let kasseLinje = '';
  async function gjengInfo() {
    const [L, me] = await Promise.all([hentGjeng(), (async () => { try { return typeof gPost === 'function' ? await gPost('me') : await api('gjeng.php', { a: 'me' }); } catch (_) { return null } })()]);
    if (!L || typeof L !== 'object') { $('subGjengInfo').textContent = 'ØBB: fant ikke gjenglistene'; return null }
    const finn = lst => { const i = (lst || []).findIndex(ossGjeng); return i >= 0 ? `${i + 1}. plass (${kr(gjengVerdi(lst[i]))} kr)` : 'ikke på lista'; };
    const g = me && me.gang;
    if (g) kasseLinje = `kasse: ${kr(g.kasse || 0)} kr · innbetalt totalt: ${kr(g.paid || 0)} kr`;
    $('subGjengInfo').innerHTML = `ØBB · rikest denne måneden: ${esc(finn(L.richMonth))} · totalt gjennom tidene: ${esc(finn(L.rich))}${kasseLinje ? `<div class="liten">${esc(kasseLinje)}</div>` : ''}`;
    return L;
  }
  gjengInfo().catch(() => { });
  setInterval(() => { if (boks.classList.contains('åpen')) gjengInfo().catch(() => { }); }, 60000);

  // ---------- les-lister ----------
  const visListe = (tittel, rader, egenTest) => {
    const meg = egenTest || (() => false);
    liste.innerHTML = `<b>${esc(tittel)}</b>` + (rader || []).slice(0, 20).map((r, i) => {
      const nm = r.name || r.navn || r.u || '?'; const v = r.gain ?? r.makt ?? r.gfd ?? r.pts ?? '?';
      const j = meg(r) ? ' class="meg"' : '';
      return `<div${j}>${i === 0 ? '♛ ' : ''}${i + 1}. ${esc(nm)} — ${kr(v)}</div>`;
    }).join('') || '<i>tom</i>';
  };
  const minNavn = () => (lagre().navn || '').toLowerCase();

  for (const b of rot.querySelectorAll('[data-les]')) b.onclick = async () => {
    tomSvar(); const { pid } = lagre(); const k = b.dataset.les;
    try {
      if (k === 'top') { const j = await api('top.php?pid=' + encodeURIComponent(pid)); visListe('600 · Makt (måned)', j.rows || j.list, r => (r.name || '').toLowerCase() === minNavn()); }
      else if (k === 'fast') { const j = await api('fast.php?pid=' + encodeURIComponent(pid)); visListe('602 · Raskeste gudfar', j.rows || j.list, r => (r.name || '').toLowerCase() === minNavn()); }
      else if (k === 'uke') { const j = await api('uke.php?pid=' + encodeURIComponent(pid)); visListe('603 · Ukens Oslo ' + (j.wk || ''), j.rows, r => (r.name || '').toLowerCase() === minNavn()); }
      else if (k === 'mine') { const j = await api('uke.php?a=mine&pid=' + encodeURIComponent(pid)); liste.innerHTML = `<b>Mine plasseringer</b>` + ((j.weeks || []).map(w => `<div>uke ${esc(w.wk)}: pos ${esc(w.pos)}</div>`).join('') || '') + ((j.months || []).map(m => `<div>måned ${esc(m.s || m.m)}: pos ${esc(m.pos)}</div>`).join('') || '<i>ingen ennå</i>'); }
      else if (k === 'gjeng') { const L = await hentGjeng(); liste.innerHTML = `<b>604 · Rikest denne måneden</b>${gRendr(L.richMonth)}<b style="display:block;margin-top:6px">604 · Rikeste gjenger (totalt gjennom tidene)</b>${gRendr(L.rich)}<b style="display:block;margin-top:6px">Månedens gjenger (respekt)</b>${gRendr(L.month)}`; }
    } catch (e) { vis('Lesefeil: ' + e, true); }
  };

  console.log('[lgSubmit] klar — 📤 nede til høyre');
})();
