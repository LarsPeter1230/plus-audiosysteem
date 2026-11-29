# Statische demo (GitHub Pages)

De map die op de `gh-pages`-branch staat is een **statische, interactieve kopie** van de
web-UI (laatste versie), met **nagebootste data** in de browser (`mock.js`) — geen backend.
Bedoeld om de interface te tonen; geluid werkt niet (dat vereist de echte server + hardware).

**Live:** https://larspeter1230.github.io/plus-audiosysteem/ (actief zodra de repo publiek is).

## Opnieuw genereren
1. Draai een demo-instantie met NEP-data (nooit winkeldata) en haal de gerenderde pagina's op naar een map
   (`volume.html`, `onboarding.html`, `presets.html`, `tts.html`).
2. `python3 demo/build_demo.py <bronmap> <gh-pages-worktree> <cache-versie>` → statische site. Emma-opnames voor de keuzepopup staan in `tts/` (+ `tts/index.json`), gemaakt met edge-tts.
3. Push de inhoud van `/tmp/demo/` naar de `gh-pages`-branch.
