(function () {
  'use strict';
  var KORT = KORTDATA;               // {prefiks4: kallenavn} — aldri fulle 12-tegns koder (husregel 7)
  var BASE = '/api/skjerm';          // same-origin proxy via panel.mjs (port 8091, HttpOnly-cookie)
  var key = new URLSearchParams(location.search).get('key') || '';
  var keyQs = key ? '&key=' + encodeURIComponent(key) : '';
  var VIS = 10000, STOR_PAUSE = 450;

  var stil = document.createElement('style');
  stil.textContent = [
    '.sjr-seksjon{margin:22px 0 8px}',
    '.sjr-hd{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin:0 0 10px;border-bottom:1px solid var(--ka,#1d2a22);padding-bottom:4px}',
    '.sjr-hd h2{margin:0;border:none;padding:0}',
    '.sjr-m{color:var(--ma,#9db3a6);font:11.5px var(--mono,monospace);display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
    '.sjr-pause{padding:3px 10px;font:600 11.5px var(--mono,monospace)}',
    '.sjr-rutenett{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px}',
    '.sjr-kort{background:var(--flat,#0b100c);border:1px solid var(--ka,#1d2a22);border-radius:6px;overflow:hidden;display:flex;flex-direction:column}',
    '.sjr-kort.sjr-onkel{border-color:#574312}',
    '.sjr-h{display:flex;justify-content:space-between;align-items:center;padding:5px 8px;font:600 11.5px var(--mono,monospace);background:#070b08;border-bottom:1px solid var(--ka,#1d2a22)}',
    '.sjr-h b{color:var(--te,#e6f2ea)} .sjr-kort.sjr-onkel .sjr-h b{color:var(--ad,#fbbf24)}',
    '.sjr-h span{color:var(--ma,#9db3a6);font-size:10.5px}',
    '.sjr-bilder{display:grid;grid-template-columns:1fr 1fr;gap:1px;background:var(--ka,#1d2a22)}',
    '.sjr-kort.sjr-en .sjr-bilder{grid-template-columns:1fr}',
    '.sjr-slot{position:relative;padding:0;border:none;border-radius:0;background:#030504;min-height:96px;display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:zoom-in;width:100%}',
    '.sjr-slot:hover{background:#09110c;border:none}',
    '.sjr-slot:disabled{cursor:default;opacity:.65}',
    '.sjr-slot img{width:100%;height:100%;object-fit:cover;display:block}',
    '.sjr-slot .sjr-tag{position:absolute;top:4px;left:4px;font:700 9.5px var(--mono,monospace);padding:1px 5px;border-radius:2px;background:rgba(3,5,4,.84);color:var(--gr,#4ade80);border:1px solid #1d4d2e;text-transform:uppercase}',
    '.sjr-slot .sjr-tom{font:11px var(--mono,monospace);color:var(--ma,#9db3a6);padding:8px;text-align:center}',
    '.sjr-status{font:10.5px var(--mono,monospace);color:var(--ma,#9db3a6);padding:4px 8px;border-top:1px solid var(--ka,#1d2a22);display:flex;justify-content:space-between}',
    '.sjr-status .sjr-live{color:var(--gr,#4ade80)}',
    '.sjr-stor{position:fixed;inset:0;background:rgba(3,5,4,.92);display:none;align-items:center;justify-content:center;flex-direction:column;gap:8px;z-index:95;padding:14px}',
    '.sjr-stor img{max-width:96vw;max-height:84vh;border:1px solid var(--ka2,#2c3d32);border-radius:6px;background:#000}',
    '.sjr-stor-topp{display:flex;align-items:center;gap:12px;font:700 13px var(--mono,monospace);color:var(--gr,#4ade80)}',
    '.sjr-lukk{padding:6px 16px;font:600 12px var(--mono,monospace)}'
  ].join('\n');
  document.head.appendChild(stil);

  var seksjon = document.createElement('section');
  seksjon.className = 'sjr-seksjon';
  seksjon.setAttribute('aria-label', 'Livebilder fra driftsøktene');
  seksjon.innerHTML =
    '<div class="sjr-hd"><h2>Livebilder <span class="linje" id="sjrTeller">henter aktive økter …</span></h2>' +
    '<div class="sjr-m"><span>oppdateres hvert ' + (VIS / 1000) + ' s</span>' +
    '<button type="button" class="sjr-pause" id="sjrPause" aria-pressed="false">Pause bilder</button></div></div>' +
    '<div class="sjr-rutenett" id="sjrRute"></div>' +
    '<div class="sjr-stor" id="sjrStor" role="dialog" aria-modal="true" aria-label="Forstørret livebilde">' +
    '<div class="sjr-stor-topp"><span id="sjrStorTittel"></span><button type="button" class="sjr-lukk" id="sjrLukk">Lukk (Esc)</button></div>' +
    '<img id="sjrStorImg" alt="Forstørret skjermbilde"></div>';

  var foot = document.querySelector('footer');
  if (foot && foot.parentNode) foot.parentNode.insertBefore(seksjon, foot);
  else document.body.appendChild(seksjon);

  var rute = document.getElementById('sjrRute');
  var teller = document.getElementById('sjrTeller');
  var paused = false;
  var klarSet = new Set(), starterSet = new Set();

  function esc(s) { return String(s || '').replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function pngUrl(p4, slot, live) { return BASE + '/png?kort=' + encodeURIComponent(p4) + '&slot=' + encodeURIComponent(slot) + (live ? '&live=1' : '') + '&t=' + Date.now() + keyQs; }
  function nyTid() { return new Date().toLocaleTimeString('nb-NO'); }

  function byggKort(p4, navn, slots, erOnkel) {
    var inner = slots.map(function (slot) {
      var id = p4 + '-' + slot;
      return '<button type="button" class="sjr-slot" data-k="' + esc(p4) + '" data-s="' + esc(slot) + '" data-navn="' + esc(navn) + '" disabled aria-label="Åpne ' + esc(navn) + ' ' + esc(slot) + '">' +
        '<span class="sjr-tag">' + esc(erOnkel ? 'onkel' : slot) + '</span>' +
        '<span class="sjr-tom">hviler</span></button>';
    }).join('');
    return '<div class="sjr-kort' + (erOnkel ? ' sjr-onkel sjr-en' : '') + '" data-kort="' + esc(p4) + '">' +
      '<div class="sjr-h"><b>' + esc(navn) + '</b><span>' + esc(p4) + '</span></div>' +
      '<div class="sjr-bilder">' + inner + '</div>' +
      '<div class="sjr-status" data-st="' + esc(p4) + '"><span>hviler</span><span></span></div></div>';
  }

  var html = byggKort('ONKEL', 'Onkel-Akan', ['imp'], true);
  Object.keys(KORT).sort(function (a, b) { return KORT[a].localeCompare(KORT[b], 'nb'); }).forEach(function (p4) {
    html += byggKort(p4, KORT[p4], ['imp', 'nor'], false);
  });
  rute.innerHTML = html;

  function oppdaterSlot(btn) {
    var p4 = btn.dataset.k, slot = btn.dataset.s, id = p4 + '-' + slot;
    var erKlar = klarSet.has(id), erStart = starterSet.has(id);
    if (!erKlar) {
      btn.disabled = true;
      var tom = btn.querySelector('.sjr-tom');
      var im = btn.querySelector('img');
      if (im) im.remove();
      if (!tom) {
        tom = document.createElement('span');
        tom.className = 'sjr-tom';
        btn.appendChild(tom);
      }
      tom.textContent = erStart ? 'starter …' : 'hviler';
      return;
    }
    btn.disabled = false;
    var tom0 = btn.querySelector('.sjr-tom');
    if (tom0) tom0.remove();
    var img = btn.querySelector('img');
    if (!img) {
      img = document.createElement('img');
      img.alt = p4 + '-' + slot;
      img.onload = function () { btn.dataset.ok = '1'; oppdaterKortStatus(p4); };
      img.onerror = function () { btn.dataset.ok = '0'; oppdaterKortStatus(p4); };
      btn.appendChild(img);
    }
    img.src = pngUrl(p4, slot);
  }

  function oppdaterKortStatus(p4) {
    var st = rute.querySelector('.sjr-status[data-st="' + p4 + '"]');
    if (!st) return;
    var slots = rute.querySelectorAll('.sjr-slot[data-k="' + p4 + '"]');
    var live = [], start = [];
    slots.forEach(function (b) {
      var id = p4 + '-' + b.dataset.s;
      if (klarSet.has(id)) live.push(p4 === 'ONKEL' ? 'live' : b.dataset.s);
      else if (starterSet.has(id)) start.push(b.dataset.s);
    });
    if (live.length) st.innerHTML = '<span class="sjr-live">live: ' + esc(live.join('+')) + '</span><span>' + nyTid() + '</span>';
    else if (start.length) st.innerHTML = '<span>starter: ' + esc(start.join('+')) + '</span><span></span>';
    else st.innerHTML = '<span>hviler</span><span></span>';
  }

  function hentAktive() {
    if (paused) return;
    fetch(BASE + '/aktive' + (key ? '?key=' + encodeURIComponent(key) : ''), { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d) return;
        klarSet = new Set(d.klar || []);
        starterSet = new Set(d.starter || []);
        teller.textContent = '· ' + klarSet.size + ' live' + (starterSet.size ? ' · ' + starterSet.size + ' starter' : '') + ' · ' + (Object.keys(KORT).length + 1) + ' kort';
        rute.querySelectorAll('.sjr-slot').forEach(oppdaterSlot);
        oppdaterKortStatus('ONKEL');
        Object.keys(KORT).forEach(oppdaterKortStatus);
      })
      .catch(function () {});
  }

  var storEl = document.getElementById('sjrStor');
  var storImg = document.getElementById('sjrStorImg');
  var storTittel = document.getElementById('sjrStorTittel');
  var storTimer = null, storK = '', storS = '';

  function nesteStor() {
    clearTimeout(storTimer);
    if (paused || !storK || storEl.style.display === 'none') return;
    storTimer = setTimeout(function () {
      if (!paused && storK && storEl.style.display !== 'none') storImg.src = pngUrl(storK, storS, true);
    }, STOR_PAUSE);
  }
  storImg.onload = nesteStor;
  storImg.onerror = function () { clearTimeout(storTimer); storTimer = setTimeout(nesteStor, 1200); };

  rute.addEventListener('click', function (e) {
    var btn = e.target.closest('.sjr-slot');
    if (!btn || btn.disabled) return;
    storK = btn.dataset.k; storS = btn.dataset.s;
    storTittel.textContent = btn.dataset.navn + ' (' + storK + (storK === 'ONKEL' ? '' : ' · ' + storS) + ') · LIVE (~1 s)';
    storEl.style.display = 'flex';
    clearTimeout(storTimer);
    storImg.src = pngUrl(storK, storS, true);
  });

  function lukk() { storEl.style.display = 'none'; clearTimeout(storTimer); storK = ''; }
  document.getElementById('sjrLukk').addEventListener('click', lukk);
  storEl.addEventListener('click', function (e) { if (e.target === storEl) lukk(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') lukk(); });
  document.getElementById('sjrPause').addEventListener('click', function () {
    paused = !paused;
    this.textContent = paused ? 'Fortsett bilder' : 'Pause bilder';
    this.setAttribute('aria-pressed', String(paused));
    if (!paused) hentAktive();
  });

  hentAktive();
  setInterval(hentAktive, VIS);
})();
