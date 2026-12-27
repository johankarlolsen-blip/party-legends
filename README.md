# Party Legends – Christmas Edition

React (Vite) med én Vercel-funksjon, `api/room.js`, som lar mobilene snakke med storskjermen.

## Kjøre lokalt

    npm install
    npx vercel dev

`npx vite` virker også, men da uten innlogging fra mobil.

## Hvor ting ligger

- `src/powers.js`: heltene, superkreftene, svakhetene og duettene
- `src/game.js`: aktivitetene, miniutfordringene, skålene og programmet
- `src/penalty.js`: straffene
- `src/power.jsx`, `src/activities.jsx`: skjermbildene i arenaen
- `src/store.js`: lagring og kobling mellom PC og mobiler
- `src/*.css`: utseendet

Svakheter skilles med ` → ` og brukes i rekkefølge, fra mild til hard: det skal svi mer for hver gang kraften brukes. Etter den siste blir helten stående der.
En oppgave må være gjort (eller byttet, og det koster en shot) før kraften kan brukes igjen. Endres kreftene eller svakhetene, økes `GEN` i `src/powers.js`, så lagrede spill får de nye.
