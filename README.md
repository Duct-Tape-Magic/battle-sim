# Battle Sim

A turn-based civilization game on a hex map. You start with one unit of Settlers on an empty world and lead a nation for 600 turns: found cities, work the land, choose discoveries from clubs to jets, build wonders, trade, and fight rival nations run by the computer on land, at sea and in the air.

It runs entirely in the browser. There is no server and no account.

**Play it:** <https://duct-tape-magic.github.io/battle-sim/>

"Battle Sim" is a working title. The design, and the record of what was built stage by stage, are in [PLAN.md](PLAN.md).

## What is in it

- **A world from a seed.** Continents, mountain chains, climate bands and rivers, in original pixel art painted by code. The same seed and size always give the same world, and a link to it opens it again.
- **Cities.** Citizens work the land for Food, Production and Trade. A city builds one thing at a time, and money can finish it. Fifteen buildings, happy and unhappy citizens, specialists.
- **Science.** 66 discoveries in six ages, from Farming to Computers. Each brings weapons, soldiers, buildings, wonders, governments or things Settlers can build.
- **Units.** A unit is soldiers plus a weapon: 38 weapons, of them 9 ships and 5 aircraft. A fight is one roll, and the loser is destroyed. Units gain training by winning, and generals lead them.
- **The sea and the air.** Galleys to battleships and carriers, transports and landings, submarines. Aircraft fly from cities and carriers to attack, to bomb cities, and to meet attackers.
- **The peaceful side.** Five governments, 18 wonders, caravans and trade routes, envoys and embassies, war and peace with rulers who speak for themselves.
- **Rivals.** One to seven nations run by the computer, each with a personality, taught every system in the game.
- **A manual in the game.** Help in the top bar, with a guide to your first turns.

You win by holding four cities in every five, by being the last nation left, or by the highest score when turn 600 ends.

## Controls

| | Mouse and keyboard | Touch |
|---|---|---|
| Move the map | Two-finger swipe on a trackpad, the scroll wheel (Shift for sideways), the arrow keys or WASD | Drag |
| Select a hex or a unit | Click it; click again for the next unit there | Tap it |
| Move or attack | Click a hex with a green dot, or an enemy ringed in red | Tap it |
| Move in with your own units, board a ship, land an aircraft | Right-click | Press and hold |
| Open a city | Click a city of yours | Tap it |
| End the turn | `Enter`, or End turn | End turn |
| Jump across the world | Click or drag on the small map | Tap or drag on it |

Keys: `L` Science, `C` Generals, `R` Nations, `V` Government and wonders, `U` Units, `H` Help, `G` grid, `N` city names, `M` sound, `Esc` closes a window.

The game saves itself at the start of every turn, in the browser. The Game button saves under a name, loads, and writes a save file you can keep or move to another device.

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
| `node tools/sim.ts 100 small` | Plays 100 games, the computer against itself, and prints how they went: who won and when, what was built, how every unit fared |
| `npm run map:stats` | Prints what the world generator produces over many seeds |

Every push to `main` is tested, built and published to GitHub Pages by `.github/workflows/deploy.yml`.

## How the code is laid out

```
src/engine/   the rules: the world generator, cities, science, units and fights, diplomacy, the computer's nations. No screen code.
src/data/     tables of game content: terrain, weapons, soldiers, buildings, discoveries, wonders, governments, nations
src/render/   pixel art for land, cities and units, and the map view
src/ui/       the interface around the map, the manual and the sounds
src/worker/   the rivals' turns, worked out off the main thread
tests/        tests for the rules and the drawing math
tools/        the simulator and other command-line helpers
```

The engine never touches the screen or the clock, and the same seed always gives the same result on every device. That is what lets saves, the simulator and the computer's nations work.

All of it is original: the rules follow the shape of the classic civilization games, and the names, the discoveries, the wonders, the nations, the art and the text are the game's own.
