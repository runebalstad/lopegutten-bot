// Live-panel for lopegutten-bot: drift, kort, Onkel-Akan, gjengkassa, Norgeslista, logger.
// Leser KUN — ingenting i bottene påvirkes. Startes via gjeng-panel.service.
// Nøkkel: alle kall krever ?key=... (eller cookie) — genereres første gang til panelnokkel.txt.
import { createServer } from 'node:http';
import { readFileSync, readdirSync, statSync, writeFileSync, appendFileSync, existsSync, createWriteStream } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import WebSocket from 'ws';

const ROT = join(homedir(), '.local/share/lopegutten-bot');
const NATT = join(ROT, 'gang-natt');
const LOGG = join(ROT, 'logs');
const REPO = '/home/ai/src/lopegutten-bot';
const PORT = Number(process.env.LG_PANEL_PORT || 8091);

// ---------- nøkkel ----------
const NOKKELFIL = join(ROT, 'panelnokkel.txt');
let NOKKEL = '';
try { NOKKEL = readFileSync(NOKKELFIL, 'utf8').trim() } catch (_) {}
if (!NOKKEL) { NOKKEL = randomBytes(12).toString('hex'); writeFileSync(NOKKELFIL, NOKKEL + '\n') }

// ---------- hjelpere ----------
const leseFil = (p, maks = 400000) => { try { const b = readFileSync(p); return b.length > maks ? b.subarray(b.length - maks).toString('utf8') : b.toString('utf8') } catch (_) { return '' } };
const tailLinjer = (p, n = 60) => leseFil(p, 300000).split('\n').filter(Boolean).slice(-n);
const sistFil = (mappe, re) => { try { return readdirSync(mappe).filter(f => re.test(f)).map(f => { const s = statSync(join(mappe, f)); return { f, m: s.mtimeMs, p: join(mappe, f) } }).sort((a, b) => b.m - a.m)[0] || null } catch (_) { return null } };
const kjor = (cmd, arg, opts = {}) => new Promise(r => execFile(cmd, arg, { timeout: 8000, ...opts }, (e, so, se) => r({ ut: String(so || ''), feil: String(se || e && e.message || '') })));

// ---------- systemd-timere/units ----------
async function units() {
  const r = await kjor('systemctl', ['--user', 'list-timers', '--all', '--no-pager']);
  const ut = [];
  for (const linje of r.ut.split('\n')) {
    if (!/\.timer/.test(linje) || !/gjeng|dag|natt|drift/.test(linje)) continue;
    const tid = linje.match(/(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\s+UTC/g) || [];
    const tn = linje.match(/([a-z0-9.\-]+\.timer)/);
    if (tn) ut.push({ navn: tn[1], neste: tid[0] || linje.trim().split(/\s{2,}/)[0], sist: tid[1] || '' });
  }
  const aktiv = await kjor('systemctl', ['--user', 'is-active', 'gjeng-drift.service', 'gjengjobb.service']);
  return { timere: ut, drift: (aktiv.ut.split('\n')[0] || '').trim(), natt: (aktiv.ut.split('\n')[1] || '').trim() };
}

// ---------- driftslogg ----------
function parseDrift(txt) {
  const kort = {}, tell = { norgeslista: 0, tid: 0, kassetak: 0, etterporsel: 0, ach: 0 };
  let betalt = 0, betalinger = 0;
  for (const l of txt.split('\n')) {
    const m = l.match(/^\[([A-Z0-9]{4})[^\]]*\] (\S+) ?(.*)$/);
    if (!m) continue;
    const kode = m[1], hend = m[2], rest = m[3];
    if (hend === 'END') {
      const o = kort[kode] || (kort[kode] = {});
      const deler = rest.split('} {');
      // Defensivt: gamle END-linjer mangler swiss/paaVei/stv/slekt/aar — bare feltet finnes, settes det.
      try {
        const j = JSON.parse(deler[0] + '}');
        o.dag = j.day; o.penger = j.money; o.rank = j.rank;
        if (Number.isFinite(j.swiss)) o.swiss = j.swiss;
        if (Number.isFinite(j.paaVei)) o.paaVei = j.paaVei;
        if (Number.isFinite(j.aar)) o.aar = j.aar;
        if (j.stv && typeof j.stv === 'object') o.stv = { done: !!j.stv.done, mis: (j.stv.mis | 0) || 0 };
        if (j.slekt && typeof j.slekt === 'object') o.slekt = { fam: String(j.slekt.fam || ''), nick: String(j.slekt.nick || ''), fig: String(j.slekt.fig || ''), done: !!j.slekt.done };
      } catch (_) {}
      if (deler[1]) try { const g = JSON.parse('{' + deler[1]); o.resp = g.respToday; o.cap = g.respCap; if (g.job) o.jobb = { kind: g.job.kind, prog: g.job.prog, target: g.job.target, myToday: g.job.myToday, perDay: g.job.perDay } } catch (_) {}
    } else if (hend === 'ACH') { tell.ach++; try { const j = JSON.parse(rest); const o = kort[kode] || (kort[kode] = {}); o.ach = j.naa; o.funksjoner = j.funksjoner } catch (_) {} }
    else if (hend === 'NORGESLISTA') tell.norgeslista++;
    else if (hend === 'TID') tell.tid++;
    else if (hend === 'KASSETAK') tell.kassetak++;
    else if (hend === 'GUDFAR-ETTERPØRSEL') tell.etterporsel++;
    else if (hend === 'SLUKT') { const o = kort[kode] || (kort[kode] = {}); o.slukt = true }
    else if (hend === 'SLEKT-SLUTT' || hend === 'SLEKT-SLUTT-TØMT') { const o = kort[kode] || (kort[kode] = {}); o.slektSlutt = hend === 'SLEKT-SLUTT-TØMT' ? 'tømt' : 'ja' }
    else if (hend === 'SPAWN-FEIL') { const o = kort[kode] || (kort[kode] = {}); o.spawnFeil = (o.spawnFeil || 0) + 1; o.spawnFeilTxt = String(rest).slice(0, 80) }
    else if (hend === 'TRIBUTE') { const mm = rest.match(/DONE.*"paid":(\d+),"payments":(\d+)/); if (mm) { betalt += +mm[1]; betalinger += +mm[2] } }
  }
  return { kort, tell, betalt, betalinger };
}

// ---------- toppliste-nøkkel: passiv CDP-lesing av hsPid/hsKey fra ÉN live drift-økt ----------
// Mønsteret er skjerm.mjs: DevToolsActivePort + pgrep-prosessjekk, WebSocket til browser-endepunktet,
// Target.attachToTarget på spill-siden, Runtime.evaluate. Vi leser KUN to storage-nøkler —
// aldri klikk, aldri spill-API fra økten. Én økt om gangen, maks ett forsøk per syklus (cache).
const LISTEKEYFIL = join(ROT, 'listenokkel.json');
const LISTEKEY_TTL = 24 * 3600 * 1000;
let listekeyNeg = 0, listekeyPaagar = null;
function wsEvaluering(port, sti, uttrykk) {
  return new Promise((resolve, reject) => {
    let ws, id = 0, sesj = null, ferdig = false;
    const slutt = (feil, verdi) => { if (ferdig) return; ferdig = true; clearTimeout(t); try { ws && ws.close() } catch (_) {} feil ? reject(feil) : resolve(verdi) };
    const t = setTimeout(() => slutt(new Error('cdp timeout')), 9000);
    try { ws = new WebSocket('ws://127.0.0.1:' + port + sti, { maxPayload: 4 * 1024 * 1024 }) } catch (e) { return slutt(e) }
    const send = (metode, param) => ws.send(JSON.stringify({ id: ++id, method: metode, params: param || {}, sessionId: sesj || undefined }));
    ws.on('error', e => slutt(e));
    ws.on('message', d => {
      let m; try { m = JSON.parse(d) } catch (_) { return }
      if (m.id && m.error) return slutt(new Error(m.error.message || 'CDP-feil'));
      if (m.id && m.result) {
        if (m.result.targetInfos) {
          const sider = m.result.targetInfos.filter(x => x.type === 'page');
          const spill = sider.find(x => /lopegutten/.test(x.url)) || sider[0];
          if (!spill) return slutt(new Error('ingen spill-side'));
          return send('Target.attachToTarget', { targetId: spill.targetId, flatten: true });
        }
        if (m.result.sessionId) { sesj = m.result.sessionId; return send('Runtime.evaluate', { expression: uttrykk, returnByValue: true }) }
        if (m.result.result) return slutt(null, m.result.result.value);
        return slutt(null, undefined);
      }
    });
    ws.on('open', () => send('Target.getTargets', {}));
  });
}
const LES_STORAGE = `(function(){var o={};try{if(typeof store==='object'&&store&&store.get){o.pid=store.get('hsPid')||localStorage.getItem('hsPid')||'';o.key=store.get('hsKey')||localStorage.getItem('hsKey')||'';o.navn=store.get('hsName')||localStorage.getItem('hsName')||''}}catch(e){}if(!o.pid){try{o.pid=localStorage.getItem('hsPid')||'';o.key=localStorage.getItem('hsKey')||'';o.navn=localStorage.getItem('hsName')||''}catch(e){}}return{pid:String(o.pid||''),key:String(o.key||''),navn:String(o.navn||'')}})()`;
async function cdpHentNokkelFraProfil(profil) {
  const portfil = join(profil, 'DevToolsActivePort');
  if (!existsSync(portfil)) throw new Error('ingen DevToolsActivePort');
  const lever = await new Promise(r => execFile('pgrep', ['-f', 'user-data-dir=' + profil], (e, o) => r(!e && !!String(o || '').trim())));
  if (!lever) throw new Error('økten kjører ikke');
  const [port, sti] = readFileSync(portfil, 'utf8').trim().split('\n');
  const v = await wsEvaluering(Number(port), sti, LES_STORAGE);
  if (!v || !v.pid || !v.key) throw new Error('ingen pid/key i storage');
  return { pid: String(v.pid), key: String(v.key), navn: String(v.navn || ''), ts: Date.now() };
}
async function hentListenokkel() {
  // fersk fil-cache (24 t) — da slippes all CDP-kontakt
  try { const c = JSON.parse(readFileSync(LISTEKEYFIL, 'utf8')); if (c && c.pid && c.key && Date.now() - c.ts < LISTEKEY_TTL) return c } catch (_) {}
  if (Date.now() - listekeyNeg < 60000) return null; // nylig mislykket probe — ikke hammar øktene
  if (listekeyPaagar) return listekeyPaagar;
  listekeyPaagar = (async () => {
    try {
      // én live økt om gangen: kort-profiler med levende prosess og DevToolsActivePort, nyeste først
      const portfiler = readdirSync(ROT).filter(f => /^card-[A-Z0-9]{12}-(imp|nor)$/.test(f)).map(f => { try { return { f, p: join(ROT, f), m: statSync(join(ROT, f, 'DevToolsActivePort')).mtimeMs } } catch (_) { return null } }).filter(Boolean).sort((a, b) => b.m - a.m);
      const levende = [];
      for (const pr of portfiler) {
        if (levende.length >= 3) break;
        const lever = await new Promise(r => execFile('pgrep', ['-f', 'user-data-dir=' + pr.p], (e, o) => r(!e && !!String(o || '').trim())));
        if (lever) levende.push(pr);
      }
      let sist = null;
      for (const pr of levende) { // maks 3 live profiler berøres, én om gangen, kun lesing
        try { const n = await cdpHentNokkelFraProfil(pr.p); writeFileSync(LISTEKEYFIL, JSON.stringify(n)); return n } catch (e) { sist = e }
      }
      throw sist || new Error('ingen live økt funnet');
    } catch (e) {
      listekeyNeg = Date.now();
      return null;
    } finally { listekeyPaagar = null }
  })();
  return listekeyPaagar;
}

async function driftStatus() {
  const nyeste = sistFil(ROT, /^drift-\d{4}-\d{2}-\d{2}\.log$/) || sistFil(NATT, /^drift-\d{4}-\d{2}-\d{2}\.log$/);
  if (!nyeste) return { fil: null };
  const txt = leseFil(nyeste.p, 250000);
  const d = parseDrift(txt);
  const j = await kjor('journalctl', ['--user', '-u', 'gjeng-drift.service', '-n', '120', '-o', 'cat', '--no-pager']);
  const cy = j.ut.split('\n').filter(l => /CYKLE (start|ferdig|feil)/.test(l)).slice(-6);
  const end = (txt.match(/\] END /g) || []).length;
  return { fil: nyeste.f, ...d, cykler: cy, loggTid: nyeste.m, end };
}

// ---------- kortnavn ----------
function kortnavn() {
  const m = {};
  try { for (const l of leseFil(join(homedir(), '.config/lopegutten-bot/cards.txt')).split('\n')) { const p = l.trim().split(/\s+/); if (p[0] && /^[A-Z0-9]{6,}$/.test(p[0]) && p.length > 1) m[p[0].slice(0, 4)] = p.slice(1).join(' ') } } catch (_) {}
  return m;
}
// full 12-tegns kode → kallenavn (til manuell kjøring og ØBB-markering på topplistene)
function kortFull() {
  const m = {};
  try { for (const l of leseFil(join(homedir(), '.config/lopegutten-bot/cards.txt')).split('\n')) { const p = l.trim().split(/\s+/); if (p[0] && /^[A-Z0-9]{12}$/.test(p[0]) && p.length > 1) m[p[0]] = p.slice(1).join(' ') } } catch (_) {}
  return m;
}

// ---------- gjengkassa (cache via probe-knappen) ----------
const KASSAFIL = join(ROT, 'kassa-cache.json');
const HISTFIL = join(ROT, 'kassa-historikk.jsonl'); // én JSON-linje per måling (tid/kasse/paid)
let kassaKjor = null, kassaSist = 0;
function kassaHist(maks = 60) {
  try {
    return leseFil(HISTFIL, 60000).split('\n').filter(Boolean).slice(-maks)
      .map(l => { try { return JSON.parse(l) } catch (_) { return null } }).filter(Boolean);
  } catch (_) { return [] }
}
function lesKassa() { try { return JSON.parse(readFileSync(KASSAFIL, 'utf8')) } catch (_) { return null } }
async function maalKassa() {
  const c = lesKassa();
  if (c && Date.now() - kassaSist < 600000) return { ok: true, ...c, hint: 'nylig målt — viser cache' };
  if (kassaKjor) return { ok: false, err: 'måling kjører allerede' };
  kassaSist = Date.now();
  kassaKjor = new Promise(res => {
    const p = spawn('node', [join(REPO, 'probe-kassa-status.mjs')], { cwd: REPO, timeout: 180000 });
    let ut = '';
    p.stdout.on('data', d => ut += d); p.stderr.on('data', d => ut += d);
    p.on('close', () => {
      const hent = re => { const m = ut.match(re); return m ? m[1] : null };
      const kasse = hent(/kasse[^\d]*([\d.,]+)/i), paid = hent(/(?:innbetalt|paid)[^\d]*([\d.,]+)/i);
      const cache = { tid: Date.now(), raa: ut.trim().slice(-600), kasse: kasse && kasse.trim(), paid: paid && paid.trim() };
      try { writeFileSync(KASSAFIL, JSON.stringify(cache, null, 1)) } catch (_) {}
      if (cache.kasse) { try { appendFileSync(HISTFIL, JSON.stringify({ tid: cache.tid, kasse: cache.kasse, paid: cache.paid }) + '\n') } catch (_) {} }
      kassaKjor = null; res({ ok: true, ...cache });
    });
    p.on('error', () => { kassaKjor = null; res({ ok: false, err: 'kunne ikke starte probe' }) });
  });
  return kassaKjor;
}

// ---------- Norgeslista (offentlig, cache 120 s) ----------
let norges = { txt: '', tid: 0 };
async function hentNorges() {
  if (Date.now() - norges.tid < 120000) return norges.txt;
  const r = await kjor('curl', ['-s', '-m', '12', 'https://lopegutten.com/norgeslista/'], { timeout: 15000 });
  norges = { txt: r.ut.replace(/<[^>]+>/g, '\n').replace(/&nbsp;/g, ' ').split('\n').map(s => s.trim()).filter(s => s && !/^\{|\}$/.test(s)).slice(0, 60).join('\n').slice(0, 3000), tid: Date.now() };
  return norges.txt;
}

// ---------- loggliste (whitelist) ----------
function loggfiler() {
  const ut = [];
  const legg = (mappe, re) => { try { for (const f of readdirSync(mappe)) if (re.test(f)) { const s = statSync(join(mappe, f)); ut.push({ f, m: s.mtimeMs, p: join(mappe, f) }) } } catch (_) {} };
  legg(ROT, /^(drift|onkel|panel|manuell)[\w.-]*\.log$/);
  legg(NATT, /^(drift|dag|gang|toem|begge|kampdag)[\w.-]*\.log$/);
  legg(LOGG, /[\w.-]*\.log$/);
  return ut.sort((a, b) => b.m - a.m).slice(0, 14).map(x => ({ navn: x.f, mappe: basename(dirname(x.p)), m: x.m }));
}
function loggfilVedNavn(navn) {
  if (!/^[\w.-]+\.log$/.test(navn)) return null;
  for (const mappe of [ROT, NATT, LOGG]) { const p = join(mappe, navn); if (existsSync(p)) return p }
  return null;
}

// ---------- Topplister (server-side henting mot lopegutten.com/api, cache 10 min) ----------
// Autentisering: pid+key lest passivt fra ÉN live drift-økt (hentListenokkel). Uten nøkkel
// feiler vi mykt til de offentlige listene. Ingen submits — kun a:'top'/'lists'-lesinger.
const HSAPI = 'https://lopegutten.com/api';
const TOPP_TTL = 10 * 60 * 1000;
let toppCache = { data: null, tid: 0, paagar: null };
const hentJSON = async (sti, body, timeoutMs = 15000) => {
  const args = body
    ? ['-s', '-m', String(Math.ceil(timeoutMs / 1000)), '-X', 'POST', '-H', 'content-type: application/json', '--data', JSON.stringify(body), HSAPI + sti]
    : ['-s', '-m', String(Math.ceil(timeoutMs / 1000)), HSAPI + sti];
  const r = await kjor('curl', args, { timeout: timeoutMs + 5000 });
  try { return JSON.parse(r.ut) } catch (_) { return { ok: false, err: 'tomt/ugyldig svar' } }
};
function listeIdent() {
  const alle = kortFull();
  return { gjengNavn: Object.values(alle), gjengTag: 'ØBB' };
}
const krF = n => { n = Number(n); if (!isFinite(n)) return '—'; return n >= 1e12 ? (n / 1e12).toLocaleString('nb-NO', { maximumFractionDigits: 1 }) + ' bn' : n >= 1e9 ? (n / 1e9).toLocaleString('nb-NO', { maximumFractionDigits: 1 }) + ' mrd' : n >= 1e6 ? (n / 1e6).toLocaleString('nb-NO', { maximumFractionDigits: 0 }) + ' mill' : n.toLocaleString('nb-NO') };
const dagF = n => Number(n) >= 1e4 ? krF(n) : String(n);
const rad = (r, verdiRaw, verdiTxt, ekstra, ident) => {
  // meg = raden eies av pid-en vi hentet med · onkel = Onkel-Akan-slekta (alene om 1. plass) · gjeng = ØBB-gjengkort
  const navn = String(r.name || '');
  return { navn, tag: String(r.tag || ''), verdiRaw: verdiRaw == null ? null : Number(verdiRaw), verdiTxt: verdiTxt == null ? '—' : String(verdiTxt), ekstra: ekstra || '', meg: !!r.me, onkel: /^onkel-akan$/i.test(navn), gjeng: ident.gjengNavn.some(n => n.toLowerCase() === navn.toLowerCase()) || String(r.tag || '') === ident.gjengTag };
};
const rader = (rs, ident, verdi, fmt, ekstra, maks = 20) => (rs || []).slice(0, maks).map(x => rad(x, x[verdi], fmt(x[verdi]), typeof ekstra === 'function' ? ekstra(x) : (ekstra || ''), ident));
async function hentTopplister() {
  if (toppCache.data && Date.now() - toppCache.tid < TOPP_TTL) return toppCache.data;
  if (toppCache.paagar) return toppCache.paagar;
  toppCache.paagar = (async () => {
    const ident = listeIdent();
    const nk = await hentListenokkel(); // null → kun offentlige lister
    const p = nk ? { pid: nk.pid, key: nk.key } : null;
    const kreverNokkel = () => { if (!p) throw new Error('krever nøkkel') };
    const wrap = async (id, hent) => {
      try { return [id, await hent()] } catch (e) { return [id, { feil: String(e && e.message || e).slice(0, 90) }] }
    };
    const jobber = [
      wrap('n600', async () => { const d = await hentJSON('/top.php' + (p ? '?pid=' + encodeURIComponent(p.pid) : '')); if (!d.rows) throw new Error(d.err || 'tomt'); return { tittel: '600 Gjennom tidene', deler: [{ tittel: 'Mest makt', rader: rader(d.rows, ident, 'makt', krF, x => (x.champ ? '★' + (x.champ > 1 ? x.champ : '') + ' ' : '') + String(x.rankName || '')) }] } }),
      wrap('h601', async () => { const d = await hentJSON('/hall.php'); const deler = []; if (d.weeks && d.weeks.length) deler.push({ tittel: 'Ukas beste – vinnere', rader: d.weeks.slice(0, 12).map(w => rad({ name: w.name }, w.makt, krF(w.makt), 'uke ' + (w.no || '?'), ident)) }); for (const s of (d.hall || []).slice(0, 4)) deler.push({ tittel: String(s.label || s.season || ''), rader: (s.top || []).slice(0, 3).map(x => rad(x, x.makt, krF(x.makt), (x.bad & 2 ? '⚖ ' : '') + (x.bad & 4 ? '♛ ' : ''), ident)) }); if (!deler.length) throw new Error('ingen sesonger ferdig'); return { tittel: '601 Gudfedrene (hall)', deler } }),
      wrap('f602', async () => { const d = await hentJSON('/fast.php' + (p ? '?pid=' + encodeURIComponent(p.pid) : '')); if (!d.rows) throw new Error(d.err || 'tomt'); return { tittel: '602 Raskest til Gudfar', deler: [{ tittel: 'Flest dager til gudfar', rader: rader(d.rows, ident, 'gfd', dagF) }] } }),
      wrap('u603', async () => { const d = await hentJSON('/uke.php' + (p ? '?pid=' + encodeURIComponent(p.pid) : '')); const rows = d.rows || []; if (!rows.length) throw new Error(d.on ? 'tom' : 'ingen uke pågår'); const gain = rows.some(x => x.gain != null); return { tittel: '603 Ukas beste' + (gain ? ' · uke ' + (d.no || '?') + (d.final ? ' (ferdig)' : '') : ' · Ukens Oslo uke ' + (d.no || '?')), deler: [{ tittel: gain ? 'makt tjent pr. uke' : 'ukens oslo', rader: rows.slice(0, 20).map(x => gain ? rad(x, x.gain, '+' + krF(x.gain), String(x.rankName || ''), ident) : rad(x, x.makt, krF(x.makt), (x.first ? '① ' : '') + (x.tries || 1) + ' fors.', ident)) }] } }),
      wrap('g604', async () => { kreverNokkel(); const d = await hentJSON('/gjeng.php', { a: 'lists', pid: p.pid, key: p.key, pname: nk.navn || '' }); if (!d || !d.ok) throw new Error((d && d.err) || 'gjeng-lister nei'); const deler = []; for (const [t, k, f] of [['Rikeste gjeng', 'rich', x => 'kr ' + krF(x.v)], ['Rikeste denne måneden', 'richMonth', x => 'kr ' + krF(x.v)], ['Månedens gjenger', 'month', x => krF(x.v)], ['Gjengranger', 'ranks', x => krF(x.v)]]) if (d[k] && d[k].length) deler.push({ tittel: t, rader: d[k].slice(0, 20).map(x => rad({ ...x, name: x.name || x.tag }, x.v, f(x), String(x.rankName || '') || (x.n != null ? x.n + '/8' : ''), ident)) }); if (!deler.length) throw new Error('tomt'); return { tittel: '604 Rikeste gjeng', deler, raa: { rich: (d.rich || []).map(g => ({ navn: g.name || g.tag, tag: g.tag, v: g.v })) } } }),
      wrap('sp605', async () => { kreverNokkel(); const d = await hentJSON('/spliste.php', { a: 'top', pid: p.pid, key: p.key }); const deler = []; if (d.top && d.top.length) deler.push({ tittel: 'Mest tjent', rader: d.top.slice(0, 15).map(x => rad(x, x.pf, krF(x.pf), '', ident)) }); if (d.gangs && d.gangs.length) deler.push({ tittel: 'Gjengene', rader: d.gangs.slice(0, 15).map(g => rad({ ...g, name: g.name || g.tag }, g.pf, krF(g.pf), g.n != null ? g.n + ' stk' : '', ident)) }); if (!deler.length) throw new Error(d.err || 'tomt'); return { tittel: '605 Spania · hasj', deler } }),
      wrap('krs605', async () => { kreverNokkel(); const d = await hentJSON('/krsliste.php', { a: 'top', pid: p.pid, key: p.key }); const deler = []; if (d.fast && d.fast.length) deler.push({ tittel: 'Raskest', rader: d.fast.slice(0, 15).map(x => rad(x, x.days, (x.days | 0) + ' dager', '', ident)) }); if (d.first && d.first.length) deler.push({ tittel: 'De 10 første', rader: d.first.slice(0, 10).map(x => rad(x, x.first, x.first ? new Date(x.first * 1000).toLocaleDateString('nb-NO') + ' kl. ' + new Date(x.first * 1000).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' }) : '—', '', ident)) }); if (!deler.length) throw new Error(d.err || 'tomt'); return { tittel: '605 Kristiansand', deler } }),
      wrap('stv', async () => { kreverNokkel(); const d = await hentJSON('/oljebaron.php', { a: 'top', pid: p.pid, key: p.key }); if (!d || !d.top || !d.top.length) throw new Error((d && d.err) || 'tomt'); return { tittel: 'Stavanger · Oljebaronene', deler: [{ tittel: 'Byggene', rader: d.top.slice(0, 15).map(x => rad(x, x.val, krF(x.val), (x.bn ? x.bn + ' ' : '') + (x.done ? '✔' : ''), ident)) }] } }),
      wrap('g606', async () => { kreverNokkel(); const d = await hentJSON('/gfniva.php', { a: 'top', pid: p.pid, key: p.key }); if (!d || !d.rows || !d.rows.length) throw new Error((d && d.err) || 'tomt'); return { tittel: '606 Gudfedrenes råd', deler: [{ tittel: '★ nivåer', rader: d.rows.slice(0, 15).map(x => rad(x, x.sp, '★ ' + (x.lv | 0), krF(x.sp) + (x.lv >= 4 ? ' · Don' : ''), ident)) }] } }),
      wrap('rk', async () => { kreverNokkel(); const d = await hentJSON('/rekord.php', { a: 'top', pid: p.pid, rk: 5 }); if (!d || !d.rows || !d.rows.length) throw new Error((d && d.err) || 'tomt'); const deler = [{ tittel: 'Størst salg (rang Gudfar)', rader: d.rows.slice(0, 15).map(x => rad(x, x.amt, 'kr ' + krF(x.amt), String(x.season || ''), ident)) }]; if (d.ever) deler.push({ tittel: '♛ størst noensinne', rader: [rad(d.ever, d.ever.amt, 'kr ' + krF(d.ever.amt), String(d.ever.season || ''), ident)] }); return { tittel: 'Rekordsalg', deler } }),
      wrap('fame', async () => { const d = await hentJSON('/fame.php' + (p ? '?pid=' + encodeURIComponent(p.pid) : '')); if (!d || !d.rows || !d.rows.length) throw new Error((d && d.err) || 'tomt'); return { tittel: 'Berømmelse (all time)', deler: [{ tittel: 'pts', rader: rader(d.rows, ident, 'pts', krF) }], fot: d.climber ? 'klatrer: ' + d.climber.name + ' ' + krF(d.climber.pts) : '' } })
    ];
    const ut = await Promise.all(jobber);
    const lister = {};
    for (const [id, data] of ut) lister[id] = data;
    const data = { ts: Date.now(), nokkel: nk ? { ts: nk.ts, navn: nk.navn } : null, kilde: nk ? 'live økt' : 'ingen nøkkel — kun offentlige lister', lister };
    toppCache = { data, tid: Date.now(), paagar: null };
    return data;
  })();
  return toppCache.paagar;
}

// ---------- manuell kjøring per kort («Kjør nå») ----------
// ÉN bot per spillerkort: pgrep-sjekk FØRST — et slot som allerede kjører (drift eller manuell)
// blir aldri dobbeltstartet. Spawn: node gang.mjs fight,job med kort-profil, output til manuell-<dato>.log.
const manuelle = new Map(); // kort → Set(slot) startet fra panelet og fortsatt igang
const slotKjorer = (kort, slot) => new Promise(r => execFile('pgrep', ['-f', 'lopegutten-bot/card-' + kort + '-' + slot], (e, o) => r(!e && !!String(o || '').trim())));
function kjorSlot(kort, slot, navn) {
  const loggfil = join(ROT, 'manuell-' + new Date().toISOString().slice(0, 10) + '.log');
  const stroem = createWriteStream(loggfil, { flags: 'a' });
  stroem.write('[' + kort.slice(0, 4) + '-' + slot + '] MANUELL start kl ' + new Date().toLocaleTimeString('nb-NO') + ' (tribute,fight,job · ' + navn + ')\n');
  const env = { ...process.env, LG_CARD: kort, LG_PROFILE: join(ROT, 'card-' + kort + '-' + slot), LG_NODUEL: '1', LG_GLOVE: '0', LG_TRIBUTE_KEEP: '2000000' };
  if (slot === 'imp') env.LG_PREFER_IMP = '1';
  const p = spawn(process.execPath, [join(REPO, 'gang.mjs'), 'tribute,fight,job'], { cwd: REPO, env, stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.on('data', d => stroem.write(d));
  p.stderr.on('data', d => stroem.write(d));
  p.on('error', e => { try { stroem.write('[' + kort.slice(0, 4) + '-' + slot + '] SPAWN-FEIL ' + (e && e.message || e) + '\n') } catch (_) {} try { stroem.end() } catch (_) {} });
  p.on('close', k => {
    try { stroem.write('[' + kort.slice(0, 4) + '-' + slot + '] MANUELL ferdig (kode ' + k + ') kl ' + new Date().toLocaleTimeString('nb-NO') + '\n'); stroem.end() } catch (_) {}
    const s = manuelle.get(kort); if (s) { s.delete(slot); if (!s.size) manuelle.delete(kort) }
  });
}
async function kjorKort(kortInn) {
  let kort = String(kortInn || '').toUpperCase();
  // panelet kjenner bare 4-tegns prefiks (kortkoder vises aldri i fullt) — utvid mot cards.txt
  if (/^[A-Z0-9]{4}$/.test(kort)) {
    const treff = Object.keys(kortFull()).filter(k => k.startsWith(kort));
    if (treff.length !== 1) return { ok: false, err: 'prefikset samsvarer ikke med ett kort' };
    kort = treff[0];
  }
  if (!/^[A-Z0-9]{12}$/.test(kort)) return { ok: false, err: 'ugyldig kortkode' };
  const navn = kortFull()[kort];
  if (!navn) return { ok: false, err: 'kortet finnes ikke i cards.txt' };
  const ut = { ok: true, kort: kort.slice(0, 4), navn, startet: [], hoppet: [] };
  const under = manuelle.get(kort) || new Set();
  for (const slot of ['imp', 'nor']) {
    if (under.has(slot)) { ut.hoppet.push({ slot, grunn: 'startet fra panelet tidligere og kjører ennå' }); continue }
    if (await slotKjorer(kort, slot)) { ut.hoppet.push({ slot, grunn: 'kjører allerede (drift eller annen økt)' }); continue }
    const s = manuelle.get(kort) || new Set(); s.add(slot); manuelle.set(kort, s);
    kjorSlot(kort, slot, navn);
    ut.startet.push(slot);
  }
  if (!ut.startet.length) ut.merk = 'ingen slot trengte start';
  return ut;
}
// Kjør ALLE kort samtidig — starter hvert kortets manglende slot(s) (imp/nor),
// med 300 ms mellomrom så 22 chromium-oppstarter ikke kommer i ett bråklump.
async function kjorAlle() {
  const ut = { ok: true, kort: [], startet: 0, hoppet: 0 };
  for (const [kort] of Object.entries(kortFull())) {
    try { const r = await kjorKort(kort); ut.kort.push(r); ut.startet += (r.startet || []).length; ut.hoppet += (r.hoppet || []).length }
    catch (e) { ut.kort.push({ ok: false, kort: kort.slice(0, 4), err: String(e && e.message || e) }) }
    await new Promise(r => setTimeout(r, 300));
  }
  if (!ut.startet) ut.merk = 'ingen slots trengte start — alt kjører';
  return ut;
}
// proxy til skjerm.mjs (8092): POST /klikk og /tekst — panel-siden slipper kryss-origin-kall
async function proxySkjerm(sti, body) {
  const r = await kjor('curl', ['-s', '-m', '20', '-X', 'POST', '-H', 'content-type: application/json', '--data', JSON.stringify(body), 'http://127.0.0.1:8092' + sti + '?key=' + encodeURIComponent(NOKKEL)], { timeout: 25000 });
  return r.ut || '{"ok":false,"err":"skjerm-tjenesten svarte ikke"}';
}
const lesBody = req => new Promise(r => { let b = ''; req.on('data', d => { b += d; if (b.length > 1e6) req.destroy() }); req.on('end', () => { try { r(JSON.parse(b || '{}')) } catch (_) { r({}) } }); req.on('error', () => r({})) });
// ---------- Onkel-Akan ----------
function onkel() {
  const rap = join(REPO, 'subagent-onkel-rapport.md');
  const logg = sistFil(ROT, /^onkel[\w.-]*\.log$/);
  const r = { rapport: existsSync(rap) ? tailLinjer(rap, 25).join('\n') : '(ingen rapport ennå)', rapportTid: existsSync(rap) ? statSync(rap).mtimeMs : 0 };
  if (logg) { r.loggNavn = logg.f; r.logg = tailLinjer(logg.p, 25).join('\n'); r.loggTid = logg.m }
  return r;
}

// ---------- samle-status ----------
async function status() {
  const [u, d] = await Promise.all([units(), driftStatus()]);
  let norgesTxt = '';
  try { norgesTxt = await hentNorges() } catch (_) {}
  const navn = kortnavn();
  const kort = Object.entries(d.kort || {}).map(([kode, v]) => ({ kode, navn: navn[kode] || kode.slice(0, 4), ...v })).sort((a, b) => (a.navn > b.navn ? 1 : -1));
  return { naa: Date.now(), units: u, drift: { fil: d.fil, tell: d.tell, betalt: d.betalt, betalinger: d.betalinger, cykler: d.cykler, loggTid: d.loggTid, end: d.end }, kort, kassa: lesKassa(), norges: norgesTxt, onkel: onkel(), loggfiler: loggfiler() };
}

// ---------- GUI ----------
const SIDE = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'panel.html'), 'utf8');

function ok(req, url) {
  const u = new URL(req.url, 'http://x');
  return u.searchParams.get('key') === NOKKEL;
}

createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (!ok(req, u)) { res.statusCode = 404; return res.end('ikke funnet') }
  const sti = u.pathname;
  try {
    if (sti === '/' || sti === '/panel') {
      res.setHeader('content-type', 'text/html; charset=utf-8');
      return res.end(SIDE + '<script src="http://' + req.headers.host.split(':')[0] + ':8092/embed.js?key=' + NOKKEL + '"></script>');
    }
    if (sti === '/api/status') {
      res.setHeader('content-type', 'application/json; charset=utf-8');
      return res.end(JSON.stringify(await status()));
    }
    if (sti === '/api/logg') {
      const p = loggfilVedNavn(u.searchParams.get('fil') || '');
      res.setHeader('content-type', 'application/json; charset=utf-8');
      return res.end(JSON.stringify({ linjer: p ? tailLinjer(p, 60).join('\n') : '(fant ikke loggen)' }));
    }
    if (sti === '/api/historikk') {
      res.setHeader('content-type', 'application/json; charset=utf-8');
      return res.end(JSON.stringify({ maalinger: kassaHist() }));
    }
    if (sti === '/api/kassa' && req.method === 'POST') {
      res.setHeader('content-type', 'application/json; charset=utf-8');
      return res.end(JSON.stringify(await maalKassa()));
    }
    if (sti === '/api/topplister') {
      res.setHeader('content-type', 'application/json; charset=utf-8');
      return res.end(JSON.stringify(await hentTopplister()));
    }
    if (sti === '/api/kjor' && req.method === 'POST') {
      res.setHeader('content-type', 'application/json; charset=utf-8');
      return res.end(JSON.stringify(await kjorKort((u.searchParams.get('kort') || '').toUpperCase())));
    }
    if (sti === '/api/kjoralle' && req.method === 'POST') {
      res.setHeader('content-type', 'application/json; charset=utf-8');
      return res.end(JSON.stringify(await kjorAlle()));
    }
    if ((sti === '/api/klikk' || sti === '/api/tekst') && req.method === 'POST') {
      const b = await lesBody(req);
      const videre = sti === '/api/klikk' ? '/klikk' : '/tekst';
      res.setHeader('content-type', 'application/json; charset=utf-8');
      return res.end(await proxySkjerm(videre, { kort: String(b.kort || ''), slot: String(b.slot || ''), x: Number(b.x), y: Number(b.y), tekst: String(b.tekst || '') }));
    }
    res.statusCode = 404; res.end('ikke funnet');
  } catch (e) { res.statusCode = 500; res.end('feil: ' + e) }
}).listen(PORT, '0.0.0.0', () => console.log('panel på 0.0.0.0:' + PORT + ' (nøkkel i ' + NOKKELFIL + ')'));
