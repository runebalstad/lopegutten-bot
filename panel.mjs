// Live-panel for lopegutten-bot: drift, kort, Onkel-Akan, gjengkassa, Norgeslista, logger.
// Leser KUN — ingenting i bottene påvirkes. Startes via gjeng-panel.service.
// Nøkkel: alle kall krever ?key=... (eller cookie) — genereres første gang til panelnokkel.txt.
import { createServer, request as httpRequest } from 'node:http';
import { readFileSync, readdirSync, statSync, writeFileSync, appendFileSync, existsSync, createWriteStream, unlinkSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import WebSocket from 'ws';

const ROT = join(homedir(), '.local/share/lopegutten-bot');
const NATT = join(ROT, 'gang-natt');
const LOGG = join(ROT, 'logs');
const ONKEL = join(ROT, 'onkel');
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
      if (deler[1]) try { const g = JSON.parse('{' + deler[1]); o.resp = g.respToday; o.cap = g.respCap; if (g.job) o.jobb = { kind: g.job.kind, prog: g.job.prog, target: g.job.target, myToday: g.job.myToday, perDay: g.job.perDay, done: !!g.job.done } } catch (_) {}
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
  const txt = nyeste ? leseFil(nyeste.p, 250000) : '';
  const d = parseDrift(txt);
  // Slå sammen med live drift-imp.log (Imperiet-øktene: Zürich, penger, dag, Vålerenga, Stavanger)
  const impFil = join(ROT, 'drift-imp.log');
  if (existsSync(impFil)) {
    const impTxt = leseFil(impFil, 500000);
    for (const l of impTxt.split('\n')) {
      const m = l.match(/^(\d\d:\d\d:\d\d)\s+\[([A-Z0-9]{4})\]\s+(.*)$/);
      if (!m) continue;
      const [, ts, kode, msg] = m;
      const o = d.kort[kode] || (d.kort[kode] = {});
      o.impSist = ts;
      if (msg.startsWith('TICK ') || msg.startsWith('START ')) {
        const jm = msg.match(/(\{.*\})/);
        if (jm) try {
          const j = JSON.parse(jm[1]);
          o.imp = {
            dag: j.day, aar: j.day != null ? 1990 + Math.floor(j.day / 365) : null,
            penger: j.money, swiss: j.swiss, vif: !!j.vif, heat: j.heat, nick: j.nick, ts,
            dist: j.dist, prot: j.prot, gflv: j.gflv, bg: !!j.bg, trm: !!j.trm, sp: j.sp || null,
          };
          if (o.dag == null || (j.day || 0) > (o.dag || 0)) { o.dag = j.day; o.aar = o.imp.aar }
          if (o.penger == null || (j.money || 0) > (o.penger || 0)) o.penger = j.money;
          if (Number.isFinite(j.swiss) && (o.swiss == null || j.swiss > o.swiss)) o.swiss = j.swiss;
          if (j.stv && typeof j.stv === 'object') o.stv = { done: !!j.stv.won, mis: (j.stv.mis | 0) || 0, val: j.stv.val || 0 };
          if (o.rank == null) o.rank = 5;
          if (!o.slekt && j.nick) o.slekt = { fam: '', nick: String(j.nick), fig: '', done: false };
        } catch (_) {}
      } else if (/A3 stv:/.test(msg)) {
        o.stvTxt = msg.replace(/^A3 stv:\s*/, '').slice(0, 60);
      } else if (/PUMP|TRIBUTE/i.test(msg)) {
        const pm = msg.match(/"paid":(\d+),"payments":(\d+)/);
        if (pm) { d.betalt += +pm[1]; d.betalinger += +pm[2] }
      }
    }
  }
  const idag = new Date().toISOString().slice(0, 10);
  // Slå sammen med dagens gjeng-status.json (ferskeste resp, cap, daglig kamp-status og dagskvote!)
  const gjStFil = join(ROT, 'gjeng-status.json');
  if (existsSync(gjStFil)) {
    try {
      const gs = JSON.parse(readFileSync(gjStFil, 'utf8')) || {};
      for (const [fullKode, v] of Object.entries(gs)) {
        if (!v || !v.at) continue;
        // Kun bruk dagens målinger (innenfor siste 20 t og samme kalenderdag UTC)
        const dato = new Date(v.at).toISOString().slice(0, 10);
        if (dato !== idag) continue;
        const p4 = fullKode.slice(0, 4);
        const o = d.kort[p4] || (d.kort[p4] = {});
        if (Number.isFinite(v.resp) && (o.resp == null || v.resp > o.resp)) o.resp = v.resp;
        if (Number.isFinite(v.cap)) o.cap = v.cap;
        if (v.fight) o.kamp = v.fight; // 'ok' | 'used' | 'spart'
        if (o.jobb) {
          if (Number.isFinite(v.jt) && (o.jobb.myToday == null || v.jt > o.jobb.myToday)) o.jobb.myToday = v.jt;
          if (Number.isFinite(v.jp)) o.jobb.perDay = v.jp;
          if (v.jd) o.jobb.done = true;
        } else if (v.jp != null || v.jd) {
          o.jobb = { kind: 'sale', prog: v.jd ? 100 : (v.jt || 0), target: v.jd ? 100 : (v.jp || 100), myToday: v.jt || 0, perDay: v.jp || null, done: !!v.jd };
        }
      }
    } catch (_) {}
  }
  // Slå sammen med dagens manuelle kjøringer (oppdaterer Respekt og Jobb straks etter 1-klikks kjøring)
  const manFil = join(ROT, 'manuell-' + idag + '.log');
  if (existsSync(manFil)) {
    const md = parseDrift(leseFil(manFil, 200000));
    for (const [kode, mv] of Object.entries(md.kort || {})) {
      const o = d.kort[kode] || (d.kort[kode] = {});
      if (mv.resp != null && (o.resp == null || mv.resp >= o.resp)) o.resp = mv.resp;
      if (mv.cap != null) o.cap = mv.cap;
      if (mv.jobb && (!o.jobb || (mv.jobb.prog || 0) >= (o.jobb.prog || 0) || (mv.jobb.myToday || 0) >= (o.jobb.myToday || 0))) o.jobb = mv.jobb;
      if (mv.dag != null && (o.dag == null || mv.dag > o.dag)) { o.dag = mv.dag; if (mv.aar != null) o.aar = mv.aar }
      if (mv.ach != null && (o.ach == null || mv.ach > o.ach)) o.ach = mv.ach;
    }
    d.betalt += md.betalt; d.betalinger += md.betalinger;
  }
  // Hent også dagens natt-tributt hvis logget i gang-natt/
  const nattFil = join(NATT, 'drift-' + idag + '.log');
  if (existsSync(nattFil) && (!nyeste || nyeste.p !== nattFil)) {
    const nd = parseDrift(leseFil(nattFil, 200000));
    d.betalt += nd.betalt; d.betalinger += nd.betalinger;
  }
  const j = await kjor('journalctl', ['--user', '-u', 'gjeng-drift.service', '-n', '120', '-o', 'cat', '--no-pager']);
  const cy = j.ut.split('\n').filter(l => /CYKLE (start|ferdig|feil)/.test(l)).slice(-6);
  const end = (txt.match(/\] END /g) || []).length;
  return { fil: nyeste ? nyeste.f : null, ...d, cykler: cy, loggTid: nyeste ? nyeste.m : 0, end };
}

// Hvilke kort/økter kjører akkurat nå (én rask ps-kjøring)
async function liveProsesser() {
  const r = await kjor('ps', ['-eo', 'args'], { maxBuffer: 8 * 1024 * 1024 });
  const args = r.ut || '';
  const imp = new Set(), nor = new Set();
  for (const [full] of Object.entries(kortFull())) {
    const p4 = full.slice(0, 4);
    if (args.includes('card-' + full + '-imp')) imp.add(p4);
    if (args.includes('card-' + full + '-nor')) nor.add(p4);
  }
  const onkelKjorer = /onkel\/ach-(?:imp|run)\.mjs/.test(args);
  return { imp, nor, onkelKjorer };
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
  legg(ONKEL, /^(achimp|ach)\.out$/);
  return ut.sort((a, b) => b.m - a.m).slice(0, 16).map(x => ({ navn: x.f, mappe: basename(dirname(x.p)), m: x.m }));
}
function loggfilVedNavn(navn) {
  if (!/^[\w.-]+\.(log|out)$/.test(navn)) return null;
  for (const mappe of [ROT, NATT, LOGG, ONKEL]) { const p = join(mappe, navn); if (existsSync(p)) return p }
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
  const onkel = /^onkel-akan$/i.test(navn);
  return { navn, tag: String(r.tag || ''), verdiRaw: verdiRaw == null ? null : Number(verdiRaw), verdiTxt: verdiTxt == null ? '—' : String(verdiTxt), ekstra: ekstra || '', meg: !!r.me, onkel, gjeng: !onkel && (ident.gjengNavn.some(n => n.toLowerCase() === navn.toLowerCase()) || String(r.tag || '') === ident.gjengTag) };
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
      wrap('f602', async () => { const d = await hentJSON('/fast.php' + (p ? '?pid=' + encodeURIComponent(p.pid) : '')); if (!d.rows) throw new Error(d.err || 'tomt'); return { tittel: '602 Raskest til Gudfar', deler: [{ tittel: 'Færrest dager til gudfar', rader: rader(d.rows, ident, 'gfd', dagF) }] } }),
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
    // Synk live ØBB-kasse fra g604 inn i kassa-cache + historikk (slutt på 2 dager gammel cache)
    try {
      const rich = lister.g604 && lister.g604.raa && lister.g604.raa.rich;
      const obb = rich && rich.find(g => g.tag === 'ØBB');
      const frp = rich && rich.find(g => g.tag === 'FRP');
      if (obb && Number.isFinite(Number(obb.v)) && Number(obb.v) > 0) {
        const prev = lesKassa();
        const kasseStr = String(Math.round(Number(obb.v)));
        const cache = {
          tid: Date.now(),
          kasse: kasseStr,
          paid: kasseStr,
          frp: frp ? Math.round(Number(frp.v)) : (prev && prev.frp) || null,
          kilde: 'g604 live',
          raa: prev && prev.raa ? prev.raa : '',
        };
        writeFileSync(KASSAFIL, JSON.stringify(cache, null, 1));
        const hist = kassaHist(1);
        const sist = hist[hist.length - 1];
        if (!sist || String(sist.kasse) !== kasseStr || Date.now() - (sist.tid || 0) > 1800000) {
          appendFileSync(HISTFIL, JSON.stringify({ tid: cache.tid, kasse: kasseStr, paid: kasseStr }) + '\n');
        }
      }
    } catch (_) {}
    toppCache = { data, tid: Date.now(), paagar: null };
    return data;
  })();
  return toppCache.paagar;
}

// ---------- manuell kjøring per kort («Kjør nå» / 💰 Tributt / ⚔ Ta kamp / ▶ Gjør jobb) ----------
// ÉN bot per spillerkort: pgrep-sjekk FØRST — et slot som allerede kjører (drift eller manuell)
// blir aldri dobbeltstartet. Støtter målrettet oppgave: resp (tributt til 3000), fight, job, tribute, fight,job, tribute,fight,job.
const TILLATT_JOBB = new Set(['resp', 'fight', 'job', 'tribute', 'fight,job', 'tribute,fight', 'tribute,job', 'tribute,fight,job']);
const manuelle = new Map(); // kort → Map(slot → oppgave) startet fra panelet og fortsatt igang
const slotKjorer = (kort, slot) => new Promise(r => execFile('pgrep', ['-f', 'lopegutten-bot/card-' + kort + '-' + slot], (e, o) => r(!e && !!String(o || '').trim())));
function kjorSlot(kort, slot, navn, oppgave = 'tribute,fight,job', fallbackImp = false, stopAtCap = false) {
  const loggfil = join(ROT, 'manuell-' + new Date().toISOString().slice(0, 10) + '.log');
  const stroem = createWriteStream(loggfil, { flags: 'a' });
  const tag = '[' + kort.slice(0, 4) + '-' + slot + '] ';
  const gangArg = oppgave === 'resp' ? 'tribute' : oppgave;
  stroem.write(tag + 'MANUELL start kl ' + new Date().toLocaleTimeString('nb-NO') + ' (' + oppgave + ' · ' + navn + ')\n');
  const env = {
    ...process.env,
    LG_CARD: kort,
    LG_PROFILE: join(ROT, 'card-' + kort + '-' + slot),
    LG_PROXY: process.env.LG_PROXY || 'socks5://127.0.0.1:40000',
    LG_FIGHT: process.env.LG_FIGHT || 'tveita,stha,toyen,grorud,lokka,frogner:60',
    LG_NODUEL: '1',
    LG_GLOVE: '0',
    LG_TRIBUTE_KEEP: '2000000',
  };
  // «resp» / stopAtCap = fyll opp Respekt i dag til 3 000 billigst mulig (500k-pakker ≈ 300 resp/stk → ~5 mill totalt, stopper ved 3 000)
  if (oppgave === 'resp' || stopAtCap) {
    env.LG_TRIBUTE_STOP_AT_CAP = '1';
    env.LG_TRIBUTE_CHUNK = '500000';
  }
  if (slot === 'imp') env.LG_PREFER_IMP = '1';
  const p = spawn(process.execPath, [join(REPO, 'gang.mjs'), gangArg], { cwd: REPO, env, stdio: ['ignore', 'pipe', 'pipe'] });
  const skrivLinjer = (buf) => {
    for (const ln of String(buf).split('\n')) {
      if (!ln) continue;
      stroem.write((ln.startsWith('[') ? '' : tag) + ln + '\n');
    }
  };
  p.stdout.on('data', skrivLinjer);
  p.stderr.on('data', skrivLinjer);
  p.on('error', e => { try { stroem.write(tag + 'SPAWN-FEIL ' + (e && e.message || e) + '\n') } catch (_) {} try { stroem.end() } catch (_) {} });
  p.on('close', async k => {
    try { stroem.write(tag + 'MANUELL ferdig (kode ' + k + ') kl ' + new Date().toLocaleTimeString('nb-NO') + '\n'); stroem.end() } catch (_) {}
    const s = manuelle.get(kort); if (s) { s.delete(slot); if (!s.size) manuelle.delete(kort) }
    // Hvis nor mangler vanlig lagring (kode 2) ved målrettet oppgave og imp ikke kjører, prøv imp trygt
    if (k === 2 && slot === 'nor' && fallbackImp) {
      try {
        const s2 = manuelle.get(kort);
        if (!(s2 && s2.has('imp')) && !(await slotKjorer(kort, 'imp'))) {
          const m = manuelle.get(kort) || new Map(); m.set('imp', oppgave); manuelle.set(kort, m);
          kjorSlot(kort, 'imp', navn, oppgave, false, stopAtCap);
        }
      } catch (_) {}
    }
  });
}
async function kjorKort(kortInn, oppgaveInn = 'tribute,fight,job', stopAtCap = false) {
  let kort = String(kortInn || '').toUpperCase();
  const oppgave = TILLATT_JOBB.has(oppgaveInn) ? oppgaveInn : 'tribute,fight,job';
  // panelet kjenner bare 4-tegns prefiks (kortkoder vises aldri i fullt) — utvid mot cards.txt
  if (/^[A-Z0-9]{4}$/.test(kort)) {
    const treff = Object.keys(kortFull()).filter(k => k.startsWith(kort));
    if (treff.length !== 1) return { ok: false, err: 'prefikset samsvarer ikke med ett kort' };
    kort = treff[0];
  }
  if (!/^[A-Z0-9]{12}$/.test(kort)) return { ok: false, err: 'ugyldig kortkode' };
  const navn = kortFull()[kort];
  if (!navn) return { ok: false, err: 'kortet finnes ikke i cards.txt' };
  const ut = { ok: true, kort: kort.slice(0, 4), navn, oppgave, startet: [], hoppet: [] };
  const under = manuelle.get(kort) || new Map();
  const impAktiv = under.has('imp') || await slotKjorer(kort, 'imp');
  const norAktiv = under.has('nor') || await slotKjorer(kort, 'nor');
  // Husregel 4: maks 1 aktiv økt per spillerkort — start aldri nor oppå imp eller omvendt!
  const maalrettet = oppgave !== 'tribute,fight,job' || stopAtCap;
  if (maalrettet) {
    if (impAktiv || norAktiv) {
      const hva = impAktiv ? 'IMP' : 'NOR';
      ut.hoppet.push({ slot: hva.toLowerCase(), grunn: 'kjører allerede (' + hva + ' · maks 1 økt per kort)' });
      ut.merk = navn + ' kjører allerede ' + hva + ' — pause kortet først eller vent til økten er ferdig';
      return ut;
    }
    const s = manuelle.get(kort) || new Map(); s.set('nor', oppgave); manuelle.set(kort, s);
    kjorSlot(kort, 'nor', navn, oppgave, true, stopAtCap);
    ut.startet.push('nor');
    return ut;
  }
  const slots = ['imp', 'nor'];
  for (const slot of slots) {
    if (under.has(slot)) { ut.hoppet.push({ slot, grunn: 'kjører allerede (' + under.get(slot) + ')' }); continue }
    if (await slotKjorer(kort, slot)) { ut.hoppet.push({ slot, grunn: 'kjører allerede (drift eller annen økt)' }); continue }
    if (slot === 'nor' && (impAktiv || ut.startet.includes('imp'))) { ut.hoppet.push({ slot, grunn: 'imp kjører allerede (maks 1 økt per kort)' }); continue }
    const s = manuelle.get(kort) || new Map(); s.set(slot, oppgave); manuelle.set(kort, s);
    kjorSlot(kort, slot, navn, oppgave, false, stopAtCap);
    ut.startet.push(slot);
  }
  if (!ut.startet.length) ut.merk = 'slot kjører allerede — prøv igjen straks';
  return ut;
}
// Kjør KUN manglende oppgaver (tributt for Respekt < 3000, kamp hvis ikke brukt, jobb hvis < 100 %)
async function fullforManglende() {
  const st = await status();
  const ut = { ok: true, kort: [], startet: 0, hoppet: 0 };
  for (const k of (st.kort || [])) {
    if (k.pauset) continue;
    const manglerResp = k.cap != null ? ((k.resp || 0) < k.cap) : true;
    const manglerKamp = k.kamp !== 'used' && k.kamp !== 'spart';
    const jp = k.jobb ? Math.min(100, Math.round(100 * k.jobb.prog / (k.jobb.target || 1))) : null;
    const manglerJobb = k.jobb ? (!k.jobb.done && jp < 100 && (!k.jobb.perDay || (k.jobb.myToday || 0) < k.jobb.perDay)) : false;
    const deler = [];
    if (manglerResp) deler.push('tribute');
    if (manglerKamp) deler.push('fight');
    if (manglerJobb) deler.push('job');
    if (!deler.length) continue;
    const oppg = deler.length === 1 && deler[0] === 'tribute' ? 'resp' : deler.join(',');
    try {
      const r = await kjorKort(k.kode, oppg, true);
      ut.kort.push(r);
      ut.startet += (r.startet || []).length;
      ut.hoppet += (r.hoppet || []).length;
    } catch (e) { ut.kort.push({ ok: false, kort: k.kode, err: String(e && e.message || e) }) }
    await new Promise(r => setTimeout(r, 2000)); // IP-skånsom spredning (husregel 8)
  }
  if (!ut.startet && !ut.kort.length) ut.merk = 'alle kort er ferdige med tributt, kamp og jobb i dag ✔';
  else if (!ut.startet) ut.merk = 'alle uferdige kort kjører allerede';
  return ut;
}
// Kjør ALLE kort samtidig — starter hvert kortets manglende slot(s) (imp/nor),
// med 3 s mellomrom så vi ikke utløser IP-rate-limiting (husregel 8).
async function kjorAlle() {
  const ut = { ok: true, kort: [], startet: 0, hoppet: 0 };
  for (const [kort] of Object.entries(kortFull())) {
    try { const r = await kjorKort(kort); ut.kort.push(r); ut.startet += (r.startet || []).length; ut.hoppet += (r.hoppet || []).length }
    catch (e) { ut.kort.push({ ok: false, kort: kort.slice(0, 4), err: String(e && e.message || e) }) }
    await new Promise(r => setTimeout(r, 3000));
  }
  if (!ut.startet) ut.merk = 'ingen slots trengte start — alt kjører';
  return ut;
}
// proxy til skjerm.mjs (8092): POST /klikk og /tekst + GET /embed.js, /api/aktive, /png — alt på port 8091
async function proxySkjerm(sti, body) {
  const r = await kjor('curl', ['-s', '-m', '20', '-X', 'POST', '-H', 'content-type: application/json', '--data', JSON.stringify(body), 'http://127.0.0.1:8092' + sti + '?key=' + encodeURIComponent(NOKKEL)], { timeout: 25000 });
  return r.ut || '{"ok":false,"err":"skjerm-tjenesten svarte ikke"}';
}
function proxySkjermGet(sti, res) {
  const sep = sti.includes('?') ? '&' : '?';
  const req2 = httpRequest({ hostname: '127.0.0.1', port: 8092, path: sti + sep + 'key=' + encodeURIComponent(NOKKEL), method: 'GET', timeout: 15000 }, r2 => {
    res.statusCode = r2.statusCode || 502;
    if (r2.headers['content-type']) res.setHeader('content-type', r2.headers['content-type']);
    res.setHeader('cache-control', 'no-store');
    r2.pipe(res);
  });
  req2.on('error', () => { if (!res.headersSent) { res.statusCode = 502; res.end('skjerm-tjeneste utilgjengelig') } });
  req2.on('timeout', () => { req2.destroy(); if (!res.headersSent) { res.statusCode = 504; res.end('skjerm timeout') } });
  req2.end();
}
const lesBody = req => new Promise((resolve, reject) => {
  let b = '', forStor = false;
  req.on('data', d => { b += d; if (b.length > 1e6) { forStor = true; req.destroy() } });
  req.on('end', () => {
    if (forStor) return reject(Object.assign(new Error('for stor forespørsel'), { status: 413, code: 'PAYLOAD_TOO_LARGE' }));
    if (!b.trim()) return resolve({});
    try {
      const parsed = JSON.parse(b);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return reject(Object.assign(new Error('body må være et JSON-objekt'), { status: 400, code: 'INVALID_JSON' }));
      }
      resolve(parsed);
    } catch (_) {
      reject(Object.assign(new Error('ugyldig JSON i body'), { status: 400, code: 'INVALID_JSON' }));
    }
  });
  req.on('error', () => reject(Object.assign(new Error('kunne ikke lese body'), { status: 400, code: 'BAD_REQUEST' })));
});
const sendJson = (res, status, data) => {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  return res.end(JSON.stringify(data));
};
const sendErr = (res, status, code, message, details) => sendJson(res, status, {
  ok: false,
  err: message,
  error: details !== undefined ? { code, message, details } : { code, message },
});
const sendResult = (res, r, failStatus = 422) => {
  if (r && r.ok === false) return sendErr(res, r._status || failStatus, r._code || 'REQUEST_FAILED', r.err || 'forespørsel feilet', r.details);
  return sendJson(res, 200, r);
};

// ---------- styring: Onkel-Akan, flåte-drift og per-kort pause ----------
let onkelLaas = false, driftLaas = false;
async function styrOnkel(start) {
  if (onkelLaas) return { ok: false, _status: 409, _code: 'IN_FLIGHT', err: 'Onkel-Akan-styring pågår allerede' };
  onkelLaas = true;
  try {
    const stopFiler = ['STOP-loop', 'STOP-ach', 'STOP-achimp'].map(f => join(ONKEL, f));
    if (start) {
      for (const f of stopFiler) try { if (existsSync(f)) unlinkSync(f) } catch (_) {}
      const lp = await liveProsesser();
      if (lp.onkelKjorer) return { ok: true, msg: 'Onkel-Akan kjører allerede' };
      const p = spawn('setsid', [join(ROT, 'akan-loop.sh')], { detached: true, stdio: 'ignore' });
      p.unref();
      return { ok: true, msg: 'Onkel-Akan startet' };
    }
    for (const f of stopFiler) try { writeFileSync(f, 'panel ' + new Date().toISOString() + '\n') } catch (_) {}
    await kjor('pkill', ['-TERM', '-f', 'akan-loop\\.sh|onkel/ach-(imp|run)\\.mjs']);
    return { ok: true, msg: 'Onkel-Akan stoppes rent (SIGTERM + STOP-loop)' };
  } finally { onkelLaas = false }
}
async function styrDrift(start) {
  if (driftLaas) return { ok: false, _status: 409, _code: 'IN_FLIGHT', err: 'Drift-styring pågår allerede' };
  driftLaas = true;
  try {
    const r = await kjor('systemctl', ['--user', start ? 'start' : 'stop', 'gjeng-drift.service']);
    return { ok: !r.feil, msg: start ? 'Flåte-drift startet' : 'Flåte-drift stoppet', err: r.feil || undefined };
  } finally { driftLaas = false }
}
async function styrPause(kortInn, pa) {
  const p4 = String(kortInn || '').toUpperCase().slice(0, 4);
  if (!/^[A-Z0-9]{4}$/.test(p4)) return { ok: false, err: 'ugyldig kortprefiks' };
  const fil = join(ROT, 'pause-' + p4);
  if (pa) {
    writeFileSync(fil, new Date().toISOString() + '\n');
    // Stopp evt. kjørende drift-imp for kortet rent (SIGTERM → lagrer + sky-pusher)
    const full = Object.keys(kortFull()).find(k => k.startsWith(p4));
    if (full) await kjor('pkill', ['-TERM', '-f', 'drift-imp\\.mjs.*' + full]);
    return { ok: true, kort: p4, pauset: true, msg: p4 + ' pauset — du kan spille kortet selv' };
  }
  try { if (existsSync(fil)) unlinkSync(fil) } catch (_) {}
  return { ok: true, kort: p4, pauset: false, msg: p4 + ' aktivert igjen' };
}

// Hent kortkode på forespørsel for «Logg inn»-modalen (kun autentisert POST, aldri i DOM/HTML/logger)
function hentKortkode(kortInn) {
  const p4 = String(kortInn || '').toUpperCase().slice(0, 4);
  if (!/^[A-Z0-9]{4}$/.test(p4)) return { ok: false, err: 'ugyldig kortprefiks' };
  const alle = kortFull();
  const treff = Object.keys(alle).filter(k => k.startsWith(p4));
  if (treff.length !== 1) return { ok: false, err: 'fant ikke kortet' };
  const kode = treff[0];
  return { ok: true, kort: p4, navn: alle[kode], kode, fmt: kode.slice(0, 4) + '-' + kode.slice(4, 8) + '-' + kode.slice(8, 12) };
}

// ---------- varsler (TO SPILL, CRASH, SPIN-ABORT, NO NORMAL GAME) ----------
function samleVarsler(d, onk) {
  const ut = [], sett = new Set();
  const legg = (alvor, kilde, tekst) => {
    const key = kilde + '|' + tekst;
    if (sett.has(key)) return;
    sett.add(key);
    ut.push({ alvor, kilde, tekst });
  };
  const sjekkFil = (sti, navn) => {
    if (!existsSync(sti)) return;
    const linjer = tailLinjer(sti, 80);
    for (const l of linjer) {
      if (/TO SPILL, ÉN SPILLER|TWO GAMES/i.test(l)) legg('feil', navn, l.slice(0, 120));
      else if (/SPIN-ABORT|CRASH|PAGEERR/i.test(l)) legg('advar', navn, l.slice(0, 120));
    }
  };
  sjekkFil(join(ROT, 'drift-imp.log'), 'drift-imp');
  if (d.fil) sjekkFil(join(ROT, d.fil), d.fil);
  sjekkFil(join(ONKEL, 'achimp.out'), 'Onkel-Akan');
  if (!onk.kjorer && existsSync(join(ONKEL, 'STOP-loop'))) legg('advar', 'Onkel-Akan', 'STOP-loop er aktiv — Onkel-Akan er pauset');
  return ut.slice(0, 8);
}

// ---------- Onkel-Akan (live fra onkel/achimp.out + logs/akan-loop.log) ----------
function onkel(kjorer) {
  const impFil = join(ONKEL, 'achimp.out');
  const loopFil = join(LOGG, 'akan-loop.log');
  const r = { kjorer: !!kjorer, live: null, loggNavn: null, logg: '', loggTid: 0, loopTid: 0, stopFil: existsSync(join(ONKEL, 'STOP-loop')) };
  if (existsSync(loopFil)) r.loopTid = statSync(loopFil).mtimeMs;
  if (existsSync(impFil)) {
    r.loggNavn = 'achimp.out';
    r.loggTid = statSync(impFil).mtimeMs;
    const raw = leseFil(impFil, 200000);
    const linjer = raw.split('\n').filter(Boolean);
    const live = {};
    for (const l of linjer) {
      const tm = l.match(/^(\d\d:\d\d:\d\d)\s+TICK\s+(\{.*?\})\s+(\{.*\})$/);
      if (tm) {
        try {
          const a = JSON.parse(tm[2]), b = JSON.parse(tm[3]);
          Object.assign(live, {
            ts: tm[1], nick: a.nick, day: a.day, money: a.money, heat: a.heat,
            bal: a.bal != null ? a.bal : live.bal,
            dist: a.dist != null ? a.dist : live.dist,
            prot: a.prot != null ? a.prot : live.prot,
            ppl: a.ppl != null ? a.ppl : live.ppl,
            weap: a.weap != null ? a.weap : live.weap,
            gflv: a.gflv != null ? a.gflv : live.gflv,
            bg: a.bg != null ? !!a.bg : live.bg,
            trm: a.trm != null ? !!a.trm : live.trm,
            sp: a.sp != null ? a.sp : live.sp,
            achN: b.achN, wh: b.wh,
            stv: b.stv ? { won: !!b.stv.won, mis: b.stv.mis | 0, val: b.goals && b.goals.val, types: b.goals && b.goals.types, builds: b.stv.builds || [] } : null,
            fbDone: b.fb && b.fb.done ? Object.keys(b.fb.done) : [],
            fbCur: b.fb && b.fb.cur ? b.fb.cur : null,
          });
        } catch (_) {}
        continue;
      }
      const sm = l.match(/^(\d\d:\d\d:\d\d)\s+START\s+(\{.*\})$/);
      if (sm) try { const a = JSON.parse(sm[2]); Object.assign(live, { ts: sm[1], nick: a.nick, day: a.day, money: a.money, heat: a.heat, bal: a.bal != null ? a.bal : live.bal, dist: a.dist, prot: a.prot, ppl: a.ppl, weap: a.weap, gflv: a.gflv, bg: a.bg, trm: a.trm, sp: a.sp }) } catch (_) {}
      const bm = l.match(/^(\d\d:\d\d:\d\d)\s+EX bank .* -> (\{.*\})$/);
      if (bm) try { const a = JSON.parse(bm[2]); live.money = a.m; live.bal = a.bal; live.ts = bm[1] } catch (_) {}
    }
    if (Object.keys(live).length) r.live = live;
    // Vis siste 24 informative linjer (uten ren HB/LEVER-fullt-støy)
    const pene = linjer.filter(l => !/^\d\d:\d\d:\d\d (?:HB|EX LEVER selgerne har .* – fullt|EX bet skip:)/.test(l));
    r.logg = pene.slice(-24).join('\n');
  }
  return r;
}

// ---------- samle-status ----------
async function status() {
  // Hold toppliste-cachen (og dermed live g604 gjengkasse) fersk i bakgrunnen uten å forsinke /api/status
  if (!toppCache.data || Date.now() - toppCache.tid >= TOPP_TTL) hentTopplister().catch(() => {});
  const [u, d, lp] = await Promise.all([units(), driftStatus(), liveProsesser()]);
  let norgesTxt = '';
  try { norgesTxt = await hentNorges() } catch (_) {}
  const navn = kortnavn();
  // Ta med ALLE kort fra cards.txt (også de uten END-linje i dagens nor-logg, f.eks. Bäck)
  const alleKoder = new Set([...Object.keys(navn), ...Object.keys(d.kort || {})]);
  const manPerP4 = {};
  for (const [full, m] of manuelle.entries()) {
    const p4 = full.slice(0, 4);
    manPerP4[p4] = [...m.values()];
  }
  const kort = [...alleKoder].map(kode => {
    const v = (d.kort && d.kort[kode]) || {};
    return { kode, navn: navn[kode] || kode.slice(0, 4), ...v, impLive: lp.imp.has(kode), norLive: lp.nor.has(kode), pauset: existsSync(join(ROT, 'pause-' + kode)), manuell: manPerP4[kode] || [] };
  }).sort((a, b) => a.navn.localeCompare(b.navn, 'nb'));
  const onk = onkel(lp.onkelKjorer);
  return { naa: Date.now(), units: u, drift: { fil: d.fil, tell: d.tell, betalt: d.betalt, betalinger: d.betalinger, cykler: d.cykler, loggTid: d.loggTid, end: d.end, impAktive: lp.imp.size, norAktive: lp.nor.size }, kort, kassa: lesKassa(), norges: norgesTxt, onkel: onk, varsler: samleVarsler(d, onk), loggfiler: loggfiler() };
}

// ---------- GUI & auth (HttpOnly-cookie + ?key=-redirect) ----------
const SIDE = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'panel.html'), 'utf8');

function cookieVerdi(req, navn) {
  const c = String(req.headers.cookie || '');
  for (const del of c.split(';')) {
    const [k, ...v] = del.trim().split('=');
    if (k === navn) return decodeURIComponent(v.join('='));
  }
  return '';
}
function ok(req, u) {
  return u.searchParams.get('key') === NOKKEL || cookieVerdi(req, 'lg_panel') === NOKKEL;
}

createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const sti = u.pathname;
  const erApi = sti.startsWith('/api/');
  if (!ok(req, u)) {
    if (erApi) return sendErr(res, 401, 'UNAUTHORIZED', 'ugyldig eller manglende panelnøkkel');
    res.statusCode = 404; return res.end('ikke funnet');
  }
  try {
    if (sti === '/' || sti === '/panel') {
      // Sett HttpOnly-cookie ved ?key= og redirect til ren URL uten nøkkel i adresselinja
      if (u.searchParams.get('key') === NOKKEL) {
        res.statusCode = 302;
        res.setHeader('set-cookie', 'lg_panel=' + encodeURIComponent(NOKKEL) + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000');
        res.setHeader('location', sti);
        return res.end();
      }
      res.setHeader('content-type', 'text/html; charset=utf-8');
      res.setHeader('cache-control', 'no-store');
      return res.end(SIDE + '<script src="/api/skjerm/embed.js"></script>');
    }
    if (sti === '/api/skjerm/embed.js') return proxySkjermGet('/embed.js', res);
    if (sti === '/api/skjerm/aktive') return proxySkjermGet('/api/aktive', res);
    if (sti === '/api/skjerm/png') {
      const qs = new URLSearchParams();
      if (u.searchParams.get('kort')) qs.set('kort', u.searchParams.get('kort'));
      if (u.searchParams.get('slot')) qs.set('slot', u.searchParams.get('slot'));
      if (u.searchParams.get('live')) qs.set('live', u.searchParams.get('live'));
      if (u.searchParams.get('t')) qs.set('t', u.searchParams.get('t'));
      return proxySkjermGet('/png?' + qs.toString(), res);
    }
    if (sti === '/api/status') return sendJson(res, 200, await status());
    if (sti === '/api/logg') {
      const fil = u.searchParams.get('fil') || '';
      if (!/^[\w.-]+\.(log|out)$/.test(fil)) return sendErr(res, 422, 'VALIDATION_ERROR', 'ugyldig loggfilnavn');
      const p = loggfilVedNavn(fil);
      if (!p) return sendErr(res, 404, 'NOT_FOUND', 'fant ikke loggen');
      return sendJson(res, 200, { linjer: tailLinjer(p, 60).join('\n') });
    }
    if (sti === '/api/historikk') return sendJson(res, 200, { maalinger: kassaHist() });
    if (sti === '/api/kassa' && req.method === 'POST') {
      if (kassaKjor) return sendErr(res, 409, 'MEASUREMENT_IN_PROGRESS', 'måling kjører allerede');
      return sendResult(res, await maalKassa(), 500);
    }
    if (sti === '/api/topplister') return sendJson(res, 200, await hentTopplister());
    if (sti === '/api/onkel/start' && req.method === 'POST') return sendResult(res, await styrOnkel(true), 500);
    if (sti === '/api/onkel/stopp' && req.method === 'POST') return sendResult(res, await styrOnkel(false), 500);
    if (sti === '/api/drift/start' && req.method === 'POST') return sendResult(res, await styrDrift(true), 500);
    if (sti === '/api/drift/stopp' && req.method === 'POST') return sendResult(res, await styrDrift(false), 500);
    if (sti === '/api/pause' && req.method === 'POST') {
      const pa = u.searchParams.get('pa');
      if (pa !== '0' && pa !== '1') return sendErr(res, 422, 'VALIDATION_ERROR', 'parameter «pa» må være 0 eller 1');
      return sendResult(res, await styrPause(u.searchParams.get('kort'), pa === '1'), 422);
    }
    if (sti === '/api/kortkode' && req.method === 'POST') return sendResult(res, hentKortkode(u.searchParams.get('kort')), 404);
    if (sti === '/api/kjor' && req.method === 'POST') {
      const jobb = u.searchParams.get('jobb') || 'tribute,fight,job';
      if (!TILLATT_JOBB.has(jobb)) return sendErr(res, 422, 'VALIDATION_ERROR', 'ugyldig jobb-type', { tillatt: [...TILLATT_JOBB] });
      return sendResult(res, await kjorKort((u.searchParams.get('kort') || '').toUpperCase(), jobb), 422);
    }
    if (sti === '/api/fullfor' && req.method === 'POST') return sendResult(res, await fullforManglende(), 422);
    if (sti === '/api/kjoralle' && req.method === 'POST') return sendResult(res, await kjorAlle(), 422);
    if ((sti === '/api/klikk' || sti === '/api/tekst') && req.method === 'POST') {
      const b = await lesBody(req);
      const kort = String(b.kort || '').toUpperCase();
      const slot = String(b.slot || '');
      if (!/^[A-Z0-9]{4}$/.test(kort)) return sendErr(res, 422, 'VALIDATION_ERROR', 'ugyldig kortprefiks');
      if (slot !== 'imp' && slot !== 'nor') return sendErr(res, 422, 'VALIDATION_ERROR', 'slot må være imp eller nor');
      if (sti === '/api/klikk') {
        const x = Number(b.x), y = Number(b.y), w = Number(b.w), h = Number(b.h);
        if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0 || x < 0 || y < 0) {
          return sendErr(res, 422, 'VALIDATION_ERROR', 'klikk krever gyldige koordinater (x, y, w, h)');
        }
        return sendJson(res, 200, JSON.parse(await proxySkjerm('/klikk', { kort, slot, x, y, w, h })));
      }
      const tekst = String(b.tekst || '');
      if (!tekst || tekst.length > 200) return sendErr(res, 422, 'VALIDATION_ERROR', 'tekst må være 1–200 tegn');
      return sendJson(res, 200, JSON.parse(await proxySkjerm('/tekst', { kort, slot, tekst })));
    }
    if (erApi) return sendErr(res, 404, 'NOT_FOUND', 'ukjent api-endepunkt');
    res.statusCode = 404; res.end('ikke funnet');
  } catch (e) {
    if (e && e.status && e.code) return sendErr(res, e.status, e.code, e.message);
    if (erApi) return sendErr(res, 500, 'INTERNAL_ERROR', 'intern serverfeil');
    res.statusCode = 500; res.end('intern serverfeil');
  }
}).listen(PORT, '0.0.0.0', () => console.log('panel på 0.0.0.0:' + PORT + ' (nøkkel i ' + NOKKELFIL + ')'));
