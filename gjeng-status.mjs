// Liten lokal statusserver: panelet (GM_xmlhttpRequest) henter dagens gjengjobb-status.
// gang.mjs skriver til gjeng-status.json per kort; denne serverer filen på 127.0.0.1:7788.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const FIL = process.env.LG_STATUS_FILE || join(homedir(), '.local/share/lopegutten-bot/gjeng-status.json');
const PORT = Number(process.env.LG_STATUS_PORT || 7788);

createServer((req, res) => {
  let d = '{}';
  try { d = readFileSync(FIL, 'utf8') } catch (_) {}
  res.setHeader('content-type', 'application/json');
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('cache-control', 'no-store');
  res.end(d);
}).listen(PORT, '127.0.0.1', () => console.log('lg-status lytter på 127.0.0.1:' + PORT));
