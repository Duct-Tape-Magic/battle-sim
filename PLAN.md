# Battle Sim: Game Plan

*Working title. Written 3 December 2026. This is a living document: section 2 records the decisions made so far, and section 7 lists the assumptions still waiting for a yes or no.*

**Contents:** 1. The game · 2. Decisions · 3. How it plays · 4. How it is built · 5. Roadmap · 6. Risks · 7. Assumptions to confirm

**Progress** (updated 3 December 2026)

| Milestone | Status |
|---|---|
| M0 Foundations | Done. Project, tests, automatic publishing, hex math, seeded random numbers. |
| M1 The map | Built and live: world generator, pixel-art terrain, a fixed-size map view moved with a two-finger swipe, minimap, hex inspector. Reworked twice after your reviews (decisions 20 to 26). Checked at laptop and phone sizes in a desktop browser. **Still needs your try on a real iPad and phone.** |
| M2 The settled world | Built and live: cities and capitals, roads, railroads, bridges, harbors, farmland, mines, lumber camps and forts, placed by the generator and drawn in pixel art, with a Year control that steps a world from 1800 to 2000. Rivers are redrawn as winding streams. Added ahead of units at your request (decisions 27 and 28). The rules behind it are my proposals: assumptions 9 to 18 in section 7 are waiting for your yes or no. |
| M3 Skirmish | Next, once you have looked at the settled world. |

Play the current build at <https://duct-tape-magic.github.io/battle-sim/>. What the first three milestones settled along the way:

- **Terrain art is already pixel art**, drawn by code from a small palette (no image files), instead of the flat placeholder colors first planned.
- **The world is painted as one picture, not hex by hex.** Each kind of ground runs several pixels into its neighbors along a wandering line, so biomes blend instead of meeting on a ruled hex edge (about a third further since your second review). Coasts stay within a pixel or two of the edge so it is always clear what is land and what is sea. Grass, sand and water carry a texture that crosses hex edges. Hills are shaded rises in whatever ground they stand on, and mountains are craggy peaks whose lower slopes take the color of the land around them. No two hexes of high ground are drawn alike. Open country has lone trees, copses and flower meadows, and ice drifts on the polar seas.
- **Each hex is 28×32 art pixels. The view does not zoom.** It shows about 400 hexes at once (27 across on a laptop), at a whole number of screen pixels per art pixel so the art stays crisp. A bigger monitor shows the same stretch of world, larger. Phones show fewer hexes so each stays big enough to tap.
- **The map moves with a two-finger swipe, with no click.** The scroll wheel, the arrow keys, WASD and the minimap move it too, and a finger drags it on a touch screen. A mouse click only ever selects, which leaves click and right-click free for giving orders in milestone 3.
- **The world generator** makes continents with mountain chains flanked by hills, climate bands from the ice caps to the tropics, and rivers that run along hex edges to the sea. About 43% of a world is land. `npm run map:stats` prints the terrain mix, and what gets built on it by each year, over many seeds.
- **Rivers are streams, not stripes.** A river still follows hex sides, which is what makes it a line to defend, but it is drawn as one winding stream: a trickle at its spring, wider as other streams join it, opening out where it meets the sea.
- **What people built is kept apart from the land.** The land (`GameMap`) never changes. Cities, roads, railroads and improved land are a separate layer (`Development`): a picture of one year, cut from a plan that holds the world's whole history of building. In play that layer becomes part of the game state, where armies can change it.
- **Nothing natural is ever drawn over anything built.** Trees, rocks and hill shading step aside for rivers, roads, fields and buildings, so a road never vanishes into a forest.
- **A world is named by its seed**, which is kept in the page address along with the year, so a link always opens the same world.

---

## 1. The game in one paragraph

You are the president and commander-in-chief of a fictional nation, from the year 1800 to the year 2000. Your cities pay for the war effort and double as marketplaces where you buy soldiers and weapons. Instead of a science track you manage a ten-seat cabinet of officials: inventors who create weapons, generals who create tactics and lead troops, and advocates who run the home front. Every military unit is assembled from three parts (its soldiers, its weapon and its commander), and you fight computer-run rival nations turn by turn on a hexagonal map.

### Design pillars

1. **Commander-in-chief, not mayor.** Cities exist to fund and supply the army. There are no settlers, wonders or happiness sliders.
2. **Every unit is a build.** Soldiers × weapon × commander. Changing any one part changes how the unit fights.
3. **People are the tech tree.** Progress comes from who sits in your ten cabinet seats, and those people age, retire and die.
4. **Markets, not build queues.** You shop for an army. Prices move, cities specialize, and foreign weapons can be bought from arms dealers.
5. **Muskets to missiles.** Six eras of real military technology, 1800 to 2000, so the way battles work keeps changing.
6. **Runs anywhere.** A static website with no backend, built for desktop first and playable on tablets and phones.

### Originality

The pacing and readability of early-1990s turn-based strategy games are the inspiration (Civilization is the reference you named). The name, world, nations, art, text and interface of this game are all original.

---

## 2. Decisions made so far

From your original brief: hexagonal board with varied terrain; military technology of 1800–2000 only; three-part units; cities as funding and marketplaces; a ten-official roster of inventors, generals and advocates; generals lend unlimited, slightly weaker subordinates; published as a website through GitHub; desktop first, phone and iPad possible; no backend preferred.

From the twelve questions:

| # | Topic | Your choice | What it means for the game |
|---|---|---|---|
| 1 | Opponents | AI only | No backend. The code is still organized so hot-seat or online play could be added later. |
| 2 | Battles | Quick resolve on the map | Fights resolve in a second or two. Each unit carries a standing tactic you set in advance. |
| 3 | Stacking | Up to 3 units per hex | Small mixed stacks. Artillery and bombers punish bunching up. |
| 4 | Forces | Land, sea and air | Built in that order, each as its own milestone. |
| 5 | World | Fully fictional | Invented nations, flags and names on generated maps. |
| 6 | Advocates | Specialist ministers | Each holds one portfolio and gives a nation-wide bonus. |
| 7 | Tactics | Whole army, creator gets a bonus | New tactics unlock for the nation. The general who created one has mastery of it. |
| 8 | Marketplace | Full trading economy | Moving prices, city specialties, selling surplus, foreign designs from arms dealers. |
| 9 | Cities | Capture only, light upgrades | Nobody founds cities. Each has a specialty industry and a few military upgrades. |
| 10 | Officials | Careers of 20–30 years | Officials age, retire and die. Generals in the field can be killed or captured. |
| 11 | Diplomacy | Simple war and peace | Each pair of nations is at war, at peace or allied. |
| 12 | Nuclear weapons | Left out | The weapons tree ends with jets, guided missiles and precision weapons. |

From your follow-up on 3 December 2026:

| # | Topic | Your choice | What it means for the game |
|---|---|---|---|
| 13 | Game length | 800 turns, one turn every three months | A year is four turns. Careers of 20–30 years last 80–120 turns. |
| 14 | Winning | Dominant Superpower (80% of all cities) or highest score in 2000 | There is no separate capital-conquest rule. |
| 15 | Generals' tactics | Every general is always developing or improving one tactic | Tactics have levels. Progress is slow on its own and faster from winning battles. |
| 16 | Look | Retro pixel art confirmed | Unit counters show all three parts. |
| 17 | Chemical weapons | In. Biological weapons stay out. | Gas shells and protective gear join the weapons tree. |
| 18 | Stack size | Three by default, larger in special cases such as troops aboard ships | Stack capacity is a rule the game looks up, not a fixed number. |
| 19 | World size | Close to Civ 1 but about 25% larger | 84×60 hexes (5,040 tiles against Civ 1's 4,000), wrapping east-west. |

From your review of the map on 3 December 2026:

| # | Topic | Your choice | What it means for the game |
|---|---|---|---|
| 20 | Moving the map | Swipe with two fingers, no click | Click-and-drag is gone. The wheel, the keyboard and the minimap also move the map. One finger drags it on a touch screen. |
| 21 | Zoom | None. A fixed amount of the world on screen. | About 400 hexes at once, at a size picked for the screen. No zoom buttons, keys or pinch. |
| 22 | Biome edges | A small amount of blending | Neighboring grounds run a few pixels into each other. Rules still go by the hex. |
| 23 | Terrain art | More texture and character | Textured grass, hills that slope out of the ground, mountains that are not plain triangles. |
| 24 | World size | Confirmed | 84×60 stays. |

From your second review of the map on 3 December 2026:

| # | Topic | Your choice | What it means for the game |
|---|---|---|---|
| 25 | Biome blending | 30 to 40% more | Grounds run about 35% further into each other. Coasts still stay close to the hex edge. |
| 26 | Terrain art | A little further in the same direction | Lone trees and copses in open country, flower meadows, stunted pines on the tundra, drifting ice on polar seas, darker banks along rivers. |
| 27 | What comes next | Road networks, cities, rivers, railroads and land improvements, ahead of units | A new milestone 2, "The settled world". Skirmish and every milestone after it move down one. |
| 28 | Land improvements | Something similar to Civilization's, such as farmland | Farmland, mines, lumber camps and forts stand on the map and each does a job (section 3.2). Which improvements, what they give and who builds them are my proposals: assumptions 9 to 13 in section 7. |

From your look at the settled world on 3 December 2026:

| # | Topic | Your choice | What it means for the game |
|---|---|---|---|
| 29 | Roads and railroads joining up | If they can connect, they connect, the same as Civ 1 | A hex either has a road or it has not. Two neighboring hexes that both have a road are always joined, and the same for railroads, with no exceptions: where a river runs between them, the link is a bridge. A city always has a road. Nobody lays single links. |

**Deliberately not in the game:** founding cities, civilian buildings and wonders, a science slider, nuclear and biological weapons, online multiplayer.

---

## 3. How the game plays

### 3.1 A turn

You move, then each rival nation moves. At the start of your turn the game runs a fixed sequence:

1. **Money.** City funding comes in; unit upkeep and official salaries go out.
2. **Markets.** City stocks refill and prices update.
3. **Research.** Inventions and tactics advance; finished ones are announced.
4. **People.** Officials age; some retire or die; the candidate pool refreshes.
5. **Army.** Units in supply reinforce and recover morale; stationary units dig in; movement resets.

Then you act in any order (move and attack, shop in cities, manage the cabinet, pick research, talk to other nations) and press **End Turn**.

**Time scale:** one turn is three months, so a year is four turns and the full game is 800 turns. The first turn is January to March 1800 and the last is October to December 1999. Scores are compared when the calendar reaches the year 2000.

**Keeping 800 turns moving.** Most turns should take seconds. Units can be told to hold, fortify or stand guard so they stop asking for orders, "next unit" jumps straight to units that need attention, purchases and reinforcements repeat from templates, and AI turns are fast.

**What a turn might feel like: spring 1866**

1. Funding of 420 comes in; upkeep and salaries take 310.
2. Your inventor Otto Varga finishes the breech-loading rifle. It enters production as the *Varga M1866* and your gunsmith cities start stocking it.
3. Rifles are cheapest in a gunsmith town, so you buy two divisions of Regular line infantry there with the new rifle and put General Karl's subordinates in command. The price ticks up with each purchase.
4. You sell a depot full of captured muskets at the port for cash.
5. At the front, your stack of infantry, artillery and cavalry faces an entrenched enemy across a river. The preview predicts a costly assault, so you bombard first and attack second.
6. You end the turn. The rivals move, and one of them offers peace.

### 3.2 The map

- **Grid:** pointy-top hexagons stored with axial coordinates (the [Red Blob Games hex guide](https://www.redblobgames.com/grids/hexagons/) is the standard reference). East-west wraparound is built into the hex code from day one because it is painful to add later.
- **World size:** 84×60 hexes (5,040 tiles). That is about 25% more tiles than the 80×50 world of Civ 1, with roughly the same shape on screen. It holds about eight nations. A Small world of 56×40 exists for quick games and testing.
- **Generated from a seed.** The same seed and settings always produce the same map, so maps can be shared.
- **Fog of war.** Each hex is unexplored, remembered or currently visible. Hills and mountains see farther; forest and jungle hide units until you are next to them.

**How a map is generated**

1. Height from layered noise plus a continent mask gives ocean, coast, lowland, hills and mountains.
2. Temperature (from latitude and height) and moisture (from noise and distance to water) pick the land type.
3. Rivers run downhill from wet highlands to the sea along hex edges.
4. The settlement planner builds on the land: cities, capitals, industries, roads, railroads, forts and improved land, each with the year it appears (see "The settled world" below).
5. A fairness pass scores every starting position and re-rolls maps where one nation is clearly better or worse off. (Planned, with nations.)

**Terrain (starting values; the full table per movement type lives in a data file)**

| Terrain | Move cost on foot | Defense | Notes |
|---|---|---|---|
| Grassland | 1 | none | Best city income. Cavalry and armor at full effect. |
| Forest | 2 | +25% | Hides units. Slow for wheeled vehicles. |
| Jungle | 3 | +25% | Hides units. Impassable to wheeled vehicles. Wears down ordinary troops. |
| Hills | 2 | +50% | +1 sight. |
| Mountain | 3 | +100% | +2 sight. Foot troops only; mountain troops cross faster. |
| Desert | 1 | none | No reinforcement outside supply range. |
| Wetland | 3 | +10% | Impassable to wheeled vehicles, slow for everything else. |
| Tundra | 1 | none | Poor city income. |
| Snow and ice | 2 | none | Wears units down. |
| Coast (shallow water) | ships only | none | All ships. Landing zone for attacks from the sea. |
| Ocean | ships only | none | Ocean-going ships only. |

**Map features:** rivers (crossing costs extra movement; attacking across one is penalized), roads (cheap movement), railroads (fast long-distance movement between connected friendly cities once the military railway is invented), bridges (where a road or railroad crosses a river: no extra cost to cross, and the natural place for a fort), land improvements, trenches and forts (built by units), and cities.

**The settled world (built in milestone 2)**

A second pass over the finished land, the settlement planner, decides what people have built on it:

1. **Cities.** The best sites are taken one at a time: good land all around, a river, a coast. There is about one city for every 40 hexes of land people can live on, never closer than four hexes to the next, and every island with room for a town gets one. A Standard world has about 46.
2. **Capitals and regions.** About one city in six becomes a capital (eight on a Standard world), chosen to be good sites far from each other. Every city belongs to the region of its nearest capital, and the cities of a region share a style of invented name.
3. **Industry and people.** Each city takes the industry its surroundings suit (section 3.6): about a quarter of the cities each for farming, gunsmiths, foundries and shipyards, and only a port builds ships. A city starts in 1800 with 3,000 to 25,000 people (capitals have more) and grows about sevenfold by 2000, ports and river cities a little faster.
4. **Roads.** Every city is joined to the others on its landmass by the cheapest route over the land, so roads go round mountains and wetland and bridge a river only where they must. Neighboring cities get direct roads as well, which gives the network its loops. Short roads exist in 1800 and nearly all the rest are finished by 1900.
5. **Railroads.** From 1835 the better half of the cities, and every capital, get a station, and main lines join the stations along the roads, most important first. A line may run through a lesser town without stopping. Branch lines between the largest cities follow until 1940. About six in ten road hexes end up with track.
6. **Forts** stand out in the country along the roads, at passes, bridges and heights: about one for every three or four cities.
7. **Improved land.** Each city works the land within two hexes of it and improves more of that land as it grows.

Everything in the plan carries the year it appears, so one plan answers "what did this world look like in 1870?" for any year, and a later year always contains everything an earlier one did. The **Year** control on the map steps from 1800 to 2000 in quarter centuries to show it. That is a preview of a world growing in peace. A game starts from the 1800 picture, and what gets built, cut and burned after that is up to the nations.

An average Standard world (`npm run map:stats`):

| Year | Hexes with a road | Of them with a railroad | Farmland | Mines | Lumber camps | Forts | Towns | Cities | Great cities |
|---|---|---|---|---|---|---|---|---|---|
| 1800 | 149 | 0 | 106 | 35 | 27 | 6 | 38 | 8 | 0 |
| 1850 | 318 | 37 | 132 | 45 | 35 | 9 | 34 | 12 | 0 |
| 1900 | 353 | 160 | 172 | 57 | 47 | 13 | 17 | 29 | 0 |
| 1950 | 359 | 217 | 207 | 65 | 59 | 13 | 8 | 32 | 6 |
| 2000 | 359 | 217 | 237 | 72 | 71 | 13 | 3 | 34 | 9 |

**Roads and railroads (starting values, in `src/data/routes.ts`)**

| Route | From | Moving along it | Notes |
|---|---|---|---|
| Road | 1800 | Half the usual cost, a third for wheeled vehicles, whatever the land | Bridges rivers. Lets wheeled vehicles through jungle and wetland. |
| Railroad | 1830 | A tenth of the usual cost between stations you hold | Also serves as a road. Stretches supply lines. Needs the military railway. |

A route runs from the middle of one hex to the middle of the next. Laying one is harder over rough land (a road over a mountain is seven times the work of one over grassland, a railroad twelve times) and a bridge costs extra, which is why both follow the valleys.

**Routes join up by themselves (decision 29).** A hex either has a road or it has not, and two neighboring hexes that both have one are connected without anyone ordering it, exactly as in Civilization. Railroads work the same way, and a railroad hex beside a road hex is joined to it by road. Nothing keeps neighbors apart: where a river runs between them the link is a bridge, and a city always has a road, so a road that passes beside a town runs into it. Because everything side by side joins, the planner lays new routes clear of the old ones except where they meet, so the map shows a network and not a web. (In play, a road or bridge that has been wrecked stays down until engineers mend it.) The rule lives in one function (`joinRoutes` in `src/engine/map/development.ts`) that play will call whenever a road or railroad is built.

**Land improvements (starting values, in `src/data/improvements.ts`)**

| Improvement | Goes on | Needs | Gives | Built by |
|---|---|---|---|---|
| Farmland | Grassland, desert | Water next door | 2 Food to the city that works the hex | That city |
| Mine | Hills, mountain | | 2 Materials | That city |
| Lumber camp | Forest | | 1 Materials. The forest still hides units. | That city |
| Fort | Any land except mountain and wetland | | +50% defense, on top of the terrain's | Engineers |

- **Water next door** means a river along one side of the hex, a lake or the sea beside it, a city beside it, or a neighboring field that already has water. So farmland spreads out from rivers and coasts one hex at a time, the way irrigation does in Civilization, and dry plains far from any river stay empty.
- **Food** grows a city and its pool of recruits. **Materials** refill its weapon stocks faster. Neither is money. Improvements make a city a better place to raise an army, which is what cities are for in this game.
- A hex holds one improvement. A road or railroad can share the hex with it. A city's own hex holds none.
- **Who builds what.** A city improves its own land as it grows, with no orders from you, which keeps you a commander-in-chief and not a mayor. Engineers in the field lay roads and railroads and raise forts. Any unit standing on an improvement, road or railroad can wreck it, and wrecked land goes back to work only after the city repairs it. Wrecking arrives with units (milestone 3), cities improving and repairing their land with cities and money (milestone 4), and engineers with the full timeline on land (milestone 8).
- The hex inspector already shows all of this: what stands on a hex, who works it, what it gives, and what bare land could take.

### 3.3 Units: soldiers × weapon × commander

Every unit has three parts, and all three are visible on its counter.

```
3rd Rifle Division
├─ Soldiers:   Line infantry · Veteran
├─ Weapon:     Varga M1866 breech-loading rifle  (quirk: Precise)
└─ Commander:  General Karl's subordinate
Standing tactic: Field entrenchment
```

**Part 1: soldiers (type + training)**

| Soldier type | Role | Moves as | Available |
|---|---|---|---|
| Militia | Cheap city garrison | Foot | From the start |
| Line infantry | Backbone of the army | Foot | From the start |
| Light infantry | Scouts and skirmishers, good in rough terrain | Foot | From the start |
| Guards | Expensive assault troops | Foot | From the start |
| Cavalry | Scouting, pursuit, charges | Mounted | From the start |
| Gunners | Artillery crews | Set by the weapon: horse-drawn, towed or self-propelled | From the start |
| Engineers | Bridges, forts, roads and rail, sieges | Foot | From the start |
| Guerrillas | Irregulars for rough terrain and occupied land | Foot | Tactic: guerrilla warfare |
| Mountain troops | Fast and strong in hills and mountains | Foot | Tactic: mountain warfare |
| Marines | Attack from the sea without penalty | Foot | Tactic: amphibious assault |
| Motorized infantry | Keeps up with vehicles on roads | Wheeled | Invention: motor truck |
| Mechanized infantry | Keeps up with tanks anywhere | Tracked | Invention: half-track |
| Tank crews | Armored breakthrough | Tracked | Invention: landship |
| Paratroopers | Dropped behind enemy lines | Foot | Tactic: airborne operations (needs the transport plane) |
| Special forces | Raids, sabotage, scouting | Foot | Tactic: special operations |
| Sailors | Crew every ship | Ship | From the start |
| Aircrew | Crew balloons, airships and every aircraft | Aircraft | Invention: observation balloon |

| Training level | Fighting strength | How you get it |
|---|---|---|
| Conscript | ×0.8 | Any city. Cheapest. |
| Regular | ×1.0 | A city with a Barracks. |
| Veteran | ×1.2 | Battle experience, an Academy, or hired mercenaries. |
| Elite | ×1.4 | Battle experience only. |

Units earn experience in battle and are promoted. Refilling a battered veteran unit with fresh recruits waters its experience down.

**Part 2: weapon (a specific design)**

A weapon is a *design*: an invention plus the quirks of the inventor who created it. Your breech-loading rifle might be the *Varga M1866* (Precise: +10% attack) while a rival's version is cheaper but weaker. That difference is what makes foreign designs worth buying. Each soldier type can use certain weapon families: line infantry carry small arms, gunners serve artillery, tank crews drive tanks, sailors crew ships, aircrew fly aircraft. A unit can re-equip with a newer design in any city.

**Part 3: commander**

| Commander slot | What the unit gets | Limit |
|---|---|---|
| None | No bonus. The unit can still use any tactic your nation knows. | No limit |
| General in person, e.g. *General Karl* | All of Karl's battle stats, his traits, his full mastery bonus, and a command aura that helps friendly units in the same and adjacent hexes. Karl gains experience from the fighting. | One unit per general. If the unit is destroyed, Karl may be killed or captured. |
| Subordinate, e.g. *Karl's subordinate* | Roughly 72–90% of Karl's battle stats (higher when Karl has good Leadership) and half his mastery bonus. No traits, no aura. | Unlimited copies |

Changing a unit's commander or standing tactic takes effect at the start of your next turn, so you cannot swap right before each fight.

**Derived numbers.** From the three parts the game works out attack (against soft targets, hard targets, ships and aircraft), defense, range, movement, sight and upkeep. Each unit also tracks strength (0–100), morale (0–100) and experience. Stats come from formulas, not hand-written entries, so hundreds of combinations stay balanced without a giant table.

**Templates.** Any build can be saved as a template ("Rifle division, 1866 pattern") for one-click buying and for upgrading old units to the new pattern.

### 3.4 Stacks

- Up to three land units share a hex. Up to three ships share a sea hex. Aircraft are based in cities and on carriers and do not count.
- A stack can move as a group or split up.
- **Attacking:** units attack one at a time. A unit attacking out of a mixed stack gets a combined-arms bonus, and "Attack with stack" runs every attack in the best order with one click.
- **Defending:** the unit best suited to that attacker leads the defense. Stack-mates add support (artillery adds the most) and take a share of the losses.
- **Area fire:** artillery bombardment, naval guns and bombers hit every unit in the target hex. Stacks are strong against assault but costly under fire, so bunching up is a real choice.
- If the lead defender is destroyed the others hold the hex. If it retreats, the whole stack falls back together.
- **Bigger stacks in special cases.** Three is the default, not a fixed number: the limit is a rule the game looks up for each situation. Transport ships carry land units as cargo on top of the three-ship limit (how many depends on the ship design), and carriers carry aircraft. Other exceptions can be added as data when the need appears.

### 3.5 Battles (quick resolve)

1. Select a unit and target an enemy hex. A **preview** shows expected losses for both sides and the reasons ("hills +50%", "outflanked −10%", "tactic matchup +20%").
2. Confirm. The fight resolves in a second or two with a short animation.
3. A **report** shows losses, morale, retreats, captured weapons and experience gained.

**What goes into the odds**

| Factor | Effect |
|---|---|
| Weapon vs target | Each weapon has separate attack values against soft targets (men, horses, guns), hard targets (armor, forts), ships and aircraft. |
| Soldiers | Training multiplier, current strength and morale. |
| Commander | Offense when attacking, Defense when defending, Maneuver for flanking and retreats, Logistics for supply. |
| Standing tactic | Each stance has its own modifiers and matchups against other stances. |
| Terrain | The defender's terrain bonus. Attacking across a river or from the sea is penalized. |
| Digging in | Entrenchment grows each turn a unit stays put, up to a cap set by your tactics. Cities add fortress levels. |
| Support | Artillery in the same or an adjacent hex adds support fire. Mixed stacks get a combined-arms bonus. |
| Flanking | Each extra friendly-occupied hex next to the defender adds a bonus. |
| Supply | Units cut off from supply fight worse and cannot reinforce. |
| Luck | A small random swing of about ±15%. |

**Typical results (illustrative, to be tuned)**

| Attack power : defense power | What usually happens |
|---|---|
| 1 : 2 | The attack is thrown back with heavy attacker losses. |
| 1 : 1 | Both sides lose about a third. The defender usually holds. |
| 2 : 1 | The defender loses about half and often retreats. |
| 3 : 1 or better | The defender routs or is destroyed. |

**Other battle rules**

- **Morale and retreat.** A unit whose morale breaks falls back one hex. If it has nowhere to go, it surrenders.
- **Zone of control.** Moving next to an enemy land unit ends your movement, so lines hold. Cavalry, scouts and guerrillas are partly exempt.
- **Bombardment.** Artillery, ships and bombers attack from range without being hit back, unless the target can reply.
- **Loot.** The winner captures part of the loser's lost weapons. They go to the nearest depot to be issued or sold.
- **Generals at risk.** When a unit led by a general in person is destroyed, the general is killed, captured or escapes wounded.
- **Supply.** A unit is in supply if it can trace a short path to a friendly city, or to a road or railroad connected to one, without crossing enemy zones of control.

### 3.6 Cities and funding

Cities are placed when the map is generated: your home cities, rival cities and neutral **free cities**. Nobody founds new ones. You grow by capturing them. Each nation starts with a capital and two towns.

The generator already makes the cities (section 3.2): about 46 on a Standard world, eight of them capitals with a region of five or six cities around each. A capital is where a nation will start. How many of its region's cities a nation holds on the first turn (the plan above says two towns, the rest being free cities) is settled in the cities milestone.

Each city has:

- **Population**, which grows slowly in peace and drops when the city is besieged or captured. A **Town** has under 30,000 people, a **City** 30,000 or more and a **Great city** 180,000 or more. The map draws each at its size, in the building style of its region.
- **Land**: the hexes within two of the city, shared with any neighbor by distance. Its farmland gives Food, which is what makes the population and the pool of recruits grow, and its mines and lumber camps give Materials, which refill weapon stocks. Wrecking a city's land is a way to weaken it without storming it.
- **A harbor**, if it stands on the open sea. Only ports can be shipyards.
- **One or two industries**, which decide what its market makes cheaply.
- **Upgrades**, a short military list.
- **A market** (section 3.7) and your **depot** of stored weapons.
- **Unrest** for some turns after capture, which cuts its funding.

**Funding each turn** = the sum over your cities of population × tax × prosperity, plus advocate bonuses and market sales, minus unit upkeep, official salaries, purchases and upgrades. If the treasury runs dry, unpaid units lose morale and begin to desert, and officials may resign.

| Industry | Found near | Makes cheap and plentiful |
|---|---|---|
| Farming | Grassland, rivers | Recruits (a large manpower pool) and horses for cavalry and gun teams |
| Gunsmiths | Forest, hills | Small arms |
| Foundry | Hills, mountains | Artillery, later armor plate for tanks and ships |
| Shipyard | Ports only | Ships, sailors and marines |
| Motor works | Large cities after about 1900 | Trucks, armored vehicles, tanks |
| Aircraft works | Large cities after about 1910 | Aircraft |

| Upgrade | Effect |
|---|---|
| Barracks, then Academy | Regular recruits and faster reinforcement. The Academy adds Veteran recruits and better general candidates. |
| Arsenal, then Factory | Bigger weapon stocks that refill faster. The Factory adds a second industry. |
| Fortress (3 levels) | City defense bonus and protection from bombardment. |
| Exchange | A deeper market: prices move less when you trade, and the sell-back penalty shrinks. |
| Port, then Naval base | Coastal cities only. Ships, overseas arms orders, repairs. |
| Rail hub | After the military railway is invented: rail movement and longer supply lines. |
| Airfield | After aircraft are invented: a base for air units. |

### 3.7 The marketplace (full trading economy)

**Buying a unit.** Open a city's market and fill three slots:

1. **Soldiers:** a type and training level, drawn from the city's manpower pool.
2. **Weapon:** any design in the city's stock, or in your depot there.
3. **Commander:** none, a general in person, or a general's subordinate.

The unit musters in that city at the start of your next turn.

**How prices move (starting formula, to be tuned)**

```
price = base price
      × scarcity        about 0.6× when the city is overstocked, up to 2.5× when nearly sold out
      × local industry  0.8× if the city makes it, 1.3× if it has to be brought in
      × world demand    rises while nations are at war and buying heavily
      × advocate discounts
```

- Every purchase lowers the stock, so the next one costs more. The market shows the price ladder before you buy.
- Stocks and manpower drift back toward normal each turn, faster in bigger and better-equipped cities.
- Selling raises the stock and lowers the price. You are paid the buy price minus a spread of about 30%.

**What you can sell.** Weapons sitting in your depots: old gear after re-equipping, weapons from disbanded units, and weapons captured in battle or found in conquered depots.

**Depots.** Each of your cities stores weapons you own but have not issued. Buy when prices are low and equip later. A captured city's depot goes to the captor.

**Foreign designs**

- **Free cities are the arms dealers.** Their markets are open to everyone and stock designs from every nation, usually a step behind the newest, at a markup. Conquering a free city gives you its taxes but ends its dealing, which is a real trade-off.
- **Overseas orders.** From any of your ports you can order from the world market. Delivery takes a turn or two and stops if the port is blockaded. This part arrives with navies in milestone 9.
- **Captured stock.** A conquered city's market still holds its previous owner's designs.
- **Reverse engineering.** Owning samples of a foreign design cuts the research cost of the matching invention.
- **Mercenaries.** Ready-trained veteran companies occasionally appear for hire, mostly in free cities.

**Keeping it fair.** The spread and the price impact limit buy-low-sell-high loops. The automated tests include a "greedy trader" bot to prove that trading alone cannot out-earn taxes.

**Built in two steps.** Milestone 4 ships a simple fixed-price version of the three-slot builder so the rest of the game can be played. Milestone 6 swaps in the full moving-price economy.

### 3.8 The War Cabinet (your ten officials)

Ten seats, any mix of three kinds of official. Seats are the scarcest resource in the game: more inventors means better weapons sooner, more generals means better tactics and commanders, more advocates means more money, manpower and goodwill.

| Official | Job | Stats |
|---|---|---|
| Inventor | Works on one invention at a time. A finished invention becomes a weapon design carrying the inventor's name and quirks. | Ingenuity, a specialty field, one or two quirks |
| General | Always developing a new tactic or improving a known one to its next level. May also command one unit in person. Lends subordinates to any number of units. | Battle stats: Offense, Defense, Maneuver, Logistics. Staff stats: Insight, Leadership. A domain (land, sea or air) and traits. |
| Advocate | Holds one portfolio and gives a nation-wide bonus that scales with skill. | Skill, portfolio |

**Hiring and careers**

- A pool of about five candidates refreshes every few years and always includes at least one of each kind. Hiring costs a signing fee plus a salary every turn.
- Officials are hired aged roughly 30 to 50. From their mid-50s, each year brings a growing chance of retirement or death, so a typical career lasts 20 to 30 years (80 to 120 turns). The cabinet screen warns you when someone is close to leaving.
- You can dismiss an official at any time to free the seat.
- You start in 1800 with three officials, one of each kind, and enough money to hire one or two more.

**Inventors**

- Fields: small arms, artillery and missiles, vehicles and engineering, ships, aircraft, signals and sensors. Working inside their own field is faster.
- Two inventors can share a project. The second adds about 60% of their output.
- Quirks stamp onto every design an inventor creates. Examples: Precise (+10% attack), Frugal (−15% price), Rugged (−20% upkeep).
- **Pacing.** Every invention has a historical year. Researching it earlier costs more the further ahead you are, and researching it late gets cheaper. A well-run cabinet can be a decade or two ahead in a field it cares about, but nobody builds tanks in 1850.

**Generals**

- **Every general always has a tactic project.** It is either a new tactic, or the next level of one the nation already knows (for example Blitz Lv 1 to Blitz Lv 2).
- **Progress is slow in peace and fast in war.** Insight adds a small amount every turn. Each battle won adds much more: most when the general's own unit wins, less when a unit led by one of the general's subordinates wins, with a bonus when the winning unit was using the tactic being improved.
- **Levels.** Tactics run from Lv 1 to Lv 5. Each level strengthens the tactic's benefits by roughly 15%, and the whole army uses the nation's current level.
- **Mastery.** The general who developed a tactic, or who last improved it, is its master. Units the master leads in person use it one level higher than the nation's level, and the master's subordinates get half of that extra.
- **Subordinates.** Any unit can be commanded by "*[Name]*'s subordinate", with no limit and no cost. Subordinate strength is set by the general's Leadership.
- **When a general leaves.** The tactics stay with the nation. The general's subordinates keep a fading bonus for a few turns, and the game prompts you to reassign those units.
- **Promotion (later milestone).** Fill an empty seat by promoting the subordinate from your most experienced unit. The new general inherits part of the mentor's stats and mastery.
- **Why hire more than one general.** Different stat profiles, domains and traits suit different jobs (a defensive general's subordinates for garrisons, an aggressive one's for assault troops, an admiral for the fleet), and each general develops a separate tactic. If one great general still dominates, an optional "span of command" penalty for very large numbers of subordinates is available as a tuning knob. It starts switched off.

**Advocates**

| Portfolio | Nation-wide bonus |
|---|---|
| Treasury | More funding from every city |
| Recruiting | Bigger manpower pools and cheaper recruits |
| Supply | Lower upkeep, longer supply range, faster reinforcement |
| Trade | Smaller sell-back penalty, better dealer prices, bigger stocks |
| Diplomacy | Rivals more willing to accept peace and alliances; warning before a rival declares war |
| Morale | Faster morale recovery and less unrest in captured cities |
| Intelligence | See enemy unit builds and cabinets; more of the map revealed near your borders |

A second advocate with the same portfolio adds only half as much.

### 3.9 Weapons tree (what inventors create)

Six eras, six branches, about 100 inventions. No nation is expected to research all of them, which is what makes foreign designs matter. Items marked * are available in 1800. Exact prerequisites and historical years are filled in during milestone 8.

| Era | Small arms | Artillery and missiles | Vehicles and engineering | Ships | Aircraft | Signals and sensors |
|---|---|---|---|---|---|---|
| **I. Muskets** 1800–1830 | Flintlock musket*; sabre and lance*; flintlock rifle | Smoothbore field gun*; shrapnel shell; war rocket | none | Sail frigate*; ship of the line* | Observation balloon | Signal towers |
| **II. Steam** 1830–1870 | Percussion musket; rifled musket; breech-loading rifle; revolver and carbine | Rifled cannon; breech-loading steel gun; hand-cranked machine gun | Military railway; armored train | Steam frigate; ironclad; naval mine | none | Electric telegraph |
| **III. Steel** 1870–1914 | Magazine rifle; automatic machine gun | Quick-firing field gun; heavy howitzer | Barbed wire; motor truck; armored car | Torpedo boat and destroyer; cruiser; steel battleship; all-big-gun battleship; submarine | Airship; scout airplane | Field telephone; wireless telegraph |
| **IV. Engines** 1914–1945 | Light machine gun; submachine gun; semi-automatic rifle; anti-tank rocket launcher; gas mask | Trench mortar; gas shells; anti-aircraft gun; anti-tank gun; rocket artillery; self-propelled gun | Landship (first tank); light tank; medium tank; heavy tank; half-track | Aircraft carrier; fleet submarine; escort ship with sonar; landing craft | Fighter biplane; bomber; monoplane fighter; dive bomber; heavy bomber; transport plane | Tactical radio; radar |
| **V. Jets** 1945–1975 | Assault rifle; shoulder-fired anti-air missile; protective suit | Anti-tank guided missile; surface-to-air missile; tactical ballistic missile; nerve-agent shells | Main battle tank; armored personnel carrier; infantry fighting vehicle; transport helicopter; attack helicopter | Guided-missile destroyer; anti-ship missile; supercarrier; long-range attack submarine | Jet fighter; jet bomber; supersonic missile fighter | Fire-control computer; reconnaissance satellite |
| **VI. Precision** 1975–2000 | Modern infantry kit (optics, body armor, night vision) | Multiple rocket launcher; guided shell; cruise missile | Composite-armor tank | Air-defense cruiser | Multirole fighter; precision-guided bomb; reconnaissance drone; stealth aircraft | Satellite navigation; battlefield data network |

Not every invention is a weapon to issue. Engineering inventions (military railway, barbed wire) change what can be built on the map, and signals and sensors widen command auras, extend sight, and improve artillery and air support.

**Chemical weapons.** Gas shells are a special artillery ammunition. They hit every unit in the target hex, damage morale heavily and mostly ignore entrenchment, which makes them a trench-breaker. Gas masks, and later protective suits, cut the effect sharply, and vehicles and ships are barely affected. Using gas worsens every nation's opinion of you (assumed, see section 7). Biological and nuclear weapons are not in the game.

### 3.10 Tactics tree (what generals create)

About 45 tactics of three kinds: **stances** you set per unit, **doctrines** that are always on once known, and **unlocks** that add a soldier type or ability. Every tactic has levels 1 to 5 (section 3.8). Items marked * are known in 1800.

| Era | Stances (set per unit) | Doctrines (always on) | Unlocks |
|---|---|---|---|
| **I. Muskets** | Line and volley*; column assault; skirmish order; infantry square; guerrilla warfare | Corps system (better mixed stacks); grand battery (massed guns); mass conscription (bigger manpower pools) | Guerrillas (come with guerrilla warfare) |
| **II. Steam** | Open order; field entrenchment | Rail mobilization; general staff (faster tactic work); mission command (stronger subordinates); naval blockade | Mountain troops (mountain warfare) |
| **III. Steel** | Fire and movement; fortress defense | Indirect fire (artillery supports from farther away); commerce raiding; mobilization planning (cheaper, faster reinforcement) | none |
| **IV. Engines** | Trench warfare; infiltration tactics; blitz; defense in depth | Creeping barrage; combined arms; deep battle; close air support; strategic bombing; carrier strike; wolf-pack tactics; convoy escort | Marines (amphibious assault); paratroopers (airborne operations) |
| **V. Jets** | Counter-insurgency; people's war; airmobile assault | Mechanized warfare; integrated air defense | Special forces (special operations) |
| **VI. Precision** | Maneuver warfare | Air-land battle; precision strike; joint operations; network-centric warfare | none |

**Sample stances (illustrative numbers)**

| Stance | Good at | Weak at |
|---|---|---|
| Line and volley | Balanced default | Nothing in particular |
| Column assault | +25% attack | −20% defense against firearms |
| Infantry square | +50% against cavalry | −40% against artillery |
| Guerrilla warfare | In forest, jungle, hills, mountain and wetland: strikes first from ambush, may slip away instead of taking losses, ignores zones of control | −40% in open ground |
| Trench warfare | Digs in twice as fast and much deeper | −1 movement; −20% when attacking |
| Infiltration tactics | Ignores half the defender's entrenchment | Needs Regular or better troops |
| Blitz | Armored and motorized units may keep moving after winning a fight | −20% defense if counterattacked; no benefit out of supply |
| Counter-insurgency | Cancels guerrilla ambush and slip-away; lowers unrest | −10% against regular armies |

### 3.11 Rival nations and diplomacy

- **Nations.** About eight invented nations. Each has a name, flag, color, a naming flavor (so its people and cities sound like they belong together) and an AI personality: aggressor, fortress-builder, sea power, trader or technologist. You pick one or customize your own.
- **Diplomacy.** Every pair of nations is at war, at peace or allied. You can declare war, propose peace (terms: nothing, money or a city), and propose or break an alliance. Rivals decide based on relative strength, shared borders, grudges, personality and your Diplomacy advocate.
- **Free cities** stay neutral unless attacked. Attacking one worsens every nation's opinion of you.
- **The AI plays by the same rules** through the same actions the player uses. Difficulty levels change its income and prices, not its information.

**AI layers**

1. **Cabinet:** who to hire and what to research, weighted by personality.
2. **Economy:** what to buy and where it is cheapest, when to upgrade cities, when to sell surplus.
3. **Strategy:** who to fight, when to make peace, which fronts get which forces.
4. **Operations:** moving mixed stacks toward objectives along roads and rail, defending threatened cities.
5. **Tactics:** scoring each unit's possible moves, attacks and stances with the same odds preview the player sees.

AI turns run in a background worker so the screen never freezes.

### 3.12 Sea and air

Ships and aircraft use the same three-part recipe: sailors × ship design × admiral, and aircrew × aircraft design × air commander.

**Navies (milestone 9)**

- Squadrons of up to three ships, ship-to-ship combat, coastal bombardment.
- Transports and landings from the sea. Marines and landing craft remove the landing penalty.
- **Blockade:** a warship next to an enemy port cuts its overseas orders and part of its income.
- Submarines are hidden and raid trade. Carriers are floating airfields.

**Air power (milestone 10)**

- Aircraft are based at an airfield or carrier and fly one mission per turn within range: reconnaissance, air superiority, ground attack (hits every unit in a hex), strategic bombing (damages a city's stock and industry), transport and paratroop drops.
- Anti-aircraft guns, fighters and later missiles contest every mission.

### 3.13 Winning

- **Dominant Superpower:** control 80% of all cities on the map.
- **Score:** have the highest score when the calendar reaches the year 2000, after 800 turns. Score counts cities, population, army strength, inventions, tactics and battles won.
- You lose when you hold no cities, or when a rival becomes the Dominant Superpower.

### 3.14 Screens and controls

| Screen | Purpose |
|---|---|
| Map | The main view: date, treasury, income, minimap, End Turn, and a panel for the selected stack with one card per unit showing its three parts |
| City | Overview, market, depot, upgrades, garrison |
| Unit builder | The three slots, the price ladder, templates |
| War Cabinet | Ten seats, candidates, assignments, retirement warnings |
| Arsenal and Doctrine | The weapons tree and the tactics tree |
| Army list | Every unit, sortable, with bulk commander and template changes |
| World | Diplomacy, world market, ledger of income and spending |
| Battle preview and report | Odds before, results after |
| Field Manual | An in-game encyclopedia generated from the game's data tables |
| Menus | New game, load and save, settings |

**Desktop:** left-click to select, right-click to move or attack, a two-finger swipe or the mouse wheel to move the map, keyboard shortcuts for next unit, fortify and end turn. There is no zoom and no click-and-drag, so a click is never mistaken for a drag.

**Touch:** tap to select, tap a destination to see the path, tap again to confirm; drag to move the map; long-press for the information a mouse hover would show. Nothing in the game depends on hovering. Buttons are at least 44 pixels. Phones use bottom sheets and full-screen dialogs in landscape; tablets and desktops use side panels.

---

## 4. How it will be built

### 4.1 Tools

| Need | Choice | Why |
|---|---|---|
| Language | TypeScript, strict mode | Catches rule bugs early, which matters with this much game data. |
| Build tool | Vite | Fast, and it outputs a plain static site. |
| Map drawing | HTML Canvas 2D | Plenty for a turn-based hex map, with fewer mobile quirks than WebGL. |
| Menus and panels | React | The game has many dense screens (market, cabinet, trees). |
| Screen state | Zustand, a tiny store | Bridges game snapshots to the screens. |
| Saves | IndexedDB (through idb-keyval) plus file export and import | No backend needed. |
| Tests | Vitest now, Playwright later | Rule tests and browser smoke tests. |
| Hosting | GitHub Pages through GitHub Actions | Free static hosting straight from the repository. |

Node 24, npm 11, git and the GitHub CLI are already installed on this Mac, so nothing needs installing to start.

### 4.2 Architecture

```
┌────────────────────────────────────────────────────────────┐
│ Screens (React): HUD, city, market, cabinet, trees, menus  │  read snapshots, send actions
├────────────────────────────────────────────────────────────┤
│ Map view (Canvas): camera, tiles, units, fog, animations   │  read snapshots, play events
│ Input: mouse, keyboard, touch gestures                     │  turn gestures into actions
├────────────────────────────────────────────────────────────┤
│ Engine (pure TypeScript, knows nothing about the screen)   │
│ state + action → new state + events                        │
│ hex · map · units · combat · market · cabinet · diplomacy  │
│ AI (runs in a background worker)                           │
├────────────────────────────────────────────────────────────┤
│ Data tables: terrain, soldiers, weapons, tactics, nations  │
└────────────────────────────────────────────────────────────┘
```

Four rules hold this together:

1. **The engine is self-contained and repeatable.** It never touches the page, the clock or `Math.random`. All luck comes from a seeded random-number generator stored in the save, so the same save plus the same actions always gives the same result. That makes bugs reproducible and replays possible.
2. **Everything is an action.** `MoveUnit`, `Attack`, `BuyUnit`, `SellWeapons`, `HireOfficial`, `SetStance`, `EndTurn` and so on. The player's clicks and the AI's decisions go through the same checked actions. This is also what makes hot-seat or online play addable later: the same actions would simply travel somewhere else.
3. **The engine reports events.** `UnitMoved`, `BattleResolved`, `CityCaptured`, `InventionCompleted`. The map animates them and the log lists them.
4. **Content is data.** Adding a weapon, tactic, terrain or nation means adding a row to a table, not writing new code. You can tune numbers yourself without touching the rules.

### 4.3 Folder layout

```
battle-sim/
├─ index.html
├─ package.json
├─ vite.config.ts
├─ PLAN.md
├─ .github/workflows/deploy.yml     build, test and publish on every push to main
├─ public/                          icons, art, sound
├─ src/
│  ├─ engine/                       the rules: no screen code allowed in here
│  │  ├─ hex/                       coordinates, neighbors, distance, paths
│  │  ├─ map/                       terrain, generator, fog of war
│  │  ├─ units/                     three-part builds, derived stats, movement, stacks
│  │  ├─ combat/                    odds preview, resolution, stance matchups
│  │  ├─ cities/                    funding, upgrades, markets, depots
│  │  ├─ cabinet/                   officials, candidates, research, subordinates
│  │  ├─ diplomacy/
│  │  ├─ ai/                        cabinet, economy, strategy, operations, tactics
│  │  └─ core/                      state, actions, events, turn sequence, random numbers, saves
│  ├─ data/                         terrain, soldiers, inventions, tactics, industries, nations, names
│  ├─ render/                       terrain art, map drawing, camera, mouse and touch on the map, animations
│  ├─ ui/                           React screens and panels, keyboard shortcuts
│  ├─ worker/                       background worker that runs AI turns
│  └─ main.tsx
├─ tests/                           rule tests and replay tests
└─ tools/                           headless simulator and balance reports
```

### 4.4 Core data shapes

Sketches, not final code. They show how the three-part unit and the cabinet are stored.

```ts
type Unit = {
  id: UnitId
  owner: NationId
  hex: Hex
  soldiers: { type: SoldierTypeId; training: 0 | 1 | 2 | 3; experience: number }
  weapon: DesignId                                  // a specific design, e.g. the Varga M1866 rifle
  commander:
    | { kind: 'none' }
    | { kind: 'general'; official: OfficialId }     // General Karl in person
    | { kind: 'subordinate'; of: OfficialId }       // one of Karl's subordinates
  stance: TacticId                                  // standing tactic
  strength: number                                  // 0 to 100
  morale: number                                    // 0 to 100
  entrenchment: number
  movesLeft: number
}

type Design = {
  id: DesignId
  invention: InventionId                            // e.g. breech-loading rifle
  inventor: OfficialId | null                       // null for the designs every nation starts with
  nation: NationId
  year: number
  quirks: QuirkId[]
}

type Official = {
  id: OfficialId
  name: string
  bornYear: number
  salary: number
  role:
    | { kind: 'inventor'; ingenuity: number; field: FieldId; quirks: QuirkId[]; project?: InventionId }
    | { kind: 'general'; offense: number; defense: number; maneuver: number; logistics: number
        insight: number; leadership: number; domain: 'land' | 'sea' | 'air'
        mastered: TacticId[]; project?: TacticId; leading?: UnitId }
    | { kind: 'advocate'; portfolio: PortfolioId; skill: number }
}

type City = {
  id: CityId
  name: string
  hex: Hex
  owner: NationId | 'free'
  population: number
  industries: IndustryId[]
  upgrades: Record<UpgradeId, number>               // level of each upgrade
  manpower: number                                  // recruits available now
  stock: Record<DesignId, number>                   // weapons for sale
  depot: Record<DesignId, number>                   // weapons the owner has stored here
  unrest: number
}
```

What is built on the map is stored per hex, beside the land and apart from it (this one is real code, from `src/engine/map/development.ts`):

```ts
interface Development {
  year: number
  cities: City[]                                    // name, hex, capital, region, population, size, industry, harbor
  cityAt: Int16Array                                // the city on each hex, or -1
  workedBy: Int16Array                              // the city that works each hex, or -1
  roads: Uint8Array                                 // bit d set: a road leaves the hex toward neighbor d
  rails: Uint8Array                                 // the same for railroads; a railroad is always also a road
  improvements: Uint8Array                          // farmland, mine, lumber camp or fort
}
```

### 4.5 Map drawing and controls

- Canvas 2D, sharp on high-density screens. Terrain is painted once into a single cached picture of the whole world, so moving the map only copies a window of it. The view has one fixed scale per screen (`src/render/viewScale.ts`). The map redraws when something changes instead of running a constant loop, which saves phone batteries.
- Draw order: terrain, rivers and roads, borders, cities, units (with a stack badge), fog, selection and path overlays, battle effects.
- **The world picture is painted in layers:** the ground and its blending, shores, rivers, roads and railroads with their bridges and harbors, cities, improvements, and last the trees, rocks and high ground, which leave every built pixel alone. City names are drawn as text over the picture and can be switched off. Painting a whole Standard world takes about a third of a second, which is fine when the year changes but too slow to repeat for every wrecked bridge, so play will repaint only the hexes that changed (milestone 3).
- Pointer Events cover mouse, touch and pen, and wheel events (which is what a two-finger trackpad swipe sends) move the map. The browser's own pinch-zoom and pull-to-refresh are switched off over the map.
- **Art.** Terrain is original pixel art with a small retro palette, drawn by code since milestone 1: `src/render/groundArt.ts` holds the grounds, their colors and how they blend, `featureArt.ts` the trees, hills and mountains, and `mapImage.ts` paints the world from them. Since milestone 2, `routeArt.ts` draws rivers, roads, railroads, bridges and harbors, and `settlementArt.ts` draws cities, fields, mines, lumber camps and forts. Cities grow outward from a heart that never moves, in one of six building styles by region, with works and smoking chimneys from the 1850s and tall blocks in great cities from the 1920s. Units and portraits start as simple placeholders and get their final art, along with a polish pass on the rest, in milestone 11. Unit counters are assembled from layered parts (nation color, weapon icon, training chevrons, commander star), so there is no need to draw a picture for every soldier-weapon-commander combination. Any outside art or sound must be original or CC0, and is listed in a credits file.
- **Targets.** Smooth panning on a mid-range laptop and an iPad. AI turns under about three seconds on a Standard map.

### 4.6 Saving without a backend

- **Autosave** at the start of every turn, keeping the last few, plus named manual saves. Stored in the browser's IndexedDB.
- **Export and import** a save as a file. This is the real safety net and also the way to move a game between devices.
- Every save carries a version number, and old saves are upgraded when rules change.
- The game asks the browser for persistent storage (`navigator.storage.persist()`).
- **A known browser limit:** Safari can delete a site's stored data when the site has not been visited for seven days of browser use. Web apps added to the home screen appear to be exempt, but Apple does not guarantee it ([WebKit storage policy](https://webkit.org/?p=14403), [web.dev storage guide](https://web.dev/articles/storage-for-the-web)). The game will remind iPhone and iPad players to add it to the home screen and to export saves they care about. Milestone 11 makes the game installable and playable offline.

### 4.7 Testing and balance

- **Rule tests** for the engine: hex math, pathfinding, combat, prices, the turn sequence.
- **Replay test:** a recorded list of actions must always produce the identical end state.
- **Data checks:** every weapon has a price, every prerequisite exists, nothing in the trees is unreachable.
- **Headless simulator** (`npm run sim`): the AI plays itself hundreds of times with no screen and prints a balance report covering win rates by nation, personality and cabinet mix; when inventions arrive compared with history; price stability; the greedy-trader check; and game length. This is the main balancing tool and it starts in milestone 3.
- **Browser smoke test** (later): start a game and play ten turns at desktop and phone sizes.
- **Your playtest** at the end of every milestone.

### 4.8 Publishing on GitHub Pages

1. Create a **public** GitHub repository. Pages on the free plan needs the repository to be public, so the source code will be visible to anyone ([GitHub plans](https://docs.github.com/en/get-started/learning-about-github/githubs-plans)).
2. A GitHub Actions workflow runs on every push to `main`: install, test, build, publish.
3. The game appears at `https://<your-username>.github.io/<repo-name>/`. Vite's `base` setting is set to match. A custom domain can be added later.
4. Limits are far above what this game needs: published sites up to 1 GB and a soft limit of 100 GB of traffic a month ([GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)).
5. Pages is not meant for running a commercial service. If the game is ever sold, the same build can move to any other static host.

### 4.9 If a backend is ever wanted

Nothing in this plan needs one. Supabase would only be worth adding for cloud saves across devices, a shared high-score table, or turn-by-turn online play. Its free plan allows two projects with 500 MB of database each and pauses projects after about a week of low activity ([Supabase pricing](https://supabase.com/pricing), [project pausing](https://supabase.com/kb/faqs/platform/free-project-pausing)), which is one more reason to stay backend-free. Because the engine is plain TypeScript driven by actions, the same code could check moves on a server later.

---

## 5. Roadmap

| # | Milestone | What gets built | Done when | Size |
|---|---|---|---|---|
| M0 | Foundations | Repository; Vite + TypeScript + React project; tests; automatic publishing to GitHub Pages; hex math library; seeded random numbers | The live URL shows a hex grid you can move around on a laptop and a phone | S |
| M1 | The map | Terrain data, map generator, canvas drawing with camera and minimap, hex inspector, placeholder art | The 84×60 world generates from a seed and scrolls smoothly on a laptop and an iPad | M |
| M2 | The settled world | Settlement planner (cities, capitals, industries, roads, railroads, forts, improved land, each with its year); rules and data for improvements and routes; rivers as streams; pixel art for cities, routes, bridges, harbors and improvements; Year control, city names, a fuller hex inspector | A generated world shows cities joined by roads and railroads and ringed by worked land, and steps from 1800 to 2000 | M |
| M3 | Skirmish | Three-part units, stacks, movement and pathfinding along roads and across rivers, zones of control, quick-resolve combat with preview and report, morale and retreat, digging in, bombardment, wrecking roads, bridges and improvements, fog of war, a simple AI, the first headless simulator | You can win or lose a two-sided skirmish against the AI with mouse or touch. **Fun check: combat gets adjusted here before anything is built on it.** | L |
| M4 | Cities and money | Who owns the cities already on the map (yours, rival, free), capture, funding and upkeep, Food and Materials from worked land, cities improving and repairing their land as they grow, city screen, fixed-price unit builder and templates, first upgrades, reinforcement, Dominant Superpower victory, saving and loading | The full loop works: earn, buy, fight, capture, earn more. A game survives closing the browser. | M |
| M5 | The War Cabinet | Ten seats, candidates, hiring, salaries, aging; inventors and designs with quirks; generals, tactics, stances and mastery; the commander slot with subordinates; advocates; content for eras I and II | Over a 60-turn game your cabinet choices visibly change your army, and officials come and go | L |
| M6 | Trading economy | Stocks and manpower pools, moving prices, industries, selling, depots, battle loot, free-city arms dealers, foreign designs, reverse engineering, mercenaries, the Exchange upgrade | Prices respond to buying, selling and war, and the greedy-trader test passes | L |
| M7 | Rival nations | Full AI (cabinet, economy, strategy, operations, tactics), personalities, difficulty levels, diplomacy, the roster of nations and custom nation, new-game setup, AI in a background worker | The AI gives an active player a real fight on Normal, and 100 simulated AI-vs-AI games finish cleanly | XL |
| M8 | The full timeline on land | Eras III to VI on land: every soldier type, weapon and tactic; engineers who lay roads, railroads and forts; rail movement and supply; research pacing; tactic levels; standing orders and other tools that keep an 800-turn game moving; score victory; news ticker; Field Manual; tutorial | A complete 1800–2000 land campaign plays from start to finish, with inventions arriving near their historical dates in simulation | XL |
| M9 | Navies | Ships, admirals, naval combat, transports and landings, blockades, submarines, overseas orders, naval tactics, AI naval play, island maps | Sea power matters: blockades hurt and invasions by sea work, for you and for the AI | L |
| M10 | Air power | Airfields, mission-based aircraft, anti-air, carriers, air tactics, AI air play | Air power matters from about 1915 on, and stacks fear bombers | L |
| M11 | Polish and 1.0 | Final pixel art and portraits, animation, sound and music, phone layouts, accessibility, performance, offline install, balance pass, credits | Version 1.0 is live | L |

Sizes are relative to each other, not time estimates. The first playable build arrives at M3, and M8 is a complete game on land.

**Rules for the roadmap**

1. Every milestone ends with a playable build on the live site.
2. Each new system is taught to the AI in the same milestone, so the game is always playable from start to finish.
3. New content goes into data tables, not code.
4. You playtest each milestone and we adjust before moving on.

**Later, if wanted:** hot-seat play, fixed scenarios and a map editor, general promotions, deeper diplomacy, cloud saves, high scores, online play.

---

## 6. Risks

| Risk | Why it matters | How the plan handles it |
|---|---|---|
| Scope | 200 years × land, sea and air × three-part units is a lot of game. | Strict milestone order, land finished before ships, every milestone playable, content as data. |
| AI quality | With AI-only play, the AI is the game. | AI from milestone 3, taught every new system as it arrives, same actions as the player, the simulator, personalities, difficulty through handicaps. |
| Balance | Soldier types × weapons × commanders × stances multiply fast. | Stats derived by formula, generated matchup tables, the simulator. |
| Market exploits | A moving-price economy invites money loops and runaway prices. | Spread, price impact, price floors and ceilings, the greedy-trader test. |
| One general does everything | Unlimited subordinates could make a second general pointless. | Leadership-scaled subordinates, stat profiles, domains, mastery, auras, and the optional span-of-command knob. |
| Dense screens on phones | Markets and trees are a lot for a small screen. | Touch rules from day one, bottom sheets, phone layouts checked every milestone. Desktop and tablet stay the main targets. |
| Lost saves | Browsers, especially Safari on iPhone and iPad, can clear stored data. | Export and import, persistent-storage request, home-screen install. |
| Late-game drag | 800 turns is a long game, and large armies make turns slow. | Standing orders so quiet units stay quiet, templates and bulk actions, "attack with stack", fast AI turns, and the Dominant Superpower victory to end decided games early. |
| Art workload | Six eras of terrain, units and portraits. | Placeholder art first, counters assembled from parts, a small palette. |
| A busy map | Fields, roads, towns and forts all compete with the units that will stand on them. | Built things are drawn small and low; unit counters will sit on top with their own outline; city names can be switched off; the fun check in milestone 3 includes reading a crowded front line. |
| Generated worlds that play badly | The planner, not a designer, decides where roads, forts and farmland go. | Every rule is a number in one data table (`SETTLEMENT` in `src/data/cities.ts`), `npm run map:stats` reports what it builds over many seeds, and the fairness pass will score starting positions. |

---

## 7. Assumptions to confirm

Choices made without asking. Each is easy to change now and harder later.

Settled on 3 December 2026 and moved to section 2: game length, win conditions, how generals develop tactics, the look, chemical weapons, stack exceptions and world size.

| # | Assumption | Alternative |
|---|---|---|
| 1 | Subordinates get roughly 72–90% of their general's battle stats, depending on Leadership | A flat figure such as 80% |
| 2 | Tactics have five levels, each about 15% stronger | More or fewer levels, bigger or smaller steps |
| 3 | Dominant Superpower triggers the moment a nation holds 80% of all cities | Require holding them for several turns |
| 4 | Using chemical weapons worsens every nation's opinion of you | No diplomatic cost |
| 5 | Stack exceptions start with transport ships and carriers | Also larger garrisons in fortress cities |
| 6 | The four turns of a year are only a calendar, with no seasonal weather | Winter and mud affecting movement and supply |
| 7 | You pick from about eight preset fictional nations or customize your own | Presets only |
| 8 | "Battle Sim" is only a working title | Your choice of name |

Added with the settled world (milestone 2). You asked for land improvements like Civilization's and for cities, roads, railroads and rivers; these are the choices I made to get there.

| # | Assumption | Alternative |
|---|---|---|
| 9 | Cities improve their own land as they grow, with no orders from you. Engineers lay roads and railroads and raise forts. Any unit can wreck what it stands on. | You buy each improvement from the city screen, or Civilization-style worker units that you move and put to work |
| 10 | Four improvements: Farmland, Mine, Lumber camp and Fort | More kinds, such as oil wells after 1900, fishing harbors or plantations in the jungle |
| 11 | Improvements give Food (growth and recruits) and Materials (weapon stocks), not money | They add straight to a city's funding |
| 12 | Farmland needs water next door and spreads from rivers and coasts one hex at a time | Farmland anywhere on grassland |
| 13 | A fort adds 50% to defense on top of the terrain, and stands on a hex with no other improvement | Forts stack with farmland or mines; a different bonus |
| 14 | A game starts with the 1800 picture: small towns, the short roads, no railroads. The Year control is only a preview of peaceful growth. | Start later or more built up; drop the Year control once play begins |
| 15 | About 46 cities on a Standard world, eight of them capitals, at least four hexes apart | More and smaller, or fewer and larger |
| 16 | A city works the land within two hexes | One hex (tighter, more bare country) or three |
| 17 | Railroads are main lines: stations for the better half of the cities and every capital, about six in ten road hexes | Rail to every town by 1950 |
| 18 | Rivers stay on hex sides (lines to defend and bridge) and are drawn as natural streams | Rivers running through the middle of hexes |
