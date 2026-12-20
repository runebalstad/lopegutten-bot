// Sikker slutt for runnerne: krasj, SIGTERM eller Ctrl-C gir siste lagring og lukket Chromium,
// i stedet for at løpet dør midt i en tur og mister fremgangen siden forrige lagring.
// Krever puppeteer.launch({ handleSIGINT: false, handleSIGTERM: false }), ellers dreper
// puppeteer Chromium før lagringen rekker å kjøre.
//   const close = sikkerSlutt({ browser, page, say, lagre: () => { ... } });  // lagre kjøres i siden
//   ...
//   await close();   // vanlig slutt: lukker uten å logge avbrudd
export function sikkerSlutt({ browser, page, say, lagre }) {
  let ending = false, saving = false;
  browser.on('disconnected', () => { if (!ending) say('CHROMIUM BORTE (disconnected)') });
  const avbryt = async (why, code) => {
    if (saving) return;                 // allerede i gang med siste lagring
    if (ending) process.exit(code);     // feil etter vanlig lukking: behold feilkoden
    saving = ending = true;
    say('AVBRUTT', why, '– siste lagring');
    try {
      const r = await Promise.race([page.evaluate(lagre).then(() => 'ok'), new Promise(r => setTimeout(r, 20000, 'tidsavbrudd'))]);
      say('SISTE LAGRING', r);
    } catch (e) { say('SISTE LAGRING feilet', String(e.message || e).slice(0, 120)) }
    try { await browser.close() } catch (_) {}
    process.exit(code);
  };
  const feil = e => avbryt(String((e && e.message) || e).slice(0, 160), 1);
  process.on('uncaughtException', feil);
  process.on('unhandledRejection', feil);
  process.on('SIGTERM', () => avbryt('SIGTERM', 143));
  process.on('SIGINT', () => avbryt('SIGINT', 130));
  return async () => { ending = true; await browser.close() };
}
