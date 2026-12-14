# 晚潮渔灯 · Dusk Tide Angler

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/li3117516-afk/fishing-game/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/li3117516-afk/fishing-game/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

An original, fully offline fishing game. You are the harbour's lantern
keeper, casting from a wooden dock as dusk slides into night. Charge
the cast, watch the fish shadow circle your bobber, strike the moment
it dives, then work the tension: reel to pull the fish in, give line
when it runs, and never let the gauge stay in the red. Every catch is
weighed, priced, sold to the harbour restaurants, written into the
day's ledger and — if it is new — added to your fish encyclopedia.

## How to play

Open `game/index.html` in any desktop browser. No build step, no
server, no network: markup, styles, logic, Canvas art and synthesized
WebAudio sound are all in the files under `game/`.

- **Cast** — hold mouse or `Space` to charge, release to cast. A full
  charge (and a better rod) reaches farther water, where bigger and
  rarer fish live. A dashed arc previews the landing spot.
- **Wait** — the target fish's shadow approaches the bobber. A gentle
  dip is a nibble; when the bobber plunges and a red **!** pops, click
  or press `Space` at once. Strike inside 0.28 s for a *perfect hook*
  (the fish tires faster and sells for 10% more).
- **Fight** — hold to reel the fish closer while tension climbs;
  release when it runs (big splashes, tension spiking). Tension held
  at maximum snaps the line; a slack line lets the fish escape. Drain
  its stamina and pull the distance to zero to land it.
- **Sell & grow** — catches sell automatically for coins. Spend them
  in the tackle shop on four baits, rod / line / lantern upgrades
  (four tiers each), and two extra spots. Daily quests pay bonuses,
  and progress is kept in `localStorage`.
- `1`/`2`/`3` switch the side panels (ledger / encyclopedia / shop),
  `M` mutes.

## Content

- **18 species** across three spots — 芦苇湾 Reed Bay (crucian, carp,
  lucky koi, the golden crucian), 老龙深潭 Deep Pool (mandarin fish,
  snakehead, sturgeon, the night-only moonfish) and 月桥 Moon Bridge
  (rainbow trout, sweetfish, dragon-whisker carp, the lanternfish).
  Each has its own painted pattern, size range, price and fight
  temperament; the encyclopedia tracks count and personal-best length.
- **A living dusk**: sunset → night → dawn on a 12-minute cycle, with
  a sinking sun, rising moon, stars, fireflies, lit pagoda windows,
  bridge lanterns, drifting clouds and birds. Some species only bite
  at night, and a brighter lantern draws rare fish after dark.
- **The day ledger** (right panel) lists every catch with length and
  price plus the day's total, beside quest progress and spot cards —
  what the day was worth, at a glance.
- **Sound** is all synthesized: cast whoosh, splashes, nibble blips,
  reel clicks, strain creaks, catch jingles that grow with rarity,
  water and crickets underneath.

## Repository structure

- `game/index.html` — page, styles and the sidebar UI (ledger,
  encyclopedia, shop).
- `game/src/fish-data.js` — all 18 species, spots, baits, upgrades.
- `game/src/art.js` — Canvas painting: sky, hills, bridge, dock,
  angler, rod, and every fish drawn from its data.
- `game/src/audio.js` — WebAudio synthesis for effects and ambience.
- `game/src/game.js` — the cast → wait → hook → fight state machine,
  quests, save data and panel rendering.
- `screenshots/` — four real 1280×720 captures: a koi fight with the
  tension HUD and day ledger, the catch card, the encyclopedia, and
  the tackle shop at night.
- `main.ts` — Node 22 hand-in program (standard library only): copies
  `game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`)
  and writes `dossier.json` via the vendored make.fun library.
  Deterministic output.
- `vendor/makefun-game.ts` — the competition kit's library, copied
  unchanged.
- `LICENSE` — MIT.

## Run the hand-in program

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
