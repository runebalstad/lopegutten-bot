// Live-skjermbilder fra kjørende drift-økter: kobler til hver økts CDP-endepunkt
// (DevToolsActivePort i profil-mappa) og henter Page.captureScreenshot.
// KOMPLETT PASSIV: åpner ingenting, klikker ingenting, starter ingenting.
// Egen liten GUI på /view med rutenett av alle kort. Port 8092, nøkkel-beskyttet.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import WebSocket from 'ws';

const ROT = join(homedir(), '.local/share/lopegutten-bot');
const PORT = Number(process.env.LG_SKJERM_PORT || 8092);
const NOKKEL = readFileSync(join(ROT, 'panelnokkel.txt'), 'utf8').trim();
const CACHE_MS = 10000;     // rutenett: 10 s cache (trygt for alle økter samtidig)
const LIVE_CACHE_MS = 800; // forstørret / Overta (?live=1): ~1 bilde/s for det ene vinduet du ser på

const kortnavn = () => {
  const m = {};
  try {
    for (const l of readFileSync('/home/ai/.config/lopegutten-bot/cards.txt', 'utf8').split('\n')) {
      const p = l.trim().split(/\s+/);
      if (p[0] && /^[A-Z0-9]{6,}$/.test(p[0]) && p.length > 1) m[p[0]] = p.slice(1).join(' ');
    }
  } catch (_) {}
  return m;
};

// ---------- CDP-hent ----------
// «Kjører økten?» = det finnes en chrome-hovedprosess med akkurat denne profilen.
// Gravsteins-filer (døde økter) ignoreres; oppstartsfase retries. Vi SLETTER aldri filer.
import { execFile } from 'node:child_process';
const kjorer = profil => new Promise(res => execFile('pgrep', ['-f', 'user-data-dir=' + profil], (err, out) => res(!err && !!out.trim())));
const vent = ms => new Promise(r => setTimeout(r, ms));
const cdpEn = (port, sti, quality = 62) => new Promise((resolve, reject) => {
  const ws = new WebSocket('ws://127.0.0.1:' + port + sti, { maxPayload: 64 * 1024 * 1024 });
  const ferdig = (feil, buf) => { try { ws.close() } catch (_) {} clearTimeout(t); feil ? reject(feil) : resolve(buf) };
  const t = setTimeout(() => ferdig(new Error('timeout')), 9000);
  let id = 0;
  const send = (metode, param, sesjonsid) => ws.send(JSON.stringify({ id: ++id, method: metode, params: param || {}, sessionId: sesjonsid }));
  ws.on('error', e => ferdig(e));
  ws.on('message', d => {
    let m; try { m = JSON.parse(d) } catch (_) { return }
    if (m.id && m.error) return ferdig(new Error(m.error.message || 'CDP-feil'));
    if (m.id && m.result) {
      if (m.result.targetInfos) {
        const sider = m.result.targetInfos.filter(x => x.type === 'page');
        const spill = sider.find(x => /lopegutten/.test(x.url)) || sider[0];
        if (!spill) return ferdig(new Error('ingen spill-side'));
        send('Target.attachToTarget', { targetId: spill.targetId, flatten: true });
      } else if (m.result.data) ferdig(null, Buffer.from(m.result.data, 'base64'));
    }
    if (m.method === 'Target.attachedToTarget') { send('Page.captureScreenshot', { format: 'jpeg', quality }, m.params.sessionId) }
  });
  ws.on('open', () => send('Target.getTargets', {}));
});
const profilFor = (kort, slot) => kort === 'ONKEL' ? join(ROT, 'card-onkel') : join(ROT, 'card-' + kort + '-' + slot);
const cdpHent = async (kort, slot, quality = 62) => {
  const profil = profilFor(kort, slot);
  const portfil = join(profil, 'DevToolsActivePort');
  if (!existsSync(portfil) || !(await kjorer(profil))) throw new Error('ingen kjorende okt for dette kortet');
  // startbeskyttelse: aldri CDP mot en økt i oppstartsfase (første ~50 s) — det var dette
  // som drepte 17-18 av 22 økter per syklus før beskyttelsen
  try { const alder = Date.now() - statSync(portfil).mtimeMs; if (alder < 50000) throw new Error('okten starter fortsatt (' + Math.round((50000 - alder) / 1000) + ' s)') } catch (e) { if (/starter/.test(e.message)) throw e }
  let port, sti;
  try { [port, sti] = readFileSync(portfil, 'utf8').trim().split('\n') } catch (_) { throw new Error('ingen kjorende okt for dette kortet') }
  let sist = null;
  for (let forsok = 0; forsok < 4; forsok++) {
    try { return await cdpEn(port, sti, quality) } catch (e) {
      sist = e;
      // porten kan være i oppstartsfase — men hvis prosessen er borte er økten død, gi opp med en gang
      if (!(await kjorer(profil))) break;
      if (forsok < 3) await vent(1400);
    }
  }
  throw sist || new Error('ukjent feil');
};

// Passive liste over aktive økter (kun 4-tegns prefiks + ONKEL, cache 5 s) så klienten slipper 404-spam
let aktCache = { data: null, tid: 0 };
async function aktiveSlots() {
  if (aktCache.data && Date.now() - aktCache.tid < 5000) return aktCache.data;
  const args = await new Promise(res => execFile('ps', ['-eo', 'args'], { maxBuffer: 8 * 1024 * 1024 }, (e, o) => res(String(o || ''))));
  const klar = new Set(), starter = new Set();
  const sjekk = (id, profil) => {
    if (!args.includes('user-data-dir=' + profil)) return;
    const pf = join(profil, 'DevToolsActivePort');
    if (!existsSync(pf)) { starter.add(id); return }
    try { (Date.now() - statSync(pf).mtimeMs < 50000 ? starter : klar).add(id) } catch (_) { starter.add(id) }
  };
  sjekk('ONKEL-imp', join(ROT, 'card-onkel'));
  for (const k of Object.keys(KORT)) {
    const p4 = k.slice(0, 4);
    sjekk(p4 + '-imp', join(ROT, 'card-' + k + '-imp'));
    sjekk(p4 + '-nor', join(ROT, 'card-' + k + '-nor'));
  }
  const data = { klar: [...klar], starter: [...starter], ts: Date.now() };
  aktCache = { data, tid: Date.now() };
  return data;
}

// ---------- CDP-økt med flere kommandoer (til «Overta»: klikk/tekst) ----------
// Samme passiv-tilkobling som skjermbildene: DevToolsActivePort + pgrep-prosessjekk.
// Gjeldkort-profiler KUN (gyldigKort) — aldri onkel-profilen. Etter kommandoen lukkes økten.
function gyldigKort(k) {
  let kort = String(k || '').toUpperCase();
  if (/^[A-Z0-9]{4}$/.test(kort)) kort = Object.keys(KORT).find(x => x.startsWith(kort)) || kort;
  return /^[A-Z0-9]{12}$/.test(kort) && kort in KORT ? kort : null;
}
const lesPost = req => new Promise(r => { let b = ''; req.on('data', d => { b += d; if (b.length > 1e5) req.destroy() }); req.on('end', () => { try { r(JSON.parse(b || '{}')) } catch (_) { r({}) } }); req.on('error', () => r({})) });
function cdpSesjon(kort, slot) {
  return new Promise((resolve, reject) => {
    const profil = join(ROT, 'card-' + kort + '-' + slot);
    const portfil = join(profil, 'DevToolsActivePort');
    if (!existsSync(portfil)) return reject(new Error('ingen kjorende okt for dette kortet'));
    kjorer(profil).then(lever => {
      if (!lever) return reject(new Error('ingen kjorende okt for dette kortet'));
      let port, sti;
      try { [port, sti] = readFileSync(portfil, 'utf8').trim().split('\n') } catch (_) { return reject(new Error('ingen kjorende okt for dette kortet')) }
      const ws = new WebSocket('ws://127.0.0.1:' + port + sti, { maxPayload: 4 * 1024 * 1024 });
      let id = 0, sesj = null, ferdig = false;
      const vent = new Map();
      const send = (metode, param) => new Promise((res, rej) => { if (ferdig) return rej(new Error('okt lukket')); const i = ++id; vent.set(i, { res, rej }); try { ws.send(JSON.stringify({ id: i, method: metode, params: param || {}, sessionId: sesj || undefined })) } catch (e) { rej(e) } });
      const lukk = () => { ferdig = true; for (const v of vent.values()) v.rej(new Error('okt lukket')); try { ws.close() } catch (_) {} };
      const t = setTimeout(() => { lukk(); reject(new Error('cdp timeout')) }, 12000);
      ws.on('error', e => { if (!ferdig) { ferdig = true; clearTimeout(t); reject(e) } lukk() });
      ws.on('message', d => {
        let m; try { m = JSON.parse(d) } catch (_) { return }
        if (m.id && vent.has(m.id)) { const v = vent.get(m.id); vent.delete(m.id); m.error ? v.rej(new Error(m.error.message || 'CDP-feil')) : v.res(m.result); return }
        if (m.id && m.result) {
          if (m.result.targetInfos) {
            const sider = m.result.targetInfos.filter(x => x.type === 'page');
            const spill = sider.find(x => /lopegutten/.test(x.url)) || sider[0];
            if (!spill) { clearTimeout(t); lukk(); return reject(new Error('ingen spill-side')) }
            return send('Target.attachToTarget', { targetId: spill.targetId, flatten: true });
          }
          if (m.result.sessionId) { sesj = m.result.sessionId; clearTimeout(t); return resolve({ send, lukk }) }
        }
      });
      ws.on('open', () => send('Target.getTargets', {}));
    });
  });
}
// klikk på spill-siden: koordinater i bildepiksler skaleres til øktens CSS-viewport (Page.getLayoutMetrics)
async function cdpKlikk(kort, slot, x, y, w, h) {
  const s = await cdpSesjon(kort, slot);
  try {
    const m = await s.send('Page.getLayoutMetrics', {});
    const lv = (m.css && m.css.layoutViewport) || m.layoutViewport || {};
    const vpW = lv.clientWidth || lv.width, vpH = lv.clientHeight || lv.height;
    if (!vpW || !vpH) throw new Error('fant ikke viewport');
    const imgW = Number(w) > 0 ? Number(w) : vpW, imgH = Number(h) > 0 ? Number(h) : vpH;
    const sx = Math.round(x * vpW / imgW), sy = Math.round(y * vpH / imgH);
    await s.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: sx, y: sy, button: 'none', pointerType: 'mouse' });
    await s.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: sx, y: sy, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' });
    await s.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: sx, y: sy, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' });
    return { ok: true, x: sx, y: sy, viewport: { w: vpW, h: vpH } };
  } finally { s.lukk() }
}
async function cdpTekst(kort, slot, tekst) {
  const s = await cdpSesjon(kort, slot);
  try { await s.send('Input.insertText', { text: String(tekst).slice(0, 200) }); return { ok: true } }
  finally { s.lukk() }
}

// ---------- cache + dedupe ----------
const cache = new Map(), paagar = new Map();
async function hent(kort, slot, live = false) {
  const nokkel = kort + '-' + slot;
  const ttl = live ? LIVE_CACHE_MS : CACHE_MS;
  const c = cache.get(nokkel);
  if (c && Date.now() - c.tid < ttl) return c.buf;
  if (paagar.has(nokkel)) return paagar.get(nokkel);
  const p = cdpHent(kort, slot, live ? 50 : 62).then(buf => { cache.set(nokkel, { buf, tid: Date.now() }); paagar.delete(nokkel); return buf })
    .catch(e => { paagar.delete(nokkel); throw e });
  paagar.set(nokkel, p);
  return p;
}

// ---------- GUI ----------
const SIDE = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'skjerm.html'), 'utf8');
const EMBED = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'skjerm-embed.js'), 'utf8');
const KORT = kortnavn();
// Husregel 7: eksponer ALDRI fulle 12-tegns kortkoder i nettleser/DOM/URL — kun 4-tegns prefiks
const KORT4 = Object.fromEntries(Object.entries(KORT).map(([k, v]) => [k.slice(0, 4), v]));

createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  res.setHeader('access-control-allow-origin', '*');
  if (u.searchParams.get('key') !== NOKKEL) { res.statusCode = 404; return res.end('ikke funnet') }
  try {
    if (u.pathname === '/view') {
      res.setHeader('content-type', 'text/html; charset=utf-8');
      return res.end(SIDE.replace('KORTDATA', JSON.stringify(KORT4)));
    }
    if (u.pathname === '/embed.js') {
      res.setHeader('content-type', 'application/javascript; charset=utf-8');
      res.setHeader('cache-control', 'no-store');
      return res.end(EMBED.replace('KORTDATA', JSON.stringify(KORT4)));
    }
    if (u.pathname === '/api/kort') {
      res.setHeader('content-type', 'application/json; charset=utf-8');
      return res.end(JSON.stringify(KORT4));
    }
    if (u.pathname === '/api/aktive') {
      res.setHeader('content-type', 'application/json; charset=utf-8');
      res.setHeader('cache-control', 'no-store');
      return res.end(JSON.stringify(await aktiveSlots()));
    }
    if (u.pathname === '/klikk' && req.method === 'POST') {
      res.setHeader('content-type', 'application/json; charset=utf-8');
      const b = await lesPost(req);
      const kort = gyldigKort(b.kort);
      const slot = b.slot === 'nor' ? 'nor' : 'imp';
      if (!kort) { res.statusCode = 400; return res.end(JSON.stringify({ ok: false, err: 'ugyldig kort' })) }
      if (!Number.isFinite(Number(b.x)) || !Number.isFinite(Number(b.y))) { res.statusCode = 400; return res.end(JSON.stringify({ ok: false, err: 'ugyldige koordinater' })) }
      try { return res.end(JSON.stringify(await cdpKlikk(kort, slot, Number(b.x), Number(b.y), Number(b.w), Number(b.h)))) }
      catch (e) { res.statusCode = 503; return res.end(JSON.stringify({ ok: false, err: String(e && e.message || e).slice(0, 120) })) }
    }
    if (u.pathname === '/tekst' && req.method === 'POST') {
      res.setHeader('content-type', 'application/json; charset=utf-8');
      const b = await lesPost(req);
      const kort = gyldigKort(b.kort);
      const slot = b.slot === 'nor' ? 'nor' : 'imp';
      if (!kort) { res.statusCode = 400; return res.end(JSON.stringify({ ok: false, err: 'ugyldig kort' })) }
      if (!b.tekst) { res.statusCode = 400; return res.end(JSON.stringify({ ok: false, err: 'tekst mangler' })) }
      try { return res.end(JSON.stringify(await cdpTekst(kort, slot, b.tekst))) }
      catch (e) { res.statusCode = 503; return res.end(JSON.stringify({ ok: false, err: String(e && e.message || e).slice(0, 120) })) }
    }
    if (u.pathname === '/png') {
      let kort = (u.searchParams.get('kort') || '').toUpperCase();
      const slot = u.searchParams.get('slot') === 'nor' ? 'nor' : 'imp';
      const live = u.searchParams.get('live') === '1';
      if (kort !== 'ONKEL') {
        if (/^[A-Z0-9]{4}$/.test(kort)) kort = Object.keys(KORT).find(k => k.startsWith(kort)) || kort;
        if (!/^[A-Z0-9]{12}$/.test(kort) || !(kort in KORT)) { res.statusCode = 400; return res.end('ugyldig kort') }
      }
      try {
        const buf = await hent(kort, slot, live);
        res.setHeader('content-type', 'image/jpeg');
        res.setHeader('cache-control', 'no-store');
        return res.end(buf);
      } catch (e) {
        const m = String(e && e.message || e);
        res.statusCode = /ECONNREFUSED|grav|ingen kjorende/i.test(m) ? 404 : 503;
        return res.end('ingen skjerm: ' + m);
      }
    }
    res.statusCode = 404; res.end('ikke funnet');
  } catch (e) { res.statusCode = 500; res.end('feil: ' + e) }
}).listen(PORT, '0.0.0.0', () => console.log('skjerm-tjeneste på 0.0.0.0:' + PORT));
