// ==UserScript==
// @name         Løpegutten toppliste-styring
// @namespace    lopegutten
// @version      2.1
// @description  Manuelt panel: makt/gfd/ukens til submit.php, tributt, og alle Tekst-TV-listene (600–606, fame, Rekordsalg, Spania/KRS/Stavanger) som nedtrekkslister. Viser gid. Onkel-Akan er markert på alle lister, med frist-nedtelling på 600/603.
// @match        https://lopegutten.com/*
// @grant        none
// ==/UserScript==
(function () {
  'use strict';
  const HS_FALL = (typeof HS_API !== 'undefined' && HS_API) || '/api';

  // ---------- CSS ----------
  const css = document.createElement('style');
  css.textContent = `#lgtopp{position:fixed;right:10px;bottom:10px;z-index:99999;font:11px/1.6 monospace;background:#0b0c12ee;color:#e8e8ef;border:1px solid #ffd400;border-radius:8px;padding:8px 10px;min-width:280px;max-width:340px}
#lgtopp h4{margin:0 0 4px;font:900 12px monospace;color:#ffd400;letter-spacing:.08em;cursor:pointer}
#lgtopp .id{color:#19d3c5;margin-bottom:1px}
#lgtopp .gid{color:#ffd400;margin-bottom:4px;word-break:break-all}
#lgtopp .gid small{color:#8890b8}
#lgtopp label{display:block;margin:4px 0 1px;color:#aab}
#lgtopp input{width:100%;box-sizing:border-box;font:11px monospace;background:#141820;color:#fff;border:1px solid #3a3d55;border-radius:4px;padding:3px 6px}
#lgtopp button{font:11px monospace;background:#1b1d2a;color:#e8e8ef;border:1px solid #3a3d55;border-radius:5px;padding:3px 8px;margin:3px 2px 0 0;cursor:pointer}
#lgtopp button:hover{border-color:#ffd400}
#lgtopp button.go{background:#5dfa8d;color:#000;border-color:#5dfa8d;font-weight:700}
#lgtopp button:disabled{opacity:.45;cursor:default}
#lgtopp .msg{margin-top:5px;color:#ffd400;word-break:break-all;white-space:pre-wrap}
#lgtopp .hint{color:#778;margin-top:3px;font-size:10px}
#lgtopp .ok{color:#5dfa8d}.bad{color:#ff6b6b}
#lgtopp.hidden .body{display:none}
#lgtopp details{border:1px solid #3a3d55;border-radius:6px;margin:4px 0 0;background:#141824}
#lgtopp summary{cursor:pointer;padding:4px 8px;font-weight:700;list-style:none;display:flex;justify-content:space-between;gap:6px;align-items:baseline}
#lgtopp summary::-webkit-details-marker{display:none}
#lgtopp summary:before{content:'▶';color:#8890b8;margin-right:6px;font-size:9px}
#lgtopp details[open] summary:before{content:'▼'}
#lgtopp .linfo{color:#8890b8;font-weight:400;font-size:10px;white-space:nowrap}
#lgtopp .lbody{max-height:240px;overflow-y:auto;border-top:1px dashed #3a3d55;margin-top:3px;padding:3px 0}
#lgtopp .lrow{display:flex;justify-content:space-between;gap:6px;padding:1px 8px;font-size:10.5px}
#lgtopp .lrow.me{color:#ffd400}
#lgtopp .lrow.onkel{color:#5dfa8d;font-weight:700}
#lgtopp .lrow .ltag{color:#19d3c5}
#lgtopp .lhead{color:#8890b8;padding:2px 8px;font-size:10px}
#lgtopp .lsub{color:#19d3c5;padding:3px 8px 1px;font-weight:700;font-size:10px}`;
  document.head.appendChild(css);

  // ---------- DOM ----------
  const el = document.createElement('div');
  el.id = 'lgtopp';
  el.innerHTML = `
  <h4 id="lgToppT">☰ TOPPLISTER</h4>
  <div class="body">
    <div class="id" id="lgId">…</div>
    <div class="gid" id="lgGidVis">Gid: …</div>

    <label>Makt (nr. 1 no: <span id="lgMakt1">?</span>)</label>
    <input id="lgMakt" placeholder="tom = makt() nå">
    <label>Gudfar-dag / gfd (nr. 1 no: <span id="lgGfd1">?</span>)</label>
    <input id="lgGfd" placeholder="tom = S.gfDay">
    <label>Gid (tom = finn automatisk fra saveI/save)</label>
    <input id="lgGid" placeholder="…">
    <button class="go" id="lgSend">Send til submit.php</button>

    <div style="border-top:1px dashed #3a3d55;margin:6px 0"></div>

    <div id="lgGj">gjeng: …</div>
    <label>Tributt-beløp (kr)</label>
    <input id="lgTrib" placeholder="f.eks. 2000000000000">
    <button data-tr="1000000000">1 mrd</button>
    <button data-tr="10000000000">10 mrd</button>
    <button data-tr="100000000000">100 mrd</button>
    <button data-tr="auto">Til #1 +10&nbsp;%</button>
    <button class="go" id="lgTGo">Tributter</button>
    <div id="lgLeft" class="hint"></div>

    <div style="border-top:1px dashed #3a3d55;margin:6px 0"></div>
    <div id="lgUk">ukens: …</div>
    <button class="go" id="lgUkGo" style="display:none">Send ukens-makt til 603</button>
    <div class="hint">603 er nå «Ukas beste» (makt tjent pr. uke) og telles av serveren fra vanlige makt-submits. Egne submits gjelder bare mens et Ukens Oslo-spill pågår.</div>

    <div style="border-top:1px dashed #3a3d55;margin:6px 0"></div>
    <div id="lgLister"></div>

    <div style="border-top:1px dashed #3a3d55;margin:6px 0"></div>
    <button id="lgStat">Vis min status</button>
    <div class="msg" id="lgMsg"></div>
    <div class="hint">Regler serveren følger: kun forbedringer godtas (høyere makt, lavere gfd) ·
    gfd bindes til gid fra spillet som ga den · bad er nå bitmask (1 Slå Svensken, 2 Operasjon Tusenår, 4 Gudfar ved tusenårsskiftet) ·
    st = S.realStart · tributt-tak pr. medlem/dag.</div>
  </div>`;
  document.body.appendChild(el);
  el.classList.add('hidden'); // standard: bare toppbaren vises — klikk for å folde ut
  el.querySelector('#lgToppT').onclick = () => el.classList.toggle('hidden');

  const $ = id => el.querySelector(id);
  const msg = (t, cls) => { const m = $('#lgMsg'); m.textContent = t || ''; m.className = 'msg' + (cls ? ' ' + cls : ''); };
  const kr = n => n >= 1e12 ? (n / 1e12).toFixed(1) + ' bn' : n >= 1e9 ? (n / 1e9).toFixed(1) + ' mrd' : n >= 1e6 ? (n / 1e6).toFixed(0) + ' mill' : String(n);
  const dag = n => n >= 1e4 ? kr(n) : String(n);

  const api = async (path, body) => {
    const r = await fetch(HS_FALL + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const t = await r.text();
    try { return JSON.parse(t) } catch (_) { return { ok: false, err: 'HTTP ' + r.status } }
  };
  const get = async path => {
    const r = await fetch(HS_FALL + path, { cache: 'no-store' });
    const t = await r.text();
    try { return JSON.parse(t) } catch (_) { return { ok: false, err: 'HTTP ' + r.status } }
  };
  const pidS = () => encodeURIComponent(hsPid());

  // ---------- identitet ----------
  function identitet() {
    let s = '?';
    try { s = `${hsName()} · pid ${String(hsPid()).slice(0, 8)}…${store.get('gjTag') ? ' · ' + store.get('gjTag') : ''}`; } catch (_) {}
    $('#lgId').textContent = 'Som: ' + s;
  }

  // ---------- gid automatikk ----------
  // store.get() returnerer allerede objekter (JSON-parsed i spillet) – tåle både objekt og gammel streng.
  function lesSlot(k) {
    try {
      const raw = typeof store !== 'undefined' && store && store.get(k);
      if (!raw) return null;
      const s = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return s && s.S ? s.S : s;
    } catch (_) { return null }
  }
  function finnGid() {
    const manuell = $('#lgGid').value.trim();
    if (manuell) return { gid: manuell, fra: 'manuell' };
    for (const k of ['saveI', 'save']) {
      const s = lesSlot(k);
      if (s && s.gfDay != null && s.gid) return { gid: s.gid, fra: k };   // slotten som eier gfd
    }
    try { if (typeof S !== 'undefined' && S && S.gid) return { gid: S.gid, fra: 'spill' }; } catch (_) {}
    return { gid: '', fra: '?' };
  }
  function visGid() {
    const g = finnGid();
    $('#lgGidVis').innerHTML = g.gid ? `Gid: ${g.gid} <small>(${g.fra})</small>` : 'Gid: ikke funnet <small>(åpne spillet først)</small>';
    if (!$('#lgGid').placeholder || $('#lgGid').placeholder === '…') $('#lgGid').placeholder = g.gid || '…';
  }

  // ---------- sesong-sikker st (fallback utenfor spill) ----------
  function sesongSt() {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1, 1, 5).getTime(); // 1. i måneden 01:05
  }
  const iSpill = () => { try { return !!(typeof S !== 'undefined' && S && !S.over) } catch (_) { return false } };
  function sluttÅr() { // spillet sender end = årstall ved spillslutt, 0 underveis
    try { if (iSpill()) return S.over ? dayDate(S.day).getFullYear() : 0 } catch (_) {}
    const s = lesSlot('saveI') || lesSlot('save');
    try { if (s && s.day != null && typeof dayDate === 'function') return dayDate(s.day).getFullYear() } catch (_) {}
    return 2000;
  }
  function gfBad() {
    try {
      if (!iSpill()) return 7; // 1|2|4 – samme som gammel manuell submit
      const g = { swe: !!(S.swe && S.swe.done === 'win'), trial: !!(S.case && ['free', 'shut', 'deal'].includes(S.case.done)), y2k: false };
      if (typeof gfBadges === 'function') return gfBadges() | 0;
      return (g.swe ? 1 : 0) | (g.trial ? 2 : 0) | (g.y2k ? 4 : 0);
    } catch (_) { return 0 }
  }

  // ---------- submit (samme felt som spillets hsEntry + gfd/gv-wrapperne) ----------
  function byggBody(maktV) {
    let yr = 2000, days = 3652, dist = 6, rank = 5, st = sesongSt(), god = false, gv = 2, wk = null;
    if (iSpill()) {
      try { yr = dayDate(S.day).getFullYear() } catch (_) {}
      days = S.day | 0;
      dist = Object.keys(S.dist || {}).length;
      rank = S.rankIdx | 0;
      st = S.realStart || sesongSt();
      god = !!S.godUsed;
      gv = S.rules != null ? (S.rules >= 2 ? 2 : 1) : 2;
      wk = S.wk || null;
    }
    const g = finnGid();
    const body = {
      pid: hsPid(), gid: g.gid, name: hsName(), makt: maktV, rank, dist, bad: gfBad(),
      year: yr, ts: Date.now(), end: sluttÅr(), god, st, days, gv, key: hsKey()
    };
    const gfdInp = String($('#lgGfd').value).replace(/\D/g, '');
    if (gfdInp) body.gfd = Math.max(1, Number(gfdInp) | 0);
    else { const sI = lesSlot('saveI'), sS = lesSlot('save'); const gf = (sI && sI.gfDay != null ? sI.gfDay : sS && sS.gfDay != null ? sS.gfDay : (iSpill() && S.gfDay != null ? S.gfDay : null)); if (gf != null) body.gfd = Math.max(1, gf | 0) }
    if (wk) body.wk = wk;
    return body;
  }

  $('#lgSend').onclick = async () => {
    const maktInp = String($('#lgMakt').value).replace(/\D/g, '');
    let maktV = maktInp ? Number(maktInp) : 0;
    if (!maktV && iSpill() && typeof makt === 'function') { try { maktV = makt() | 0 } catch (_) {} }
    if (!maktV) return msg('makt mangler (fyll inn, eller åpne et spill)', 'bad');
    const body = byggBody(maktV);
    if (body.gfd && !body.gid) return msg('gfd oppgitt, men fant ikke gid', 'bad');
    if (!confirm(`Submit for ${hsName()}?\nmakt ${maktV}${body.gfd ? ' · gfd ' + body.gfd : ''}${body.wk ? ' · ukens ' + body.wk : ''} · gid ${body.gid || '(mangler!)'}`)) return;
    msg('sender…');
    try {
      const r = await api('/submit.php', body);
      if (!r.ok) return msg('avvist: ' + (r.err === 'name_taken' ? 'navnet er tatt på Norgeslista' : r.err === 'god' ? 'god-mode-spill godtas ikke' : (r.err || JSON.stringify(r))), 'bad');
      let t = `ok${r.old ? ' — MEN old:true (st utenfor sesongen? ignorer…)' : ''}`;
      try {
        const [t6, f6] = await Promise.all([get('/top.php?pid=' + pidS()), get('/fast.php?pid=' + pidS())]);
        if ((t6.rows || [])[0]) $('#lgMakt1').textContent = `${t6.rows[0].makt} (${t6.rows[0].name})`;
        if ((f6.rows || [])[0]) $('#lgGfd1').textContent = `${f6.rows[0].gfd} (${f6.rows[0].name})`;
        t += `\n600: ${t6.mypos ? 'pos ' + t6.mypos : 'ikke på lista'} · 602: ${f6.mypos ? 'pos ' + f6.mypos : 'ikke på lista'}${r.fpos ? ` (602 tidl. pos ${r.fpos}, best ${r.fbest || '?'})` : ''}`;
      } catch (_) {}
      msg(t, r.old ? 'bad' : 'ok');
    } catch (e) { msg('feil: ' + e.message, 'bad'); }
  };

  // ---------- gjeng ----------
  async function gjengMe() {
    try {
      const r = await api('/gjeng.php', { a: 'me', pid: hsPid(), key: hsKey(), pname: hsName() });
      if (r && r.ok && r.gang) {
        const resp = r.respCap != null ? ` · respekt i dag ${r.respToday | 0}/${kr(r.respCap)}` : '';
        $('#lgGj').textContent = `${r.gang.tag} ${nob(r.gang.name) || r.gang.name} · kasse ${kr(r.gang.kasse)} · betalt ${kr(r.gang.paid)}${resp}`;
        return r.gang;
      }
      $('#lgGj').textContent = 'ingen gjeng';
    } catch (_) { $('#lgGj').textContent = 'gjeng-feil'; }
    return null;
  }

  async function rikListe() {
    const r = await api('/gjeng.php', { a: 'lists', pid: hsPid(), key: hsKey(), pname: hsName() });
    return r && r.ok ? r : null;
  }

  el.querySelectorAll('[data-tr]').forEach(b => b.onclick = () => {
    const v = b.dataset.tr;
    if (v === 'auto') autoBelop(); else $('#lgTrib').value = v;
  });

  async function autoBelop() {
    msg('sjekker rik-lista…');
    const L = await rikListe();
    if (!L || !L.rich || !L.rich.length) return msg('fikk ikke lista', 'bad');
    const topp = L.rich[0], meg = L.rich.find(g => g.me) || { v: 0 };
    const mal = Math.ceil(topp.v * 1.1 / 1e9) * 1e9;   // mål = #1 + 10 %, avrundet til mrd
    const a = Math.max(0, mal - meg.v);
    $('#lgTrib').value = a;
    msg(`#1 er ${topp.tag} ${kr(topp.v)} · du ${kr(meg.v)} → tributter ${kr(a)}`);
  }

  $('#lgTGo').onclick = async () => {
    const a = Math.floor(Number(String($('#lgTrib').value).replace(/\D/g, '')) || 0);
    if (a < 1000) return msg('beløp for lite (min 1000)', 'bad');
    if (!confirm(`Tributter ${kr(a)} fra ${hsName()}?`)) return;
    msg('sender…');
    try {
      const r = await api('/gjeng.php', { a: 'tribute', pid: hsPid(), key: hsKey(), pname: hsName(), amount: a });
      if (!r.ok) return msg('avvist: ' + (r.err === 'tcap' ? 'dagens tributt-tak nådd' : (r.err || '?')), 'bad');
      $('#lgLeft').textContent = `igjen i dag: ${kr(r.left)} · gjeng respekt: ${r.resp || 0}`;
      msg(`ok — ${kr(r.amount)} innbetalt`, 'ok');
      gjengMe();
    } catch (e) { msg('feil: ' + e.message, 'bad'); }
  };

  // ---------- 603: Ukens Oslo (S.wk) / Ukas beste (gain) ----------
  async function ukeMe() {
    let d = null;
    try { d = await get('/uke.php?pid=' + pidS()) } catch (_) {}
    const b = $('#lgUk'), go = $('#lgUkGo');
    const iUke = iSpill() && S.wk;
    if (d && !d.err && (d.rows || []).some(x => x.gain != null)) {
      // Ukas beste (603): makt tjent pr. uke, server-beregnet
      b.innerHTML = `ukas beste: uke ${d.no || '?'}${d.final ? ' (ferdig)' : ''} · din +${kr(d.mine | 0)}${d.mypos ? ` · pos ${d.mypos}` : ' · ikke med'}`;
      go.style.display = 'none';
    } else if (d && d.on) {
      // Ukens Oslo pågår
      b.innerHTML = `ukens oslo: uke ${d.no || '?'} (${d.wk || '?'}) · ${d.players || 0} spillere · ${d.tries || 0} forsøk${d.mypos ? ` · du pos ${d.mypos}` : ''}`;
      go.style.display = iUke ? '' : 'none';
      go.disabled = !iUke;
    } else if (iUke) {
      b.textContent = `ukens oslo: i spillet (uke ${S.wk})`;
      go.style.display = ''; go.disabled = false;
    } else {
      b.textContent = 'ingen uke-data';
      go.style.display = 'none';
    }
    return d;
  }
  $('#lgUkGo').onclick = async () => {
    if (!iSpill() || !S.wk) return msg('ikke i et ukens-spill', 'bad');
    let m = 0; try { m = typeof makt === 'function' ? makt() | 0 : (S.makt | 0) } catch (_) {}
    if (!m) return msg('makt er 0', 'bad');
    if (!confirm(`Ukens Oslo ${S.wk}:\nmakt ${m} for ${hsName()}?`)) return;
    msg('sender…');
    const body = byggBody(m);
    try {
      const r = await api('/submit.php', body);
      if (!r.ok) return msg('avvist: ' + (r.err === 'week_over' ? 'uka er over' : (r.err || JSON.stringify(r))), 'bad');
      msg(`ok — 603: pos ${r.wpos || '?'} · beste makt ${kr(r.wbest || m)} · forsøk ${r.tries || '?'}`, 'ok');
      ukeMe();
    } catch (e) { msg('feil: ' + e.message, 'bad'); }
  };

  // ---------- topplistene: nedtrekkslister (lukket som standard, som Tekst-TV) ----------
  const esc = t => String(t).replace(/[&<>"/]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '/': '&#47;' }[c]));
  // Onkel-Akan skal være nr 1 overalt — marker raden hans og vis posisjonen hans i sammendraget
  const ONKEL = /onkel/i;
  const omIgjen = t => { const s = (t | 0) - Date.now() / 1000; if (s <= 0) return 'nå'; const m = Math.round(s / 60); return m >= 60 ? Math.floor(m / 60) + 't' + (m % 60) + 'm' : m + 'm' };
  // flere serverfelt og spill-konstanter er lokaliserte objekter {no,en} nå
  const nob = v => (v && typeof v === 'object' && 'no' in v) ? (v.no ?? '') : v;
  const rangNavn = i => { try { return nob(RANKS[Math.max(0, Math.min(5, i | 0))].name) } catch (_) { return '' } };
  const ktsNår = t => { try { const d = new Date(t * 1000); return d.toLocaleDateString('nb-NO', { day: '2-digit', month: '2-digit' }) + ' kl. ' + d.toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' }) } catch (_) { return '' } };
  const post = { krs: () => api('/krsliste.php', { a: 'top', pid: hsPid(), key: hsKey() }), sp: () => api('/spliste.php', { a: 'top', pid: hsPid(), key: hsKey() }), stv: () => api('/oljebaron.php', { a: 'top', pid: hsPid(), key: hsKey() }), gfl: () => api('/gfniva.php', { a: 'top', pid: hsPid(), key: hsKey() }), rk: () => api('/rekord.php', { a: 'top', pid: hsPid(), rk: iSpill() ? (S.rankIdx | 0) : 1 }) };
  const LISTER = [
    { id: '600', navn: '600 Norgeslista', url: '/top.php?pid=P', v: 'makt', fmt: kr, ekstra: x => (x.champ ? '★' + (x.champ > 1 ? x.champ : '') + ' ' : '') + (nob(x.rankName) || rangNavn(x.rank)) + (x.god ? ' · gud' : '') },
    { id: 'fame', navn: 'Berømmelse (all time)', url: '/fame.php?pid=P', v: 'pts', fmt: kr, fot: d => d.climber ? `klatrer: ${d.climber.name} ${kr(d.climber.pts)}` : '' },
    { id: '601', navn: '601 Gudfedrene (hall)', url: '/hall.php', hall: true },
    { id: '602', navn: '602 Raskeste gudfar', url: '/fast.php?pid=P', v: 'gfd', fmt: dag },
    { id: '603', navn: '603 Ukas beste / Ukens Oslo', url: '/uke.php?pid=P', uke: true },
    { id: 'm604', navn: '604 Månedens gjenger', post: 'gjeng', del: d => [['Månedens gjenger', d.month, x => kr(x.v), x => nob(x.rankName) || (x.n != null ? x.n + '/8' : '')]] },
    { id: 'r604', navn: '604 Rikeste gjeng', post: 'gjeng', del: d => [['Rikeste gjeng', d.rich, x => 'kr ' + kr(x.v), x => nob(x.rankName) || ''], ['Rikeste denne måneden', d.richMonth, x => 'kr ' + kr(x.v), x => '']] },
    { id: 'k604', navn: '604 Gjengranger', post: 'gjeng', del: d => [['Gjengranger', d.ranks, x => kr(x.v), x => nob(x.rankName) || (x.n != null ? x.n + '/8' : '')]] },
    { id: 'sp', navn: '605 Spania · hasj', post: 'sp', del: d => [['Mest tjent', d.top, x => kr(x.pf), x => ''], ['Gjengene', (d.gangs || []).map(g => ({ ...g, name: g.name || g.tag })), x => kr(x.pf), x => (x.n != null ? x.n + ' stk' : '')]] },
    { id: 'krs', navn: '605 Kristiansand', post: 'krs', del: d => [['Raskest', d.fast, x => (x.days | 0) + ' dager', x => ''], ['De 10 første', d.first, x => ktsNår(x.first), x => ''], ['Gjengene', d.gangs, x => (x.n | 0) + ' stk', x => '']] },
    { id: 'stv', navn: 'Stavanger · Oljebaronene', post: 'stv', del: d => [['Byggene', d.top, x => kr(x.val), x => (x.bn ? x.bn + ' ' : '') + (x.done ? '✔' : '')]] },
    { id: 'gfl', navn: '606 Gudfedrenes råd', post: 'gfl', del: d => [['★ nivåer', d.rows, x => '★ ' + (x.lv | 0), x => (x.lv >= 4 ? 'Don' : '')]] },
    { id: 'rk', navn: 'Rekordsalg', post: 'rk', rk: true, del: d => [['Størst', d.rows, x => 'kr ' + kr(x.amt), x => '']] }
  ];
  const lCache = {};
  async function hent604() {
    const d = await api('/gjeng.php', { a: 'lists', pid: hsPid(), key: hsKey(), pname: hsName() });
    if (!d || !d.ok) throw new Error('gjeng-lister nei');
    return d;
  }
  async function hentListe(l) {
    if (l.post === 'gjeng') return hent604();
    if (l.post) return post[l.post]();
    return get(l.url.replace('P', pidS()));
  }
  const rad = (r, i, f, ekstra) => { const ok = r.onkel || ONKEL.test(r.name || ''); return `<div class="lrow${r.me ? ' me' : ''}${ok ? ' onkel' : ''}"><span>${i + 1}. ${i === 0 ? '♛ ' : ''}${ok ? '★ ' : ''}${esc(r.name || '?')}${r.tag ? ` <span class="ltag">[${esc(r.tag)}]</span>` : ''}${ekstra ? ` <span class="lhead">${esc(ekstra)}</span>` : ''}</span><span>${esc(f)}</span></div>` };
  // sammendrag for en liste: posisjonen til deg og til Onkel-Akan
  const onkelInfo = rs => { const i = rs.findIndex(r => ONKEL.test(r.name || '')); return i < 0 ? 'Onkel utenfor topp' : `Onkel ${i + 1}.` };
  const minPos = rs => { const i = rs.findIndex(r => r.me); return i < 0 ? 0 : i + 1 };

  function tegnListe(l, det) {
    const body = det.querySelector('.lbody');
    const c = lCache[l.id];
    if (c && Date.now() - c.t < 60000) { body.innerHTML = c.html; return }
    body.innerHTML = '<div class="lhead">henter…</div>';
    hentListe(l).then(d => {
      let html = '';
      if (l.hall) {
        const H = d || {};
        if (H.weeks && H.weeks.length) {
          html += `<div class="lsub">UKAS BESTE – VINNERE</div>`;
          html += H.weeks.slice(0, 12).map((w, i) => rad({ name: w.name, me: false }, i, (w.wk ? '+' : '') + kr(w.makt), 'uke ' + (w.no || '?') + (w.wk ? '' : ' · ' + (w.label || '')))).join('');
        }
        (H.hall || []).slice(0, 8).forEach(sea => {
          html += `<div class="lsub">${esc(String(sea.label || '').toUpperCase())}</div>`;
          html += (sea.top || []).slice(0, 3).map((x, i) => rad(x, i, kr(x.makt), (x.bad & 2 ? '⚖ ' : '') + (x.bad & 4 ? '♛' : ''))).join('');
          if (sea.fast) html += `<div class="lrow"><span>⚡ ${esc(sea.fast.name)}</span><span>${esc('dag ' + sea.fast.gfd)}</span></div>`;
        });
        if (!html) html = '<div class="lhead">ingen sesonger ferdig ennå</div>';
      } else if (l.uke) {
        const rows = d.rows || [];
        const gain = rows.some(x => x.gain != null);
        if (!rows.length) html = `<div class="lhead">${d.on ? 'tom' : (gain ? 'ingen data' : 'ingen uke pågår')}</div>`;
        else if (gain) {
          html = `<div class="lhead">ukas beste · uke ${d.no || '?'} · +makt${d.final ? ' · ferdig' : ''}</div>`;
          html += rows.slice(0, 20).map((x, i) => rad(x, i, '+' + kr(x.gain), rangNavn(x.rank))).join('');
          if (d.mypos) html += `<div class="lhead">du: pos ${d.mypos} · +${kr(d.mine | 0)}</div>`;
        } else {
          html = `<div class="lhead">ukens oslo · uke ${d.no || '?'}${d.players ? ' · ' + d.players + ' spillere' : ''}${d.tries ? ' · ' + d.tries + ' forsøk' : ''}</div>`;
          html += rows.slice(0, 20).map((x, i) => rad(x, i, kr(x.makt), (x.first ? '① ' : '') + (x.tries || 1) + ' fors.')).join('');
          if (d.mypos) html += `<div class="lhead">du: pos ${d.mypos}${d.mine ? ' · ' + kr(d.mine.makt) : ''}</div>`;
        }
      } else if (l.del) {
        const deler = l.del(d) || [];
        let noen = false;
        for (const [tittel, rader, f, ek] of deler) {
          if (!rader || !rader.length) continue;
          noen = true;
          html += `<div class="lsub">${esc(tittel.toUpperCase())}</div>`;
          html += rader.slice(0, 15).map((x, i) => rad(x, i, f(x), ek(x))).join('');
        }
        const me = d.me;
        if (me) {
          const p = me.place || me.pos || me.firstPlace;
          html += `<div class="lhead">du: ${p ? 'pos ' + p : 'ikke med'}${me.days != null ? ' · ' + (me.days | 0) + ' dager' : ''}${me.pf != null ? ' · ' + kr(me.pf) : ''}${me.val != null ? ' · ' + kr(me.val) : ''}${me.amt != null ? ' · kr ' + kr(me.amt) : ''}${d.gname ? ' · ' + esc(d.gname) + (d.gpos ? ' pos ' + d.gpos : '') : ''}</div>`;
        }
        if (l.rk && d.ever) html += `<div class="lhead">♛ størst noensinne: ${esc(d.ever.name)} kr ${kr(d.ever.amt)} · ${esc(d.ever.season || '')}</div>`;
        if (l.rk) html += `<div class="lhead">viser rang: ${esc(rangNavn(iSpill() ? S.rankIdx : 1))}${iSpill() ? ' (fra spillet)' : ' (standard)'}</div>`;
        if (!noen && !me) html = '<div class="lhead">tom / ikke åpnet ennå</div>';
      } else {
        const rows = (d.on !== false && d.rows) ? d.rows : null;
        if (!rows || !rows.length) { body.innerHTML = `<div class="lhead">tom / utilgjengelig</div>`; return }
        const rs = rows.map(x => ({ name: x.name, tag: x.tag, me: !!x.me, v: x[l.v], ekstra: l.ekstra ? l.ekstra(x) : '' }));
        const f = l.fmt, MAX = 20;
        html = `<div class="lhead">${esc(d.label || '')}${d.ends ? ' · slutter om ' + omIgjen(d.ends) : ''}${d.players ? ' · ' + d.players + ' spillere' : ''}${d.final ? ' · ferdig' : ''}</div>`;
        html += rs.slice(0, MAX).map((r, i) => rad(r, i, f(r.v), r.ekstra)).join('');
        const mp = d.mypos | 0;
        const mer = rs.find(r => r.me);
        if (mer && mp > MAX) html += rad({ name: mer.name, me: true }, mp - 1, f(mer.v), '');
        if (mp) html += `<div class="lhead">du: pos ${mp}${mer ? ' · ' + f(mer.v) : ''}${l.fot ? ' · ' + l.fot(d) : ''}</div>`;
        else if (l.fot) html += `<div class="lhead">${esc(l.fot(d))}</div>`;
      }
      body.innerHTML = html;
      lCache[l.id] = { t: Date.now(), html };
      // oppsummeringslinje i toppen av nedtrekkslista
      let info = '';
      try {
        if (l.hall) { const H = d.hall && d.hall[0]; info = H && H.top && H.top[0] ? `#1 ${String(H.top[0].name).slice(0, 12)}` : '' }
        else if (l.uke && d.rows && d.rows.length) { const gain = d.rows.some(x => x.gain != null); const oi = onkelInfo(d.rows); info = (d.mypos ? `du ${d.mypos}.` : `#1 ${String(d.rows[0].name || '?').slice(0, 12)} ${gain ? '+' + kr(d.rows[0].gain) : kr(d.rows[0].makt)}`) + (d.ends ? ` · ${omIgjen(d.ends)}` : '') + ` · ${oi}` }
        else if (l.del) { const først = (l.del(d) || []).find(x => x[1] && x[1].length); if (først) info = `#1 ${String(først[1][0].name || '?').slice(0, 12)} ${først[2](først[1][0])} · ${onkelInfo(først[1])}`; if (d.me && (d.me.place || d.me.pos)) info = `du ${d.me.place || d.me.pos}.` }
        else { const rows = (d.rows || []); if (rows.length) { const rs2 = rows.map(x => ({ name: x.name, v: x[l.v], me: !!x.me })); const mp = d.mypos | 0, mer = rs2.find(r => r.me); info = (mp ? `du ${mp}.` : `#1 ${String(rs2[0].name || '?').slice(0, 12)} ${l.fmt(rs2[0].v)}`) + (d.ends ? ` · ${omIgjen(d.ends)}` : '') + ` · ${onkelInfo(rows)}` } }
      } catch (_) {}
      det.querySelector('.linfo').textContent = info;
    }).catch(e => { body.innerHTML = `<div class="lhead">feil: ${esc(e.message)}</div>` });
  }
  const lBox = $('#lgLister');
  lBox.innerHTML = LISTER.map(l => `<details data-l="${l.id}"><summary>${esc(l.navn)}<span class="linfo"></span></summary><div class="lbody"><div class="lhead">—</div></div></details>`).join('');
  lBox.querySelectorAll('details').forEach(det => {
    det.addEventListener('toggle', () => { if (det.open) tegnListe(LISTER.find(x => x.id === det.dataset.l), det) });
  });

  // ---------- status ----------
  $('#lgStat').onclick = async () => {
    msg('henter…');
    const out = [];
    try {
      const [t, f, u, L] = await Promise.all([
        get('/top.php?pid=' + pidS()), get('/fast.php?pid=' + pidS()),
        get('/uke.php?pid=' + pidS()), rikListe()
      ]);
      const tr = (t.rows || []).find(x => x.me), fr = (f.rows || []).find(x => x.me);
      const oLinje = (r, rs, f) => r ? '#' + (rs.indexOf(r) + 1) + ' ' + f(r) : 'utenfor topp';
      $('#lgMakt1').textContent = (t.rows || [])[0] ? `${t.rows[0].makt} (${t.rows[0].name})` : '?';
      $('#lgGfd1').textContent = (f.rows || [])[0] ? `${f.rows[0].gfd} (${f.rows[0].name})` : '?';
      out.push(`600: ${tr ? 'pos ' + t.mypos + ' makt ' + tr.makt : 'ikke på lista'} · nr.1: ${$('#lgMakt1').textContent}${t.label ? ' · ' + t.label : ''}`);
      out.push(`602: ${fr ? 'pos ' + f.mypos + ' gfd ' + fr.gfd : 'ikke på lista'} · nr.1: ${$('#lgGfd1').textContent}`);
      if (u && !u.err) {
        const gain = (u.rows || []).some(x => x.gain != null);
        if (u.on) out.push(`603 ukens oslo: uke ${u.no} · ${u.players || 0} spillere · ${u.mypos ? 'pos ' + u.mypos + ' makt ' + kr((u.mine && u.mine.makt) || 0) : 'ikke med'}`);
        else if (gain) out.push(`603 ukas beste: uke ${u.no || '?'}${u.final ? ' (ferdig)' : ''} · ${u.mypos ? 'pos ' + u.mypos + ' +' + kr(u.mine | 0) : 'ikke med'}`);
      }
      const fm = await get('/fame.php?pid=' + pidS());
      if (fm && fm.rows) out.push(`berømmelse: ${fm.mypos ? 'pos ' + fm.mypos + ' ' + kr(fm.mine | 0) + ' pts' : 'ikke på lista'}`);
      const tO = (t.rows || []).find(x => /onkel/i.test(x.name || ''));
      const fO = (f.rows || []).find(x => /onkel/i.test(x.name || ''));
      const uO = ((u && u.rows) || []).find(x => /onkel/i.test(x.name || ''));
      const fmO = ((fm && fm.rows) || []).find(x => /onkel/i.test(x.name || ''));
      out.push(`Onkel-Akan: 600 ${oLinje(tO, t.rows || [], x => kr(x.makt))} · 602 ${oLinje(fO, f.rows || [], x => dag(x.gfd))} · 603 ${oLinje(uO, (u && u.rows) || [], x => '+' + kr(x.gain | 0))} · fame ${oLinje(fmO, (fm && fm.rows) || [], x => kr(x.pts | 0) + ' p')}${t && t.ends ? `\n600 slutter om ${omIgjen(t.ends)}` : ''}${u && u.ends ? ` · 603 om ${omIgjen(u.ends)}` : ''}`);
      if (L && L.rich) {
        const p = L.rich.findIndex(g => g.me);
        out.push(`rik: ${p >= 0 ? 'pos ' + (p + 1) + ' ' + kr(L.rich[p].v) : 'utenfor'} · #1 ${L.rich[0].tag} ${kr(L.rich[0].v)}`);
        if (L.ends) out.push(`sesong slutter: ${new Date(L.ends * 1000).toLocaleString('nb-NO')}`);
      }
      const g = finnGid();
      out.push(`gid: ${g.gid || '(ikke funnet)'} (${g.fra})`);
      const sI = lesSlot('saveI');
      if (sI && sI.gfDay != null) out.push(`gfDay: ${sI.gfDay}`);
      msg(out.join('\n'), 'ok');
    } catch (e) { msg('feil: ' + e.message, 'bad'); }
  };

  // ---------- oppstart ----------
  const boot = () => {
    try { if (typeof hsPid !== 'function') return setTimeout(boot, 1000); } catch (_) { return setTimeout(boot, 1000); }
    identitet(); visGid(); gjengMe(); ukeMe();
    setInterval(identitet, 10000); setInterval(visGid, 5000); setInterval(() => { ukeMe() }, 60000);
  };
  boot();
})();
