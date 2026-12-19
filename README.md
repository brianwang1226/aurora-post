# Aurora Post

A golden-hour flight game for the make.fun bounty
[Make the best flight game](https://make.fun/bounty/best-flight-game-20261219-1200).

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/brianwang1226/aurora-post/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/brianwang1226/aurora-post/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

You are the evening mail pilot of Vesper Cay, a small island of patchwork
fields, a harbour town, a river valley, western fells and one red-and-white
lighthouse. Thread every glowing mail ring strung over the landmarks, mind
your fuel and the sea breeze, then bring her home to runway 36 and land
gently — feather, firm or heavy, the island reads your touchdown.

## How to play

Pick a route on the title screen:

1. **Morning Mail** — 8 rings, a gentle breeze, full tanks.
2. **Crosswind Post** — 10 rings while the wind shoves you sideways.
3. **Last Light** — 12 rings on tight fuel before darkness.

Fly through the centre of each ring for a bonus. The brass panel shows
altitude, speed and heading at all times, with an artificial horizon,
throttle, fuel, climb and flap gauges, a compass strip, speed and altitude
tapes, and a chart of the island with the route on it. Climb too slowly and
she stalls; dive to recover. When every letter is delivered, line up on
runway 36, drop the flaps, ease the throttle back and sink onto the strip.
Come down anywhere else, too fast or too steep, and the post is late.

## Controls

- ↑ ↓ / W S — climb and dive · ← → / A D — bank and turn
- Shift / Ctrl (or + / −) — throttle up / down
- Space / F — flaps and brake · Mouse — steer by pointing
- P — pause · M — sound on/off · R — restart · 1–3 — choose a route

## Run it

```
node serve.ts
# open http://localhost:8080
```

Or just open `game/index.html` in a desktop browser. No build step, no
library, no network: the island, the aircraft and every instrument are drawn
on a canvas, and every sound — engine, wind, ring chimes, stall buzzer — is
synthesised WebAudio. `node main.ts` (Node 22) writes `game/`,
`screenshots/` and `dossier.json` to `/output` (or `MAKEFUN_OUTPUT_DIR`)
for the make.fun hand-in. Screenshot scenes live at
`game/index.html?shot=flight|title|landing|win&seed=20261219`.

## Structure

- `game/src/config.js` — tuning, palette, the three mail routes
- `game/src/random.js` — seeded randomness (same seed, same island)
- `game/src/terrain.js` — Vesper Cay's height field, scenery, runway test
- `game/src/missions.js` — ring routes over landmarks, scoring, landing grades
- `game/src/physics.js` — flight model: stall, wind, sink, ring and ground tests
- `game/src/render.js` — chase-view projection, island, aircraft, screens
- `game/src/hud.js` — compass strip, tapes, brass gauges, island chart
- `game/src/audio.js` — synthesised engine, chimes and stall buzzer
- `game/src/input.js` — keyboard and mouse, normalised to pilot intents
- `game/src/effects.js` — ring sparkle trails and touchdown smoke
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — the state machine: title, flying, pause, delivered
