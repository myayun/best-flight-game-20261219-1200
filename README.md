# Saffron Skies — Ring Courier

[![make.fun competition](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/myayun/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/myayun/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

An entry for the [make.fun best flight game competition](https://make.fun/bounty/best-flight-game-20261219-1200).

You are the island's ring courier. Take the saffron SK-7 up from the south
meadow, thread eight glowing gold rings over beaches, pine forest, a harbour
town and a lighthouse islet, then bring her home to the runway — gently,
wings level, heading north — before the four-minute courier clock runs out.

## How it flies

- **Chase and cockpit views** (`C`): a hand-drawn saffron courier plane with
  blinking nav lights, or a lit instrument panel — airspeed, artificial
  horizon, altimeter and heading gauges, annunciator lights and a yoke that
  moves with your hands.
- **A real little flight model**: bank turns her, pitch trades speed for
  height, the nose drops in a stall, airbrake (`F`) scrubs speed for the
  approach, and terrain, sea and a rough arrival all end the run.
- **Full HUD**: compass tape, altitude and speed tapes with vertical-speed
  readout, digital heading, throttle bar, course minimap with the live ring
  marked, stall and pull-up warnings.
- **A procedural island**: height-function terrain with sand, meadow, pine
  forest, rock and snowcap, a marked runway with threshold bars, centreline
  and edge lights, hangar and windsock, harbour houses, drifting clouds and
  a sweeping lighthouse — all drawn by a software 3D renderer on a 2D canvas.
- **Synthesized sound**: puttering engine and wind that follow the throttle,
  a chime ladder for each ring, a landing thump and a small fanfare.

Controls: arrow keys / WASD bank and pitch, Shift/Ctrl throttle, F airbrake,
C camera, P pause, M mute, R restart, or drag the mouse to steer. Scoring
rewards centred rings, a full course, and time left on the clock.

Everything is original and procedural — no images, fonts, libraries or
network requests. The game is plain static files under `game/`.

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Or open `game/index.html` through any static file server. `main.ts`
(Node 22, standard library only) hands the entry in: it copies `game/` and
`screenshots/` to `/output` and writes `dossier.json` with the vendored
make.fun library in `vendor/makefun-game.ts`.

## Layout

- `game/src/world.js` — island height function, runway, ring course, scatter
- `game/src/render.js` — software 3D: terrain mesh, runway, town, rings, plane
- `game/src/hud.js` — compass, tapes, gauges, minimap, title/finish cards
- `game/src/audio.js` — synthesized engine, wind, chimes
- `game/src/main.js` — flight model, controls, scoring, landing judgement

## License

MIT — see `LICENSE` (`SPDX-License-Identifier: MIT`).
