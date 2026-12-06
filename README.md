# STARLIGHT CHARTER — chart 12 named worlds, 6 contracts, 4 hazards, 11 discoveries, fuel-or-turn-back on every route

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/chnasa/best-space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/chnasa/best-space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node 22](https://img.shields.io/badge/Node-22-green.svg)](https://nodejs.org/)

**Chart the dark, bring back the light.** You fly the charter survey ship
SS Lantern through an unmapped star system: pick a route, burn fuel to fly
it, scan what you find, and decide — haul it home, or push on to the next
world while the tank still holds.

Entry for the make.fun bounty **Make the best space exploration game**
($175, 50 paid places, 4 Dec – 7 Dec 2026).

## How to play

Open `game/index.html` in desktop Chrome (or `node serve.ts`, then
http://localhost:8080). No network, no build step, keyboard + mouse.

- **Arrows / WASD** — thrust (8-way, with drift)
- **Click a planet** — hire the autopilot to fly there
- **E** — scan a site in range (2 fuel, 0.7 s channel)
- **P** — pause, **R** — fly again, **Space / click** — launch

**How to win — MISSION COMPLETE:** finish any contract, then dock at
AURELIA PRIME (home port). Contracts pay for scanning sites and banking
cargo home; scan a "?" site with E to reveal one of the 11 discoveries.
Docking early with no contract done does not end the run — it banks your
cargo, refuels the ship, and the charter goes on.

## What's inside

- **12 named worlds and sites** — Aurelia Prime (home port), Emberfall,
  Tideglass, Kess Hollow Moon, Verdant Shelf, The Shattered Ring, Pale
  Choir, Solar Flare Station, Whisper Relic, Bloom Nebula, Gravity Maw,
  and the hidden site **The Long Dark**, revealed only by the beacon.
- **3 resources** — HELION ore, XENOCRYSTAL, SURVEY DATA — with a
  **40-unit cargo hold**: choose what to bring home.
- **6 contracts** — First Chart, Helion Haul, Crystal Run, Deep Survey,
  Beacon Chain, Full Charter — each paying 150–600 credits.
- **4 hazards** — solar storm (blocks scans), asteroid field (hull hits at
  speed), radiation belt (fuel burns twice as fast), gravity maw (pulls
  your ship off course).
- **11 unique discoveries** — Ancient Beacon, Void Whale Song, Derelict
  Freighter, Crystal Garden, First Light Relic, Frozen Signal, Star Map
  Fragment, Hollow Core Map, Maw Survey, Flare Log, and The Long Dark
  itself — each logged in the discovery log with its SOL stamp. Every
  one can be found in a single run: scan the depot too, its flare log
  counts.
- **Fuel = time = life**: every burn costs fuel, the tank drains slowly
  even while coasting, depots are rare. Run dry beyond depot range and
  the rescue costs 100 credits.
- **Failure with a reason**: every blocked scan, hull hit and empty tank
  names its cause and one line of advice; every run ends with a ledger
  (score, credits, sites charted, best find, cause).

## Tech

Pure Canvas 2D, zero dependencies, seeded RNG (seed 7) — the four
screenshots in `screenshots/` are deterministic renders of the game's own
code, byte-identical across two captures. `main.ts` (Node 22, stdlib only)
copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
with the kit's `vendor/makefun-game.ts`.

## Screenshots

1. `1-start.jpg` — title over the bright charted system
2. `2-play.jpg` — mid-flight: two worlds scanned, log filling up
3. `3-scan.jpg` — the Ancient Beacon answers, fuel at 22%
4. `4-end.jpg` — MISSION COMPLETE ledger, score 505, docked home
