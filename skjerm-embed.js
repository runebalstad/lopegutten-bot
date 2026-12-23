(function () {
  'use strict';
  var KORT = KORTDATA;               // {fullKode: kallenavn} injisert av skjerm.mjs
  var BASE = (location.protocol === 'https:' ? 'https:' : 'http:') + '//' + location.hostname + ':8092';
  var key = new URLSearchParams(location.search).get('key') || '';
  var VIS = 14000, STOR = 4000;

  var stil = document.createElement('style');
  stil.textContent = [
    '.sjr-seksjon{margin:18px 0;padding:14px;border:1px solid #2a323c;border-radius:10px;background:#11161d}',
    '.sjr-tittel{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px}',
    '.sjr-tittel b{font-size:15px}', '.sjr-m{color:#7d8a97;font-size:12px}',
    '.sjr-pause{font-size:12px;color:#7d8a97;cursor:pointer;user-select:none}',
    '.sjr-rutenett{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}',
    '.sjr-kort{background:#1d232b;border:1px solid #2a323c;border-radius:8px;overflow:hidden;cursor:zoom-in}',
    '.sjr-h{display:flex;justify-content:space-between;padding:4px 7px;font-size:11px;background:#141920}',
    '.sjr-h b{color:#dfe7ee}', '.sjr-h span{color:#7d8a97}',
    '.sjr-bilder{display:flex;gap:1px}', '.sjr-bilder img{width:50%;display:block;background:#000;min-height:110px;opacity:.92}',
    '.sjr-status{font-size:10px;color:#7d8a97;padding:3px 7px}',
    '.sjr-bilder img.sjr-dod{opacity:.25}',
    '.sjr-stor{position:fixed;inset:0;background:rgba(0,0,0,.85);display:none;align-items:center;justify-content:center;flex-direction:column;z-index:9999}',
    '.sjr-stor img{max-width:96vw;max-height:86vh;border:1px solid #333;border-radius:6px}',
    '.sjr-lukk{margin-top:8px;padding:6px 18px;background:#222;color:#eee;border:1px solid #444;border-radius:6px;cursor:pointer;font-size:13px}'
  ].join('\n');
  document.head.appendChild(stil);

  var seksjon = document.createElement('section');
  seksjon.className = 'sjr-seksjon';
  seksjon.innerHTML =
    '<div class="sjr-tittel"><b>🎥 Livebilder fra driftsøktene</b>' +
    '<span class="sjr-m">' + Object.keys(KORT).length + ' kort × 2 økter · småbilder hvert ' + (VIS / 1000) + ' s · stor visning hvert ' + (STOR / 1000) + ' s · <span class="sjr-pause" id="sjrPause">⏸ pause</span></span></div>' +
    '<div class="sjr-rutenett" id="sjrRute"></div>' +
    '<div class="sjr-stor" id="sjrStor"><img id="sjrStorImg" alt=""><button class="sjr-lukk" id="sjrLukk">lukk (Esc)</button></div>';
  document.body.appendChild(seksjon);

  var rute = document.getElementById('sjrRute'), paused = false;
  function imgTag(k, slot) {
    return '<img loading="lazy" data-k="' + k + '" data-s="' + slot + '" src="' + BASE + '/png?key=' + key + '&kort=' + k + '&slot=' + slot + '&t=0" alt="' + k.slice(0, 4) + '-' + slot + '">';
  }
  var html = '';
  Object.keys(KORT).forEach(function (k) {
    html += '<div class="sjr-kort"><div class="sjr-h"><b>' + KORT[k] + '</b><span>' + k.slice(0, 4) + '</span></div>' +
      '<div class="sjr-bilder">' + imgTag(k, 'imp') + imgTag(k, 'nor') + '</div>' +
      '<div class="sjr-status" data-s="' + k + '">…</div></div>';
  });
  rute.innerHTML = html;

  rute.querySelectorAll('img').forEach(function (im, i) {
    im.onerror = function () { im.classList.add('sjr-dod'); settStatus(im, 'ingen økt akkurat nå'); };
    im.onload = function () { im.classList.remove('sjr-dod'); settStatus(im, 'live ✓ ' + nyTid()); };
    setInterval(function () {
      if (!paused && !im.classList.contains('sjr-dod')) im.src = im.src.split('&t=')[0] + '&t=' + Date.now();
    }, VIS + (i % 8) * 450);
  });
  function settStatus(im, txt) {
    var s = rute.querySelector('.sjr-status[data-s="' + im.dataset.k + '"]');
    if (s) s.textContent = txt;
  }
  function nyTid() { return new Date().toLocaleTimeString('nb-NO'); }

  var storBilde = document.getElementById('sjrStorImg'), storTimer = null;
  rute.querySelectorAll('.sjr-kort').forEach(function (kortEl) {
    kortEl.addEventListener('click', function () {
      var im = kortEl.querySelector('img');
      storBilde.src = im.src;
      storBilde.onerror = function () { storBilde.src = storBilde.src.split('&t=')[0] + '&t=' + Date.now(); };
      document.getElementById('sjrStor').style.display = 'flex';
      clearInterval(storTimer);
      storTimer = setInterval(function () {
        if (!paused && storBilde.src) storBilde.src = storBilde.src.split('&t=')[0] + '&t=' + Date.now();
      }, STOR);
    });
  });
  function lukk() { document.getElementById('sjrStor').style.display = 'none'; clearInterval(storTimer); }
  document.getElementById('sjrLukk').addEventListener('click', lukk);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') lukk(); });
  document.getElementById('sjrPause').addEventListener('click', function () {
    paused = !paused;
    this.textContent = paused ? '▶ fortsett' : '⏸ pause';
  });
})();
