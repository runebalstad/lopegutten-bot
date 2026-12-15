@AGENTS.md

## For Claude Code

- Prosjektet er ren Node (ESM `.mjs` + spill-lag i `.js` som lastes med `eval`) og Puppeteer mot Chromium.
  Ingen React, TypeScript, bygg-steg, lint eller testrammeverk: «test» er `node --check` + en kort kjøring.
- `node --check` kjøres automatisk etter hver redigering av `.js`/`.mjs` (hook i `.claude/settings.json`).
- Userscriptet: rediger `lopegutten.user.tpl.js` eller lagene, så `node build-userscript.mjs`. Ikke rediger
  den ferdige `~/lopegutten.user.js`.
- `git push` stoppes av en hook hvis `gitleaks` finner noe i upushede commits.
- Ikke start en bot (`node gang.mjs`, `speedrun.mjs` …) uten å sjekke `pgrep -af "<skript>.mj[s]"` først.
