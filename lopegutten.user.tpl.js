// ==UserScript==
// @name         lopegutten
// @namespace    https://lopegutten.com/
// @version      2.9.6
// @description  Ett panel med tre faner. 👑 Onkel: SPILL, 1 DAG/1 UKE LAVT, UKENS og PUMP. 🤝 Gjengkort: kortmeny, tributt, kamp (EV-vakt), jobb og dagens oversikt for alle kort (rød/oransje/grønn barer, klikkbare rader). 🏆 Topp: Tekst-TV-listene + send makt/gfd.
// @author       runeball
// @icon         https://lopegutten.com/favicon.svg
// @match        https://lopegutten.com/*
// @grant        GM_openInTab
// @grant        GM_getValue
// @grant        GM_setValue
// @connect      127.0.0.1
// @grant        GM_xmlhttpRequest
// @run-at       document-start
// ==/UserScript==
// Bygget av build-userscript.mjs fra bot.js, bergen.js, tromso.js, extra.js, ach3.js, kvi.js og denne malen.
// Rediger kildene, ikke den ferdige fila.
//
// To halvdeler. Denne ytre delen kjører i Tampermonkeys sandkasse: den holder kortlista (GM-lagring, aldri i
// sidens localStorage) og åpner private faner. Spillkoden må kjøre i selve siden, så den sprøytes inn som
// <script>. Halvdelene snakker via data-attributter på <html> og DOM-hendelser.
(function () {
  'use strict';
  const SRC = /*SRC*/'';
  // Innebygde kort kommer fra ~/.config/lopegutten-bot/userscript-cards.json ved bygging; kort lagt inn i panelet legges oppå.
  const BUILTIN = /*CARDS*/[];
  const root = document.documentElement;
  const put = code => { const s = document.createElement('script'); s.textContent = code; (document.head || root).appendChild(s); s.remove() };

  // Fart: spillet leser «redusert bevegelse» én gang når det laster, og korter da alle ventetider og slår av
  // CSS-animasjoner. Byttet må skje i sidens egen kontekst før spillets kode, derfor document-start.
  put('(' + speed.toString() + ')();');

  const gmGet = (k, d) => { try { return typeof GM_getValue === 'function' ? GM_getValue(k, d) : d } catch (_) { return d } };
  const allCards = () => { const m = new Map(); for (const c of BUILTIN) if (c && c.c) m.set(c.c, c); for (const c of gmGet('cards', [])) { if (!c || !c.c || m.has(c.c)) continue; m.set(c.c, c) } return [...m.values()] }; // innebygde kort (bygget fra cards.txt) vinner alltid over den manuelt lagrede lista — gm-lista legger bare TIL kort som mangler
  const publish = () => {
    root.dataset.lggCards = JSON.stringify(allCards());
    root.dataset.lggIncog = (typeof GM_info !== 'undefined' && GM_info && GM_info.isIncognito) ? '1' : '0';
    try { document.dispatchEvent(new Event('lggang-cards')) } catch (_) {} // kortlista endret → kortvelger/oversikt tegnes på nytt
  };
  publish();
  // dagens gjengjobb-status: hentes fra den lokale statusserveren (gang.mjs skriver per kort)
  const hentStatus = () => {
    if (typeof GM_xmlhttpRequest !== 'function') return;
    try { GM_xmlhttpRequest({ method: 'GET', url: 'http://127.0.0.1:7788/', timeout: 4000,
      onload: r => { try { root.dataset.lgGjeng = String(r.responseText || '{}').slice(0, 40000) } catch (_) {} },
      onerror: () => { try { root.dataset.lgGjeng = '{}' } catch (_) {} } }) } catch (_) {}
  };
  hentStatus(); setInterval(hentStatus, 60000);
  document.addEventListener('lggang-resync', () => { hentStatus(); root.dataset.lgGjengPing = String(Date.now()) });
  document.addEventListener('lggang-save', () => {
    try { const list = JSON.parse(root.dataset.lggSave || '[]'); if (Array.isArray(list) && typeof GM_setValue === 'function') GM_setValue('cards', list) } catch (_) {}
    delete root.dataset.lggSave; publish();
  });
  document.addEventListener('lggang-open', () => {
    const code = String(root.dataset.lggOpen || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); delete root.dataset.lggOpen;
    if (!/^[A-Z0-9]{12}$/.test(code)) return;
    const u = 'https://lopegutten.com/#lgauto=' + code; // fanen kobler og åpner kortet, men kjører ingenting av seg selv
    // privat fane først (hvert kort får egen lagring); uten inkognito-rettighet: vanlig fane
    let ok = false;
    if (typeof GM_openInTab === 'function') {
      try { const t = GM_openInTab(u, { active: true, incognito: true }); ok = !!t } catch (_) { ok = false }
      if (!ok) { try { const t = GM_openInTab(u, { active: true }); ok = !!t } catch (_) { ok = false } }
    }
    if (!ok) { const w = window.open(u, '_blank'); ok = !!w }
    if (!ok) alert('Nettleseren blokkerer ny fane — tillat pop-ups for lopegutten.com.');
  });

  const inject = () => {
    const st = document.createElement('style'); st.textContent = '*{transition:none!important;animation:none!important}';
    (document.head || root).appendChild(st);
    put('(' + pageMain.toString() + ')(' + JSON.stringify(SRC) + ');');
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inject, { once: true }); else inject();
})();

function speed() {
  const mm = window.matchMedia.bind(window);
  const rm = q => ({ matches: true, media: String(q), onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return false } });
  window.matchMedia = q => /prefers-reduced-motion:\s*reduce/.test(String(q)) ? rm(q) : mm(q);
}

function pageMain(SRC) {
  'use strict';
  if (window.__lgBot) return; window.__lgBot = true;
  const BOT = window.__lgBOT = {};
  const tab = {
    evaluate: async (fn, a) => fn(a),
    select: async (s, v) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })) },
    fill: async s => { const e = document.querySelector(s); e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })) },
    type: async (s, t) => { const e = document.querySelector(s); e.value += t; e.dispatchEvent(new Event('input', { bubbles: true })) },
  };
  BOT.browser = { tab: () => tab }; BOT.tab = tab; BOT.print = () => {};
  BOT.EX_SAY = t => { if (BOT.__say) BOT.__say(t) };
  // Lagene trenger sloppy mode (`with`). Hjelperne ligger på BOT, ikke på window, så spillets globale står urørt.
  new Function('BOT', 'with (BOT) {\n' + SRC + '\n}')(BOT);
  // app() evalueres inne i samme `with`, så den ser lagenes hjelpere (run, handle, closeAll …) som bare navn.
  new Function('BOT', 'with (BOT) {\n(' + app.toString() + ')()\n}')(BOT);

  function app() {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    // botens egne pauser halveres (spillet er raskt med redusert bevegelse); aldri under 120 ms så dialogene rekker å åpne
    BOT.wait = ms => new Promise(r => setTimeout(r, Math.max(120, ms * .5)));
    if (BOT.EX_CFG) BOT.EX_CFG.deposit = 'afterVif'; // innskudd i banken først når Vålerenga er kjøpt
    BOT.COAST = false; BOT.LATE_TRADE = true; BOT.TRIBUTE = false; BOT.BG_IMP = true; BOT.TR = true;

    let mode = null, stopReq = false; // mode: 'onkel' | 'gjeng' mens noe kjører
    // År 2000: fortsett i Imperiet når den plassen er tom (overskriv aldri et Imperiet-spill). Gudfar: spill videre.
    const _h = BOT.handle;
    BOT.handle = async inf => {
      if (/y2kslip/.test(inf.cls) && !impSaved()) { const b = inf.btns.find(b => b.primary && !b.dis); if (b) { await BOT.clickIdx(b.i); log('År 2000 → Imperiet'); return 'y2k-imp' } }
      if (/^GUDFAR/i.test(inf.title.trim())) { const b = inf.btns.find(b => !b.dis && !/AVSLUTT/i.test(b.t)); if (b) { await BOT.clickIdx(b.i); return 'gudfar-continue' } }
      return _h(inf);
    };
    // Gjengjobben: korte turer mot slutten av 1999, så salget blir ferdig før år 2000.
    const _r = BOT.route;
    BOT.route = gi => (mode === 'gjeng' && !gi.imp && gi.day >= 3560 ? (gi.flire === 'se' ? 'pl' : 'se') : _r(gi));

    // ---- panel ----
    const PK = 'lgBot.ui';
    const ui = (() => { try { return JSON.parse(localStorage.getItem(PK)) || {} } catch (_) { return {} } })();
    const saveUi = () => { try { localStorage.setItem(PK, JSON.stringify(ui)) } catch (_) {} };
    if (ui.fight == null) { let old = null; try { old = JSON.parse(localStorage.getItem('lgGjeng.ui') || '{}').fight } catch (_) {} ui.fight = old || 'tveita,stha,toyen,grorud,lokka,frogner:60'; saveUi() }
    ui.tab = ui.tab || 'onkel';
    const TAG = { onkel: '👑', gjeng: '🤝', pump: '🎰' }; // prefiks i loggen — mode kan bare være disse tre
    const LOG = [];
    let gjTxt = ''; // gjeng-linjen (respekt/bydeler/selgere) — fylles av 60 s-hentingen
    let box;
    const log = t => { LOG.push(new Date().toTimeString().slice(0, 8) + ' ' + (mode ? TAG[mode] + ' ' : '') + t); if (LOG.length > 80) LOG.shift(); draw() };
    BOT.__say = log;
    const fmt = n => (n == null ? '–' : Math.round(n).toLocaleString('nb-NO'));
    const q = s => box.querySelector(s);

    function stateTxt() {
      const g = typeof S !== 'undefined' && S && !S.over ? S : null;
      if (!g) return 'ingen spill i gang';
      let t = `dag ${g.day} · ${dayDate(g.day).toISOString().slice(0, 10)} · kr ${fmt(g.money)} · bank ${fmt(g.swiss && g.swiss.bal)}`;
      try { t += ` · makt ${fmt(makt())}` } catch (_) {}
      if (g.wk) t += ' · Ukens Oslo'; else if (g.imp) t += ' · Imperiet';
      return t;
    }

    function draw() {
      if (!box) return;
      box.classList.toggle('run', !!mode); // prikken viser kjøring også når panelet er minimert
      if (ui.min) return; // resten er skjult — hopp over tegning til panelet åpnes
      q('.st').textContent = stateTxt();
      kgraf(); hmOpp();
      const gl = q('.gl'); if (gl) gl.textContent = gjTxt;
      const lg = q('.lg'); lg.textContent = LOG.slice(-25).join('\n'); lg.scrollTop = lg.scrollHeight;
      box.querySelectorAll('[data-go]').forEach(b => { b.disabled = !!mode; b.classList.toggle('on', mode && b.dataset.go === ui.running) });
      q('.stop').disabled = !mode;
      box.querySelectorAll('.tb').forEach(b => b.classList.toggle('sel', b.dataset.t === ui.tab));
      box.querySelectorAll('.pane').forEach(p => p.hidden = p.dataset.t !== ui.tab);
    }
    // kasse-historikk per kort: én prøve per spilledag (money + søkelys), siste 30 dager
    function kh() {
      const code = store.get('cardCode', '') || '_';
      if (!inGame()) return (ui.kh && ui.kh[code]) || null;
      ui.kh = ui.kh || {}; let H = ui.kh[code];
      if (!H) H = ui.kh[code] = [];
      const d = S.day | 0, last = H[H.length - 1];
      if (!last || last.d !== d) { H.push({ d, m: S.money | 0, h: Math.round(S.heat || 0) }); while (H.length > 30) H.shift(); saveUi() }
      else { last.m = S.money | 0; last.h = Math.round(S.heat || 0) }
      return H;
    }
    function kgraf() {
      const c = q('.kgraf'); if (!c) return;
      const W = c.clientWidth || c.width; if (c.width !== W) c.width = W; // følg panelbredden — ellers blir linja strukket og blurrete
      const H = kh(), ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);
      if (!H || H.length < 2) { ctx.fillStyle = '#9aa3b5'; ctx.fillText('kasse-graf: trenger et par spilledager', 6, 16); return }
      const min = Math.min(...H.map(p => p.m)), max = Math.max(...H.map(p => p.m)), sp = (max - min) || 1;
      ctx.strokeStyle = '#ffe600'; ctx.beginPath();
      H.forEach((p, i) => { const x = i / (H.length - 1) * (c.width - 10) + 5, y = c.height - 4 - (p.m - min) / sp * (c.height - 10); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y) });
      ctx.stroke();
      ctx.fillStyle = '#ffe600'; ctx.beginPath(); ctx.arc(c.width - 5, c.height - 4 - (H[H.length - 1].m - min) / sp * (c.height - 10), 2, 0, 7); ctx.fill();
      ctx.fillStyle = '#9aa3b5'; ctx.fillText('kr ' + fmt(H[H.length - 1].m), 5, 9);
    }
    function hmOpp() {
      const el = q('.hm'); if (!el) return;
      const g = typeof S !== 'undefined' && S && !S.over ? S : null;
      const h = g ? Math.min(100, Math.round(g.heat || 0)) : 0;
      const bar = el.querySelector('i');
      bar.style.width = h + '%';
      bar.style.background = h >= 80 ? '#f33' : h >= 60 ? '#fc0' : '#3f3'; // 60 = raid-fare, 80 = ØKOKRIM
      let est = '';
      const H = kh();
      if (g && H && H.length >= 4) { const a = H[0], b = H[H.length - 1]; if (b.d > a.d) { const sl = (b.h - a.h) / (b.d - a.d); if (sl > 0.05) est = ' · Haukli (~95) om ca ' + Math.max(1, Math.ceil((95 - h) / sl)) + ' d' } }
      el.querySelector('span').textContent = g ? 'søkelys ' + h + est : '';
    }
    // posisjonen huskes PER KORT — hvert kort får sitt hjørne
    function posKort() { const c = store.get('cardCode', '') || '_'; return (ui.pos && ui.pos[c]) || (ui.x != null ? { x: ui.x, y: ui.y } : null) }
    function place() {
      const p = posKort();
      if (!p) { Object.assign(box.style, { right: '10px', bottom: '10px', left: 'auto', top: 'auto' }); return }
      const x = Math.min(Math.max(0, p.x), innerWidth - box.offsetWidth), y = Math.min(Math.max(0, p.y), innerHeight - box.offsetHeight);
      Object.assign(box.style, { left: x + 'px', top: y + 'px', right: 'auto', bottom: 'auto' });
    }
    // størrelse: bredde + maks-høyde på innholdet, dras i hjørnet, huskes i lgBot.ui
    function applyStr() {
      const bd = q('.bd'); if (!bd) return;
      box.style.width = (ui.w || 260) + "px";
      bd.style.maxHeight = ui.h ? ui.h + 'px' : '';
      bd.style.overflowY = ui.h ? 'auto' : '';
    }
    function setMin(m) { ui.min = !!m; saveUi(); box.classList.toggle('min', ui.min); q('.mn').textContent = ui.min ? '▢' : '–'; q('.mn').title = ui.min ? 'Vis' : 'Minimer'; place(); draw() } // draw() gir fersk tilstand med en gang panelet åpnes

    function mount() {
      box = document.createElement('div');
      box.id = 'lgBot';
      box.innerHTML = `<style>
        #lgBot{position:fixed;right:10px;bottom:10px;z-index:2147483647;width:260px;max-width:calc(100vw - 20px);background:#111;color:#e8e8e8;border:2px solid #ffe600;font:11px/1.3 'IBM Plex Mono',monospace;box-shadow:0 4px 18px #000a;touch-action:manipulation}
        #lgBot .hd{display:flex;align-items:center;gap:6px;padding:5px 8px;background:#1d1d1d;cursor:move;user-select:none;touch-action:none}
        #lgBot .hd b{flex:1;color:#ffe600}#lgBot .dot{width:8px;height:8px;border-radius:50%;background:#555}#lgBot.run .dot{background:#3f3;box-shadow:0 0 6px #3f3}
        #lgBot .mn{cursor:pointer;color:#bbb;padding:0 4px;font-weight:700}#lgBot .bd{padding:6px 8px 8px}
        #lgBot.min{width:auto}#lgBot.min .bd{display:none}
#lgBot .pane[hidden],#lgBot .ed[hidden]{display:none!important}#lgBot.min .hd b{flex:none}
        #lgBot .tabs{display:flex;gap:2px;margin:0 0 6px}#lgBot .tb{flex:1;background:#222;color:#bbb;border:0;border-bottom:2px solid #333;padding:8px 2px;font:700 12px 'IBM Plex Mono',monospace;cursor:pointer}
        #lgBot .tb.sel{color:#ffe600;border-bottom-color:#ffe600;background:#1a1a1a}
        #lgBot .st{color:#ccc;font-size:11px;margin-bottom:4px}
        #lgBot .kgraf{display:block;width:100%;height:26px;margin:2px 0 0;background:#0d0d0d;border:1px solid #2a2a2a}
        #lgBot .hm{display:flex;align-items:center;gap:5px;margin:3px 0 0}
        #lgBot .hm b{position:relative;flex:1;height:9px;background:#1a1a1a;border:1px solid #333}
        #lgBot .hm i{position:absolute;left:0;top:0;bottom:0;width:0;background:#3f3}
        #lgBot .hm span{color:#999;font-size:10px;white-space:nowrap}
        #lgBot .gl{color:#9fd;font-size:11px;margin:2px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #lgBot .du{display:flex;gap:6px;align-items:center;background:#3a1414;border:1px solid #f66;color:#fcc;padding:4px 6px;margin:4px 0}
        #lgBot .du[hidden]{display:none}
        #lgBot .du .dt{flex:1;font-size:11px}
        #lgBot .du button{padding:5px 12px;font:700 11px 'IBM Plex Mono',monospace;border:0;cursor:pointer}
        #lgBot .du .dy{background:#3f3;color:#000}#lgBot .du .dn{background:#333;color:#ccc}
        #lgBot .kortrad{display:flex;align-items:center;gap:5px;margin:6px 0 2px}
        #lgBot .kortrad b{font-size:10px;color:#888;letter-spacing:.5px;white-space:nowrap}
        #lgBot .kortvelg{flex:1;min-width:0;background:#1a1a1a;color:#eee;border:1px solid #555;padding:4px;font:11px 'IBM Plex Mono',monospace}
        #lgBot .dagens{margin-top:6px}
        #lgBot .rz{position:absolute;right:0;bottom:0;width:20px;height:20px;cursor:nwse-resize;touch-action:none;background:linear-gradient(135deg,transparent 0 50%,#ffe600 50% 55%,transparent 55% 65%,#ffe600 65% 70%,transparent 70% 80%,#ffe600 80% 85%,transparent 85%)}
        #lgBot.min .rz{display:none}
        #lgBot .dagens .drad{display:flex;align-items:center;gap:4px;padding:3px 2px;cursor:pointer;border-bottom:1px solid #2a2a2a}
        #lgBot .dagens .drad:hover{background:#242424}
        #lgBot .dagens .dnv{flex:0 0 70px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px}
        #lgBot .dagens .dbar{flex:1;height:10px;background:#111;border:1px solid #444;position:relative;min-width:30px}
        #lgBot .dagens .dbar i{position:absolute;inset:0;right:auto;display:block;height:100%}
        #lgBot .dagens .dv{flex:0 0 27px;text-align:right;font-size:10px;color:#bbb}
        #lgBot .dagens .dk{flex:0 0 15px;text-align:center}
        #lgBot .dagens .dhint{font-size:10px;color:#888;margin-top:4px}
        #lgBot .dagens .dresync{font-size:10px;padding:3px 8px;margin-right:4px}
        #lgBot .kortrad button{padding:6px 10px;background:#2a2a2a;color:#eee;border:0;cursor:pointer;font:11px 'IBM Plex Mono',monospace}
        #lgBot details{border:1px solid #333;margin:3px 0;background:#161616}
        #lgBot summary{cursor:pointer;padding:5px 6px;font-size:11px;color:#ddd;list-style:none;display:flex;justify-content:space-between;gap:6px}
        #lgBot summary::-webkit-details-marker{display:none}
        #lgBot .linfo{color:#888;font-size:10px;white-space:nowrap}
        #lgBot .lbody{padding:2px 6px 5px;max-height:210px;overflow:auto;font-size:11px}
        #lgBot .lrow{display:flex;justify-content:space-between;gap:6px;padding:2px 0;color:#ccc}
        #lgBot .lrow.me{color:#ffe600}
        #lgBot .ltag{color:#999}
        #lgBot .lhead{color:#999;font-size:10px;padding:2px 0}
        #lgBot .row{display:flex;gap:6px;margin:6px 0}
        #lgBot .row button{flex:1;font:700 11px 'IBM Plex Mono',monospace;padding:7px 4px;border:0;cursor:pointer;background:#2a2a2a;color:#eee}
        #lgBot .row button.main{background:#ffe600;color:#000}#lgBot .row button.on{outline:2px solid #3f3}
        #lgBot .stop{background:#ff4040!important;color:#000!important}#lgBot button:disabled{opacity:.35;cursor:default}
        #lgBot button:focus-visible,#lgBot [role="button"]:focus-visible{outline:2px solid #ffe600;outline-offset:1px}
        #lgBot input,#lgBot textarea{flex:1;min-width:0;box-sizing:border-box;background:#1a1a1a;color:#eee;border:1px solid #555;padding:4px;font:11px 'IBM Plex Mono',monospace}
        #lgBot .hint{color:#888;font-size:11px}
        #lgBot .lg{white-space:pre-wrap;color:#9aa3b5;max-height:130px;overflow:auto;font-size:11px;border-top:1px solid #333;padding-top:4px;margin-top:4px}
      </style>
      <div class="hd"><span class="dot"></span><b>LØPEGUTTEN</b><span class="mn" title="Minimer" aria-label="Minimer eller vis panelet (hurtigtast ~)">–</span></div>
      <div class="bd">
        <div class="tabs"><button class="tb" data-t="onkel">👑 Onkel</button><button class="tb" data-t="gjeng">🤝 Gjeng</button><button class="tb" data-t="topp">🏆 Topp</button></div>
        <div class="st"></div>
        <canvas class="kgraf" width="216" height="26"></canvas>
        <div class="hm"><b><i></i></b><span></span></div>
        <div class="gl"></div>
        <div class="du" hidden><span class="dt"></span><button class="dy">JA</button><button class="dn">NEI</button></div>
        <div class="pane" data-t="onkel">
          <div class="row"><button class="main" data-go="onkel">▶ SPILL</button></div>
          <div class="row"><button data-go="lav1" title="Spillets egen «Ligg lavt» 1 dag: søkelyset synker, dagen koster penger">☀ 1 DAG</button><button data-go="lav7" title="Spillets egen «Ligg lavt» 7 dager: søkelyset synker, uka koster penger">🌙 1 UKE</button></div>
          <div class="row"><button data-go="uke" title="Åpner Ukens-vinduet og trykker SPILL UKENS OSLO">📰 UKENS</button><button data-go="pump" title="Gjesten pumper STATSKASSA (Onkel-Akans kasino): 5 mill rød/sort per spinn, ubegrensede besøk via gday — stopper når turn ≥ 36 mrd eller ■ STOPP">🎰 PUMP</button></div>
          <div class="row"><button data-go="maxearn" title="MAX FORTJEN: spiller kontinuerlig for maksimal fortjeneste (mot kr 5 mrd = Gudfar ★ 6 / Spania) og banker alt over 100 mill.">💵 $$$</button><button data-go="mlode" title="MOTHERLODE: setter alt over 100 mill. i Sveits-banken \u2014 alltid minst 100 mill. i h\u00e5nda. Engangskj\u00f8r, spiller ikke videre">💰 MOTHERLODE</button></div>
          <div class="row"><button data-go="imp" title="Åpner Imperiet-lagringen (saveI) i denne fanen — Kuppkongen i Imperiet. Grindboten på maskinen må være stoppet, ellers dukker «To spill, én spiller» opp">🏛 IMPERIET</button></div>
        </div>
        <div class="pane" data-t="gjeng">
          <div class="row"><button class="main" data-go="alt">⭐ Alt</button></div>
          <div class="row"><button data-go="trib">💰 Respekt</button><button data-go="kamp">🥊 Kamp</button><button data-go="jobb">📦 Jobb</button></div>
          <div class="row"><input class="mal" placeholder="Kampmål, f.eks. gamle,stha,tveita:40" title="Bydeler i prioritert rekkefølge (gamle, stha, toyen, frogner, maj, plata, lokka, gron, tveita, grorud). «duel» = ukas duell. :40 = gå videre når vi leder med 40. Tomt = beste odds."></div>
          <div class="kortrad"><b>GJENGKORT</b><select class="kortvelg"></select><button class="kred" title="Endre kortlisten" aria-label="Rediger kortlisten">⚙</button></div>
          <div class="dagens" hidden></div>
          <div class="ed" hidden><textarea rows="7" placeholder="Én linje per kort: KODE navn"></textarea>
            <div class="row"><button class="save">💾 Lagre kort</button><button class="cancel">Avbryt</button></div></div>
        </div>
        <div class="pane" data-t="topp" hidden>
          <div class="listere"></div>
          <div class="gidlinje lhead"></div>
          <div class="row"><input class="smakt" inputmode="numeric" placeholder="makt"><input class="sgfd" inputmode="numeric" placeholder="gfd"><button class="ssend" style="flex:0 0 52px">▲ Send</button></div>
          <div class="hint">Listene hentes ved utklapp (60 s mellomlager). Send godtar bare forbedringer: høyere makt, lavere gfd. Verdiene fylles ut levende; gfd bindes til dette spillets gid. 603 «Ukas beste» telles av serveren fra vanlige makt-submits.</div>
        </div>
        <div class="row"><button class="stop">■ STOPP</button></div>
        <div class="lg"></div>
        <div class="rz" title="Dra i hjørnet for å gjøre panelet større/mindre" aria-label="Endre størrelse på panelet"></div>
      </div>`;
      document.body.appendChild(box);
      box.querySelectorAll('.tb').forEach(b => b.onclick = () => { ui.tab = b.dataset.t; saveUi(); draw() });
      box.querySelectorAll('[data-go]').forEach(b => b.onclick = () => start(b.dataset.go));
      q('.stop').onclick = () => { if (!mode) return; stopReq = true; log('stopper etter dette steget …') };
      { const f = q('.mal'); f.value = ui.fight; f.onchange = () => { ui.fight = f.value.trim(); saveUi(); log('Kampmål: ' + (ui.fight || 'beste odds')) } }
      q('.mn').onclick = e => { e.stopPropagation(); setMin(!ui.min) };
      // dra i toppen (mus og berøring); et klikk uten bevegelse på et minimert panel åpner det
      const hd = q('.hd');
      hd.addEventListener('pointerdown', e => {
        if (e.target.closest('.mn')) return;
        e.preventDefault(); // hindre tekstmarkering/lenkedrag mens boksen flyttes
        const r = box.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top, sx = e.clientX, sy = e.clientY, kode = store.get('cardCode', '') || '_';
        let moved = false; hd.setPointerCapture(e.pointerId);
        const mv = ev => { if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 4) moved = true; if (!moved) return; ui.x = ev.clientX - dx; ui.y = ev.clientY - dy; (ui.pos = ui.pos || {})[kode] = { x: ui.x, y: ui.y }; place() };
        const up = () => { hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', up); hd.removeEventListener('pointercancel', up); if (moved) saveUi(); else if (ui.min) setMin(false) };
        hd.addEventListener('pointermove', mv); hd.addEventListener('pointerup', up); hd.addEventListener('pointercancel', up);
      });
      addEventListener('resize', place);
      // dra i nedre høyre hjørne for å endre størrelsen
      const rz = q('.rz');
      rz.addEventListener('pointerdown', e => {
        e.preventDefault(); rz.setPointerCapture(e.pointerId);
        const r = box.getBoundingClientRect(), sw = r.width, sh = q('.bd').scrollHeight, sx = e.clientX, sy = e.clientY;
        const mv = ev => {
          ui.w = Math.round(Math.min(Math.max(190, sw + ev.clientX - sx), Math.min(620, innerWidth - 20)));
          ui.h = Math.round(Math.min(Math.max(140, sh + ev.clientY - sy), innerHeight - 60));
          applyStr(); place();
        };
        const up = () => { rz.removeEventListener('pointermove', mv); rz.removeEventListener('pointerup', up); rz.removeEventListener('pointercancel', up); saveUi() };
        rz.addEventListener('pointermove', mv); rz.addEventListener('pointerup', up); rz.addEventListener('pointercancel', up);
      });
      setMin(ui.min); draw(); setInterval(draw, 3000);
      // gjeng-linjen (respekt/bydeler/selgere): hent hvert 60. sekund når et spill står og boten er stille
      setInterval(async () => {
        if (!box || ui.min || !inGame() || mode || typeof gPost !== 'function') return;
        try {
          const d = await me(); if (!d) return;
          const own = Object.keys(S.dist || {}).length;
          let sel = '';
          try {
            const dc = own ? dealerCap() : 0, sv = own ? dlStashVal() : 0;
            if (own) sel = sv <= 0 ? ' · ⚠ SELGERNE TOMME' : ` · selgere ${kr(sv)} / ${kr(dc)} mnd${sv < dc * .15 ? ' ⚠' : ''}`;
          } catch (_) {}
          gjTxt = `Respekt ${d.respToday != null ? d.respToday : '?'}/${d.respCap != null ? d.respCap : '?'} · bydeler ${own}/6${sel}`;
          draw();
        } catch (_) {} // nettverk/spill-feil skal aldri drepe intervallet
      }, 60000);
      // duell-vakt: innkommende hanske må besvares raskt — JA/NEI her i panelet
      setInterval(async () => {
        if (!box || ui.min || !inGame() || mode || typeof kgPost !== 'function') return;
        try {
          const du = (S.dyn && S.dyn.gang && S.dyn.gang.duel) || null;
          const el = q('.du'); if (!el) return;
          if (du && du.st === 'p' && du.mine === 'b') { el.hidden = false; el.querySelector('.dt').textContent = '⚔ ' + ((du.A && du.A.tag) || '?') + ' har kastet hansken — ta duellen?' }
          else if (du && du.st === 'a') { el.hidden = false; el.querySelector('.dt').textContent = '⚔ Duell pågår mot ' + ((du.A && du.A.tag) || '?') }
          else el.hidden = true;
        } catch (_) {} // svar-feil logges i knappene under; vakta selv skal aldri dø
      }, 10000);
      q('.dy').onclick = async () => { q('.du').hidden = true; try { await kgPost('answer', { yes: 1 }); log('Duell: svart JA'); try { await kgLoad(true) } catch (_) {} } catch (e) { log('Duell: feil: ' + (e && e.message || e)) } };
      q('.dn').onclick = async () => { q('.du').hidden = true; try { await kgPost('answer', { yes: 0 }); log('Duell: svart NEI') } catch (e) { log('Duell: feil: ' + (e && e.message || e)) } };
      // hurtigtaster: 1–9 trykker knappene i den åpne fanen, ~ minimerer/åpner panelet
      addEventListener('keydown', e => {
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        const ae = document.activeElement;
        if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable)) return;
        if (e.key === '~' || e.key === '`') { setMin(!ui.min); return }
        const n = +e.key;
        if (n >= 1 && n <= 9) {
          const pane = box.querySelector('.pane[data-t="' + ui.tab + '"]');
          const b = pane && [...pane.querySelectorAll('[data-go]')].filter(x => !x.disabled)[n - 1];
          if (b) { e.preventDefault(); b.click() }
        }
      });
      // kortvelger og topplister til slutt — en feil her må aldri drepe dra/minimer/hurtigtaster
      try { cardsUi() } catch (e) { log('kortvelger-feil: ' + e.message) }
      try { dagensUi() } catch (e) { log('oversikt-feil: ' + e.message) }
      try { toppUi() } catch (e) { log('topp-feil: ' + e.message) }
    }

    const inGame = () => { try { return !!(typeof S !== 'undefined' && S && !S.over && !$('#game').hidden) } catch (_) { return false } };
    async function start(k) {
      if (mode) return log('Holder på allerede');
      // 🏛 IMPERIET: fungerer også fra tittelskjermen — åpner saveI (imperiet-lagringen) i denne fanen
      if (k === 'imp') {
        if (typeof impSaved !== 'function') return log('Spillet er ikke lastet (prøv om litt).');
        if (typeof S !== 'undefined' && S && S.imp && !S.over) return log('Du er allerede i Imperiet (dag ' + S.day + ').');
        const d = impSaved();
        if (!d) return log('Ingen Imperiet-lagring på dette kortet.');
        impResume();
        await sleep(2000);
        if (typeof S !== 'undefined' && S && S.imp) {
          let when = '?'; try { when = dayDate(S.day).toLocaleDateString('no-NO', { day: 'numeric', month: 'long', year: 'numeric' }) } catch (_) {}
          log('🏛 Imperiet: ' + (S.dyn ? S.dyn.nick : '?') + ' · dag ' + S.day + ' · ' + when + ' · kr ' + fmt(S.money | 0) + ' i hånda');
        } else log('Imperiet åpnet.');
        return;
      }
      const m = (k === 'onkel' || k === 'lav1' || k === 'lav7' || k === 'mlode' || k === 'maxearn') ? 'onkel' : k === 'pump' ? k : 'gjeng';
      if (!inGame()) return log('Start eller fortsett et spill først.');
      if (m === 'gjeng' && S.wk) return log('Gjengoppgavene trenger et vanlig spill, ikke Ukens Oslo.');
      mode = m; ui.running = k; stopReq = false; draw();
      try {
        if (k === 'lav1') await layLowWeek(1);
        else if (k === 'lav7') await layLowWeek(7);
        else if (k === 'uke') await uke();
        else if (k === 'pump') await pumpSkassa();
        else if (k === 'mlode') await mlode();
        else if (k === 'maxearn') await maxearn();
        else if (m === 'onkel') await onkel();
        else await gjeng(k);
        if (k === 'alt') { const code = store.get('cardCode', ''); if (code) { try { localStorage.setItem('lgDone.' + code, JSON.stringify({ at: Date.now() })); log('✔ gjengrunden markert ferdig for ' + code.slice(0, 4)) } catch (_) {} } }
      } catch (e) { log('feil: ' + String(e && e.message || e).slice(0, 80)) }
      try { saveGame() } catch (_) {}
      if (stopReq) log('Stoppet.');
      mode = null; ui.running = null; stopReq = false; draw();
    }

    // ---- 💰 MOTHERLODE: maks inntjening — alt over 100 mill. i Sveits-banken, 100 mill. lommepenger i hånda ----
    const ML_KEEP = 100000000;
    async function mlodeBank() {
      const keep = ML_KEEP;
      const openBank = async () => { await closeAll(); setTimeout(() => bankDialog(), 10); await sleep(1500) };
      if ((S.money | 0) < keep && S.swiss) { // buffer tømt — hent fra banken
        await openBank();
        const o = document.querySelector('#slip [data-out="1"]');
        if (o && !o.disabled) { o.click(); await sleep(1200); log('motherlode: hentet buffer fra banken') }
        await closeAll(); return;
      }
      if ((S.money | 0) <= keep * 1.35) return;
      if (!S.swiss) {
        await openBank();
        const o = document.querySelector('#bOpen');
        if (o && !o.disabled) { o.click(); await sleep(800) } else { await closeAll(); return log('klarte ikke åpne Sveits-banken (rank?)') }
      }
      await openBank();
      let klikk = 0;
      for (; klikk < 20; klikk++) {
        if ((S.money | 0) < keep * 2) break;
        const f = (S.money | 0) >= keep * 4 ? '0.5' : '0.25';
        const x = document.querySelector(`#slip [data-in="${f}"]`);
        if (!x || x.disabled) break;
        x.click(); await sleep(300);
      }
      await sleep(600); await closeAll();
      log(`motherlode bank: hånd kr ${fmt(S.money | 0)} · bank kr ${fmt(S.swiss ? S.swiss.bal || 0 : 0)}`);
    }
    async function mlode() {
      log('MOTHERLODE: sveiper alt over 100 mill. i Sveits-banken (engangskj\u00f8r)');
      await settle(10);
      const openBank = async () => { await closeAll(); setTimeout(() => bankDialog(), 10); await sleep(1500); return !!document.querySelector('#slip [data-in]') };
      try { saveGame() } catch (_) {}
      let runder = 0;
      while ((S.money | 0) >= 200000000 && runder < 10) { // i hver runde: legg inn alt, ta ut halvparten (\u2265 100 mill. i h\u00e5nda)
        if (!await openBank()) { await closeAll(); return log('klarte ikke \u00e5pne Sveits-banken (rank?)') }
        const inn = document.querySelector('#slip [data-in="1"]');
        if (!inn || inn.disabled) { await closeAll(); return log('fant ikke "sett inn alt"-knappen') }
        inn.click(); await sleep(600);
        const bal = (S.swiss && S.swiss.bal) || 0;
        const ut = document.querySelector('#slip [data-out="0.5"]');
        if (ut && !ut.disabled && bal >= 200000000) { ut.click(); await sleep(600); }
        await closeAll(); runder++;
        log(`motherlode runde ${runder}: h\u00e5nd kr ${fmt(S.money | 0)} \u00b7 bank kr ${fmt((S.swiss && S.swiss.bal) || 0)}`);
      }
      if ((S.money | 0) >= 135000000 && (S.money | 0) < 200000000) { // middels kasse: bank 25 %, behold 75 % (\u2265 100 mill.)
        if (await openBank()) {
          const inn = document.querySelector('#slip [data-in="0.25"]');
          if (inn && !inn.disabled) { inn.click(); await sleep(600); await closeAll(); log(`motherlode: banket 25 % \u2014 h\u00e5nd kr ${fmt(S.money | 0)} \u00b7 bank kr ${fmt((S.swiss && S.swiss.bal) || 0)}`) }
          else await closeAll();
        }
      }
      log(`MOTHERLODE ferdig: h\u00e5nd kr ${fmt(S.money | 0)} \u00b7 Sveits kr ${fmt((S.swiss && S.swiss.bal) || 0)}`);
    }

    // ---- 💵 $$$: tjenemaskin mot Gudfar-nivå 6 (Spania) — spiller kontinuerlig og banker profitten ----
    async function maxearn() {
      const sp = () => { try { const p = typeof gflP === 'function' && gflP(); return p ? (p.sp | 0) : 0 } catch (_) { return 0 } };
      const krf = n => (n / 1e9).toFixed(2) + ' mrd';
      log('$$$ Maks fortjeneste: spiller kontinuerlig, banker alt over 100 mill. — trykk STOP for å avslutte');
      while (!stopReq) {
        if (!S || S.over) { await closeAll(); log('spillet er over'); break }
        await run(40, async () => stopReq);
        await mlodeBank();
        if (stopReq) break;
        log(`tjent kr ${krf(sp())} · hånd kr ${fmt(S.money | 0)} · bank kr ${fmt((S.swiss && S.swiss.bal) || 0)}`);
        try { saveGame() } catch (_) {}
        for (const k of ['LOG', 'REP']) if (Array.isArray(BOT[k]) && BOT[k].length > 200) BOT[k].splice(0, BOT[k].length - 200);
      }
      log(`$$$ stoppet — tjent totalt kr ${krf(sp())}`);
    }

    // ---- 👑 Onkel: hele boten ----
    async function onkel() {
      log('starter');
      let stuck = 0;
      while (!stopReq) {
        if (!S || S.over) { await closeAll(); log('spillet er over'); break }
        const r = await run(40, async () => stopReq);
        try { if (BOT.kviTick) await BOT.kviTick() } catch (_) {}
        try { if (BOT.kviGrind) await BOT.kviGrind() } catch (_) {}
        const last = r.out && r.out.length ? String(r.out[r.out.length - 1]).slice(0, 70) : '';
        if (last) log(last);
        if (r.stop === 'cond') break;
        if (r.stop === 'decide' || r.stop === 'stuck') {
          const i = await info2();
          log('ukjent dialog: ' + (i ? i.title.slice(0, 40) : '?'));
          if (i) await fallback(i);
          if (++stuck > 15) { log('står fast – stopper. Svar på dialogen selv og trykk SPILL.'); break }
        } else stuck = 0;
        try { saveGame() } catch (_) {}
        for (const k of ['LOG', 'REP']) if (Array.isArray(BOT[k]) && BOT[k].length > 200) BOT[k].splice(0, BOT[k].length - 200);
      }
    }

    // ---- 🌙 Ligg lavt: spillets egen knapp (#layLowBtn) med 1- eller 7-dagersvalget ----
    async function layLowWeek(dager = 7) {
      await settle(10);
      const h0 = Math.round(S.heat || 0), d0 = S.day, m0 = S.money;
      const btn = document.querySelector('#layLowBtn');
      if (!btn || btn.disabled) return log('Ligg lavt er ikke tilgjengelig akkurat nå (er du ute og reiser?)');
      btn.click();
      for (let k = 0; k < 20 && !document.querySelector(`#slip [data-w="${dager}"]`); k++) await sleep(250);
      const w = document.querySelector(`#slip [data-w="${dager}"]`);
      if (!w) { await closeAll(); return log(`Fant ikke valget for ${dager} dag${dager > 1 ? 'er' : ''}`) }
      if (w.disabled) { await closeAll(); return log(`Ligg lavt ${dager} dag${dager > 1 ? 'er' : ''} er sperret (for lite penger til utgiftene?)`) }
      w.click();
      for (let k = 0; k < 40 * dager && S.day < d0 + dager; k++) await sleep(250);
      await settle(15);
      log(`Lå lavt i ${S.day - d0} dager · søkelys ${h0} → ${Math.round(S.heat || 0)} · kostet kr ${fmt(m0 - S.money)}`);
    }

        // ---- 📰 Ukens + Kristiansand (nov. 2026-oppløringen) ----
    async function uke() {
      if (S.wk) return log('Du er allerede i Ukens Oslo. Trykk ▶ SPILL for handel.');
      if (typeof ukWindow !== 'function') return log('Spillet er ikke lastet (ukWindow mangler).');
      ukWindow('forceOn'); log('Ukens-vinduet åpner …');
      for (let k = 0; k < 8; k++) { await settle(3);
        const b = [...document.querySelectorAll('#slip button')].find(b => b.offsetParent && !b.disabled && /SPILL UKENS OSLO/i.test(b.innerText));
        if (b) { b.click(); log('Ukens-forsøket er i gang. Trykk ▶ SPILL for handel.'); return }
      }
      log('Fant ikke SPILL UKENS OSLO — trykk den selv i avisen.');
    }
    const CFG_SAVE = 400;
    // ---- 🎰 PUMP STATSKASSA (gjest: kasPost-enter med økt gday, rød/sort 5 mill) ----
    async function pumpSkassa() {
      if (typeof kasPost !== 'function' || typeof kasLive !== 'function' || !kasLive()) return log('Ingen kontakt med kasino-serveren.');
      if (typeof kasOn === 'function' && kasOn()) return log('Dette er EIERKORTET — pump fra et kort som IKKE eier kasinoet.');
      if (S.wk) return log('Avslutt Ukens Oslo først.');
      const ID = 'd95a2e719107', GOAL = 36e9;
      log('PUMP STATSKASSA: gjest = dette kortet (' + (store.get('player','') || '?') + ')');
      const startM = Math.max(5e6, Math.round(S.money)); const floor = Math.round(startM * 0.5);
      let spins = 0, gday = parseInt(localStorage.getItem('lgPump.gday') || '0', 10) + 1;
      log('Pumpe-bankroll: kr ' + fmt(startM) + ' — spiller til ' + fmt(floor) + ' (50 %).');
      while (!stopReq) {
        if ((S.money | 0) <= floor) return log('Bankroll brukt ned til 50 % (' + fmt(floor) + ') — pump fullført.');
        gday++; localStorage.setItem('lgPump.gday', String(gday));
        const gid = S.gid || (S.gid = hsRand());
        let e = null;
        for (let i = 0; i < 8; i++) { e = await kasPost('enter', { id: ID, gid, gday: (S.day|0) + gday }); if (e && e.ok) break; if (e && e.err !== 'net') break; await sleep(4000) }
        if (!e || !e.ok) { const err = (e && e.err) || 'net'; return log('Enter-feil: ' + err + (err === 'closed' ? ' — STATSKASSA er stengt: åpne den på eierkortet.' : '')) }
        let allow = e.allow;
        while (allow > 0 && !stopReq && (S.money | 0) > floor) {
          if ((S.money | 0) <= floor) break;
          const bet = Math.max(1e5, Math.min(5e6, allow, S.money / 10));
          let r = null;
          for (let i = 0; i < 6; i++) { r = await kasPost('play', { tok: e.tok, game: 'rou', bets: [{ c: spins % 2 ? 'red' : 'black', a: bet }] }); if (r && r.ok) break; if (r && r.err !== 'net') break; await sleep(3000) }
          if (!r || !r.ok) { const err = (r && r.err) || 'net'; if (err === 'limit' || err === 'tok') break; return log('Play-feil: ' + err) }
          spins++; allow = r.allow;
          if (r.take) S.money -= r.take; if (r.pay) S.money += r.pay;
          if (spins % 25 === 0) {
            const l = await kasPost('list'); const me = (l && l.list) ? l.list.find(c => c.id === ID) : null;
            log('pump: ' + spins + ' spinn · STATSKASSA ' + (me ? 'nr ' + me.pos + ' · ' + ((me.turn || 0) / 1e9).toFixed(1) + ' mrd' : 'ikke på lista') + ' · gjest kasse ' + ((S.money / 1e9).toFixed(2)) + ' mrd');
            if (me && me.pos === 1) { try { saveGame() } catch (_) {} try { skyPush('save') } catch (_) {} log('👑 STATSKASSA er nr. 1!'); return }
          }
          if (spins % CFG_SAVE === 0) { try { saveGame() } catch (_) {} try { skyPush('save') } catch (_) {} }
          await sleep(230);
        }
      }
      log('Pump stoppet: ' + spins + ' spinn.');
    }
    // ---- 🤝 Gjeng:    // ---- 🤝 Gjeng:    // ---- 🤝 Gjeng: tributt, gatekamp, ukejobb ----
    async function settle(max = 40) {
      for (let k = 0; k < max; k++) {
        const i = await info2(); if (!i) return true;
        if (/gjslip|kgslip/.test(i.cls)) { await closeAll(); continue }
        const h = await handle(i); if (h === 'decide') await fallback(i);
        await sleep(500);
      }
      return !(await info2());
    }
    async function me() {
      for (let k = 0; k < 6; k++) { const d = await gPost('me'); if (d && d.ok) { GJ = d; GJt = Date.now(); return d } await sleep(1500 * (k + 1)) }
      return null;
    }
    // Respekt per innbetaling er best rundt kr 130 000 (166 respekt); siste innbetaling treffer taket.
    async function tribute() {
      const d = await me(); if (!d || !d.gang) return log('Ikke i en gjeng / ingen kontakt');
      let left = d.respCap - d.respToday;
      if (left <= 0) return log(`Respekt allerede full (${d.respToday}/${d.respCap})`);
      await closeAll(); gjengDialog('k');
      for (let k = 0; k < 40 && !document.querySelector('#slip #gTGo'); k++) await sleep(500);
      if (!document.querySelector('#slip #gTGo')) { await closeAll(); return log('Fant ikke tributt-skjemaet (er du i et vanlig spill?)') }
      let paid = 0, n = 0;
      while (left > 0 && n < 80 && !stopReq) {
        const money = Math.floor(S.money);
        const fill = Math.ceil(1e6 * 10 ** ((left - 396) / 300) * 1.02);
        const amt = Math.max(1000, Math.min(left <= 140 ? fill : 130000, money - 100000));
        if (money - amt < 100000) { log('For lite penger igjen'); break }
        const ta = document.querySelector('#gTA'), go = document.querySelector('#gTGo'), m = document.querySelector('#gTM');
        if (!ta || !go) break;
        const before = m.textContent; ta.value = String(amt); go.click();
        for (let k = 0; k < 120; k++) { await sleep(250); if (!go.disabled && m.textContent !== before) break } // opptil 30 s: serveren er treg når mange betaler
        n++;
        const got = /fikk\s+([\d\s ]+)\s+respekt/i.exec(m.textContent);
        if (!got) { log('Stopp: ' + m.textContent); break }
        const r = +got[1].replace(/\D/g, ''); paid += amt; left -= r;
        if (r <= 0) break;
      }
      await closeAll();
      const d2 = await me();
      log(`Respekt ${d2 ? d2.respToday : '?'}/${d2 ? d2.respCap : '?'} · betalt kr ${kr(paid)} i ${n} innbetalinger`);
    }
    // Dagens gatekamp: første bydel i kampmålet der vi leder med mindre enn marginen, ellers beste odds × gevinst.
    async function fight() {
      const m = await kgLoad(true); if (!m || !m.me) return log('Fikk ikke kartet');
      if (!(m.left > 0)) return log('Dagens kamp er allerede tatt');
      const str = kgStr(), rows = [];
      for (const d of m.dists) {
        let P = null;
        for (let k = 0; k < 4 && !(P && P.ok); k++) { P = await kgPost('pre', { d: d.id, str }); if (!(P && P.ok)) await sleep(1500 * (k + 1)) }
        const mine = (d.pts.find(p => p.gid === m.me.gid) || {}).pts || 0, oth = Math.max(0, ...d.pts.filter(p => p.gid !== m.me.gid).map(p => p.pts));
        if (P && P.ok) rows.push({ id: d.id, name: d.name, chance: P.chance, gain: P.gain || m.win, duel: !!P.duel, lead: mine - oth });
        await sleep(300);
      }
      rows.sort((a, b) => b.chance * b.gain - a.chance * a.gain);
      if (!rows.length) return log('Fikk ingen odds');
      const [list, mg] = String(ui.fight || '').trim().split(':'), want = (list || '').split(',').map(x => x.trim()).filter(Boolean), margin = +mg || 20;
      const rowOf = id => id === 'duel' ? rows.find(r => r.duel) : rows.find(r => r.id === id);
      // samme vakt som gang.mjs-fiksen: slåss bare på bydeler vi IKKE leder trygt (dueller alltid)
      const ok = r => r && (r.duel || r.lead < margin);
      const hit = want.map(id => ({ id, r: rowOf(id) })).find(x => ok(x.r));
      const best = (hit && hit.r) || (want.length ? null : rows.find(ok));
      if (!best) { const top = rows.slice().sort((a, b) => b.lead - a.lead)[0]; return log('Kamp SPART: leder overalt' + (top ? ' (tryggest: ' + top.name + ' +' + top.lead + ')' : '') + ' — dagens kamp brukes når vi trenger den') }
      log(`Kamp: ${best.name} (${best.chance} %, +${best.gain}, leder ${best.lead >= 0 ? '+' : ''}${best.lead})`);
      await closeAll(); kgFight(best.id);
      let res = null;
      for (let k = 0; k < 40 && !res; k++) {
        await sleep(500);
        const s = document.querySelector('#slip'); if (!s || $('#veil').hidden) continue;
        if (!/kgslip/.test(s.className)) { res = s.innerText.replace(/\s+/g, ' ').slice(0, 120); break }
        const r = s.querySelector('.kgres'); if (r) { res = r.textContent.trim() + ' · ' + (s.querySelector('.kgresx')?.textContent || ''); break }
        const go = [...s.querySelectorAll('footer button.primary')].find(b => /SLÅSS|KJEMP|FIGHT|SLÅ/i.test(b.innerText));
        if (go && s.querySelector('.kgchance')) { if (go.disabled) { res = 'Kampknappen er av'; break } go.click() }
      }
      log(res || 'Ingen resultat');
      await closeAll();
    }
    // Handle til dagens andel av ukas salgsjobb er solgt, og send den inn.
    async function job() {
      const d = await me(); const j = d && d.job;
      if (!j) return log('Ingen gjengjobb');
      if (j.done) return log('Ukas gjengjobb er fullført');
      if (j.myToday >= j.perDay) return log(`Dagens andel er full (kr ${kr(j.myToday)})`);
      const need = j.perDay - j.myToday, key = j.kind === 'fight' ? 'fight' : 'sale';
      log(`Gjengjobb: selger for kr ${kr(need)} …`);
      let sold = 0;
      const stopAt = Date.now() + 20 * 60000;
      while (Date.now() < stopAt && !stopReq) {
        const r = await run(40, async () => stopReq || GQ[key] + sold >= need);
        if (GQ[key] > 0) { const q = GQ[key]; await gFlush(); sold += q }
        if (sold >= need) break;
        if (r.stop === 'over') { await settle(); if (inGame()) continue }
        if (r.stop === 'over' || r.stop === 'stuck' || r.stop === 'decide') { log('Stoppet: ' + r.stop); break }
      }
      await gFlush();
      const d2 = await me();
      log(`Gjengjobb ${d2 ? 'kr ' + kr(d2.job.prog) + ' / ' + kr(d2.job.target) + ' · i dag kr ' + kr(d2.job.myToday) : '?'}`);
      try { saveGame() } catch (_) {}
    }
    async function gjeng(k) {
      await settle();
      if (k === 'alt' || k === 'trib') await tribute();
      if ((k === 'alt' || k === 'kamp') && !stopReq) await fight();
      if ((k === 'alt' || k === 'jobb') && !stopReq) await job();
      await settle();
      log('Ferdig');
    }

    // ---- kortvelger: gjengoppgavene for ett spillerkort i en ny privat fane ----
    const root = document.documentElement;
    const cards = () => { try { return JSON.parse(root.dataset.lggCards || '[]') } catch (_) { return [] } }; // kortlista publisert av TM-halvdelen
    const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    function cardsUi() {
      const sel = q('.kortvelg'), ed = q('.ed'), ta = ed.querySelector('textarea');
      const doneToday = c => { try { const v = JSON.parse(localStorage.getItem('lgDone.' + c.c) || 'null'); return v && Date.now() - v.at < 18 * 3600e3 } catch (_) { return false } };
      const liveDone = c => c.c === store.get('cardCode', '') && typeof GJ !== 'undefined' && GJ && GJ.respToday != null && GJ.respToday >= (GJ.respCap || 0) && GJ.job && (GJ.job.done || GJ.job.myToday >= (GJ.job.need || Infinity));
      const fyll = () => { // nedtrekksmeny: ● = gjengjobben er gjort i dag
        const L = cards();
        sel.innerHTML = '<option value="">' + L.length + ' kort — velg …</option>' + L.map(c => `<option value="${esc(c.c)}">${(doneToday(c) || liveDone(c)) ? '● ' : ''}${esc(c.n || c.c.slice(0, 4))} · ${esc(c.c.slice(0, 4))}</option>`).join('');
      };
      fyll();
      document.addEventListener('lggang-cards', fyll); // kortlista lagret i panelet → fyll nedtrekket på nytt
      sel.onchange = () => {
        const code = sel.value; if (!code) return;
        sel.selectedIndex = 0; root.dataset.lggOpen = code; document.dispatchEvent(new Event('lggang-open'));
        log('Åpner privat fane for ' + code.slice(0, 4));
      };
      q('.kred').onclick = () => { ta.value = cards().map(c => c.c + ' ' + (c.n || '')).join('\n'); ed.hidden = false };
      ed.querySelector('.cancel').onclick = () => { ed.hidden = true };
      ed.querySelector('.save').onclick = () => {
        // samme format som cards.txt: «KODE kallenavn», #-kommentarer, koder med eller uten bindestrek
        const list = [];
        for (const line of ta.value.split('\n')) {
          const t = line.trim(); if (!t || t.startsWith('#')) continue;
          const [first, ...rest] = t.split(/\s+/); const c = first.toUpperCase().replace(/[^A-Z0-9]/g, '');
          if (/^[A-Z0-9]{12}$/.test(c) && !list.some(x => x.c === c)) list.push({ c, n: rest.join(' ') });
        }
        root.dataset.lggSave = JSON.stringify(list); document.dispatchEvent(new Event('lggang-save'));
        ed.hidden = true; log(`Lagret ${list.length} kort`);
      };
    }


    // ---- topplister-fanen: alle Tekst-TV-listene (600–606, berømmelse, hall, Spania/KRS/Stavanger, Rekordsalg) ----
    function toppUi() {
      const lBox = q('.listere'); if (!lBox) return;
      const HS = (typeof HS_API !== 'undefined' && HS_API) ? HS_API : '/api';
      const kr = n => n >= 1e12 ? (n / 1e12).toFixed(1) + ' bn' : n >= 1e9 ? (n / 1e9).toFixed(1) + ' mrd' : n >= 1e6 ? (n / 1e6).toFixed(0) + ' mill' : String(n);
      const pid = () => typeof hsPid === 'function' ? hsPid() : '';
      const key = () => typeof hsKey === 'function' ? hsKey() : '';
      const navn = () => typeof hsName === 'function' ? hsName() : '';
      // felles HTTP-hjelper: body = POST-JSON, ellers GET uten mellomlager
      const api = async (path, body) => {
        const r = await fetch(HS + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
        const t = await r.text();
        try { return JSON.parse(t) } catch (_) { return { ok: false, err: 'HTTP ' + r.status } }
      };
      const get = api;
      const iSpill = () => { try { return !!(typeof S !== 'undefined' && S && !S.over) } catch (_) { return false } };
      const nob = v => (v && typeof v === 'object' && 'no' in v) ? (v.no ?? '') : v;
      const rangNavn = i => { try { return nob(RANKS[Math.max(0, Math.min(5, i | 0))].name) } catch (_) { return '' } };
      const ktsNår = t => { try { const d = new Date(t * 1000); return d.toLocaleDateString('nb-NO', { day: '2-digit', month: '2-digit' }) + ' kl. ' + d.toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' }) } catch (_) { return '' } };
      const lesSlot = k => {
        try {
          const raw = typeof store !== 'undefined' && store && store.get(k);
          if (!raw) return null;
          const s = typeof raw === 'string' ? JSON.parse(raw) : raw; // store.get() gir allerede objekter i dag
          return s && s.S ? s.S : s;
        } catch (_) { return null }
      };
      const finnGid = () => {
        for (const k of ['saveI', 'save']) { const s = lesSlot(k); if (s && s.gfDay != null && s.gid) return { gid: s.gid, fra: k } }
        try { if (typeof S !== 'undefined' && S && S.gid) return { gid: S.gid, fra: 'spill' } } catch (_) {}
        return { gid: '', fra: '?' };
      };
      const gfBad = () => { try { if (typeof gfBadges === 'function' && iSpill()) return gfBadges() | 0 } catch (_) {} return 7 }; // ute av spill: 1|2|4 som før
      const post = {
        krs: () => api('/krsliste.php', { a: 'top', pid: pid(), key: key() }),
        sp: () => api('/spliste.php', { a: 'top', pid: pid(), key: key() }),
        stv: () => api('/oljebaron.php', { a: 'top', pid: pid(), key: key() }),
        gfl: () => api('/gfniva.php', { a: 'top', pid: pid(), key: key() }),
        rk: () => api('/rekord.php', { a: 'top', pid: pid(), rk: iSpill() ? (S.rankIdx | 0) : 1 })
      };
      const LISTER = [
        { id: '600', navn: '600 Norgeslista', url: '/top.php?pid=P', v: 'makt', fmt: kr, ekstra: x => (x.champ ? '★' + (x.champ > 1 ? x.champ : '') + ' ' : '') + (nob(x.rankName) || rangNavn(x.rank)) + (x.god ? ' · gud' : '') },
        { id: 'fame', navn: 'Berømmelse (all time)', url: '/fame.php?pid=P', v: 'pts', fmt: kr },
        { id: '601', navn: '601 Gudfedrene (hall)', url: '/hall.php', hall: true },
        { id: '602', navn: '602 Raskeste gudfar', url: '/fast.php?pid=P', v: 'gfd', fmt: v => 'dag ' + v },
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
      const hent604 = () => api('/gjeng.php', { a: 'lists', pid: pid(), key: key(), pname: navn() }).then(d => { if (!d || !d.ok) throw new Error('gjeng-lister nei'); return d });
      const hentListe = l => l.post === 'gjeng' ? hent604() : l.post ? post[l.post]() : get(l.url.replace('P', encodeURIComponent(pid())));
      const rad = (r, i, f, ekstra) => `<div class="lrow${r.me ? ' me' : ''}"><span>${i + 1}. ${i === 0 ? '♛ ' : ''}${esc(r.name || '?')}${r.tag ? ` <span class="ltag">[${esc(r.tag)}]</span>` : ''}${ekstra ? ` <span class="lhead">${esc(ekstra)}</span>` : ''}</span><span>${esc(f)}</span></div>`;
      function tegnListe(l, det) {
        const body = det.querySelector('.lbody');
        const c = lCache[l.id];
        if (c && Date.now() - c.t < 60000) { body.innerHTML = c.html; return }
        body.innerHTML = '<div class="lhead">henter…</div>';
        hentListe(l).then(d => {
          let html = '', info = '';
          if (l.hall) {
            const H = d || {};
            if (H.weeks && H.weeks.length) html += `<div class="lhead">UKAS BESTE – VINNERE</div>` + H.weeks.slice(0, 8).map((w, i) => rad({ name: w.name }, i, (w.wk ? '+' : '') + kr(w.makt), 'uke ' + (w.no || '?'))).join('');
            (H.hall || []).slice(0, 6).forEach(sea => {
              html += `<div class="lhead">${esc(String(sea.label || '').toUpperCase())}</div>`;
              html += (sea.top || []).slice(0, 3).map((x, i) => rad(x, i, kr(x.makt), (x.bad & 2 ? '⚖ ' : '') + (x.bad & 4 ? '♛' : ''))).join('');
              if (sea.fast) html += rad({ name: '⚡ ' + sea.fast.name }, 0, 'dag ' + sea.fast.gfd, '');
            });
            if (!html) html = '<div class="lhead">ingen sesonger ferdig ennå</div>';
            try { const H0 = (H.hall || [])[0]; if (H0 && H0.top && H0.top[0]) info = `#1 ${String(H0.top[0].name || '?').slice(0, 12)}` } catch (_) {}
          } else if (l.uke) {
            const rows = d.rows || [];
            const gain = rows.some(x => x.gain != null);
            if (!rows.length) html = `<div class="lhead">${d.on ? 'ukens oslo pågår — tom' : 'ingen uke-data'}</div>`;
            else if (gain) {
              html = `<div class="lhead">ukas beste · uke ${d.no || '?'} · +makt${d.final ? ' · ferdig' : ''}</div>`;
              html += rows.slice(0, 15).map((x, i) => rad(x, i, '+' + kr(x.gain), rangNavn(x.rank))).join('');
              if (d.mypos) html += `<div class="lhead">du: pos ${d.mypos} · +${kr(d.mine | 0)}</div>`;
            } else {
              html = `<div class="lhead">ukens oslo · uke ${d.no || '?'}${d.players ? ' · ' + d.players + ' spillere' : ''}</div>`;
              html += rows.slice(0, 15).map((x, i) => rad(x, i, kr(x.makt), (x.first ? '① ' : '') + (x.tries || 1) + ' fors.')).join('');
              if (d.mypos) html += `<div class="lhead">du: pos ${d.mypos}${d.mine ? ' · ' + kr(d.mine.makt) : ''}</div>`;
            }
            try { if (d.rows && d.rows.length) info = d.mypos ? `du ${d.mypos}.` : `#1 ${String(d.rows[0].name || '?').slice(0, 12)}` } catch (_) {}
          } else if (l.del) {
            let noen = false;
            for (const [tittel, rader, f, ek] of l.del(d) || []) {
              if (!rader || !rader.length) continue;
              noen = true;
              html += `<div class="lhead">${esc(tittel.toUpperCase())}</div>`;
              html += rader.slice(0, 15).map((x, i) => rad(x, i, f(x), ek(x))).join('');
            }
            if (d.me) {
              const p = d.me.place || d.me.pos;
              html += `<div class="lhead">du: ${p ? 'pos ' + p : 'ikke med'}${d.me.days != null ? ' · ' + (d.me.days | 0) + ' dager' : ''}${d.me.pf != null ? ' · ' + kr(d.me.pf) : ''}${d.me.val != null ? ' · ' + kr(d.me.val) : ''}${d.me.amt != null ? ' · kr ' + kr(d.me.amt) : ''}</div>`;
            }
            if (l.rk && d.ever) html += `<div class="lhead">♛ størst noensinne: ${esc(d.ever.name)} kr ${kr(d.ever.amt)}</div>`;
            if (!noen && !d.me) html = '<div class="lhead">tom / ikke åpnet ennå</div>';
            try { const først = (l.del(d) || []).find(x => x[1] && x[1].length); if (først) info = `#1 ${String(først[1][0].name || '?').slice(0, 12)} ${først[2](først[1][0])}`; if (d.me && (d.me.place || d.me.pos)) info = `du ${d.me.place || d.me.pos}.` } catch (_) {}
          } else {
            const rader = (d.on !== false && d.rows) ? d.rows : null;
            if (!rader || !rader.length) { body.innerHTML = `<div class="lhead">tom / utilgjengelig</div>`; return }
            const rs = rader.map(x => ({ name: x.name, tag: x.tag, me: !!x.me, v: x[l.v], ekstra: l.ekstra ? l.ekstra(x) : '' }));
            const f = l.fmt, MAX = 20;
            html = `<div class="lhead">${esc(String(d.label || ''))}${d.ends ? ' · slutter ' + new Date(d.ends * 1000).toLocaleDateString('nb-NO') : ''}${d.players ? ' · ' + d.players + ' spillere' : ''}</div>`;
            html += rs.slice(0, MAX).map((r, i) => rad(r, i, f(r.v), r.ekstra)).join('');
            const mp = d.mypos | 0;
            const mer = rs.find(r => r.me);
            if (mer && mp > MAX) html += rad({ name: mer.name, me: true }, mp - 1, f(mer.v), '');
            if (mp) html += `<div class="lhead">du: pos ${mp}${mer ? ' · ' + f(mer.v) : ''}</div>`;
            try { info = mp ? `du ${mp}.` : `#1 ${String(rs[0].name || '?').slice(0, 12)} ${f(rs[0].v)}` } catch (_) {}
          }
          body.innerHTML = html;
          lCache[l.id] = { t: Date.now(), html };
          det.querySelector('.linfo').textContent = info;
        }).catch(e => { body.innerHTML = `<div class="lhead">feil: ${esc(e.message)}</div>` });
      }
      lBox.innerHTML = LISTER.map(l => `<details data-l="${l.id}"><summary>${esc(l.navn)}<span class="linfo"></span></summary><div class="lbody"><div class="lhead">—</div></div></details>`).join('');
      lBox.querySelectorAll('details').forEach(det => det.addEventListener('toggle', () => { if (det.open) tegnListe(LISTER.find(x => x.id === det.dataset.l), det) }));

      // ---- manuell innsendelse av makt/gfd (600/602) — samme felt som spillets egen hsEntry ----
      const sesongSt = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1, 1, 5).getTime() }; // 1. i måneden 01:05
      const sluttÅr = () => { // spillet sender end = årstall ved spillslutt, 0 underveis
        try { if (typeof S !== 'undefined' && S && !S.over && typeof dayDate === 'function') return 0 } catch (_) {}
        try { if (typeof S !== 'undefined' && S && S.over && typeof dayDate === 'function') return dayDate(S.day).getFullYear() } catch (_) {}
        const s = lesSlot('saveI') || lesSlot('save');
        try { if (s && s.day != null && typeof dayDate === 'function') return dayDate(s.day).getFullYear() } catch (_) {}
        return 2000;
      };
      const gL = q('.gidlinje');
      const sM = q('.smakt'), sG = q('.sgfd'), sB = q('.ssend');
      const oppdater = () => { // gid-linje + forhåndsfyll med LEVENDE verdier når feltene er tomme — aldri gamle tall
        const g = finnGid();
        if (gL) gL.textContent = g.gid ? `Gid: ${g.gid} (${g.fra})` : 'Gid: ikke funnet — åpne spillet først';
        if (typeof makt !== 'function' || typeof S === 'undefined' || !S || S.over) return;
        if (!sM.value) sM.value = makt();
        if (!sG.value && S.gfDay != null) sG.value = S.gfDay;
      };
      oppdater(); setInterval(oppdater, 3000);
      sB.onclick = async () => {
        const maktV = Math.floor(Number(String(sM.value).replace(/\D/g, '')) || 0);
        const gfdInp = String(sG.value).replace(/\D/g, ''); const gfd = gfdInp ? Number(gfdInp) : null;
        const gid = finnGid().gid;
        if (!maktV) return log('makt mangler — skriv inn tallet først');
        if (gfd && !gid) return log('gfd oppgitt, men fant ikke gid i lagringen — åpne spillet først');
        if (!confirm(`Sende til topplistene?\nmakt ${maktV}${gfd ? ' · gfd ' + gfd : ''} · gid ${gid || '(mangler!)'}`)) return;
        sB.disabled = true; log('sender til 600/602 …');
        try {
          let rank = 5, dist = 6, year = 2000, days = 3652, st = sesongSt(), gv = 2, god = false, wk = null;
          if (iSpill()) {
            try { year = dayDate(S.day).getFullYear() } catch (_) {}
            rank = S.rankIdx | 0; dist = Object.keys(S.dist || {}).length;
            days = S.day | 0; st = S.realStart || sesongSt();
            gv = S.rules != null ? (S.rules >= 2 ? 2 : 1) : 2;
            god = !!S.godUsed; wk = S.wk || null;
          }
          const body = { pid: pid(), gid, name: navn(), makt: maktV, rank, dist, bad: gfBad(), year, ts: Date.now(), end: sluttÅr(), god, st, days, gv, key: key() };
          if (gfd) body.gfd = gfd; // eksplisitt verdi vinner
          else { const a = lesSlot('saveI'), b = lesSlot('save'); const gf = a && a.gfDay != null ? a.gfDay : b && b.gfDay != null ? b.gfDay : null; if (gf != null) body.gfd = Math.max(1, gf | 0) }
          if (wk) body.wk = wk;
          const r = await api('/submit.php', body);
          if (!r.ok) return log('avvist: ' + (r.err === 'name_taken' ? 'navnet er tatt på Norgeslista' : r.err === 'god' ? 'god-mode-spill godtas ikke' : (r.err || JSON.stringify(r))));
          let t = 'ok — 600 oppdatert' + (r.old ? ' (MEN old:true — sesongstempel utenfor?)' : '');
          if (r.fpos != null) t += ` · 602: pos ${r.fpos || '?'} · best nå ${r.fbest || '?'}`;
          try {
            const [t6, f6] = await Promise.all([get('/top.php?pid=' + encodeURIComponent(pid())), get('/fast.php?pid=' + encodeURIComponent(pid()))]);
            if (t6.mypos) t += ` · 600: pos ${t6.mypos}`;
            if (f6.mypos) t += ` · 602: pos ${f6.mypos}`;
          } catch (_) {}
          log(t);
        } catch (e) { log('feil: ' + e.message) } finally { sB.disabled = false }
      };
    }

    // ---- dagens gjengjobb: oversikt over alle kort — respekt/jobb-prosent med rød/oransje/grønn, kamp-merke, raden klikkes for å åpne kortet ----
    function dagensUi() {
      const box = q('.dagens'); if (!box) return;
      const liveCode = () => { try { return store.get('cardCode', '') } catch (_) { return '' } };
      const farge = (p, stale) => stale ? '#666' : p >= 100 ? '#4caf50' : p >= 45 ? '#ff9800' : '#e53935';
      const tegn = () => {
        try {
          let st = {}; try { st = JSON.parse(root.dataset.lgGjeng || '{}') } catch (_) {}
          let live = {}; try { live = JSON.parse(root.dataset.lgLive || '{}') } catch (_) {}
          for (const [k, v] of Object.entries(live)) { const f = st[k]; if (!f || (v.at || 0) >= (f.at || 0)) st[k] = { ...f, ...v } }
          const L = cards(); if (!L.length) { box.hidden = true; return }
          const rows = L.map(c => {
            const s = st[c.c] || null;
            const stale = !s || Date.now() - s.at > 20 * 3600e3;
            const rp = s && s.cap ? Math.round(100 * (s.resp || 0) / s.cap) : 0;
            const jp = s && s.jp ? Math.round(100 * (s.jt || 0) / s.jp) : 0;
            return { c, s, stale, rp, jp };
          });
          const kampFerdig = s => s && (s.fight === 'used' || s.fight === 'spart');
          const ferdige = rows.filter(r => !r.stale && r.rp >= 100 && r.jp >= 100 && kampFerdig(r.s)).length;
          box.hidden = false;
          box.innerHTML = `<div class="dhint">Dagens gjengjobb — ${ferdige}/${rows.length} ferdige${ferdige === rows.length ? ' ✅' : ''}. <button type="button" class="dresync" title="Hent statusfila på nytt, og les det åpne kortet live" aria-label="Hent status på nytt">↻</button> Rad = åpne kortet.</div>` +
            rows.map((r, i) => {
              const kamp = r.stale ? '–' : r.s.fight === 'used' ? '🥊' : r.s.fight === 'spart' ? '🛡' : r.s.fight === 'ok' ? '❌' : '?';
              const navn = esc(r.c.n || r.c.c.slice(0, 4)) + (r.c.c === liveCode() ? ' ★' : '');
              const alder = r.s && r.s.at ? Math.round((Date.now() - r.s.at) / 60000) + ' min siden' : 'ingen avlesning';
              return `<div class="drad" data-k="${esc(r.c.c)}" role="button" tabindex="0" title="Respekt ${r.rp}% · Jobb ${r.jp}% · Kamp ${r.s ? r.s.fight : '?'} · ${alder}${r.stale ? ' · GAMMEL (>20 t)' : ''}">` +
                `<span class="dnv">${navn}</span>` +
                `<span class="dbar"><i style="width:${Math.min(100, r.rp)}%;background:${farge(r.rp, r.stale)}"></i></span><span class="dv">${r.stale ? '–' : r.rp + '%'}</span>` +
                `<span class="dk">${kamp}</span>` +
                `<span class="dbar"><i style="width:${Math.min(100, r.jp)}%;background:${farge(r.jp, r.stale)}"></i></span><span class="dv">${r.stale ? '–' : r.jp + '%'}</span>` +
                `</div>`;
            }).join('');
          if (!box.dataset.wired) { box.dataset.wired = '1'; box.onclick = async e => {
            if (e.target.closest('.dresync')) {
              document.dispatchEvent(new Event('lggang-resync'));
              const code = liveCode();
              if (!code || typeof gPost !== 'function') { log('↻ henter statusfila'); setTimeout(tegn, 900); return }
              log('↻ leser ' + code.slice(0, 4) + ' live …');
              const d = await gPost('me');
              let fight = null;
              if (typeof kgLoad === 'function') { const m = await kgLoad(true); if (m && m.me) fight = m.left > 0 ? 'ok' : 'used' }
              if (!d || !d.ok) { log('↻ fikk ikke gjengstatus'); setTimeout(tegn, 900); return }
              let live = {}; try { live = JSON.parse(root.dataset.lgLive || '{}') } catch (_) {}
              const prev = live[code] || {};
              live[code] = { at: Date.now(), resp: d.respToday || 0, cap: d.respCap || 3000, jt: d.job ? d.job.myToday : prev.jt, jp: d.job ? d.job.perDay : prev.jp, jd: !!(d.job && d.job.done), fight: fight || prev.fight || 'ok' };
              root.dataset.lgLive = JSON.stringify(live);
              log('↻ ' + code.slice(0, 4) + ' respekt ' + live[code].resp + '/' + live[code].cap + ' · kamp ' + live[code].fight + ' · jobb ' + (live[code].jt ?? '?'));
              tegn(); return;
            }
            const rad = e.target.closest('.drad'); if (!rad) return; root.dataset.lggOpen = rad.dataset.k; document.dispatchEvent(new Event('lggang-open')); log('Åpner privat fane for ' + rad.dataset.k.slice(0, 4))
          }; box.onkeydown = e => { const rad = e.target.closest && e.target.closest('.drad'); if (rad && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); rad.click() } } }
        } catch (_) {}
      };
      tegn(); setInterval(tegn, 20000);
      document.addEventListener('lggang-cards', tegn);
    }

    // ---- kort-åpner: en fane åpnet som #lgauto=KODE kobler kortet og åpner spillet — men KJØRER IKKE noe ----
    async function lastKort(code) {
      const tag = code.slice(0, 4);
      ui.tab = 'gjeng'; draw();
      document.title = '⏳ ' + tag + ' – kobler';
      log('Kort ' + tag + ': kobler til …');
      for (let k = 0; k < 120 && !(typeof restoreDialog === 'function' && typeof gPost === 'function' && typeof skyPull === 'function'); k++) await sleep(500);
      if (store.get('cardCode', '') !== code) {
        // en vanlig (ikke-privat) fane holder ditt eget kort; å bytte der ville koble det fra
        if (store.get('cardCode', '') && root.dataset.lggIncog !== '1' && !confirm(`Denne fanen er koblet til et annet spillerkort.\nBytte til ${tag} her? Gjør det bare i et privat vindu.`)) return log('Avbrutt');
        restoreDialog(code);
        for (let k = 0; k < 40 && !document.querySelector('#kIn'); k++) await sleep(250);
        for (let k = 0; k < 12 && store.get('cardCode', '') !== code; k++) { const g = document.querySelector('#kGo'); if (g && !g.disabled) g.click(); await sleep(1500) }
        if (store.get('cardCode', '') !== code) { document.title = '❌ ' + tag; return log('Fikk ikke koblet kortet') }
        await sleep(3000);
      }
      for (let k = 0; k < 20 && !inGame(); k++) {
        await settle(10);
        if (!store.get('save', null) && !store.get('saveI', null)) { await skyPull('card'); await sleep(2000); continue }
        if ($('#title').hidden) { await sleep(1500); continue }
        if (impSaved()) impResume(); else if (loadSave()) resumeGame(); else break;
        await sleep(1500);
      }
      if (!inGame()) { document.title = '❌ ' + tag; return log('Fant ikke noe spill på kortet') }
      document.title = '✅ ' + tag + ' – klar';
      applyStr(); place(); draw(); // panelet hopper til dette kortets huskede hjørne
      log('Kortet er lastet — kjører IKKE av seg selv. ⭐ Alt = hele gjengrunden.');
    }

    const boot = () => {
      if (!(document.body && typeof S !== 'undefined')) return setTimeout(boot, 500);
      mount();
      try { applyStr(); place() } catch (_) {}
      const m = /lgauto=([A-Z0-9]{12})/.exec(location.hash);
      if (m) { history.replaceState(null, '', location.pathname + location.search); lastKort(m[1]) }
    };
    boot();
  }
}
