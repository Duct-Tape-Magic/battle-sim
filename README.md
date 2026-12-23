# Battle Sim

A turn-based civilization game on a hex map. You start with one unit of Settlers and one of Defenders on an empty world and lead a nation for 600 turns: found cities, work the land, choose discoveries from clubs to jets, build wonders, and fight rival nations run by the computer on land, at sea and in the air.

It runs entirely in the browser. There is no server and no account.

**Play it:** <https://duct-tape-magic.github.io/battle-sim/>

"Battle Sim" is a working title. The design, and the record of what was built and measured, are in [PLAN.md](PLAN.md).

## What is in it

- **A world from a seed.** Continents, mountain chains, climate bands and rivers, in original pixel art painted by code. The same seed and size always give the same world, and a link to it opens it again. Three sizes, with a few huts to find.
- **Cities.** Citizens work the land for Food, Production and Trade. A city builds one thing at a time, and money can finish it. Sixteen buildings, natural disasters, happy and unhappy citizens, entertainers, tax collectors and scientists.
- **Science.** 61 discoveries in six ages, from Farming to the jet engine. Each brings weapons, buildings, wonders, governments or things Settlers can build. A discovery two nations know costs every other nation a third, and nations at peace trade discoveries.
- **Units.** A unit is soldiers plus a weapon: 34 weapons, of them 6 ships and 4 aircraft, carried by Defenders, Attackers, Rangers, Militia or Operators. Sentinels carry none: they build watchtowers that see 7 hexes. A fight is one roll, and the loser is destroyed. Units rise in level by winning and by training.
- **The sea and the air.** Galleys to battleships and aircraft carriers, landings from ships, destroyers that shell the land. Bombers fly from cities and carriers to attack and to bomb cities; support planes and attack helicopters carry land units.
- **Governments, wonders and peace.** Four governments, 18 wonders, and war and peace with rulers who speak for themselves. A broken peace means five turns of war.
- **Rivals.** One to seven nations run by the computer, each with a personality, at five levels of difficulty from Recruit to Marshal. Their play was tuned by having them play each other.
- **Power graphs.** Every nation's military, tech and civil power, turn by turn.
- **A manual in the game.** Help in the top bar, with a guide to your first turns, and an encyclopedia of every unit, discovery, wonder, building and kind of land.

You win the moment your cities hold 85 in every 100 citizens in the world, by being the last nation left, or by the highest score when turn 600 ends.

## Controls

| | Mouse and keyboard | Touch |
|---|---|---|
| Move the map | Two-finger swipe on a trackpad, the scroll wheel (Shift for sideways) or the arrow keys | Drag |
| Select a hex or a unit | Click it; click again for the next unit there | Tap it |
| Move or attack | Click a hex with a blue dot, or an enemy ringed in red. Or step with `Q` `E`, `A` `D`, `Z` `C` | Tap it |
| Move in with your own units, board a ship | Right-click | Press and hold |
| Open a city | Double-click it, or `O` | Tap it twice |
| End the turn | `Enter`, or End turn | End turn |
| Jump across the world | Click or drag on the small map | Tap or drag on it |

Keys: `S` Science, `T` Training, `N` Nations, `Shift+G` Power, `V` Government and wonders, `U` Encyclopedia, `H` Help, `Shift+S` Game (save and load), `G` grid, `Shift+N` city names, `Shift+M` sound, `Esc` closes a window. `F` fortifies a unit, `Space` gives it no orders this turn and `W` comes back to it later. Every key can be changed in the Keys window (`Shift+K`), which lists them all.

The game saves itself at the start of every turn, in the browser. The Game button saves under a name, loads, and writes a save file you can keep or move to another device.

To play on an iPad as an app: open the game in Safari, tap Share, then Add to Home Screen. It opens full screen and works with no internet. The app keeps its own saved games, apart from Safari's: move one with a save file.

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
| `npm test` | Runs the tests of the rules: nearly a thousand, in a few seconds |
| `npm run typecheck` | Checks the types |
| `npm run build` | Checks types and builds the site into `dist/` |
| `node tools/sim.ts 100 small` | Plays 100 games, the computer against itself, and prints how they went: who won and when, what was built, how every unit fared |
| `node tools/duel.ts a.json b.json 200 10 standard 4` | Plays two rival tables against each other: 200 games on 10 processor cores, standard worlds, four nations. It prints how the first did against the second; 0.500 is even |
| `node tools/install-bots.ts easy.json medium.json hard.json` | Writes three rival tables into the game as its three players, which make up the five levels |
| `npm run map:stats` | Prints what the world generator produces over many seeds |

Every push to `main` is tested, built and published to GitHub Pages by `.github/workflows/deploy.yml`. A failing test stops the publish.

## How the code is laid out

```
src/engine/   the rules: the world generator, cities, science, units and fights, diplomacy. No screen code.
  bots/       the rivals a new game has, and the tables of numbers they play by (trained.ts holds the three installed)
  ai/         the first rivals, which a game saved long ago may still have, and parts the new ones share
src/data/     tables of game content: terrain, weapons, soldiers, buildings, discoveries, wonders, governments, nations
src/render/   pixel art for land, cities and units, and the map view
src/ui/       the interface around the map, the manual and the sounds
src/worker/   the rivals' turns, worked out off the main thread
tests/        tests for the rules and the drawing math
tools/        the simulator, the matches between rivals and the trainers
players/      rival tables: those in the game now (the newest day-N-level-1, -3 and -5) and the earlier ones they were measured against
experiments/  the training runs and measurements behind PLAN.md, a folder for each day. Results, not code the game needs
```

The engine never touches the screen or the clock, and the same seed always gives the same result on every device. That is what lets saves, the simulator and the computer's nations work.

All of it is original: the rules follow the shape of the classic civilization games, and the names, the discoveries, the wonders, the nations, the art and the text are the game's own.
