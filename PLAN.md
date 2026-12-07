# Battle Sim: Game Plan

*Working title. Written 3 December 2026. This is a living document: section 2 records the decisions made so far, and section 7 lists the assumptions still waiting for a yes or no.*

**Change of course (5 December 2026):** the game is to become a full civilization game played over 600 turns. The plan for that is section 0. Sections 1 to 7 describe the game as it is built today.

**Contents:** 0. The new course · 1. The game · 2. Decisions · 3. How it plays · 4. How it is built · 5. Roadmap · 6. Risks · 7. Assumptions to confirm

**Progress** (updated 4 December 2026)

| Milestone | Status |
|---|---|
| M0 Foundations | Done. Project, tests, automatic publishing, hex math, seeded random numbers. |
| M1 The map | Built and live: world generator, pixel-art terrain, a fixed-size map view moved with a two-finger swipe, minimap, hex inspector. Reworked twice after your reviews (decisions 20 to 26). Checked at laptop and phone sizes in a desktop browser. **Still needs your try on a real iPad and phone.** |
| M2 The settled world | Built and live: cities and capitals, roads, railroads, bridges, harbors, farmland, mines, lumber camps and forts, placed by the generator and drawn in pixel art, with a Year control that stepped a world from 1800 to 2000 (replaced by the game's date in milestone 4: decision 67). Rivers are redrawn as winding streams. Added ahead of units at your request (decisions 27 and 28). The rules behind it are my proposals: assumptions 9 to 18 in section 7 are waiting for your yes or no. |
| M3 Skirmish | Under way, in four steps (decision 48). **Step 1, Move, is built:** two armies of seven units stand at the two capitals the shortest march apart; a click selects a unit, a green ring turns round its hex, and a click on a hex it may reach sends it there; stacks of three; End Turn. **Step 2, Fight, is built** (decisions 49 to 51): a click on an enemy beside the selected unit attacks at once; one roll, and the loser is destroyed; the land, a fort, a river and digging in help the defender; a stack caught in the open falls with its defender; zones of control; a short animation and a battle report. **Step 3, Opponent, is built** (decisions 52 to 55): the map starts black and your units uncover it; enemy units show only while one of yours can see them; after End Turn the enemy army moves and attacks, hunting yours while two units guard its capital; the side that loses its last unit loses, and a card says who won and offers the same world again. **Step 4, the rest, is built** (decisions 56 to 59): a selected unit standing on an improvement, a railroad or a road gets a Wreck button, which wrecks one thing and uses up its Movement for the turn; vehicles count their turns away from home, though no vehicle is in the skirmish yet; and `npm run sim` plays the computer against itself and prints a balance report. **The fun check has begun** (decisions 60 and 61): the first report showed the computer never finishing a game against itself, so every weapon's Attack was raised by half and the enemy now attacks on a sliding chance. Two games in three now reach a winner (section 4.7). The unit art, with a picture for every soldier type and all 47 weapons, is under **Units** in the top bar (decision 46). |
| M4 Cities and money | **Built**, in five steps (decisions 62 and 66). **1, owning and capturing cities** (decisions 63 to 65): you and one rival each start with only your capital, every other city is free, and a unit that walks into a city with no enemy in it takes it. **2, money and buying units** (decisions 68 and 69): your cities pay tax each turn and every unit costs 6; you buy units in a city, with money, and they muster there at the start of your next turn; units come in four training levels and are promoted by winning fights. **3, citizens, land, unrest and buildings:** each citizen works a hex of the city's land for Food, a full store makes a new citizen, a city can be Calm, Restless or in Revolt, and nine buildings can be bought. **4, Settlers:** they build roads, farmland, mines, lumber camps and forts by order or on auto, and found new cities. **5, saving and the 80% victory:** the game saves itself every turn in your browser and carries on when you come back, saves can be named and written to a file, and the nation that holds four cities in five wins as the Dominant Superpower. The Year control is gone: the top bar shows the date, which moves on three months a turn (decision 67). The enemy plays by all of it (decision 70). What I decided without asking is in assumptions 57 to 78. **Not built from the roadmap's line for this milestone:** saved purchase templates (there is an "Again" button that repeats your last purchase), vehicles for sale, and a commander slot, which waits for generals (milestone 5). **Added since:** only the part of the map picture that changed is painted again (section 4.5), and the enemy wrecks the land of a city it stands beside (decision 59, assumption 79). |
| M5 The War Cabinet | **Built** (decisions 71 to 74). **Cabinet** in the top bar opens your ten seats: you start with an inventor, a general and an advocate, five candidates wait, and new ones come every three years. Hiring costs a fee and then a salary each turn, both higher for abler people; officials retire from their mid-fifties. **Inventors** work on the four weapons of the second era (rifled musket, breech-loading rifle, carbine and revolver, rifled cannon); a finished weapon carries its inventor's quirk and goes on sale in your cities, and a unit standing in a city of yours can be re-armed with it. **Generals** gain a level for every 60 experience and develop their tactic for good at level 5; five tactics work now. Every unit has a **commander slot**, picked in the shop and changed on the unit's card. **Advocates** raise tax, cut the price of soldiers, cut upkeep, or settle captured cities sooner. The enemy runs a cabinet of its own by the same rules. What I decided without asking is in assumptions 81 to 100. **Not built from the roadmap's line:** nothing; the military railway stays with milestone 8, where the roadmap puts railroads laid by Settlers. |
| M6 Trading economy | **Built** (decisions 75 to 78). Every city has a **market**: a few of each weapon, more of what its industry makes, and a price that depends only on how many are left (its price with four or more, double for the last). Its Materials make new ones. Every unit takes one of the city's **recruits**, who come back slowly. Each city keeps your **depot**: weapons bought ahead, handed in when a unit is re-armed or disbanded, or **taken from the loser of a fight** half the time; they arm units for nothing, or sell back to the market for 70% of what it would then ask. A weapon taken from the enemy **halves the work** of inventing it. **Mercenaries** offer themselves about one year in four. Four buildings are for sale now (Sawmill and forge, Arsenal, Factory, Exchange) and the **Trade** advocate has work. The enemy trades by the same rules. **Left out, by your decision 78:** free cities as arms dealers; you buy and sell only inside your own nation. What I decided without asking is in assumptions 101 to 118. |
| M7 Rival nations | **Built, as one big build** (decisions 79 to 82). **New game** (the World button in the top bar) lets you play one of eight invented nations or name your own, choose one to seven rivals, and pick one of five difficulty levels. Each rival has a ruler and one of four personalities: Aggressor, Fortress-builder, Trader or Technologist. **War and peace work as in Civilization:** you are at war with a nation until you meet it; on meeting, its ruler offers peace, names a price for it, or wants war; at peace neither side may attack the other, walk into its cities or wreck its land, and either may declare war again. There are no alliances. **Nations** in the top bar (key R) lists the nations you have met with their strength, and a button to declare war or ask for peace. The rivals make war and peace with one another by the same rules. Their turn is worked out by a **background worker**, so the page never freezes. **Diplomacy** advocates have work now. What I decided without asking is in assumptions 119 to 146. **Not built from the roadmap's line:** the Sea power personality, which waits for navies; alliances and peace terms other than money (decision 80); and a computer that splits its army between fronts or rushes units to a threatened city: its hunters still go for the nearest enemy or city, and its personality decides how many units stay behind in each city. **Needs your play:** whether Captain, the even level, is a real fight. In my check a player who did nothing was left with one city while two rivals held 14 each after 33 turns; on Marshal, a player who refused the tribute and did nothing was destroyed on turn 26. |

Play the current build at <https://duct-tape-magic.github.io/battle-sim/>. What the first three milestones settled along the way:

- **Terrain art is already pixel art**, drawn by code from a small palette (no image files), instead of the flat placeholder colors first planned.
- **The world is painted as one picture, not hex by hex.** Each kind of ground runs several pixels into its neighbors along a wandering line, so biomes blend instead of meeting on a ruled hex edge (about a third further since your second review). Coasts stay within a pixel or two of the edge so it is always clear what is land and what is sea. Grass, sand and water carry a texture that crosses hex edges. Hills are shaded rises in whatever ground they stand on, and mountains are craggy peaks whose lower slopes take the color of the land around them. No two hexes of high ground are drawn alike. Open country has lone trees, copses and flower meadows, and ice drifts on the polar seas.
- **Each hex is 28×32 art pixels. The view does not zoom.** It shows about 400 hexes at once (27 across on a laptop), at a whole number of screen pixels per art pixel so the art stays crisp. A bigger monitor shows the same stretch of world, larger. Phones show fewer hexes so each stays big enough to tap.
- **The map moves with a two-finger swipe, with no click.** The scroll wheel, the arrow keys, WASD and the minimap move it too, and a finger drags it on a touch screen. A mouse click only ever selects, which leaves click and right-click free for giving orders in milestone 3.
- **The world generator** makes continents with mountain chains flanked by hills, climate bands from the ice caps to the tropics, and rivers that run along hex edges to the sea. About 43% of a world is land. `npm run map:stats` prints the terrain mix, and what gets built on it by each year, over many seeds.
- **Rivers are streams, not stripes.** A river still follows hex sides, which is what makes it a line to defend, but it is drawn as one winding stream: a trickle at its spring, wider as other streams join it, opening out where it meets the sea.
- **What people built is kept apart from the land.** The land (`GameMap`) never changes. Cities, roads, railroads and improved land are a separate layer (`Development`): a picture of one year, cut from a plan that holds the world's whole history of building. In play that layer becomes part of the game state, where armies can change it.
- **Nothing natural is ever drawn over anything built.** Trees, rocks and hill shading step aside for rivers, roads, fields and buildings, so a road never vanishes into a forest.
- **A world is named by its seed**, which is kept in the page address with its size, so a link always opens the same world. (The year was part of the address until the date replaced the Year control: decision 67.)

---

## 0. The new course: a civilization game in 600 turns

*Written 5 December 2026. This is the plan for changing the game. What is built so far is listed in section 0.6. Sections 1 to 7 below describe the game of 1800 that this replaces; where they differ from section 0, section 0 holds.*

You asked for the game to change from a battle simulator that starts in 1800 into a full civilization game, in which you run every side of a nation from its first settlers to the present day. The model is Civilization (1991): its rules for cities, science and trade. The fights stay as they are.

### 0.1 What you decided

| # | Topic | Decision |
|---|---|---|
| 84 | The game | A full civilization game from the first settlers to today, in place of a battle simulator from 1800 |
| 85 | Time | 600 turns, numbered 1 to 600. No years, seasons or dates anywhere |
| 86 | Science | A tree of discoveries paid for by science from Trade, as Civ 1. It replaces the inventors |
| 87 | The tree | It runs down to clubs, spears, bows, swords and chariots, and up through ships and aircraft to today. No nuclear weapons |
| 88 | Weapons | Slightly fewer than now, though the tree is far longer |
| 89 | Units | Still a soldier type and a weapon, with shorter lists. Fights are unchanged |
| 90 | Cities | Civ 1 production: one build order at a time, filled by Production from the land, and money can finish it early. The weapon markets, stocks, depots, recruits and mercenaries go |
| 91 | City screen | A pop-up when you open a city, in place of the sidebar panel |
| 92 | The cabinet | Generals only. Science replaces the inventors and buildings replace the advocates |
| 93 | The start | Every nation starts with one Settlers unit on empty land. No free cities |
| 94 | Peaceful systems | Governments, wonders (our own list) and caravans and envoys are in. Barbarians and tribal villages are not |
| 95 | Winning | As now: four cities in five at any time, or the highest score when turn 600 ends |
| 96 | Rollout | In stages, each published to the live site when it plays from turn 1 to the end |
| 97 | Difficulty, after 1.0 | The five levels are to be five different computer players, each better than the last, in place of five sets of bonuses. Your win on turn 188 is the measure of the easiest. *(Changes decision 82. Built and published: section 0.6, "After 1.0: the five levels".)* |
| 98 | Better rivals | They are to be trained by tournament: the numbers they decide by are tried against each other in the simulator, and the winners kept. The obvious gaps in how they play are closed first (section 0.6, "After 1.0") |
| 99 | Smarter rivals | They are to mass before an assault, choose which city to go for, and react to a threat, so that a decoy can draw them off. Six stages, each a switch in the playbook and each measured against the Marshal before the next: the threat picture, the target, massing, reacting, falling back, retraining. They react only to what they see or lately saw. *(Stages 1 to 4 built and published, and used by no level: section 0.6.)* |
| 100 | Soldier types, after 1.0 | Four that fight, in place of ten: Defenders, Attackers, Rangers and Operators. Operators run every machine (vehicles, ships, aircraft) and carry nothing else; the other three carry anything held in the hand, ride any horse and serve any gun. No unit is ever "not trained on" its weapon. Defenders have Defense +50%, Attackers Attack +50%, Operators nothing, Rangers 1 more Movement and Attack +100% from hills and +200% from a mountain. This changes decision 89 |
| 101 | Training, after 1.0 | The generals, their tactics, the staff window, hiring fees and salaries are gone. In their place is one switch: the type of soldier the nation trains now. Every unit of that type rises a level after 10 turns of training, Conscript to Regular to Veteran to Elite, for nothing. A level is also raised by winning 2 fights, attacking or defending. This changes decision 92 |
| 102 | Automatic Settlers, after 1.0 | When the land of the city they tend is done they go on to the nearest other city with land left, and come off auto only when there is none |
| 103 | The land, after 1.0 | Civ 1's land system, with our own names: every kind of land gives a fixed Food, Production and Trade; some hexes hold a special resource that gives much more; about half the grassland gives 1 Production; Settlers lay farmland, dig mines, clear forest, jungle and wetland, and plant forest; a chiefdom gets 1 less from any hex that gives 3 or more of something |
| 104 | Rivers, after 1.0 | Rivers run through the middle of hexes. A river makes its hex better land: 1 more Trade, and water for farmland on it and beside it. It does nothing to units, movement or battle. Bridges, the cost of crossing and the defender's bonus across a river are gone |
| 105 | Unrest, after 1.0 | Big empires are restless. Each government rules so many cities in peace; past that, one more citizen in every city is unhappy, and another for every 4 cities more. The first 4 citizens of a city are still content. Pollution: not now |
| 106 | The city screen, after 1.0 | A full screen laid out as Civ 1's is, in our own look: the citizens across the top, what the city makes on the left with its people and its store of Food, the land in the middle, what it builds and its buildings on the right |
| 107 | Rangers' price, after 1.0 | The men of a unit of Rangers cost 30 Production, three times what Defenders and Attackers cost. Asked for after a win on turn 87 with Rangers: at the same price they were the better tool for attack |
| 108 | Unit upkeep, after 1.0 | A unit beyond those its cities keep for nothing costs 2 money a turn, in place of 1. The units a city keeps for nothing stay as they were, by government |
| 109 | Settlers' Food, after 1.0 | Settlers eat 2 Food a turn from the city that built them. As in Civ 1, when that city's store of Food runs out the Settlers are lost before any citizen starves |
| 110 | Fortify, after 1.0 | As in Civ 1: fortifying is an order, not something that happens to a unit that stands still. A fortified unit stays where it is until it gets another order, the game does not come to it for orders, and once it has stood a whole turn it defends at +50%. A unit that only stands still gets nothing. This changes decision 48's digging in and assumption 19 |
| 111 | Going from unit to unit, after 1.0 | As in Civ 1: the game goes to each unit that is not fortified, at work or on auto, and the player gives it an order: a move, Fortify, No orders this turn, or Wait |
| 112 | Keys, after 1.0 | Everything a unit can be told has a key, movement and the Settlers' orders included, and the player can change any key |
| 113 | Clicking a city, after 1.0 | One click takes a unit from the city. A double click opens the city's screen |
| 114 | How units are drawn, after 1.0 | A unit's picture does not fill its hex: the edge of the hex shows the land, as in Civ 1. A fortified unit in the open is drawn greyed. Units fortified in a city are inside it and are not drawn over it |
| 115 | Who the rivals keep where, after 1.0 | A rival holds its cities with Defenders, fortified, and sends Attackers out to fight. Rangers go out to fight too, and it raises them only once in a while. Some Defenders may go out with the field army, as a small part of it (about one in ten at most): training starts at none and finds the share. Defenders and Attackers need not carry the same weapon |
| 116 | A little tactics for the rivals, after 1.0 | Three light behaviours, to be dropped if a round of training shows they hurt: a city that sees enemies near keeps a slightly larger guard and one that sees none a slightly smaller; units on the move would sooner not stack, except in a city; Settlers move away from where the fighting is |
| 117 | How the rivals are trained again, after 1.0 | One night, about 8.5 hours, on its own: rounds of two hours with a check and changes between them. It starts from Attackers with lances and then rifles, and may turn to another path if the first check shows that is not working |
| 118 | The pace of the game, after 1.0 | Games are to end nearer the middle: on small worlds with four nations half of them by about turn 250, not 140. Early defence is stronger: spears and pikes defend better and pikes come with an early discovery. The discoveries are spread out a lot: a rival reaches about three quarters of them by turn 600 (a person will go quicker), so that new weapons still arrive between turn 450 and the end |
| 119 | Who takes a city, after 1.0 | Any land unit that walks into a city of a nation it is at war with, with nobody in it, takes it: Settlers, Caravans and Envoys too. This changes the 1.0 rule that a unit with no Attack walks in and takes nothing. A ship or an aircraft must still have an Attack |
| 120 | A click on a ship at sea, after 1.0 | It takes the ship first, always, whatever is aboard and whoever has Movement left. A second click on the same hex goes on to the units aboard, one by one |

These change earlier decisions: no science slider and no wonders (the "deliberately not in the game" list), markets instead of build queues (pillar 4), people as the tech tree (pillar 3), the 1800 to 2000 calendar (decisions 14, 67 and 83), and the trading economy of milestone 6.

### 0.2 What stays, what changes, what goes

| Stays as it is | Changes | Goes |
|---|---|---|
| The hex map, terrain, rivers and the world generator's land | The calendar becomes a turn count | Years, seasons and dates |
| Stacks, movement, zones of control | A city's yield becomes Food, Production and Trade | Free cities |
| Fights: one Attack against one Defense, win or die, with a report | Buying at once becomes a build order | The cities, roads, railroads, farmland and forts the generator places |
| Digging in, training levels, the turns-away-from-home count | The sidebar city panel becomes a pop-up | City industries (gunsmiths, foundries, shipyards) |
| Fog of war | One tax rate becomes a three-way split: tax, science, luxury | Weapon markets, moving prices, stocks, depots, loot, recruits |
| Settlers founding cities and improving land | The list of buildings is redone, each unlocked by a discovery | Mercenaries and the Exchange |
| War and peace, the Civ 1 way | The weapon list is cut and extended down to clubs | Inventors, designs and quirks |
| Personalities, five difficulty levels, the roster of nations, New game | The cabinet becomes a small staff of generals | Advocates |
| The rivals' turn in a background worker | The score counts discoveries and wonders | Saved games from the 1800 game |
| Saves in the browser, the simulator, the publish run | The computer's nations learn all of the above | |

### 0.3 The new rules in outline

Each part is settled in detail in the stage that builds it. Where I chose something you did not state, it is an assumption (148 to 163, section 7).

**Time.** The top bar shows "Turn 37 of 600". The game ends when turn 600 ends, and a message warns you 50 turns and 10 turns ahead. Everything now counted in years is counted in turns.

**The start.** Each nation has one Settlers unit, placed on good land well apart from the others. The first city it founds is the capital. City names come from the nation's own list.

**A city.**

- Each citizen works one hex within two of the city, as now. A hex yields **Food**, **Production** and **Trade**, by its terrain and what Settlers have built on it. Rivers, coasts and roads give Trade.
- **Food** feeds the citizens (2 each). What is left fills the food box, and a full box adds a citizen.
- **Production** fills the build order: a unit, a building or a wonder. You can pay money to finish it this turn.
- **Trade** is split by one setting for the whole nation, in steps of 10%, into **tax** (money), **science** and **luxury**.
- **Mood.** Each citizen is happy, content or unhappy, as in Civ 1. Bigger cities have more unhappy citizens. Luxury, some buildings and units inside the walls calm them. A city with more unhappy than happy citizens is in disorder and makes nothing. This replaces today's Unrest number.
- **Specialists.** A citizen taken off the land becomes an entertainer, a tax collector or a scientist.
- **Buildings** are built once per city, cost Production, and cost a little money each turn to keep. About 20, such as barracks, granary, temple, marketplace, library, city walls, courthouse, aqueduct, harbor, university, bank, factory.

**The city pop-up.** Clicking a city of yours opens one window over the map, laid out like Civ 1's city screen:

- the land around the city, where you click a hex to put a citizen on it or take one off;
- the row of citizens, with their moods and specialists;
- Food, Production and Trade, each with what comes in, what goes out and what is left;
- the build order, with Change and Buy;
- the buildings it has;
- the units standing in it.

Arrows step to your next and previous city, and Esc closes it. The sidebar keeps only the hex inspector.

**Science.** Every city's science adds up each turn toward one discovery you have chosen. Each discovery needs one or two earlier ones and costs more than the last. A discovery unlocks weapons, soldier types, buildings, wonders, governments or things Settlers can build. The tree is our own, drawn from real history: about 60 discoveries in six ages, paced so that a nation of average size reaches the end near turn 600.

| Age | What fights in it |
|---|---|
| 1. Stone and bronze | Clubs, spears, bows, chariots, galleys |
| 2. Iron | Swords, horsemen, catapults |
| 3. Castles | Pikes, crossbows, lancers, trebuchets, sailing ships |
| 4. Gunpowder | Muskets, cannon, sabres, frigates |
| 5. Steam and steel | Rifles, machine guns, field guns, ironclads, battleships |
| 6. Engines and flight | Tanks, aircraft, submarines, carriers, jets, missiles |

**Units.** A unit is still a soldier type with a weapon, and a general may lead it. A city builds it for the Production cost of the two together. An old unit is re-armed in a city for money.

- **Soldier types** stay close to today's: Militia, Infantry, Assault troops, Guards, Scouts, Raiders, Cavalry, Gunners, Sailors, Aircrew, and the unarmed Settlers, Caravan and Envoy. Some come with a discovery instead of from the start.
- **Weapons**, about 38 where there are 42 now (the 42 cover only 1800 to today):

| Carried by | Weapons, oldest first |
|---|---|
| Foot soldiers | Club, spear, bow, sword, pike, crossbow, musket, rifle, machine gun, assault rifle |
| Cavalry | Chariot, horse and javelin, lance, sabre and pistol, armored car, tank, modern tank |
| Gunners | Catapult, trebuchet, cannon, field gun, howitzer, anti-aircraft gun, rocket launcher |
| Sailors | Galley, sailing ship, frigate, ironclad, destroyer, battleship, submarine, carrier, and a transport in each age |
| Aircrew | Biplane, fighter, bomber, jet fighter, jet bomber |

**Generals.** The War Cabinet becomes a general staff. You hire generals from candidates for money and a salary, as now. They lead units, gain levels by winning, and develop tactics. A general serves a number of turns and then retires.

**Governments.** You start under the simplest one and discover about four more. Each changes what the land yields, how much war upsets your people, and what units cost to keep. Changing government costs a few turns of disorder.

**Wonders.** About 18, three for each age, each built once in the whole world and each with one strong effect. The names and effects are our own.

**Caravans and envoys.** A caravan adds its Production to a wonder, or opens a trade route between two cities that adds Trade to both. An envoy opens an embassy (you see that nation's figures in the Nations screen), steals a discovery, or stirs a rival city into disorder.

**War and peace** stay as built in milestone 7.

**Winning** stays as decided. The score keeps its form: discoveries take the place of inventions, and wonders are added.

### 0.4 The stages

Each stage ends with a game that plays from turn 1 to turn 600 on the live site, with the computer's nations taught everything in it and 100 simulated games finishing cleanly. They replace milestones 8 to 11 of the old roadmap (section 5).

| # | Stage | What gets built | What you can play when it is live | Size |
|---|---|---|---|---|
| C1 ✓ | The new frame | Turn 1 to 600 in place of dates. Every nation starts with one Settlers unit on empty land; free cities and the pre-built world are removed. The city pop-up replaces the sidebar panel | Today's game (muskets, markets, cabinet) on an empty world with the new start, the turn count and the pop-up | M |
| C2 ✓ | Civ 1 cities and science | Food, Production and Trade from the land; build orders and buying them out; the tax, science and luxury split; happy and unhappy citizens and specialists; the new buildings. Science and the choosing of a discovery, with today's land weapons arranged as a first short tree. Markets, industries, inventors and advocates are removed. The staff of generals | A Civ 1 economy from turn 1, still with muskets to tanks only | XL |
| C3 ✓ | The ancient world | The tree extended down to clubs and up in six ages; the weapon list cut to about 38; things Settlers build unlocked by discoveries; the pace of science set for 600 turns; pixel art for every new land unit | The whole game on land, clubs to tanks | L |
| C4 ✓ | Ships | Galleys to carriers, transports and landings, harbors, fights at sea and against the shore, the computer's navies | Sea power in every age | L |
| C5 ✓ | The peaceful side | Governments, wonders, caravans and trade routes, envoys and embassies | Every Civ 1 system you chose | L |
| C6 ✓ | Aircraft and the modern end | Aircraft, anti-aircraft guns, jets and missiles, railroads | The full tree | L |
| C7 ✓ | Polish and 1.0 | Final art, sound, phone layouts, a manual and tutorial, balance | Version 1.0 | L |

The order can change. Ships come before the peaceful side because you named them first. C5 could move ahead of C4 if you would sooner have governments and wonders.

### 0.5 What to know before starting

- **Stage C2 is the big one.** It replaces the whole economy at once, because production, markets and science cannot be half-changed and still play.
- **Between C2 and C3 the game starts on turn 1 with muskets.** That is the cost of publishing in stages.
- **Saved games stop loading at C1.** A save from the 1800 game cannot be carried over.
- **The economy must be rebalanced from nothing.** Your 849-turn game ended with over two million in the treasury, so today's figures do not hold over a long game.
- **The simulator gets three times slower.** It plays 200 turns a game now and will play 600.
- **There is a lot of new art:** every ancient weapon, every ship and every aircraft needs a sprite.
- **Originality.** Civ 1 is the model for the rules. The tree, the wonders, the nations, the names, the art and the text stay our own (section 1, Originality).
- **The name.** "Battle Sim" was always a working title (assumption 8) and fits the new game less well. It is yours to change at any stage.

### 0.6 What is built

You asked for all seven stages in one pass, each published when it plays (5 December 2026).

**C1, the new frame (built).**

- **Time.** The top bar reads "Turn 1 of 600". The game ends when turn 600 ends, with a warning 50 and 10 turns ahead. No date is shown anywhere. (Officials still have an age; they go with the cabinet in C2.)
- **The start.** The world has nothing built on it. Each nation has one Settlers unit and 300 in money, and nobody in its cabinet: candidates wait to be hired. The places are chosen for good city land, at least 6 hexes apart and usually far more; the first nations share the biggest landmass, so they can march to one another.
- **The capital.** The first city a nation founds is its capital (★) and its home. A nation's cities are named in its own style and roofed alike.
- **The rivals** found their capital on their first turn.
- **Winning.** A nation is not the Dominant Superpower while another nation still in the game has yet to found its first city. Without this, the first city founded would win the game.
- **The city window.** Clicking a city of yours opens it: land and citizens on the left, figures and buildings in the middle, units, recruiting and the market on the right. Arrows and the arrow keys step through your cities; Esc closes it. Founding a city opens its window. The sidebar keeps a short summary with an "Open the city" button.
- **Saves.** A save from the 1800 game is turned away with a message; the save version is 5.
- The simulator plays the new start to turn 600.

**C2, Civ 1 cities and science (built).**

- **The land.** Every hex gives Food, Production and Trade. Grassland gives 2 Food and 1 Production, forest 1 and 2, hills 1 and 1, water 1 Food and 2 Trade. Farmland adds 1 Food, a mine 2 Production, a lumber camp 1 Production. A river adds 1 Trade, and so does a road on grassland or desert. The city's own hex is worked for nothing and gives 2 Trade of its own. Cities now work water.
- **A city.** Each citizen eats 2 Food. What is left fills the store: 10 for each citizen the city would then have, and a full store adds one. A city needs a Waterworks to grow past 10. A new city has 1 citizen.
- **Build orders.** A city builds one thing at a time with its Production: a unit (its soldiers' cost plus its weapon's) or a building. A unit is built again and again until you change the order. After a building the city waits for a new order and stores its Production. Changing the order keeps what is stored. **Buy** finishes the order for money: 3 for each Production missing on a unit, 2 on a building, double if nothing has gone in yet. It is ready next turn. Settlers need a city of 2 and take a citizen.
- **Trade** is split by three rates for the whole nation, in steps of 10: tax, science and Luxury. They start at 50, 50 and 0.
- **Mood.** The first 4 citizens on the land are content and the rest unhappy. Every 2 Luxury makes a content citizen happy, or an unhappy one content. A Temple calms 2, a Theater 3, a Stadium 4, and each armed unit in the city one, up to 3. With more unhappy than happy citizens the city is in disorder: no Production and no Trade, though it still eats. This replaces Unrest.
- **Specialists.** A citizen taken off the land entertains (2 Luxury), collects tax (2) or studies (2 science). A city on Auto places its own citizens and takes enough off the land to stay in order.
- **Buildings**, 14 of them: Barracks, Academy, Granary, Waterworks, Temple, Theater, Stadium, Market hall, Exchange, Library, University, Workshop, Factory, Fortress. Each costs Production once and 1 to 3 money a turn.
- **Money.** Tax comes in; building upkeep, unit upkeep and generals' salaries go out. Each city keeps 2 units for nothing and every unit beyond costs 1 a turn. With the treasury empty the newest unit deserts; with no unit left, the general hired last resigns.
- **Science.** Your cities' science adds up toward one discovery you choose (the Science window, key L). The first discovery made in play costs 30, the second 60, and so on. The tree has 66 discoveries in six ages. Until C3 a nation starts knowing the first three ages and gunpowder, cannon and light horse, so the game still opens with muskets.
- **Weapons and soldiers.** 34 weapons where there were 42, each waiting on a discovery. Soldier types cost Production and some wait on a discovery too. A unit standing in a city of yours can be re-armed for 2 money for each point of the new weapon's cost. Ships and aircraft are out of the game until C4 and C6.
- **Generals.** The cabinet is a general staff of 4 seats. A general costs 20 for each level to hire and 1 a turn for each. Inventors and advocates are gone; so are weapon markets, stocks, depots, recruits, mercenaries, loot and unit quirks.
- **The rivals** set their rates by personality, pick discoveries oldest first, give every city an order each turn, buy what is cheapest to finish, hire generals they can pay, and re-arm old units. They build nothing they cannot keep.
- **The screens.** The top bar has the three rates and what you are working toward. The city window shows the land with each hex's yield, the citizens by mood, the order with Buy, and the list of what to build.
- **Saves.** The save version is 6; a C1 save is turned away.
- **Differences from the outline above.** Two units a city are kept for nothing (the outline said every unit is paid for). The city's own hex gives 2 Trade, or a new city would have no science at all. A city with no order stores its Production instead of losing it. Settlers on auto also lay roads where a road brings Trade.
- **The simulator.** 100 games of four nations on small worlds all ran to an end: 92 were won by holding four cities in five, on turn 272 on average, and 8 went to turn 600. A nation still in play at the end held 22 cities and 118 citizens, took 112 in tax and paid 96 in upkeep, and had made 22 of the 32 discoveries left to it. No city was in disorder when sampled, and 0.3 units a game deserted. Two things to balance later: the nation that moves first won 49 games in 100 and the fourth 8, and more than half the rivals' cities had no order at any moment (they stop building when they cannot pay for more).

**C3, the ancient world (built).**

- **The start.** A nation knows nothing on turn 1. It can raise Militia with clubs and Settlers, and its Settlers can lay roads. Everything else waits on a discovery.
- **The weapons of the first three ages**, eleven of them, each with its own picture:

| Carried by | Weapon | Attack | Defense | Movement | Cost | Comes with |
|---|---|---|---|---|---|---|
| Foot soldiers | Club | 1 | 1 | 2 | 5 | the start |
| | Spear | 1 | 3 | 2 | 8 | Bronze working |
| | Bow | 2 | 1 | 2 | 8 | Bowmaking |
| | Sword | 3 | 2 | 2 | 12 | Iron working |
| | Pike | 2 | 6 | 2 | 16 | Drill |
| | Crossbow | 4 | 3 | 2 | 20 | The crossbow |
| Cavalry | Chariot | 4 | 1 | 3 | 18 | The wheel |
| | Horse and javelin | 3 | 2 | 4 | 18 | Horse riding |
| | Lance | 6 | 3 | 4 | 24 | The stirrup |
| Gunners | Catapult | 6 | 1 | 1 | 26 | Mathematics |
| | Trebuchet | 9 | 1 | 1 | 34 | Siegecraft |

  The musket (6, 4, 2) follows with Gunpowder. The chariot runs on wheels, so jungle stops it and forest slows it. With these the list is 45 weapons: 24 on land, 11 ships and 10 aircraft. (The outline said about 38; the ships and aircraft are thinned in C4 and C6.)
- **Soldier types by discovery.** Scouts come with Herding, Cavalry with The wheel, Infantry with Drill, Gunners with Mathematics, Guards with Feudal levy, Assault troops with Standing army. Raiders still wait on the Ambush tactic.
- **What Settlers build.** Roads from the start; farmland with Farming, lumber camps with Bronze working, mines with Mining, forts with Masonry.
- **Dress.** Soldiers with a weapon from before gunpowder wear a tunic, bare legs and a bronze helmet or their own hair. Each soldier type now has four kinds of dress.
- **The pace of science.** *(Changed after 1.0, decision 118: the cost now goes by the square, 2 for a nation's first discovery, 8 for its second, 200 for its tenth, 5,000 for its fiftieth. See section 0.6.)* As 1.0 had it: the first discovery costs 14 and each one after 14 more. A capital alone makes its first discovery in about 15 turns. In the simulator the leading nations reach the end of the tree around turn 520.
- **The rivals** pick the oldest discovery open to them, so they take the ages in order, and arm each unit with the best weapon they know for its job.
- **Saves.** The save version is 7: the weapon list was renumbered.
- **The simulator.** 100 games of four nations on small worlds all ran to an end: 91 were won by holding four cities in five, on turn 248 on average, and 9 went to turn 600. The first fight came on turn 23. Farming was discovered on turn 19 on average, Iron working on 121, Gunpowder on 264, Flight on 454 and Computers, the last, on 512 by the 12 nations that got there. A nation still in play at the end had made 31 of the 66 discoveries. The nation that moves first won 39 games and the fourth 10.


**C4, ships (built).**

- **The ships.** Eight are in the game. Sailors crew them, and Sailors come with Oars and rafts.

| Ship | Attack | Defense | Movement | Cost | Carries | Comes with | |
|---|---|---|---|---|---|---|---|
| Galley | 1 | 1 | 3 | 20 | 2 | Oars and rafts | Keeps to coastal water |
| Sailing ship | 2 | 2 | 4 | 30 | 3 | Sail and rudder | |
| Frigate | 6 | 4 | 6 | 45 | 0 | Naval gunnery | |
| Transport | 0 | 4 | 6 | 50 | 4 | The steam engine | |
| Ironclad | 18 | 14 | 4 | 80 | 0 | Ironclads | |
| Destroyer | 15 | 8 | 8 | 60 | 0 | Steel hulls | Attack doubled against a submarine |
| Battleship | 45 | 28 | 6 | 200 | 0 | Steel hulls | |
| Submarine | 30 | 4 | 5 | 60 | 0 | Submarines | Attacks ships only. Seen only from the next hex |

  The aircraft carrier waits for the aircraft in C6. The ship of the line, the cruiser, the missile destroyer and the attack submarine are gone, so the list is 43 weapons: 24 on land, 9 ships and 10 aircraft.
- **Building one.** Only Sailors crew a ship, and Sailors crew nothing else. A ship is built in a city that stands beside water, and re-armed there as a newer ship.
- **Sailing.** A water hex costs a ship 1 Movement. A galley cannot enter Ocean. A ship may put in at a city of its own nation beside the water, and at no other land. Three ships share a hex, counted apart from the three land units there. Ships hold no zone of control and mind none, do not dig in, and need no supply.
- **Carrying.** A land unit steps onto a water hex where a ship of its nation has room. That takes all the Movement it had left. (On the map this is the move onto your own units: right-click, or press and hold.) When the ship sails it takes the units with it, as many as it carries. They step off onto land beside the ship with their own Movement. A loaded ship may put in at its city only if the city has room for those aboard. A vehicle aboard still counts its turns away from home.
- **Fights.** A ship attacks a ship beside it, or the land units on a shore hex beside it, and stays where it is whoever wins. At sea only ships defend, and when the defender is sunk everything on its hex goes down with it, the soldiers aboard included. A ship in port is defended like anything else in the city. Land units cannot attack from aboard a ship and cannot attack a ship at sea. Soldiers left on the water with no ship to carry them are lost.
- **The Harbor.** A new building, with The compass: 60 Production, 1 money a turn, and 1 Food more from every water hex the city works. Only in a city beside water. That makes 15 buildings.
- **Admirals.** An admiral now comes forward among the candidates for the staff. An admiral leads ships and nothing else (Attack and Defense +5% a level), and the other generals lead no ships.
- **The rivals at sea.**
  - They build ships only in a city on water of 30 hexes or more, and only once they hold two cities.
  - Warships (ships that carry nobody): one for every two such cities, three at most, and one more while at war. A warship attacks an enemy beside it as their land units do, makes for the nearest enemy ship or shore unit it sees, lies off the nearest enemy city on the coast when it sees none, and stays in port at peace.
  - One ferry (a ship that carries soldiers) while there is a nation they have not met or one they are at war with and cannot march to. With nobody to carry, it sails to the coast of a nation they have not met, so that nations over the sea come to know each other. When every city they could take lies over the sea, their field units gather at a port, board the ferry, are landed on the shore nearest such a city, and go on from there.
  - They build Harbors, and hire an admiral once they have two ships.
- **Left out for now.** The rivals do not send Settlers over the sea, and still make no war on a nation they cannot march to: they carry an army over only when such a war is made on them. A unit cannot go aboard inside a city: the ship waits on the water beside it.
- **Saves.** The save version is 8: the weapons were renumbered again, and a city knows whether it stands beside water.
- **The simulator.** 100 games of four nations on small worlds all ran to an end: 87 were won by holding four cities in five, on turn 258 on average, and 13 went to turn 600. Ships began 31 fights a game. Frigates, ironclads and battleships did most of it: a frigate won 52% of its attacks, an ironclad 65%, a battleship 78%, and nine ships in ten that were built were lost. A nation still in play ended with 0.7 ships. Hardly any soldiers went aboard, because the rivals share one landmass in most small worlds and make war only where they can march. Oars and rafts was discovered on turn 95 on average and Sail and rudder on turn 223. The nation that moves first won 35 games, the second 30, the third 13 and the fourth 9.

**C5, the peaceful side (built).**

- **Governments.** Every nation starts as a chiefdom. Four more come with discoveries. Open them from the button in the top bar that names your government (or press V).

| Government | Comes with | Units a city keeps for nothing | Most for any one rate | |
|---|---|---|---|---|
| Chiefdom | the start | 2 | 60% | |
| Kingdom | Kingship | 3 | 70% | |
| Republic | The republic | 1 | 80% | +1 Trade from every worked hex that gives Trade. At war, 1 more citizen is unhappy in every city. Units in a city calm nobody |
| Democracy | Parliament | 0 | 100% | +1 Trade as the republic. At war, 2 more citizens are unhappy in every city. Units in a city calm nobody. Envoys cannot stir up its cities |
| Party state | The party state | 3 | 80% | Each unit in a city calms 2 unhappy citizens |

  Changing government takes a revolution: for 2 turns the nation is ruled as a chiefdom and makes no science, and then the new government begins. Rates above the new government's limit are brought down to it.
- **Wonders.** Eighteen, three to an age, our own list. A city builds one as it builds anything else, one city of a nation at a time. The first nation to finish a wonder has it; every other city working on it stops and keeps its Production. Whoever holds the city holds the wonder. Buying one costs 4 money for each Production still needed. Each is worth 20 to the score.

| Wonder | Comes with | Cost | What it does |
|---|---|---|---|
| The Standing Stones | Burial rites | 120 | 1 more content citizen in every city of yours |
| The Great Storehouse | Masonry | 120 | Every city of yours keeps half its Food when it grows |
| The Pilots' Tower | Oars and rafts | 100 | +1 Trade from every water hex its city works |
| The Royal Road | Engineering | 180 | +2 Trade in every city of yours |
| The Pillar of Laws | Written law | 180 | +2 money a turn from every city of yours |
| The Iron Gate | Iron working | 180 | Units in your cities defend 25% better |
| The House of Scholars | Scholarship | 260 | +50% science in its city |
| The Merchants' Hall | Guilds | 260 | +50% tax in its city |
| The Great Hospice | Medicine | 260 | 3 more content citizens in its city |
| The Grand Arsenal | Cannon founding | 340 | Units built in any city of yours are Regulars |
| The Printing House | Printing | 340 | +2 science in every city of yours |
| The Assembly Hall | Parliament | 340 | A war makes none of your citizens unhappy |
| The Great Ironworks | Steel | 440 | +50% Production in its city |
| The Great Exhibition | The factory system | 440 | +2 Production in every city of yours |
| The Grand Power Station | Electricity | 440 | 1 more content citizen in every city of yours |
| The Research Institute | Electronics | 560 | +100% science in its city |
| Broadcasting House | Radio | 560 | +3 Trade in every city of yours |
| The Proving Ground | Combined arms | 560 | Your land units attack 10% better |

- **Caravans.** A new unit with Trade: 50 Production, no weapon, Attack 0, Defense 1, Movement 2. In or beside a city it does one of two things and is used up.
  - **Help build a wonder:** in a city of yours that is building one, it adds 50 Production.
  - **Open a trade route** between the city that built it and this one: a city of yours, or of a nation you are at peace with, at least 6 hexes away. Both cities get 2 Trade a turn from a route at home and 3 from a route abroad, and nothing while the two nations are at war. A city holds 3 routes.
- **Envoys.** A new unit with Writing: 30 Production, no weapon, Movement 2. Beside a city of another nation it does one of three things and is used up.
  - **Open an embassy.** The Nations screen then shows that nation's government, money, discoveries, wonders and wars.
  - **Steal a discovery.** 60 chances in 100; otherwise the envoy is caught. It takes one discovery, picked at random, that they have and you could study now.
  - **Stir up the city** for 15 money a citizen: it is in disorder for 3 turns. Not a capital, and not a city of a democracy.
- **A nation that cannot pay** (changed from C2). It now loses only what it is paying for. First its newest unit beyond the ones its cities keep for nothing; with none, the general hired last; with none, the building that costs most to keep, which falls into ruin. Before, the newest unit deserted even when it cost nothing, which saved nothing. This was my choice, made when the lower limits on tax left chiefdoms short of money.
- **The rivals' peaceful side.**
  - **Government.** They take Kingdom when they know it. A warlike nation goes on to the Party state. The others change to the Republic when it would bring in at least a tenth more tax and science after paying for their units. They never go back. None chose Democracy in the simulated games: with every unit paid for it never came out ahead.
  - **Money.** They set tax only as high as their government allows, order a unit only when they can pay for it (counting 25 money in hand as one unit's keep), and disband what they need least when the treasury would run out.
  - **Wonders.** Their city with the most Production builds the cheapest wonder they know, and stays with it. Up to two caravans at a time carry Production to it from other cities, or open a trade route between two of their own cities when no wonder is in hand.
  - **Envoys.** One at a time, sent to the nearest city of a nation ahead of them in discoveries, to steal one.
- **Left out for now.** An envoy's work has no cost in diplomacy, and you are not told when a rival steals from you. The rivals' envoys only steal: they open no embassies and stir up no cities. Their trade routes join only their own cities. They hoard money (2,346 in hand at the end, on average). These go to C7.
- **Saves.** The save version is 9: a nation has a government, a city has trade routes, and the world keeps its wonders and embassies.
- **The simulator.** 100 games of four nations on small worlds all ran to an end: 90 were won by holding four cities in five, on turn 229 on average, and 10 went to turn 600. 9 of the 18 wonders were built a game: The Standing Stones in 87 games, The Proving Ground in 27. 38 caravans and 1.8 envoys were built a game, 12 trade routes stood at the end, and envoys stole 0.7 discoveries. Of the nations still in play at the end, 72 were chiefdoms, 78 kingdoms, 58 republics, 25 party states and none a democracy, after 2.8 revolutions a game. 0.3 units a game deserted. Cities with nothing to build fell from 77% to 49%. The nation that moves first won 49 games, the second 17, the third 14 and the fourth 10: the first seat's lead grew, and it is the first thing to put right in C7.

**C6, aircraft and the modern end (built).**

- **The aircraft.** Five are in the game. Aircrew fly them and nothing else, and Aircrew come with Flight.

| Aircraft | Attack | Defense | Flies | Cost | Comes with | |
|---|---|---|---|---|---|---|
| Biplane | 9 | 6 | 5 hexes | 40 | Flight | Fighter |
| Fighter | 21 | 14 | 6 | 70 | All-metal aircraft | Fighter |
| Bomber | 45 | 6 | 8 | 110 | All-metal aircraft | |
| Jet fighter | 36 | 24 | 8 | 120 | The jet engine | Fighter |
| Jet bomber | 66 | 10 | 12 | 170 | The jet engine | |

  The dive bomber, the heavy bomber, the attack helicopter, the multirole fighter and the stealth bomber are gone, so the list is 38 weapons, as the outline said: 24 on land, 9 ships and 5 aircraft.
- **Bases.** An aircraft does not move over the map. It stands in a city of yours, or on an aircraft carrier at sea, three to a base, counted apart from the land units and ships there. Old decision 45 holds: no Airfield building is needed.
- **Flying.** Once a turn an aircraft flies as far as the number of hexes in the table and does one of three things.
  - **Attacks** a hex where you can see an enemy. It is the same fight as any other: one roll, win or die. Win or lose it is back at its base afterwards, unless it was shot down.
  - **Bombs a city** of a nation you are at war with (the buttons on the aircraft's card). The fight is against the city's best defender. A win takes one citizen from the city and leaves the defender alive; a city with nobody defending it is always hit. A city with one citizen is gone from the map (old decision 42): its wonders are lost, its trade routes are cut, and the ships and aircraft in it are lost. A nation that loses its last city this way is out of the game.
  - **Lands** at another base in range that has room (the bases are ringed in green; right-click one, or press and hold).
- **Against aircraft.**
  - An **anti-aircraft gun** (All-metal aircraft; Attack 6, Defense 8, cost 50) has its Defense tripled against an aircraft.
  - A **fighter** has its Attack doubled against an aircraft that defends, and its Defense doubled against an aircraft that attacks.
  - **Interception.** When an aircraft attacks a hex or bombs a city, a fighter of the defending nation based within its own range of that hex may be the defender. If it defends better than anything on the hex, the fight is between the two aircraft and nothing on the ground is touched.
  - An aircraft that defends gets nothing from the land, a fort, a Fortress or digging in. Aircraft hold no zone of control and mind none.
- **The aircraft carrier** (Naval aviation; Attack 3, Defense 30, Movement 7, cost 180) is a base for three aircraft at sea. They go where it goes. It puts in at a city only if the city has room for them. If it is sunk they are lost with it.
- **Railroads.** With The railroad, Settlers lay a railroad over a road in 4 turns. It must start from a city or from a railroad on the next hex. A railroad hex costs a tenth of a Movement point to move along, and a hex that gives any Production gives 1 more. Wrecking takes the railroad first and leaves the road. Settlers on auto lay railroads where one brings Production.
- **Air marshals** now come forward among the candidates for the staff.
- **Missiles.** The rocket launcher, in the game since C3 with Rocketry, is the missile of this game. There is no separate missile against aircraft: the anti-aircraft gun and the fighter do that work. With the aircraft thinned, Computers brings nothing of its own. Both were my choices, to keep the list short.
- **Two rules put right.**
  - The howitzer's card has said since C3 that the defender gets no bonus from a city or fort, and the rule was never applied. It is now: against a howitzer a Fort, a Fortress and The Iron Gate count for nothing.
  - A nation that had discovered everything was asked every turn to choose a discovery. It is no longer asked.
- **The rivals in the air.**
  - Fighters: one for every four cities, and one more once a nation they know has aircraft; two at most. Bombers: one for every three cities, one at most at peace and three at war. A fighter is built first.
  - A city that an enemy aircraft could reach, and that has no anti-aircraft gun, builds one, and the gun stays there.
  - Each turn an aircraft attacks the enemy it can see that it is likeliest to beat, if a bomber has at least an even chance and a fighter at least 65 in 100. With nothing worth attacking it moves to the city of theirs nearest an enemy city.
  - They re-arm an aircraft with a better one of the same job, hire an air marshal once they have two aircraft, and lay railroads with their Settlers.
- **Left out for now.** The rivals do not bomb cities and build no aircraft carriers. An aircraft attacks only what its nation can see: it does not scout. Tactics for aircraft are still not in the game.
- **Saves.** The save version stays 9: nothing in a save changed shape.
- **The simulator.** 100 games of four nations on small worlds all ran to an end: 90 were won by holding four cities in five, on turn 213 on average, and 10 went to turn 600. Most games are over before anyone can fly: The railroad was discovered by 67 of the 400 nations, on turn 260 on average, Flight by 53 on turn 285 and The jet engine by 44 on turn 305. So a game saw 12.5 aircraft built, 34 air attacks (79% won), 3 of them met by a fighter, 3.5 anti-aircraft guns and 66 stretches of railroad. A jet bomber won 78% of its attacks and a bomber 82%. In a trial of 6 games with every discovery known from turn 1, a game saw 97 aircraft, 197 air attacks (75% won), 40 met by a fighter, 45 anti-aircraft guns and 292 stretches of railroad, and ran as cleanly. The slowest turn of one nation took 39 thousandths of a second. The nation that moves first won 45 games, the second 20, the third 15 and the fourth 10; 51% of the rivals' cities had nothing to build when sampled, and a nation still in play had 1,960 in hand. Those three are for C7.

**C7, polish and 1.0 (built).** The game is version 1.0.

- **Starting places are dealt by lot.** The places were found best first and handed out in that order, so the first nation, which is yours, had the best land of every world and the last nation the worst. That, far more than moving first, was why the first seat won 45 games in 100: with the order of moving turned round each game it still won 37. Now the places are found as before and dealt by lot, the same lot every time for the same world. Your nation always draws one on the first landmass, so that it has neighbors. This was my choice.
- **The rivals spend what they save.** They held 1,960 in money at the end of a game and half their cities stood idle.
  - They buy up to four orders a turn where they bought one.
  - Money beyond 100 in hand counts toward the keep of new buildings: 1 a turn for every 50.
  - A nation keeps one caravan in work for every three cities (two at least), so that cities with nothing else to build send their Production to the wonder.
- **Sound.** Short sounds for selecting, moving, fights won and lost, a city founded, a purchase, a discovery, the end of a turn, bad news and the end of the game. They are tones made in the browser: there are no sound files. The switch is in the Game window, or the M key, and is remembered.
- **Help.** A manual in the game, under Help in the top bar (H): seventeen short chapters, from winning to saves. The first is a guide to your first turns, and a new player is shown it once.
- **You are told of a theft.** When a rival's envoy steals a discovery from you, or is caught trying, the news says so. (It was left out in C5.)
- **Phones.** The Help window turns its chapter list into a picker on a narrow screen. The top bar, the city window and the unit cards were checked at phone width and hold.
- **Old wording cleared.** The notes on grassland, jungle, mountain, desert, tundra and ice still spoke of rules from the 1800 game (supply range, units worn down, mountain troops). They now say what the land does in this game. The README describes the finished game.
- **Art.** Every unit, every kind of land and every city has had its picture since the stage that brought it in; C7 adds only the green ring for air bases. Wonders have no pictures.
- **Left out of 1.0.** Music. Pictures for wonders and rulers. The rivals still do not bomb cities, build carriers, send Settlers over the sea or make war on a nation they cannot march to. An envoy's work has no cost in diplomacy. Tactics for aircraft. 47% of the rivals' cities have nothing to build when sampled: those are mostly cities that have every building their nation knows, and they keep their Production for the next order.
- **Saves.** The save version stays 9. A game saved before C7 loads and plays on.
- **The simulator (C7).** 100 games of four nations on small worlds all ran to an end: 91 were won by holding four cities in five, on turn 240 on average, and 9 went to turn 600. The nation that moves first won 22 games, the second 28, the third 21 and the fourth 20 (before: 45, 20, 15 and 10). A nation still in play had 654 in hand at the end (before: 1,960), and had made 36 of the 66 discoveries (before: 34). A game saw 1,018 units built (before: 841), 91 caravans (before: 39), 22 trade routes standing at the end (before: 12), 9.5 of the 18 wonders (before: 8.3), 18 aircraft and 51 air attacks. By personality, Traders won 30 games, Aggressors 28, Technologists 22 and Fortress-builders 11. The slowest turn of one nation took 43 thousandths of a second.

**After 1.0: the rivals over the sea and in the air (built, published).** You asked for the obvious gaps in how the rivals play to be closed before they are trained (decision 98). These four were on the "left out of 1.0" list.

- **War over the sea.** A rival can now get at a nation when it can march to one of its cities or land soldiers near one: it needs a port on open sea, a ship that carries soldiers, and water its ferries can sail to within three hexes of the city. It makes war, asks tribute and refuses peace by the same rules as on land. Before, it was always at peace with a nation it could not march to.
- **Three ferries for such a war.** While every city a rival is at war for lies over the sea it keeps three ferries, where it kept one. Its field units gather at a port, board and are landed as before.
- **Settlers over the sea.**
  - A place over the sea is a good site for a city on a shore its ferries can reach, on a landmass other than the one its first city stands on.
  - While there is one, a rival of two cities or more keeps one ferry and one unit of Settlers more.
  - One unit of Settlers at a time is the colonist: of those at no work, the one nearest a port. Settlers that can walk to a site found the city there instead.
  - The colonist walks to the port and boards. The ferry carries it to the place nearest by water, and it steps off and founds the city.
- **Bombing cities.** A bomber bombs a city in its range when no armed land unit of its nation is within two hexes of it: with the army there, it attacks the defenders instead. It picks the city it is likeliest to hit. Of a city it cannot see into it does not know the defender, and takes its chance for an even one. It leaves a city its last citizen: the rivals do not wipe a city off the map. You are told when one of your cities is bombed, and when the bomber is shot down.
- **Aircraft carriers.** A rival wants one carrier when it is at war, has two bombers, and no city of its own is within a bomber's range of an enemy city. The bombers board it off a port, and it lies off the nearest enemy city on the coast, where they fly from it.
- **My own decisions.** Three ferries. One colonist at a time, and colonies before more improvements for that one unit. A bomber does not bomb where the army is, does not raze, and bombs a city it cannot see into. One carrier, and only when nothing is in range. All of these are numbers or switches the tournament can change.
- **Left alone.** The rivals still do not turn on a nation that is running away with the game. Aircraft do not scout. An envoy's work has no cost in diplomacy. Tactics for aircraft.
- **The simulator.** Before and after, on the same worlds.
  - *100 small worlds, four nations.* All ran to an end. 89 were won (before: 91), on turn 252 on average (before: 240). 47 cities were founded a game (before: 42), 4 of them standing at the end on a landmass no nation started on. Soldiers or Settlers went aboard a ship 25 times a game (before: 0). Aircraft bombed a city 57 times a game, and the bombs fell 71% of the time. 32 aircraft were built a game (before: 18). A nation still in play had 1,510 in hand at the end (before: 654): the rivals are hoarding again, and that is for the tournament to tune.
  - *16 standard worlds, four nations.* 10 were won (before: 6), on turn 360 on average (before: 251). 92 cities were founded a game (before: 72), 19 of them on a landmass no nation started on. A nation still in play held 42 cities at the end (before: 29). Soldiers or Settlers went aboard a ship 83 times a game (before: 0.1). Aircraft bombed a city 112 times a game.
  - *No carrier was built in any of these games.* The nations start on one landmass, so an enemy city was always in a bomber's range of some city. The carrier is tested in a small scene of its own.
  - The slowest turn of one nation took 49 ms on a small world (before: 43) and 151 ms on a standard one (before: 82). The time goes to the bigger nations, not to the new rules: finding ways and working out sight for more units.

**After 1.0: the playbook and the trainer (built, published).** Decision 98.

- **The playbook.** The 40 numbers a rival decides by are gathered into one table: how many units it keeps, when Settlers go out, how it spends and saves, how long it keeps a peace, how sure it must be to make war, and for each of the four personalities its war threshold, city guard, boldness in a fight, generals' pay and science share. Every nation played by the 1.0 table unless the game gave it another (now each level has its own: see the next entry). Nothing played differently: 12 simulated games came out the same to the last figure before and after.
- **Not in it yet.** The numbers for ships and aircraft. Training games are small worlds stopped at turn 300, where those hardly come up, and a number that never matters would only drift.
- **The trainer** (`node tools/train.ts [hours] [games at a time]`).
  - It keeps one table, the champion, which starts as the 1.0 table.
  - Each generation it makes 24 candidates: the champion with every number nudged by chance.
  - Every candidate plays the same 32 games: 16 small worlds of four nations, two seats the candidate's and two an opponent's, each world twice with the seats changed over. The opponent is the champion in half the worlds, the 1.0 table in a quarter and an earlier champion in a quarter.
  - A game is stopped at turn 300. A side scores 1 if one of its nations won, and otherwise the share of all cities it holds.
  - The new champion is the average of the six best candidates.
  - Every fourth generation the champion plays the 1.0 table on 40 worlds kept for that.
  - It saves after every generation in the `training` folder, carries on from there if started again, and stops itself when its hours are up.
- **What it writes at the end.** The final table is the average of the last ten champions. Levels 2 to 5 are a quarter, a half, three quarters and all of the way from the 1.0 table to it. Each plays the 1.0 table on 150 worlds never used before. The figures go to `training/report.txt` and the five tables to `training/result.json`.
- **My own decisions.** Everything about the method: the sizes above, stopping games at turn 300, scoring a stopped game by cities, and making the middle levels by going part of the way to the final table. Whether the five levels come out far enough apart is for the report to show.
- **The levels can be made again** from a finished run without training again: `node tools/train.ts levels 0.4 0.6 0.8 1` takes the shares of the way to the final table for levels 2 to 5 and tries each on the same 150 new worlds.

**After 1.0: the five levels (built, published).** Decision 97.

- **The run.** 6.7 hours on 14 of the machine's 16 cores: 76 generations, 61,088 games. The champion's score against the 1.0 table rose from 0.514 at generation 4 to 0.811 at generation 76 (0.5 is even, 1 is winning every game).
- **The five tables.** With levels 2 to 4 at a quarter, a half and three quarters of the way, level 2 came out no better than level 1 (0.479). At 40%, 60% and 80% the steps are even, so those are the ones in the game:

| Level | Share of the way | Score against the 1.0 table, 300 games on new worlds |
|---|---|---|
| 1. Recruit | 0 | 0.500 |
| 2. Sergeant | 40% | 0.576 (give or take 0.022) |
| 3. Captain | 60% | 0.632 (give or take 0.023) |
| 4. Colonel | 80% | 0.725 (give or take 0.020) |
| 5. Marshal | 100% | 0.797 (give or take 0.020) |

- **What training changed** (1.0 → Marshal). It settles sooner and further: Settlers from a city of 2 and not 3, one for every 2 cities and not 4, sites up to 11 hexes away and not 8. It lets its savings carry more: one unit beyond what its tax pays for every 13 money put by and not 25, and building upkeep beyond its income once it has 16 in hand and not 100. It holds more back when it buys, 107 and not 40. It raises two field units for each city while at war and not one, and leaves one guard in the city its army starts from and not two. Once sure it wants war it declares it on 19% of turns and not 10%, and it asks a price for peace only at 137% of the other's strength and not 110%. The Fortress-builder is the most changed: it wants war at 75% of the other's strength where it wanted 160%. The Technologist went the other way, to 174%.
- **In the game.** The difficulty level now chooses the playbook (`LEVEL_PLAYBOOKS` in `src/engine/ai/playbook.ts`; the trained tables are in `src/engine/ai/trained.ts`, written by `node tools/install-levels.ts`). The income and price percentages are gone from cities, prices and discoveries. The new-game window says what each level is, and starts on Captain. A game saved on an old level opens on the same level's new table.
- **Simulated games, 30 small worlds with all four nations on one level.** Level 1: 48 cities founded a game, 977 money in hand at the end. Level 3: 57 founded, 263 in hand, 52 discoveries of 66 against 43. Level 5: 56 founded, 85 in hand, a decided game 232 turns against 277. The slowest rival turn was 44, 67 and 77 ms.
- **What the scores do not say.** They are the computer against the computer, on small worlds, in games stopped at turn 300. How hard each level is for a person is for play to show. The numbers for ships and aircraft were not trained.
- **My own decisions.** The shares 40/60/80%, the default level (Captain), and the one-line descriptions of the levels in the new-game window.

**After 1.0: attacking by value, tried (built, not used by any level, published).**

- **The rule you asked for.** A soldier or warship weighs each fight it could start: its chance to win times the cost of everything the fight would destroy (the whole stack, or the defender alone in a city or fort), less its chance to lose times its own cost. It starts the fight worth most, if that is above nothing. A playbook turns it on (`byValue`); no level does. Aircraft still go by their chance.
- **Tried on the Marshal table**, 100 games each on small worlds of four nations, two seats a side, played out to turn 600 (`node tools/duel.ts marshal+value base`):

| Pairing | First won | Second won | No winner | Score of the first |
|---|---|---|---|---|
| Marshal by value against the 1.0 table | 53 | 25 | 22 | 0.667 |
| Marshal by value against the Marshal | 32 | 47 | 21 | 0.433 |
| The Marshal against the 1.0 table (same worlds, for comparison) | 68 | 21 | 11 | 0.738 |

- **What it shows.** By value it plays worse than by chance: it loses to the trained Marshal and beats the 1.0 table less often than the Marshal does. Its games run longer (361 turns against 244) and twice as many have no winner.
- **My reading of why, not tested.** The rule counts units and nothing else. The game is won by taking cities, and in a city only one defender falls, so an attack on a city is seldom worth it by the sum. The other numbers of the table were also trained for the chance rule, not this one.

**After 1.0: bolder at stacks and cities, tried (built, not used by any level, published).**

- **The rule.** The old chance rule, with the chance a soldier or warship asks for before it always attacks (`fairChance`) made less: by `boldAtCity` percent for a city, and by `boldAtStack` percent for each unit more that would fall with the defender. It picks the fight likeliest beside the chance asked for there. Never less than a quarter of its personality's chance. Left out of a playbook, nothing changes; no level has them.
- **Tried on the Marshal table at 25% each** (the figure is mine), on the same worlds as the value rule (`node tools/duel.ts marshal+stack25+city25 marshal`):

| Pairing | Games | First won | Second won | No winner | Score of the first |
|---|---|---|---|---|---|
| Both against the 1.0 table | 100 | 71 | 18 | 11 | 0.787 |
| Both against the Marshal | 100 | 39 | 45 | 16 | 0.474 |
| Stacks only against the Marshal | 200 | 79 | 79 | 42 | 0.499 |
| Cities only against the Marshal | 200 | 82 | 83 | 35 | 0.509 |

- **What it shows.** No difference that these games can tell from none: against the Marshal it is even, and against the 1.0 table it wins 71 where the Marshal won 68.

**After 1.0: smarter rivals, stages 1 and 2 (built, not used by any level, published).** Decision 99.

- **The plan, six stages.** (1) The threat picture. (2) Choosing a target. (3) Massing before an assault. (4) Reacting to a threat. (5) Falling back. (6) Retraining the numbers. Each is a switch in the playbook, measured over 400 games against the Marshal before the next. Meant for the levels: Recruit and Sergeant as they are, Captain with target choice and massing, Colonel with reacting too, Marshal with everything and a longer memory.
- **Stage 1, the picture** (`src/engine/ai/picture.ts`, `memoryTurns` in the playbook). A rival records every unit of another nation its own units see, and the cities not its own that it has looked into. A unit it loses sight of stays in the picture where it last stood for `memoryTurns` turns, unless it looks at that hex again and finds it gone, or sees the unit elsewhere. From the picture it reads how many defenders it knows of in a city (or that it does not know), and how much enemy Attack it knows of within some hexes of a city of its own. It looks at the start of its turn and at the end. The picture is saved with the game.
- **What that means for a decoy.** A rival that watches a force walk away knows it has gone: it sees the empty hex. So being fooled cannot come from memory alone. It has to come from stage 4: reserves sent to a threatened city stay committed for some turns and take time to march back.
- **Stage 2, the target.** A city puts a rival off by its distance in hexes, plus 3 for each defender it knows of (2 supposed where it has not looked), less 1 for every 4 citizens. Two ways to use that were built:
  - **One objective for the nation** (`objectiveTurns`): the enemy city that puts it off least, of the 8 nearest its own cities that it can march to, kept for that many turns or until it is taken. Every free unit marches there instead of to the enemy city nearest it. Free cities are no objective: the nearest unit walks in as before.
  - **Each unit for itself** (`unitAim`): every unit weighs the 4 nearest cities it can get to, from where it stands.
- **Measured against the Marshal**, 400 games each, memory of 6 turns:

| The Marshal with | Won | Lost | No winner | Score |
|---|---|---|---|---|
| One objective, kept 10 turns, free cities included, 1 defender supposed | 140 | 201 | 59 | 0.424 |
| The same, free cities left out | 145 | 194 | 61 | 0.435 |
| The same, 2 defenders supposed | 146 | 200 | 54 | 0.436 |
| Each unit for itself, 2 defenders supposed | 161 | 173 | 66 | 0.486 |

- **What it shows.** One objective for the whole nation, on its own, makes the rival worse: it wins about 36% where the Marshal wins about 50%. Letting each unit choose is level with the Marshal, no better.
- **My reading, not tested.** Without massing the units still reach the objective one at a time, only after a longer march, and the cities on its other borders are left in peace. An objective is what massing needs, so the fair test of it is stage 3.
- **My own decisions.** The weights (3 hexes a defender, 4 citizens a hex, 2 defenders supposed), a memory of 6 turns and an objective kept 10 turns in the trials, how many cities are weighed, and trying the each-unit variant.

**After 1.0: smarter rivals, stage 3, massing (built, not used by any level, published).** Decision 99.

- **How it works** (`massRatio`, `massWait`, `assaultBold` in the playbook; it needs the single objective of stage 2).
  - **Gathering.** Units bound for the objective stop 2 or 3 hexes short of the city and wait. Each would sooner stand on a hex with fewer of its own on it, because a stack in the open falls together. While they wait they wreck the farmland, mines and lumber camps underfoot.
  - **The trigger.** The assault begins when the Attack gathered within 3 hexes is `massRatio` percent of the Defense it knows of in the city, or after `massWait` turns. Of a city it has not looked into it supposes 2 defenders armed as well as its own best.
  - **The assault.** The units close on the city and attack it more readily (`assaultBold`), for the objective's turns. Then it chooses again.
- **Measured against the Marshal**, 400 games each, memory 6, objective 10 turns, 50% readier in the assault:

| The Marshal with | Won | Lost | No winner | Score |
|---|---|---|---|---|
| Massing to 200%, waiting 10 turns at most | 129 | 224 | 47 | 0.377 |
| Massing to 100%, waiting 6 turns at most | 124 | 219 | 57 | 0.375 |
| For comparison: the objective with no massing | 146 | 200 | 54 | 0.436 |

- **What it shows.** Massing makes the rival worse still: it wins about 32% where the Marshal wins about 55%.
- **My reading, not tested.** In this game a fight is won or lost outright: nothing is wounded and nothing heals. Ten attacks on ten turns do as much as ten attacks on one turn, unless the defender brings up more units in between, and the Marshal does not. So against the Marshal, waiting to mass costs turns and gains nothing. Massing should pay only against a defender that reinforces a city under threat: a person, or a rival with stage 4.
- **My own decisions.** The distances (2 and 3 hexes), the two settings tried, 50% in the assault, and what is supposed of a city not looked into.

**After 1.0: smarter rivals, stage 4, reacting (built, not used by any level, published).** Decision 99.

- **How it works** (`reactRatio`, `alarmTurns` in the playbook; it needs the picture of stage 1).
  - **The alarm.** Enemy units the nation sees or lately saw within 3 hexes of one of its cities raise an alarm there. The alarm records the greatest threat seen and stands `alarmTurns` turns after the threat was last seen.
  - **The answer.** The city wants Defense of `reactRatio` percent of the threat's Attack. The field units already in it stay, the best defenders first, until that is made up. If it is still short, the nearest field units within 8 hexes are called to it, the worst-off city first, as many as it has room for. The city also orders a defender, and the treasury buys there first.
  - **The decoy.** The rival knows a unit has left only when it sees the hex empty, so the alarm outlasts a decoy by `alarmTurns` turns. A staged test shows the reserves stay in the city until the alarm runs out.
- **Measured against the Marshal**, 400 games each, memory 6:

| The Marshal with | Won | Lost | No winner | Score |
|---|---|---|---|---|
| Reacting at 100%, alarm 5 turns | 172 | 171 | 57 | 0.505 |
| Reacting at 200%, alarm 5 turns | 180 | 156 | 64 | 0.536 |
| Reacting at 400%, alarm 5 turns | 177 | 166 | 57 | 0.514 |
| Reacting at 200%, alarm 10 turns | 170 | 173 | 57 | 0.503 |

- **Massing against a rival that reacts**, 400 games: the Marshal with the objective, massing to 200% and reacting, against the Marshal with reacting only, won 119, lost 207, no winner 74, score 0.383.
- **What it shows.** Reacting is level with the Marshal: no setting is clearly better or worse. Massing loses even against a rival that reinforces.
- **My reading, not tested.** The Marshal already reacts a little, because its field units chase any enemy they see. Reacting matters more against a person, who can feint, than against another rival, which does not.
- **My own decisions.** The distances (3 and 8 hexes), the alarm of 5 turns, the settings tried, and holding the best defenders first.
- **Not built.** Stage 5 (falling back) and stage 6 (retraining with these numbers). No level uses any of stages 1 to 4.

**After 1.0: the game made faster (built, published).** Asked for so that longer tournaments can be run.

- **The rule kept.** Every change leaves every game exactly as it was. After each batch the same 35 games were replayed and their reports compared line for line: 10 small games at level 1, 10 at level 5, 3 standard games with 6 nations at level 5, and a 12-game duel that uses every new behaviour. All came out the same every time.
- **How much faster**, with the three runs and the duel going at once, before and after alike:

| Run | Before | After | Times faster |
|---|---|---|---|
| 10 small games, level 1 | 77.5 s | 22.6 s | 3.4 |
| 10 small games, level 5 | 106.9 s | 28.9 s | 3.7 |
| 3 standard games, 6 nations, level 5 | 319.5 s | 79.7 s | 4.0 |

- The slowest single turn of a rival on a standard world fell from 330 ms to 86 ms. A 100-game duel (Marshal against the 1.0 rival, the same 68, 21 and 11 as before) takes 18 seconds on 14 cores.
- **What was changed.** Nothing about the rules or the rivals' choices: only work that used to be repeated is now kept.
  - **Step costs** for each kind of unit are a table (`stepsOf`), patched when a road, railroad or city changes instead of rebuilt.
  - **Route searches** stop as soon as they have the answer asked for and carry on later (`Spread`). They are kept from turn to turn until a road or city changes (`routeTo`).
  - **A unit's reach** reuses its arrays, and a move is checked only against the units on its way or beside it.
  - **Sight, city output, each city's land, who holds a city, hex rings, site worth and "can a city stand here"** are each remembered until something they depend on changes.
  - **Targets** beside a unit are found in one look through the units instead of six.
- **Where the time goes now** (level 5, small world, roughly): a unit's reach 15%, finding routes 11%, the rivals' economy 18%, their Settlers 15%, sight 6%.
- **What would take it further.** The rest is real work done once per unit per turn. Going well past 4 times needs the game's state changed so a move does not copy the list of units, which touches most of the engine.

**After 1.0: the first tournament of the fully built rivals (run, not used by any level, published).** Asked for as a one-hour first look. Decision 99, stage 6 begun.

- **The players.** Every one chooses a city to go for, masses short of it, and reinforces a threatened city. The starting table is the Marshal with all of that on at the settings first tried (memory 6, objective 10 turns, massing to 200%, waiting 10 turns, 50% readier in the assault, reacting at 200%, alarm 5 turns).
- **How it ran** (`node tools/tourney.ts 60 14`). Each generation: 16 variants of the champion, every number nudged, the nine new numbers by three times as much as the Marshal's trained ones. Each plays 24 games on small worlds against the champion, the starting table and earlier champions. The best four are averaged into the next champion. 49 generations and 21,396 games in 53 minutes. The folder `tourney` has the report and the final table.
- **Measured afterwards**, 400 games each to turn 600 (`node tools/duel.ts tourney/final.json marshal 400`):

| | Won | Lost | No winner | Score |
|---|---|---|---|---|
| The final table against the Marshal | 160 | 180 | 60 | 0.473 |
| The final table against the starting table | 197 | 123 | 80 | 0.593 |
| For comparison: the starting table against the Marshal (stage 3) | 129 | 224 | 47 | 0.377 |

- **What changed most.** Waiting to mass fell from 10 turns to 3. Reacting fell from 200% to 46%, and the alarm from 5 turns to 3. The objective is kept 17 turns instead of 10. Massing asks for 286% instead of 200%, which is seldom reached, so the 3-turn limit is what starts most assaults. It is 13% readier to attack any city.
- **What it shows.** An hour made the fully built rival clearly better than it started, and brought it from well behind the Marshal to a little behind. It did so mostly by turning the new behaviours down, not by finding a use for them. The champion's score against the Marshal during the run went up and down between 0.33 and 0.51 with no steady climb: 60 games a check is too few to see a trend.
- **My own decisions.** The sizes (16 variants, 24 games, best four), the bounds of the new numbers, nudging the old numbers by a third, games called off at turn 300 in the tournament, and that no new behaviour may be switched off altogether.

**After 1.0: the second tournament of the fully built rivals (run, not used by any level, published).** Asked for: carry on from the first tournament's final table, and measure against that table only, not against the Marshal. Neural-network training was weighed and turned down as too long (about a month of nights): training stays tournament-style, and nothing is to take more than about 3 days.

- **How it ran** (`node tools/tourney.ts 60 14 tourney-2 tourney/final.json`). The same tournament, starting from `tourney/final.json`, with smaller nudges at first. Every third generation the champion played the starting table over 120 games. 51 generations and 22,024 games in 55 minutes. The folder `tourney-2` has the report and the final table.
- **Result: it got worse.** The final table against the table it started from:

| | Won | Lost | No winner | Score |
|---|---|---|---|---|
| 400 games on new worlds, called off at turn 300 | | | | 0.425 |
| 400 games to turn 600 | 135 | 177 | 88 | 0.437 |

- **How it went.** The champion held level with the starting table for about 24 generations (0.455 to 0.555), then slid, and stayed between 0.39 and 0.48 from generation 27 on.
- **My reading, not tested.** Each variant is judged on 24 games, which is too few to tell a slightly better table from a slightly worse one. The first hour had a large fault to fix (waiting 10 turns to mass), and that showed through the noise. With no large fault left, the best four of sixteen are mostly the luckiest four, and averaging them every generation walks the champion downhill. Half of each variant's games are against the current champion and only a quarter against the starting table, so nothing holds it to the starting table's standard.
- **What would stop the slide.** Keep the champion unless a challenger beats it in a separate match of a few hundred games, and judge each variant on more games. Not built.
- **`tourney/final.json` is still the best fully built table.**

**After 1.0: where units die (measured, nothing built).** 32 full games of the Marshal against itself, every lost unit counted.

- Killed standing in the open 9,788 (58%), killed attacking 5,833 (34%), killed defending a city 1,399 (8%).
- Of those killed in the open, 79% fell in a stack of two or three, 54% stood on flat land and 26% were dug in.
- Near enemy cities 61% of the Marshal's field units stand in threes. The first massing rival had 47%, and lost fewer units in the open than the Marshal it played (8,509 against 10,069), but took fewer cities (592 against 692): massing lost by being slow, not by being stacked.
- **Proposed, not built:** one unit to a hex within the enemy's reach, standing on the land that defends best and dug in while it waits; an assault counted beforehand, made in one turn from several sides, with one unit kept to walk in; in defence nothing stacked outside a city, and a good attacker in each city to strike at what comes up beside it.

**After 1.0: the rival that makes for rifles (built, not used by any level, published).** Asked for as a trial.

- **How it works** (`rush: 'rifle'` in the playbook; `+rifles` in the duel tool).
  - **Research.** Until it can raise Infantry with rifles it works only toward rifling, drill and what they rest on: 16 discoveries, where the usual rule of oldest first makes about 48 before rifling. Anything else it was working toward it leaves, and what it had stored carries over.
  - **Rates.** Until then it puts as much Trade into science as its government allows, and gives way to tax only when it would run out of money.
  - **Units.** From then on every land unit it orders is Infantry with rifles, whatever its shopping list says, and its soldiers that stand in a city are rearmed with rifles one a turn while there is money. It never moves on to a later hand weapon.
  - Everything else is the Marshal's table.
- **Measured**, games to turn 600:

| | Won | Lost | No winner | Score |
|---|---|---|---|---|
| The Marshal making for rifles against the Marshal, 400 games | 250 | 123 | 27 | 0.666 |
| The Marshal making for rifles against the 1.0 rival, 100 games | 81 | 10 | 9 | 0.868 |

- **When the rifles come**, in 16 of those games: half the nations making for rifles had rifling, the middle one by turn 128 (earliest 108); the other half were out or the game was over first. Of the Marshal's nations 7 in 32 had it, the middle one by turn 217. The middle game ended at turn 213.
- **What it shows.** This is the largest gain of anything tried since the training. Rifles (Attack 10, Defense 8) meet pikes, swords and crossbows (Attack 4 at most, Defense 4 at most) a hundred turns before the others would have them.
- **My own decisions.** Science as high as allowed during the rush; that Infantry with rifles replaces every land unit ordered afterwards, cavalry and guns included; and that it keeps to rifles when it knows better hand weapons.

**After 1.0: what wins this game, and rivals that go from weapon to weapon (built, not used by any level, published).** One hour of test games, asked for as a strategic study. Every score is against the Marshal on small worlds with four nations, two a side, unless it says otherwise; 0.500 is even. The players are kept in `players/`.

- **New in the playbook.**
  - `goals`: several things to make for in order, each `weapon` or `soldier:weapon` (`cavalry:lance`, `assault:rifle`). It researches toward the first it cannot raise and orders the last it can. `city=` before a goal keeps it for holding cities.
  - `rushSoldier`: the soldier type for a single `rush`. Left out, the plain type for the weapon: Infantry, Cavalry or Gunners.
  - `stages`: numbers that change on a given turn.
  - Duel tool: `+rush:lance`, `+rush:assault:rifle`, `+goals:lance,rifle,tank`.
- **What decides a game** (52 games of the Marshal against itself, recorded every 20 turns).
  - The winner is ahead early: 4.0 cities against 2.1 at turn 40, 8.5 against 3.9 at turn 60, 14.7 against 5.4 at turn 80. The nation with most cities at turn 80 wins 72% of games, at turn 100 82%.
  - In half the games a city has changed hands by turn 27. 15% of nations are out by turn 40 and 30% by turn 80. The middle game ends at turn 185.
  - **Science is cities.** A nation makes about 1.4 science a turn for each city it holds until turn 120 (0.7 a citizen), whatever its personality. Its rate cannot go above what its government allows (60% at first), and the Marshal already runs at about 54%.
  - A middle nation knows 8 discoveries at turn 80 and 14 at turn 120, so the deciding years are fought with the first two ages' weapons unless a nation chooses its path.
- **One thing changed in the Marshal**, 150 games each:

| Change | Score |
|---|---|
| Never builds Settlers | 0.110 |
| No Settlers after turn 60 | 0.258 |
| Settlers only from cities of 4 citizens (the Marshal: 2) | 0.336 |
| More Settlers: one for every city (the Marshal: every 2) | 0.478 |
| Settlers from cities of 1 citizen | 0.490 |
| Every settling number at its most | 0.428 |
| Never wants war | 0.241 |
| Wants no war until turn 60 | 0.384 |
| No field army until turn 40 | 0.412 |
| Always wants war | 0.508 |
| No science | 0.307 |
| Science liked at 100% | 0.649 |

  - **Settling** is needed and the Marshal is already at the most that pays: less loses badly, more gains nothing.
  - **War** early is needed too: a nation that keeps the peace or goes unarmed is eaten.
  - **"Science at 100%" is not more science.** Its real rate is 58% against 54%, and it knows no more. A rival puts up buildings only while its science stands at the rate it likes, so this one almost never builds: 1.1 buildings a nation at turn 80 against 2.4, and 36 armed units against 21. **Production put into units and Settlers in place of buildings is the gain.**
- **One weapon made for**, 200 games each (150 from sabres down):

| Goal | Discoveries | Reached (middle turn) | Score |
|---|---|---|---|
| Militia with bows | 1 | | 0.323 |
| Cavalry with chariots | 2 | | 0.320 |
| Cavalry with horse and javelin | 3 | 41 | 0.606 |
| Gunners with catapults | 3 | | 0.152 |
| Infantry with swords | 4 | 50 | 0.556 |
| Infantry with crossbows | 7 | 73 | 0.613 |
| **Cavalry with lances** | 7 | 73 | **0.770** |
| Gunners with trebuchets | 7 | | 0.173 |
| Guards with pikes | 8 | | 0.472 |
| Infantry with muskets | 11 | 100 | 0.625 |
| Assault troops with muskets | 14 | | 0.646 |
| Cavalry with sabre and pistol | 15 | 118 | 0.674 |
| Infantry with rifles | 16 | 128 | 0.666 |
| Guards with rifles | 18 | | 0.610 |
| Assault troops with rifles | 19 | | 0.616 |
| Cavalry with tanks | 32 | seldom before the game ends | 0.520 |

  - **Lances are the best single goal.** Attack 6, Defense 3, Movement 4, for 7 discoveries (392 science, where the usual order makes 22 discoveries, 3,542 science, before the stirrup). The Marshal has them at turn 165 if at all.
  - **Movement counts for more than the numbers say.** An attack costs 1 Movement, so cavalry strikes up to four times a turn and reaches the empty city first. The lance player beats the rifle player (0.558 over 200 games) though rifles are stronger on paper.
  - **Attack without Defense fails.** Guns alone (Defense 1) and chariots (Defense 1) are killed where they stand; pikes alone cannot take anything.
  - The tank shows that the science itself is not the gain: the same single-minded research with nothing to show for it until turn 200 is worth 0.520.
- **Going from weapon to weapon**, 150 games each against the Marshal:

| Goals in order | Score |
|---|---|
| Horse and javelin, lances | 0.744 |
| Lances, rifles | 0.806 |
| Lances, sabres | 0.809 |
| Lances, muskets, rifles | 0.796 |
| Lances, Assault troops with rifles | 0.801 |
| Lances, sabres, tanks | 0.827 |
| Lances, rifles, tanks | 0.828 |
| Lances, with Guards and pikes in the cities | 0.735 |
| Lances, with rifles in the cities, sabres, tanks | 0.814 |
| Lances from turn 40 only | 0.763 |
| Lances; rifles added at turn 120 | 0.775 |
| Lances; peace until turn 60 | 0.726 |
| Settle and keep the peace to turn 80, then rifles, war from turn 130 | 0.482 |
| Settle hard to turn 80 (armed), then rifles | 0.573 |

  - Against each other over 200 games the players with a second goal are even (0.48 to 0.51), each beats lances alone (about 0.55) and rifles alone (about 0.66). What comes after lances matters less than having something.
- **The best found: lances, rifles, tanks, and units in place of buildings** (`players/lancers-rifles-tanks-units-first.json`).

| Against | Games | Won | Lost | No winner | Score |
|---|---|---|---|---|---|
| The Marshal | 400 | 341 | 47 | 12 | 0.871 |
| The fully built rival of the first tournament | 200 | 161 | 25 | 14 | 0.840 |
| The 1.0 rival | 100 | 89 | 6 | 5 | 0.932 |
| Rifles alone | 200 | 143 | 44 | 13 | 0.759 |
| Lances alone | 200 | 114 | 69 | 17 | 0.636 |
| The same without units first | 200 | 110 | 76 | 14 | 0.594 |
| The Marshal with units first | 200 | 154 | 39 | 7 | 0.785 |
  - **Changes to the best that made no difference**, 300 games each against it: horse and javelin first 0.488; swords, then javelins first 0.513; more Settlers 0.470; fewer 0.490; always wanting war 0.513; a larger field army 0.471. Buildings allowed again from turn 120: no better.
- **With more nations the gain is much smaller; the size of the world is not what does it.** 56 games each against the Marshal (the duel tool takes the size and the number of nations as two more words, `standard 6`):

| World | Player | Won | Lost | No winner | Score |
|---|---|---|---|---|---|
| Standard, 4 nations | The best | 43 | 4 | 9 | 0.863 |
| Standard, 6 nations | The best | 25 | 14 | 17 | 0.568 |
| Standard, 6 nations | Lances, rifles, tanks (buildings as the Marshal) | 21 | 11 | 24 | 0.567 |
| Standard, 6 nations | Lances alone | 18 | 13 | 25 | 0.508 |
| Standard, 6 nations | The Marshal with units first | 14 | 7 | 35 | 0.481 |

  - **Correction, 2026-12-07: the six-nation rows above are wrong.** The duel tool counted only two of a playbook's three seats when six nations played, so a win by its third nation was scored as a loss. A playbook set against itself scored 0.377 where it must score 0.500. Fixed in `tools/duel.ts`. Measured again with today's rules (56 games, standard worlds, six nations): the best player won 40, lost 6, 10 had no winner, score 0.843. The gain does not shrink with more nations as this section says; what follows from it below should be read with that in mind.
  - With six nations the games run to turn 349 on average and a third to a half have no winner. Of the games that are decided the best player still wins about two in three, but three nations of one kind also fight one another (there are no alliances), and a lead in weapons has run out long before turn 349.
- **Not done, and what I would do next.**
  - A rival that looks at whether it is ahead and changes its plan was asked for as a later step and is not built.
  - "Units in place of buildings" works here through the science rate it likes, which is an accident of one rule. It deserves a number of its own in the playbook.
  - The new players all rest on the Marshal's table, which was trained for other weapons. A tournament over the new switches is the natural next run.
  - Nearly all of this is on small worlds with four nations, where a game is over by turn 190. The larger worlds need the same study before any of it goes into a level.

**After 1.0: a wobble between attack and defence, to pace the game (proposed and held, not built).** The aim: as strategic a game as possible, and games that end at every stage of the 600 turns, not all early, all late, or never.

- **Measured now.** The best attacker beats the best defender dug in inside a city 57%, 67%, 50%, 57%, 50% and 55% of the time in ages 1 to 6: no wobble. In 60 games of the Marshal against itself (small worlds, four nations) the games ended 10%, 38%, 27%, 8%, 2% and 0% in each hundred turns, with 15% undecided at turn 600; 32% of nations fell in the first hundred turns, 8% in the second, 3% after. The middle nation knows all 66 discoveries by turn 320.
- **The idea (the user's).** Defenders stronger at first, then attackers, so that some nations fall; then defenders again and a standstill; then modern attackers that break in.
- **Proposed.**
  1. The weapons wobble: about 30% in a defenders' age and about 65% in an attackers' age. The age's defender on the main path and good with plain Infantry; one weapon in each attackers' age against which a city or fort is no help.
  2. The discoveries stretched over all 600 turns, about 100 turns an age, and half of an age known before the next is begun.
  3. A developed city worth clearly more than a new one, so that buildings pay in a defenders' age and units in an attackers'.
  4. The share of cities that wins (four in five) lowered if too many games still reach turn 600.
- **Open.** Two waves as the user described (ages 1 and 2 defend, 3 and 4 attack, 5 defends, 6 attacks), or three with every age alternating, which I recommended for a more even spread. Not answered yet.
- **To build it:** first a meter of when games end and nations fall, for four and for six nations; then one change at a time against the meter.

**After 1.0: four types of soldier, the training switch, and Settlers that move on (built, published).** Decisions 100 to 102. Asked for so that the game is settled before any more players are trained on it.

- **The four types.** Defenders, Attackers, Rangers and Operators, each 10 Production and each raised from the first turn. Militia, Infantry, Assault troops, Guards, Scouts, Raiders, Cavalry, Gunners, Sailors and Aircrew are gone, and so is the cut for a weapon a type was not trained on.
  - A city's order is refused only one way now: "only Operators run a machine", or "Operators run only vehicles, ships and aircraft". The city window offers each type only the weapons it can be given, and lists Operators once the nation knows a machine.
  - The Ranger's Attack bonus counts where the Rangers stand when they attack, not where their enemy stands. They defend on high ground as anyone does.
- **Training.** `src/engine/units/training.ts`. The Training button in the top bar (T) opens the switch; it shows what you have of each type by level and when the next would rise. A unit's card counts the turns to its next level while its type is trained. A unit keeps the turns it has trained when the nation turns to another type, and turns trained and fights won are counted apart. News at the start of a turn says how many units rose.
- **Gone.** `src/engine/cabinet`, `src/data/cabinet.ts`, the Generals window, commanders on unit cards, the five tactics, salaries in the budget and in the order of what an unpaid nation loses, and 10 points of score for a tactic.
- **Settlers.** `nextAutoCity` in `src/engine/units/settlers.ts`. The nearest other city of the nation that can be walked to and has land left; the Settlers start for it the same turn.
- **The rivals.** They raise Defenders to hold cities (also when they make for a weapon), Attackers for the field, and Operators for vehicles, ships and aircraft. Each turn they train the type they have most units of that are not yet Elite. In 12 test games a nation's units rose about 125 levels by training for Defenders and for Attackers each, and 6 for Operators.
- **Saves.** The save format is version 10. A game saved before this change cannot be loaded.
- **My own choices, to confirm or change.**
  - All four types cost 10 Production. (Guards and Assault troops cost 15 before.)
  - The Ranger's extra Movement holds whatever they carry: on foot, on a horse or with a gun.
  - A Barracks still makes new units Regulars and an Academy Veterans. Your answer named fights and the switch as what raises a level; I read that as leaving these two buildings alone.
  - A nation's switch starts on Defenders.
  - "It gains no buffs from being on other square types" is built as: no Attack bonus from any land but hills and mountains. Rangers still get the ordinary Defense of forest, hills and so on when they are attacked.
- **Not done.**
  - The rivals never raise Rangers: no rule tells them when high ground is worth it.
  - Every number from the study of weapons and players above was measured with the old types and needs measuring again before it is used. The players in `players/` still load.
  - Sections 3.3, 3.8 and 3.10 below describe the game of 1800 and are not rewritten.

**After 1.0: the land, rivers through hexes, restless empires and the city screen (built, published).** Decisions 103 to 106.

- **What each land gives** (Food, Production, Trade), in `src/data/land.ts`. Grassland 2/0/0, Plains 1/1/0 (new: the drier half of what was grassland, drawn straw gold), Forest 1/2/0, Hills 1/0/0, Mountain 0/1/0, Desert 0/1/0, Jungle 1/0/0, Wetland 1/0/0, Tundra 1/0/0, Snow 0/0/0, the sea 1/0/2.
- **Special resources.** About one hex in twenty holds one, never two within 2 hexes, drawn on the map as a small picture. It gives this in place of the bare land: Fish 3/0/2 at sea, Game 3/2/0 in forest, Horses 1/3/0 on plains, Coal 1/2/0 in hills, Gold 0/1/6 in mountains, Oasis 3/1/0 in desert, Gems 1/0/4 in jungle, Oil 1/4/0 in wetland, Herds 3/0/0 on tundra, Seals 2/0/0 on snow. Grassland has none: about half of it has rich soil instead (a clump of grain on the map) and gives 1 Production. The spot stays with the hex when Settlers change the land, and becomes the resource of the new land.
- **What Settlers do to it.** Farmland on grassland, plains, desert and hills: 1 more Food, with water (a river on the hex or beside it, a lake, the sea, a city, or farmland that has water). A mine: 3 more Production in hills, 1 in mountains or desert. 5 turns, or 10 in hills and mountains. Clearing (with Farming): forest to plains in 5 turns, jungle or wetland to grassland in 15. Planting a forest (with Bronze working): 10 turns on grassland or plains, 15 on jungle or wetland. A road gives 1 Trade on grassland, plains and desert. A railroad gives half as much Production again, rounded down. Lumber camps are gone.
  - The change of land is a `LandChange` of kind `terrain`, kept in the game's list of changes like every other. `worldAfter` in `src/engine/map/development.ts` gives the map and what stands on it; the picture repaints only the hexes that changed.
  - Settlers on auto dig mines in hills and mountains, lay farmland on open land, then roads where they bring Trade, then clear jungle and wetland, then railroads. They leave forest alone, and they leave a jungle with gems or a wetland with oil as it is.
- **A city's own hex** is worked as if it had farmland and a road, and gives at least 1 Production. The 2 Trade a city had of its own is gone, so a city with no river, sea, road or Trade resource makes 1 Trade or none, and at even rates brings no tax.
- **A chiefdom works its land poorly.** Any hex that gives 3 or more of Food, of Production or of Trade gives 1 less of it. So does a nation in a revolution.
- **Rivers.** `map.rivers` is still one byte a hex, with a new meaning: bit d is set when the river runs on to the neighbor in direction d. The generator carves each river from a spring down to the sea, a lake or the ice, hex by hex, and the last hex carries a bit towards the water or ice it ends in. About 6 land hexes in 100 have one. `riverCourses` in `src/engine/map/riverNetwork.ts` gives the way down and how much water each hex carries, for drawing. A road over a river is drawn on planks. A mine is drawn at the lower right of its hex, or in the next free place where the sea or a road is in the way.
- **Restless empires.** `restlessOf` in `src/data/governments.ts`. In peace a chiefdom rules 4 cities, a kingdom 6, a republic 8, a democracy 10 and a party state 8. The city screen and the Government window say how many citizens that costs.
- **The city screen.** `src/ui/CityDialog.tsx`. It covers the map and leaves the top bar, so the rates can be set with it open. Each Food, Production and Trade is a mark in a row, the Food eaten first and then what is left over. A worked hex shows a mark for everything it gives, and the others show numbers, all as the city gets them under its government. Change swaps the list of buildings for the list of what to build. On a narrow screen the three columns follow one another.
- **A city on auto feeds itself first.** If it can grow and stores less than 2 Food a turn, it puts its citizens on the land that feeds.
- **City sites.** Plains count as grassland does, and a site is worth more for each special resource and each river hex within two hexes. (Adding Plains had left the old table one entry short, so no city could be founded on or near plains: found and fixed in testing.)
- **The simulator.** 24 games of four nations on small worlds: all were won by four cities in five, on turn 318 on average (272 before). A nation still in play at the end held 22 cities and 111 citizens, took 149 in tax, and had made 27 of the 66 discoveries. No city was in disorder when sampled: a city on auto takes citizens off the land to entertain before it lets that happen, and the rivals built 64 Temples, 22 Theaters and 15 Stadiums a game. 12 games of six nations: 10 won, on turn 328 on average.
- **Saves.** The save format is version 11. The worlds are different (rivers, plains, resources), so a game saved before this change cannot be loaded.
- **My own choices, to confirm or change.**
  - Farmland in hills gives 1 more Food and a mine there 3 more Production; a mine in mountains or desert 1. These are from Civ 1's chart as I read it.
  - A city's own hex gives no Trade of its own any more, only what its land, a river and the road give.
  - The numbers for restless empires: 4, 6, 8, 10 and 8 cities, and one more unhappy citizen for every 4 cities beyond.
  - One special resource to about twenty hexes, and the names Herds (tundra) and Horses (plains).
  - Clearing needs Farming and planting needs Bronze working. The turns each piece of work takes.
  - The city screen opens as before, by clicking a city of yours.
- **Not done.**
  - Pollution.
  - The rivals do not plant forests, and do not clear forest for plains.
  - A city on auto never falls into disorder, for the player or for a rival. Unrest shows as citizens who entertain in place of working. A player who places the citizens by hand can still tip a city over.

**After 1.0: dearer Rangers, dearer upkeep, Settlers that eat, and the end of the game seen (built, published).** Decisions 107 to 109. Asked for after a game won on turn 87 with 16 cities against two rivals holding 4.

- **Rangers** cost 30 for their men (`src/data/soldiers.ts`): with swords 42, where Attackers with swords cost 22.
- **The rivals raise Rangers.** They had raised none: their shopping lists were written before the four types, and no place on them was Rangers. Now one unit in every four that a nation raises for the field is Rangers with the hand weapon that attacks best (`rangersEvery` in the playbook; left out it is `RANGERS_EVERY`, 4; 0 is none). Asked for: "they 100% should build Rangers sometimes."
  - They use the high ground. Rangers going for an enemy's units or city make for the hill or mountain beside it, the nearest (`perchBeside` in `src/engine/ai/skirmishAi.ts`); among stops equally near they take high ground; and before a fight they go up to high ground within this turn's reach if a fight from there is likelier won (`climbs`).
  - Measured in 24 games: Rangers attacked 31 times a game, 26% of those from a hill or a mountain, where they won 62%; from level ground they won 48%. Attackers with swords win 59%.
  - Against the same rivals with no Rangers (Captain, `node tools/duel.ts 3+ranger4 3+ranger0`): 0.509 with four nations (200 games) and 0.483 with six (240 games). Even: at 30 Production the rivals gain nothing by them and lose nothing. One in two scored 0.484 and, before they used the high ground, one in four 0.479.
- **Upkeep** is `UNIT_UPKEEP = 2` in `src/data/economy.ts`. A nation with no city pays it for its first Settlers too: 2 a turn until they found one.
- **Settlers' Food** is `SETTLERS_FOOD = 2`. `outputOf` counts it in what the city eats (`Output.settlers`), so the city screen, a city on auto and the rivals all see it. `startSide` takes the newest Settlers of a city whose store cannot cover the turn, one unit at a time, and only then a citizen (event `hungry`). The city screen shows the Food and says so under the Food store.
  - Settlers eat for as long as they are in the field, at work on the land as well as on their way to found a city.
  - My own choices, to confirm or change: the Settlers a nation starts with eat nothing (no city built them), and Settlers whose city has been lost to another nation eat nothing.
- **The rivals.** They reckoned every unit at 1 money: `runEconomy` now divides what tax would pay by the real price, and raises Settlers while it has 20 money in hand even when tax would not pay for another unit (`SETTLERS_PURSE`).
- **The end of the game was hidden.** The city screen covers the map, and the city that won the game opened its screen over the Victory card: nothing could be ordered and nothing said why. Now a city that wins the game does not open its screen, the screen closes when the game ends, and a city opened afterwards (or while the rivals move) says why nothing can be ordered.
- **Measured.** 16 games of four computer nations on small worlds at the usual level, cities held by all four together: 16.5 on turn 87 (21.1 before these rules), 28.7 on turn 120 (35.7), 39.6 on turn 160 (45.8). Citizens on turn 160: 91 (122).
  - The simulator, 24 games: all won by four cities in five, on turn 246 on average (318 before), and on turn 232 once the rivals raised Rangers. The figures that follow are from before the Rangers. A nation still in play at the end held 17 cities and 65 citizens, kept 46 units and paid 15 money for them, and had made 16 of the 66 discoveries (27 before, in longer games). 12 games of six nations, before the Settlers' purse was added: all won, on turn 254.
  - Taken one at a time, the Settlers' Food cost the rivals little (49 cities founded a game, as before) and the upkeep cost them most (25, before they were taught the price).
- **Not done.**
  - The five levels were trained at the old prices. They play the new rules less well than they could: they hold to the units their cities keep for nothing, and make about half the science. Training them again is a night's run, and waits to be asked for.
  - How a player fares under the new rules has not been measured: every figure here is the computer against itself.

**After 1.0: orders as in Civ 1: fortify, going from unit to unit, keys, and units as counters (built, published).** Decisions 110 to 114. Asked for in one batch.

- **Fortify.** A unit has two marks (`src/engine/units/unit.ts`): `fortified` is the order, and `dugIn` is the +50% in force. `setFortified` in `src/engine/units/fortify.ts` gives or lifts the order, and costs no Movement. When a side's turn ends, `restSide` gives the +50% to a land unit that is fortified and spent no Movement that turn. Any other order lifts both: a move, an attack, a flight, work on the land, wrecking.
  - A fight shows the bonus as "Fortified".
  - Ships, aircraft and unarmed units can be given the order too. For them it is "Sentry": they are not gone to for orders, and get no bonus.
  - Soldiers that board a ship, or are carried by one, go on sentry, as in Civ 1: the ship is gone to, not each unit aboard.
  - The rivals fortify every land unit of theirs that spent no Movement, at the end of their move (`fortifyRested`, called by `playSide`). That is what standing still did for them before, so they play as they did: the simulator's 24 games end on turn 232 on average, the same as before this change.
- **Going from unit to unit.** `src/ui/waiting.ts` and `src/ui/App.tsx`. A unit waits for orders if it has Movement left and is not fortified, at work, or on auto. When a turn begins, and each time a unit has nothing more it can do, the game selects the nearest unit that waits and brings it into view.
  - No orders (Space) passes the unit by for this turn. Wait (W) goes to the next and comes back to this one after the others.
  - The top bar counts the units that wait, and the button goes to the next. End turn turns solid green when none waits.
  - The game does not go to a unit while a march or a fight is shown, while the rivals move, or with the city screen open.
- **Keys.** `src/ui/keys.ts` holds the 43 things a key can do and the usual key for each; `src/ui/KeysDialog.tsx` is the Keys window (the Keys button, or Shift+K). Click a key there and press the new one. Each thing can have two keys, a key does one thing (given to another, it leaves the first), and the choice is kept on this computer (`battle-sim/keys`).
  - The usual keys. A step: Q and E up, A and D across, Z and C down, and the number pad's 7 9 4 6 1 3. A step onto an enemy attacks. F fortify or wake, Space no orders, W wait, X show the unit, O open the city, Shift+P wreck, Shift+D disband, 1 to 4 the orders listed for a caravan, an envoy or an aircraft.
  - Settlers: B found a city, R road or railroad, I farmland, M mine, L lumber camp, Shift+F fort, K clear, P plant, Shift+A auto.
  - Enter ends the turn, the arrows move the map, G grid, Shift+N names, Shift+M sound, Escape lets go. Windows: S science, T training, N nations, V government, U units, Shift+S game, H or ? help.
  - Each button shows its key.
- **Clicking a city.** One click on a city of yours selects a unit there: the first that waits for orders, or else one with Movement left, or else the first. Clicking again goes through the others. A double click (two within 0.4 seconds, `DOUBLE_TIME` in `src/render/mapView.ts`) opens the city screen, and so does O.
- **How units are drawn.** `src/render/unitArt.ts` and `src/render/unitSprites.ts`. A unit's picture is a counter in the middle of its hex, with the corners cut, and the land shows round it. The marks for a stack stay in the top point of the hex. A fortified unit is drawn greyed (`fadedPixels`). Which unit of a stack is drawn is in `src/ui/stacks.ts`: the selected one, or else the first that is not fortified.
  - Units fortified in a city are not drawn: the city shows, with a small mark for each unit inside. Select one and it is drawn until it is let go.
- **The manual** tells all of this in its chapter on the controls, and the city screen marks each unit in it "fortified" or "on sentry".
- **Saves.** The format is still version 11 and older games open. In one, the player's units start awake and the rivals' units keep the bonus they had.
- **Tests.** `tests/orders.test.ts`, and the fortifying tests in `tests/battle.test.ts`. 580 tests pass.
- **My own choices, to confirm or change.**
  - The turn can be ended while units still wait: the button only looks different. Civ 1 holds the turn until every unit has acted.
  - The +50% counts from the turn after the order, and only if the unit spent no Movement in the turn it was given. A unit told to fortify as its first act has it when the rivals move.
  - A fortified unit of a rival is greyed too, and rivals' units fortified in their cities are inside them, with the same marks.
  - A click on an empty city of yours with a unit selected elsewhere sends the unit in, after 0.4 seconds, so that a double click can open the city and move nobody.
  - Escape lets go of the selected unit, and the game does not go to another until an order is given or the next unit is asked for.
- **Not done.**
  - Re-arming a unit has no key: it needs a weapon chosen from a list.
  - Keys are not shown for touch screens, and there is no way to give a step by key to a whole stack: the key moves the selected unit.

**After 1.0: the rivals keep Defenders in their cities and send Attackers out (built, published).** Decision 115. Asked for before the rivals are trained again.

- **What was wrong.** Counted in games of the Marshal against itself (`node tools/roles.ts`, new): 38% of a rival's units in the field were Defenders, a fifth of its cities had no Defenders in them, and half its Rangers stood in cities. Its shopping lists gave the field army a Defender one time in four (the Fortress-builder two in four), and a city took whatever unit stood in it for its guard.
- **Now.**
  - **Cities order Defenders.** A city with fewer Defenders than the nation keeps in each orders them (`defendersIn` in `src/engine/ai/economy.ts`). One with none orders them before anything else, as an empty city does: the soldiers that took it are wanted back in the field.
  - **The field gets none.** Where a shopping list says `guard`, the field army gets Attackers on foot.
  - **Who stays.** A Defender stays in a city that has too few other Defenders. Rangers stay only while nobody else is there. Between units that defend equally the capital's guard is Defenders (`garrisons` and `guardsOf` in `src/engine/ai/skirmishAi.ts`).
  - **Rangers** are one unit in ten raised for the field (`RANGERS_EVERY`, 4 before). A rival that makes for a weapon raises them with that weapon; it raised none before.
  - **Fortifying.** Every land unit that ends a rival's turn in one of its cities is fortified, also one that marched in that turn (`fortifyRested`). The +50% still waits a turn, so no fight comes out differently.
  - `mixed: true` in a playbook is the old way, kept so the two can be set against each other (`+mixed` in the duel tool).
- **Counted afterwards**, nations at war, 24 games each:

| | The Marshal | The Marshal making for lances, then rifles |
|---|---|---|
| Of the units in its cities: Defenders | 82% | 87% |
| Of the units in its cities: fortified | 100% | 100% |
| Of the units in the field: Attackers | 92% | 92% |
| Of the units in the field: Defenders | 1% | 6% |
| Defenders that stand in cities | 99% | 98% |
| Attackers that are in the field | 79% | 72% |
| Rangers that are in the field | 82% | 72% |
| Rangers, of all units | 3% | 1% |

  - The Attackers and Rangers still in cities are mostly alone in a city they have just taken, waiting for its Defenders. At peace the field army goes home, and then most of every type stands in cities.
- **No weaker for it.** New against old, 400 games each: the Marshal 0.519, the Marshal making for lances and rifles 0.505 (0.500 is even).
- **Lances, then rifles, under today's rules.** Attackers with lances and then with rifles, Defenders with the same weapons in the cities (`players/attackers-lances-rifles.json`), against the Marshal: 0.778 with four nations (400 games: won 308, lost 88) and 0.851 with six on standard worlds (120 games: won 92, lost 12).
- **Tests.** 582 pass.
- **My own choices, to confirm or change.** One in ten for Rangers. That the Fortress-builder's field army is now Attackers and guns: its cities still keep two Defenders each where the others keep one.

**After 1.0: guards' own weapons and three light tactics (built, published).** Decisions 115 and 116. Asked for as the last things before the night of training. Each is a number in the playbook, left out for a rival that plays as before, so the trainer can turn any of them up, down or off.

- **Guards' weapons.** A city's Defenders carry the hand weapon that defends best of those the nation knows, not the weapon its field army makes for (`unitOrder` in `src/engine/ai/economy.ts`). A rival that makes for lances holds its cities with spears, and later with rifles. A goal marked `city=` is still theirs.
- **Defenders in the field** (`fieldGuards`): this many in a hundred of the field army may be Defenders. A city that has its guard orders one for the field while the share is short, and a Defender its city can spare goes out with the rest. The night starts it at 0 and may take it to 25.
- **Guards by what a city sees** (`guardNear`, `guardQuiet`; `src/engine/ai/guard.ts`). A city that sees a unit of a nation it is at war with within 3 hexes wants more Defenders, and one that sees none wants fewer, never fewer than one. A Defender a city can spare goes to the nearest city within 8 hexes that is short. The night starts at one more and one fewer.
- **Not stacking** (`stackShy`). Choosing where to stop on its way, a land unit counts a hex where others of its nation stand, outside a city, as that much Movement farther off. The night starts at half a Movement: enough to choose the empty hex of two equally near.
- **Settlers and fights** (`settlersShy`). Settlers with an enemy unit in sight within that many hexes make for the nearest city of their nation, and they found no city on a site that near one: they wait, and are not disbanded for it. The night starts at 2 hexes.
- **Measured before the night**, 400 games each against the rival with lances then rifles and none of these (0.500 is even): all four together 0.551; the guards alone 0.531; not stacking alone 0.511; the Settlers alone 0.499; one Defender in ten in the field 0.506. None hurts, and together they help a little.
- **The cost of the guards' own weapons.** The rival with lances then rifles scored 0.778 against the Marshal while its Defenders carried lances, and 0.736 with their own weapons (400 games each, give or take 0.025).
- **The night trainer** is `tools/night.ts`: the tournament tool with these five numbers added to the 36, 24 variants of 40 games each, the best six averaged, and the best champion measured against the starting table remembered and gone back to if the champion falls well behind it.

**After 1.0: the night of training, 7 December 2026 (tables made, nothing installed in the game, nothing published).** Decision 117. Three rounds of two hours with a check after each, run on its own. All scores are of games played to the end, 0.500 is even, and 400 games are sure to about 0.025, 120 games to about 0.045. "Six nations" is six nations on standard worlds; the rest are four nations on small worlds. The folders `night-1`, `night-2` and `night-3` hold each round's tables, report and check.

- **Round 1** (03:18 to 05:14, 332,080 games, from `players/night-start.json`: the Marshal making for lances and then rifles, with the light tactics at their starting numbers).
  - **Its champion** (`night-1/final.json`) against the table it started from: 0.634 (400 games), and 0.698 with six nations (120). Against the Marshal: 0.871 (400), and 0.901 with six nations (120). Before the round the starting table scored 0.736 against the Marshal.
  - **The roles held.** Nations at war: 78% of the units in their cities are Defenders, all fortified; 95% of the field army is Attackers, 2% Defenders, 3% Rangers; 99% of Defenders are in cities. Defenders carry spears, the field army lances and later rifles.
  - **The light tactics neither help nor hurt in the trained table**, each within what 400 games can tell: the table against itself without Defenders in the field 0.501, without the guards by what a city sees 0.510, without the dislike of stacks 0.486, without the Settlers' caution 0.492, without all of them 0.512. None was dropped. The round moved Defenders in the field from 0 to 4 in a hundred, the dislike of stacks from 0.5 to 0.22, and the Settlers' caution from 2 hexes to 1.
  - **What else it moved:** no field army besides the one per city, one unit at war in place of two, a smaller reserve of money (107 to 89) and almost nothing held in hand (16 to 3), Settlers every third unit in place of every second, the Aggressor at war sooner (95 to 79) and the Trader later (85 to 108).
  - **What was wrong with the trainer.** All the gain came in the first 64 generations of 328. The candidates, each with all 41 numbers nudged, scored 0.38 on average where a copy of the champion would score about 0.53: about twenty of the numbers are small whole numbers (guards per city, field units per city), and a nudge moved several of them a whole step in every candidate. And the champion remembered as best had been lucky on its 200 games (0.668, really 0.624), so the champion was put back to it 54 times and the round went round in a circle.
- **The change before round 2** (the trainer only, not the game). A candidate now has one, two or three numbers changed and the rest left alone. The two candidates that score best in the generation's 40 games then play the champion itself on 150 new worlds, 300 games each, and one takes the champion's place only if it scores 0.530 or more. Nothing is averaged and nothing is put back. The search for city sites may now reach 15 hexes (it stood at the edge of its range, 12).
- **Round 2** (05:18 to 07:13, 333,920 games, from round 1's champion).
  - **Its champion** (`night-2/final.json`) against round 1's: 0.599 on the trainer's 400 new games and 0.568 in the check's 400. Against the night's first table: 0.701 (400), and 0.683 with six nations (120). Against the Marshal: 0.900 (400), and 0.922 with six nations (120).
  - **The new method worked as meant, and showed the numbers are nearly settled.** The candidates scored 0.47 on average in place of 0.38. Of 424 candidates tried against the champion only 13 took its place, each by 0.531 to 0.551, and several of those steps undid an earlier one (the extra guard in sight of an enemy went off, on and off again). What it kept: no standing field unit per city but one besides, war declared less readily (the chance a turn from 13 to 4, the Aggressor from 79 to 117), less money kept back (reserve 89 to 73, nothing in hand), Settlers every second unit again, and the Fortress-builder's cities with one Defender in place of two.
  - **The roles are cleaner still.** Nations at war: 91% of the units in their cities are Defenders, all fortified; 95% of the field army is Attackers, 2% Defenders, 3% Rangers; 87% of Attackers and 93% of Rangers are in the field.
  - **The light tactics still make no difference that 400 games can tell:** without Defenders in the field 0.499, without the guards by what a city sees 0.500, without the dislike of stacks 0.515, without the Settlers' caution 0.502, without all 0.517. None was dropped.
- **Variants tried before round 3**, each the round 2 champion with one thing changed, 400 games against the champion:

  | The change | Score |
  |---|---|
  | Tanks after rifles | 0.505 |
  | Javelins on horseback before lances | 0.571 (0.627 with six nations, 120 games) |
  | The horse line: javelins, lances, sabre and pistol, tanks | 0.568 |
  | All its Trade it may to science (80% and 100% play the same) | 0.450 |
  | No Rangers | 0.507 |
  | Rangers one in five | 0.507 |

  Tanks after javelins, lances and rifles scored 0.507 against the same without them, and 0.535 with six nations (120 games).
- **The change before round 3.** The rival makes for javelins on horseback, then lances, then rifles, then tanks (`players/night-3-start.json`). The javelins are a clear gain; the tanks cost nothing in these games and give the rival something to make for in a long game. This adds to the path asked for (lances, then rifles); it does not replace it. Rangers stay at one in ten: more or none makes no difference. The trainer is unchanged.
- **Round 3** (07:22 to 09:18, 304,240 games, from `players/night-3-start.json`).
  - **It found nothing more.** The champion changed 4 times in 194 generations, and the final table (`night-3/final.json`) is level with the table the round started from: 0.504 on the trainer's 400 new games, 0.480 in the check's 400. The numbers are settled; all of round 3's gain is the javelins added before it.
  - **The final table** against the night's first table: 0.796 (400), and 0.738 with six nations (120). Against the Marshal: 0.937 (400), and 0.966 with six nations (120).
  - **The roles.** Nations at war: 88% of the units in their cities are Defenders, all fortified, with spears and clubs; 93% of the field army is Attackers, 3% Defenders, 3% Rangers, with lances, javelins on horseback and later rifles; 98% of Defenders are in cities, 81% of Attackers and 77% of Rangers in the field. At peace nearly everything stands in the cities (96%), fortified.
- **What the night did with the light tactics.** None ever made a difference that 400 games could tell, for or against, so none was dropped as hurting; but the tournament wore three of the four down to almost nothing.
  - **Defenders in the field:** from 0 to 4 in a hundred. That lets a Defender out only when the field army is two dozen strong, so in the count 2% to 3% of the field army is Defenders.
  - **Guards by what a city sees:** the extra Defender in sight of an enemy went to 0 in round 2. The one fewer on a quiet border stands at 1 but changes nothing, because every personality now keeps one Defender a city and a city never keeps fewer than one. Put back at one more, the final table scored 0.493 against itself without it (400 games) and 0.466 with six nations (400 games): a small cost, if any. The table with it on is kept as `night-3/levels/champion-guard.json`.
  - **Not stacking:** from half a Movement to 0.22. Still on, lightly.
  - **Settlers and fights:** from 2 hexes to 1. Still on, lightly.
- **Five tables for the difficulty levels** (`night-3/levels/level-1.json` to `level-5.json`; made with `tools/blend.ts` and `tools/night-levels.sh`). Level 1 is the 1.0 table, as today. The rest were chosen from ten candidates so that each beats the one below by about the same.

  | Level | What it is | Against today's same level | The same, six nations | Against the new level below | Against the 1.0 table |
  |---|---|---|---|---|---|
  | 1 | The 1.0 table | the same table | the same table | none | the same table |
  | 2 | The numbers 35% of the way to the final table, making for lances | 0.648 | 0.661 | 0.622 | 0.622 |
  | 3 | The numbers 70% of the way, no weapons to make for | 0.788 | 0.756 | 0.625 | 0.806 |
  | 4 | The numbers 70% of the way, making for lances | 0.833 | 0.819 | 0.724 | 0.900 |
  | 5 | The final table: javelins on horseback, lances, rifles, tanks | 0.937 | 0.966 | 0.737 | 0.944 |

  Today's levels 2 to 5 scored 0.576, 0.632, 0.725 and 0.797 against the 1.0 table. Other candidates, against the Marshal with four nations: the numbers alone 35% of the way 0.250, 50% 0.278, 60% 0.606, 70% 0.635, all the way 0.711; all the way with rifles only 0.770; 50% with lances 0.427, 60% with lances 0.817; all the way with lances only 0.903. The step between 50% and 60% is where several small whole numbers change at once (one guard a city at home in place of two, no standing field unit a city).
- **Nothing is installed.** The game still plays today's levels. To install, the five tables would replace `src/engine/ai/trained.ts`, and the manual's words on the rivals would need the weapons path.
- **My own choices, to confirm or change.** The trainer's change of method after round 1. Javelins before lances and tanks after rifles in round 3, added to the path asked for. Leaving the extra border guard off in level 5, as the tournament left it. The five tables: level 3 makes for no weapons though level 2 makes for lances, because that gave the evenest steps. Every new level is harder than today's of the same number; level 2 is about as strong as today's Marshal (0.461 against it).
- **Not done.** The night's rivals were not tried against a person, in the browser, or on large worlds. Nothing was measured with the sea or the air mattering more than on these worlds. No tests were added: the game's rules and the rivals' code did not change after the night began, only the trainer and the tables.

**After 1.0: a click on a loaded ship takes the ship (built, published).** Decision 120. A click on a hex of your units took one that waits for orders, or else one with Movement left: on a ship that had moved, that was a soldier aboard. At sea the ship is now taken first, and further clicks on the hex go through those aboard (`shipTaken` and `tapOrder` in `src/ui/stacks.ts`, used by the click in `src/ui/App.tsx`). In a port nothing changes. Two tests added in `tests/orders.test.ts`; 585 pass. Not tried by hand with a loaded ship in the browser.

**After 1.0: Settlers take an empty city (built, published).** Decision 119. Reported as a bug: Settlers could be walked into an enemy city with nobody in it, stood there, and the city stayed the enemy's. Asked whether to keep them out or let them take it: let them take it. `canCapture` in `src/engine/units/movement.ts` is now true for every land unit; a ship or an aircraft still needs an Attack. The manual says so. The test in `tests/cities.test.ts` that Settlers take nothing is turned round. 583 tests pass.

**After 1.0: stronger early defence and the discoveries spread out (built, published).** Decision 118. Asked for after the night's games turned out short: the night's level 5 against itself ended half its games by turn 140 on small worlds, and in rival games every weapon was known by about turn 400 to 450.

- **Spears** defend at 3 (were 2). **Pikes** defend at 6 (were 4) and come with **Drill**, which needs Bronze working only, in place of Feudal levy. No hand weapon defends better than the pike until the rifle (8). Feudal levy brings nothing of its own now; it still leads to Standing army.
- **A discovery costs by the square** of how many a nation has made: `DISCOVERY_COST` (2) for its first, four times that for its second, nine times for its third (`discoveryCost` in `src/engine/science/science.ts`). It was 14 more each time. The first ten cost 770 in all, as before; the fiftieth alone costs 5,000. The Science window and the manual say so.
- **What a rival knows at turn 600** (six nations on standard worlds, nations still in play; 66 discoveries in all):

  | | Middle nation, before | Leading quarter, before | Middle nation, now | Leading quarter, now |
  |---|---|---|---|---|
  | The Marshal | 53 | all 66, by turn 450 | 30 | 44 to 53 |
  | The night's level 5 | all 66, by turn 450 | all 66, by turn 400 | 35 | 58 to 64 |

  The leading rivals end at two thirds to nine tenths of the tree and the middle ones at about half. At a cost of 3 the leaders ended at 36 to 38, too few, so 2 stands. The two figures for "now" are two runs of 84 games.
- **When weapons arrive now** (the middle nation of those that learn it). The Marshal: spears turn 10, pikes 196, lances 319, muskets 399, rifles 451, tanks 527, modern tanks 551. The night's level 5 with pikes for its cities added to what it makes for: pikes 38, lances 81, rifles 252, tanks 373, modern tanks 538. Before, the Marshal had rifles at 324 and modern tanks at 396; level 5 had rifles at 197 and tanks at 266.
- **How long games last now** (200 games, four nations on small worlds, unless said):

  | | Half over by, before | Half over by, now | Ran to turn 600, now |
  |---|---|---|---|
  | The night's level 5 against itself | 140 | 189 | 2% |
  | The Marshal against itself | 201 | 286 | 18% |
  | Level 5, six nations on standard worlds (100 games) | 230 | 323 | 22% |

  The rival that rushes with lances is still short of the turn 250 asked for.
- **More Defense does not get it there.** Tried and put back: pikes at 5 in place of 6 (half over by 193 against 187), spears at 4 (176), and for a test only spears at 5 with pikes at 9 (206). The rival does better without pikes than with them even then (0.594 with pikes at 6, 0.619 at 9, for the table that skips them), and two Defenders a city lose to one (0.177).
- **Why: cities fall empty.** Counted over 200 games each, who was in a city when the turn of the nation that took it began:

  | | Cities taken a game | Nobody armed inside | One unit | Two or more |
  |---|---|---|---|---|
  | The night's level 5 | 27 | 42% | 56% | 2% |
  | The same with pikes | 31 | 55% | 44% | 1% |
  | The Marshal | 44 | 69% | 28% | 3% |

  (These counts, and the duels in the line above, were run with the cost at 3, before it was set to 2.) A city changes hands some thirty times a game, and about half the time nobody is in it. What its one guard carries decides little. This is the rivals' play, not the weapons: it is for the next step, with the training.
- **The rivals' tables are not retrained.** The night's five level tables were made for the old weapons and pace. Today's installed levels play by the same tables as before with the new figures.
- **Tests.** 583 pass: the two on the cost of a discovery rewritten, one added for spears and pikes.
- **My own choices, to confirm or change.** Drill as the discovery for pikes. Spears 3 and pikes 6. The square as the shape of the cost, and 2 as its number. Reading "three quarters of the tree" as the leading rivals, not the middle one.
- **Not done.** Not tried by hand through a whole game. The other weapons are unchanged. Nothing about the rivals' play was changed.


---

## 1. The game in one paragraph

You are the president and commander-in-chief of a fictional nation, from the year 1800 to the year 2000. Your cities pay for the war effort and double as marketplaces where you buy soldiers and weapons. Instead of a science track you manage a ten-seat cabinet of officials: inventors who create weapons, generals who create tactics and lead troops, and advocates who run the home front. Every military unit is assembled from three parts (its soldiers, its weapon and its commander), and you fight computer-run rival nations turn by turn on a hexagonal map.

### Design pillars

1. **Commander-in-chief first.** Cities exist to fund and supply the army, and you run them the simple Civilization way: citizens work the land, Settlers improve it and found new towns, and you set one tax rate and buy buildings. There are no wonders and no science slider.
2. **Every unit is a build.** Soldiers × weapon × commander. Changing any one part changes how the unit fights.
3. **People are the tech tree.** Progress comes from who sits in your ten cabinet seats, and those people age, retire and die.
4. **Markets, not build queues.** You shop for an army in your own cities. Prices move and cities specialize. *(No arms dealers: decision 78.)*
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
| 2 | Battles | Quick resolve on the map | Fights resolve in a second or two. Each unit carries a standing tactic you set in advance. *(Standing tactics dropped by decision 36.)* |
| 3 | Stacking | Up to 3 units per hex | Small mixed stacks. |
| 4 | Forces | Land, sea and air | Built in that order, each as its own milestone. |
| 5 | World | Fully fictional | Invented nations, flags and names on generated maps. |
| 6 | Advocates | Specialist ministers | Each holds one portfolio and gives a nation-wide bonus. |
| 7 | Tactics | Whole army, creator gets a bonus | New tactics unlock for the nation. The general who created one has mastery of it. *(Mastery dropped by decision 36.)* |
| 8 | Marketplace | Full trading economy | Moving prices, city specialties, selling surplus, foreign designs from arms dealers. *(Dealers and foreign designs dropped by decision 78; prices made simple by decision 76.)* |
| 9 | Cities | Capture only, light upgrades | Nobody founds cities. Each has a specialty industry and a few military upgrades. *(Changed by decisions 38 to 40.)* |
| 10 | Officials | Careers of 20–30 years | Officials age, retire and die. Generals in the field can be killed or captured. |
| 11 | Diplomacy | Simple war and peace | Each pair of nations is at war, at peace or allied. *(Alliances dropped by decision 80.)* |
| 12 | Nuclear weapons | Left out | The weapons tree ends with jets, guided missiles and precision weapons. |

From your follow-up on 3 December 2026:

| # | Topic | Your choice | What it means for the game |
|---|---|---|---|
| 13 | Game length | 800 turns, one turn every three months | A year is four turns. Careers of 20–30 years last 80–120 turns. |
| 14 | Winning | Dominant Superpower (80% of all cities) or highest score in 2000 | There is no separate capital-conquest rule. *(The end in 2000 is built: decision 83.)* |
| 15 | Generals' tactics | Every general is always developing or improving one tactic | Tactics have levels. Progress is slow on its own and faster from winning battles. *(Changed by decision 36: the general has the levels, not the tactic.)* |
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

From the unit and battle design on 3 December 2026:

| # | Topic | Your choice | What it means for the game |
|---|---|---|---|
| 30 | Battles | Civ 1 style: a unit either wins completely or is destroyed | One fight, one side destroyed. No strength, morale, partial losses or retreats. The attacker's chance is Attack ÷ (Attack + Defense). |
| 31 | Unit numbers | Every soldier and weapon pairing has one Attack, one Defense and one Movement | No separate attack values by target. A weapon that is unusual against something says so in a short rule. |
| 32 | Soldier types | No more than twelve, each plainly good at one thing, and any type can use any weapon | Eleven types. A type using a weapon it is not trained on takes a large cut: 50% with simple gear, 90% with machines. |
| 33 | No-risk attacks | A ship attacking the shore and a plane attacking the ground cannot lose | The same roll is made. A loss means nothing happens. A plane attacking a ship counts too. |
| 34 | Supply | Most units need none. A few ground weapons count turns away from home; ships and planes count attacks. | A vehicle that does not reach one of your cities in time is destroyed. A ship or plane out of attacks can only move and is destroyed if attacked. Ships refill free in port; planes pay to refill on landing. |
| 35 | The three lists | Soldiers, weapons and generals approved as drafted, with the aircraft carrier's Defense raised to 30 | Section 3.3 holds all three. The numbers are starting values to tune. |
| 36 | Generals | They give Attack and Defense bonuses, never Movement, and develop a tactic only at a very high level | Seven types (the Marcher is gone). A general gains levels from time in office and from every fight the nation wins. Each general has one fixed tactic, shown when you hire them and developed at level 5. It then belongs to the whole nation for good. There are no stances to set per unit, no tactic levels and no mastery. |
| 37 | Tactics | Special abilities come from generals: ambush troops, woods cover, tracked vehicles over mountains, bombing roads and railroads, suicide attacks by aircraft | Twelve tactics (section 3.10): your five and seven more in the same spirit. |
| 38 | Inventors | Everything new for the army except tactics | The 47 weapons, the military railway, gas shells and the gas mask. Barbed wire, the motor truck and the signals and sensors branch are dropped. |
| 39 | City management | Buildings in each city, working the land, taxes and unrest, and founding new cities, all bought with money | Section 3.6. The marketplace stays; there are no build queues. |
| 40 | Settlers | Settlers improve the land as in Civ 1, by your order or on auto for a city | They also found cities, and they replace Engineers. A city on auto picks its own worked hexes. |
| 41 | Citizens | A city's size is its count of citizens, each working one hex, as in Civ 1 | Replaces a population counted in people. Tax is paid per citizen, Settlers take one citizen with them, and a citizen with no hex left is idle but still pays tax. |
| 42 | Bombing a city | A successful bombing reduces the city's citizens, and so its worked hexes, by 1. A city bombed below one citizen disappears. | An aircraft spends an attack on the city. Only a success costs the city a citizen. Cities can be wiped off the map this way. |
| 43 | Waterworks | A city can reach 10 citizens without one | The Waterworks is needed to grow past 10. |
| 44 | Unrest | It rises as a city gets bigger, and certain buildings appease it | +1 unrest for every 4 citizens. The Courthouse, Theater and Stadium each take some away. |
| 45 | Sea and air extras | Hidden submarines come back. Bombing a city's industry, paratroop drops, naval mines and landing craft do not. Aircraft land in any city or on a carrier. | A submarine is seen only by an enemy unit one hex away. The Airfield building is removed. |
| 46 | Unit pictures | Soldier with the weapon, on a hexagon of the nation's color | With a hand weapon or a horse, the unit is a figure dressed by its soldier type, carrying the weapon. With a gun, vehicle, ship or aircraft, it is the machine, with the soldier type's head as a small badge in the corner. Every pairing is put together from the two parts. As in Civ 1, the color behind the unit shows whose it is; here it is a hexagon the size of a map hex, not a square. *(Replaces the layered counter of decision 16.)* |
| 47 | No dates on weapons | Weapons and other inventions have no year. They come in a fixed order, each needing the one before it, as in Civ 1. | The Year column is gone from every weapon table, and a design's name carries no year. Research no longer costs more ahead of a date. The game's own calendar (1800 to 2000) is unchanged. |
| 48 | Selecting and moving | One click does both. A click on a hex with your unit selects it, and a bright green ring turns round the edge of its hex. A click on another hex sends the unit there if it is allowed to go. | A click on your own units always selects them; to move in with them, right-click (press and hold on a touch screen). Hexes the unit may reach carry a small green dot. Clicking the selected hex again picks the next unit of the stack. The skirmish milestone is built in four published steps: Move, Fight, Opponent, the rest. *(Replaces "right-click to move" in section 3.14.)* |

From building the fight on 3 December 2026:

| # | Topic | Your choice | What it means for the game |
|---|---|---|---|
| 49 | Attacking | A click on an enemy beside the selected unit attacks at once, with no odds shown first | Exactly Civ 1: no preview and nothing to confirm. The report after the fight gives the Attack, the Defense and what raised it, the attacker's chance, and who was destroyed. *(Replaces the preview and the confirm step of section 3.5.)* |
| 50 | Zones of control | Civ 1's rule | A unit may not step straight from one hex beside an enemy unit to another hex beside an enemy unit. Otherwise it moves and attacks freely, so it can come up to the enemy and attack in the same turn. As in Civ 1, the rule does not stop a unit joining its own side on a hex. *(Replaces "moving next to an enemy ends your movement" and assumption 26.)* |
| 51 | Losing a stack | All destroyed, as in Civ 1 | When the defender of a stack is destroyed, every unit on its hex is destroyed with it, unless the hex is a city or a fort, where only the defender is lost. Stacking in the open is a risk. *(Replaces assumption 20.)* |
| 52 | Fog of war | A black map, as in Civ 1 | The world starts black. Your units uncover the land they see, and land once seen stays on the map for good; it is not dimmed afterwards. Enemy units are drawn only while one of your units can see them. *(Replaces the "remembered" state of section 3.2.)* |
| 53 | Sight | 1 hex, as in Civ 1 | A unit sees the hexes beside it. From hills it sees 2 hexes, from a mountain 3. Units in forest or jungle are seen only from the hex beside them. |
| 54 | Winning a skirmish | Destroy the enemy army | The side that loses its last unit loses. (The full game's ways to win are in section 3.13.) *(Since cities have owners, a nation is out when it loses its last city, and a nation with a city and no units plays on: assumptions 51 and 52.)* |
| 55 | The enemy in a skirmish | Hunts you, keeps a guard at home | Two units stay dug in at its capital. The rest march toward your army and your capital, and attack when their chance is fair. *(Since cities have owners, the hunters also take cities: assumption 54. Since money, it buys more of them: decision 70.)* |
| 56 | Vehicles in the skirmish | The rule only, no vehicle yet | The count of turns away from home is built and tested, but the skirmish armies stay as they are. Vehicles come when you can build your own units (milestone 4). *(Units can now be bought, but only with the weapons a nation starts with; the first vehicles need inventors, milestone 5.)* |
| 57 | Wrecking | One thing, the whole turn, as Civ 1 | One Wreck order wrecks one thing and uses up the unit's Movement for the turn. The improvement or fort goes first; then a railroad, which leaves its road; then the road. |
| 58 | What wrecking leaves | Nothing, as Civ 1 | What is wrecked is simply gone. Settlers build it again in the usual number of turns. *(Replaces "it stays wrecked until Settlers mend it".)* |
| 59 | The enemy and wrecking | Only you wrecked in the skirmish | The enemy army only marches and fights. It can learn to wreck in milestone 4, when wrecked land costs a city its income. *(Built after milestone 4: a hunter that holds its ground beside one of your units wrecks the farmland, mine or lumber camp it stands on, if that land belongs to a city of another nation. See assumption 79.)* |
| 60 | Attack numbers | Raised: they were too low | Every weapon's Attack is up by half, rounded (musket 4 to 6, sabre and lance 6 to 9, field gun 8 to 12). Defense is unchanged. Infantry against infantry in the open is now 60%, against dug-in infantry 50%, and against infantry dug in on hills 43%. *(You asked for the rise; the size of it is mine, picked with the simulator: assumption 48.)* |
| 61 | When the enemy attacks | A sliding chance | The better a hunter's chance to win, the likelier it is to attack. It need not be a straight line. *(The curve is mine: assumption 49. Replaces "attack when their chance is fair" in decision 55.)* |

From starting cities and money on 4 December 2026:

| # | Topic | Your choice | What it means for the game |
|---|---|---|---|
| 62 | Building milestone 4 | Five published steps | 1 Owning and capturing cities. 2 Money and buying units. 3 Citizens, land, unrest and buildings. 4 Settlers. 5 Saving the game and the 80% victory. Each is published and tried before the next begins. *(Changed by decision 66.)* |
| 63 | Nations for now | Two: you and one rival | The other nations, and diplomacy with them, come with milestone 7. |
| 64 | Cities at the start | The capital only, as Civ 1 | Each nation begins with its capital. Every other city on the map is a free city. *(Replaces "a capital and two towns" in section 3.6.)* |
| 65 | Free cities | Undefended | A free city has no garrison. The first unit to walk in takes it, yours or the enemy's. |

From finishing cities and money on 4 December 2026:

| # | Topic | Your choice | What it means for the game |
|---|---|---|---|
| 66 | The rest of milestone 4 | Build steps 2 to 5 at once, then publish | The four steps were built together and are published as one, without a try of each in between. |
| 67 | The Year control | The date replaces it | Every game starts on the 1800 picture of its world. The top bar shows the date ("Spring 1803"), which moves on three months with every turn. The land changes only through play: Settlers, wrecking and new cities. The planner's later years (railroads, bigger cities) are no longer shown. *(Settles assumption 14.)* |
| 68 | Training | All four levels, with promotion | Conscript (80% of a Regular's Attack and Defense), Regular, Veteran (120%) and Elite (140%). A unit is promoted by winning fights. |
| 69 | Money | 6 from a citizen, 6 for a unit | A citizen pays 2 for every 10% of tax, so 6 a turn at the 30% the game starts on. Every unit costs 6 a turn in upkeep. *(The starting treasury of 150 is mine: assumption 57.)* |
| 70 | The enemy and the new rules | Everything, Settlers included | The enemy earns tax and pays upkeep, buys units and buildings, buys Settlers, improves its land with them and founds cities. *(How it chooses is mine: assumption 72.)* |
| 71 | Building milestone 5 | All four steps at once | The cabinet itself, generals and the commander slot, inventors and new weapons, advocates and the enemy's cabinet are built together, with no try in between. |
| 72 | What an official costs | Better ones cost more | Every official has one ability from 1 to 5. The fee to hire and the salary each turn both rise with it. |
| 73 | Old units and new weapons | Re-arm in a city for a price | A unit standing in one of your cities can be given another weapon you have for that weapon's price. It keeps its soldiers, its training and its wins. |
| 74 | Subordinates | You choose for each unit | Every unit has a commander slot: nobody, a general in person, or a general's subordinate. You pick it when buying (the shop remembers your last pick) and can change it on the unit's card. |
| 75 | Building milestone 6 | One big build | Markets, recruits, depots, loot, mercenaries, the new buildings and the enemy's trading are built together, with no try in between. |
| 76 | How prices move | One stock number | Each city holds a small stock of each weapon, and the price depends only on how many are left: the fewer, the dearer. A city's industry decides what it stocks most of and makes fastest. War raises prices by itself, because buying empties the stocks. *(This replaces the four-part price formula first planned in section 3.7.)* |
| 77 | Recruits | One pool per city | Each city has a number of recruits, larger in a bigger city and in a Farming city. Every unit bought takes one, and they come back slowly. An empty city raises no soldiers until they do. |
| 78 | Arms dealers | None: you trade inside your own nation | "Free cities are not the arms dealers. You buy and sell inside your own civilization, not opponents or free cities." A city's market serves only the nation that holds it. *(This changes decision 8 and pillar 4: there are no foreign designs to buy. A foreign weapon reaches you only by being taken, in a fight or with a city.)* |
| 79 | Building milestone 7 | One big build | The roster, the new-game screen, war and peace, personalities, difficulty levels and the background worker are built together, with no try in between. |
| 80 | Diplomacy | The Civ 1 way | "You are at war with a nation until you meet it. On meeting, its leader offers peace or demands money for it. At peace neither side may attack the other or walk into its cities; either may declare war again. No alliances." *(This changes decision 11, and drops the plan's cities as peace terms, grudges and opinions.)* |
| 81 | How many nations | You choose | "The new-game screen lets you pick 1 to 7 rivals, as Civ 1 did, up to the number of capitals the world has." |
| 82 | Difficulty | Five levels, as Civ 1 | Each level changes only the computer nations' income and prices, never what they can see. The middle level is even. *(The names and figures are mine: assumption 134.)* |
| 83 | The end in 2000 | A mixed score | You reported that the game ran on past 2000, and chose the mixed score over "most cities" and "most citizens". The game ends when the calendar reaches the year 2000, and the nation with the highest score wins. Built now, ahead of milestone 8. *(The points are mine: assumption 147.)* |
| 84 to 96 | The new course | A civilization game in 600 turns | Your answers of 5 December 2026. They are listed in section 0.1 and change the decisions named there. |

**Deliberately not in the game:** wonders, a science slider, nuclear and biological weapons, online multiplayer. *(Wonders and a science setting come in with the new course: decisions 86 and 94. Nuclear weapons stay out: decision 87.)*

---

## 3. How the game plays

### 3.1 A turn

You move, then each rival nation moves. At the start of your turn the game runs a fixed sequence:

1. **Money.** City funding comes in; unit upkeep and official salaries go out.
2. **Cities and markets.** Citizens bring in Food and Materials, cities grow or shrink, each city's mood is worked out, Settlers carry on with their work, and city stocks refill and prices update.
3. **Research.** Inventions advance and generals gain experience; a finished invention or a newly developed tactic is announced.
4. **People.** Officials age; some retire or die; the candidate pool refreshes.
5. **Army.** Movement resets; units that stayed put are dug in; ships in port and aircraft at their base refill their attacks; each vehicle away from your cities counts one more turn.

Then you act in any order (move and attack, shop in cities, manage the cabinet, pick research, talk to other nations) and press **End Turn**.

**Built so far (milestone 4).** Each nation's turn starts with: the tax comes in and the upkeep goes out; its cities bring in Food, eat, and grow or starve; its Settlers carry on with their work; the units it bought last turn muster; and its Settlers on auto set off. The enemy has its start, moves and rests; then the date moves on and yours begins. The game saves itself at that point. Steps 3 and 4 wait for the War Cabinet.

**Time scale:** one turn is three months, so a year is four turns and the full game is 800 turns. The first turn is January to March 1800 and the last is October to December 1999. Scores are compared when the calendar reaches the year 2000.

**Keeping 800 turns moving.** Most turns should take seconds. Units can be told to hold, fortify or stand guard so they stop asking for orders, "next unit" jumps straight to units that need attention, purchases repeat from templates, and AI turns are fast.

**What a turn might feel like: spring 1866**

1. Funding of 420 comes in; upkeep and salaries take 310.
2. Your inventor Otto Varga finishes the breech-loading rifle. It enters production as the *Varga rifle* and your gunsmith cities start stocking it.
3. Rifles are cheapest in a gunsmith town, so you buy two units of Regular Infantry there with the new rifle and put General Karl's subordinates in command. The price ticks up with each purchase.
4. You sell a depot full of captured muskets at the port for cash.
5. At the front, your stack of infantry, artillery and cavalry faces an enemy dug in behind a river. Your guns have the best Attack, so they attack first and the infantry follows.
6. You end the turn. The rivals move, and one of them offers peace.

### 3.2 The map

- **Grid:** pointy-top hexagons stored with axial coordinates (the [Red Blob Games hex guide](https://www.redblobgames.com/grids/hexagons/) is the standard reference). East-west wraparound is built into the hex code from day one because it is painful to add later.
- **World size:** 84×60 hexes (5,040 tiles). That is about 25% more tiles than the 80×50 world of Civ 1, with roughly the same shape on screen. It holds about eight nations. A Small world of 56×40 exists for quick games and testing.
- **Generated from a seed.** The same seed and settings always produce the same map, so maps can be shared.
- **Fog of war (decisions 52 and 53).** The map starts black. A unit sees the hexes beside it, 2 hexes from hills and 3 from a mountain, and the land it sees stays on the map for good. Enemy units show only while one of your units can see them, and forest and jungle hide units until you are next to them. A unit can be sent only over land you have seen.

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
| Jungle | 3 | +25% | Hides units. Impassable to wheeled vehicles. |
| Hills | 2 | +50% | +1 sight. |
| Mountain | 3 | +100% | +2 sight. Foot troops only. |
| Desert | 1 | none | Slow for wheeled vehicles. |
| Wetland | 3 | +10% | Impassable to wheeled vehicles, slow for everything else. |
| Tundra | 1 | none | Poor city income. |
| Snow and ice | 2 | none | Slow for wheeled vehicles. |
| Coast (shallow water) | ships only | none | All ships. Landing zone for attacks from the sea. |
| Ocean | ships only | none | Ocean-going ships only. |

**Map features:** rivers (crossing costs extra movement; a defender behind one gets a bonus), roads (cheap movement), railroads (fast long-distance movement between connected friendly cities once the military railway is invented), bridges (where a road or railroad crosses a river: no extra cost to cross, and the natural place for a fort), land improvements, forts (raised by Settlers), and cities.

**The settled world (built in milestone 2)**

A second pass over the finished land, the settlement planner, decides what people have built on it:

1. **Cities.** The best sites are taken one at a time: good land all around, a river, a coast. There is about one city for every 40 hexes of land people can live on, never closer than four hexes to the next, and every island with room for a town gets one. A Standard world has about 46.
2. **Capitals and regions.** About one city in six becomes a capital (eight on a Standard world), chosen to be good sites far from each other. Every city belongs to the region of its nearest capital, and the cities of a region share a style of invented name.
3. **Industry and people.** Each city takes the industry its surroundings suit (section 3.6): about a quarter of the cities each for farming, gunsmiths, foundries and shipyards, and only a port builds ships. A city starts in 1800 with 3,000 to 25,000 people (capitals have more) and grows about sevenfold by 2000, ports and river cities a little faster. (The planner counts people. Play counts citizens, section 3.6, and the cities milestone turns one into the other.)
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
| Railroad | 1830 | A tenth of the usual cost between stations you hold | Also serves as a road. Needs the military railway. |

A route runs from the middle of one hex to the middle of the next. Laying one is harder over rough land (a road over a mountain is seven times the work of one over grassland, a railroad twelve times) and a bridge costs extra, which is why both follow the valleys.

**Routes join up by themselves (decision 29).** A hex either has a road or it has not, and two neighboring hexes that both have one are connected without anyone ordering it, exactly as in Civilization. Railroads work the same way, and a railroad hex beside a road hex is joined to it by road. Nothing keeps neighbors apart: where a river runs between them the link is a bridge, and a city always has a road, so a road that passes beside a town runs into it. Because everything side by side joins, the planner lays new routes clear of the old ones except where they meet, so the map shows a network and not a web. (In play, a road or bridge that has been wrecked stays down until Settlers mend it.) The rule lives in one function (`joinRoutes` in `src/engine/map/development.ts`) that play will call whenever a road or railroad is built.

**Land improvements (starting values, in `src/data/improvements.ts`)**

| Improvement | Goes on | Needs | Gives | Built by |
|---|---|---|---|---|
| Farmland | Grassland, desert | Water next door | 3 Food to the city whose citizen works the hex | Settlers, 4 turns |
| Mine | Hills, mountain | | 3 Materials | Settlers, 6 turns |
| Lumber camp | Forest | | 3 Materials. The forest still hides units. | Settlers, 4 turns |
| Fort | Any land except mountain and wetland | | +50% defense, on top of the terrain's | Settlers, 6 turns |

- **Water next door** means a river along one side of the hex, a lake or the sea beside it, a city beside it, or a neighboring field that already has water. So farmland spreads out from rivers and coasts one hex at a time, the way irrigation does in Civilization, and dry plains far from any river stay empty.
- **Food** grows a city and its pool of recruits. **Materials** refill its weapon stocks faster. Neither is money. Improvements make a city a better place to raise an army, which is what cities are for in this game.
- A hex holds one improvement. A road or railroad can share the hex with it. A city's own hex holds none.
- **Who builds what (decision 40).** Settlers build every improvement, road and railroad, by your order or on auto for a city (section 3.6). Any unit standing on an improvement, road or railroad can wreck it (decisions 57 and 58): one order wrecks one thing and uses up the unit's Movement for the turn. The improvement or fort goes first, then a railroad, which leaves its road, then the road, and a bridge goes with its road. What is wrecked is gone until Settlers build it again. Nothing in a city can be wrecked. Wrecking is in the game now; Settlers come with cities and money (milestone 4). The data file still holds the first yields (2, 2 and 1); they become 3 with the cities milestone.
- The hex inspector already shows all of this: what stands on a hex, who works it, what it gives, and what bare land could take.

### 3.3 Units: soldiers × weapon × commander

Every unit has three parts, and all three are visible on its counter. Together they give the unit three numbers, the same three as Civilization: **Attack** (used only when it starts a fight), **Defense** (used only when it is attacked) and **Movement** (the points it can spend on moving each turn).

```
3rd Rifles
├─ Soldiers:   Guards · Veteran
├─ Weapon:     Varga breech-loading rifle  (quirk: Precise)
└─ Commander:  General Karl's subordinate  (Defender, level 3)
Attack 11.9 · Defense 16.6 · Movement 2
```

**How the three numbers are made (decision 31)**

1. **The weapon sets the base.** Every weapon has an Attack, a Defense and a Movement, and decides how the unit travels: on foot, on horseback, on wheels, on tracks, by sea or by air.
2. **The soldier type shifts them.** Each type has one obvious job.
3. **Any soldier type can use any weapon (decision 32).** A type gets the full numbers with the kinds of weapon it is trained on. Untrained, its Attack and Defense are cut by 50% with simple gear (hand weapons, horses, artillery) and by 90% with machines (vehicles, ships, aircraft). Movement is not cut.
4. **Training and the general add a percentage on top.** Everything multiplies: soldier type, the untrained cut, training, then the general.

There are no separate numbers for different targets. Where a weapon is unusually good or bad against something, it carries a short rule in words ("Defense ×3 against aircraft").

All the numbers below are starting values, to be tuned once battles are playable.

**Part 1: soldiers (type + training)**

Eleven types. Prices are multiples of Infantry (40).

*Fighting soldiers, trained on hand weapons:*

| Type | Good at | Attack | Defense | Movement | Price |
|---|---|---|---|---|---|
| Militia | Being cheap | −25% | −25% | | ½ |
| Infantry | Nothing special; the baseline | | | | 1 |
| Assault troops | Attacking | +50% | | | 2 |
| Guards | Defending | | +50% | | 2 |
| Scouts | Moving | | | +1 on foot | 1½ |
| Raiders | Ambush. Needs the Ambush tactic (section 3.10) | ×2 when attacking out of forest, jungle, hills or mountain | | | 1½ |

*Specialists, with no bonus of their own; they are the ones who can work the equipment:*

| Type | Trained on | Also | Price |
|---|---|---|---|
| Cavalry | Horses, and later vehicles such as tanks | The riders of the early game become the tank crews of the late game | 2 |
| Gunners | Artillery | | 1½ |
| Sailors | Ships | | 1½ |
| Aircrew | Aircraft | Available once the first aircraft is invented | 3 |
| Settlers | Nothing: they carry no weapon. Attack 0, Defense 1, Movement 2 on foot | Improve land, lay roads and railroads, raise forts and found cities (section 3.6) | 1½, and one citizen |

A type's own bonus still applies to a weapon it is not trained on, so Assault troops in a tank get −90% and then +50%.

| Training level | Attack and Defense | How you get it |
|---|---|---|
| Conscript | ×0.8 | Any city. Cheapest. |
| Regular | ×1.0 | A city with a Barracks. |
| Veteran | ×1.2 | Fights won, an Academy, or hired mercenaries. |
| Elite | ×1.4 | Fights won only. |

Units earn experience from the fights they win and are promoted.

**Part 2: weapon (a specific design)**

A weapon is a *design*: an invention plus the quirks of the inventor who created it. Your breech-loading rifle might be the *Varga rifle* (Precise: +10% Attack) while a rival's version is cheaper but weaker. That difference is what makes foreign designs worth buying. The tables give the numbers of the plain invention, before quirks.

47 weapons in six kinds. Weapons marked * are yours from the start. Weapons carry no dates (decision 47): each list is in order, and an inventor must finish one weapon before starting the next one down. Prices are on a scale where Infantry soldiers cost 40.

*Hand weapons.* Trained: the six fighting types. On foot. No supply.

| Weapon | Attack | Defense | Movement | Price | Special |
|---|---|---|---|---|---|
| Musket* | 6 | 4 | 2 | 30 | |
| Rifled musket | 8 | 6 | 2 | 50 | |
| Breech-loading rifle | 9 | 8 | 2 | 75 | |
| Magazine rifle | 12 | 10 | 2 | 95 | |
| Machine gun | 6 | 16 | 1 | 140 | |
| Semi-automatic rifle | 17 | 13 | 2 | 140 | |
| Anti-tank launcher | 12 | 10 | 2 | 150 | Attack and Defense ×2 against vehicles |
| Assault rifle | 21 | 16 | 2 | 160 | |
| Modern infantry kit | 27 | 22 | 2 | 260 | |

*Horses.* Trained: Cavalry. On horseback. No supply.

| Weapon | Attack | Defense | Movement | Price |
|---|---|---|---|---|
| Sabre and lance* | 9 | 2 | 4 | 25 |
| Carbine and revolver | 12 | 5 | 4 | 60 |

*Artillery.* Trained: Gunners. On wheels unless noted. No supply unless noted. A gun attacks the next hex like any other unit: it is a high Attack with almost no Defense, so it needs another unit beside it.

| Weapon | Attack | Defense | Movement | Price | Special |
|---|---|---|---|---|---|
| Field gun* | 12 | 1 | 2 | 60 | |
| Rifled cannon | 18 | 2 | 2 | 90 | |
| Quick-firing gun | 27 | 3 | 2 | 160 | |
| Heavy howitzer | 36 | 3 | 1 | 220 | The defender gets no bonus from a city or fort |
| Anti-aircraft gun | 6 | 8 | 3 | 150 | Defense ×3 against aircraft |
| Anti-tank gun | 9 | 12 | 3 | 150 | Defense ×2 against vehicles |
| Self-propelled gun | 42 | 10 | 4 | 300 | On tracks. Home every 10 turns |
| Surface-to-air missile | 3 | 12 | 3 | 320 | Defense ×4 against aircraft |
| Guided rocket launcher | 66 | 5 | 3 | 420 | |

*Vehicles.* Trained: Cavalry. On tracks unless noted. A vehicle must reach one of your cities every so many turns or it is destroyed (section 3.5).

| Weapon | Attack | Defense | Movement | Home every | Price |
|---|---|---|---|---|---|
| Armored car | 12 | 6 | 6 (wheels) | 12 turns | 140 |
| Landship | 21 | 10 | 2 | 8 turns | 220 |
| Medium tank | 36 | 16 | 4 | 10 turns | 340 |
| Heavy tank | 45 | 24 | 3 | 8 turns | 480 |
| Main battle tank | 54 | 28 | 4 | 10 turns | 560 |
| Modern tank | 69 | 38 | 4 | 10 turns | 800 |

*Ships.* Trained: Sailors. Water only. A ship has a number of attacks, refilled free in port (section 3.5).

| Ship | Attack | Defense | Movement | Attacks | Price | Special |
|---|---|---|---|---|---|---|
| Transport* | 0 | 2 | 4 | none | 80 | Carries 2 land units |
| Frigate* | 6 | 4 | 6 | 2 | 120 | |
| Ship of the line* | 12 | 8 | 4 | 3 | 300 | |
| Ironclad | 18 | 14 | 4 | 3 | 400 | |
| Destroyer | 15 | 8 | 8 | 2 | 200 | Attack ×2 against submarines |
| Cruiser | 24 | 14 | 7 | 3 | 420 | |
| Battleship | 45 | 28 | 6 | 4 | 1000 | |
| Submarine | 30 | 4 | 5 | 2 | 300 | Attacks ships only. Hidden |
| Aircraft carrier | 3 | 30 | 7 | 1 | 900 | A base for 3 aircraft |
| Missile destroyer | 54 | 24 | 8 | 3 | 800 | |
| Attack submarine | 66 | 14 | 8 | 3 | 1200 | Attacks ships only. Hidden |

*Aircraft.* Trained: Aircrew. Movement is how far the aircraft can fly from its city or carrier and return. An aircraft has a number of attacks per flight, and each one used costs 10% of the aircraft's price to refill on landing (section 3.5).

| Aircraft | Attack | Defense | Movement | Attacks | Price | Special |
|---|---|---|---|---|---|---|
| Biplane fighter | 9 | 6 | 6 | 1 | 200 | Fighter |
| Bomber | 21 | 2 | 8 | 2 | 320 | |
| Monoplane fighter | 21 | 14 | 8 | 2 | 350 | Fighter |
| Dive bomber | 30 | 6 | 7 | 2 | 380 | Attack ×2 against ships |
| Heavy bomber | 45 | 8 | 14 | 3 | 650 | |
| Jet fighter | 36 | 24 | 10 | 2 | 600 | Fighter |
| Jet bomber | 60 | 12 | 18 | 3 | 900 | |
| Attack helicopter | 42 | 14 | 6 | 2 | 600 | Attack ×2 against vehicles |
| Multirole fighter | 60 | 36 | 12 | 3 | 1300 | Fighter |
| Stealth bomber | 84 | 20 | 20 | 3 | 2000 | Fighters cannot attack it |

**Part 3: commander (a general's type and level)**

Every general has a type and a level from 1 to 5 (decision 36). No general gives Movement. A general gives nothing to a unit outside the "Leads" column, so an Attacker on a ship adds nothing. Levels come from time in office and from the fights the nation wins, and a general who reaches level 5 develops a tactic for the whole nation (sections 3.8 and 3.10).

| Type | Leads | Bonus |
|---|---|---|
| Attacker | Land units | Attack +10% per level |
| Defender | Land units | Defense +10% per level |
| All-rounder | Land units | Attack and Defense +5% per level |
| Besieger | Land units | Attack +15% per level against a city or fort |
| Raider | Land units | Attack +15% per level when attacking out of forest, jungle, hills or mountain |
| Admiral | Ships | Attack and Defense +5% per level, and 1 extra attack before returning to port |
| Air marshal | Aircraft | Attack and Defense +5% per level, and 1 extra attack per flight |

| Commander slot | What the unit gets | Limit |
|---|---|---|
| None | No bonus. | No limit |
| General in person, e.g. *General Karl* | Karl's full bonus. | One unit per general. If the unit is destroyed, Karl escapes half the time and is lost otherwise. |
| Subordinate, e.g. *Karl's subordinate* | Half of Karl's bonus. Extra attacks are in person only. | Unlimited copies |

Changing a unit's commander takes effect at the start of your next turn, so you cannot swap right before each fight.

**Built (milestone 5).** The commander's bonus is one more line in the battle report, added to the others: "Attack 6.6 (6, General Tova Marrowby +10%)". A unit's card shows who leads it and what that adds. Moving a general in person to another unit leaves the old unit with one of that general's subordinates. A general who gets away from a destroyed unit leads no unit until you give them one. Settlers take no commander.

**A worked unit.** Assault troops with muskets are 6 / 4 / 2. Led in person by a level 3 Attacker (+30% Attack) they are 7.8 / 4 / 2, and under that general's subordinate (+15%) 6.9 / 4 / 2.

**Movement.** Entering a hex costs Movement points, by the land and by how the unit travels (the table in section 3.2 and `src/data/terrain.ts`). A hex along a road costs half a point (a third on wheels) and a hex along a railroad a tenth, whatever the land. Crossing a river with no bridge costs extra. A unit can always move one hex in a turn onto land it is able to enter, even when the cost is more than its Movement. Ships count their Movement in sea hexes and cannot go on land. With Movement 2 on foot, a unit covers two hexes of grassland, one of forest, four along a road or twenty along a railroad.

**Templates.** Any build can be saved as a template ("Guards with the breech-loading rifle") for one-click buying and for re-arming old units with a new weapon.

### 3.4 Stacks

- Up to three land units share a hex. Up to three ships share a sea hex. Aircraft are based in cities and on carriers and do not count.
- A stack can move as a group or split up.
- **Attacking:** units attack one at a time, and "Attack with stack" runs every attack in the best order with one click.
- **Defending:** the unit with the best Defense against that attacker takes the fight. If it is destroyed, every other unit on the hex is destroyed with it, as in Civilization, unless the hex is a city or a fort, where only the defender is lost (decision 51).
- **Bigger stacks in special cases.** Three is the default, not a fixed number: the limit is a rule the game looks up for each situation. Transport ships carry land units as cargo on top of the three-ship limit, and carriers carry aircraft. Other exceptions can be added as data when the need appears.

### 3.5 Battles and supply

Battles work as in Civilization (decision 30): one fight, and one side is destroyed. Units have no strength or morale to wear down, and nobody takes partial losses or retreats.

1. Select a unit and click a neighboring hex held by the enemy. Enemies it may attack carry a glowing red ring. There is no preview and nothing to confirm (decision 49).
2. The fight plays out in under a second: the attacker runs at the hex, and the loser goes up in a burst.
3. A **report** shows the Attack, the Defense and what raised it ("hills +50%", "dug in +50%"), the attacker's chance, and who was destroyed. Weapons captured and experience gained join it later.

An attack costs one point of Movement, and a unit with any Movement left can make one, so a fast unit can attack more than once in a turn. Win or lose, the attacker stays on its own hex. Any unit can attack the hex beside it, even land it could not enter: a gun can fire up a mountain.

**The odds.** The attacker's chance to win is Attack ÷ (Attack + Defense). Attack 8 against Defense 4 wins two times in three. The loser is destroyed. What helps the defender is added together and then applied to its Defense: Guards (Defense 6) dug in on hills get +100%, for 12.

| What changes the numbers | Effect |
|---|---|
| The unit itself | Weapon, soldier type, the untrained cut, training and general, as in section 3.3, with any special rule the weapon carries. |
| Terrain | The defender's bonus for the land it stands on: forest and jungle +25%, hills +50%, mountain +100%, wetland +10%. |
| Fort or city | A fort adds +50% on top of the terrain. A city's Fortress adds +25% per level. |
| Dug in | A unit that neither moved nor attacked last turn defends at +50% until it does (assumption 19). |
| River or landing | A defender attacked across a river with no bridge, or out of a ship, gets +50% (assumption 19). |

**No-risk attacks (decision 33).** A ship attacking units on the shore, and an aircraft attacking ground units or ships, cannot lose. The same roll is made. If the attacker wins, the target is destroyed. If it loses, nothing happens and both live. Ship against ship and aircraft against aircraft are normal fights.

**Supply (decision 34).** Most units need none. What a weapon needs is written on it:

| Kind of unit | Limit | When it runs out | Resupply |
|---|---|---|---|
| Most land units | None | Never | None needed |
| Engine-driven vehicles (tanks, armored cars, self-propelled guns) | Turns away from home, 8 to 12 by weapon | Destroyed at once | Free: entering any city you own resets the count |
| Ships | A number of attacks | Can only move, and is destroyed if attacked | Free, in one of your ports |
| Aircraft | A number of attacks per flight | Can only move, and is destroyed if attacked | 10% of the aircraft's price for each attack used, on landing |

**How a vehicle's turns are counted.** The count goes up by one each time your turn ends with the vehicle outside your cities. Entering one of your cities, even on the way through, sets it back to nothing. A vehicle with a limit of 10 is destroyed at the end of its tenth turn away. Its card says how many turns it has left, in red for the last three. Any city you hold counts, a captured one as much as your capital.

Every attack a ship or aircraft makes uses one of its attacks, whatever the target. Being attacked uses none.

**Aircraft in a fight.** Only fighters can attack aircraft. They do it at the enemy's city or carrier, and it is a normal fight. Otherwise an aircraft is lost only when its city or carrier is. Anti-aircraft weapons work through Defense: an aircraft's attack on them is still no-risk, but it usually does nothing. An aircraft can also bomb a city to take a citizen from it (section 3.12).

**Other battle rules**

- **Zone of control (decision 50).** As in Civilization: a unit may not step straight from one hex beside an enemy land unit to another hex beside an enemy land unit, so a line of units cannot be slipped through. It may still step there to join its own side.
- **Loot.** The winner captures part of the loser's weapons. They go to the nearest depot to be issued or sold. *(Built, milestone 6: half the time the winner takes the weapons of the unit it destroyed, enough for one unit, and they are laid in the depot of the winner's nearest city. A winner with no city takes nothing.)*
- **Generals at risk.** When a unit led by a general in person is destroyed, the general escapes half the time and is lost otherwise.
- **Tactics.** A tactic your nation has developed changes one of these rules for all your units (section 3.10). There is nothing to set per unit.

### 3.6 Cities and funding

Cities are placed when the map is generated. Each nation starts with its capital and nothing else, as in Civ 1 (decision 64); every other city is a neutral **free city**. You grow by capturing cities and by founding new ones with Settlers (decision 39).

The generator already makes the cities (section 3.2): about 46 on a Standard world, eight of them capitals with a region of five or six cities around each. A capital is where a nation starts. Until the rival nations of milestone 7 there are two nations, you and one rival (decision 63), so the other capitals are free cities too.

**Holding and taking cities (built, milestone 4 step 1).**

- A city is yours, the enemy's or free. A small flag in the holder's color stands beside its name, a free city has none, and the minimap shows its dot in the same color (white for a free city). The hex inspector says who holds it, and the top bar counts the cities you hold out of all the cities in the world.
- A unit that walks into a city that is not its own takes it, the moment it enters, even if it is only passing through. Any unit with an Attack above 0 can do this; Settlers cannot.
- A city with an enemy unit in it cannot be walked into. Its defenders have to be destroyed first, one at a time (decision 51).
- Free cities have no garrison (decision 65), so the first unit to arrive takes one.
- A nation that loses its last city is out of the game, and whatever units it still has disband.
- Zones of control never keep a unit out of its own city.
- A city that changes hands keeps its citizens and its buildings, loses any units on order there, and is unsettled for 20 turns (+2 unrest).

Everything a city gets is bought with money: units, buildings and Settlers. There are no build queues.

**The city panel (built).** Select a city you hold and the panel on the left shows its citizens, its mood with every point of unrest accounted for, its tax, its Food and when it will grow, a small map of its land with the worked hexes ringed, the units for sale and the buildings. Everything is bought there.

**Citizens (decision 41)**

- A city's size is its number of **citizens**. Each citizen works one hex within two of the city. The city's own hex is worked for free.
- A **Town** has 1 to 5 citizens, a **City** 6 to 11 and a **Great city** 12 or more. The map draws each at its size, in the building style of its region.
- A worked hex gives **Food** or **Materials** by its land: 1 if it is bare, 3 if it is improved (Farmland for Food, a Mine or Lumber camp for Materials). The city's own hex gives 2 Food.
- Every citizen eats 1 Food a turn. What is left over is stored, and when the store reaches 20 Food for each citizen the city gains a citizen. A city short of Food empties its store and then loses a citizen.
- **Food** therefore grows the city and its pool of recruits. **Materials** refill the weapon stocks in its market. *(Built, milestone 6: a city's own workshops give 2 Materials a turn on top of what its citizens bring in, and the Materials make weapons for its market: section 3.7.)*
- A citizen with no free hex left works nothing but still pays tax.
- **Auto.** Every city starts on auto, which picks the hexes for you: the most Food first. Switch it off, or click a hex on the city's land map, to choose them yourself.
- A world's cities start with 1 to 5 citizens. Free cities stand still: they neither grow nor starve until somebody holds them.
- The land within two hexes is shared with any neighboring city by distance. Wrecking a city's land is a way to weaken it without storming it.

**Settlers (decision 40)**

- Bought in any city of 2 citizens or more for 60. They take one citizen with them. Attack 0, Defense 1, Movement 2 on foot. They cost upkeep like any unit, cannot take a city *(changed after 1.0, decision 119: they take an empty one like any land unit)*, and calm nobody.
- **Orders:** Road (2 turns), Farmland (4), Lumber camp (4), Railroad (4, once the military railway is invented), Mine (6), Fort (6). What has been wrecked they build again, in the same number of turns (decision 58). An order uses up the Settlers' Movement for the turn, and marching off abandons the work. A road has to start beside a road or a city (decision 29: a road is its links). An improvement goes only on land that takes it and has none yet.
- **Auto:** assign Settlers to a city and they improve that city's land by themselves. *(Built: tick Auto on a unit of Settlers and they work for the nearest city you hold, which the tick box names. They walk to the nearest hex of its land that could give more and build farmland, else a mine, else a lumber camp. When nothing is left to improve there, or the city is lost, they come off auto, and you are told.)*
- **Founding a city:** at least four hexes from any other city, on land a city can stand on, with Movement left. The Settlers are used up and a town of 1 citizen appears, named in the style of its part of the world.

**Taxes and unrest**

- **One tax rate for the nation**, in five steps from 10% to 50%, set in the top bar. It starts at 30%. Every citizen pays 2 for every 10% (decision 69): 6 a turn at 30%, 10 at 50%.
- A city is **Calm**, **Restless** (half its tax) or in **Revolt** (no tax, no market, no recruits). Buildings can still be bought in a city in revolt, since they are how you calm it.
- **Unrest points (decision 44):** +1 for every 4 citizens, so a bigger city is harder to keep calm; +1 for each tax step above 30%; +2 for 20 turns after capture.
- **What appeases it:** −1 for each fighting unit stationed in the city (up to 2), −2 for a Courthouse, −2 for a Theater and −3 for a Stadium.
- 2 points makes a city Restless. 3 or more puts it in Revolt.

**Funding each turn** = the tax from every citizen of your cities, plus advocate bonuses and market sales, minus unit upkeep, official salaries and purchases. If the treasury runs dry, unpaid units begin to desert, and officials may resign.

**Built so far:** tax less upkeep. A nation starts with 150 and every unit costs 6 a turn (decision 69), Settlers included. A nation that cannot pay is left with nothing, and its newest unit deserts: one unit each turn it cannot pay. The top bar shows the treasury and what it gains or loses a turn. **The start is tight on purpose of those figures:** the seven units you begin with cost 42 a turn and a capital of 5 citizens pays 30, so you lose 12 a turn until you take a second city, disband a unit or raise the tax.

**Each city also has** a harbor if it stands on the open sea (only ports can be shipyards), one or two industries, which decide what its market makes cheaply, a market (section 3.7) and your depot of stored weapons.

| Industry | Found near | Makes cheap and plentiful |
|---|---|---|
| Farming | Grassland, rivers | Recruits (a large manpower pool) and horses for cavalry and gun teams |
| Gunsmiths | Forest, hills | Hand weapons |
| Foundry | Hills, mountains | Artillery, later armor plate for tanks and ships |
| Shipyard | Ports only | Ships and Sailors |
| Motor works | Large cities, once the armored car is invented | Armored cars and tanks |
| Aircraft works | Large cities, once the biplane fighter is invented | Aircraft |

**Buildings.** One purchase per city per turn. A building stands the moment it is paid for. **Built so far:** the Granary, Market hall, Courthouse, Theater, Stadium, Waterworks, Barracks, Academy (recruits only), Fortress and, since milestone 6, the Sawmill and forge, Arsenal, Factory and Exchange. The Port and Naval base wait for navies, and the Rail hub for the military railway.

| Building | Price | Effect |
|---|---|---|
| Granary | 120 | +50% Food |
| Sawmill and forge | 120 | +50% Materials |
| Market hall | 160 | +50% tax from this city |
| Courthouse | 140 | −2 unrest |
| Theater | 180 | −2 unrest |
| Stadium | 300 | −3 unrest |
| Waterworks | 200 | Lets a city grow past 10 citizens (decision 43) |
| Barracks, then Academy | 100, 300 | Regular recruits, then Veteran recruits and better general candidates |
| Arsenal, then Factory | 150, 400 | The market keeps 4 more of every weapon; then a second industry (a Foundry for a Gunsmiths city, Gunsmiths for any other) |
| Fortress (3 levels) | 150 each | +25% Defense per level for units in the city |
| Port, then Naval base | 150, 400 | Coastal cities only. Ships, overseas arms orders, and where your ships refill their attacks |
| Rail hub | 200 | After the military railway is invented: rail movement through the city |
| Exchange | 300 | The market pays 85% for a weapon sold to it, not 70% |

### 3.7 The marketplace (full trading economy)

**Built in milestone 6 (decisions 75 to 78; my own choices are assumptions 101 to 118).** This is the market as it plays. What was first planned, and what of it was dropped, follows below.

- **You trade inside your own nation.** Each city has a market that serves only the nation holding it. There are no arms dealers and nothing is bought from free cities or from the enemy (decision 78).
- **Stock.** A market keeps 4 of each weapon its nation makes, and 8 of what the city's industry makes: hand weapons in a Gunsmiths city, artillery in a Foundry city, horse weapons in a Farming city. An Arsenal adds 4 to each.
- **One price ladder (decision 76).** A weapon costs its price while the market has four or more. With 3 left it costs 20% more, with 2 half as much again, and the last one costs double. The city screen shows what the next ones will cost before you buy.
- **Making weapons.** A city's Materials make weapons for its market: 3 Materials for one its industry makes, 6 for any other, the weapon furthest below its stock first. With every stock full, Materials are kept only up to the cost of one weapon. A weapon your inventors finish starts with none in stock and arrives as your cities make it.
- **Recruits (decision 77).** A city has one recruit for each citizen at most, two in a Farming city. Every unit bought takes one, and one comes back every third turn. Settlers take a citizen instead, as before.
- **Buying a unit** takes a recruit and a weapon: from your depot in that city if it has one, for nothing, and otherwise from the market at its price now. The price of the soldiers is unchanged.
- **The depot.** Each of your cities keeps the weapons you own there and have not issued. They come from three places: bought ahead from the market, handed in (the old weapon of a unit you re-arm, the weapon of a unit you disband in the city), or taken from the loser of a fight (section 3.5). A depot goes with its city to whoever takes it.
- **Selling.** The market buys a weapon from the depot for 70% of what it would then ask for it, or 85% in a city with an Exchange. Because selling makes the weapon cheaper and buying makes it dearer, buying a weapon back always costs more than it fetched.
- **Re-arming** (decision 73) now takes the new weapon from the city's depot or market, at that price, and puts the old one in the depot.
- **Foreign designs.** A weapon another nation invented reaches you only by being taken: from a unit you destroy, or lying in the market or depot of a city you capture. You can arm units with what you hold. A market never makes more of a design its holder has not invented.
- **Reverse engineering.** While you hold a weapon you have not invented (in a depot or a market of your cities, or in a unit's hands), inventing it takes half the work.
- **Mercenaries.** At the turn of each year there is a 1 in 4 chance that a company offers itself in one of your cities, for four turns: Veteran Infantry, Assault troops, Guards, Cavalry or Gunners with the newest weapon of their line that you make. They cost half as much again as the same unit raised at home, take no recruit and nothing from the market, and muster at the start of your next turn. At most one offer stands at a time.
- **Trade advocate.** Weapons cost 4% less for each point of Skill, to buy and so also to sell.
- **Keeping it fair.** `tests/market.test.ts` has the greedy trader: forty runs of random buying and selling over sixty turns, in a city with an Exchange and the best Trade advocate, while the market makes weapons. None ends with more money than it began with. The simulator runs a trader of its own (section 4.7).
- **The enemy** buys the newest weapon of each line that one of its cities has, where it costs least, and an older one when the newest is sold out. It re-arms the units standing in its cities, sells from its depots what is older than the newest it makes, hires mercenaries when it can pay for them, and gives its capital an Arsenal.
- **Old saves.** A game saved before the markets opens with a recruit for each citizen and 4 of each first weapon in every city.

**What was first planned.** The rest of this section is the plan as it stood before milestone 6. Decision 76 replaced its price formula with the ladder above, and decision 78 dropped the dealers, the overseas orders and the foreign designs for sale.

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

**Built in two steps.** Milestone 4 shipped a simple fixed-price version of the three-slot builder so the rest of the game could be played. Milestone 6 swapped in the market at the top of this section.

**The fixed-price version (built in milestone 4, and the base the market stands on).**

- Three slots since milestone 5: soldiers, weapon and commander. The shop remembers the commander you picked last (decision 74).
- **Soldiers for sale:** Militia, Infantry, Assault troops, Guards, Scouts, Cavalry, Gunners and Settlers. Raiders appear once a general of yours has developed Ambush. Sailors and Aircrew wait for ships and aircraft.
- **Weapons for sale:** the land weapons every nation has from the start: the musket, the sabre and lance, and the field gun. Since milestone 5, also every weapon your inventors have finished, each marked with the quirk of its design. A unit standing in a city of yours can be re-armed with any of them for the weapon's price (decision 73).
- **Price** = 40 × the soldier type's price factor × the training level (80%, 100% or 120%), plus the weapon's price. Infantry with muskets: 62 as Conscripts, 70 as Regulars, 78 as Veterans.
- **Training** is the city's: Conscripts, Regulars from a city with a Barracks, Veterans from one with an Academy. A unit that wins two fights goes up a level, as far as Elite (decision 68). The armies a game starts with are Regulars.
- A hex holds three units, and a city sells no more than it has room for: the units standing in it and those on order count together.
- The unit is paid for at once and musters at the start of your next turn. If the city is full then, it waits a turn; if the city has been taken, it is lost.
- After a purchase an **Again** button repeats it. Any unit can be **disbanded**, which ends its upkeep.

### 3.8 The War Cabinet (your ten officials)

Ten seats, any mix of three kinds of official. Seats are the scarcest resource in the game: more inventors means better weapons sooner, more generals means better tactics and commanders, more advocates means more money, manpower and goodwill.

| Official | Job | Stats |
|---|---|---|
| Inventor | Works on one invention at a time. A finished invention becomes a weapon design carrying the inventor's name and quirks. | Ingenuity, a specialty field, one or two quirks |
| General | Gains levels, and at level 5 develops the one tactic they came with. May also command one unit in person. Lends subordinates to any number of units. | A type, one of seven, a level from 1 to 5 (section 3.3), and the tactic they will develop (section 3.10). |
| Advocate | Holds one portfolio and gives a nation-wide bonus that scales with skill. | Skill, portfolio |

**Hiring and careers**

- A pool of about five candidates refreshes every few years and always includes at least one of each kind. Hiring costs a signing fee plus a salary every turn.
- Officials are hired aged roughly 30 to 50. From their mid-50s, each year brings a growing chance of retirement or death, so a typical career lasts 20 to 30 years (80 to 120 turns). The cabinet screen warns you when someone is close to leaving.
- You can dismiss an official at any time to free the seat.
- You start in 1800 with three officials, one of each kind, and enough money to hire one or two more.

**Inventors**

- Inventors create everything new for the army except tactics (decision 38). Fields: hand weapons and horse gear, artillery, vehicles and engineering, ships, aircraft. Working inside their own field is faster.
- Two inventors can share a project. The second adds about 60% of their output.
- Quirks stamp onto every design an inventor creates. Examples: Precise (+10% Attack), Frugal (−15% price), Rugged (−20% upkeep).
- **Order, not dates.** Inventions carry no dates (decision 47). As in Civ 1, each one needs the one before it (section 3.9), so nobody builds a tank before an armored car. A cabinet that cares about a field gets further down its list than its rivals.

**Generals**

- **Bonuses, never Movement (decision 36).** A general gives the Attack and Defense bonus of their type to the unit they lead in person, and half of it through subordinates.
- **Levels.** A general gains a little experience every turn in office and much more for each fight the nation wins, so generals rise slowly in peace and fast in war. Levels run from 1 to 5.
- **One tactic each.** Every candidate shows the one tactic they will develop, so you hire a general for it. They develop it on reaching level 5, and many generals will retire or die before they get there.
- **A developed tactic belongs to the whole nation, for good.** It stays when the general leaves.
- **Subordinates.** Any unit can be commanded by "*[Name]*'s subordinate", with no limit and no cost. A subordinate gives half the general's bonus (section 3.3).
- **When a general leaves.** The general's subordinates keep a fading bonus for a few turns, and the game prompts you to reassign those units.
- **Promotion (later milestone).** Fill an empty seat by promoting the subordinate from your most experienced unit. The new general inherits the mentor's type and part of the mentor's level.
- **Why hire more than one general.** Each type helps one kind of fight (a Defender's subordinates for garrisons, an Attacker's for assault troops, an Admiral for the fleet), and each general brings a different tactic. If one great general still dominates, an optional "span of command" penalty for very large numbers of subordinates is available as a tuning knob. It starts switched off.

**Advocates**

| Portfolio | Nation-wide bonus |
|---|---|
| Treasury | More funding from every city |
| Recruiting | Bigger manpower pools and cheaper recruits |
| Supply | Lower upkeep and cheaper refills for aircraft |
| Trade | Smaller sell-back penalty, better dealer prices, bigger stocks |
| Diplomacy | Rivals more willing to accept peace and alliances; warning before a rival declares war |
| Morale | Less unrest in captured cities and fewer desertions when pay is short |
| Intelligence | See enemy unit builds and cabinets; more of the map revealed near your borders |

A second advocate with the same portfolio adds only half as much.

**Built in milestone 5 (decisions 71 to 74; my own choices are assumptions 81 to 100).**

- **One number each.** Every official has one ability from 1 to 5: an inventor's Ingenuity, an advocate's Skill, the level a general is hired at. Hiring costs 25 for each point, and the salary is 2 a turn for each point.
- **Candidates.** Five wait at a time, at least one of each kind, aged 30 to 50, with ability 1 to 4. Every twelve turns (three years) new ones take the place of those you did not hire.
- **The start.** One inventor, one general and one advocate, each of ability 1 and aged 40 to 50, and 300 in the treasury (it was 150 before the cabinet).
- **Retiring.** From 55, at the turn of each year: 4% at 55, 8% at 56, 24% at 60, 44% at 65. The Cabinet screen marks anyone who may go.
- **No money.** A nation that cannot pay loses its newest unit, as before. With no unit left to lose, the official hired last resigns.
- **Inventors.** An inventor does their Ingenuity in work each turn, and twice that in their own field. The rifled musket takes 40 work, the breech-loading rifle 60, the carbine and revolver 40 and the rifled cannon 50. On a shared project the inventor who does the most leads, and each helper adds 60% of their own work. The finished weapon carries the leader's name and quirk: Precise (Attack +10%), Sturdy (Defense +10%) or Frugal (price −15%). Work done on an invention is kept when its inventor is moved or leaves.
- **Generals.** 1 experience each turn in office and 5 for every fight the nation wins, to every general alike; 60 experience make a level. Five tactics have something to act on now and come with candidates: Ambush, Woods cover, River crossing, Deep trenches and Home guard.
- **When a general leaves** (retires, is dismissed, resigns, or is lost with a unit), the units they led have no commander from that moment, and the news says how many. *This is simpler than the fading bonus first planned above: assumption 87.*
- **Advocates.** Each point of Skill is worth 4%: Treasury on the tax of every city, Recruiting off the price of soldiers (not of weapons), Supply off the upkeep of units. Each point of Morale settles a city you take three turns sooner (it takes 20 without). Since milestone 6, Trade takes 4% a point off the price of weapons. Diplomacy and Intelligence wait for what they act on.
- **The enemy's cabinet.** It puts every idle inventor on an invention, one of their own field first. It hires one candidate a turn, of the kind it has fewest of and the ablest of those, while its salaries stay within a quarter of its tax and it has 60 to spare. It gives every unit a subordinate of the general who adds the most, and its generals lead nobody in person. It buys the newest weapon of each line and re-arms the units standing in its cities. It dismisses nobody.

### 3.9 Weapons tree (what inventors create)

Six eras and six kinds of weapon: the 47 weapons of section 3.3, which gives their numbers. No nation is expected to research all of them, which is what makes foreign designs matter. Items marked * are yours from the start. Weapons carry no dates (decision 47); the eras are only names for the stages of the order.

**The order.** Each weapon needs the one before it in its own column, reading down the table and left to right inside a cell. Two weapons start a column that is empty at the start, so they need a weapon from another column: the armored car needs the machine gun, and the biplane fighter needs the armored car (assumption 32).

| Era | Hand weapons | Horses | Artillery | Vehicles | Ships | Aircraft |
|---|---|---|---|---|---|---|
| **I. Muskets** | Musket* | Sabre and lance* | Field gun* | none | Transport*; frigate*; ship of the line* | none |
| **II. Steam** | Rifled musket; breech-loading rifle | Carbine and revolver | Rifled cannon | none | Ironclad | none |
| **III. Steel** | Magazine rifle; machine gun | none | Quick-firing gun; heavy howitzer | Armored car | Destroyer; cruiser; battleship; submarine | none |
| **IV. Engines** | Semi-automatic rifle; anti-tank launcher | none | Anti-aircraft gun; anti-tank gun; self-propelled gun | Landship; medium tank; heavy tank | Aircraft carrier | Biplane fighter; bomber; monoplane fighter; dive bomber; heavy bomber |
| **V. Jets** | Assault rifle | none | Surface-to-air missile | Main battle tank | Missile destroyer; attack submarine | Jet fighter; jet bomber; attack helicopter |
| **VI. Precision** | Modern infantry kit | none | Guided rocket launcher | Modern tank | none | Multirole fighter; stealth bomber |

**Inventions that are not weapons (decision 38).** Three, and no more:

| Invention | Needs | What it does |
|---|---|---|
| Military railway | Nothing | Lets Settlers lay railroads |
| Gas shells | Heavy howitzer | Your artillery attacks at ×1.5. Using gas worsens every nation's opinion of you (assumption 4). |
| Gas mask | Gas shells | Cancels the gas bonus against your units |

Barbed wire, the motor truck and the signals and sensors branch of the earlier tree are dropped. Biological and nuclear weapons are not in the game.

**Built so far (milestone 5):** the four weapons of era II on land. The military railway comes with railroads laid by Settlers (milestone 8), and everything from era III on with the full timeline.

### 3.10 Tactics (what generals develop)

A tactic is one new ability for the whole nation (decisions 36 and 37). Each general comes with one, develops it on reaching level 5, and it stays for good. There is nothing to set on a unit.

| Tactic | What the nation gains |
|---|---|
| Ambush | The Raiders soldier type (Attack ×2 when attacking out of forest, jungle, hills or mountain) |
| Woods cover | Units defending in forest or jungle get +50% instead of +25% |
| Mountain tracks | Tracked vehicles can enter mountains |
| Route bombing | An aircraft can spend an attack to wreck the road or railroad in a hex |
| Suicide attack | An aircraft may attack at ×2 Attack. It is destroyed whatever the result. |
| River crossing | The defender gets no bonus for being attacked across a river |
| Landing | The defender gets no bonus for being attacked out of a ship |
| Deep trenches | A dug-in unit defends at +100% instead of +50% |
| Breakthrough | A vehicle that wins a fight may move and attack once more that turn |
| Wolf pack | Submarines get 1 extra attack before returning to port |
| Long-range flight | Aircraft get +2 Movement |
| Home guard | Militia defend at ×2 inside your own cities |

The first five are yours; the other seven were added in the same spirit. More can be added as rows of data.

### 3.11 Rival nations and diplomacy

- **Nations.** About eight invented nations. Each has a name, flag, color, a naming flavor (so its people and cities sound like they belong together) and an AI personality: aggressor, fortress-builder, sea power, trader or technologist. You pick one or customize your own.
- **Diplomacy.** Every pair of nations is at war, at peace or allied. You can declare war, propose peace (terms: nothing, money or a city), and propose or break an alliance. Rivals decide based on relative strength, shared borders, grudges, personality and your Diplomacy advocate.
- **Free cities** stay neutral unless attacked. Attacking one worsens every nation's opinion of you.
- **The AI plays by the same rules** through the same actions the player uses. Difficulty levels change its income and prices, not its information. It knows the land from the start, as a player who has played the map would, but it sees your units only when its own units can see them.

**AI layers**

1. **Cabinet:** who to hire and what to research, weighted by personality.
2. **Economy:** what to buy and where it is cheapest, which buildings and Settlers to buy, what tax to set, when to sell surplus.
3. **Strategy:** who to fight, when to make peace, which fronts get which forces.
4. **Operations:** moving mixed stacks toward objectives along roads and rail, defending threatened cities.
5. **Tactics:** scoring each unit's possible moves and attacks with the same odds the fights are rolled on.

AI turns run in a background worker so the screen never freezes.

**Built (milestone 7).** What follows is the game as it stands; where it differs from the bullets above, this is what is true.

*The roster.* Eight nations, all invented. You play any one of them, or a nation of your own: a name of your choosing and one of the eight colors, whose nation then stays out of the game. A nation's personality counts only when the computer plays it.

| Nation | Ruler | Color | Personality |
|---|---|---|---|
| Valdmark | King Stellan Holvar | Blue | Fortress-builder |
| Tarrenza | Consul Vesna Corvane | Red | Aggressor |
| Aldermere | Chancellor Odo Selwick | Gold | Trader |
| Koravia | Premier Marek Dorvik | Purple | Technologist |
| Zarhan | Khan Zarek Ulvang | Orange | Aggressor |
| Isleholt | Regent Ysolde Farrow | Teal | Trader |
| Brennland | Marshal Ulrik Grenmark | Pink | Fortress-builder |
| Eskara | President Dagny Elstrom | Slate | Technologist |

*A new game.* The World button opens **New game**: your nation, how many rivals (1 to 7), the difficulty, and the world's seed and size. The choice is remembered in your browser. Every nation starts in a capital with the same seven units. The first two capitals are the two the shortest march apart; each further nation gets the capital that is the shortest march from one already taken. A world with fewer capitals than you asked for holds fewer nations: a Small world holds three or four, a Standard world all eight. Which of the other seven nations your rivals are is the world's doing, so the same seed always brings the same rivals.

*Personalities.* Four numbers and two lists each.

| Personality | Wants war when it is this strong beside you | Units it keeps in each city | Always attacks at this chance or better | Hires first | Buys |
|---|---|---|---|---|---|
| Aggressor | 100% (your equal) | 0 | 40% | Generals | Cavalry and Assault troops first; an Arsenal, then an Academy |
| Fortress-builder | 160% | 2 | 60% | Generals | Infantry and Guards; a Fortress, then an Arsenal |
| Trader | 130% | 1 | 50% | Advocates | The usual mix; a Market hall, an Arsenal, an Exchange |
| Technologist | 130% | 1 | 50% | Inventors, and spends 40% of its tax on salaries where the others spend 25% | The usual mix; an Arsenal, then a Market hall |

*Difficulty.* Five levels, and five different rivals (decision 97). A level changes the table of numbers the rivals decide by, their playbook, and nothing else. No level gives them more income or lower prices than you have, and they see no more than before. Level 1 is how they played in version 1.0; the other four were found by tournament (section 0.6). A new game starts on Captain. *(Until decision 97 a level changed their tax and prices instead: 70/125, 85/110, 100/100, 115/90 and 130/80 percent.)*

| Level | Its playbook | Score against level 1 |
|---|---|---|
| 1. Recruit | The 1.0 table | 0.500 |
| 2. Sergeant | 40% of the way to the trained table | 0.576 |
| 3. Captain | 60% of the way | 0.632 |
| 4. Colonel | 80% of the way | 0.725 |
| 5. Marshal | The trained table | 0.797 |

*War and peace.*

- Two nations are at war until they have met and made peace. They **meet** when a unit of one stands next to a unit or a city of the other.
- When a rival meets you, its ruler speaks at once: it **offers peace**, **names a price** for peace, or **wants war**. You answer before you can end the turn. Yes to an offer is peace; yes to a price pays it and is peace; no is war.
- **At peace** neither of you may attack the other, walk into the other's cities or wreck the other's land. The other's units hold no zone of control against you, and yours may march through the hexes they stand on, though not stop there.
- **Either may declare war again** at any time: you from the Nations screen, with one click. You may **ask for peace** once a turn, and the answer comes at once.
- There are no alliances, and nothing but money ever changes hands.

*How a rival decides.* It weighs one number: its strength beside yours. A nation's **strength** is the Attack and Defense of every unit it has, and 5 for each city. Every ruler knows every other's, and the Nations screen shows them to you.

- It **wants war** when it is as strong beside you as its personality asks (the table above), it can march to one of your cities, it is fighting nobody else it can get at, and no free city is left for it to take instead. An Aggressor does not wait for the free cities to run out.
- Otherwise, if it is the stronger by a tenth or more, it will have peace only **for a price**: a quarter of your money, rounded up to the next 10, and never less than 50.
- Otherwise it is for peace, for nothing. It always is with a nation it cannot march to.
- At war, it asks you for peace once it no longer wants the war, and not sooner than 8 turns after you last talked.
- At peace, it keeps the peace 16 turns at least. After that, each turn it would want war, it may break the peace: the nearer it is to wanting war outright, the likelier, up to one turn in ten. It does not attack you without a word: it demands a tribute first, and it is war only if you refuse.
- Each point of Skill of your **Diplomacy advocate** makes every rival reckon itself 4% weaker beside you.
- Two nations the computer plays settle things between themselves the same way, with no money: they are at peace on meeting unless one wants war, and once at war they make peace only when neither would ask the other a price.

*How the computer plays now.* On top of what it did before (sections 3.6 to 3.8): it keeps its personality's number of units in each of its cities, and buys first in a city that is short of them; its hunters attack only nations it is at war with, and march round the cities of the others; a hunter with nothing to hunt goes into the nearest city of its own; it keeps no more armed units than 7, and for each city 2 and its garrison; and it spends what is left on buildings that make a city grow or arm it (Market hall, Granary, Sawmill and forge, Barracks, Arsenal, Fortress), one a turn, keeping 150 back. The five layers above are not separate pieces of code: the cabinet and economy choices are weighted by personality, strategy is the war-and-peace rule above, and a unit still picks its fight by the odds.

*Screens.* **Nations** (key R) lists you and every nation you have met: its ruler, personality, cities, strength, whether you are at war or at peace, and the Declare war or Ask for peace button. A rival's words come up as a card with the two answers. Battle reports and the news name the nation ("Aldermere took Connard from you"). A fight between two rivals is not played out and gets no report: you see what is left of it. When a nation you have met loses its last city, the news says it is no more. You lose when your last city and unit are gone, or when any nation holds four cities in five.

### 3.12 Sea and air

Ships and aircraft use the same three-part recipe: Sailors × ship × Admiral, and Aircrew × aircraft × Air marshal. Their numbers are in section 3.3 and their battle and supply rules in section 3.5.

**Navies (milestone 9)**

- Up to three ships share a sea hex. Ship against ship is a normal fight: the loser is destroyed.
- A ship attacking units on the shore cannot lose (decision 33).
- A ship has a number of attacks, refilled free in one of your ports. Out of attacks it can only move, and it is destroyed if attacked.
- Transports carry two land units. A land unit attacking out of a ship gives the defender +50% (assumption 19).
- **Blockade:** a warship next to an enemy port cuts its overseas orders and part of its income.
- Submarines attack ships only and are **hidden** (decision 45): the enemy sees a submarine only while one of their units is one hex away from it.
- Carriers are a base for three aircraft.

**Air power (milestone 10)**

- Aircraft are based in any city you own or on a carrier (decision 45). Each turn an aircraft flies out as far as its Movement allows and returns.
- An aircraft attacking ground units or ships cannot lose (decision 33).
- Only fighters can attack aircraft. They do it at the enemy's city or carrier, and it is a normal fight.
- **Bombing a city (decision 42).** An aircraft can spend an attack on a city itself. The same no-risk roll is made against the city's best defender, and an undefended city is always hit. A success takes one citizen from the city, and with it one worked hex, and leaves the defenders alone. A city bombed below 1 citizen disappears from the map.
- Anti-aircraft guns and missiles protect a hex through their Defense.
- An aircraft has a number of attacks per flight. Each one used costs 10% of the aircraft's price to refill on landing.
- An aircraft is lost when a fighter beats it, when it is attacked with no attacks left, or when its city or carrier is lost.

### 3.13 Winning

- **Dominant Superpower:** control 80% of all cities on the map.
- **Score:** have the highest score when the calendar reaches the year 2000, after 800 turns. A nation scores **10 for each city, each invention and each tactic, and 1 for each citizen and each armed unit** (decision 83). Settlers are not counted. Between equal scores the nation that moves first wins.
- You lose when you hold no cities, or when a rival becomes the Dominant Superpower.
- **Built so far:** both of those. The Dominant Superpower rule counts every city in the world, the ones founded since the start included, and takes effect the moment a nation holds four in five (assumption 3). A nation with a city and no units is still in the game: it can buy more. **The end in 2000 is built too (decision 83):** Autumn 1999 is the last turn played. When it ends the scores are counted, no further turn begins, and the end card lists every nation left with its score. A Dominant Superpower or a last nation left still wins as such, at any time. The Nations screen shows your score and the score of every nation you have met, and a message tells you when ten years and one year are left. A game saved after 2000 under the old rules is over when it is loaded.

### 3.14 Screens and controls

| Screen | Purpose |
|---|---|
| Map | The main view: date, treasury, income, minimap, End Turn, and a panel for the selected stack with one card per unit showing its three parts |
| City | Overview, citizens and the land they work, buildings, market, depot, garrison |
| Unit builder | The three slots, the price ladder, templates |
| War Cabinet | Ten seats, candidates, assignments, retirement warnings |
| Arsenal and Doctrine | The weapons tree and the tactics tree |
| Army list | Every unit, sortable, with bulk commander and template changes |
| World | Diplomacy, world market, ledger of income and spending |
| Battle report | The numbers and the result, after each fight (decision 49: no preview) |
| Field Manual | An in-game encyclopedia generated from the game's data tables |
| Menus | New game, load and save, settings |

**Desktop:** left-click to select a unit, and left-click a hex to move or attack there (decision 48); right-click to move in with your own units; a two-finger swipe or the mouse wheel to move the map; Enter to end the turn, with shortcuts for next unit and fortify to come. There is no zoom and no click-and-drag, so a click is never mistaken for a drag.

**Touch:** tap to select, tap a hex to move or attack there; press and hold to move in with your own units; drag to move the map. Nothing in the game depends on hovering. Buttons are at least 44 pixels. Phones use bottom sheets and full-screen dialogs in landscape; tablets and desktops use side panels.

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
2. **Everything is an action.** `MoveUnit`, `Attack`, `BuyUnit`, `SellWeapons`, `HireOfficial`, `SetTaxRate`, `EndTurn` and so on. The player's clicks and the AI's decisions go through the same checked actions. This is also what makes hot-seat or online play addable later: the same actions would simply travel somewhere else.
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
│  │  ├─ map/                       terrain, generator
│  │  ├─ game/                      the state of a game, turns, sight and fog of war, setting up a skirmish
│  │  ├─ units/                     three-part builds, derived stats, movement, stacks, fights, wrecking
│  │  ├─ cities/                    citizens, taxes, buildings, markets, depots
│  │  ├─ cabinet/                   officials, candidates, research, subordinates
│  │  ├─ diplomacy/
│  │  ├─ ai/                        how the computer plays a nation: its moves and fights, its money and cabinet, its war and peace
│  │  └─ core/                      state, actions, events, turn sequence, random numbers, saves
│  ├─ data/                         terrain, soldiers, weapons, tactics, industries, nations, names
│  ├─ render/                       terrain art, unit art, map drawing, camera, mouse and touch on the map, animations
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
  weapon: DesignId                                  // a specific design, e.g. the Varga rifle
  commander:
    | { kind: 'none' }
    | { kind: 'general'; official: OfficialId }     // General Karl in person
    | { kind: 'subordinate'; of: OfficialId }       // one of Karl's subordinates
  dugIn: boolean                                    // did not move last turn
  attacksLeft?: number                              // ships and aircraft
  turnsFromHome?: number                            // engine-driven vehicles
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
    | { kind: 'general'; type: GeneralTypeId; level: 1 | 2 | 3 | 4 | 5; experience: number
        tactic: TacticId                            // developed for the nation at level 5
        leading?: UnitId }
    | { kind: 'advocate'; portfolio: PortfolioId; skill: number }
}

type City = {
  id: CityId
  name: string
  hex: Hex
  owner: NationId | 'free'
  citizens: number                                  // the city's size
  worked: Hex[]                                     // one hex per citizen, within two of the city
  auto: boolean                                     // the city picks its own worked hexes
  food: number                                      // stored toward the next citizen
  industries: IndustryId[]
  buildings: Record<BuildingId, number>             // level of each building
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
- **The world picture is painted in layers:** the ground and its blending, shores, rivers, roads and railroads with their bridges and harbors, cities, improvements, and last the trees, rocks and high ground, which leave every built pixel alone. City names are drawn as text over the picture and can be switched off. Painting a whole Standard world takes about a third of a second, which is too slow to repeat for every wrecked bridge, so play repaints only around what changed. **Built (`MapPainter` in `src/render/mapImage.ts`):** when a road is wrecked, an improvement is finished, a city is founded or a city grows, the hexes within two of the change are painted again, about 8 thousandths of a second each time. They are painted on a spare sheet together with a ring three hexes deep around them, so that hills, trees and the edge of a town fall on them as they do in the whole picture, and then only the middle is copied in. Every pattern in the art is fixed to its place in the world, so the result is the same, pixel for pixel, as painting the whole world again; the tests check this. The minimap shrinks only the rows that changed. When about a third of the world changes at once, the whole picture is painted again.
- Pointer Events cover mouse, touch and pen, and wheel events (which is what a two-finger trackpad swipe sends) move the map. The browser's own pinch-zoom and pull-to-refresh are switched off over the map.
- **Art.** Terrain is original pixel art with a small retro palette, drawn by code since milestone 1: `src/render/groundArt.ts` holds the grounds, their colors and how they blend, `featureArt.ts` the trees, hills and mountains, and `mapImage.ts` paints the world from them. Since milestone 2, `routeArt.ts` draws rivers, roads, railroads, bridges and harbors, and `settlementArt.ts` draws cities, fields, mines, lumber camps and forts. Cities grow outward from a heart that never moves, in one of six building styles by region, with works and smoking chimneys from the 1850s and tall blocks in great cities from the 1920s. Unit pictures are built (`src/render/unitArt.ts`, decision 46): each sits on a hexagon of the nation's color, the size and shape of a map hex (28×32 art pixels), so a unit fills its hex exactly. There is one sprite per weapon (36 machines, 9 hand weapons, 2 horse weapons) and one figure per soldier type, dressed three ways (for early, middle and late weapons), so all 517 pairings are assembled from the two parts and none is drawn by hand. Training chevrons and the commander's star are still to be added on top. Portraits start as simple placeholders and get their final art, along with a polish pass on the rest, in milestone 11. Any outside art or sound must be original or CC0, and is listed in a credits file.
- **Targets.** Smooth panning on a mid-range laptop and an iPad. AI turns under about three seconds on a Standard map.

### 4.6 Saving without a backend

- **Autosave** at the start of every turn, keeping the last three, plus named manual saves. **Built (milestone 4):** under **Game** in the top bar. Saves are kept in the browser's local storage, which is simpler than IndexedDB and has room for hundreds of games: a save is a few thousand characters, because the land is not saved. The same seed always makes the same world, and what the game has done to it is a short list of changes.
- **Carrying on.** Opening the page carries on from the last autosave of the world in its address, or of the last world you played if the address names none. "Start this world again" in the Game dialog begins afresh.
- **Export and import** a save as a file. This is the real safety net and also the way to move a game between devices.
- Every save carries a version number, and old saves are upgraded when rules change. *(Version 2 came with the War Cabinet. A version 1 save is upgraded as it is read: its nations get empty cabinets, to which candidates come at the start of the next turn, and its units have no commanders. A save of any other version is turned away. Version 3 came with the markets: an older save gets a recruit for each citizen and 4 of each first weapon in every city, empty depots and no mercenaries. Version 4 came with the rival nations: in an older save the two nations have met and are at war, as they always were, the enemy is a Trader with no ruler named, and the level is the even one.)*
- The game asks the browser for persistent storage (`navigator.storage.persist()`). *(Not built yet.)*
- **A known browser limit:** Safari can delete a site's stored data when the site has not been visited for seven days of browser use. Web apps added to the home screen appear to be exempt, but Apple does not guarantee it ([WebKit storage policy](https://webkit.org/?p=14403), [web.dev storage guide](https://web.dev/articles/storage-for-the-web)). The game will remind iPhone and iPad players to add it to the home screen and to export saves they care about. Milestone 11 makes the game installable and playable offline.

### 4.7 Testing and balance

- **Rule tests** for the engine: hex math, pathfinding, combat, prices, the turn sequence.
- **Replay test:** a recorded list of actions must always produce the identical end state.
- **Data checks:** every weapon has a price, every prerequisite exists, nothing in the trees is unreachable.
- **Headless simulator** (`npm run sim`): the AI plays itself hundreds of times with no screen and prints a balance report covering win rates by nation, personality and cabinet mix; how far down the order of inventions each nation gets; price stability; the greedy-trader check; and game length. This is the main balancing tool and it starts in milestone 3.
  - **What exists now:** `npm run sim` plays 100 games of four nations on Small worlds, the computer against itself, in under three minutes; a game with no winner after 200 turns is called off. (Until milestone 7 it played 200 games of two nations to 150 turns, in about 50 seconds.) `npm run sim -- 500 standard` changes how many games and the size of the worlds, a third word (`npm run sim -- 200 small even`) tries out another rule for when a hunter attacks: `even`, `linear` or `always`, and a fourth (`npm run sim -- 100 small game 2`) sets how many nations, from 2 to 8. The nations come from the roster in turn, so every personality sits in every seat. The report gives how the games ended, how long they took, how the fights went against the chances given, what helped the defender, and a table by kind of unit. The same command always prints the same report.
  - **First report (3 December 2026).** No winner in 198 of 200 games. Each side loses about half its army in six fights over the first few turns, and then the hunters that are left will not attack dug-in units at less than an even chance, for the remaining 140 turns. Lowering the chance they want to 40% decides a third of the games; even with no bar at all, half the games end with both sides down to their two guards, which never attack. Moving first gives no advantage. Cavalry are spent fastest (88% lost; they hold only 29% of the time when attacked), and the field gun wins 67% of its attacks but holds only 22% of the time.
  - **Second report, after decisions 60 and 61.** A winner in 126 of 200 games (63%), in 11 turns on average, with 4 of the winner's 7 units left. Moving first won 67 and moving second 59. The attacker won 65% of 1,790 fights, exactly its average chance. Of the 74 games with no winner, 53 ended with both sides down to their two guards, which never attack, and in the other 21 the units still out were field guns and cavalry that had no way through to the enemy: wheels cannot cross forest, hills or jungle without a road. Cavalry are still spent fastest (95% lost, holding 20% of the time when attacked) and the field gun wins 72% of its attacks but holds only 15% of the time.
  - **Eighth report, with rival nations (4 December 2026).** All 100 games ran to their end without an error, and the slowest turn of one nation took 19 thousandths of a second. A game had 3.4 nations on average, since many Small worlds have only three capitals. **A nation won 34 of the 100 games**, every time as the Dominant Superpower, after 115 turns on average; the other 66 were called off at 200 turns with 2.3 nations left, about 53 units each, and no fight in the last 33 turns on average. So with three or four nations, fifty years is usually not enough for one to take four cities in five; a full game has 800 turns. **The Aggressor wins far more than the others:** 24% of the nations that were Aggressors won, against 9% of Traders, 4% of Technologists and 1% of Fortress-builders. The two nations that start closest together won 14% each, the third 6%, the fourth none. Three pairs of nations met a game; peace was made 3.2 times and war declared 2.8 times, the first time on turn 46; war was declared in 93 of the 100 games, and a nation spent half its turns at war with a nation it had met. 1.1 nations a game lost their last city. 14 free cities were taken a game and 36 cities from another nation. There were 277 fights a game and the attacker won 61%, its average chance. At the end a nation took 1,155 in tax a turn, paid 284 in upkeep and had 28,871 unspent: **the computer still has far more money than it uses** late in a game, even with the buildings it now buys. The report has a new WAR AND PEACE section and a table by personality. *(On the way: the first four-nation runs ended in standstills. Armies of 130 units and more filled the roads, and columns of nations at peace blocked one another in narrow places. The army limit, the march through units at peace (assumption 121), sending idle hunters into cities, and making a winning nation fight on are what cleared them.)*
  - **Seventh report, with markets (4 December 2026).** The games hold their shape: a winner in 177 of 200 (88%, from 86%), in 66 turns on average, 77 as the Dominant Superpower and 100 by taking the loser's last city. Moving first won 90 and moving second 87. A side bought 190 units a game (181 before) and the inventions came at the same pace. As a side's turn began, a weapon it makes cost 123% of its price on average in a city that had one, and 13% of the time the city had none; a city had no recruit left only 3% of the time, so for the computer, which spreads its buying over many cities, it is weapons and not men that run short. The winner of a fight took the loser's weapons 57 times a game, and a side ended with fewer than 4 lying in its depots, so what is taken is issued or sold. Mercenaries offered themselves 4.5 times a side a game and were hired 22% of the time. **The greedy trader**, who buys every weapon going at its price for 40 turns and then sells them all back, lost 310 on average over 20 worlds, and its best result was a loss of 269. *(A first version of the check compared the trader's treasury with an idle nation's and seemed to show a gain: the trader went broke, its units deserted, and it saved their upkeep. The check now counts only what the trading itself paid and brought in.)*
  - **Sixth report, with cabinets (4 December 2026).** A winner in 172 of 200 games (86%, up from 78%), in 66 turns on average: 84 as the Dominant Superpower and 88 by taking the loser's last city. Moving first won 78 and moving second 94. A side hired 10.5 officials a game on top of its first three, 4.9 retired, and at the end it paid 8.4 officials 39 a turn out of 409 in tax, so seats and not money are what limit a cabinet late in a game. The rifled musket was invented by 92% of sides, on turn 25 on average; the rifled cannon by 89% (turn 30), the carbine and revolver by 83% (turn 37) and the breech-loading rifle by 81% (turn 41). Each of the five tactics was developed by about three sides in ten, around turn 70, so most generals retire before level 5, as planned. A commander added to the attacker's Attack in 58% of fights and to the defender's Defense in 50%. Sides bought 181 units a game against 257 before and ended with 956 in hand against 2,224: the money now goes on officials and dearer weapons. The report has a new CABINETS section.
  - **Fifth report, with an enemy that wrecks (4 December 2026).** Nothing else moved: a winner in 156 of 200 games (78%), in 62 turns on average, 64 as the Dominant Superpower and 92 by taking the loser's last city. The armies wrecked an improvement in 88 of the 200 games, about one in every two games, against 11.5 improvements and roads that Settlers finish a game. So wrecking is a nuisance beside a besieged city, and not yet a way to starve one.
  - **Fourth report, with money, cities that grow, Settlers and the 80% rule (4 December 2026).** A winner in 155 of 200 games (78%), in 62 turns on average: 63 as the Dominant Superpower and 92 by taking the loser's last city. Moving first won 74 and moving second 81. None of the 45 games with no winner was a standoff: both sides still had about 38 units and were fighting when the 150 turns ran out. A side bought about 130 units a game and no unit ever deserted, so the computer keeps within its means. A world starts with 20 cities and 17 more are founded a game; at the end each side held 15 and 7.6 were still free. At the end a side took 395 in tax a turn against 171 in upkeep and had 2,283 unspent, so **late in a game the computer has more money than it uses**; it buys at most three units a turn. The attacker won 68% of about 160 fights a game, exactly its average chance. Infantry are four in ten of everything fielded; cavalry are still spent fastest (85% lost, holding 24% of the time when attacked) and the field gun wins 76% of its attacks but holds only 13% of the time.
  - **Third report, with cities to take (4 December 2026).** A winner in 116 of 200 games (58%), in 29 turns on average: 14 by taking the loser's last city and 102 by destroying its army. Moving first won 65 and moving second 51. A world has about 20 cities; at the end one side held 6.8, the other 6.2, and 7.4 were still free. The armies start 21 hexes apart on average and the first fight comes on turn 5.5. Games run longer than in the second report (29 turns against 11), since hunters that see no enemy now go for the nearest city instead of straight for the enemy's capital. Of the 84 games with no winner, 62 ended with both sides down to their two guards.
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

*Milestones 8 to 11 below are replaced by stages C1 to C7 of the new course (section 0.4).*

| # | Milestone | What gets built | Done when | Size |
|---|---|---|---|---|
| M0 | Foundations | Repository; Vite + TypeScript + React project; tests; automatic publishing to GitHub Pages; hex math library; seeded random numbers | The live URL shows a hex grid you can move around on a laptop and a phone | S |
| M1 | The map | Terrain data, map generator, canvas drawing with camera and minimap, hex inspector, placeholder art | The 84×60 world generates from a seed and scrolls smoothly on a laptop and an iPad | M |
| M2 | The settled world | Settlement planner (cities, capitals, industries, roads, railroads, forts, improved land, each with its year); rules and data for improvements and routes; rivers as streams; pixel art for cities, routes, bridges, harbors and improvements; Year control, city names, a fuller hex inspector | A generated world shows cities joined by roads and railroads and ringed by worked land, and steps from 1800 to 2000 | M |
| M3 | Skirmish | Three-part units, stacks, movement and pathfinding along roads and across rivers, zones of control, win-or-die combat with a report, digging in, the turns-away-from-home count for vehicles, wrecking roads, bridges and improvements, fog of war, a simple AI, the first headless simulator | You can win or lose a two-sided skirmish against the AI with mouse or touch. **Fun check: combat gets adjusted here before anything is built on it.** | L |
| M4 | Cities and money | Who owns the cities already on the map (yours, rival, free), capture, funding and upkeep, citizens working the land for Food and Materials with an auto mode, Settlers (improving land by order or on auto, founding cities), one tax rate and unrest, buildings, city screen, fixed-price unit builder and templates, Dominant Superpower victory, saving and loading | The full loop works: earn, buy, fight, capture, earn more. A game survives closing the browser. | M |
| M5 | The War Cabinet | Ten seats, candidates, hiring, salaries, aging; inventors and designs with quirks; generals with their types and levels and the tactic each develops at level 5; the commander slot with subordinates; advocates; content for eras I and II | Over a 60-turn game your cabinet choices visibly change your army, and officials come and go | L |
| M6 | Trading economy | Stocks and manpower pools, moving prices, industries, selling, depots, battle loot, free-city arms dealers, foreign designs, reverse engineering, mercenaries, the Exchange upgrade | Prices respond to buying, selling and war, and the greedy-trader test passes | L |
| M7 | Rival nations | Full AI (cabinet, economy, strategy, operations, tactics), personalities, difficulty levels, diplomacy, the roster of nations and custom nation, new-game setup, AI in a background worker | The AI gives an active player a real fight on Normal, and 100 simulated AI-vs-AI games finish cleanly | XL |
| M8 | The full timeline on land | Eras III to VI on land: every weapon and tactic; railroads laid by Settlers once the military railway is invented; rail movement; the full order of inventions; standing orders and other tools that keep an 800-turn game moving; score victory *(built early: decision 83)*; news ticker; Field Manual; tutorial | A complete 1800–2000 land campaign plays from start to finish, with inventions arriving in their order in simulation | XL |
| M9 | Navies | Ships with their attack counts, admirals, naval combat, no-risk attacks on the shore, transports and landings, blockades, hidden submarines, overseas orders, naval tactics, AI naval play, island maps | Sea power matters: blockades hurt and invasions by sea work, for you and for the AI | L |
| M10 | Air power | Aircraft that fly out from a city or carrier and back with a paid refill, no-risk attacks on the ground, bombing cities, fighters, anti-air, carriers, air tactics, AI air play | Air power matters from about 1915 on, and stacks fear bombers | L |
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
| Balance | Soldier types × weapons × generals multiply fast, and a win-or-die fight makes every number matter. | Three numbers per unit worked out by one formula, the simulator, and the fun check in milestone 3. |
| Market exploits | A moving-price economy invites money loops and runaway prices. | Spread, price impact, price floors and ceilings, the greedy-trader test. |
| One general does everything | Unlimited subordinates could make a second general pointless. | Subordinates give only half the bonus, each of the seven general types helps one kind of fight and brings a different tactic, and the optional span-of-command knob. |
| Dense screens on phones | Markets and trees are a lot for a small screen. | Touch rules from day one, bottom sheets, phone layouts checked every milestone. Desktop and tablet stay the main targets. |
| Lost saves | Browsers, especially Safari on iPhone and iPad, can clear stored data. | Export and import, persistent-storage request, home-screen install. |
| Late-game drag | 800 turns is a long game, and large armies make turns slow. | Standing orders so quiet units stay quiet, templates and bulk actions, "attack with stack", fast AI turns, and the Dominant Superpower victory to end decided games early. |
| Art workload | Six eras of terrain, units and portraits. | Placeholder art first, counters assembled from parts, a small palette. |
| A busy map | Fields, roads, towns and forts all compete with the units that will stand on them. | Built things are drawn small and low; unit counters will sit on top with their own outline; city names can be switched off; the fun check in milestone 3 includes reading a crowded front line. |
| Generated worlds that play badly | The planner, not a designer, decides where roads, forts and farmland go. | Every rule is a number in one data table (`SETTLEMENT` in `src/data/cities.ts`), `npm run map:stats` reports what it builds over many seeds, and the fairness pass will score starting positions. |

---

## 7. Assumptions to confirm

Choices made without asking. Each is easy to change now and harder later.

Settled on 3 December 2026 and moved to section 2: game length, win conditions, how generals develop tactics, the look, chemical weapons, stack exceptions and world size. Assumptions 20 (what happens to a stack when its defender falls) and 26 (zones of control) were settled by decisions 51 and 50.

| # | Assumption | Alternative |
|---|---|---|
| 1 | A subordinate gives half the general's bonus | A different share |
| 2 | A general develops their tactic on reaching level 5, the top level | An earlier level, so more generals get there |
| 3 | Dominant Superpower triggers the moment a nation holds 80% of all cities (built this way in milestone 4) | Require holding them for several turns |
| 4 | Using chemical weapons worsens every nation's opinion of you | No diplomatic cost |
| 5 | Stack exceptions start with transport ships and carriers | Also larger garrisons in fortress cities |
| 6 | The four turns of a year are only a calendar, with no seasonal weather | Winter and mud affecting movement |
| 7 | You pick from about eight preset fictional nations or customize your own | Presets only |
| 8 | "Battle Sim" is only a working title | Your choice of name |

Added with the unit and battle rules on 3 December 2026. You set the rules (decisions 30 to 35); these are the gaps I filled while writing them down. Assumption 21 no longer bears on a general's level, which now comes from time in office and the nation's wins.

| # | Assumption | Alternative |
|---|---|---|
| 19 | Terrain, forts and cities raise Defense as before. A unit that neither moved nor attacked last turn is dug in (+50%). A defender attacked across a river or out of a ship gets +50%; a road across the river is a bridge, and takes the river out of it. | No dug-in or river bonus, or other figures |
| 21 | A general whose unit is destroyed escapes half the time | Always lost, or always escapes |
| 22 | Only fighters can attack aircraft, and they do it at the enemy's city or carrier | Fighters meet attacking planes over the target |
| 23 | Artillery attacks the next hex like any other unit, with no range | Guns that fire from two hexes away |
| 24 | Refilling an aircraft costs 10% of its price for each attack used | A different figure |
| 25 | A unit can always move one hex in a turn onto land it is able to enter | It must have the full cost in Movement |

Added with city management on 3 December 2026 (decisions 39 to 41). You approved the Settlers, tax, unrest and building figures as drafted; the citizen figures are mine.

| # | Assumption | Alternative |
|---|---|---|
| 27 | Citizens: the city's own hex gives 2 Food for free; a bare hex gives 1 and an improved one 3; a citizen eats 1 Food a turn; a new citizen costs 20 stored Food for each citizen the city has | Civilization's own figures, or others |
| 28 | A Town has 1 to 5 citizens, a City 6 to 11 and a Great city 12 or more | Other sizes |
| 30 | Unrest: +1 for every 4 citizens; the Theater (−2) and Stadium (−3) join the Courthouse (−2) as the buildings that appease it | Other figures, other buildings |
| 31 | Bombing a city uses the same roll as an attack on its best defender, and always hits an undefended city | A flat chance |
| 32 | The order of inventions (decision 47): each weapon needs the one before it in its own list. The armored car needs the machine gun, the biplane fighter needs the armored car, gas shells need the heavy howitzer, the gas mask needs gas shells, and the military railway needs nothing | Other links between the lists |
| 33 | Movement: a unit with any Movement left can always make one more step, even one that costs more than it has left; the step uses up the rest. A road costs half a point (a third for wheels) whatever the land, and a railroad is only a road until the military railway is invented | Civilization 1's rule, where a step that costs too much only sometimes succeeds |
| 34 | Stacks: a unit may march through a full hex of its own side, but not stop on it. Units standing on a city are drawn over it | No marching through; draw the city and show its garrison another way |
| 35 | A skirmish gives each side 2 Infantry, Guards, Scouts and Gunners with a field gun, and 2 Cavalry, at the two capitals the shortest march apart | Other armies; other starting places |
| 36 | An attack costs one point of Movement, and a unit with any Movement left can attack, as it can always make one more step. The attacker stays on its own hex, win or lose | An attack ends the unit's turn; the winner moves onto an emptied hex |
| 37 | What helps the defender is added together: hills (+50%) and dug in (+50%) make +100% | Multiplying them, as Civilization does, which makes strong positions stronger still |
| 38 | Any unit can attack the hex beside it, even land it could not enter | Only land the unit could move onto |
| 39 | Zones of control do not stop a unit stepping onto a hex its own side already holds, or into a city its side holds, as in Civilization | No exception |
| 40 | A unit can be sent only over land you have seen, and its route is planned from what you can see. If an enemy you could not see bars the way, the unit stops there and keeps the Movement it has not spent | Sending a unit into the black; losing the rest of its Movement when stopped |
| 41 | The computer knows the land and where your capital is from the first turn, but sees your units only by sight | It starts with a black map too and has to explore |
| 42 | The skirmish enemy: its two best defenders are the guard and never attack. A hunter halts when one of your units comes into sight. (When it attacks: decision 61 and assumption 49.) | Guards that sally out once the hunters are gone |
| 43 | After End Turn you watch only the stretches of the enemy's marches that your units can see, and every fight. Several fights in one enemy turn are listed in short in one report, at the top right | One report at a time, each to be closed; showing nothing but the results |
| 44 | A road is its links to the roads beside it. Wrecking a hex's road cuts all of them, and a neighboring stretch left with no link at all loses its road too. A city always keeps its road | A lone stretch of road that stays on the map, leading nowhere |
| 45 | A vehicle's turns away are counted when your own turn ends, and passing through one of your cities is enough to start the count again | Counting when the round ends; having to end the turn in the city |
| 46 | Nothing yet tells you on the map that a vehicle was lost for want of supply, and the computer does not yet plan around the count. Both come with the first vehicles, which need inventors (milestone 5) | Building them now, unused |
| 47 | The simulator: both sides are the computer and both know the land; a game with no winner after 150 turns is called off; one game is played on each world *(Since milestone 7: 100 games of four nations, called off at 200 turns: assumption 145.)* | The player's side starting with a black map; more games per world |
| 48 | Attack is raised by half, the same for every weapon, ships and aircraft included. In the simulator a quarter more decided too few games, and double made the attacker win 71% of fights, which leaves little for the land and digging in to do | A smaller or larger rise; raising only the land weapons |
| 49 | The enemy's will to attack: certain at an even chance or better; below that it is the square of (chance ÷ 50%), so 64% at a 40% chance, 36% at 30%, 16% at 20% and 4% at 10%. It thinks again every turn, so a standoff ends sooner or later. The decision is rolled from the game's own luck, so the same game still plays the same way | A straight line (as likely to attack as to win), which in the simulator decided fewer games because it often passes up good attacks |
| 50 | Any unit with an Attack above 0 takes a city by walking in, and takes every city on its way, even one it only passes through. Settlers cannot take a city | Only a unit that ends its move in the city; only soldiers on foot |
| 51 | A nation that loses its last city is out at once and its remaining units disband, as in Civ 1 | It fights on until its last unit is destroyed |
| 52 | A side with a city and no units left plays on, now that it can buy more. (In a game with no cities at all, the side that loses its last unit loses, as in the skirmish.) | Losing with the last unit, cities or not |
| 53 | A city you have explored always shows who holds it now, even with none of your units in sight of it. You are told when the enemy takes a city you have explored, and never about one you have not | The flag as you last saw it; news of every capture |
| 54 | The enemy's hunters make for the nearest city that is not theirs whenever they see none of your units, and march on, leaving the cities they take empty. It keeps its guard of two only while it holds its capital. Since unrest: a hunter alone in a city its side took within the last 20 turns stays there to keep it calm | A garrison left in every city for good |
| 55 | You and the rival still start at the two capitals the shortest march apart, with the same seven units each (assumption 35) | Capitals far apart, so each side has room to grow first |
| 56 | A city gives no sight of its own: you see around your units only | A city sees the hexes beside it |
| 29 | A world's cities start in 1800 at 1 to 5 citizens, in step with the 3,000 to 25,000 people the planner gives them | Larger or smaller starts |

Added with money, citizens, Settlers and saving (milestone 4, steps 2 to 5). You chose the date, the four training levels, 6 a citizen and 6 a unit, and an enemy that uses everything (decisions 67 to 70). These are the gaps I filled.

| # | Assumption | Alternative |
|---|---|---|
| 57 | A nation starts with 150 in its treasury. With decision 69's figures you begin 12 a turn short (seven units cost 42, a capital of five pays 30), so the 150 is about twelve turns in which to take a second city, disband a unit or raise the tax | A larger start; cheaper upkeep for the first army; a bigger capital |
| 58 | A unit goes up one level of training with every second fight it wins, attacking or defending, as far as Elite. Training multiplies Attack and Defense and nothing else | Promotion by chance after each win, as in Civ; a different count |
| 59 | The soldiers' price goes up and down with their training (80%, 100%, 120%). A city turns out its own level and no other: you cannot ask a city with a Barracks for cheaper Conscripts | Choosing the level at the counter |
| 60 | A bare hex gives 1 Materials on forest, hills and mountain, and 1 Food on any other land | 1 Food everywhere; nothing from bare mountain |
| 61 | Free cities stand still: no growth, no starving, no tax, no unrest, until a nation holds them | Free cities that grow by themselves |
| 62 | A nation that cannot pay is left with an empty treasury, with no debt carried over, and loses its newest unit: one each turn it cannot pay | Every unpaid unit deserts; the weakest goes first; a debt |
| 63 | A unit on order waits a turn if its city is full when it should muster, and is lost, with no money back, if the city has been taken. Units on order count against the three a city's hex can hold | Mustering beside the city; a refund |
| 64 | A city in revolt sells no units but still sells buildings. Only units that can fight calm a city: Settlers do not | No purchases at all in a revolt |
| 65 | Settlers put on auto are assigned to the nearest city you hold; to assign them to another, walk them there first. On auto they build only farmland, mines and lumber camps: no roads, no forts, and they never found a city by themselves. With nothing left to improve at their city they come off auto and wait | Picking the city from a list; auto road-building; moving on to the next city by themselves |
| 66 | A road can only be started on a hex beside a road or a city, and an improvement only on a hex that has none: to change one, wreck it first | Roads anywhere; building over an improvement |
| 67 | Founding a city needs Movement left, so Settlers that arrive with none found it next turn. The new town is a Farming town, has a harbor if it stands beside water, takes the land that lies nearer to it than to an older city, and clears any improvement under it | Founding on arrival; choosing the industry |
| 68 | You are not told the name of a city you have not found. If one is too near for Settlers to found a city, the refusal says only "too close to another city" | Saying nothing until the city is found |
| 69 | The Academy, for now, only makes recruits Veterans; "better general candidates" waits for generals. The Sawmill and forge, Arsenal, Factory, Exchange, Port, Naval base and Rail hub are not for sale until what they serve is built | Selling them now with no effect |
| 70 | A Fortress adds to the other Defense bonuses (assumption 37) and shows as "Fortress" in the battle report | Multiplying |
| 71 | The 80% rule counts every city in the world, the ones founded during the game included | Only the cities the world began with |
| 72 | How the enemy spends: it buys nothing it could not keep (its tax must cover the upkeep, the new unit's included); it buys a Courthouse, then a Theater, then a Stadium for a city that is not calm; a Barracks for its capital once it has 170 and income to spare; one unit of Settlers at a time, from a city of three citizens or more; and up to three units a turn in the order Infantry, Cavalry, Infantry, Gunners, at its capital first. It never changes its tax, buys no Granary, Market hall, Academy or Fortress, and never disbands a fighting unit. (Wrecking: assumption 79) | A smarter or a thriftier enemy; difficulty levels (milestone 7) |
| 73 | The enemy's Settlers found a city on the best site within 8 hexes (the land it stands on and the land around it must be worth 6 by the planner's own scores), improve its land when there is no site (the land of all its cities, nearest work first, not one city each), and disband when there is nothing left to do | More or fewer new cities |
| 74 | You do not see the enemy's Settlers at work, and are not told when it founds a city: the count of cities in the top bar simply goes up | News of every city founded |
| 75 | Saves live in the browser's local storage. The game keeps its last three autosaves and carries on from the newest when the page opens. A world started again forgets its autosaves; named saves stay until you delete them | IndexedDB; more autosaves; asking before carrying on |
| 76 | The four turns of a year are called Winter, Spring, Summer and Autumn, starting with Winter 1800 | Quarters ("Q1 1800") or months |
| 77 | Any unit can be disbanded from its card, with nothing paid back | A part of its price returned; selling its weapon (milestone 6) | *(Since milestone 6 a unit disbanded in one of your cities leaves its weapon in the depot there.)*
| 78 | On a phone the top bar takes two rows and leaves out the count of cities | A menu |
| 79 | When the enemy wrecks: only a hunter that is beside one of your units and decides not to attack this turn, and only the farmland, mine or lumber camp it stands on, on land worked by a city another nation holds. It costs the unit its turn, as it does yours. It never wrecks forts or roads (it shelters in the one and marches on the other), never the land of a free city or of its own, and never stops to wreck on the march. You are told when it wrecks land of a city of yours. In the simulator it wrecks about one improvement in every two games | An enemy that goes out of its way to wreck, or that cuts roads |
| 80 | A change to the land shows at most two hexes from where it was made, so that is the part of the picture painted again | Painting the whole world again after every change |
| 81 | One number for each official, from 1 to 5 (decision 72): fee 25 a point, salary 2 a point each turn. Candidates come with 1 to 4; only a general rises further, in office | Separate figures for fee and salary; ability 5 for hire |
| 82 | Five candidates, at least one of each kind, aged 30 to 50, replaced every 12 turns whether hired or not | A pool that refills one at a time; candidates who stay until hired |
| 83 | Each nation starts with one inventor, one general and one advocate of ability 1, aged 40 to 50, and with 300 in its treasury in place of 150. The first army already costs more than the first city pays, and 150 left nothing to hire with | Keep 150; better starting officials |
| 84 | Retirement only, from 55, checked at the turn of each year: the chance is 4% for every year of age from 55 on. Nobody dies in office apart from a general lost with a unit | A separate chance of death; retirement checked every turn |
| 85 | When the treasury is empty the newest unit deserts first; only a nation with no unit loses an official, the one hired last | Officials resign before units desert; the dearest official goes |
| 86 | Generals get 1 experience a turn and 5 for every fight their nation wins, whoever fought it; 60 make a level. A general hired at level 4 needs 60 | Experience only for the general whose unit fought |
| 87 | When a general leaves, the units they led lose that commander at once, and the news says how many. Section 3.8 first planned a bonus that fades over a few turns: I left that out to keep it to one rule | The fading bonus, with a prompt to reassign |
| 88 | A general leads one unit in person. Given a second, the first is left with a subordinate. Bought "in person" while leading another unit, the new unit gets a subordinate. A general who gets away from a destroyed unit leads none until told to | Refusing the second order |
| 89 | A commander's bonus is added to the other bonuses in a fight, like the land and digging in. A Besieger counts against a city or a fort; a Raider when the attacking unit stands in forest, jungle, hills or mountain | Multiplying; a Besieger against cities only |
| 90 | What can be invented now: the four land weapons of era II, at 40, 60, 40 and 50 work. An inventor does their Ingenuity a turn, twice that in their own field; on a shared project the one who does the most leads and each helper adds 60% | Other amounts of work; helpers adding less each |
| 91 | One quirk for each inventor, of three: Precise (Attack +10%), Sturdy (Defense +10%), Frugal (price −15%). Section 3.8 spoke of one or two quirks and of Rugged (−20% upkeep): a second quirk and upkeep by design wait until there is reason for them | Two quirks; Rugged now |
| 92 | The military railway cannot be invented yet, and no engineer comes forward as a candidate: the roadmap puts railroads laid by Settlers in milestone 8, and the invention would do nothing before then | Railroads by Settlers now |
| 93 | Advocates now: Treasury, Recruiting, Supply and Morale, at 4% a point (Morale: 3 turns a point off the 20 a taken city stays unsettled). Recruiting takes its share off the soldiers and not the weapon. Trade, Diplomacy and Intelligence do not come forward until they have something to act on | Other figures; all seven portfolios now |
| 94 | Only the five tactics that act on something in the game come with candidates now: Ambush, Woods cover, River crossing, Deep trenches, Home guard | All twelve, seven of them doing nothing yet |
| 95 | Re-arming (decision 73) costs the new weapon's full price, with nothing back for the old one, and may be to any weapon you have, an older one included. The unit keeps its commander too | A trade-in; only to a newer weapon of the same line | *(Since milestone 6 the old weapon goes into the city's depot, and the new one comes from the depot or the market there.)*
| 96 | How the enemy runs its cabinet: see the last point of the list in section 3.8. In short, it keeps its inventors busy, hires steadily within a quarter of its tax, hands out subordinates and never risks a general in person | An enemy that leads in person, or dismisses weak officials |
| 97 | The enemy's home guard is still its two best defenders, but a unit standing at home now stands in for a guard who is not there yet. Without this a unit re-armed in another city drew a guard away before it arrived | Guards fixed for the whole game |
| 98 | You are not shown the enemy's cabinet, nor who leads an enemy unit, except as a line in the report of a fight against it. Seeing more is the Intelligence advocate's job, later | Showing commanders on enemy cards |
| 99 | No two officials a nation knows at once share a family name, so that "Marrowby's subordinate" points at one general | Leaving names to luck |
| 100 | Screens: a Cabinet button in the top bar (key C) with a gold dot while an inventor has nothing to do; the top bar's tag line is hidden on screens narrower than 1500 pixels to make room; the money figure counts salaries | A cabinet panel beside the map |
| 101 | The price ladder: 100% with four or more in stock, 120% with 3, 150% with 2, 200% for the last. Nothing ever costs less than its price | A discount when a market is overstocked (the plan had 0.6×) |
| 102 | A market keeps 4 of each weapon, 8 of what its industry makes, and 4 more of each with an Arsenal. Farming makes horse weapons, Gunsmiths hand weapons, a Foundry artillery; a Shipyard makes nothing until there are ships | Other sizes; industries that also change the price |
| 103 | Making a weapon takes 3 Materials for the city's industry and 6 otherwise, and a city's own workshops give 2 Materials a turn, so that a city with no mines or forest still restocks slowly | No free Materials; a cost that follows the weapon's price |
| 104 | Recruits: one for each citizen (two in a Farming city), one back every third turn, in every city at once | Coming back faster in bigger cities; tied to Food |
| 105 | A unit takes its weapon from the depot before the market, without asking, and your own design before a captured one | A choice each time |
| 106 | The market pays 70% of what it would ask after the sale (85% with an Exchange), and a stock above its normal size never runs down | A falling stock; a different spread |
| 107 | The Exchange only raises what the market pays. The plan also had prices moving less there | Both |
| 108 | A Factory's second industry is fixed: a Foundry for a Gunsmiths city, Gunsmiths for any other | You choose |
| 109 | The Trade advocate takes 4% a point off the price of weapons. The plan had "smaller sell-back penalty, better dealer prices, bigger stocks" | Any of those |
| 110 | Loot: half the time, the weapons of the one unit that lost the fight (not of a whole stack that fell with it), to the winner's nearest city however far | Always; a share that grows with the win; lost if no city is near |
| 111 | Whether loot is taken is read from the last digits of the fight's own roll, so that adding loot did not change the luck of any fight | A second roll |
| 112 | A sample halves the work of an invention, wherever you hold it: depot, market or a unit's hands | Only in a depot; a smaller cut |
| 113 | Mercenaries: 1 chance in 4 each year, one offer at a time, four turns to decide, in a city of yours chosen by luck, at 150% of the price, with the newest weapon you make yourself. With no dealers (decision 78) they come to your own cities, not to free ones | Rarer or dearer; foreign weapons; your choice of city |
| 114 | With decision 78, these parts of the roadmap's line are not built: free-city arms dealers, foreign designs for sale, and overseas orders (which were to come with navies) | Any of them, later |
| 115 | A free city's market stands still, like its citizens, and is found as the world left it by whoever takes the city | Free cities that restock |
| 116 | A captured city's market keeps the designs it had, and never makes more of one its new holder has not invented | It goes on making them |
| 117 | How the enemy trades: see the list at the top of section 3.7. It never buys weapons ahead for its depots | Hoarding when prices are low |
| 118 | Screens: the city panel shows the city's industry, its recruits and what its Materials are making; the weapon list in "Buy a unit" says how many are left or lie in the depot, and a line under the button says what the next ones will cost; a "Market and depot" list has a Buy and a Sell button for each weapon; an offer of mercenaries shows in its city and in the news | A separate market screen |

Added with the new course (section 0, 5 December 2026). You set the direction (decisions 84 to 96); these are the gaps I filled in the outline. Each is settled for good in the stage that builds it.

| # | Assumption | Alternative |
|---|---|---|
| 148 | A nation starts with one Settlers unit and nothing else, as you chose | A second unit to guard it |
| 149 | A city still works the land within two hexes | Civ 1's fatter cross of 20 hexes |
| 150 | Mood follows Civ 1: happy, content and unhappy citizens, and disorder. Today's Unrest number goes | Keep the one Unrest number, fed by size and calmed by luxury |
| 151 | Citizens taken off the land become entertainers, tax collectors or scientists | No specialists |
| 152 | Units are still paid for in money each turn, as now | Civ 1's way: each unit takes Production from its home city |
| 153 | Buildings cost money each turn to keep | No upkeep on buildings |
| 154 | One discovery is researched at a time, each costing more than the last | A fixed cost for each discovery |
| 155 | About 60 discoveries in six ages, and about 38 weapons | A longer or shorter tree |
| 156 | Soldier types stay as they are, and Caravan and Envoy are added as unarmed types | A shorter list of soldier types |
| 157 | An old unit is re-armed in a city for money | It must be disbanded and built again |
| 158 | Generals are hired from candidates for money and a salary, as now, and retire after a number of turns | A general appears when your units have won enough fights |
| 159 | Tactics are still developed by generals | Tactics become discoveries in the tree |
| 160 | About five governments and about 18 wonders, with names and effects of our own | More or fewer |
| 161 | Discoveries are not traded or demanded in talks. An envoy can steal one | Trading discoveries when making peace |
| 162 | No pollution and no spaceship | Either, as Civ 1 had |
| 163 | The stages come in the order C1 to C7 of section 0.4 | The peaceful side before ships |

Added with rival nations (milestone 7). You chose war and peace the Civ 1 way, one to seven rivals, and five difficulty levels that change only income and prices (decisions 80 to 82). These are the gaps I filled.

| # | Assumption | Alternative |
|---|---|---|
| 119 | Nations meet when a unit of one stands next to a unit or a city of the other | When one first sees the other |
| 120 | When a rival meets you its ruler speaks first, and you must answer before you can end the turn. Until you answer you are at war, but its units do not attack you | It waits for you to speak; it attacks meanwhile |
| 121 | **A rule you did not state:** a unit may march through a hex where units of a nation at peace stand, but not stop on it, and those units hold no zone of control. Without it, armies at peace blocked each other's roads for good in the simulator | They block like enemies; units at peace share a hex |
| 122 | At peace you may not wreck the other's land either | Wrecking allowed, as an act of war |
| 123 | Declaring war is one click and takes effect at once, with no penalty and no warning to the other. Breaking a peace costs you nothing with anyone else | A turn's notice; a loss of standing |
| 124 | You may ask a nation for peace once a turn, and it answers at once | A wait for the answer |
| 125 | Strength is the Attack and Defense of every unit and 5 for each city. Every ruler knows every other's, and the Nations screen shows you theirs | Hidden strength; counting money, weapons or training |
| 126 | When a rival wants war: the personality bars of 100%, 130%, 130% and 160%; only against a nation it can march to; one war at a time; and, an Aggressor apart, only once no free city is left in its reach | Other bars; several wars at once |
| 127 | A rival 10% stronger or more asks a price for peace: a quarter of your money, rounded up to 10, never less than 50, paid once | A fixed sum; a sum each turn; a city |
| 128 | A rival at war asks you for peace no sooner than 8 turns after you last talked. It keeps a peace 16 turns at least, and after that may break it on up to one turn in ten | Other figures |
| 129 | A rival never attacks you out of a peace without a word: it demands a tribute, and it is war only if you refuse. (Civilization's rivals sneak-attacked.) | Sneak attacks |
| 130 | Between two nations the computer plays no money changes hands; they make peace only when neither would ask the other a price, so a nation that is clearly winning fights on | Tribute between them |
| 131 | No grudges and no opinions: attacking a free city costs you nothing with anyone, and free cities work as before. The plan had every nation think worse of you for it | Opinions |
| 132 | Four personalities, with the figures in section 3.11. Sea power waits for navies. Two nations of each on the roster | Other figures; a fifth |
| 133 | The eight nations, their rulers and their colors are mine. There are no flags, and no naming flavor: cities keep the names the world gave them, and officials come from the one pool of names | Flags; names by nation |
| 134 | The levels are Recruit, Sergeant, Captain, Colonel and Marshal, at 70/125, 85/110, 100/100, 115/90 and 130/80 (their tax / their prices, in percent of yours). Prices means soldiers, weapons and buildings: not mercenaries, hiring fees, salaries or upkeep | Other names and figures |
| 135 | A new game starts with three rivals on Captain unless you choose otherwise, and remembers your last choice in this browser | Asking every time |
| 136 | You choose how many rivals, not which: the world decides, and the same seed brings the same rivals | Picking each rival |
| 137 | Where nations start: the two capitals the shortest march apart, then one at a time the capital nearest by march to one already taken. So rivals start as neighbors, and on a Standard world the far capitals fill last | Spread as far apart as possible |
| 138 | Your nation's personality does nothing while you play it. A nation of your own is a name and a color; the roster nation whose color it takes stays out | A personality for the player |
| 139 | The computer's army is limited to 7 units, and for each city 2 and its garrison. It spends the rest on six kinds of building, one a turn, keeping 150 back | No limit; other buildings |
| 140 | A computer hunter with nothing to hunt goes into the nearest city of its own, and one whose way is blocked all turn steps back toward one | Standing where they are |
| 141 | The only unit in a city just taken still stays until it has settled, whatever the personality | An Aggressor moves on at once |
| 142 | The Diplomacy advocate: each point makes every rival reckon itself 4% weaker beside you. The plan also had a warning before a rival declares war; assumption 129 gives everyone that | Other figures |
| 143 | A fight between two rivals is not played out and gets no report, and a city one takes from another is news only if you have seen the city. A nation you have met that loses its last city is announced | Reports of every fight in sight |
| 144 | The background worker works out the rivals' whole turn, and the page then plays it back. Where a browser will not start a worker, the turn is worked out on the spot, as before | Working out one nation at a time |
| 145 | The simulator now plays 100 games of four nations and calls a game off at 200 turns. Two in three of those games have no winner by then (section 4.7) | Longer games; fewer nations |
| 146 | The top bar's tag reads "Rival nations", the World button opens New game, and "New world" keeps your nation, rivals and level on a new random world | A separate New game button |
| 147 | The score is 10 for each city, invention and tactic, and 1 for each citizen and armed unit. Battles won are not counted (the game keeps no count of them). The game stops in 2000: you cannot play on. Equal scores go to the nation that moves first | Other points; counting battles won; playing on after the scores are counted |

**Left out for good (decision 45):** bombing a city's industry, paratroop drops, naval mines and landing craft. Reconnaissance flights and transport planes went with them. Hidden submarines are back.

Added with the settled world (milestone 2). You asked for land improvements like Civilization's and for cities, roads, railroads and rivers; these are the choices I made to get there.

| # | Assumption | Alternative |
|---|---|---|
| 9 | Any unit can wreck what it stands on, and only Settlers build it again. (Who improves the land is settled: decision 40. How wrecking works: decisions 57 and 58.) | A city repairs its own land in time |
| 10 | Four improvements: Farmland, Mine, Lumber camp and Fort | More kinds, such as oil wells after 1900, fishing harbors or plantations in the jungle |
| 11 | Improvements give Food (growth and recruits) and Materials (weapon stocks), not money | They add straight to a city's funding |
| 12 | Farmland needs water next door and spreads from rivers and coasts one hex at a time | Farmland anywhere on grassland |
| 13 | A fort adds 50% to defense on top of the terrain, and stands on a hex with no other improvement | Forts stack with farmland or mines; a different bonus |
| 14 | A game starts with the 1800 picture: small towns, the short roads, no railroads. *(The Year control is gone: decision 67.)* | Start later or more built up |
| 15 | About 46 cities on a Standard world, eight of them capitals, at least four hexes apart | More and smaller, or fewer and larger |
| 16 | A city works the land within two hexes | One hex (tighter, more bare country) or three |
| 17 | Railroads are main lines: stations for the better half of the cities and every capital, about six in ten road hexes | Rail to every town by 1950 |
| 18 | Rivers stay on hex sides (lines to defend and bridge) and are drawn as natural streams | Rivers running through the middle of hexes |
