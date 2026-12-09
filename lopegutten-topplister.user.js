// ==UserScript==
// @name         Løpegutten toppliste-styring
// @namespace    lopegutten
// @version      1.3
// @description  Manuelt panel: makt/gfd/ukens til submit.php, tributt, og topplistene som nedtrekkslister (som Tekst-TV)
// @match        https://lopegutten.com/*
// @grant        unsafeWindow
// ==/UserScript==
(function () {
  'use strict';
  const W = unsafeWindow;

  // ---------- CSS ----------
  const css = document.createElement('style');
  css.textContent = `#lgtopp{position:fixed;right:10px;bottom:10px;z-index:99999;font:11px/1.6 monospace;background:#0b0c12ee;color:#e8e8ef;border:1px solid #ffd400;border-radius:8px;padding:8px 10px;min-width:280px;max-width:340px}
#lgtopp h4{margin:0 0 4px;font:900 12px monospace;color:#ffd400;letter-spacing:.08em;cursor:pointer}
#lgtopp .id{color:#19d3c5;margin-bottom:4px}
#lgtopp label{display:block;margin:4px 0 1px;color:#aab}
#lgtopp input{width:100%;box-sizing:border-box;font:11px monospace;background:#141820;color:#fff;border:1px solid #3a3d55;border-radius:4px;padding:3px 6px}
#lgtopp button{font:11px monospace;background:#1b1d2a;color:#e8e8ef;border:1px solid #3a3d55;border-radius:5px;padding:3px 8px;margin:3px 2px 0 0;cursor:pointer}
#lgtopp button:hover{border-color:#ffd400}
#lgtopp button.go{background:#5dfa8d;color:#000;border-color:#5dfa8d;font-weight:700}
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
#lgtopp .lrow .ltag{color:#19d3c5}
#lgtopp .lhead{color:#8890b8;padding:2px 8px;font-size:10px}`;
  document.head.appendChild(css);

  // ---------- DOM ----------
  const el = document.createElement('div');
  el.id = 'lgtopp';
  el.innerHTML = `
  <h4 id="lgToppT">☰ TOPPLISTER</h4>
  <div class="body">
    <div class="id" id="lgId">…</div>

    <label>Makt (nr. 1 no: <span id="lgMakt1">?</span>)</label>
    <input id="lgMakt" value="19000">
    <label>Gudfar-dag / gfd (nr. 1 no: <span id="lgGfd1">?</span>)</label>
    <input id="lgGfd" value="230">
    <label>Gid (tom = finn automatisk fra saveI/save)</label>
    <input id="lgGid" placeholder="8ks5a2zt26mwkqbfum">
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
    <button class="go" id="lgUkGo">Send ukens-makt til 603</button>
    <div class="hint">603 Ukens Oslo skrives fra et UKENS-spill (📰 UKENS). Serveren tar beste makt pr. uke og teller forsøk pr. gid. Berømmelse (fame) og Hall of Fame er server-beregnet og kan ikke skrives.</div>

    <div style="border-top:1px dashed #3a3d55;margin:6px 0"></div>
    <div id="lgLister"></div>

    <div style="border-top:1px dashed #3a3d55;margin:6px 0"></div>
    <button id="lgStat">Vis min status</button>
    <div class="msg" id="lgMsg"></div>
    <div class="hint">Regler serveren følger: kun forbedringer godtas (høyere makt, lavere gfd) ·
    st må være inneværende sesong · gfd bindes til gid fra spillet som ga den · tributt-tak pr. medlem/dag.</div>
  </div>`;
  document.body.appendChild(el);
  el.classList.add('hidden'); // standard: bare toppbaren vises — klikk for å folde ut
  el.querySelector('#lgToppT').onclick = () => el.classList.toggle('hidden');

  const $ = id => el.querySelector(id);
  const msg = (t, cls) => { const m = $('#lgMsg'); m.textContent = t || ''; m.className = 'msg' + (cls ? ' ' + cls : ''); };
  const kr = n => n >= 1e12 ? (n / 1e12).toFixed(1) + ' bn' : n >= 1e9 ? (n / 1e9).toFixed(1) + ' mrd' : n >= 1e6 ? (n / 1e6).toFixed(0) + ' mill' : String(n);

  const api = async (path, body) => {
    const r = await fetch(W.HS_API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return r.json();
  };

  // ---------- identitet ----------
  function identitet() {
    let s = '?';
    try { s = `${W.hsName()} · pid ${String(W.hsPid()).slice(0, 8)}…${W.store.get('gjTag') ? ' · ' + W.store.get('gjTag') : ''}`; } catch (_) {}
    $('#lgId').textContent = 'Som: ' + s;
  }

  // ---------- gid automatikk ----------
  function finnGid() {
    const manuell = $('#lgGid').value.trim();
    if (manuell) return manuell;
    try {
      for (const k of ['saveI', 'save']) {
        const raw = W.store.get(k);
        if (!raw) continue;
        const s = JSON.parse(raw);
        if (s && s.gfDay != null && s.gid) return s.gid;   // slotten som eier gfd
      }
      if (W.S && W.S.gid) return W.S.gid;
    } catch (_) {}
    return '';
  }

  // ---------- sesong-sikker st ----------
  function sesongSt() {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1, 1, 5).getTime(); // 1. i måneden 01:05
  }

  // ---------- submit ----------
  $('#lgSend').onclick = async () => {
    const makt = Math.floor(Number(String($('#lgMakt').value).replace(/\D/g, '')) || 0);
    const gfdInp = String($('#lgGfd').value).replace(/\D/g, '');
    const gfd = gfdInp ? Number(gfdInp) : null;
    const gid = finnGid();
    if (!makt) return msg('makt mangler', 'bad');
    if (gfd && !gid) return msg('gfd oppgitt, men fant ikke gid', 'bad');
    if (!confirm(`Submit for ${W.hsName()}?\nmakt ${makt}${gfd ? ' · gfd ' + gfd + ' · gid ' + gid : ''}`)) return;
    msg('sender…');
    const body = {
      pid: W.hsPid(), gid, name: W.hsName(), makt, rank: 5, dist: 6, bad: 7,
      year: 2000, ts: Date.now(), end: 2000, god: false, st: sesongSt(), days: 3652,
      gv: 2, key: W.hsKey()
    };
    if (gfd) body.gfd = gfd;
    try {
      const r = await api('/submit.php', body);
      if (!r.ok) return msg('avvist: ' + (r.err || JSON.stringify(r)), 'bad');
      let t = `ok${r.old ? ' — MEN old:true (st utenfor sesongen? ignorer…)' : ''}`;
      if (r.fpos != null) t += `\n602: pos ${r.fpos || '?'} · best nå ${r.fbest || '?'} (din gfd ${gfd || 'uendret'})`;
      msg(t, r.old ? 'bad' : 'ok');
    } catch (e) { msg('feil: ' + e.message, 'bad'); }
  };

  // ---------- gjeng ----------
  async function gjengMe() {
    try {
      const r = await api('/gjeng.php', { a: 'me', pid: W.hsPid(), key: W.hsKey(), pname: W.hsName() });
      if (r && r.ok && r.gang) {
        $('#lgGj').textContent = `${r.gang.tag} ${r.gang.name} · kasse ${kr(r.gang.kasse)} · betalt ${kr(r.gang.paid)}`;
        return r.gang;
      }
      $('#lgGj').textContent = 'ingen gjeng';
    } catch (_) { $('#lgGj').textContent = 'gjeng-feil'; }
    return null;
  }

  async function rikListe() {
    const r = await api('/gjeng.php', { a: 'lists', pid: W.hsPid(), key: W.hsKey(), pname: W.hsName() });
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
    if (!confirm(`Tributter ${kr(a)} fra ${W.hsName()}?`)) return;
    msg('sender…');
    try {
      const r = await api('/gjeng.php', { a: 'tribute', pid: W.hsPid(), key: W.hsKey(), pname: W.hsName(), amount: a });
      if (!r.ok) return msg('avvist: ' + (r.err === 'tcap' ? 'dagens tributt-tak nådd' : (r.err || '?')), 'bad');
      $('#lgLeft').textContent = `igjen i dag: ${kr(r.left)} · gjeng respekt: ${r.resp || 0}`;
      msg(`ok — ${kr(r.amount)} innbetalt`, 'ok');
      gjengMe();
    } catch (e) { msg('feil: ' + e.message, 'bad'); }
  };

  // ---------- ukens oslo (603) ----------
  const iUke = () => !!(W.S && W.S.wk && !W.S.over);
  async function ukeMe() {
    let d = null;
    try { d = await fetch(W.HS_API + '/uke.php?pid=' + encodeURIComponent(W.hsPid())).then(r => r.json()) } catch (_) {}
    const el = $('#lgUk');
    if (iUke()) {
      const m = W.makt ? W.makt() : (W.S.makt | 0);
      el.innerHTML = `uke ${d && d.no || '?'} (${(d && d.wk) || W.S.wk}) · nå i spillet: makt ${kr(m)}${d && d.mypos ? ` · på 603: pos ${d.mypos} ${kr((d.mine && d.mine.makt) || 0)}` : ''}`;
      $('#lgUkGo').disabled = false;
    } else if (d && d.on) {
      el.textContent = `uke ${d.no} pågår — åpne UKENS-spillet i denne fanen for å sende`;
      $('#lgUkGo').disabled = true;
    } else { el.textContent = 'ingen uke pågår'; $('#lgUkGo').disabled = true; }
    return d;
  }
  $('#lgUkGo').onclick = async () => {
    const S = W.S;
    if (!iUke()) return msg('ikke i et ukens-spill — trykk 📰 UKENS og spill uka opp', 'bad');
    const m = W.makt ? W.makt() : (S.makt | 0);
    if (!m) return msg('makt er 0', 'bad');
    if (!confirm(`Ukens Oslo ${S.wk}:
makt ${m} for ${W.hsName()}?`)) return;
    msg('sender…');
    const body = {
      pid: W.hsPid(), gid: S.gid, name: W.hsName(), makt: m, rank: S.rankIdx | 0,
      dist: Object.keys(S.dist || {}).length, bad: W.gfBadges ? W.gfBadges() : 0,
      year: W.dayDate(S.day).getFullYear(), ts: Date.now(), end: 0, god: !!S.godUsed,
      st: S.realStart || sesongSt(), days: S.day | 0, wk: S.wk, key: W.hsKey()
    };
    try {
      const r = await api('/submit.php', body);
      if (!r.ok) return msg('avvist: ' + (r.err === 'week_over' ? 'uka er over' : (r.err || JSON.stringify(r))), 'bad');
      msg(`ok — 603: pos ${r.wpos || '?'} · beste makt ${kr(r.wbest || m)} · forsøk ${r.tries || '?'}`, 'ok');
      ukeMe();
    } catch (e) { msg('feil: ' + e.message, 'bad'); }
  };

  // ---------- topplistene: nedtrekkslister (lukket som standard, som Tekst-TV) ----------
  const esc = t => String(t).replace(/[&<>"/]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '/': '&#47;' }[c]));
  const LISTER = [
    { id: '600', navn: '600 Makt', url: '/top.php?pid=P', v: 'makt', fmt: kr },
    { id: '602', navn: '602 Raskeste gudfar', url: '/fast.php?pid=P', v: 'gfd', fmt: v => 'dag ' + v },
    { id: 'fame', navn: 'Berømmelse (all time)', url: '/fame.php?pid=P', v: 'pts', fmt: kr },
    { id: '603', navn: '603 Ukens Oslo', url: '/uke.php?pid=P', v: 'makt', fmt: kr },
    { id: 'm604', navn: '604 Månedens gjenger', gjeng: 'month', v: 'v', fmt: kr },
    { id: 'r604', navn: '604 Rikeste gjeng', gjeng: 'rich', v: 'v', fmt: kr },
    { id: 'k604', navn: '604 Gjengranger', gjeng: 'ranks', v: 'v', fmt: kr }
  ];
  const lCache = {};
  let g604 = null;
  async function hent604() {
    if (g604 && Date.now() - g604.t < 60000) return g604.d;
    const d = await api('/gjeng.php', { a: 'lists', pid: W.hsPid(), key: W.hsKey(), pname: W.hsName() });
    if (!d || !d.ok) throw new Error('gjeng-lister nei');
    g604 = { t: Date.now(), d };
    return d;
  }
  async function hentListe(l) {
    if (l.gjeng) return hent604();
    return fetch(W.HS_API + l.url.replace('P', encodeURIComponent(W.hsPid()))).then(r => r.json());
  }
  function tegnListe(l, det) {
    const body = det.querySelector('.lbody');
    const c = lCache[l.id];
    if (c && Date.now() - c.t < 60000) { body.innerHTML = c.html; return }
    body.innerHTML = '<div class="lhead">henter…</div>';
    hentListe(l).then(d => {
      const rader = l.gjeng ? (d[l.gjeng] || []) : ((d.on !== false && d.rows) ? d.rows : null);
      if (!rader || !rader.length) {
        body.innerHTML = `<div class="lhead">${l.id === '603' ? 'ingen uke pågår' : 'tom / utilgjengelig'}</div>`;
        return;
      }
      const rs = rader.map(x => ({ name: x.name, tag: x.tag, me: !!x.me, v: x[l.v],
        ekstra: x.rankName || (l.id === '603' && x.tries != null ? x.tries + ' fors.' : '') }));
      const f = l.fmt, MAX = 20;
      let html = `<div class="lhead">${esc(d.label || '')}${d.ends ? ' · slutter ' + new Date(d.ends * 1000).toLocaleDateString('nb-NO') : ''}${d.players ? ' · ' + d.players + ' spillere' : ''}</div>`;
      html += rs.slice(0, MAX).map((r, i) => `<div class="lrow${r.me ? ' me' : ''}"><span>${i + 1}. ${i === 0 ? '♛ ' : ''}${esc(r.name || '?')}${r.tag ? ` <span class="ltag">[${esc(r.tag)}]</span>` : ''}${r.ekstra ? ` <span class="lhead">${esc(r.ekstra)}</span>` : ''}</span><span>${f(r.v)}</span></div>`).join('');
      const mp = l.gjeng ? (() => { const i = rs.findIndex(r => r.me); return i < 0 ? 0 : i + 1 })() : (d.mypos | 0);
      const mer = rs.find(r => r.me);
      if (mer && mp > MAX) html += `<div class="lrow me"><span>${mp}. ${esc(mer.name)}</span><span>${f(mer.v)}</span></div>`;
      if (mp) html += `<div class="lhead">du: pos ${mp}${mer ? ' · ' + f(mer.v) : ''}</div>`;
      body.innerHTML = html;
      lCache[l.id] = { t: Date.now(), html };
      const n1 = rs[0];
      det.querySelector('.linfo').textContent = mp ? `du ${mp}.` : `#1 ${String(n1.name || '?').slice(0, 12)} ${f(n1.v)}`;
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
      const t = await fetch(W.HS_API + '/top.php?pid=' + encodeURIComponent(W.hsPid())).then(r => r.json());
      const f = await fetch(W.HS_API + '/fast.php?pid=' + encodeURIComponent(W.hsPid())).then(r => r.json());
      const row = (j, k) => (j.rows || []).find(x => x.me);
      const tr = row(t), fr = row(f);
      $('#lgMakt1').textContent = (t.rows && t.rows[0]) ? `${t.rows[0].makt} (${t.rows[0].name})` : '?';
      $('#lgGfd1').textContent = (f.rows && f.rows[0]) ? `${f.rows[0].gfd} (${f.rows[0].name})` : '?';
      out.push(`600: ${tr ? 'pos ' + t.mypos + ' makt ' + tr.makt : 'ikke på lista'} · nr.1: ${$('#lgMakt1').textContent}`);
      out.push(`602: ${fr ? 'pos ' + f.mypos + ' gfd ' + fr.gfd : 'ikke på lista'} · nr.1: ${$('#lgGfd1').textContent}`);
      const u = await ukeMe();
      if (u && u.on) out.push(`603: ${u.mypos ? 'pos ' + u.mypos + ' makt ' + kr((u.mine && u.mine.makt) || 0) : 'ikke med'} · uke ${u.no}${u.players ? ' · ' + u.players + ' spillere' : ''}`);
      const L = await rikListe();
      if (L && L.rich) {
        const p = L.rich.findIndex(g => g.me);
        out.push(`rik: ${p >= 0 ? 'pos ' + (p + 1) + ' ' + kr(L.rich[p].v) : 'utenfor'} · #1 ${L.rich[0].tag} ${kr(L.rich[0].v)}`);
        out.push(`sesong slutter: ${new Date((L.ends || 0) * 1000).toLocaleString('nb-NO')}`);
      }
      msg(out.join('\n'), 'ok');
    } catch (e) { msg('feil: ' + e.message, 'bad'); }
  };

  // ---------- oppstart ----------
  const boot = () => {
    try { if (typeof W.hsPid !== 'function') return setTimeout(boot, 1000); } catch (_) { return setTimeout(boot, 1000); }
    identitet(); gjengMe(); ukeMe();
    setInterval(identitet, 10000); setInterval(() => { ukeMe() }, 60000);
  };
  boot();
})();
