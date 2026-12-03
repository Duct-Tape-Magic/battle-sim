# Battle Sim

A turn-based military strategy game on a hex map, covering the years 1800 to 2000. You play the commander-in-chief of a fictional nation. Cities pay for the war effort and sell you soldiers and weapons, a ten-seat cabinet of inventors, generals and advocates takes the place of a tech tree, and every unit is assembled from three parts: its soldiers, its weapon and its commander.

It runs entirely in the browser. There is no server and no account.

**Play the current build:** <https://duct-tape-magic.github.io/battle-sim/>

"Battle Sim" is a working title. The full design and roadmap are in [PLAN.md](PLAN.md).

## Where it stands

Milestones 0 and 1 of 10 are done. So far the game is its world:

- A world generator that turns a seed into continents, mountain chains, climate bands and rivers. The standard world is 84 × 60 hexes and wraps east to west.
- Original pixel-art terrain, painted by code across the whole world, so grass, sand, forest and sea run a little way into each other instead of meeting along ruled hex edges.
- A map you move with a two-finger swipe (or a finger on a touch screen), a minimap, and a panel that explains any hex you pick.

Next is milestone 2: units, movement and battles.

## Controls

| | Mouse and keyboard | Touch |
|---|---|---|
| Move the map | Swipe with two fingers on a trackpad, with no click. Also the scroll wheel (hold Shift to go sideways) and the arrow keys or WASD. | Drag |
| Inspect a hex | Click it | Tap it |
| Hex grid on or off | `G`, or the Grid button | Grid button |
| Jump across the world | Click or drag on the minimap | Tap or drag on the minimap |

The map does not zoom. It always shows about the same stretch of the world, roughly 400 hexes, at a size picked for your screen. Phones show fewer hexes so that each one stays big enough to tap.

The **World** button lets you type a seed and pick a size. The seed is kept in the page address, so a link always opens the same world.

## Run it on your own computer

You need [Node.js](https://nodejs.org) 22.18 or newer.

```bash
npm install
```

```bash
npm run dev
```

Then open the address it prints.

| Command | What it does |
|---|---|
| `npm run dev` | Runs the game locally and reloads as you edit |
| `npm test` | Runs the rule tests |
| `npm run build` | Checks types and builds the site into `dist/` |
| `npm run map:stats` | Prints the terrain mix the generator produces over many seeds |

Every push to `main` is tested, built and published to GitHub Pages by `.github/workflows/deploy.yml`.

## How the code is laid out

```
src/engine/   the rules: hex math, random numbers, world generator. No screen code.
src/data/     tables of game content, starting with terrain
src/render/   terrain art, the world picture, the map view
src/ui/       the interface around the map
tests/        tests for the engine and the drawing math
tools/        command-line helpers
```

The engine never touches the screen or the clock, and the same seed always gives the same result on every device. That is what will let saves, replays and the computer opponent work later.
