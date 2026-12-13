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
| 94 | Peaceful systems | Governments, wonders (our own list) and caravans and envoys are in. Barbarians and tribal villages are not *(Changed by decision 156: envoys are gone, and caravans are out for now.)* |
| 95 | Winning | As now: four cities in five at any time, or the highest score when turn 600 ends *(Changed by decision 128: 95 in 100 of the citizens.)* |
| 96 | Rollout | In stages, each published to the live site when it plays from turn 1 to the end |
| 97 | Difficulty, after 1.0 | The five levels are to be five different computer players, each better than the last, in place of five sets of bonuses. Your win on turn 188 is the measure of the easiest. *(Changes decision 82. Built and published: section 0.6, "After 1.0: the five levels".)* |
| 98 | Better rivals | They are to be trained by tournament: the numbers they decide by are tried against each other in the simulator, and the winners kept. The obvious gaps in how they play are closed first (section 0.6, "After 1.0") |
| 99 | Smarter rivals | They are to mass before an assault, choose which city to go for, and react to a threat, so that a decoy can draw them off. Six stages, each a switch in the playbook and each measured against the Marshal before the next: the threat picture, the target, massing, reacting, falling back, retraining. They react only to what they see or lately saw. *(Stages 1 to 4 built and published, and used by no level: section 0.6.)* |
| 100 | Soldier types, after 1.0 | Four that fight, in place of ten: Defenders, Attackers, Rangers and Operators. Operators run every machine (vehicles, ships, aircraft) and carry nothing else; the other three carry anything held in the hand, ride any horse and serve any gun. No unit is ever "not trained on" its weapon. Defenders have Defense +50%, Attackers Attack +50%, Operators nothing, Rangers 1 more Movement and Attack +100% from hills and +200% from a mountain. This changes decision 89 |
| 101 | Training, after 1.0 | The generals, their tactics, the staff window, hiring fees and salaries are gone. In their place is one switch: the type of soldier the nation trains now. Every unit of that type rises a level after 10 turns of training, Conscript to Regular to Veteran to Elite, for nothing. A level is also raised by winning 2 fights, attacking or defending. This changes decision 92 |
| 102 | Automatic Settlers, after 1.0 | When the land of the city they tend is done they go on to the nearest other city with land left, and come off auto only when there is none |
| 103 | The land, after 1.0 | Civ 1's land system, with our own names: every kind of land gives a fixed Food, Production and Trade; some hexes hold a special resource that gives much more; about half the grassland gives 1 Production; Settlers lay farmland, dig mines, clear forest, jungle and wetland, and plant forest; a chiefdom gets 1 less from any hex that gives 3 or more of something |
| 104 | Rivers, after 1.0 | Rivers run through the middle of hexes. A river makes its hex better land: 1 more Trade, and water for farmland on it and beside it. It does nothing to units, movement or battle. Bridges, the cost of crossing and the defender's bonus across a river are gone |
| 105 | Unrest, after 1.0 | Big empires are restless. Each government rules so many cities in peace; past that, one more citizen in every city is unhappy, and another for every 4 cities more. The first 4 citizens of a city are still content. Pollution: not now. (The unrest for too many cities was taken out on 8 December 2026, decision 136; the numbers of cities stay for corruption, decision 132) |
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
| 121 | The power graph, after 1.0 | A line for each nation over the turns: 60 for each citizen of its cities, plus the Production cost of every unit it has (a city of one, a city of two and Rangers with clubs: 180 and 35). It is written down each turn, kept in the saved game, and opens as a window of its own from the top bar |
| 122 | Attacking stacks, after 1.0 | How much readier a rival is to attack a hex for each unit more that would fall with its defender is a number in the playbook, and training sets it. It is not a fixed rule |
| 123 | How the rivals are trained, from 7 December 2026 | The players in a tournament play each other: the champion and the candidates that lately held their own against it. No fixed table, such as the Marshal, is the opponent in training; it is only measured against afterwards. Every game runs to its end, turn 600. A day's training is rounds of two hours with a check after each |
| 124 | What a difficulty level is, after 1.0 | A mix of three players: easy, medium and hard. With three rivals: level 1 all easy; level 2 two easy and one medium; level 3 all medium; level 4 two medium and one hard; level 5 all hard. Mixing the rivals makes a game more fun |
| 125 | A rival's city guards, after 1.0 | A rival keeps the Defenders in its cities armed with the best guard weapon it knows. With money it rearms them, before it spends on anything else and without holding its reserve back. Without money the city makes a Defender with the new weapon ahead of its other orders, and the old guard is let go when the new one has come. The figures of Defenders and weapons stay as they are |
| 126 | Unit upkeep, 7 December 2026 | A unit beyond those its cities keep for nothing costs 3 money a turn, in place of 2 (decision 108) *(Changed by decision 165.)* |
| 127 | An army weighs on the city that raised it, 7 December 2026 | Under a chiefdom or a kingdom every 2 military units a city has raised make 1 of its citizens unhappy. In a republic every unit makes 1 unhappy, in a democracy 2. A party state bears any army (the user did not name it). Every armed unit the city built and its nation still has counts, wherever it stands. (Taken out on 8 December 2026: the weight is on the whole nation, decision 136) |
| 128 | Winning, 7 December 2026 | A nation wins the moment its cities hold 95 in 100 of all the citizens in the world, in place of four cities in five (decision 95). *(85 in 100 since 12 December 2026.)* The citizens of every city count, free cities included. The last nation left and the highest score at turn 600 win as before |
| 129 | War kills citizens, 7 December 2026 | Each attack won against a unit in a city kills one of the city's citizens, but never its last. Taking a city kills one of its citizens as well, and a city with only 1 citizen is destroyed when it is taken: it is gone from the map, as in Civ 1. (The user: "Each successful attack on a city kills a citizen"; the city of 1 and the taking were asked and answered.) A city that grows with its size defending it was offered and declined: "that would cause the game to end in stalemate" |
| 130 | How a city is drawn, 7 December 2026 | As in Civ 1: a city is a box in its holder's colour, grey for a city nobody holds, with the number of its citizens on it. There is no picture of a town. (First built as a small number plate over the town's picture; the user: "The number doesn't actually look good. Do it Civ 1 style. You don't need an actual picture of a city.") |
| 131 | The content limit, 7 December 2026 | The first 3 citizens of a city are content, in place of 4: every one after them is born unhappy. Set by the user, so that cities become restless more easily |
| 132 | Corruption, 7 December 2026 | For each city a nation holds beyond those its government rules in peace (chiefdom 4, kingdom 6, republic 8, democracy 10), every city of its loses 2% of its Production and of its Trade, the capital included, up to 75%. The loss is rounded to the nearest whole. Chosen by the user as the first brake on the nation that gets ahead: first "3% a city", and 2% after the first test stopped the game. (From 8 December 2026 the percent goes by the government: decision 138) |
| 133 | Free units, 7 December 2026 | A nation keeps a fixed number of military units for nothing, whatever the number of its cities: chiefdom 6, kingdom 10, republic 5, democracy 0 (first 4, 10, 4 and 0; raised by the user after the first test). Every military unit beyond costs 3 money a turn. Units that are not military cost no money and take none of the free places: Settlers, caravans, envoys and transports. This replaces the units each city kept for nothing (decisions 108 and 126). The user: "One fixed number, chiefdom 4, kingdom 10 republic 4, democracy 0 ... Non military units (transport, diplomat, settler) do not count". The same meaning of "military unit" holds for the unrest a big army brings (decision 136): a transport does not count there *(Changed by decision 165.)* |
| 134 | No party state, 7 December 2026 | The party state and its discovery are gone (the user: "Get rid of party state"). There are four governments. A warlike rival becomes a kingdom and stays one. A save that holds a party state loads as a kingdom |
| 135 | A finished order empties the store, 7 December 2026 | When a city makes a unit, a building or a wonder, its store of Production goes to 0: whatever was stored beyond the cost is gone. A city that has not finished keeps all it has stored, with no ceiling, and what is stored still carries over when the order is changed. The user, on a city that made a unit every turn out of one big store: "when a city produces something it's store of production goes to 0. That way multiple units cannot be produced with one giant store. It still allows overflow production to be reused on single high value assets like wonders." Before, the cost was taken off and the rest stayed |
| 136 | The army a nation holds in peace, 8 December 2026 | One number for the whole nation: a chiefdom holds 6 military units in peace, a kingdom 8, a republic 5, a democracy 0. Beyond that there is unrest in every city of the nation: 1 more citizen born unhappy in every city for every 4 military units beyond the number, or part of 4. No city is weighed on for the units it raised, and there is no unrest for holding too many cities: this replaces decision 127 and the unrest of decision 105. The user: "a universal limit for the number of units that the nation can have before the cities go into unrest ... There's no citywide unrest with units"; "there is no more too many cities unrest. The unrest is general, you decide how". The numbers are the user's; how much unrest (1 citizen a city for every 4 units) is mine. Military units are those of decision 133. The units a nation keeps for nothing are unchanged (decision 133), so a kingdom pays nothing for 10 but holds only 8 in peace |
| 137 | What the rivals are told about it, 8 December 2026 | The rivals' number for how many cities to stop at is gone (the user: "Remove it, add one for units"). In its place a trained number says how many military units beyond those its government holds in peace a rival will raise; at that number it orders no more, not even a guard for an empty city. Left out, a rival raises units for as long as it can pay for them |
| 138 | Corruption by government, 8 December 2026 | How corrupt a nation is goes by its government, most in a chiefdom and almost none in a democracy. For each city beyond those it rules well, every city of the nation loses: a chiefdom 3% past 4 cities, a kingdom 2% past 6, a republic 1% past 8, a democracy 1% past 20. Still up to 75%, rounded to the nearest whole. With 20 cities that is 48%, 28%, 12% and nothing. This replaces the one figure of 2% (decision 132). The user: "The amount of corruption should be dependent on which form of government ... with almost none in democracy. We're basically going to push units towards democracy"; the figures were my proposal and the user said "Build with these". For a democracy I had offered "1% past 20 or simply 0" and built the first, as "almost none" |
| 139 | The Courthouse, 8 December 2026 | A new building: it halves the corruption in its city (the percent, rounded down). It costs 40 Production and 1 money a turn, and comes with Written law. Asked by the user ("They should also build courthouses to stop the corruption"); the cost and the discovery are mine, set at a Temple's so that it pays in a small city |
| 140 | The rivals and the governments, 8 December 2026 | Every rival chooses its government the same way, by what it would bring in: the warlike are no longer held to a kingdom. A rival makes for Kingship, the republic and Parliament when three trained numbers say so (after so many of its weapon goals), and its cities order a Courthouse once corruption takes so much from them (a fourth trained number; 3 unless told). Until now a rival learned only what led to its weapons, and none of the three discoveries is on that road: every rival stayed a chiefdom all game |
| 141 | Experience for a beaten stack, 8 December 2026 | A unit that attacks a stack and destroys it counts a win for every unit of the stack, not one for the fight: with 2 wins to a level, a unit that beats a stack of two outside a city goes up a level at once. It holds for every nation, and only for the attacker: a defender that beats an attacker has beaten one unit. In a city or a fort only the defender is lost, so there it is one win, as before. The user: "I want to gain experience for defeating them like I defeated each individual one of the units" |
| 142 | No limit to a stack, 8 December 2026 | Any number of units share a hex: land units, ships, and aircraft based in a city. This ends the limit of three of section 3.4. A finished unit no longer waits for room in its city, and a ship puts in at a city however many stand there. What a ship carries is not a stack and is unchanged: a transport its soldiers, an aircraft carrier 3 aircraft. A stack that loses outside a city or a fort is still lost whole. The rivals keep to three of a kind on a hex by their own habit (the rule no longer makes them), so that their play is what it was. The user: "I want to stop the cap of no stacks greater than 3. I don't really think it's a very purposeful cap" |
| 143 | Units in a city are at peace, 8 December 2026 | The number of military units a government holds in peace (decision 136) counts only the units outside the nation's cities. A military unit standing in a city of its nation counts for nothing toward unrest, whatever it is: soldiers, a ship in port, an aircraft at its base. It counts again the turn it leaves. So a democracy, which holds none, can garrison every city, and brings unrest only by sending units out. The user: "if the military players sit in a city, they don't count towards that. They're peaceful if they sit in a city". What units cost is unchanged, and that is my reading: every military unit beyond those kept for nothing (decision 133) is still paid for, in a city or out of it |
| 144 | Cheaper discoveries, 8 December 2026 | A discovery costs two thirds of what it did: four thirds of the square of which discovery it is, to the nearest whole number, in place of twice the square (decision 118). So 1 science for a nation's first, 5 for its second, 133 for its tenth, 533 for its twentieth and 3,333 for its fiftieth, where they were 2, 8, 200, 800 and 5,000. Nothing else about science changes. The user: "I would slightly quicken the track to modern science by just decreasing the amount of science needed to it. That way we get more modern endings"; of four measured cuts the user chose the one between a quarter cheaper and half |
| 145 | No limit on science, 8 December 2026 | No government limits the science rate: it can be set to 100% under any of them. A government still limits tax and Luxury, each to 60% for a chiefdom, 70% for a kingdom, 80% for a republic and 100% for a democracy; when a change of government leaves one of them too high, what is over goes to science. The user: "drop the capping of science that the forms of government do". Keeping the limit on tax and Luxury is my reading of that: only science was named. The user also noted that a republic and a democracy make the land give more than a kingdom and a chiefdom: they do already (+1 Trade from every worked hex that gives Trade, and a chiefdom's rich hexes give 1 less), and nothing was changed there |
| 146 | The rivals choose their tax and Luxury, 8 December 2026 | Two new trained numbers, `taxRate` and `luxuryRate`: the share of its Trade a rival puts into tax and into Luxury, in steps of ten percent, all game long; science gets the rest. A rival still raises its tax, from science first and then from Luxury, when it cannot pay its way. A rival without the numbers plays as before: all into science while it makes for a weapon (now a full 100%, since no government caps it), and its personality's rates after. The user: "Allow the models to pick the tax rate and the luxury rate". One number each for the whole game, not one for each stage of it, is mine |
| 147 | Spears defend at 2 again, 8 December 2026 | The Defense of the spear goes back from 3 to 2, where it stood before decision 118. Pikes are unchanged (Attack 2, Defense 6, with Drill) |
| 148 | The land under a government, 8 December 2026 | A kingdom works its land as poorly as a chiefdom: a hex that gives 3 or more of Food, of Production or of Trade gives 1 less of it. A republic and a democracy get it whole, so farmland that feeds 2 under a king feeds 3 in a republic. A democracy is slightly better on Trade than a republic: a hex that gives 3 or more Trade with the +1 gives 1 more again |
| 149 | The rivals learn to improve their land, 8 December 2026 | A rival's table can make for Farming and for Mining after so many of its weapon goals (`farmingAfter`, `miningAfter`), as it does for a government. Winning decides whether a table uses them: the night's final table does not, since Farming is level in strength; Mining it already learns on the way to the lance |
| 150 | The rivals as three bots, 8 December 2026 | The rivals are rebuilt from scratch as three bots: a government bot (science, government, rates, war and peace), a city and Settlers bot, and a military bot. The government bot sets one number, the same all game: the share of the nation's Production that goes to military units. The military bot has the first pick of the Production up to that share and spends it where it likes, on every military unit (city guards, field units, ships, aircraft); every building, Settlers, Caravans and wonders are the city bot's. Money put by is almost always spent on the military units that are needed. The military bot decides all movement, such as Rangers keeping to hills and mountains. The old rivals stay until the new ones beat them; nothing but winning scores a table. The user: "I want the govornment bot to set a ratio of how much production is spent on city improvement and settlers, and how much is spent on military. Then the military bot gets to spend it's allotment wherever it likes ... military bot gets first pick at the production. Saved money is almost always spend on needed military units. I want you to fully rebuild the bots under this new framework" |
| 151 | A discovery scores 10, 8 December 2026 | In the score that decides a game at the end of turn 600, a discovery is worth 10 points (it was 5) and a citizen 1 (as before). The user: "Make a discovery worth 10 points and a citizen worth 1 point ... That way the end scoring aligns much more towards large cities and high science." Asked whether the 10 points for each city should be lowered or removed, since a new city of one citizen scored more than a discovery, the user said: "Remove them". So a city scores nothing but its citizens. The 20 for each wonder and the 1 for each armed unit were not named and are unchanged. |
| 152 | Special Ops, a hidden level for Operators, 8 December 2026 | Operators that have had 100 turns of Operator training and have won or defended successfully 10 times (a stack of 3 beaten counts 3) are promoted to Special Ops, a level above Elite: double Attack, double Defense and +2 Movement. Operators only. It is hidden: no countdown and no mention anywhere before it happens. Asked, the user chose: double an Elite's numbers (280% of a Regular's), and no announcement when it happens. The user: "it's a bit of a golden nugget that's hidden in the game, so do not make a countdown for the amount of training that they need. This is just a hidden thing that can happen." |
| 153 | Fights are seen and not written up; an idle city is shown; cities ask, 8 December 2026 | The user: "When the enemy takes a turn the game should pan over to the battle areas where the attack is occuring. Then it should show the battle. No stats needed. When you battle the enemy no report should be shown. Instead of telling the player to order the cities to build something when they are not producing anything the game should take the player to the cities page and flash the build button. Cities should request a improvement when they need it, like a waterworks." Asked, the user chose: nothing written of an enemy's fight, only the pan and the fight on the map; a city asks for a Waterworks at 10 citizens, a Temple, Theater or Stadium for unrest, and a Courthouse for corruption (not a Harbor or Granary); it asks by one line of news when the need first arises and a mark on the improvement in the city's build list. |
| 154 | The Fortress in four parts, seen as wall, and siege guns ignore it, 8 December 2026 | The user, shown a fight at 11% against a pike in a city with a Fortress (Defense 12.6 raised to 37.8): "I would let the trebuchet and cannon ignore the fortress." And: "when a fortress is built, I want to have some ability to see the fortress from looking at the city... build a wall around the city the same way that city walls are done in Civ 1. But because we have 4 stages of fortress, the wall can have 4 stages of completeness... only little bits of wall at the corners of the hexagon would be the first stage. The second stage would be corners plus a little bit down the side. Third stage would be corners plus a good bit down the side. Fourth stage would be full wall around the hexagon." And: "every part of the fortress [is] to cost upkeep. We need to punish fortresses enough that it's too expensive to just build them everywhere... 2 upkeep per part of the fortress per turn." The Fortress was one building then (60 Production, 1 upkeep, +100%); asked, the user chose +50% Defense a part (a full Fortress +200%) and 60 Production a part (240 in all). |
| 155 | Cities fill their hex in camouflage shades; units stand on a smaller hexagon; no flag by a name, 8 December 2026 | The user: "I don't want the city to show as a block. I want the full hexagon to be taken up by the city. I want the units to, instead of having a rectangular kind of color background... a hexagonal color background, but it should not take up the full hexagon... The cities should be different shades of that color in kind of like a digipixel pattern where it's a digital camo-esque pattern of pixels in different shades of that color to make up the city tile. The number should not be white. The number should be a dark shade of that color. So for blue, it would be navy blue. For something like a orange, it would be like a very dark, muddy orange. For pink... a darkened hot pink." And: "Remove the flag next to the name... now that the cities are color-coded." |
| 156 | No envoys, no caravans for now, and a peace each side must keep as long as its government says, 8 December 2026 | The user: "Let's get rid of envoys from the game. I don't think that they're very helpful. No more caravans for now either." On peace, after first saying 5 turns for everyone: "You know, scratch that. Let a chiefdom break the peace immediately. Let a kingdom break the peace after 3 turns. A republic can break the peace after 6 turns. A democracy can only break the peace after 15 turns. If one side breaks the peace, then the peace is gone. So it's not like a democracy can get in a fight with a chiefdom. The chiefdom can break the peace, and the democracy can't fight back. Once the peace is broken, it's gone." Asked what the Nations screen shows of a rival now that no envoy opens an embassy: "Never show it" (strength, score, and war or peace; never its government, money or discoveries). |
| 157 | For round 4: the army's share of Production by the age of discovery, and more when cities fall, 8 December 2026 | The user: "for round 4 allow the share of production to change based on the point in the tech tree. Also allow a modifier based on cities being taken where the civilization can defend if it is being taken over." Built as six shares, one for each age of the tree of discoveries, and points added for each city lost in the last twenty turns: all seven are numbers the tournament sets. |
| 158 | For round 4: colonies over the sea, eight plans for a whole game, and the best three trained against each other, 8 December 2026 | The user: "for round 4 allow some colonizing protocol where it builds ships early to colonize other free lands, and can fight oversees. Because the map sometimes has islands the game will often go to completion if the nations cannot move oversees. Build the part for production and use of aircraft too. Later in the game it could move on to meritime warfare. Try to create 8 strategys or plans that span the whole game and players that follow those plans. Then run a tournament to see which of your plans works best. The top 3 plans should be the players used in tournament round 4. The top 3 plans should play against eachother, this is the diversity of strategy we were twlking about." |
| 159 | Campaign warfare, trainable, before round 4, 8 December 2026 | The user: "work on building the attack campagn type of warfare. If you have a trainable by tournament version of campaign warfare implement it before round 4". Built as one city at a time, the army gathering first what it reckons the city takes: on or off, how much of the reckoning it sets out with, and the share of guns against a Fortress are numbers the tournament sets. |
| 160 | A road costs a third of a Movement point, 8 December 2026 | The user: "Before you run tournament 4, I want to change roads so that roads allow people to move with 1/3 of a movement consumed instead of 1/2 of a movement consumed." For every kind of unit (wheels already paid a third). |
| 161 | The list of buildings is to be like Civ 1's, 8 December 2026 | The user: "I want to make sure that our list of city improvements is similar to Civ 1's list of city improvements. That way we still have important improvements like a factory and different improvements cost a different amount per turn to upkeep." Compared (section 0.6): the game has a Factory and upkeep from 1 to 3 already; what Civ 1 has and the game lacks, and where costs differ, is listed there. Nothing is changed until the user says which. |
| 162 | The game itself is balanced by tournament, in rounds that alternate with the bots' rounds, toward three goals, 8 December 2026 | The user, asked whether rules and bots should change at once or in turn, set an evening of alternating rounds: "Lets schedule out the rest of the day up until midnight. That gives you 6 and a half hours of rounds. make a plan for how long the rounds should be and how many times they alternate. Also lets reduce the number of games in each round. I want to try out making a few changes based on noisier data than what we have been using. Only 4 player games as well. Here are my goals for balancing the game: attacks on a city succede between 20% and 40% of the time depending on what age they are in. Variation during the game is good. The lever that can be pulled here is changing the attack and defense of the units. Another goal is that winning players have the average city size increase during the game, with it staying below 4 for the first 100 turns, and at turn 500 hitting around 10. The lever that can be pulled to change this is the food production of tiles. A last goal is that top players end between turns 100 and 600 with about 30% ending before muskets, about 30 ending between muskets and bombers, and about 40% ending with bombers. The levers that can be pulled is the corruption per city percentage, and the cost of tech advancements." |
| 163 | The game tuned by hand from whole games, 8 December 2026 | The user: "I want you to mark this point right now before we've edited the game as revert point 1 ... I would like you to spend tokens to go and do in-depth strategy analysis of the game right now and try to tune it yourself before you hand it over ... Try to tune the game where people who are losing have a chance to come back and win ... make sure that every discovery is valuable and that science is worth it ... make sure that the best path towards science isn't just expansion"; and after the first pass: "once you tune stuff go back and do another pass of tuning to make sure everything came out well". The working tree before any change is the local tag `revert-point-1` (never pushed). Toward the three goals of decision 162, with its levers and a few more, every number mine and measured on studies of 64 four-nation games (section 0.6): Attack and Defense of 20 weapons, so that each age has a defender that holds a city and attackers that take one about a third of the time; farmland gives 2 Food, not 1; a discovery costs 0.92 times the square of which it is, not four thirds; a discovery costs less when nations met already know it, up to half (`CATCH_UP_PERCENT`); corruption a chiefdom 4% past 4 cities, a kingdom 3% past 6, a republic 3% past 8 (a democracy unchanged, 1% past 20, as decision 138 has it); Herding, Navigation, Physics and Computers, which brought nothing of their own, are gone, and the Barracks, the Royal Road, the Merchants' Hall and the Great Ironworks come with discoveries that brought nothing; Theater 60 and 1 a turn, Stadium 100 and 2, University 120 and 2. The content limit (decision 131) and Settlers' Food (decision 109) are untouched. The bots were trained on the old numbers. (The weapons and the discovery cost were set again the same evening: decision 164) |
| 164 | Attacking made worth it, age by age, 8 December 2026 | The user, on the tuned numbers: "consider that defenders are elite more often than attackers. Also defenders are almost always fortified. Also lots of cities have city walls. Make sure that it is always at least a reasonable idea to attack. I would never use a rocket launcher to attack an assault rifle because the assault rifle would be fortified and likely cost less than the rocket. It would be a bad trade. Fix stuff like that." Asked how, the user set the shape by age: "attackers tend to be expensive and powerful. in age 6 attackers win outright on a cost basis. Especially boats and bombers. In age 5 attacking starts to outweigh defending, and the use of operators becomes much more dominant. In age 4 operators start to get used militarily, but are not clearly more effective. The majority of fighting still happens with attackers and defenders. Age 1 is the age of expansion and settling, with weak attackers that are barely able to beat settlers. Age 2 is the age of initial defense and cononization. Age 3 is when attacking outweighs defending in the middle of the game and should see a lot of civs getting wiped out. In age 4 modern defenders start to stop the mid-game attack, and boats become very relavent. In age 5 modern attackers are on par or better than the defenders, and the civs that survive are those that coordinate warfare with modern weapons. Age 6 is the wipout. Attack greatly outwighs defense." And of walls: "Early on not much is a good trade against fortress. Late in the game ground units are on par or slightly bad and air units are great becuase they bypass the fortress. The top naval units are marginally good." So: every weapon's Attack, Defense and cost set against a yardstick of a veteran attacker and an elite, fortified Defender of the same age in a city (section 0.6); a Fortress is no help against an aircraft; a discovery costs 0.8 times the square of which it is. This age by age shape replaces the band of 20% to 40% for attacks on a city (decision 162) where they differ |
| 165 | A unit in a city is paid for in Production, 9 December 2026 *(Replaced by decision 168: every unit is paid for by its home city.)* | The user: "To be clear, keeping a defender inside of a city is not supposed to cost any unhappiness. It's only supposed to cost the money." Then: "Okay, let's make the cost of upkeep of a defender 1 shield instead of the money. 1 shield of production." Asked the details, the user answered: which units, "units in a city cost 1 of that cities production per turn."; which city pays, "The city it stands in"; units kept for nothing, "None, the nationwide cap is the "standing army" cap now. "standing army" is military units outside of cities"; a city that cannot pay, "A unit is disbanded"; a unit outside the cities, "two money each, past the govornment's cap it also makes the civilization unhappy"; a kingdom's standing army, "8". So a military unit in a city of its nation costs that city 1 Production a turn and no money; one outside costs 2 money a turn, none free; the standing army is each government's one nationwide number (6, 8, 5, 0); a city that cannot pay loses a unit. Of the prices, the user: "I think that units are way too cheap. Try to have our units roughly match Civ 1's unit prices in terms of the number of shields in production ... Then I want you to report back to me. Tell me what changes need to be made." (section 0.6) |
| 166 | No martial law in a kingdom, 9 December 2026 | The user: "Stop allowing units to keep a city in order while under kingdom." A kingdom's `calmPerUnit` is 0, as a republic's and a democracy's: only in a chiefdom does an armed unit in a city calm an unhappy citizen (up to 3). The kingdom's and the chiefdom's texts, the manual and the city screen's advice in disorder say so |
| 167 | Half the standing army costs no money, 9 December 2026 *(Replaced by decision 168.)* | The user: "Start allowing civilizations to keep standing army units without any cost. The first 3 standing army units that a chiefdom creates have no monetary cost and obviously already don't have any unhappiness cost. The old unhappiness standards stand, except for Republic. I want to move the unhappiness standard for Republic from 5 to 6. What I want to do is I want to implement a rule where up to and including half of the unhappiness standard number, civilizations are able to deploy standing army units up to that number where they don't have any monetary cost. So if a kingdom deploys 4 units in the standing army, they don't have any monetary cost, they don't have any unhappiness cost." So a republic's standing army is 6, and of the military units outside its cities a nation pays no money for half its standing army, rounded down (`freeUnitsOf` in `src/data/governments.ts`): chiefdom 3, kingdom 4, republic 3, democracy none; every one past that costs 2 money a turn. Only a unit it pays for deserts when the money runs out. Both computer players count the free ones. The governments' texts, the top bar, the city screen and the manual say so (changes decision 165) |
| 168 | Units cost their home city, as in Civ 1, at twice the price, 9 December 2026 | The user: "Double the cost of all the units. But another change. I want to try switching out to a pure Civ1 system where we don't have units that are abroad cost any money. They only cost shields from the city that made them. Same with settlers. Settlers costing a shield from the city that made them, and 2 food. Impose the same unit costs as Civ1, but I want to keep the disorder setting that we have. Also, get rid of the previously mentioned numbers for the amount of free units you can have. We're keeping the without disorder numbers." Asked: Settlers keep their price (30), and every other soldier type and weapon costs twice as much; "the same unit costs as Civ 1" is the upkeep: every unit, Settlers, ships and transports too, costs the city that built it (its home) 1 Production a turn wherever it is (`UNIT_SUPPORT`), and no money; Settlers eat 2 Food from it besides. A city that cannot pay disbands the newest unit it built. A unit whose home is taken or razed is lost with it, at the start of its nation's turn. A unit standing in another city of its nation can make that city its home (the Home order, Shift+H). No unit is free: the units a nation starts with have no home and cost nothing. The standing army and its unrest stay as they were (chiefdom 6, kingdom 8, republic 6, democracy 0). Changes decisions 165 and 167 |
| 169 | Railroads as in Civ 1, 9 December 2026 | The user: "Look up the Civ 1 rule for how roads and railroad add trade. Follow that rule." The Civ 1 manual (its terrain chart, note 4, at civfanatics.com/civ1/manual): "Railroads increase all commodities by 50%, rounded down." A road adds 1 Trade on grassland, plains and desert, as ours already did. So a railroad gives its hex half as much Food, Production and Trade again, each rounded down (it gave Production only), reckoned on everything the hex gives with its improvement, river and road, before the government's changes; the manual does not say whether the road's Trade comes before the railroad's half or after it. Auto Settlers lay a railroad wherever it brings more of anything (2 or more of something), not only Production |
| 170 | Railroads in the fourth age, and gold in hills, 9 December 2026 | The user: "Change where railroads arrive in the tech tree. I want them arriving in the 4th age. Count roads +1 before as you did. I think there might need to be more trade overall. I want to check that, as in Civ 1, river squares give like 3 trade or something, or 4 trade, and normal squares give like 2 trade. And then let's add some gold to the game. The point of gold being that mined railroaded gold gives a number of trade between 7 and 9, you pick, plus like 2 production. And, without the mining and the railroading and all of that, it's going to be a lot less, but you get the idea." Asked how gold should work and how much of it there should be, the user chose "Leave gold as it is" (Civ 1's numbers: 6 Trade and 1 Production; a mine adds 1 Production; with a railroad 9 Trade and 3 Production) and "On hills as well" (gold also in hills, about 2 per nation in all). So The railroad is a fourth-age discovery, after Economics and Engineering (it needed The steam engine and Steel); a road's 1 Trade still counts before the railroad's half. Some hills hold gold: it gives what gold in mountains gives, takes a mine that adds 1 Production and no farmland, as gold in mountains does, and still takes a fort. Coal stays: gold goes on hills that hold nothing, since taking it from the coal would have left small worlds almost none. The land's Trade already matches Civ 1: no change there |
| 171 | A good game: catch-up, science by strategy, We Love the President's Day, 9 December 2026 | The user, with 8 hours to train and adjust the game: "It's totally fine to have the current city size. That's not a problem. The current distribution of endings is actually like perfect. I'm trying to keep those two. What I want to have happen is better AI that actually plays well, and a tech tree that causes us to see these ages that we've talked about. And I want to see the AIs that do make it to the end having actual modern warfare. I want to see a reasonable degree of AIs that are behind being able to catch up and win. For instance, if we look at which AI is ahead at the 150 turn mark, I don't want it to just basically be that they're going to win no matter what. I want it to be that there's at least like a 30% chance that someone catches up. It could be 20%, it could be 30%, but somewhere in there should be some reasonable amount of people catching up. I want you to assess and make sure that it is a good game. We're looking for good game and balanced game rather than just hitting a couple numbers. ... Also, I want there to be a large amount of volatility in the amount of science production that can occur based on strategy. Please implement a "We Love the President's Day" rule as well." Asked how the celebration maps to our governments: "we love the presidents day only possible for republic and democracy"; asked which levers for science: "A govornment has full control of the amount they put into science, tax and lux. 0 to 100%. Also university is + 100% but library stays at +50. same goes for bank,Scientists give more". So: no government limits a rate; a University adds 100% science and an Exchange 100% tax and Luxury (a Library and a Market hall stay at 50%); a scientist gives 3 science (an entertainer and a tax collector 2); and under a republic or a democracy a city of 3 or more with no unhappy citizens and at least as many happy as content (those off the land count as content), as in Civ 1, celebrates We Love the President's Day and grows by a citizen every turn it has Food to spare, whatever its store holds. The bots get a trained number for the Luxury they set under such a government (`government.celebrate`) |
| 172 | The first age is for settling: a Defender to begin with, weak early weapons, and the arms of the Castles age behind the feudal levy, 9 December 2026 | Mine, on the user's word for the night ("Once you finish, I will not be giving you new prompts. I will be asleep, so do everything that you need to do to get a good result by late morning"), and to be kept or undone by the user. The first round of the new training found that under the rules as they stood the winning play was to build a horse first and walk into a neighbour's empty capital: the first nation was out at turn 20, 99% of the cities lost before turn 150 had no soldier in them, and two games in three ended before muskets. No change to Attack, Defense, prices, upkeep or starting money alone made holding a city pay. I first tried a rule that kept a nation from a discovery of an age until it knew some of the age before; the user asked "are you changing the tech tree or just making an arbitrary rule about when the bots can discover stuff?", and the rule was taken out again for changes to the tree itself. So: (1) every nation begins with one unit of Defenders with clubs beside its Settlers (`START_DEFENDERS`), which like the Settlers has no home and costs nothing; (2) the weapons of the first two ages, Attack/Defense: club 1/2 (was 1/1), spear 1/5 (1/3; put back to 1/3 the same morning, decision 174), bow 2/2 (2/1), chariot 2/2 (4/1), horse and javelin 1/2 (2/1), sword 4/3 (4/2), pike 1/6 (1/4), catapult 5/2 (5/1), so that nothing of the first age takes a held city and the sword takes one about a third of the time; (3) three discoveries need other ones: the stirrup needs Riding and the Feudal levy (was Riding and Iron working), the crossbow Bowmaking and the Feudal levy (was Bowmaking and Mathematics), Gunpowder the Feudal levy and Scholarship (was Iron working and Scholarship), so the lance and the crossbow are 10 discoveries off and not 5, and the musket 13 and not 10. Nothing else of the game is changed: decision 168's upkeep, the prices and the cost of discoveries stand |
| 173 | The game's rivals are the three bots, 9 December 2026 | Decision 150 said "The old rivals stay until the new ones beat them", and they do (section 0.6). A new game gives every rival the trained table of its grade (`RIVALS_ARE_BOTS`, `src/engine/bots/trained.ts`, written by `tools/install-bots.ts`): easy, medium and hard as decision 124 mixes them. A game already begun keeps the rivals it has. Mine to do under decision 150; which three tables, and whether the easy one is too hard for a first game, are the user's to judge |
| 174 | Spears defend at 3 again; the pike stays at 6, twice the spear, 9 December 2026 | The user, on reading the morning's report: "How on earth is Spear 1.5? That can't be right. That's more than Pike was. Also, why would you get Pike if Pike is 1.6 and Spear is 1.5?" Decision 172 had raised the spear from 3 to 5 and the pike from 4 to 6, each by about as much, which left the pike a fifth better than the spear for three quarters more Production and a discovery more. Asked which values, with the chances of a sword, a crossbow and a lance against each, the user chose spear 3 and pike 6 from four pairs (the others: 3 and 4, which is decision 164's; 4 and 6; 5 and 8). The pike at 6 in place of decision 164's 4 is so the user's choice |
| 175 | An aircraft that loses to a ground unit or a ship flies away unharmed; it makes only so many attacks, and pays to refuel, 9 December 2026 | The user, the same morning: "If you remember from the initial plan, I said that bombers and aircraft, when they lose against a ground unit, don't die, and that they have to refuel their weapon when they land, which costs money. I think the way to do this is to allow aircraft a number of attacks before they have to refuel their weapon, and then have a cost of refueling. The cost of refueling should be high. However, it doesn't make any sense that an aircraft goes and fights someone with a musket, and the person with the musket can shoot down the aircraft. So I think it makes sense if the aircraft loses, then nothing happens. And if the aircraft wins, then the city is damaged in the normal way." This is decisions 33 and 34 of 3 December, which stage C6 of the Civilization course had replaced with "one roll, win or die": my mistake. Asked the details, the user chose: the number of attacks "depends on the aircraft"; a refuel costs the weapon's price in money (from four: that, twice it, half of it, decision 34's tenth for each attack); it is paid by itself on landing, and with no money the aircraft waits (not an order the player gives); and the anti-aircraft gun is the one unit on the ground that shoots an aircraft down. The attacks of each aircraft are my starting numbers |
| 176 | Aircraft fly over the map and stay out for turns, as in the first Civilization, 9 December 2026 | The user, asked what "some aircraft are able to stay in the air longer than others" meant, chose of three: an aircraft moves over the map like a unit and must be back at a base within its turns in the air or it is lost. Asked for the numbers: "biplane gets one turn in the air with 6 movement. fighter gets 2 turns in the air with 8 movement per turn. bomber gets 3 turns in the air, 8 movement per turn. jet fighter get 2 turns in the air, 14 movement per turn. jet bomber gets 4 turns in the air with 10 movement per turn." Attacks in one turn: "As many as it has". In the air, of four: fighters and anti-aircraft guns attack it, and it blocks nothing. Fighters coming up to meet an attacker: "Keep it". Built the same day, after decision 175 |
| 177 | Cities may be founded on the hex beside another: nothing keeps cities apart, 9 December 2026 | The user: "Let's allow cities to be built next to each other. I don't like forcing them to spread out as much as we do. Allow cities to be built right next to each other. There doesn't need to be spacing." Built as said, with no gap left at all. The rivals were trained with cities four hexes apart: with the rule gone they pack their cities and play worse for it (the entry has the numbers) |
| 178 | The computer's nations keep their own new cities 4 hexes from every other city; the player still founds where they like, 9 December 2026 | The user, on the numbers of decision 177: "the ai seems to found cities right next to eachother so maybe impose a distance between cities to stop this from happening." Asked who it should bind and how far, chose of two: "Rivals only", and of three: "4 hexes". It is the rivals' better play too: the same rival keeping 4 apart beat the one packing its cities about 4 games in 5 |
| 179 | The sounds are original, in the manner of a PC of the early 1990s: nothing of the first Civilization's is used, 9 December 2026 | The user: "lets add civ 1 sound effects". That game's sounds are its makers' recordings and cannot go into this one. Asked what to do instead, chose of the choices: "Early-1990s PC style", and for what should have a sound: "movement, defending an attack, getting killed, bombing", fights by weapon, and city events |
| 180 | Every nation starts at a place drawn by lot from all the land of the world, the player's too, 9 December 2026 | The user, told that every nation started on the biggest landmass: "spread the spawn out". Asked how, wrote: "they should start randomly spread over the world randomly place the starting cities."; asked whether the player may start alone on a continent, chose "Anywhere, by lot"; asked how small a continent a nation may start alone on, chose "120 hexes" |
| 181 | A third size of world, large, with half as much land again as the standard one, 9 December 2026 | The user: "Make a large world where the total land is 50% more hexes than the standard world" |
| 182 | A rival's unit the player has seen stays on the map where it stands until it moves; a city that falls stays on the map; at a first meeting the map goes to where the nations met, 10 December 2026 | The user: "I want to be able to see the enemy troops when they interact with me (like make peace or attack). When they take one of the cities it should show the city after they take it." Asked how long such units should stay shown, wrote: "all enemy units that you have spotted in any way should stay visible until they move"; asked what showing the city meant, wrote: "the city is displayed on the map as discovered, it doesn't go away and require rediscovery"; asked what the map should show when a ruler speaks, chose "Only at the first meeting" |
| 183 | The Names and Grid buttons are gone from the top bar, 10 December 2026 | The user: "get rid of the names and grid tabs." |
| 184 | The jet bomber's picture is a long heavy bomber with swept wings and engine pods, 10 December 2026 | The user: "redesign the logo for the jet bomber. It should look b52 like." |
| 185 | Huts: about five on a standard world (two on a small one, eight on a large one), far apart and away from the starts. The first land unit of any nation to walk onto one finds, by equal chances, an advanced tribe that becomes a new city of that nation on the hex, 50 money, or a discovery it could have worked toward. Nothing bad is ever in one, 10 December 2026 | The user: "please implement some huts into the game. The huts should contain either advanced tribe, like Civ 1, or $50 gold, or a tech. They never contain anything bad. The huts should be pretty scarce and rare. Maybe like 5 of them spread out over the whole world map for a standard map." Asked who opens them and how the three are weighed, the user chose "Every nation" and "Equal chances". |
| 186 | A discovery has a fixed price by its age, whatever a nation knows or learns first: 40, 150, 400, 900, 1,600 and 2,600 science for the six ages. The price no longer goes by how many discoveries a nation has made, 10 December 2026 | The user: "They want techs to have a fixed cost. Also, the way the tech tree is currently built, a player can kind of storm one line of tech and get advanced weapons in a very narrow category by storming a line, and that's cheap. I want it to be that earlier techs are cheap techs, then they get more and more expensive as the game goes on. And the total cost of the tech tree should roughly stay the same up to any given point." Shown 30, 190, 500, 1,000, 1,600, 2,500, the user: "make the first few sciences a little harder and the next bit a little less hard. I don't want to see quite as much of a rapid increase in ages 2 and 3". |
| 187 | Militia: a fifth soldier type that fights. Its men cost 3 Production (a unit costs that and its weapon: 13 with a club, 19 with a spear), it carries what Defenders carry, the type adds nothing to Attack, Defense or Movement, and a nation cannot choose it for its training, 10 December 2026 | The user: "lets make another unit type called militia, cost 3, no benefits." Asked, the user chose "Men cost 3, plus weapon", "Same as Defenders" for the weapons, and "Cannot be trained". |
| 188 | A city sees the land round it, 4 hexes every way, with or without anybody in it: its holder sees the units there and knows the land. Units see as before, 10 December 2026 | The user: "It shouldn't exactly be an early warning, but it's more like you're able to see more things around your stuff. Just like how in Civ 1, you can see more and you get surprised less... Just like more visibility into enemy troop units." Asked what should see further, the user chose "Cities only"; asked how far (2 or 3 hexes were offered), the user wrote "4 hexes". |
| 189 | The New game button opens the game creation menu every time, with a new random world filled in; nothing starts until the player presses Start there. The same for the button on the end-of-game card, 10 December 2026 | The user: "the new game button should take you to the game creation menu every time." Until now the button (then "New world") started a new random world at once with the settings of the last game. |
| 190 | The rivals' tables have a Militia switch (`military.militia`, 0 or 1): at 1 the units a rival raises to hold a city are Militia, at 0 Defenders. It is 0 for all three rivals until training sets it, 10 December 2026 | The rivals named the soldier types they build, so no training could make them use Militia. Put to the user in the plan for the night of training; the user: "Add the malicious switch, then publish the current game, then start the training. You are good to go." (the Militia switch). |
| 191 | The club costs 5 Production (it was 10), 10 December 2026 | The user: "lets make club cost 5." Defenders with clubs cost 25 (30), Militia with clubs 8 (13), Attackers with clubs 25 (30), Rangers with clubs 65 (70). The spear stays at 16. |
| 192 | A city's own hex gives 1 more Food than the land would, whatever the land, 10 December 2026 | The user: "cities on hex gets one more food. publish it", after asking whether the early game needs more Food. Cities stood at about 2 citizens for the first 100 turns at every level, and 11% to 27% of them had no Food to spare. One number (`CITY_FOOD`), no exceptions by land or government. |
| 193 | The rivals' tables name a tax and a Luxury for each of the six ages (`tax`, `tax2` to `tax6`; `luxury`, `luxury2` to `luxury6`), as they name the military's share of Production; science is what the two leave, so all three rates go by the age. A table with one tax and one Luxury has them in every age, so no rival plays differently until training moves the numbers, 10 December 2026 | The user asked: "should we allow bots to change their science share based on what age they are in?", then: "lets build the science flexibility", and, when it was built for tax alone: "we don't want just tax by age, with want science, lux, and tax to be all controled by age". Every trained table held tax at 30 or 40 and Luxury at 0 for the whole game, while the share by age had been trained far from flat (the hard rival: 40, 40, 60, 80, 95, 45). The player may change rates any turn; the rivals' numbers come from training, scored by winning only. The Luxury of a government that celebrates (`celebrate`, decision 171) stays one number. |
| 194 | The city screen shows its units as pictures in place of the list "Units here": the units the city built that stand in it, the units it built that are out of it, and the units built elsewhere (or by no city) that stand in it, each group under its own heading. A click on a picture closes the city with that unit selected, and the map goes to one that is away, 10 December 2026 | The user: "I want it to show a picture of every unit that the city has created and is active ... units that are in the city and units that are out of the city. I want you to make clear which ... You don't have to have the units here box anymore. I want pictures of the units, so the actual hexagon square showing the unit, not just names." Asked whether units of other cities standing in the city should show too, the user chose to show them, as a third group. |
| 195 | The level 5 rival (the table the code calls hard) is the best table of the night of training of 10 December 2026, `players/day-10-round-2.json`. Levels 1 to 3 are as they were; level 4, where one rival in three is the level 5 one, changes with it, 10 December 2026 | The user: "you can update the current level 5 rival to last night's best rival." It beats the level 5 rival it replaces 0.63 to 0.70 under the rules of the day (decisions 191 and 192) and won the six-nation check 8 to 2. The evening's table, with the rates by age, was 0.53 against it and its games are shorter; the user was given both and chose this one. The user also asked that rivals be named to them by level, not as easy, medium and hard. |
| 196 | Every wonder works for every city of the nation that holds it; none works for its own city alone. The six that did: the Pilots' Tower +1 Trade from every water hex your cities work; the House of Scholars +50% science in every city; the Merchants' Hall +50% tax and Luxury in every city; the Great Hospice 2 content citizens in every city (it was 3 in one); the Great Ironworks +25% Production in every city (it was 50% in one); the Research Institute +100% science in every city. Costs as before, 10 December 2026 | The user: "streamline your city wonders. Some of the city wonders are kind of trash ... there's city wonders that do the same things in magnitude as a city improvement. Stuff that ... increases the tax of a city by 50% ... not even worth one bank." Put to the user as a table, each made worth one building in every city (a Library, a Market hall, a Temple, a Workshop, a University); the user: "You can implement your plan for changing the wonders." |
| 197 | Aircraft cost three times what they did to build: biplane 240 (80), fighter 420 (140), bomber 660 (220), jet fighter 720 (240), jet bomber 780 (260). Refuelling costs what it did: a third of the weapon's cost in money. Three attack less: bomber 150 (225), jet fighter 120 (146), jet bomber 180 (263), 10 December 2026 | The user: "I want the original cost of planes to be significantly higher. The planes shouldn't ever die, really. So they should be expensive. Maybe like triple their cost. Don't increase the cost of reloading them, though ... In general, defense ends up too low in the modern game, and attack ends up too high. I want to decrease the attack of some of the planes." Put to the user as a table; the user: "You can implement your plan for changing the planes." A bomber at 225 beat dug-in Defenders with assault rifles 83% of the time, and a Fortress is no help against aircraft; at 150 it is 77%. Buying and re-arming follow the cost. |
| 198 | Four aircraft, with the user's numbers; the biplane is gone. Fighter (with Flight): Attack 40, Defense 40, Movement 8, cost 150, refuel 70, 1 attack to a refuelling, 1 turn in the air. Bomber (with All-metal aircraft): 60, 30, 8, cost 250, refuel 160, 3 attacks, 2 turns. Modern fighter (was the jet fighter): 80, 50, 14, cost 400, refuel 160, 2 attacks, 2 turns. Modern bomber (was the jet bomber): 120, 60, 10, cost 800, refuel 200, 4 attacks, 3 turns. Refuelling is a number of each aircraft's own, no longer a third of its cost. Fighters attack units on the ground as well as aircraft, as before. This takes the place of the costs and Attacks of decision 197. | 10 Dec 2026 (the user's numbers; Flight bringing the fighter was the user's choice of three) |
| 199 | The support plane: an aircraft that carries units and sees far. Attack 0, Defense 40, Movement 8, 4 turns in the air, cost 300, with All-metal aircraft; it sees 6 hexes; it makes no attacks and is never refuelled. It carries 3 land units of any kind (no ships, no aircraft). A unit goes aboard in a city of its nation where the plane stands; aboard it is on no hex, and is lost if the plane is. It gets off on the land the plane is over, where no unit or city of another nation is and it is land the unit can cross; all aboard get off when the plane lands in a city of its nation. A unit that gets off moves no more that turn. The rivals do not build it. | 10 Dec 2026 (the user's numbers; where units get off, and cost 300 with All-metal aircraft, were the user's choices) |
| 200 | Ships: a fighting ship has about half its Attack in Defense, by raising Defense: frigate 22 (12), ironclad 36 (30), destroyer 28 (20), submarine 45 (8, its cost stays 120), battleship 90 (40) at cost 360 (240). The battleship sees 2 hexes. The transport carries 8 land units of any kind (4), Defense 30 (16), cost 200 (100). The aircraft carrier has Defense 600 (40) and costs 1,000 (360), sees 3 hexes, and has 8 places that land units and aircraft share in any mix (it was a base for 3 aircraft and carried no land units); a tank or an armored car aboard is resupplied as in a city of its own; aircraft refuel aboard as before. The galley and the sailing ship are as they were. | 10 Dec 2026 (the user's rule and numbers: Attack about twice Defense, the carrier's 600 and 1,000, the submarine's cost; resupply aboard was the user's choice) |
| 201 | One window, the Encyclopedia (U), holds everything the game has and what it does, on five pages: Units (what the Units window was), Discoveries (all of them as a tree, with lines from each to those that need it), Wonders, City improvements, and Land (every kind of land, its special resource, and what Settlers build on it). The Units button in the top bar is the Encyclopedia button. The user asked for it under another game's name for such a window; ours is called the Encyclopedia, the game's names being its own. | 10 Dec 2026 (the user's) |
| 202 | A unit fortified, or on sentry, in a city of its nation is inside the city. A click on the map does not select it and its card there cannot be clicked. To wake it the player opens the city and clicks the unit under Units: it is woken, and the city closes with it selected. | 10 Dec 2026 (the user's) |
| 203 | Armored cars and tanks no longer count turns away from home, and are never lost for want of supply (this replaces decision 34's rule for vehicles, and section 3.5's row for them). They count their attacks, as aircraft do: armored car 3, tank 4, modern tank 5. With none left a vehicle moves and defends but does not attack. It is refilled for money (30, 40, 100) in a city of its nation or aboard one of its aircraft carriers, when it comes in or at the start of a turn, as soon as the money is there. The reason: the count of turns made vehicles a problem to carry by sea. | 10 Dec 2026 (the user's; the numbers by questionnaire) |
| 204 | A support plane picks a unit up out of the field: a land unit goes aboard a plane of its nation that is where the unit is, on the ground in a city or in the air over it. (Decision 199 let units board only in a city.) The unit's card has Board; the plane's card has a Pick up button for each land unit under it. | 10 Dec 2026 (the user's) |
| 205 | A hex is worked by one city at a time, and any city that reaches it may be the one: a city puts a citizen on any hex within two hexes of it that no other city has a citizen on, whichever city had the hex before, and a hex is free again the moment the city working it takes its citizen off. (Before, each hex belonged for good to the city nearest it, decisions 67 and 177, so of two cities side by side neither could use the other's half.) The same for every city: the player's by hand, cities on auto, the rivals', and cities of two nations beside each other. | 11 Dec 2026 (the user's report: "Not all the squares seem to be usable ... if you move the one city off the square, then the other city can't immediately switch to it") |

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

**Caravans and envoys.** A caravan adds its Production to a wonder, or opens a trade route between two cities that adds Trade to both. An envoy opens an embassy (you see that nation's figures in the Nations screen), steals a discovery, or stirs a rival city into disorder. *(Changed by decision 156: envoys are gone, and caravans are out for now.)*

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
- **The pace of science.** *(Changed after 1.0, decision 118: the cost now goes by the square, 2 for a nation's first discovery, 8 for its second, 200 for its tenth, 5,000 for its fiftieth. See section 0.6.) *(Two thirds of that from 8 December 2026, decision 144: 1, 5, 133 and 3,333.)* As 1.0 had it: the first discovery costs 14 and each one after 14 more. A capital alone makes its first discovery in about 15 turns. In the simulator the leading nations reach the end of the tree around turn 520.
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

  (Since 7 December 2026 there is no party state, and the units kept for nothing are one number for the whole nation, military units only: chiefdom 4, kingdom 10, republic 4, democracy 0. Decisions 133 and 134.)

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
- **Upkeep** was `UNIT_UPKEEP = 2` in `src/data/economy.ts` (3 from 7 December 2026, decision 126). A nation with no city pays it for its first Settlers too: 2 a turn until they found one.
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

**After 1.0: the power graph (built, not yet published).** Decision 121. Asked for as a graph of the power each nation holds over time.

- **What power is** (`powerHeld` in `src/engine/game/power.ts`): 60 for each citizen of a nation's cities (`POWER_PER_CITIZEN` in `src/data/economy.ts`), and for each of its units the Production it cost, soldiers and weapon. Buildings, money and discoveries do not count.
- **The record** (`recordPower`): when a turn ends, after the rivals have moved, every nation's power is added to `power` in the game, and `powerFrom` is the turn the record begins with. Both are part of the saved game. A game saved before this begins its record on the turn it is next played.
- **The window** (`src/ui/PowerDialog.tsx`): the "Power" button in the top bar, or Shift+G. A line for each nation in its colour, yours thicker, over the turns recorded; under it the nations with what each holds now, the strongest first. It shows every nation, met or not, as Civilization's did. The manual has a sentence on it.
- **Tests** in `tests/power.test.ts`: the count (the example asked for comes to 215), a city nobody holds, the record growing by one figure a turn, and one figure each time the player ends the turn.
- **Looked at** in the preview: 26 turns of a game with three rivals, the lines and the list as they should be.
- **Not done.** Not looked at late in a long game or with eight nations. The lines are not labelled on the graph itself: the list under it tells them apart by colour.

**After 1.0: a unit sent beside an enemy city gets there (built, not yet published).** Reported as a bug: a unit was shown it could go to a hex beside an enemy city, and sent there it stopped on another hex beside the city, where it was not wanted. The cause: a unit sees one hex, so from further off its side does not see who is in the city, and plans the cheapest way, which often runs from one hex beside the city to the next. The unit in the city bars that step with its zone of control, and the move stopped there.

- **The way is now chosen with the city in mind** (`moveOnce` in `src/engine/units/movement.ts`). Where the cheapest way makes a step from one hex beside an enemy city its side cannot see into to another such hex, and there is a way to the same hex that makes no such step, the unit takes that one: it comes up to the city from outside. It costs the Movement that way costs. The hexes shown as open to the unit are unchanged.
- **Stopped by an enemy it had not seen, a unit looks again** (`moveUnit`): it sees the enemy now, and if it still has a way to where it was sent with the Movement it has left, it goes on by it. If not, it stops where it met the enemy, as before, with its Movement kept.
- **The rule itself is unchanged:** no step straight from one hex beside an enemy unit to another, seen or not. The rivals move by the same code, so they too now come up to a city from outside.
- **Tests** in `tests/sight.test.ts`, three added: a mounted unit sent beside a garrisoned city goes round through a forest and arrives (and the same with the city empty); a unit on foot with no Movement for the way round stops beside the city; in the open a unit stopped by an unseen enemy goes on by another way. 595 pass.
- **Not done.** Not tried by hand in the browser against a real enemy city. A unit with too little Movement for the way round still stops beside the city.

**After 1.0: the map centres on the unit it turns to (built, not yet published).** Reported as a bug: when the game went to the next unit that waits, the map slid only until the unit was just on screen, at an edge, and it had to be looked for each time. Now the unit is put in the middle of the part of the screen that no panel covers (`focus` in `src/render/mapView.ts`, used where the game turns to the next unit in `src/ui/App.tsx`). A unit already well in view, a fifth of the way in from every edge or more, is left where it is, so the map does not jump between units that stand together. The X key, which brought the selected unit into view, now always puts it in the middle. Looked at in the preview: with the map moved away from the only unit, Wait brought it to the middle of the map beside the panel. No test: the view needs a canvas. Not tried on a phone layout, where the panel lies across the bottom.

**After 1.0: the day of training, 7 December 2026 (in hand).** Decisions 122 and 123. Asked for after the weapons and the pace changed (decision 118): train the rivals again, with the readiness to attack stacks as a trained number, the players meeting each other and not a fixed table, every game played to turn 600, and all of it done by midnight. All scores are of games played to the end; 0.500 is even; 400 games are sure to about 0.025 and 120 games to about 0.045. "Six nations" is six nations on standard worlds; the rest are four nations on small worlds. "The old Marshal" is level 5 as it was until today (`tools/old-levels.ts`). The folders `day-0`, `day-1` and so on hold the tables, reports and checks.

- **The trainer as changed for the day** (`tools/night.ts`).
  - **Attacking stacks is a number it tunes** (`boldAtStack`, 0 to 50): a unit asks for that many percent less chance for each unit more that would fall with the defender.
  - **The players meet each other.** A candidate plays the champion in half its worlds and in the other half one of the last 24 candidates that held their own against a champion. No table from outside is an opponent. The starting table and the old Marshal are only measured against, after a round.
  - **Games run to turn 600.** The night's games did too; this is now said in the report.
- **The table the day started from** (`players/day-start.json`): the night's level 5 with `boldAtStack` at 15. Tried first, 400 games each against the night's level 5 at the new weapons and pace: with pikes made for its cities 0.402; without the tanks 0.493; without the javelins 0.396; `boldAtStack` 15: 0.495, and 30: 0.500. So the night's path of weapons stands, and the readiness to attack stacks makes no difference a duel can tell.
- **Round 1** (13:38 to 15:34, 233,680 games).
  - **It found nothing.** The champion changed 9 times in 148 generations, each time on 0.530 to 0.536 over 300 games, and ended behind the table it started from: 0.455 (400 games). Those changes were luck: a candidate no better than the champion passes 300 games about once in nine. The round's final table (`day-1/final.json`) is the champion of generation 52, level with the starting table: 0.496 (400), and 0.535 with six nations (120).
  - **Against the old Marshal:** 0.934 (400), and 0.951 with six nations (120).
  - **What moved** in the final table: `boldAtStack` 15 to 19, the caravans at most 1 to 2, the chance of going to war 4 to 6, and the strength at which the Aggressor and the Fortress-builder want war. Nothing else.
  - **Each light tactic and the stacks number switched off**, the final table against itself, 400 games each (above 0.500 it helps): Defenders in the field 0.501; guards by what a city sees 0.500; not stacking 0.509; Settlers and fights 0.503; attacking stacks 0.510; all of them 0.517. None is a difference 400 games can tell.
  - **Who stands where** (24 games): at war 84% of the units in its cities are Defenders, nearly all with spears, and 95% of the field army Attackers, three quarters with lances. 5% of cities counted had nobody in them.
  - **How long its games last.** Against itself with four nations: half over by turn 122, a quarter by 89, three quarters by 178, 3% run to turn 600. With six nations: half by 222, 15% run to 600. The aim of decision 118 is half by about turn 250 with four nations: the trained rival is far short of it. (The 189 measured when the weapons were changed was of the table that makes pikes for its cities; the table without them beats it and ends games sooner.)
  - **How much it stacks.** Field units at war, four nations: 75% alone on their hex, 16% in a stack of two, 9% in a stack of three. Six nations: 65%, 21%, 14%.
- **Tried between rounds 1 and 2**, each against round 1's final table, 400 games.
  - **Other paths of weapons:** sabres added after lances 0.490; modern tanks added at the end 0.500; armoured cars before tanks 0.500; sabres and armoured cars 0.489; swords first 0.392; pikes for the cities after lances 0.454. None gains, so the path stays: javelins on horseback, lances, rifles, tanks.
  - **Stacking, taken apart.** Dislike of stacks (`stackShy`) at 1: 0.496, at 2: 0.497. `boldAtStack` at 40: 0.502, at 0: 0.490. Then against a rival set to go for stacks (`boldAtStack` 40 on both sides): one that keeps apart (`stackShy` 2) against one that does not (0): 0.514, and 0.531 with six nations (120); at 4 against 0: 0.515. And going for stacks (40) against not (0), both stacking freely: 0.497.
  - **What that says.** Going for stacks wins nothing by itself, and keeping apart is free and perhaps a little ahead against a rival that goes for stacks: the direction asked about, but about a hundredth, which is less than the trainer can see (it takes a candidate at 0.530). At `stackShy` 2 the rival stacks half as much: with four nations 87% of field units at war alone, 10% in twos, 2% in threes; with six 70%, 15%, 15%.
- **The changes before round 2.**
  - **The trainer:** a candidate that passes its 300 games against the champion plays 300 more on new worlds and must hold 0.530 over all 600. `stackShy` may now go to 4 (it stopped at 2).
  - **The starting table** (`players/day-2-start.json`): round 1's final table with `stackShy` 2 and `boldAtStack` 40, so that the players of round 2 meet rivals that go for stacks, and the tournament is left to move both numbers. Against round 1's final table it is level: 0.497 (400), 0.488 with six nations (120). These two numbers were set by hand from the duels above, not found by the tournament.
- **Round 2 was stopped** at 16:30 after 69 generations and about 109,000 games with no change of champion, on the user's word: training was finding nothing, and it cannot make games longer. The numbers are settled. `day-2` holds what it had.
- **What a guard rule would do, measured and then set aside** (`day-2/guards`). Every nation playing the same table against itself, the turn by which half the games are over, four nations and six: one guard a city (the trained rival) 114 and 244; two guards 162 and 258; pikes learned first 183 and 287; two guards and pikes first 194 and 318; three in the capital 492 and 344 with 46% of games unfinished; three guards everywhere, no game ever won. The rival with two guards and pikes first scores 0.141 against the trained one. Set aside because the aim is not a rule the rivals must follow: see the next entry.
- **Why cities fall** (200 games, four nations): 25 a game change hands. In 45% nobody armed was inside when the taker's turn began; of those, in 77% the last guard had been killed and not replaced, in 22% the city had never had one, in 1% the guard had walked off.

**After 1.0: the game is to make best play end at many times (aim set, changes being measured, nothing changed in the game).** Said by the user on 7 December 2026: the rivals stay free to play their best, and the game is to be changed so that best play ends games anywhere from turn 80 to turn 600: about 30% of games with early-to-middle weapons, about 40% in the middle game, about 30% with modern ones. Not a rule that makes the rivals guard or wait.

- **How it is measured** (a scratch script, not in the repository; results in `day-2/rules-1.txt` to `rules-3.txt`). For a change to the game's figures: five ways to play (the trained rush with one guard a city; with two; pikes learned first with one guard; with two; no horses at all) play each other, 120 games a pair, and the best of them plays itself for 200 games. A game counts as early if a fifth of the winner's army or more carries nothing later than the third age (to lances), middle for the fourth and fifth (gunpowder to rifles), modern for the sixth (tanks). Four nations on small worlds unless said. The five ways stand in for best play: a change that looks good has to be confirmed by training under it.
- **Today's game:** the rush wins against the other four (0.78 on average). Its games: 91% early, 8% middle, 1% modern; half over by turn 114.
- **One figure at a time** (early / middle / modern, and the turn by which half are over; the rush stayed the best way to play every time, 0.74 to 0.80). Horses at Movement 2 and not 4: 74 / 24 / 3, 167. At 3: 90 / 9 / 2, 129. Spears 4 and pikes 8: 91 / 8 / 2, 120. Spears 5 and pikes 10: 88 / 10 / 3, 130. Defenders with +100% Defense and not +50%: 95 / 4 / 2, 115; +150%: 91 / 9 / 1, 138; +300%: 83 / 17 / 1, 173; +500%: 73 / 21 / 7, 191; +800%: 65 / 32 / 4, 208. Attackers with +25% Attack and not +50%: 92 / 7 / 1, 132. Lances at Attack 4 and javelins 2: 91 / 9 / 1, 123. Lances at cost 40 and javelins 30: 81 / 19 / 1, 166. A Fortress first on every building list made no difference, but the test was not fair: a rival on the rush path does not learn Masonry early.
- **Together.** Horses at 2 and dearer: 55 / 43 / 3, 221. With Defenders at +300% as well: 38 / 54 / 9, 264, a tenth of games over by 173 and nine in ten by 486. With +500%: 31 / 57 / 13, 281, and the rush's lead down to 0.64. Adding Attackers at +25%, or spears 4 and pikes 8, to the +300% set changes little (37 / 57 / 7 and 35 / 58 / 7).
- **With six nations on standard worlds** the +300% set gives 4 / 49 / 48, half over by 380, 16% unfinished at 600: past the aim the other way. The size of the game matters as much as the figures.
- **Where this stands.** No single figure does it. Slower and dearer horses with far stronger Defenders bring early and middle near the aim with four nations; modern is short there (tanks come at about turn 370) and over with six. The rush is still the best of the five ways under every change tried. Nothing has been chosen.

**After 1.0: a rival keeps its city guards' weapons up to date (built, not yet published).** Asked for by the user on 7 December 2026, in place of stronger Defenders: the figures of Defenders and weapons are unchanged.

- **What was wrong.** A rival's guards kept the weapon they were made with. With four nations, half of them carried less than the best guard weapon their nation knew in turns 200 to 249, and 85% to 100% from turn 250 on: spears against rifles. A new weapon cost money (twice the weapon's cost) on top of the money the rival holds back, and a rival holds about 30.
- **What it does now** (`src/engine/ai/economy.ts`; not for the old `mixed` tables). With money, it rearms the Defenders in its cities with the weapon that defends best of those it knows, the worst armed first, as many a turn as it can pay for, before any other spending and without holding its reserve back. Without money, a city whose guard is out of date makes a Defender with the new weapon straight after the guards it is short of and ahead of its other orders, if it has room for one more unit. When the new one has come, the worst armed Defenders over the number the city wants are let go; the capital keeps the two guards it calls home.
- **Measured** (a fifth of the usual games, on half the cores; `day-2/guards-rearm-*.txt` and `guards-before-rules-4.txt`). Guards carrying less than the best their nation knows, four nations: 0% to 4% up to turn 200, 16% and 14% in turns 200 to 299 while rifles come in, 0% to 3% after. Six nations on standard worlds: 0% to 3% up to turn 200, 21% and 12% in turns 200 to 299, 3% to 7% after (it was 53%, 80% and about 50%).
- **Where games end, the same worlds with and without it** (the rush against itself, 40 games; early / middle / modern, and the turn by which half are over). Four nations, small worlds: 93 / 8 / 0, 111 without; 93 / 8 / 0, 127 with. Six nations, standard worlds: 60 / 28 / 13, 207 without; 45 / 40 / 15, 215 with. Over all 240 games of the five ways with six nations: 40 / 46 / 14, half over by 269, without; 25 / 58 / 16, 297, with. The rush is still the best way to play (0.82 with four nations, 0.84 with six).
- **What it shows.** With four nations nothing moves: the games are over before there is a better guard weapon to give. A rival on the rush path knows spears and nothing better for a guard until muskets, at about turn 200, so its guards are up to date and still spearmen when the lances come. With six nations the games that run long enough to reach muskets and rifles end later and more often in the middle game. Forty games is few: the 60 to 45 for six nations could be chance; the 240-game figures are firmer.
- **Pikes sooner (asked by the user on 7 December 2026; measured, nothing chosen; `day-2/pikes/`).** A rival told to learn pikes loses to the one that does not, with the guard update in: pikes first 0.31, after javelins 0.39, after lances 0.45 (120 games each, four nations; without the guard update 0.32, 0.37, 0.44). Its guards do carry them: 96% pikes in turns 50 to 99 and all of them after. Putting pikes on the road to lances in the discovery tree instead (the rush against itself, 40 games, four nations; today 93 / 8 / 0, half over by 127, a tenth by 74): Stirrup resting on Riding and Drill, not Iron Working: 80 / 15 / 5, 187, a tenth by 122. Iron Working resting on Bronze Working and Drill, not Mining: 90 / 8 / 3, 179, a tenth by 135. Stirrup resting on all three: 88 / 13 / 0, 170, a tenth by 91.

**After 1.0: two brakes on the nation that gets ahead: corruption and free units for the nation (built; together they stop the game).** Asked by the user on 7 December 2026 ("Implement 1 and 2 right now. Then test."), with their figures. Decisions 132 to 134.

- **Corruption** (`CORRUPTION_PERCENT`, `CORRUPTION_MOST`, `corruptionOf` in `src/data/governments.ts`; applied in `tally` in `src/engine/city/city.ts`; `Output.corruption`). 3% of every city's Production and Trade for each city beyond those the government rules in peace, up to 75%, rounded to the nearest whole, taken before the Trade is split. The city screen, the Government window and the manual say what it comes to.
- **Free units** (`freeUnits` in the governments table; `freeUnitsOf`, `militaryOf`, `upkeepOf` in `city.ts`; `isMilitary` in `src/engine/units/unit.ts`). One number for the nation: chiefdom 4, kingdom 10, republic 4, democracy 0. Only military units are counted and paid for (a unit that can attack): Settlers, caravans, envoys and transports cost no money. The unit that deserts a nation that cannot pay is its newest military unit.
- **No party state.** Gone from the governments, the discoveries and the rivals' ladder. `loadGame` turns a saved party state into a kingdom.
- **Mine, not asked for.** The loss is rounded to the nearest whole, so that a small city is not spared. The same meaning of "military unit" is used for the army's weight on a city, so a transport no longer makes citizens unhappy. The rivals' bookkeeping follows the rule: they count only military units against what they can keep, no longer wait for money before raising Settlers, and let go only of military units when short.
- **Measured** (a fifth of the usual games on half the cores; `day-2/brakes-*.txt`; before is `day-2/content3-*.txt` and `day-2/lead.txt`). Four nations on a small world, the day-2 rival in every seat, 28 games:

| | Average length | Games with a winner | Military units a nation has, turns 150 to 199 | Discoveries known, turns 300 to 349 |
|---|---|---|---|---|
| Before | 210 turns | 25 of 28 | 17.0 | not counted |
| Corruption 3% alone (old free units) | 213 | 27 of 28 | 13.7 | 12.0 |
| Free units alone (no corruption) | 429 | 26 of 28 | 8.1 | 14.1 |
| Free units and corruption 1% | 490 | 25 of 28 | not counted | not counted |
| Both as asked (3%) | 582 | 2 of 28 | 6.8 | 10.4 |

  - **Both together stop the game.** Menu of five rivals: 97% of four-nation games and 100% of six-nation games have no winner by turn 600 (before: 0% and 9%), and the leading nation still carries early weapons at turn 600 in 70% and 92% of them. A nation holds 16 cities of 1.6 to 2 citizens with about 7 military units between them (0.45 a city: most cities stand empty), 1 money in hand, and 40 to 45% corruption; half a citizen in every city is an entertainer, because there is no unit to keep order.
  - **The free-units rule is the one that moves the game's length**, from turn 210 to turn 429 on average, and it is the one that brakes the leader. With it alone the nation with most power at turn 100 wins 54% of games (before 73%) and at turn 150, 62% (before 89%); the weakest nation at turn 100 wins 29% (before 18%); the lead changes hands 2.2 times a game (before 1.4); the winner leads without a break from turn 179 (before 98). From turn 100 to turn 150 the first-ranked nation grows by the smallest share of the four. But the games now all end late and in the middle age: two rivals against themselves, 40 games each, winner's weapons early 13% and 8%, middle 88% and 90%, modern 0% and 3%; a tenth over by turn 437, half by turn 523 and 543; 23% and 28% with no winner.
  - **Corruption alone changes the length of the game not at all** (213 turns against 210), because the rivals' armies stay as they were; it takes a quarter to a half of what a city makes once a nation holds 11 to 18 cities. On top of the free-units rule even 1% a city pushes the average to turn 490.
  - **Why 3% is so much.** The rivals hold 16 to 22 cities under governments that rule 4 to 10, and they do not weigh corruption when they found a city. 12 cities too many is 36%.
- **Second figures (the user, the same day): free units 6 / 10 / 5 / 0 and corruption 2% a city.** These are the figures in the game now. Measured the same way (`day-2/brakes2-*.txt`). Still too much: most games have no winner.
  - Four nations, small world: the day-2 rival in every seat, 12 of 28 games have a winner and the average length is 519 turns. The rush against itself, 40 games: winner's weapons early 30%, middle 70%, modern 0%; a tenth over by turn 92, a quarter by 479, half by 575; 40% with no winner. The menu of five: 85% with no winner.
  - Six nations, standard world: 3 of 28 games have a winner; the menu, 100% with no winner; the rush against itself, 93%.
  - A nation, turns 200 to 249: 16.9 cities of 1.7 citizens, 9.4 military units (0.56 a city), 2 money, 30% corruption, 0.4 entertainers a city. It knows 9.7 discoveries then and 18.7 at turn 600, of 65.
  - **What holds the game still is the rivals' sprawl, more than either figure.** A rival founds cities for as long as there is a place for one (`settlersEvery` 3, `settlersFrom` 2 in `players/day-2-start.json`; nothing tells it how many cities to stop at), so it holds 17 to 20 cities of 2 citizens under a government that rules 4 to 10. Three rules now charge for that at once: restless citizens (the content limit of 3), corruption, and units paid for by the nation. The rivals were trained before all three and do not answer any of them. In every variant measured today (corruption at 0, 1, 2 or 3%; the old free units or the new) a nation knows only 15 to 23 of the 65 discoveries at turn 600 on a small world with four nations. It was not counted before the brakes, when games ended near turn 210.

**After 1.0: a finished order empties the city's store (built).** Reported by the user on 7 December 2026: a city made a unit every turn for several turns, each in one turn. The store of Production had no ceiling and only the cost of each thing was taken off it. It piles up whenever a city cannot finish: Settlers ordered in a city of 1, three units already in the city, no order, or an order changed from something dear to something cheap. Then it paid for one unit a turn until it ran out. Now whatever a city finishes empties the store (decision 135; `startSide` in `src/engine/city/turn.ts`). The remainder of an ordinary order is lost with it: a city that makes 4 a turn toward a unit of 10 spends 12. The manual and the city screen say so.

**After 1.0: the rivals can stop founding cities (built, then taken out on 8 December 2026: it was not the limit the user meant; see the next entry), and a round of training on the new rules.** Asked by the user on 7 December 2026 ("Add limit, train"), after the brakes left the rivals with 17 to 20 cities of 2 citizens each.

- **The city limit** (`citiesOver` in `src/engine/ai/playbook.ts`; `atCityLimit` in `src/engine/ai/economy.ts`). A playbook can say how many cities more than its government rules in peace a nation will hold. At that number its cities order no Settlers to found a city, its Settlers found none and send nobody over the sea: they go on improving the land. Left out, as in every table until now, a nation founds cities for as long as there is a place. It is a trained number (0 to 24 in `tools/night.ts`; 24 is as good as no limit), not a rule: a rival that does better without it is free to drop it.
- **How an unfinished game is scored** (`sideScore` in `tools/match.ts`, used by the trainer and the duel tool). A game that reaches turn 600 was scored by the share of the cities each side held. It is now the share of the game's score, which is how the game itself decides turn 600. By cities, a nation that founds fewer could never win such a game.
- **The limit wins** (`day-2/limit-duels-4.txt`; the day-2 rival with a limit against the same rival without one, 120 games each, four nations, 7 cores):

| Cities beyond what its government rules | Won | Lost | No winner by turn 600 | Score | Average length |
|---|---|---|---|---|---|
| 0 | 62% | 18% | 20% | 0.689 | 343 turns |
| 2 | 63% | 18% | 18% | 0.693 | 367 turns |
| 4 | 62% | 18% | 21% | 0.690 | 415 turns |
| 8 | 56% | 18% | 27% | 0.652 | 460 turns |

  With corruption and free units for the nation, holding to what the government rules is the better play, and the games end again: four in five have a winner.

- **The hour of training** (`day-3/`, `tools/night.ts 60 14 day-3 players/day-3-start.json`; the starting table is the day-2 rival with a limit of 2). 103 generations, 164,780 games, 43 numbers. The champion changed twice, and neither change held on new worlds (the last champion 0.471 against the starting table over 400 games), so the final table is the starting table: the rivals did not move, and the limit stayed at 2. The run began before the store rule (decision 135) and trained on the game without it; the checks below are on the game with it.
- **Where the game stands with the limit** (`day-3/check-*.txt`; a fifth of the usual games on half the cores; "before" is the morning's game without the brakes, `day-2/content3-*.txt` and `day-2/lead.txt`):

| | Before the brakes | Brakes, no limit | Brakes and the limit |
|---|---|---|---|
| Four nations: games with a winner, of 28 | 25 | 12 | 24 |
| Four nations: average length | 210 turns | 519 | 357 |
| Six nations: games with a winner, of 28 | 24 | 3 | 23 |
| Six nations: average length | 250 turns | 579 | 417 |
| Best play against itself, four nations: early / middle / modern | 88 / 13 / 0 | 30 / 70 / 0 | 58 / 43 / 0 |
| The same: a tenth, half, three quarters over by turn | 85, 141, 209 | 92, 575, 600 | 92, 223, 457 |
| Best play against itself, six nations: early / middle / modern | 63 / 30 / 8 | 50 / 50 / 0 | 25 / 75 / 0 |
| The same: a tenth, half over by turn | 132, 204 | 600, 600 | 175, 464 |
| The leader at turn 100 goes on to win, four and six nations | 73%, 66% | not comparable | 69%, 48% |
| The leader at turn 150 goes on to win | 89%, 93% | not comparable | 79%, 74% |
| The lead changes hands, times a game | 1.4, 1.9 | 2.0, 1.5 | 2.1, 2.9 |

  - Games now end from about turn 90 to turn 600, as asked, and the nation ahead is caught more often, most of all with six nations.
  - **No game ends with modern weapons.** A nation holds 5 or 6 cities that grow to 5 citizens, and knows 10 discoveries at turn 225 and 21 of the 65 at turn 600. The rules.ts menu's best player, the rush, is still the best (0.740 and 0.694).
- **The new player against the old ones, 500 games** (asked by the user; `day-3/new-against-old.txt`; the new player is `players/day-3-start.json`; two seats each with four nations, three each with six; a game with no winner counted by its share of the score):

| Old player | Four nations, small worlds: won / lost / no winner | Score | Six nations, standard worlds: won / lost / no winner | Score |
|---|---|---|---|---|
| Easy (the 1.0 table) | 64 / 0 / 20 of 84 | 0.924 | 18 / 0 / 22 of 40 | 0.858 |
| Medium (third night, level 3) | 48 / 1 / 35 of 84 | 0.796 | 17 / 0 / 23 of 40 | 0.759 |
| Hard (third night, level 5) | 50 / 13 / 23 of 86 | 0.710 | 21 / 0 / 19 of 40 | 0.794 |
| The day-2 rival, no limit | 46 / 11 / 29 of 86 | 0.693 | 19 / 0 / 21 of 40 | 0.815 |

  Over all 500 games the new player won 283, an old one 25, and 192 had no winner by turn 600. With an old player in the game more games run out the clock (31% with four nations, 53% with six) than when every nation has the limit (14% and 18%): the nations that sprawl are the ones that stall.
  - **The game's own rivals do not have the limit yet.** `src/engine/ai/trained.ts` still holds the stand-ins from the third night, and the easy player is the 1.0 table. Until a limit is written into them, the rivals a person plays against sprawl as measured under "Brakes, no limit".

**After 1.0: the army a nation holds in peace (built), the rivals' city limit taken out, and 45 minutes of training that changed nothing.** The user on 8 December 2026: the limit asked for the day before was never one on cities. "I meant that limit to be a universal limit for the number of units that the nation can have before the cities go into unrest ... There's no citywide unrest with units. It is just once the whole nation gets to that number of units, there starts to be nationwide unrest. Retrain for 45 minutes." Decisions 136 and 137.

- **The rule** (`peaceUnits`, `UNREST_STEP`, `unrestOf` in `src/data/governments.ts`; the mood in `tally` in `src/engine/city/city.ts`, `Mood.unrest`). A chiefdom holds 6 military units in peace, a kingdom 8, a republic 5, a democracy 0. For every 4 military units beyond that, or part of 4, 1 more citizen is born unhappy in every city of the nation. The city screen, the Government window and the manual say how many units the nation has, how many it holds in peace and what one more would do.
- **Taken out.** The army's weight on the city that raised it (decision 127: `armsUnhappy`, `armyOf`, `Mood.arms`) and the unrest for too many cities (decision 105: `restlessOf`, `RESTLESS_STEP`, `Mood.restless`). The numbers of cities a government rules stay, for corruption only, as `ruledCities` (it was `calmCities`).
- **Mine, not asked for.** How much unrest: 1 citizen a city for every 4 units. The units a nation keeps for nothing were left as they were (decision 133), so a kingdom pays nothing for 10 units but holds only 8 in peace.
- **The rivals** (`unitsOver` in `src/engine/ai/playbook.ts`; `unitRoom` in `src/engine/ai/economy.ts`). `citiesOver` and `atCityLimit` are gone. `unitsOver` is how many military units beyond the peace number a rival will raise; at that number it orders none, not even a guard for an empty city. It is a trained number (0 to 40 in `tools/night.ts`; 40 is as good as none). The game's own three rivals in `src/engine/ai/trained.ts` do not have it.
- **Starting values** (`day-4/units-duels-4.txt`; the day-2 rival with the number against the same rival without, 120 games each, four nations):

| Units beyond what its government holds in peace | Won | Lost | No winner by turn 600 | Score |
|---|---|---|---|---|
| 0 | 8% | 16% | 76% | 0.517 |
| 4 | 15% | 17% | 68% | 0.512 |
| 8 | 10% | 16% | 74% | 0.468 |
| 16 | 11% | 17% | 73% | 0.481 |

  No real difference between them: the number hardly matters, because a rival has no money for more units than that anyway.
- **The training** (`day-4/`, `tools/night.ts 45 14 day-4 players/day-4-start.json`; the starting table is the day-2 rival with `unitsOver` 4). 16 generations and 25,560 games in 39 minutes, against 103 generations in the hour before: nearly every game now runs to turn 600. The champion never changed, so the final table is the starting table.
- **Where the game stands** (`day-4/check-*.txt`; a fifth of the usual games on half the cores). It has stopped again, as it had with the brakes and no limit on cities:

| | Brakes, no limit (7 December) | Brakes and the city limit (7 December) | The unit rule, no city limit (now) |
|---|---|---|---|
| Four nations: games with a winner, of 28 | 12 | 24 | 6 |
| Four nations: average length | 519 turns | 357 | 514 |
| Six nations: games with a winner, of 28 | 3 | 23 | 0 |
| Six nations: average length | 579 turns | 417 | 600 |
| Best play against itself, four nations: early / middle / modern | 30 / 70 / 0 | 58 / 43 / 0 | 43 / 58 / 0 |
| The same: no winner by turn 600 | 40% | 10% | 60% |
| Menu of five, four nations: no winner by turn 600 | 85% | 31% | 92% |
| Menu of five, six nations: no winner by turn 600 | 100% | 75% | 100% |

  - **A nation, turns 300 to 349.** Four nations: 20.1 cities of 2.6 citizens, 8.4 military units (0.42 a city), 13 money, 40% corruption, 14 discoveries known (23 of 65 at turn 600). Six nations: 25.7 cities, 8.1 military units (0.32 a city), 51% corruption, 13 discoveries (21 at turn 600). The unrest for the army comes to 0.3 to 0.5 of a citizen a city: a nation sits one step over its peace number and no city is in disorder.
  - **The leader**, in the 14 of 42 four-nation games that had a winner: the nation with most power at turn 50 wins 64%, at turn 75 92%. Those games are the early rushes; the rest never end. With six nations 1 game of 42 had a winner.
  - **What it shows.** The unit rule is not what stops the game: the rivals hold about 8 military units whether they are told 0, 4, 8 or 16 beyond the peace number, because that is all the money pays for. What stops it is the same as on 7 December: with nothing to tell them when to stop, the rivals found 20 to 28 cities, lose 40 to 55% of everything to corruption, and have 8 units to guard all of it and nothing to attack with. The rivals' city number, taken out today, was the one thing measured so far that set the games moving again.

**After 1.0: corruption by government, the Courthouse, and rivals that change government (built; measured with four nations; not trained).** The user on 8 December 2026: corruption is what holds the nations back, and that is right, but there must be a way out of it: Courthouses, and governments that are less corrupt, "with almost none in democracy. We're basically going to push units towards democracy", so that nations must go quickly up the tree of discoveries. Decisions 138 to 140. The same day the user settled that tests use four nations only, with one six-nation check before a set of rules is published.

- **Corruption by government** (`corruption` and `ruledCities` in `src/data/governments.ts`; `corruptionOf`). Chiefdom 3% a city past 4, kingdom 2% past 6, republic 1% past 8, democracy 1% past 20; `CORRUPTION_PERCENT` is gone. The city screen, the Government window and the manual give each government's figures.
- **The Courthouse** (`Building.Courthouse`, `COURTHOUSE_PERCENT` in `src/data/buildings.ts`; applied in `tally` in `src/engine/city/city.ts`). 40 Production, 1 money a turn, with Written law; it halves the percent in its city, rounded down. `loadGame` gives the cities of an older save the place for one.
- **What the rivals did before.** A rival with weapon goals learns only what leads to its weapons (`rushNeeds` in `src/engine/ai/economy.ts`). Kingship, the republic and Parliament are not on the road to javelins, lances, rifles or tanks, so every rival was a chiefdom from the first turn to the last, in every game measured since the goals came in. On top of that the warlike two could never be more than a kingdom.
- **What they can do now.** Three numbers in the playbook, `kingdomAfter`, `republicAfter` and `democracyAfter`: the rival makes for that government's discovery once it can raise so many of its weapon goals (0 is before any). Left out, it never does, as before. `courthouseAt`: a city orders a Courthouse, ahead of its other buildings, once corruption takes that much of its Production and Trade together in a turn (`COURTHOUSE_AT`, 3, unless the playbook says). Every rival now chooses its government by what it would bring in (`governmentFor` in `src/engine/ai/peace.ts`). All four numbers are in the trainer (`tools/night.ts`). The game's own three rivals in `src/engine/ai/trained.ts` have none of them.
- **Mine, not asked for.** A democracy's "1% past 20" (offered beside "simply 0"). The Courthouse's cost and discovery. Letting the warlike rivals choose any government. The four playbook numbers.
- **Tests.** 609 pass: the figures by government and the Courthouse; a rival that orders a Courthouse; a rival that makes for a government before or between its weapons; an old save; the government choice without the warlike rule.
- **When to make for a government** (`day-5/government-duels-4*.txt`; the day-4 rival with the numbers against the same rival without, 60 games each, four nations, half the cores; a game with no winner counts by its share of the score):

| When | Score |
|---|---|
| Kingship before any weapon | 0.437 |
| The republic before any weapon | 0.404 |
| Kingship first, the republic after javelins | 0.438 |
| The republic after javelins | 0.417 |
| The republic after javelins, Parliament after lances | 0.418 |
| The republic first, Parliament after javelins | 0.411 |
| Kingship after lances | 0.586 |
| Kingship and the republic after lances | 0.586 |
| The republic after lances | 0.573 |
| The republic and Parliament after lances | 0.578 |
| The republic after lances, Parliament after rifles | 0.579 |
| The republic after rifles | 0.520 |

  Before lances it loses the early wars to the rival that armed first; after lances it wins. In these the wins and losses were the same handful of early games (5 against 6): the gain is in the score at turn 600.
- **A rich republic needs leave to raise an army** (kingdom and republic after lances, Parliament after rifles; the same 60 games against the day-4 rival). `unitsOver` 4: 0.585, 82% with no winner. 8: 0.560. 16: 0.598. No cap: 0.724, won 53%, lost 10%, 37% with no winner. `players/day-5-start.json` is that last player: the day-4 rival, the three governments as above, no `unitsOver`.
- **Every seat the same, 28 games** (`day-5/now-*.txt`, `day-5/check-*.txt`):

| | All chiefdoms (the day-4 rival) | Republic after lances, at most 4 units over | Governments after lances, no cap on units |
|---|---|---|---|
| Games with a winner, of 28 | 6 | 6 | 26 |
| Average length | 514 turns | 518 | 381 |
| Republics at turn 300 / at the end | 0% / 0% | 75% / 96% | 62% / 84% |
| Democracies | none | none | none |
| Corruption, turns 550 to 599 | 43% | 10% | 14% |
| Cities with a Courthouse, turns 550 to 599 | none | 66% | 14% |
| Military units a nation holds, turns 400 to 449 | 8.0 | 8.6 | 21.5 |
| Unhappy in a city for the army, turns 400 to 449 | 0.4 | 0.8 | 1.9 |
| Science a turn, turns 550 to 599 | 64 | 361 | 41 |
| Discoveries known at the end, of 65 | 23 | 41 | 18 |

  - **The way out works.** Left to make for the republic, nearly every nation is one by turn 400, corruption falls from 43% to 10%, cities grow to 7 citizens, and a nation learns 41 discoveries, not 23.
  - **Peace or war, not yet both.** Held to 9 units the rich republics never fight: 6 games of 28 have a winner. With no cap they raise 17 to 23 units, pay for them out of what went to science (41 a turn against 361), carry 2 unhappy citizens a city for it, and fight with early weapons: 26 of 28 games have a winner, but a nation knows 18 discoveries at the end. The numbers between (8 and 16 over) did worst of all. Where the best trade lies is for training to find: none of this is trained.
  - **Nobody becomes a democracy.** A democracy holds no units in peace and pays for every one, so with any army the rival reckons the republic worth more.
  - **The leader is caught more often** (`day-5/check-lead-4.txt`, 42 games, the no-cap player in every seat). The nation with most power at turn 100 goes on to win 61% (73% in the game before the brakes), at turn 150 55% (89%); the weakest nation at turn 150 wins 39% (almost never before); the lead changes hands 2.2 times a game.
  - **Where games end** (`day-5/check-rules-4.txt`; the menu of five built on the no-cap player). The rush against itself: early 60%, middle 40%, modern 0%; a tenth over by turn 92, a quarter by 261, half by 367, three quarters by 447; 10% with no winner. Pikes first now beats the rush (0.769 against 0.655) and against itself ends 90 / 8 / 3, half over by turn 399. Over the whole menu 26% of games have no winner. Still no modern endings: the wars are fought before the discoveries come.

**After 1.0: no envoys, no caravans for now, and a peace that holds by government (built, not published).** Decision 156, set by the user on 8 December 2026.

- **Envoys are gone** (`src/data/soldiers.ts`: the type is out of the table; `src/engine/units/errands.ts`: no embassy, theft or stirring up). With them go embassies (`GameState.embassies`), a city stirred into disorder (`Town.stirred`), the democracy's "cannot be stirred up" (`steady`), the rivals' envoys (`src/engine/ai/peace.ts`, `skirmishAi.ts`) and the news of a theft. Writing no longer brings a unit.
- **Caravans are out for now** (`SHELVED` and `SOLDIERS_NOW` in `src/data/soldiers.ts`). No city can be set to build one (`orderBar`: "not in the game for now"), no list offers one, and Trade no longer says it brings one; neither the old rivals nor the bots order one, since both ask `orderBar`. What a caravan does is still in the rules (`errands.ts`: help a wonder, open a trade route), so that they can come back by taking them off the list.
- **The Nations screen** (`src/ui/NationsDialog.tsx`) shows of a rival its cities, strength, score, and war or peace, and never more: the user's answer. The embassy line is gone.
- **A peace holds** (`peaceHold` in `src/data/governments.ts`: 0, 3, 6, 15; `peaceFrom` in the game's state; `peaceWait`, `warBar`, `makePeace` in `src/engine/diplomacy/diplomacy.ts`). The game notes the turn a peace is made. A nation cannot declare war until it has kept the peace as many turns as its own government says; the other side is held by its own. War one side declares is war for both at once. The Nations screen says how many turns the player is still held, and the button says why it is closed. A rival that is held neither declares war nor asks the player a price "or it is war" (`runDiplomacy` in `src/engine/ai/diplomacyAi.ts`); the bots' declaring goes through the same bar.
- **Calls of mine, for the user to overturn:**
  - "After 3 turns" is counted from the turn the peace is made: made on turn 10, a kingdom can break it on turn 13.
  - A price paid to keep a peace the two already have starts the count again (from the user's first sentence: "If tribute is paid for peace, or if peace is arranged").
  - A nation in a revolution is a chiefdom while it lasts, here as everywhere in the game, so it can break a peace at once. A democracy that wants out of a peace can start a revolution to get there: it pays with the turns of the revolution.
  - Two rivals that meet and settle on peace have arranged a peace: it holds them too.
  - The player never sees a rival's government (the answer above), so the player cannot tell how long a rival is held.
  - A saved game: its envoys and caravans are dropped, a city that was building one has no order, and its trade routes stay. A peace it holds was made before the rule and holds nobody. The save version is not raised.
  - The old rivals' numbers for caravans and the bots' number for trade routes now do nothing.
- **Checks.** 652 tests pass (new: the four holds, war for both once either breaks it, the count starting again on a tribute, a revolution, a rival held, old saves). The site builds. 16 four-nation games of round 2's bots against the old rivals' best table all played to the end. In the game (the dev preview, a save staged as a kingdom two turns into a peace): the Nations screen read "Your kingdom keeps this peace 2 more turns" with Declare war closed, then 1 more turn, then the button opened; the staged envoy and caravan were gone on loading; the city screen and the Units window offer neither.
- **Round 3 of training** was started under these rules at 16:08 on 8 December 2026 at the user's word, after asking its size: 2 hours on 14 cores, from round 2's champion (`players/day-7-round-2.json`), run from a copy of the code taken then so that later changes to the game do not reach it. Its folder is `day-8/round-3` once it ends.

**After 1.0: what round 4 trains: shares by age, colonies, campaigns, plans and a league; and roads at a third (built, not published).** Decisions 157 to 161, set by the user on 8 December 2026. All of it is for the three bots, which still play nobody in the game itself; the road is the one change a player sees.

- **The army's share by age, and more when cities fall** (`src/engine/bots/share.ts`; `share`, `share2` to `share6` and `shareLost` in `table.ts`). A nation is in the age of the newest discovery it has (ages 1 to 6 of the tree). The government bot's share of Production for the military is the share of that age, plus `shareLost` points for each city the nation lost in the last 20 turns (`lossesOf` and `LOSS_MEMORY` in `src/engine/game/game.ts`; a city taken or razed is noted with its turn). A table from before the ages has its one share in every age, and adds nothing for cities lost.
- **Campaigns** (`src/engine/bots/campaign.ts`; `campaign`, `force` and `siege` in the military bot's numbers). With `campaign` on, the field army goes for one city at a time. It reckons what the city takes from the holders it has seen there and the chance its strongest units have against them (`needFor`), gathers that many (times `force` percent) at its own city nearest, and only then marches; it gives the city up after 40 turns or when its field army is half of what it needs, and chooses again. While the city has a Fortress the share of guns among new field units is `siege`. Off (0) for every table from before it: a plan or the tournament turns it on.
- **Colonies** (`src/engine/bots/colonies.ts`; `colonies` and `colonyReach` in the city bot's numbers). A nation with a ship that carries and a port on open sea looks for the best place for a city on land none of its cities stands on, within `colonyReach` hexes of a port, where its ships can land. Settlers with no place left to walk to go to the port and wait; the military bot keeps one ship for them and lands them on the far shore (`fleet.ts`, `military.ts`), and they found the city as any Settlers do. In whole games a nation shut into a corner with four cities had 19 more over the sea by turn 300.
- **At sea and in the air, as before.** The bots already build and use warships, ferries that carry the field army when every city to take lies over the sea, aircraft and anti-aircraft guns (the entry on the sea and the bomb, below). Nothing was added here. Two things the plans ran into: aircraft come with discoveries of the sixth age, which few nations reach much before turn 600; and the field army goes over the sea only when no enemy city can be marched to.
- **Eight plans** (`tools/plans.ts`, which writes them from a trained table): raiders (war from the first age), builders (peace, science, wonders, walls), settlers (land first, ships early for the free land), mariners (colonies, warships, ferries, a fleet late), besiegers (campaigns with guns), late-strikers (hold, then tanks and aircraft from the fifth age), airmen (science to the aeroplane, then bombers), horde (many cheap units, every one for itself). Each sets its six shares and the handful of numbers that make it; every other number is the trained table's.
- **The league** (`tools/league.ts`). `plans`: every table against every other on the same worlds, ranked by mean score, the best three written out. `train`: three lines, one from each of three tables; each generation eight candidates of each line meet all three champions, and a candidate takes its line's place if it does 0.040 better against the three than its champion does on the same worlds, confirmed on fresh ones. The three change together, so each is always measured against the others as they stand. The trainer's numbers and worker threads moved to `tools/numbers.ts` and `tools/pool.ts`; the eleven new numbers are in the list both trainers change.
- **A road costs a third** (`ROAD_STEP` in `src/data/routes.ts`): a step along a road costs a third of a Movement point for every unit, whatever the land. One point of Movement goes three road hexes and is then spent.
- **The buildings beside Civ 1's** (compared, nothing changed). The same in both, with Civ 1's cost and upkeep in brackets where they differ: Barracks 40/1, Granary 60/1, Temple 40/1, Market hall 80/1 (Marketplace), Library 90/1 (80/1), University 160/3, Courthouse 40/1 (80/1), Waterworks 100/2 (Aqueduct 120/2), Exchange 120/2 (Bank 120/3), Stadium 120/3 for 4 content (Colosseum 100/4 for 3), Factory 140/3 (200/4), Fortress in four parts of 60/2 (City Walls 120/2). In the game and not in Civ 1: Academy, Theater, Workshop, Harbor. In Civ 1 and not in the game: Palace (200/5), Cathedral (160/3, 4 content), Power Plant (160/4), Hydro Plant (240/4), Nuclear Plant (160/2), Manufacturing Plant (320/6), Mass Transit, Recycling Center and SDI Defense (the last three answer pollution and nuclear weapons, which the game does not have).
- **Calls of mine, for the user to overturn:**
  - "The point in the tech tree" is the age of the newest discovery, so six shares; "cities being taken" is cities lost in the last 20 turns. The extra share goes to the military bot, which decides what it buys.
  - Colonies are on for every table (`colonies` 1); campaigns are off until a plan or the tournament turns them on.
  - Settlers go over the sea only when no place can be walked to, and a colony must be worth more to the city bot than the land still to improve.
  - A campaign goes only for a city of a nation it is at war with that its army can march to. The 40 turns, the six cities weighed and the score that chooses among them are fixed, not trained.
  - The bot reads whether the city it goes for has a Fortress: a player sees the walls on the map.
  - The league keeps the paired games of the trainer (two seats a side, each world twice) and has each candidate meet all three champions, its own line's too.
- **Checks.** 661 tests pass, none over a second (new: the share by age and by cities lost, a campaign's reckoning, gathering and marching, colonies found and founded by ship, three road hexes for a point of Movement). The types check. Both trainers and the plans tool ran end to end on tiny games. Two whole four-nation games among the eight plans played to turn 600.

**After 1.0: balance rounds for the game itself (built, not published; the live game's numbers are untouched).** Decision 162, set by the user on 8 December 2026.

- **The levers** (`src/data/tuning.ts`). A tool can set, for the games it plays and nowhere else: a multiplier for the Attack and for the Defense of the weapons of each of the six ages (weapons stay whole numbers); Food added to farmland, to grassland and to the sea; a multiplier for the cost of every discovery; a multiplier for the corruption each city too many brings. The tables read them as they load (`weapons.ts`, `land.ts`, `discoveries.ts`, `governments.ts`); in the game itself every one is at its plain value and changes nothing. A setting that is kept is written into the tables by hand afterwards, at the user's word.
- **What a game records** (`MatchRecord` in `tools/match.ts`). Attacks on a unit in a city and how many the attacker won, by the age the attacker was in; the mean citizens of a city of the nation the game went to (the winner, or at turn 600 the highest score) at turns 100 to 500; and whether that nation had no muskets yet (Gunpowder), muskets and no bombers, or bombers (Metal aircraft) when the game ended.
- **The balance round** (`tools/balance.ts`). The players stay as they are. Each generation the setting in force and six changed ones (one or two levers moved a step, half where the measures point and half by chance) play the same 28 four-nation worlds; the best changed one, if nearer the goals, plays 42 fresh worlds beside the setting in force and takes its place if it is nearer there too. How far a setting is from the goals: for each goal the root of its squared misses (a tenth outside the 20% to 40% band, 2.5 citizens off 10 at turn 500 or 1 over 4 at turn 100, 15 points off a share of endings each count 1), added up.
- **The league under a setting.** `tools/league.ts` plays every game under the setting named in its environment, and takes smaller numbers of games the same way.
- **Calls of mine, for the user to overturn:**
  - "An attack on a city succeeds" is one attack on a unit in a city that the attacker wins, not the city falling. The age is the attacker's.
  - Attack and Defense move by age, twelve numbers, not weapon by weapon: too few games for 47 weapons.
  - Food has three levers: farmland, grassland, the sea.
  - "Before muskets", "with bombers" go by what the nation the game goes to knows at the end; a game that reaches turn 600 counts by its highest score.
  - Corruption moves by one multiplier for all four governments.

**After 1.0: the game tuned by hand (built, not published).** Decision 163, asked by the user on 8 December 2026. Before any change the working tree was kept as the local tag `revert-point-1`.

- **How it was studied** (`tools/study.ts`, `tools/studied.ts`). `study.ts` plays whole four-nation games on worker threads and writes down every unit made (with its cost and age), every building and wonder, every fight (who, with what, in a city or not, behind how much Fortress, the chance and who won, the Production on each side), every city taken or razed, every discovery and when, and each nation every 25 turns (cities, citizens, Food, Production, Trade, science, corruption, what keeps its cities from growing). `studied.ts` reads that out: units by share of Production, fights by weapon with the Production each destroyed against what it lost, attacks on cities by age, discoveries by how often and when, nations by turn, where the game's top nation stood at turns 100 to 400, buildings and wonders. Three studies of 64 games each, on the same worlds before and after: the round-3 champion in all four seats; the champion against the old rivals (`players/day-6-final.json`); the eight plans.
- **What was wrong.** One defender, the pike, held every city from the second age to the fifth, so the musket defended worse than what it replaced and the bow and spear were never worth making; late attackers outgrew every defender (a rocket launcher 66 against a machine gun's 16), so cities fell easily once tanks and guns came. Four discoveries brought nothing of their own (Herding, Navigation, Physics, Computers) and a few more only led on. A University paid back too little to be built (92 in 96 games). The widest third of the nations made 2.4 to 2.5 times the science of the narrowest. The nation that led at turn 300 won 71% to 86% of games. Cities stayed near 5 citizens to the end, and no game ended with bombers.
- **What changed.** Weapons (Attack, Defense, cost; old in brackets): spear D 3 (2); bow A 3 (2), cost 10 (8); sword A 4 (3), cost 14 (12); pike A 1 (2), cost 14 (16); crossbow A 6 (4), D 2 (3); musket A 4 (6), D 9 (4); rifle A 8 (10), D 12 (8); machine gun D 20 (16); assault rifle A 16 (21), D 28 (16); chariot cost 14 (18); horse and javelin A 2 (3), D 1 (2), cost 14 (18); lance A 5 (6); sabre and pistol A 7 (9); tank A 28 (36); modern tank A 36 (69), D 30 (38); trebuchet A 7 (9); cannon A 10 (12); field gun A 16 (24); howitzer A 24 (36); rocket launcher A 40 (66). Farmland gives 2 Food (1). A discovery costs 0.92 times the square of which it is (four thirds): 1, 4, 8, 92 for the tenth, 368 for the twentieth. A discovery costs less by half of the share of the nations met that already know it (`CATCH_UP_PERCENT` 50 in `discoveries.ts`, `discoveryCost` in `science.ts`): half when all of them do, a sixth when one of three does. Corruption: a chiefdom 4% (3%) past 4 cities, a kingdom 3% (2%) past 6, a republic 3% (1%) past 8, a democracy as it was. Herding, Navigation, Physics and Computers are gone (61 discoveries): Horse riding needs nothing, the wheel needs Horse riding, Rifling needs the standing army and Economics, Chemistry needs Medicine and Printing, the steam engine needs Economics and Engineering, Electricity needs the steam engine, Naval gunnery needs the compass and Cannon founding. A save that knows a discovery that is gone loses it, and one working toward it chooses again. The Barracks come with the feudal levy (Drill), the Royal Road with Trade (Engineering), the Merchants' Hall with Economics (Guilds), the Great Ironworks with Chemistry (Steel). Theater 60 and 1 a turn (80, 2), Stadium 100 and 2 (120, 3), University 120 and 2 (160, 3). The manual says farmland gives 2 more Food.
- **Second pass**, asked by the user. With the first changes the sword was the attacker of four ages and the crossbow a better pike, and Settlers eating 1 Food (tried) went against decision 109: the crossbow became an attacker only, the bow too, Settlers went back to 2 Food, the sabre lost a point, the machine gun and the assault rifle gained some, the chariot got cheaper, and the discovery cost came down from 1 to 0.92 to bring endings with bombers near two in five.
- **What it measured, before and after** (champion in all four seats / against the old rivals / the eight plans):
  - Attacks on a city's Defender won, by the attacker's age 2 to 6: 34, 44, 32, 40, 43% / 20, 30, 34, 41, 51% / 55, 34, 37, 39, 45%; now 35, 38, 35, 36, 41% / 29, 29, 29, 33, 43% / 41, 42, 37, 42, 45%. Counting every attack on a unit in a city, Settlers and attackers caught there too, it is 38 to 49% in the first study.
  - Citizens a city of the nation the game goes to, at turns 100 and 500: 1.7 and 5.4 / 1.7 and 5.0 / 1.9 and 4.9; now 2.0 and 8.5 / 2.1 and 8.6 / 2.3 and 8.8.
  - How the games end (before muskets, between, with bombers): 0, 100, 0% / 3, 95, 2% / 6, 94, 0%; now 2, 53, 45% / 0, 55, 45% / 0, 48, 52%.
  - The game's top nation already first by score at turn 300: 71% / 81% / 86%; now 63% / 54% / 83%.
  - Science of the widest third of nations against the narrowest at turn 250: 2.4 / 2.5 / 2.5 times; now 1.3 / 2.1 / 1.6 times. The narrow make about twice the science a city.
  - Settlers' share of all Production on units, first study: 30%, now 17%. The plans that top their game (25% would be even): horde 66 to 59%, airmen 59 to 38%, late-strikers 28 to 38%, besiegers 28 to 34%, builders 6 to 16%, raiders 9 to 9%, mariners 3 to 6%, settlers 0 to 0%.
  - Built in the first study, for each game: University 1 to 12, Theater 11 to 30, Stadium 0 to 9.
- **Left as it is, for the user or the next rounds.** No bot builds a Fortress (its trained worth is a flat 1). No nation learns the warships of the fifth and sixth ages: the champion has `learnSea` 0. The crossbow, the stirrup and light horse are learned by 6% to 10% of nations: the bots value a discovery by how much better a weapon it brings than their best, and the sword and the pike come first. Cities are still taken half the time from pikes and muskets left in them when tanks come: the bots do not rearm a city. Almost no game ends before muskets: that would take early conquests, which pulls against a losing nation's chance to come back. Mood keeps about 70% of the cities from growing after turn 200 (content limit 3, decision 131).
- **Calls of mine, for the user to overturn:**
  - The catch-up rule is new and mine, for the losing nation's chance to come back; at 0 it is gone.
  - Four discoveries removed rather than given something, and four buildings and wonders moved to the ones that brought nothing.
  - The cheaper Theater, Stadium and University, outside the levers of decision 162.
  - "An attack on a city" in the goal read as an attack on its Defender; the other count is given beside it.
  - All measured with the bots trained on the old numbers, on 64 games a study: a share is good to about 6 points either way.
- **Checks.** 665 tests pass, none over a second (new: the catch-up cost, a save that knows the discoveries that are gone). The types check; the site builds. The first study played again on the final code gives the numbers above. The manual and the Science window say what farmland gives and that known discoveries cost less.

**After 1.0: attacking made worth it, age by age (built, not published).** Decision 164, asked by the user on 8 December 2026, the same evening as the tuning above.

- **The yardstick.** For each weapon that attacks, a veteran attacker (an Attacker, or an Operator for a vehicle, ship or aircraft) against an elite Defender, fortified in a city on open land, carrying the best hand weapon of the attacker's age: its chance, and its trade, the Production it is likely to destroy over the Production it is likely to lose (1 is even). Then the same with a Fortress of two parts and of four. Before, every attack was a losing trade by this yardstick: 0.3 to 0.6 at best, half that against walls; the rocket launcher against an assault rifle won 45% and traded 0.52.
- **The trades now** (no walls / two parts of a Fortress), with the age's defender:
  - Age 1, against the spear (D 3): bow 0.34 / 0.21, chariot 0.38, horse and javelin 0.29. Weak: a Conscript club against Settlers in the open wins 55%.
  - Age 2, against the pike (D 4): sword 0.57 / 0.34, catapult 0.48 / 0.29.
  - Age 3, against the pike: crossbow 1.26 / 0.75, lance 1.03 / 0.62, trebuchet 1.25 / 1.25 (it breaks walls).
  - Age 4, against the musket (D 13), which stops the third age (crossbow 0.56, lance 0.46, trebuchet 0.56): sabre 0.77 / 0.46, cannon 0.74 / 0.74, frigate 0.80 / 0.48.
  - Age 5, against the machine gun (D 18): rifle 1.02 / 0.61, field gun 1.20 / 0.72, howitzer 1.19 / 1.19, destroyer 1.00, ironclad 1.31 / 0.78, battleship 1.76 / 1.05.
  - Age 6, against the assault rifle (D 20): armored car 1.51 / 0.91, assault rifle 1.20 / 0.72, tank 1.81 / 1.08, rocket launcher 1.80 / 1.08, modern tank 2.00 / 1.20, biplane 1.31, fighter 1.30, jet fighter 1.50, bomber 2.50, jet bomber 2.50, the aircraft the same against walls. With four parts the tanks and the rocket launcher trade about 0.8. A bomber against an anti-aircraft gun in a city trades about 1.1.
- **What changed** (old in brackets). Bow A 2 (3). Pike D 4 (6). Catapult A 5 (6). Crossbow A 11 (6). Lance A 12 (5), cost 30 (24). Trebuchet A 16 (7). Musket A 5 (4), D 13 (9). Sabre and pistol A 20 (7), D 4 (3). Cannon A 24 (10), D 2 (1). Frigate A 43 (6), D 12 (4). Rifle A 24 (8), D 14 (12). Machine gun A 8 (6), D 18 (20). Field gun A 41 (16), D 4 (3). Howitzer A 50 (24), D 4 (3). Transport D 16 (4). Ironclad A 72 (18), D 30 (14), cost 60 (80). Destroyer A 55 (15), D 20 (8). Battleship A 180 (45), D 40 (28), cost 120 (200). Assault rifle A 42 (16), D 20 (28). Armored car A 68 (12), D 12 (6). Tank A 122 (28), D 24 (16). Modern tank A 165 (36), D 30, cost 100 (120). Rocket launcher A 99 (40), D 8 (5). Anti-aircraft gun A 10 (6), D 20 (8), cost 60 (50). Submarine A 90 (30), D 8 (4). Aircraft carrier A 12 (3), D 40 (30). Biplane A 49 (9), D 20 (6). Fighter A 78 (21), D 40 (14). Bomber A 225 (45), D 25 (6). Jet fighter A 146 (36), D 45 (24). Jet bomber A 263 (66), D 35 (10), cost 130 (170). A Fortress is no help against an aircraft (`breaksWalls` in `battle.ts`; the manual says so). A discovery costs 0.8 times the square of which it is (0.92): 1, 3, 7, 13, 80 for the tenth, 320 for the twentieth.
- **Kept in hand.** No vehicle, ship or aircraft defends a city better than the hand Defender of its age, so the Defender stays the garrison. The Defense of the machines was set for that, not scaled with their Attack: tank against tank in the open is now 74% for the attacker, where it was 50%.
- **What it measured** (64 games each: the champion in all four seats / against the old rivals / the eight plans; in brackets the tuning above):
  - Attacks on a city's Defender won, by the attacker's age 2 to 6: 29, 58, 54, 41, 58% / 18, 52, 53, 53, 69% / 40, 64, 57, 50, 62%. The fourth age is high because the attackers of that age mostly meet spears left in cities: the bots seldom rearm a city.
  - The game is over at turn 452 / 396 / 456 (575 / 514 / 563); cities taken or razed a game 48 / 71 / 51 (24 / 57 / 30).
  - Endings before muskets, between, with bombers: 0, 58, 42% / 5, 63, 33% / 2, 64, 34%.
  - Citizens a city of the nation the game goes to, turn 500: 9.0 / 9.2 / 8.0.
  - The game's top nation already first at turn 300: 55% / 73% / 78% (63 / 54 / 83).
  - Science of the widest third against the narrowest at turn 250: 2.2 / 3.1 / 2.5 times (1.3 / 2.1 / 1.6): the conquerors are wide. The narrow still make the more science a city.
  - The plans that top their game: airmen 50%, horde 50%, besiegers 41%, late-strikers 34%, raiders 19%, builders 6%, mariners 0%, settlers 0%.
  - The bots rush the Stirrup (93% of nations, by turn 73 on average) and lances are 26% to 34% of what they spend on units. The crossbow, the better trade on foot, is learned by 3%: the bots value a discovery by a weapon's Attack and speed, not its cost.
- **Calls of mine, for the user to overturn:**
  - The yardstick (veteran against elite, fortified, in a city) and the trades read from the user's words: about 0.35 in the first age, 0.5 in the second, 1.25 in the third, 0.75 in the fourth with the musket stopping the third at about 0.55, 1.0 to 1.3 in the fifth (ships the most), and 1.5 to 2.5 in the sixth (bombers the most).
  - The late numbers are large (a bomber has Attack 225), so that a ship or aircraft, whose Operators add nothing to Attack, can win against the stack of an elite, fortified Defender.
  - The lance costs more than the crossbow because it is faster.
- **Checks.** 666 tests pass, none over a second (new: a Fortress is no help against any aircraft, and is against a tank). The types check; the site builds. Tests whose scenarios hung on the old numbers were rearmed to mean what they say.
- **Round 4 of training** under these rules, at the user's word ("Yes, start it"), 21:03 to 00:05 on 8 December 2026, 14 cores (`day-8/round-4/`, `day-8/round-4.log`; the champion also as `players/day-8-round-4.json`).
  - **The plans first** (432 games, every pair on 6 worlds): round 3's champion 0.81, airmen 0.72, horde 0.72, besiegers 0.63, late-strikers 0.44, raiders 0.41, builders 0.32, mariners 0.30, settlers 0.14. The three lines started from the first three.
  - **The training** (30,600 games, 13 generations, 8 changes of champion). All three lines gave up a standing garrison (`guards` 1 to 0: a city is held only while an enemy is near), each with one of the biggest gains of the round. Round 3's line also learned to value a better attack about twice as much (`learnAttack` 1.93), to go as far as democracy (`rule` 3), to keep twice the warships and to settle farther.
  - **The end:** the new champion against round 3's 0.91 over 100 games (90 with a winner); airmen's line 0.58 and horde's 0.57 against it.
  - **What the games now look like** (64 games, the champion in all four seats / against round 3's): the game is over at turn 255 / 199; endings before muskets, between, with bombers 31, 63, 6% / 50, 42, 8%; the sabre and pistol is 44% / 18% of what is spent on units, the lance 10% / 13%; most cities taken are empty or held by something other than a Defender (in the fourth age 27 of 395 attacks on a city met a Defender; of the cities that fell in the champion's own games, 84% fell without the taker winning a fight in a city that turn, and the cities attacked in the fourth age were held by sabres (234), lances (82) and Settlers (29) standing in them, and by 26 muskets); citizens a city of the nation the game goes to, turn 500: 11.1 / 10.3; the widest third make 3.1 times the narrowest's science at turn 250.
  - **So the rules of decision 164 do not yet do what the user asked.** Winning play leaves cities empty and takes the others' with sabres and lances, and the games end in the third and fourth ages; few reach bombers (the goal is about two in five), and the fourth age's defenders do not stop the mid-game attack, because nobody keeps them in a city. The bots play only to win, so this is for the rules to change (decision 162), and left to the user.

**After 1.0: a unit in a city is paid for in Production (built, not published).** Decision 165, set by the user on 9 December 2026, after round 4 showed the trained rivals leaving their cities empty.

- **The rule.** A military unit standing in a city of its nation costs that city 1 Production a turn (`GARRISON_UPKEEP` in `src/data/economy.ts`), taken off before it builds; it costs no money. A military unit outside its nation's cities costs 2 money a turn (`UNIT_UPKEEP`, 3 before), under every government: no unit is kept for nothing any more (`freeUnits` and `freeUnitsOf` are gone). The government's one nationwide number is its standing army, the units it holds outside its cities in peace (chiefdom 6, kingdom 8, republic 5, democracy 0); past it, citizens are unhappy as before. A city that cannot pay for the units in it loses one of them at the start of its nation's turn (the `unpaid` event); a nation that cannot pay its money loses its newest unit outside its cities, then a building. Settlers and transports cost neither, as before.
- **In the code.** `outputOf` gives a city's `units` (what its units cost it) and `unpaid`, and `production` is what is left for its build order. `stationedIn` lists a city's units; `upkeepOf` is the units outside the cities times 2. The city screen says what the units in it cost, and warns when it cannot pay; the top bar, the build note and the manual (Money; Happy and unhappy citizens; Government) say the rule; the turn news tells of a unit disbanded for want of Production.
- **The computer.** Both computer players (the bots and the old rivals) have one new step at the end of their turn (`src/engine/ai/crowding.ts`): in a city that cannot pay for its units, the units that are not Defenders and can still move step out to a hex beside it (not another city), the newest first. The bots charge money only for the units they mean for the field; the old rivals no longer count free units. Their trained numbers are as they were.
- **Calls of mine, for the user to overturn:** the unit a city loses is its newest; a city in disorder makes nothing and so pays for nothing, and loses a unit a turn until order is back; an aircraft and a Defender do not step out of a crowded city.
- **What it measured** (64 games each; the trained numbers of rounds 3 and 4 as they were, not trained for this rule; in brackets the same games before it):
  - The game is over at turn 332 / 502 / 295 (255 / 452 / 199), for round 4's champion in all four seats / round 3's in all four / the two against each other.
  - Endings before muskets, between, with bombers: 25, 19, 56% / 0, 31, 69% / 19, 45, 36% (31, 63, 6% / 0, 58, 42% / 50, 42, 8%).
  - Cities that fell without the taker winning a fight in a city that turn: 79% / 31% / 50% (84% / 26% / 46%). Round 4's table, trained to keep no garrison, still keeps none.
  - What a city has left to build with at turn 300, once its units are paid: 4.1 / 1.2 / 3.4 Production (it made 9.3 / 5.7 / 7.6 in all before). Round 3's table keeps about two units in every city and its cities build almost nothing in the middle of the game.
  - The modern tank is 58% / 29% / 50% of what is spent on units (11% / 5% / 15%): Production is short until the factories, and the units bought then are the last ones.
  - Citizens a city of the nation the game goes to, turn 500: 12.3 / 7.4 / 12.0 (11.1 / 9.0 / 10.3).
- **Unit prices against the first Civilization's.** The land is the first Civilization's terrain chart (`src/data/land.ts`), and a city works about as much of it (19 hexes against 21 squares). Measured against it, our units already cost what Civ 1's do, or a little more: taken together, our nearest unit to each of Civ 1's 26 costs 110% of it (1,546 against 1,400). Within 5 either way: Settlers, Phalanx (spear Defender 18), Legion, Cavalry, Catapult, Knights (lance Attacker 40), Musketeers (musket Defender 35), Sail, Bomber (120). Dearer: Riflemen (rifle Defender 45 against 30), Alpine Troops (rifle Ranger 65 against 50), Artillery (field gun 65 against 50), Mech. Inf. (assault rifle Defender 70 against 50), Frigate (55 against 40), Submarine (70 against 50), Fighter (80 against 60), Carrier (190 against 160). Cheaper: Chariot (24 against 30), Trireme (galley 30 against 40), Cruiser (destroyer 70 against 80), Battleship (130 against 160). Civ 1's prices are from memory but for the Musketeers' and the Riflemen's (30 each), which a search confirmed; the wiki that lists them could not be read. Nothing was changed: the user asked to be told what it would take.
- **Checks.** 668 tests pass, none over a second (new: a city that cannot pay builds nothing and loses its newest unit, and one in disorder pays for none; the computer's units step out of a city that cannot pay, a Defender stays). The types check; the site builds. Two weak spots of the old rivals, left as they are: their choice of government does not count the unrest of a standing army, and they can spend their savings arming guards and then lose field units for want of money the next turn.

**After 1.0: what dearer units would do (studied, not built).** Asked by the user on 9 December 2026: "I want you to do the analysis of making the production cost of units higher." Measured under decisions 164 to 167 with a study lever, `unitCost` and `settlersCost` in `src/data/tuning.ts` (1 in the game itself, which they do not change), 64 games for each price: round 4's champion against round 3's ("rivals"), and the eight plans against each other ("plans"). The bots' numbers were trained on other rules, so the numbers show which way things go, not where they settle.

- **The fights are untouched.** Every price multiplied alike leaves every trade of decision 164 as it was: a trade is one price over another.
- **Where the Production goes** (the eight plans, all of it; at 1, 1.5, 2 and 3 times today's prices, Settlers as now): keeping the units in the cities 49, 40, 33, 25%; new units 30, 33, 35, 38%; buildings 9, 12, 14, 17%; left unspent 1, 4, 8, 12%. A nation that never took a city put 55% of its Production into keeping its units at today's prices, 18% into new ones and 4% into buildings; at twice the price, 42, 30 and 8%.
- **No city runs out of buildings.** In none of these games did a city have every building its nation knew, at any price. The computer stops putting up buildings when it cannot pay their keep in money (`civicOrder` skips a building whose upkeep is more than the money to spare), and its Production goes into units.
- **The game.** Over at turn 210, 224, 276, 304 (rivals) and 423, 521, 558, 585 (plans). Endings before muskets 56, 55, 27, 19% and 11, 3, 0, 0%; with bombers 19, 27, 25, 33% and 33, 50, 78, 89%. Science a city of the narrowest third at turn 250 (rivals): 6.9, 7.2, 8.7, 9.6. The plans that top their game: builders 13, 9, 9, 28%; horde 66, 53, 47, 31%; airmen 38, 41, 41, 53%.
- **Settlers at twice the price too** (units at twice): expansion slows most for the small: the narrowest third of the plans have 3.4 cities and make 4.7 science at turn 250, against 5.5 cities and 14.9 with Settlers as now.

**After 1.0: Settlers are lost with their city (fixed, not published).** Reported by the user on 9 December 2026: "there's some sort of issue where if a city makes a settler and then the city dies, the settler doesn't also die. The settlers should die because they no longer have the food to support them." Settlers ate from the city that built them only while their nation held it: once it was taken or razed, nothing fed them and nothing took them. Now, at the start of its nation's turn, Settlers whose city is no longer the nation's are lost (`startSide` in `src/engine/city/turn.ts`, the `homeless` event; the turn news says which city, and the manual says so). The Settlers a nation starts with, whom no city feeds, are not touched. A test covers a city taken, a city razed and a city held.

**After 1.0: units paid for by their home city, at twice the price (decision 168; built, not published).** Every soldier type and weapon costs twice its Production (a musket Attacker 70, a tank Operator 180); Settlers stay at 30. Units cost no money: each costs the city that built it 1 Production a turn wherever it is (`UNIT_SUPPORT` in `src/data/economy.ts`, `supportedBy` and the city's `units` and `unpaid` in `src/engine/city/city.ts`), Settlers too, with their 2 Food. A city that cannot pay disbands the newest unit it built; a unit whose home is taken or razed is lost at the start of its nation's turn (the `homeless` event); a unit in another city of its nation can make it its home (`rehome` in `src/engine/city/build.ts`, the button under its card, Shift+H). Money goes only to buildings: no unit deserts, and a nation that cannot pay loses a building. The free half of the standing army (decision 167) is gone; the standing army and its unrest are as they were. Re-arming costs twice as much, as the weapons do. Both computer players order a unit only in a city that would still make something once it paid for it (a Defender for a city short of them all the same), give a unit whose home cannot pay a home that can when it stands in one, and no longer let units go for money (`src/engine/ai/support.ts` takes the place of `crowding.ts`). The top bar, the city screen, the unit card, the turn news, the keys and the manual say so. Checks: 668 tests; the build.

- **Studied** (64 games each, round 4's champion against round 3's and the eight plans, the bots' numbers trained under the old rules; prices as a multiple of the new ones). Game over at turn 192, 256, 262, 301 and 334 for the champions at 0.5, 0.75, 0.85, 1 and 1.5 (210 before decision 165, 276 at these prices under decision 167). Endings before muskets / muskets to bombers / with bombers: 64/20/16, 41/39/20, 36/42/22, 16/61/23 and 19/38/44%; the plans 9/81/9, 6/45/48, -, 2/34/64 and 0/20/80%. Musket-to-machine-gun weapons with a quarter more Defense moved the champions at 1 to 20/52/28 and at 0.85 to 39/38/23. The champions' top nation has 2.6 citizens a city at turn 100 and 10.0 at turn 500.
- **Where the Production goes** (the champions, at 1): a nation that never took a city puts 36% of it into paying for its units, 30% into new military units, 14% into Settlers, 4% into buildings, 7% into wonders, and leaves 8%; one that took cities 30, 36, 5, 17, 2 and 10%. Buildings are held back by money, not Production, in the middle of the game: Trade a city (after corruption) is 1.6, 3.0, 6.9, 9.7, 15.0 and 22.1 at turns 100, 200, 300, 400, 500 and 575, tax 0.5, 1.4, 3.2, 5.3, 10.2 and 16.8, and the buildings cost 0.1, 0.5, 1.9, 4.0, 8.9 and 14.8; corruption takes 28% of the Trade at turn 200, and a road that adds Trade is on 0, 21, 44, 55, 58 and 53% of the worked hexes (a railroad adds Production only).
- **Units lost at the start of a turn** (a game, at 1): the champions 19.8 for want of Production (3.6% of what they put into units), 4.6 with their home and 10.9 Settlers for want of Food; the plans 92.7 (13.2%), 8.3 and 41.4. None in a city in disorder: they are lost in small cities (3 citizens on average) that make 1.6 Production after corruption has taken 1.5, and pay for 2.7 units, Settlers among them; the unit lost is outside the city 86% of the time.

**After 1.0: railroads as in Civ 1 (decision 169; built, not published).** `yieldOf` in `src/engine/city/city.ts` gives a hex with a railroad half as much Food, Production and Trade again, each rounded down (`RAIL_PERCENT` in `src/data/land.ts`); auto Settlers (`autoBuild` in `src/engine/units/settlers.ts`) lay one wherever it adds anything. The manual, the railroad's notes and a test say so; a test has auto Settlers lay one on farmland and on grassland and none on bare hills. Checks: 669 tests; the build. Measured on the champions' 64 games (against the same games before it): railroads on 42, 68 and 74% of the worked hexes at turns 400, 500 and 575 (11, 22 and 27%); the top nation's cities 8.1 and 11.8 citizens at turns 400 and 500 (7.4 and 10.0); Trade a city 9.6 and 15.4 at turns 400 and 500 (9.7 and 15.0), since half again of the 1 Trade a road brings rounds down to nothing; game over at turn 294 (301); endings 16/58/27% (16/61/23). The railroad came with the fifth age, so it did nothing for the Trade of turns 100 to 300; decision 170 brings it a step earlier.

**After 1.0: railroads in the fourth age, and gold in hills (decision 170; built, not published).** The railroad (`src/data/discoveries.ts`) is a fourth-age discovery after Economics and Engineering. Gold (`GOLD` in `src/data/land.ts`) is marked on a hill with `SPECIAL_GOLD` beside `SPECIAL_RESOURCE` (`src/engine/map/types.ts`; `specialOf` says what a hex holds, `improvedAs` that gold is farmed and mined as in mountains); the generator rolls one hill in 5 that holds nothing and has nothing within two hexes, with rolls of its own (`hillGold`), so the rest of every world is as it was: 5.7 gold in hills and 1.8 in mountains on a small world, 10.1 and 6.7 on a standard one (12 worlds of each). Saves keep their version: the world is made again from its seed, so an old game finds gold on some of its hills. Tests: gold's yields in hills and mountains, with a mine and a railroad; no farmland on it and a fort still; the improvement rules over a world; the specials over six worlds; the two reference worlds retaken; the map picture. Checks: 670 tests; the build. Our Trade against Civ 1's: a road gives 1 on grassland, plains and desert, a river 1 more, the sea 2; a republic adds 1 to every hex that gives any, and a democracy 1 more again to a hex that gives 3 or more. So a road on open land gives 1 under a chiefdom or kingdom and 2 under a republic or democracy, and a road beside a river 2, 3 and 4: as the user remembered Civ 1, and no change was made. Measured on the champions' 64 games (the railroad in the fifth age; in the fourth without gold in hills; with both): Trade a city at turns 300, 400 and 500 of 6.7, 9.6, 15.4; 7.2, 11.0, 18.4; and 8.2, 12.8, 20.0. Railroads on 7, 42 and 68% of the worked hexes at turns 300 to 500 before, 23, 58 and 73% after. The top nation's cities 5.6, 8.1, 11.8 citizens at turns 300, 400, 500 before; 6.1, 9.5, 13.6 after (the goal is about 10 at turn 500). Endings 16/58/27% before; 16/59/25% with the railroad alone; 22/48/30% with both (gold changes the worlds, so part of that is chance). Game over at turn 294, 299 and 295.

**After 1.0: science by strategy, We Love the President's Day, a faster engine and drift training (decision 171; built, not published).** Rules: `setRates` (`src/engine/city/build.ts`) takes any rates in steps of ten that make a hundred, and `mostRate` is gone from the governments, the bots, the old rivals and the top bar; `UNIVERSITY_PERCENT` and `EXCHANGE_PERCENT` (`src/data/buildings.ts`) are 100; `SCIENTIST_YIELD` (`src/data/economy.ts`) is 3; a government's `celebrates` says whether its cities celebrate, `Mood.celebrating` (`src/engine/city/city.ts`) whether one does (`CELEBRATE_FROM` citizens or more, no unhappy citizen, happy at least as many as content and those off the land), and `fed` (`src/engine/city/turn.ts`) grows such a city by a citizen a turn while it has Food to spare, with the event `celebrated` for the news; the city screen and the manual say so. The bots' table has `government.celebrate`, the Luxury under such a government, trained like the rest. Tests: no rate limit under any government; the University, the Exchange and the scientist; the celebration under each government, at 2 citizens, without Luxury, and its growth at the start of a turn. Speed: what a city's output needs of the units (`unitIndex` in `src/engine/city/city.ts`) and the units on each hex (`unitsByHex` in `src/engine/game/game.ts`, used by `unitsAt`, `canAttack`, `targetsOf`, `inPlay` and the military bot) are worked out once for each list of units instead of by a look through every unit for every city and every unit: 12 fixed games to turn 600 or a winner gave the same winners, turns, cities and scores to the digit, in 13.6 s where they took 21.8 s. The late game is what costs: a turn took 0.5 ms before turn 100 and 38 ms at turns 500 to 599, with 400 units on the map. Training: `node tools/league.ts drift` (see the top of `tools/league.ts`) moves every number of each line's champion a little every generation, toward the side of a pushed pair that did better, instead of trying one to three numbers at a time; in the last round of the old kind (day 8, round 4) each of the 60 numbers was tried about five times in 167 minutes, and 8 of 39 confirmations passed. Measured before training, today's champions under these rules (64 games): the nation ahead on score at turn 150 won 64% of the games that went on and had a winner; science of the most against the least in a game 1.8 to 2.4 times, a citizen's science from 0.59 to 3.26 at turn 400 (10th to 90th percentile); in the last 50 turns of the games past turn 400, 73% of the attacks were made with weapons of the sixth age and 6% of the fifth. Faster again on 9 December, with the same games to the digit: a city's output is kept while nothing it is worked out from has changed (`outputOf` in `src/engine/city/city.ts`: the city, the land it works, the rates, the government, the wonders, the relations and what `unitsFor` counts of the units), and so is a nation's choice of a discovery (`researchFor` in `src/engine/bots/government.ts`). The 12 fixed games took 6.6 s where they took 13.4 s that morning; 30 games of every kind 16.4 s (23.9 s); 240 training games 16 s (25 s). A 64-game study now takes about 15 seconds on 14 cores.

**After 1.0: Farmland adds 1 Food (12 December 2026).** The user: "One major change to the game. Irrigation should add 1 food, not 2." (Farmland is this game's irrigation.) It was 2 since decision 163. A city's own hex, worked as Farmland where the land takes it, gives 1 Food less with it. The manual and the Encyclopedia read the number from the rule (`FARM_FOOD`, `src/data/land.ts`). What follows from it with the rule that a chiefdom and a kingdom work their land poorly (a hex that gives 3 or more of a thing gives 1 less): Farmland on grassland brings them nothing (3 Food, cut to the 2 of bare grassland), as under Civ 1's despotism; on plains, desert and hills it brings its 1, and a republic and a democracy get it everywhere. Settlers on Auto and a city on Auto still go by what the land gives before the cut, so they still lay and work that Farmland. Eighteen tests were brought to the new numbers; two had their set-up moved to keep their point (a store one higher at the start; fish on a sea hex so that a kingdom city still has Food to spare). Not measured: what it does to the size of cities, the length of a game and the coded rivals, whose tables were trained with 2.

**After 1.0: Your units, and a unit's record (12 December 2026).** The user: "In the encyclopedia tab, I want to add a thing called units, and it shows you the count of how many of each unit you have, as well as what their training level is. Also, special ops units should be marked as special ops in that count, and special ops units should be marked as special ops in the training page count for the, for training soldiers." And: "when a unit is on the map and I click it, I want to be able to see the time it was made, so what turn it was made, and then I want to see how many kills it has." Asked where the count goes and how it is broken down (the encyclopedia had a Units page already, the soldier types and weapons), the user chose a new first tab, Your units, and a row for each soldier with each weapon.
- **Your units** (`src/ui/YourUnits.tsx`, `rosterOf`): the encyclopedia opens on it. A row for each kind of soldier with each weapon the nation has, in the order of the soldiers' list and then the weapons', with the total and a column for each training level; a last row sums them. Units aboard a support plane are counted. Soldiers who carry no weapon have a total and no levels. Special Ops are counted in a column of their own, apart from the Elite, in the accent colour; the column is there only once the nation has one, since the game says nothing of that level before (decision 152). The Training window already counted them apart ("1 Elite, 1 Special Ops"): a test now holds it to that.
- **A unit's record** (`Unit.made`, `Unit.kills`; `recordLine` in `UnitCards.tsx`): the card of a unit of the player's says "Made on turn 42 · 3 kills". The turn is the one the city finished it, as the top bar counts turns; the units a nation starts with are made on turn 1. A kill is a unit it destroyed, attacking or defending, and a stack that falls counts unit by unit (`afterWin`); bombs that fall on a city are a win to the aircraft and no kill. Settlers and caravans say only their turn. Another nation's units say neither. A unit of a game saved before this has no turn kept. Its kills start from the units it has beaten where the game kept that count, which it did for Operators only (`killsOf`; the user, the same day: "all my operators are showing 0 kills, even if they have a ton of kills"), less any since they became Special Ops, when that count stopped; other units of such a game count from now. For Operators the kills are the count that leads to Special Ops, which decision 152 kept out of sight: it is in sight now, by this request; the turns of training that count toward it are still not shown.

**After 1.0: the Dominant Superpower at 85 in 100 (12 December 2026).** The user: "reduce the win cap to 85% of citizens". `SUPERPOWER_SHARE` (`src/data/economy.ts`) is 0.85, was 0.95 since decision 128: a nation wins the moment its cities hold 85 in 100 of all the citizens in the world. Nothing else of the rule changes: free cities count in the world's, and nobody is the Dominant Superpower while a nation in play has yet to found its first city. The manual, the Nations window and the card at the end of a game read the number from the rule. A game in progress in which a nation already holds 85 in 100 ends the next time the game looks. Every rival and neural net measurement before this was made at 95 in 100.

**After 1.0: weaker percent wonders, and a wonder waits for a rival (12 December 2026).** The user: "lets debuff the wonders"; asked which and how: "The percent wonders only", "one third the effect"; and then: "also lets make it where you can only develop a wonder once a rival civ has gotten the tech for it too. That way the wonders don't act as a runaway where players ahead get more ahead".

- **A third of the effect** (`src/data/wonders.ts`), to the nearest whole percent: the House of Scholars +17% science (was 50), the Merchants' Hall +17% tax and Luxury (was 50), the Great Ironworks +8% Production (was 25), the Research Institute +33% science (was 100). Costs and the other fourteen wonders are as they were. The percent is added to the percent of the city's buildings before rounding down, as before, so +8% shows in a city only from 13 Production on its own.
- **A wonder waits for a rival** (`rivalKnows` in `src/engine/science/science.ts`; `orderBar` in `src/engine/city/build.ts`). A city can be set to build a wonder only when its nation knows the wonder's discovery and some other nation knows it too; until then the city screen says "Cannot: no other nation has discovered it yet" and the Government window "waits for another nation to discover" it. A nation out of the game still counts, so a wonder that was open never closes again. The rule is the same for the player and the rivals, which all ask `orderBar`. It tells a nation one thing about the others it did not learn before: that somebody else has that discovery.
- **Older saved games.** A city already at work on a wonder that no other nation knows keeps its order and its store and finishes only once another nation knows the discovery (`startSide` in `src/engine/city/turn.ts`).
- **Said in the game:** the manual (Governments and wonders), the Encyclopedia's Wonders page and the Government window; the wonders' own lines read the new numbers from the table.
- **Checked.** Tests in `tests/peace.test.ts`: the four numbers in a city of five on the sea (11 science to 12 and 14, 11 tax to 12) and one of six in forest (13 Production to 14); a wonder barred until the other nation knows its discovery; a wonder begun in an older game waiting with its store.

**After 1.0: a city left in disorder revolts (12 December 2026).** The user: "if a city revolts for 3 turns it succeeds, and joins with a nation you are at war with. make sure that the rival players do not let their cities revolt"; asked which nation when there are several: "a random enemy, and all your units sin that city or made by that city switch too"; at war with nobody: "Nothing more"; the units: "They go over with the city, as well as any troops the city has. (the troops with home set to the city)".

- **The rule** (`src/engine/city/revolt.ts`; `REVOLT_TURNS` = 3 in `src/data/economy.ts`; `Town.riots`). The start of a nation's turn (`startSide`, before its cities make anything) counts, for each city of its found in disorder, one more turn; a city found in order counts from nothing again. On the third in a row the city goes over (`goOver`) to one of the nations in play that its nation is at war with, drawn from the game's own dice. At war with nobody, it stays, still counting, and goes over at the first turn that finds it in disorder with a war on.
- **What goes with it.** Every unit of the old nation standing in the city, and every unit whose home the city is, wherever it stands (a plane takes whoever is aboard): each is the new nation's, with the city as its home. The game cannot hold two nations at war on one hex, so a unit that goes over while standing with units that stay behind, or in another city, is set down in the revolted city; a ship comes only if the city is a port, and is lost otherwise; soldiers left at sea without a ship of their own are lost, as when a ship sinks. An aircraft in the air stays where it is.
- **The city** comes to its new holder as a city taken does (its order and its store are gone), but loses no citizen; it is put on auto, so it is in order at once, and its new holder sees the land round it.
- **Who can lose a city this way.** A city on auto keeps enough citizens entertaining that it is never in disorder (`autoWith`), so only a city whose citizens were placed by hand can revolt.
- **The rivals** (`allOnAuto` in `src/engine/city/build.ts`, called first thing in `playSide`). A rival puts every city of its own on auto at the start of each of its turns. Its own cities always were; the one that was not is a city it took from a player who had placed its citizens by hand. Such a city can be found in disorder once, at the start of the rival's next turn, and never three times.
- **Told to the player:** a message each turn a city is found in disorder, with the count and what follows; a message and the lost-city sound when it goes; the city screen's note on disorder; the manual (Happy and unhappy citizens).
- **Checked.** `tests/revolt.test.ts`: the count of 1, 2 and the hand-over on 3; no hand-over at peace, and one when war comes; the count gone when order is back; the units that go and where they end up; a rival's hand-placed city on auto and in order after `allOnAuto` and after its whole turn. Six whole games of four level 5 rivals (8,965 starts of a turn): no city found in disorder, none revolted.

**After 1.0: a long age before the jets, Entrenchment, the Air defense, walls against bombers (12 December 2026).** The user: "the gap between modern tank and jet plane is far too short. the best era of warfare is pre modern bomber but with support aircraft, boats, and normal bomber. give some options to create a gap that is much much larger"; offered ways: "Modern fighter discovered before modern bomber, both very expensive discoveries. A top civ can produce 1000 science per turn and we want at least 50 turns between tanks and bomber. We should also add in a few other discoveries like "entrenchment" allowing a level of defense far past fortification (but not allowed in cities), and we should make a modern air defence unit discovery as well"; on the prices: "you pick but it is going to be a lot." Shown the first build (a Radar discovery bringing a Missile battery): "call the missile battery "air defense". The stats are good. Get rid of the rocket launcher. Make city walls protect against bomber."; asked what becomes of Rocketry, which brought only the launcher: "Keep it and move Air defense there"; asked which aircraft the walls stop: "Bomber and Modern bomber"; and: "lets increase the cost of bomber attacks by a factor of two on the bomber and a factor of 4 on the modern bomber."

- **The tree** (`src/data/discoveries.ts`): 63 discoveries, two new, both in the last age. *Entrenchment* needs Combined arms and High explosives. *Rocketry* now needs Combined arms and Electronics (it needed All-metal aircraft and High explosives) and brings the Air defense. *The jet engine* needs All-metal aircraft and Rocketry as before, and brings the Modern fighter only. *Heavy jets* needs the jet engine and brings the Modern bomber. So both jets come after the Modern tank (Combined arms), and the fighter before the bomber.
- **The prices** (`OWN_PRICES`; the first discoveries that do not cost what their age does): Entrenchment 6,000, Rocketry 8,000, the jet engine 20,000, Heavy jets 24,000, where the rest of the last age cost 2,600 each. From Combined arms to Heavy jets a nation must pay for Rocketry, the jet engine and Heavy jets: 52,000 science, 52 turns at the 1,000 a turn the user gave for a top nation, and 58 with Entrenchment. The whole tree costs 114,250 (it was 61,450). The catch-up rule still halves a price for a nation whose every acquaintance knows the discovery.
- **Entrenchment** (`isEntrenched` and `bonusesFor` in `src/engine/units/battle.ts`; `ENTRENCHED_PERCENT` = 150 in `src/data/terrain.ts`). No new order: a land unit that is fortified (it has stood a whole turn) on a hex with no city, of a nation that knows Entrenchment, defends at +150% in place of the +50% of a fortified unit. In a city it is fortified as before. It adds to the land's and a fort's bonus as fortifying does, and counts against every attacker, a howitzer and an aircraft too. The same for every nation: the rivals' units fortify as they did.
- **The Air defense** (`src/data/weapons.ts`, weapon 39, key `air-defense`; it uses the surface-to-air missile picture the art already had). Comes with Rocketry. Attack 25, Defense 40, Movement 3, cost 200, against the anti-aircraft gun's 10, 20, 3 and 120: twice the gun for five thirds of its cost. Like the gun (`FLAK`, `isFlak`) its Attack and Defense are tripled against an aircraft, it shoots down the aircraft it beats, and it can attack one in the air. Held by Defenders it meets a Modern bomber's 120 at 180 (the gun at 90) and a Bomber's 60 at 180.
- **The Rocket launcher is no longer made** (its discovery is `GONE_WEAPON`, as the biplane's): it keeps its place in the table so that saves keep their numbers, and no list offers it.
- **City walls stop the bombers** (`breaksWalls`): each part of a Fortress counts in full against a Bomber and a Modern bomber, in an attack on the city and in a bombing of it, as against a tank: +200% with all four parts. A fighter still comes over the walls, and a trebuchet, a cannon and a howitzer still break them.
- **What the bombers' attacks cost** (`AIRCRAFT_REFUEL`): refuelling a Bomber costs 320 money (it was 160) for its 3 attacks, and a Modern bomber 800 (it was 200) for its 4. The fighters' prices are as they were.
- **The rivals** build the best of the gun and the Air defense they know where they built the gun (`bestFlak`; `craftOrder` in `src/engine/bots/fleet.ts`, `antiAircraftOrder` in `src/engine/ai/air.ts`), and count neither as a weapon for the field (`forLand`).
- **Older saved games** (`loadGame`; a save now carries `tree: 2`): in a save without that mark a nation that knew the jet engine keeps what it could build, so it is given Heavy jets. A nation at work on a discovery that now needs something it does not know chooses again. A Rocket launcher in a save is a howitzer.
- **Told to the player:** the unit card says Entrenched or Entrenching with its +150%; a fight's list of bonuses says Entrenched, and Fortress against a bomber; the Science window, the Encyclopedia and the manual give the four prices and the rules.
- **Checked.** `tests/jets.test.ts` (the road and its 52,000; an old save; +150% in the open and +50% in a city; the Air defense's numbers, its tripling, shooting down and attacking in the air; `bestFlak`), the Fortress against fighters, bombers and a tank and the counts in `tests/economy.test.ts`, the refuel prices and counts in `tests/air.test.ts`, and `tests/units.test.ts`. Whole games of four level 5 rivals ran to the end. Not measured: how the level 5 rival does against itself after this.

**After 1.0: the level 3 and level 5 rivals march a few at a time and build the Waterworks (12 December 2026).** The user, on 11 December, with a picture of two stacks of seven and eight rival units in the open beside the user's bomber and tank: "They put them right next to my bomber. I'm going to destroy them."; and of rival cities standing at 10: "Are the enemies having trouble building waterworks? They might need to dedicate resources specifically to waterworks when they hit level 10." On 12 December: "implement the rival armies in stacks update, the ten citizens update, and publish"; asked which rivals get them: "Levels 3 and 5".

- **Stacks, measured first** (192 games of four nations, each level against itself). At level 5 an attack that is won takes 59.9 more units a game with the defender, 36% of all the units lost to attacks; 4.3 stacks of five or more are destroyed a game. At level 3, 32.9 units, 32%, and 2.4. An army that has gathered sets out together, and `advance` (`src/engine/bots/military.ts`) lets a unit stop only on a hex nearer what it makes for: from one hex that is two or three hexes, so twenty units go on in stacks of seven. The table's `spread` does not thin them: with every nearer hex already held, its cost changes nothing.
- **The stack number** (`military.stackMost` in `src/engine/bots/table.ts`; `tools/numbers.ts`, 0 to 8, whole). The most of its units a nation lets stop on one hex in the open; a unit with no other hex to step to waits where it is. At 0, as many as come.
- **Waterworks, measured first** (192 games a level). The level 5 rival: of 14.2 cities a nation 2.3 stood at 10 with no Waterworks at turn 250, 3.1 of 14.8 at turn 300, 2.0 of 15.2 at turn 400, every such nation knowing the discovery and with money in hand. `buildingGain` (`src/engine/bots/cities.ts`) reckons a Waterworks as the table's number for Food times the Food the city has left over, less its upkeep at the table's number for money; the level 5 table has Food at 0.395 and money at 1.956, so only a city with about 10 Food over orders one.
- **The Waterworks number** (`cities.waterworks`; `tools/numbers.ts`, 0 to 40). What a city at the limit gives a Waterworks on top of the Food it has left over. At 0 it goes by the Food alone. 77 trained numbers now.
- **Measured on 11 December** (200 games each, the level 5 rival against itself without the number, in a build where the rivals see only what a player sees, which is not published). The stack number at 1, 0.495; at 2, 0.537 (give or take 0.016); at 3, 0.494; at 4, 0.509; at 6, 0.510. At 2, units lost beside the defender fell from 37.4 a game to 25.4 and stacks of five or more destroyed from 2.8 to 0.3. The Waterworks number at 5, 0.521 (0.015); at 10, 0.514; at 20, 0.509; at 40, 0.495: it wins no more and no fewer games. At 5, cities stuck at 10 at turn 400 fell from 1.8 a nation to 0.2, and citizens a nation at turn 400 rose from 251 to 278.
- **Installed** (`src/engine/bots/trained.ts`, by `tools/install-bots.ts`): the level 3 rival is `players/day-12-level-3.json` and the level 5 rival `players/day-12-level-5.json`, each the table it was (`day-8-round-4`, `day-10-round-2`) with the stack number at 2 and the Waterworks number at 5. The level 1 rival is as it was, so level 2 has the numbers in its level 3 nations and level 4 in all of its.
- **Checked.** `tests/bots-stacks.test.ts` and `tests/bots-waterworks.test.ts`, three tests each.

**After 1.0: the Tank defends at 30 for 110, the Modern tank defends at 50, the Bomber attacks at 45 (12 December 2026).** The user: "Lets update the defense of units a bit. Modern Tanks should have defense 50. Bombers should have attack of 45."; and then: "lets make tanks have a defense of 30 and cost 110 production". In `src/data/weapons.ts` the Tank's Defense is 30 (it was 24) and its cost 110 (it was 160), the Modern tank's Defense 50 (it was 30) and the Bomber's Attack 45 (it was 60); nothing else of the three changed. Beside their neighbours: the Armored car (Attack 68, Defense 12, Movement 6) costs 100, the Tank (122, 30, 4) 110, the Modern tank (165, 50, 4) 200, so for 10 more than an Armored car a nation has a Tank, and the car keeps only its Movement. The Fighter attacks at 40 once for 150, the Bomber at 45 three times for 250 and can bomb a city, the Modern bomber at 120. A Bomber against a Modern tank in the open with nothing added was 60 against 30 and is 45 against 50; against a Tank it was 60 against 24 and is 45 against 30. Checked: the aircraft's numbers in `tests/air.test.ts` and these numbers in `tests/units.test.ts`.

**After 1.0: the view glides, and the rivals' moves are shown one at a time (12 December 2026).** The user: "I want a slower pan to each of the enemys movements during their turn. It should happen first after the end turn button is clicked. It should center around their movements and show them at a pace that a human can understand. Also I want a pan to occur whenever the view moves, where the view quickly flies to the new position but not a hard cut. It should glide to the new position in 0.5 seconds for every view change."

- **Every change of the view is a glide of half a second** (`SLIDE_TIME` = 500 in `src/render/mapView.ts`; `glideTo`, `glideBy`). Going to the next unit, to a city with nothing to build, to a nation that speaks, to a bombed city, a click on the minimap, the arrow keys, and the view making room for a panel: none of them cuts. A glide asked for while another is under way goes on from where the view is; arrow keys pressed in a row add up. Only what the hand moves itself is as it was: a drag of the map and the scroll wheel.
- **A rival's move the player's units can see** (the stretch of its way in sight, as before; `handleEndTurn` in `src/ui/App.tsx`). The view first glides to the middle of the stretch, unless that is already well in view (no nearer an edge than a fifth of the way across), with the unit still standing where it was. Then the unit walks it and stands a moment where it stopped before the next move is shown. This is the first thing after End turn: the news of the new turn, the city screens and the next unit come when the last move has been shown, as before.
- **The pace.** First built at 320 milliseconds a hex and 350 standing; the user the same day: "the moves should be significantly quicker. A late game 50 move turn should take about 10 seconds to 15 seconds."; then a share of 8 seconds, 120 to 300 milliseconds a move; and then: "the moves happen way too slow. How about a 10th of a second for each move." Now every move takes a tenth of a second, however long its stretch: the unit walks for 70 milliseconds (`RIVAL_WALK_TIME`) and stands for 30 (`RIVAL_STAND_TIME`). The view's glides of half a second come on top, for a move that is not already well in view.
- **A city changes hands when the unit has walked in** (the user: "when they make a move to take a city the city changes color before their unit enters it"). The move was made on the map first and the walk shown after it. Now the unit is seen to walk and the move is made on arriving (`walk` in `handleEndTurn`), for a city of the player's and for any other city in sight.
- **Centring, put right the same day** (the user: "you broke centering with this update"). Going to a unit started a glide to put it in the middle, and the step that keeps the selected hex on screen (`reveal`), run a moment later from where the view then was, replaced it with a glide that only brought the hex to the edge. `focus`, `panTo` and `reveal` now reckon from where a glide under way will come to rest (`rest`, `from`), so the second step finds the hex will be in view and leaves the glide alone; a `panTo` to a hex that will be well in view waits for the glide to arrive.
- **Skip moves.** While the rivals' moves are shown the End turn button reads "Skip moves" and its key does the same: the moves still to come are made at once. An attack on the player, and a city of the player's that falls, are still shown.
- **Not changed:** what is shown. A move no unit or city of the player's sees is not shown, and a fight between two rivals is not played.

**After 1.0: the level 5 rival builds Libraries and Universities (12 December 2026).** The user: "the rivals need to be able to develop science faster. How can we make that happen? I was able to sit on an island with 6 cities against level 5 rivals, and I still developed top tech after 350 turns and then beat all the rivals."; shown the measurements and the choices: "Yes, install 0.5".

- **Measured first** (96 games of four level 5 rivals on small worlds, the published game). A rival holds 12.9 cities of 3.3 citizens at turn 200, 14.9 of 6.6 at turn 300 and 16.5 of 11.4 at turn 400; it makes 21 science a turn at turn 200 (the median), 108 at 300, 164 at 350 and 245 at 400, and knows 16, 30, 37 and 46 of the 63 discoveries. Its rate is not the cause: it puts 70 in 100 of its Trade to science in every age. Two things are. Its cities are small until about turn 250, about 2 science each. And it builds next to no Libraries or Universities: 0.01 Libraries a city at turn 300, 0.12 at turn 400. `buildingGain` (`src/engine/bots/cities.ts`) reckons a Library as the table's number for science times half the city's science, less its upkeep at the table's number for money; training by winning left science at 0.183 and money at 1.956, so the upkeep outweighs it in all but the largest cities.
- **The science number tried** (`cities.science`; 200 games each against the level 5 rival as it was, four nations, and 48 games each for the science). At 0.5 the score is 0.506 (73 won, 69 lost, 58 with no winner), with 472 science a turn at turn 400, 53 discoveries, 0.70 Libraries and 0.66 Universities a city; at turn 350, 266 science against 161. At 1, 0.469; at 2, 0.430; at 4, 0.272: the more it is worth, the more is spent on buildings and the fewer games are won. Nothing changes before turn 300 at 0.5 (123 science against 112), so it does not by itself answer a player who out-researches the rivals from a few large cities early: that is the small cities, which is not changed here.
- **Installed** (`src/engine/bots/trained.ts`, by `tools/install-bots.ts`): the level 5 rival is `players/day-12-level-5-science.json`, the table it was (`players/day-12-level-5.json`) with science at 0.5. So level 4 has it in all of its nations. The level 3 rival is not changed: its number for science is 1.268 already and its money 1, and what holds it back is the size of its cities (3.7 citizens a city at turn 300, 35 science a turn; 0.36 Libraries a city at turn 400). The level 1 rival is not changed.
- **Checked.** Six nations on standard worlds, 48 games against the level 5 rival as it was: 7 won, 7 lost, 34 with no winner, 0.488. The installed game measured again over 48 games gives the same science as the trial.
- **Governments and the four kinds of rival, measured the same day and left as they are** (the user: "the rivals should switch to new forms of govornment when they can. there are a few types of rival, but the "fortress builder" type seems to be the best by a lot in the late game."; then "leave everything as is"). 96 games a level: the level 5 rivals are 80 in 100 a Democracy at turn 300 and 99 in 100 at turn 400, the level 3 rivals 75 in 100 at turn 400; a rival knowing a higher government than it holds is rare (2 of 124 at turn 300 at level 5). The level 1 rival goes no higher than a Kingdom, by its table. The kind of a nation (Fortress-builder, Aggressor, Trader, Technologist) belonged to the old rivals: what a trained rival builds, guards, researches and attacks goes by the table of its level alone (`playBots`), and the kind is still read only in `src/engine/ai/diplomacyAi.ts`, where a nation at peace weighs a war. Each kind came top in 21 to 27 in 100 of its seats at every level.

**After 1.0: the level 5 rival makes for the Republic early (13 December 2026).** The user, with the graph of a game at turn 252 in which the user's score was twice the best rival's: "One thing is that I go for Republic, not for any military advance. I chase Republic as fast as possible and switch to it. Also, I tend to build settlers first, not defenders first. I set up a city and I immediately try to build a settler."; shown the tests: "Install for the level 5 and publish."

- **Measured first** (96 games of four level 5 rivals, small worlds). A rival learns the Republic at turn 207 (the median; never before turn 176) and changes to it two turns after. `worths` (`src/engine/bots/government.ts`) adds the table's `learnRule` for a government the nation may still change to, and the way to a discovery is worth that for each point of science it costs; at 2.686 the Republic's way waits behind the weapons.
- **The number tried** (`government.learnRule`; each value against the level 5 rival of 12 December, four nations, small worlds). At 5, 0.502 (200 games); at 10, 0.530; at 15, 0.535; at 20, 0.560 (600 games: 258 won, 189 lost); at 25, 0.582 (600 games: 265 won, 180 lost, 155 with no winner); at 30, 0.543; at 40, 0.544 (600 games); at 60, 0.548; at 100, 0.509. At 25 a rival learns the Republic at turn 138 (the earliest at turn 84), makes 42 science a turn at turn 200 against 21, 153 at turn 300 against 122, and knows 57 of the 63 discoveries at turn 400 against 51.
- **Installed** (`src/engine/bots/trained.ts`, by `tools/install-bots.ts`): the level 5 rival is `players/day-13-level-5.json`, the table it was (`players/day-12-level-5-science.json`) with `learnRule` at 25. So level 4 has it in all of its nations. 25 is outside what the trainer tries for this number (0 to 5 in `tools/numbers.ts`): the range is to be widened before the next training.
- **Checked.** Six nations on standard worlds, 48 games against the rival as it was: 11 won, 6 lost, 31 with no winner, 0.594.
- **The level 3 rival, tried and not changed** (the user asked for level 5 only). Its number is 1.941; at 10 it scored 0.594 against itself as it is over 200 games, at 25, 0.465.
- **Settlers first, tried and not changed.** A Settlers unit worth more to a city (`cities.settle`, 0.578 now): at 1, 0.499; at 2, 0.494; at 4, 0.459. Settlers one after another (`cities.settlersEvery` at 1, not 2): 0.361. The level 5 rival's table has `military.guards` at 0, `guardsNear` at 1 and `homeGuards` at 1, and it has 1.1 units a city at turn 100; it holds 3 cities at turn 50 and 7 at turn 100. What a new rival city builds first was not looked at beyond these numbers.

**After 1.0: the units on a hex are listed nation by nation (11 December 2026).** The user, with a picture of a blue bomber on the map and a list headed "Isleholt · 3 units" holding two tanks and that bomber: "Is it my bomber or their bomber?" It was the user's. An aircraft in the air is in nobody's way (decision 176), so a rival's tanks had moved onto the hex under it, and the list (`UnitCards` in `src/ui/UnitCards.tsx`) took the nation's name and colour from the first unit on the hex for every unit there, and showed orders only when that first unit was the player's.

- **Now.** One list for each nation with units on the hex, the player's first, each under its own name and in its own colour; the player's units there can be chosen and ordered as anywhere else.
- **Checked.** `tests/unit-cards.test.ts` draws the list for the player's bomber in the air over two of a rival's tanks.

**After 1.0: cities side by side share the land in their reach (11 December 2026; decision 205).**

- **The fault.** Each hex was given for good to the city nearest it (`workedBy` in `src/engine/map/development.ts`), and a city's screen let it work only those. With two cities side by side each had about half the hexes round it, the rest could not be clicked at all, and a hex one city left could never be taken up by the other.
- **The rule** (`src/engine/city/city.ts`, `build.ts`). A city's reach is every hex within two of it that no city stands on (`reachOf`). It may put a citizen on any of them that no other city has a citizen on (`workBar`: "Home has a citizen on this hex"). A hex still has one city at a time: when a city puts a citizen on a hex another city had and was not working, the hex goes to it, as a change to the land kept with the game's (`{ kind: 'land', city, hexes }`, so a saved game comes back the same). `toggleWork` does it for a city placed by hand, at once.
- **Cities on auto** take, as their nation's turn starts and when they are put on auto, the hexes in their reach that they would work and no other city is working (`landClaims`, `claimLand`; `startSide` in `turn.ts`). They are placed as before, by the same weighing, now over all they can reach. A city placed by hand takes a hex only when the player clicks it. The rivals' cities are on auto and follow the same rule, the player's land beside theirs included, as the player's cities may take theirs.
- **A razed city** no longer has all the land shared out afresh: the cities that are left keep what they have, and the lost city's land goes to the nearest city that reaches it (`razeAt`). With no hex ever moved this comes to what it did before.
- **The city screen** (`LandMap` in `src/ui/CityPanel.tsx`) shows every hex in reach. One another city is working is drawn faintly, cannot be clicked, and says which city works it; every other hex takes a citizen with a click. The manual says the rule (Cities, the land a city works).
- **Kept quick.** What a city makes is still worked out from its own land and kept; land that goes from one city to another elsewhere no longer throws those answers away (`sameLand` compares the city's own hexes). 192 games of the level 5 rival against itself took 45 seconds with the rule and 46 without.
- **The rivals, before and after** (the published tables, 192 games of four nations on small worlds each, the same worlds; `tools/study.ts`). Level 5: citizens a nation at turn 300 162 where 153, Production 171 where 150, the middle game over at turn 336 where 346, no winner by turn 600 in 57 where 65. Level 3: citizens 89 where 85, the middle game at 502 where 523, no winner 75 where 72. Level 1: citizens 42 where 40, no winner 120 where 116. Six nations on a standard world, 28 games of the level 5 rival: all played, no fault. No table was trained again.
- **Checked.** Nine new tests (`tests/shared-land.test.ts`: the reach of two cities side by side; a hex the other has and is not working goes to the city that puts a citizen on it, and comes back with a saved game; a hex the other is working is barred, and is free in the same turn once the citizen is taken off; out of reach and city hexes stay barred; a city on auto takes the best hex in reach at the start of the turn and when put on auto, and leaves one that is worked; a city razed nearby leaves the others their land). 727 tests pass on the published game with this change. In the browser, in a test game with two cities founded side by side: the second city's screen showed all its hexes, the one the first city worked faint; it took a hex that had been the first city's; the first city let go of its hex and the second had it with the next click; two turns ended and the game was loaded again with the land as left, and no error in the console.

**After 1.0: Settlers on Auto improve the land the citizens work first (11 December 2026).**

- **The rule** (`autoSettle` in `src/engine/units/settlers.ts`; `WORKED_FIRST` 4 in `src/data/land.ts`). Settlers on Auto took the nearest hex of the city's land that could take anything, and of the hexes Settlers had improved 15 to 51 in 100 were worked by nobody. Now a hex nobody works counts as 4 Movement further off than it is, the hex they stand on too, so the land the citizens work is improved first and the rest after it.
- **The rivals** play as they did: their Settlers and the old rivals' (`bots/cities.ts`, `ai/economy.ts`) are given 0 and keep the nearest.
- **The manual** says it (Settlers, Auto).
- **Checked.** A new case in `tests/settlers.test.ts`: from hills nobody works, Settlers on Auto go to the hex the city's one citizen works.

**After 1.0: a support plane picks units up in the field (10 December 2026; decision 204).**

- **The rule.** `planesToBoard` and `boardBar` (`src/engine/units/airlift.ts`) ask only that the plane is on the unit's hex and has a place left: no city, and the plane may be in the air. `unitsToPickUp` is the same from the plane's side. Boarding still takes all the unit's Movement, and getting off is as before (open land under the plane; not over water; all get off when it lands in a city of its nation).
- **The screens.** The plane's card lists a Pick up button for each land unit of the player's under it; a unit fortified inside a city is left out, since it is woken from the city screen first (decision 202). The unit's own Board button shows wherever a plane is over it.
- **The rivals** build no support plane, so nothing of theirs changes and no level games were run.
- **Checked.** 718 tests pass (one new in `tests/airlift.test.ts`); the build passes. In the browser, in a test game given a tank and a support plane: the tank drove out of the city, the plane flew over it, Pick up took it aboard, the plane flew on two hexes, and Set down put it on the land there with no Movement left. This was also the first time the Board, Pick up and Set down buttons were clicked through in a browser, and the first look at a tank's card with its count of attacks.


**After 1.0: vehicles count attacks, not turns from home (10 December 2026; decision 203; published the same day at the user's word).**

- **The rule.** `VEHICLE_ATTACKS` and `VEHICLE_REFILL` in `src/data/weapons.ts` hold the numbers; `attacksOf` and `refuelOf` answer for aircraft and vehicles alike, and `countsAttacks` (`src/engine/units/unit.ts`) says whose attacks are counted. `Unit.away`, `homeLimit` and the `home` kind of supply are gone; `runsOut`, `turnsFromLoss` and `strandedOf` are about aircraft in the air alone. A save from before still loads: its vehicles start with every attack.
- **Refilling.** `atBase` (`src/engine/game/game.ts`): an aircraft anywhere but in the air; a vehicle in a city of its nation or on a hex where one of its carriers stands. `refuelled` and `refuelSide` serve both: only a unit with no attacks left is refilled, the whole count for the one price, and it waits if the money is not there. A vehicle is refilled on making its last attack from a base, on moving into one (`moveUnit`), and at the start of its nation's turn. A transport refills nothing.
- **As with aircraft, one with an attack left is not refilled.** A tank with 1 of 4 goes out with 1. The user was told.
- **The rivals.** Their vehicles turned for home when their supply ran short; now one with no attacks left turns for the nearest city of its nation, and waits there if the money is short (`src/engine/bots/military.ts`, `src/engine/ai/skirmishAi.ts`). It is the old behaviour under the new rule, not a new one, and nothing was trained.
- **The screens.** A vehicle's card counts its attacks; with none left it says where it is refilled and for how much. A click on an enemy with none left is answered in words. The fight report, the turn's news, the Units page and the help say the same.
- **Checked.** 717 tests pass (the seven of the old rule are gone; three new in `tests/wreck.test.ts`, and the carrier and captured-city cases rewritten). The build passes. Levels, 192 games each, before and after: level 1 no winner 116 and 116; level 2 median 498 and 495; level 3 529 and 523; level 4 332 and 332 (the level 5 rival won 111 and 110 of 192); level 5 348 and 346, 47% and 46% ending with bombers. Six nations, 28 games of the level 5 rival on standard worlds: all ended. In the browser only the Units page was looked at: no game was played on to a tank.


**After 1.0: the Encyclopedia, and waking a city's units from its screen (10 December 2026; decisions 201 and 202; published the same day at the user's word).**

- **The Encyclopedia.** `src/ui/Encyclopedia.tsx` is the window; every page reads the game's own tables (`DISCOVERIES`, `WONDERS`, `BUILDINGS`, `TERRAIN`, `TERRAIN_YIELD`, `SPECIALS`, `IMPROVEMENTS`, `ROUTES`, `CLEAR`, `PLANT`, `bringsOf`, `leadsTo`), so none can say what the rules do not. `UnitsPage` in `src/ui/UnitGallery.tsx` is the old Units window without its frame.
- **The tree.** `layTree` puts a discovery one column to the right of the last thing it needs (13 columns for the 61) and orders a column by where its needs stand; the lines are drawn in one SVG under the boxes. A click on a discovery shows what it needs, leads to and brings, outlines everything it needs back to the start, and the tree scrolls in its own frame. The player's discoveries are ticked, and the one being worked on is marked.
- **Waking in the city.** `heldInCity` (`src/ui/waiting.ts`) says a unit is fortified in a city of its nation. In `src/ui/App.tsx` such a unit is never the selected unit, a click on the hex passes over it, and a click on it in the city screen wakes it (`setFortified`) before the city closes with it selected. Its card on the map says where to wake it. This is a rule of the screens: the engine and the rivals are untouched.
- **A key to center the view.** The user asked for C. C is one of the six move keys (Q, E, A, D, Z, C) and X centers the view already; asked which to change, the user chose to leave the keys as they are.
- **Checked.** 721 tests pass (one new, in `tests/orders.test.ts`); the build passes. In the browser: the five pages; the tree with a discovery selected (61 boxes, none on another); a unit fortified in a city, whose card could not be clicked, woken from the city screen and selected.


**After 1.0: the ships (10 December 2026; decision 200; published the same day at the user's word).**

- **The numbers** are in `src/data/weapons.ts`; the battleship has `sight: 2` and the carrier `sight: 3` (the field the support plane brought).
- **The carrier's places.** `HANGAR` is 8. `holdOf` (`src/engine/units/unit.ts`) is what a ship can have aboard in land units: what it carries, or a carrier's places. A land unit may stop on water where its side's ships have a place left, and an aircraft on the ground there takes one (`standingFor` in `src/engine/units/movement.ts`); `roomToLand` (`src/engine/game/game.ts`) takes off the land units that the other ships on the hex cannot carry; a carrier that sails takes up to 8 of both with it; `adrift` (`src/engine/units/battle.ts`) lets a land unit keep a carrier's place when the ships are counted after a fight. `restSide` sets a vehicle's turns from home to 0 on a hex where a carrier of its nation stands.
- **The rivals.** `carriesOf` and `weapon.carries` are still 0 for the carrier, and `roomAboard`, which only the rivals' ferries ask, still counts only ships built to carry soldiers: to the rivals a carrier is a carrier and no ferry, and nothing in their fleet code changed.
- **Checked.** 720 tests pass (three new carrier tests in `tests/air.test.ts`, one of ship numbers in `tests/units.test.ts`); the build passes.
- **The five levels against themselves**, 192 games a level on the same worlds, before (decision 199) and after: level 5 the middle game over at turn 351 and 348, 49% and 47% end with bombers, no winner in 63 and 61; level 4 330 and 332; level 3 529 and 529; levels 1 and 2 within two games. Six nations, 28 games of the level 5 rival on standard worlds: all ran to an end; 86% end with bombers; no winner by turn 600 in 23 of 28.


**After 1.0: the support plane (10 December 2026; decision 199; published the same day at the user's word, with the aircraft of decision 198).**

- **The weapon.** `support-plane` is weapon 38 in `src/data/weapons.ts`, with two fields no other weapon has yet: `sight: 6` and `seats: 3`. `sightOf` and `explore` (`src/engine/game/sight.ts`) take a weapon's sight where it is further than the land gives. It has 0 in `AIRCRAFT_ATTACKS` and `AIRCRAFT_REFUEL` and 4 in `AIRCRAFT_TURNS`; `refuelled` and `refuelSide` (`src/engine/game/game.ts`) pass over an aircraft that makes no attacks. Its picture is `SUPPORT_PLANE` in `src/render/unitArt.ts`.
- **The units aboard.** `Unit.cargo` is the plane's own list: a unit aboard is taken out of `game.units`, so no rule sees it (it stands on no hex, sees nothing, defends nothing, is drawn nowhere) and it goes wherever the plane goes and is lost with it, with no rule written for either. `src/engine/units/airlift.ts` has `planesToBoard`, `boardBar`, `board`, `getOffBar` and `getOff`; `setDown` (`game.ts`) empties a plane that lands in a city of its nation, called from `flyOnce` (`movement.ts`). `withCargo` (`unit.ts`) gives a list with the units aboard, and `unitIndex` (`src/engine/city/city.ts`) uses it so that a unit aboard still costs its home city 1 Production a turn (decision 168). A vehicle's count of turns from home and a unit's training stand still while it is aboard.
- **The screens.** The unit panel (`src/ui/UnitCards.tsx`) has "Board the support plane" for a land unit that can, and for the plane a "Set down" button for each unit aboard and "n of 3 land units aboard" on its card. The city screen lists a unit aboard a plane under "Built here, out of the city" as "aboard a plane", and a click on it selects the plane. The help text and the Units window say all of this.
- **The rivals** never build it (`aircraftFor` in `src/engine/ai/air.ts` passes over an aircraft with no attack), and their research does not value it. Using it would be a behaviour of its own, with trained numbers.
- **Checked.** 717 tests pass (four new, in `tests/airlift.test.ts`); the build passes. The five levels against themselves, 192 games a level, are the same game for game as before the support plane. Six nations, 28 games of the level 5 rival on standard worlds: all ran to an end; 0% over before muskets, 11% from muskets to bombers, 89% with bombers; no winner by turn 600 in 23 of 28.


**After 1.0: four aircraft with the user's numbers, and no biplane (10 December 2026; decision 198; published the same day at the user's word, with the support plane of decision 199).**

- **The numbers.** `src/data/weapons.ts`: the fighter, bomber, modern fighter and modern bomber have the Attack, Defense, Movement and cost of decision 198; `AIRCRAFT_ATTACKS` 1, 3, 2, 4; `AIRCRAFT_TURNS` 1, 2, 2, 3; `AIRCRAFT_REFUEL` 70, 160, 160, 200 with `refuelOf`, which `refuelPrice` (`src/engine/game/game.ts`), the help text and the Units window use. `REFUEL_PART` and `refuelMoney` of decision 197 are gone. The keys `jet-fighter` and `jet-bomber` stay, so saved games and the rivals' code are untouched; only the names changed. The discovery is still called The jet engine.
- **The biplane.** It keeps its place in `WEAPONS` (so every other weapon keeps the number saved games hold) with the discovery `GONE_WEAPON`, which no nation ever knows: nothing can be armed with it, `weaponsNow()` leaves it out, and the Units window, the help text and the rivals' research sums read `weaponsNow()`. `FIGHTERS` is the fighter and the modern fighter. Flight brings the fighter; All-metal aircraft brings the bomber and the anti-aircraft gun. `loadGame` (`src/engine/game/save.ts`) turns a saved biplane into a fighter, and a city that was building one builds a fighter.
- **Checked.** 713 tests pass (one new, in `tests/save.test.ts`; the aircraft tests in `tests/air.test.ts`, `bots-fleet`, `economy`, `polish` and `units` use the fighter where they used the biplane); the build passes.
- **The five levels against themselves**, 192 games a level on the same worlds, before (decision 197) and after: little moves. Level 5: the middle game over at turn 356 and 351; 48% and 49% end with bombers; city attacks in the sixth age win 83% and 81% (11,713 and 10,885), and of those on a Defender 71% and 66% (1,102 and 805). Level 3: 526 and 529; 61% and 61%; 81% and 81%; on a Defender 68% and 73% (640 and 534). Level 4: 330 and 330, the one level 5 rival winning 114 and 112 of 192.
- **Read (the user's, 10 December 2026; my first read gave the bomber too little credit).** Attack against cost is the wrong comparison. A bomber makes 3 attacks to a refuelling, flies as long as it likes without paying until those are used, goes much further in a turn, passes over a front to reach what stands behind it, ignores the Fortress, and lives when it loses a fight. A tank is lost when it loses, and must be back in a city of its own within 10 turns; in return an attack costs it nothing, so one that attacks often pays almost nothing an attack. Against an assault-rifle Defender fortified behind a full Fortress (Defense 105 to the tank, 45 to the bomber), a tank wins 54% and is lost the other 46% (about 83 Production an attack); a bomber wins 57% and pays 53 money an attack. In the rivals' games the aircraft numbers hardly show, which says how the rivals use them and not what they are worth.
- **Not done.** No training round.


**After 1.0: aircraft cost three times as much and three attack less (10 December 2026; decision 197; never published as it stood: decision 198 took the place of its numbers the same day).**

- The five aircraft in `src/data/weapons.ts` have their new cost and Attack. `REFUEL_PART = 3` and `refuelMoney` (`src/data/economy.ts`) take the place of `REFUEL_MONEY`: `refuelPrice` (`src/engine/game/game.ts`), the help text and the Units window all say a third of the weapon's cost, which is what refuelling cost before (a bomber 220). How aircraft are lost is as it was: to a fighter or an anti-aircraft gun, by ending their last turn in the air, or with their carrier or city.
- **Checked.** 712 tests pass; the build passes.
- **The five levels against themselves**, 192 games a level on the same worlds, before (decisions 195 and 196) and after: nothing moves that 192 games can show. Level 5: the middle game over at turn 352 and 356; 49% and 48% end with bombers; city attacks in the sixth age win 84% and 83% of the time (12,938 and 11,713 of them). Level 3: 542 and 526; 64% and 61% with bombers; 81% and 81%.
- **Read.** The rivals have Production to spare late and still buy their aircraft, and their late attacks win as often as before: in their games the dearer and weaker aircraft are not what decides the sixth age. The share of late city attacks that win (above 80%) is the thing to watch when the ships and the ground are looked at.

**After 1.0: a new level 5 rival, and every wonder for the whole nation (10 December 2026; decisions 195 and 196; published the same day at the user's word, with the rates by age of decision 193).**

- **The level 5 rival.** `src/engine/bots/trained.ts` is written again by `tools/install-bots.ts` from `players/bots-first.json` (level 1), `players/day-8-round-4.json` (level 3) and `players/day-10-round-2.json` (level 5: a copy of `day-10/best-after-2.json`). The training folders `day-10/`, `day-10b/` and `day-10c/` are not in the repository (about 30 MB of games); the notes below under "The night of training" say what is in them.
- **Wonders.** `WonderDef` has no `scope` any more (`src/data/wonders.ts`); `wondersFor` and `wonderSum` (`src/engine/city/wonders.ts`) count every wonder a nation holds for each of its cities; the Merchants' Hall's percent is added to Luxury as well as tax (`tally` in `src/engine/city/city.ts`), as a Market hall's is. The rivals' city bot values every wonder by the number of the nation's cities (`WONDER_ONE_CITY` is gone from `src/engine/bots/cities.ts`). The help text says a wonder works in every city its owner holds.
- **Checked.** 712 tests pass (the test of wonders in `tests/peace.test.ts` now has the House of Scholars, the Merchants' Hall, the Great Ironworks and the Great Hospice working from another city); the build passes.
- **The five levels against themselves**, 192 games a level on the same worlds, before (the published game) and after:

| Level | Middle game over at | No winner by 600 | Before muskets / to bombers / with bombers | Cities taken a game |
|---|---|---|---|---|
| 1 | 600, 600 | 115, 115 | 37/63/1, 37/61/2 | 16.1, 16.8 |
| 2 | 513, 498 | 73, 78 | 37/51/13, 33/58/9 | 26.8, 28.0 |
| 3 | 536, 542 | 84, 87 | 13/22/65, 13/23/64 | 26.7, 25.6 |
| 4 | 418, 330 | 70, 42 | 16/38/46, 28/33/39 | 29.6, 32.4 |
| 5 | 510, 352 | 80, 63 | 14/39/47, 19/31/49 | 30.3, 39.1 |

- **Read.** The wonders change levels 1 to 3 very little. Levels 4 and 5 change with the rival: level 5 with the new rival and the old wonders is over at turn 362 in the middle game (192 games on the same worlds; 21/36/43; 30.9 cities taken a game), so the shorter games come from the rival, and the wonders add cities taken. Its cities are larger sooner (5.5 citizens a city at turn 200 where the old rival's had 4.5; 18.0 at 400 against 11.7). On level 4 the one level 5 rival won 112 of the 192 games from one seat in four and the three level 3 rivals 38 between them (before: 78 and 63).
- **Six nations**, 28 games of the new level 5 rival on standard worlds: all ran to an end; 11% over before muskets, 14% from muskets to bombers, 75% with bombers; no winner by turn 600 in 19 of 28.

**After 1.0: the city screen shows its units as pictures (10 December 2026; decision 194; published the same day at the user's word).** `CityUnits` and `UnitTile` in `src/ui/CityDialog.tsx` take the place of the list "Units here": under "Units", three groups side by side with their counts, "Built here, in the city", "Built here, out of the city" and, when there are any, "Built elsewhere, in the city" (a unit no city built is among these). Each unit is the picture it has on the map (`paintUnit`, twice its size) with its name and what it is doing under it. `App.tsx` hands the dialog every unit of the player's that stands in the city or has it as its home (`unit.home`); a click closes the city with the unit selected, and for a unit that is away selects its hex and puts the map on it. The land map is a little smaller to leave the room (`.city-column.is-land .land-map` in `src/ui/styles.css`). Checked in the preview on a city with one unit in each group, and by a click on the one that was away; the tests and the build pass.

**After 1.0: the rivals' rates go by the age (10 December 2026; decision 193; published the same day with decisions 195 and 196).**

- `GovernmentNumbers` (`src/engine/bots/table.ts`) has `tax2` to `tax6` beside `tax` and `luxury2` to `luxury6` beside `luxury`; `taxInAge` and `luxuryInAge` (`src/engine/bots/share.ts`) give them for an age, and `runRates` (`src/engine/bots/government.ts`) sets the two for the age the nation is in (`ageOf`: the age of its newest discovery) and puts the rest into science. Luxury gives way where the two pass 100; under a government that celebrates, `celebrate` stands in for the Luxury in every age, as before. The rise of tax while a nation cannot pay its way is as it was.
- **Old tables.** `wholeTable` gives a table read from a file its one tax and its one Luxury in every age; `taxInAge` and `luxuryInAge` do the same for the table of a game saved before the change. The three installed tables (`src/engine/bots/trained.ts`, written again by `tools/install-bots.ts` from the same three files) gained only those ten lines each.
- **Training.** Ten more numbers in `tools/numbers.ts` (tax 0 to 70 and Luxury 0 to 40, in steps of 10, as before): 74 in all.
- **Checked.** 712 tests pass (two new, in `tests/bots-plans.test.ts`: the three rates by age, and one tax and one Luxury in every age for an old table); the build passes; 64 games of the three installed rivals and the night's best table on the same worlds are the same game for game before and after.
- **Not done.** No table has been trained with it: the two-hour round of the same day ran from the published code, before this.

**After 1.0: a city's own hex gives 1 more Food (10 December 2026; decision 192; published the same day at the user's word, with the club at 5).**

- `CITY_FOOD = 1` in `src/data/land.ts`, added in `centerYield` (`src/engine/city/city.ts`) before the government's cut: rich grassland under a city gives 5 Food (4 to a chiefdom or a kingdom, where it gave 3), hills 4, forest 2. The help text says so. Tests of city Food follow (`tests/economy.test.ts`, `ai`, `peace`, `settlers`); the test of the rivals' share of Production for the military now asks that all is more than none and half no less than none, since the first table's city bot often wants nothing in the first turns now. 710 tests pass; the site builds.
- **The five levels against themselves**, 192 games a level on the same worlds, before (club at 5) and after:

| Level | Middle game over at | No winner by 600 | Before muskets / to bombers / with bombers | Cities taken a game | Over before turn 100 |
|---|---|---|---|---|---|
| 1 | 600, 600 | 102, 115 | 59/41/0, 37/63/1 | 7.9, 16.1 | 0, 0 |
| 2 | 446, 513 | 65, 73 | 54/42/4, 37/51/13 | 13.5, 26.8 | 1, 0 |
| 3 | 426, 536 | 56, 84 | 40/25/35, 13/22/65 | 18.3, 26.7 | 0, 1 |
| 4 | 325, 418 | 51, 70 | 42/29/29, 16/38/46 | 20.4, 29.6 | 1, 1 |
| 5 | 419, 510 | 68, 80 | 35/32/33, 14/39/47 | 21.2, 30.3 | 9, 5 |

- **Cities.** On the hard level at turn 100: 2.5 citizens a city (2.1) in 7.8 cities a nation (5.6), 9% of cities with no Food to spare (17%); at turn 200, 4.6 citizens a city (3.3). On the medium level at turn 100: 2.7 (2.4) in 5.3 cities (3.5). On the easy level: 3.2 (2.6) in 2.6 cities (2.0). More of the Food goes into more cities than into bigger ones, as expected of play that is scored by winning.
- **Six nations, standard worlds, 28 games (medium):** 11/25/64 by ending, the middle game at turn 600, no winner by turn 600 in 19 (before: 14/54/32, 600, 16).
- **Money at a tax rate of nothing**, asked by the user while playing ("I have 0 tax but am still making money"): in three games of rivals, 7,650 cities looked at every ten turns with the tax at 0 and science from 30% to 100%, none paid any tax. Money comes in at a rate of 0 only from tax collectors, the Pillar of Laws (2 a city), huts (50) and tribute.

**After 1.0: the club at 5 (10 December 2026; decision 191; not published).**

- `cost: 5` for the club in `src/data/weapons.ts`; tests of unit costs and of power follow (`tests/units.test.ts`, `tests/power.test.ts`). 710 tests pass; the site builds.
- **Against its neighbours.** Militia with clubs 8 for Defense 2, Militia with spears 19 for Defense 3, Defenders with clubs 25 for Defense 3, Defenders with spears 36 for Defense 4.5. The spear still buys a point and a half of Defense on Defenders for 11 more; the cheapest guard there is has gone from 13 to 8.
- **The five levels against themselves**, asked for with it ("play the modes against each other, difficulty 1 on difficulty 1 ... 5 on 5"): four nations on small worlds to turn 600, 192 games a level, the seats dealt as the level deals them with the fourth seat one of the rest (level 2 three easy and a medium, level 4 three medium and a hard), the same worlds for both club costs. Club at 10, then at 5:

| Level | Middle game over at | No winner by 600 | Before muskets / to bombers / with bombers | Cities taken a game |
|---|---|---|---|---|
| 1 | 600, 600 | 107, 102 | 57/43/0, 59/41/0 | 8.7, 7.9 |
| 2 | 425, 446 | 70, 65 | 63/36/2, 54/42/4 | 12.8, 13.5 |
| 3 | 476, 426 | 63, 56 | 33/24/43, 40/25/35 | 19.0, 18.3 |
| 4 | 337, 325 | 47, 51 | 38/38/25, 42/29/29 | 21.1, 20.4 |
| 5 | 393, 419 | 70, 68 | 35/32/33, 35/32/33 | 21.9, 21.2 |

- The club's cost changes nothing that 192 games can show: the rivals leave clubs behind early. On the mixed levels the odd rival wins far more than its seat: on level 2 the medium one won 61 of 192 games from one seat in four where the three easy ones won 66 between them; on level 4 the hard one won 78 and the three medium ones 63. Games over before turn 100: none or one on levels 1 to 4, 9 of 192 on level 5 (10 with the club at 10).

**The night of training of 10 December 2026 (started 00:19 local time at the user's word, "You are good to go"; it ended at 07:53; nothing installed).**

- **Why.** The rivals' tables were trained before decisions 174 to 190: starting places by lot, fixed discovery prices, cities that see, huts, Militia. Before the night, on small worlds: today's hard rival against itself 0.500 exactly (the control); against today's medium 0.78 over 60 games, where it was 0.93 when they were installed; with the Militia switch on and nothing else changed, 0.500 against itself with it off (it raises almost no guards, so the switch alone changes nothing for it).
- **How it runs.** `day-10/night.py`, on its own, from a copy of the published code (commit 7608856) in the scratchpad, on 14 workers, the laptop on mains and kept awake. Four rounds of `tools/league.ts drift` (120, 120, 120 and 100 minutes), three lines each: round 1 from today's hard, today's medium, and today's hard with the Militia switch on; today's three rivals sit in every third world as guests, and each round's best table joins them. Inside a round each line plays the table it last kept every 150 generations over 200 games and goes back to it under 0.51. After each round every line plays today's hard rival and its own start over 200 fresh games: a line under 0.50 against today's hard rival begins the next round from the best table, and two rounds in a row in which no line reaches 0.52 against its start end the training. Then every number of the best table is moved one step alone (80 games a copy, the best 12 again over 300), and the final checks: the best against today's hard rival over 300 games on small worlds and 120 on standard ones, the levels against each other, the one six-nation check (24 games on standard worlds, three seats each), and 64 mirror games of the best and of today's hard rival.
- **Where.** Everything is in `day-10/`: `night.log` as it goes, a folder and a log for each round, `check-N.txt`, `sweep/`, `final-*.txt`, `six.json`, `mirror-*.json`, and `DONE` at the end naming the best table.
- **The rule for the morning.** A table is worth installing as the hard rival at 0.55 or better against today's over the 300 games; nothing is installed, committed or published until the user says.
- **What came of it.** 335,256 training games in four rounds. The best table is `day-10/best-after-2.json`: line 2 after round 2, the line that began from today's medium rival.
  - Against today's hard rival: 0.652 over 300 games on small worlds (give or take 0.021) and 0.638 over 120 on standard worlds (0.024), both on worlds it was not picked on; 0.612 over 200 more fresh games in the morning (0.027). Over the 500 small-world games together 0.636. The control ran again in the morning: today's hard against itself 0.500 exactly.
  - Six nations on standard worlds, 24 games: the best won 11, today's hard rival 1, no winner by turn 600 in 12. (The night's log says 7 to 5: its script counted the even seats as the best's, but the study tool moves the tables one seat on with each game. Counted again by the winner's table on the afternoon of the same day; both scripts are put right.)
  - Levels, 100 games a pair: the best against today's medium 0.794 and against today's easy 0.803; today's hard against today's medium 0.712 and against today's easy 0.728; today's medium against today's easy 0.704.
  - Its games against itself (64): over at turn 295 in the middle game where today's hard rival's are at 336; 55% end before muskets (44%), 23% from muskets to bombers (31%), 22% with bombers (25%); 53 of 64 have a winner by turn 600 (46); 24.3 cities taken or razed a game (21.7); city attacks in the first age win 29% of the time (19%).
  - It differs from today's hard rival in 53 numbers. The largest: far less of its Production to the military in the later ages (share4 80 to 50, share5 95 to 40), half the worth on settling and on training, a guard more in a city with an enemy near, bombers 30 to 50, twice the force before it goes to war (50 to 100).
  - **Militia: not taken up.** The best table has the switch off. The line that began with it on kept it on and ended at 0.57 to 0.60 against today's hard rival, behind the best (0.540 for the best against it over 200 games); the best with the switch alone turned on scored 0.508 against itself over 80 games (give or take 0.021): no difference that can be measured. These tables keep one guard in the first city and none elsewhere unless an enemy is near, so there is little for Militia to replace.
  - **The training ran dry after round 2.** Of the checks inside the rounds, 6 of 18 kept what a line had learnt in round 1, then 1 of 15, 1 of 15 and 0 of 12; after rounds 3 and 4 no line was better than its start. The sweep found no single number worth moving: the best copy scored 0.524 over 300 games (give or take 0.014).
- **Not decided.** Whether the best table becomes the hard rival, and whether today's hard rival then becomes the medium one, is the user's to say.

**The two-hour round of the afternoon of 10 December 2026 (10:41 to 12:17 local time, at the user's word: "You're good to start running some training. 2-hour period right now."; nothing installed).**

- **Why.** The club at 5 and the city hex's Food (decisions 191 and 192) came after the night; the night's best table had not played under them.
- **Before it**, from a copy of the published code (commit ae14358), 200 games each on small worlds: today's hard rival against itself 0.500 exactly (the control); the night's best against today's hard 0.686 (give or take 0.024) and against today's medium 0.887; today's hard against today's medium 0.807.
- **How it ran.** `day-10b/run.py` (the night's script with one round and no sweep), 14 workers, the laptop on mains. Three lines: the night's best, today's hard, today's medium; today's three rivals and the night's best as guests. 41,310 training games in 88 minutes: games are longer under the new rules.
- **What came of it.**
  - **The night's best did not move.** Both checks inside the round sent its line back (0.457 and 0.407 against the table it last kept), so line 1 ended as the table it began as. It is the round's best: `day-10b/best-after-1.json` is `day-10/best-after-2.json`.
  - The line from today's hard kept one step and ended 0.532 against today's hard (200 games, give or take 0.025). The line from today's medium ended 0.810 against its start and 0.639 against today's hard.
  - **The night's best against today's hard rival under today's rules:** 0.644 over 300 games on small worlds (give or take 0.022), 0.699 over 120 on standard worlds (0.030), and 0.627 over 300 more fresh games of my own (0.022).
  - **The line from today's medium against the night's best**, 300 fresh games: 0.458 (give or take 0.020), so the night's best is still ahead; that line against today's hard on the same worlds 0.634.
  - Six nations on standard worlds, 24 games, counted by the winner's table: the best won 8, today's hard rival 2, no winner by turn 600 in 14.
  - Levels, 100 games a pair: the best against today's medium 0.872 and against today's easy 0.894; today's hard against today's medium 0.812 and against today's easy 0.819; today's medium against today's easy 0.756.
  - Its games against itself (64): over at turn 402 in the middle game (today's hard: 428); 17% end before muskets, 42% from muskets to bombers, 41% with bombers (16, 39, 45); 43 of 64 have a winner by turn 600 (38); 33.7 cities taken or razed a game (24.8); 5.4 citizens a city at turn 200 and 10.3 at 300 (4.4 and 7.7).
- **Read.** Two hours more under today's rules found nothing better than the night's table, as rounds 3 and 4 of the night did not. The rates by age (decision 193) were built during and after the round and no table has been trained with them.
- **Not decided.** As before: whether the night's best becomes the hard rival is the user's to say.

**The two-hour round of the evening of 10 December 2026, with the rates by age (15:49 to 17:31 local time, at the user's word: "Yes, start it"; nothing installed).**

- **Why.** The rates by age (decision 193) gave training ten numbers no table had been trained with; the afternoon's round had found nothing more in the old 64.
- **Before it**, from a copy of the working code with decision 193 in the scratchpad: the night's best against itself and today's hard against itself 0.500 exactly (60 games each).
- **How it ran.** `day-10c/run.py`, 14 workers, the laptop on mains. One round of 100 minutes, three lines: two from the night's best (`day-10c/start/last-night-best.json`) and one from the afternoon's line 3; today's three rivals and the night's best as guests. The bar is the night's best: a line is the best only if it beats it. 37,086 training games in 90 minutes.
- **What came of it.**
  - **Line 2 is the round's best** (`day-10c/best-after-1.json`). Against the night's best: 0.588 over the 200 games it was picked on, then 0.531 over 300 fresh games on small worlds (give or take 0.021), 0.545 over 120 on standard worlds (0.030), and 0.531 over 300 more fresh games of my own (0.024). Over the 600 fresh small-world games 0.531: a small edge, about two spreads from even.
  - Line 1 ended as it began (both checks inside the round sent it back). Line 3 ended 0.429 against the night's best.
  - Against today's hard rival: 0.618 over 300 games on small worlds (0.023) and 0.718 over 120 on standard worlds (0.028). Six nations on standard worlds, 24 games, counted by the winner's table: the best won 8, today's hard rival 2, no winner by turn 600 in 14.
  - Levels, 100 games a pair: the best against today's medium 0.848 and against today's easy 0.917 (today's hard: 0.812 and 0.819).
  - **The rates by age did not matter.** Of the ten new numbers one moved, one step: the tax in the fourth age, 30 to 40; no Luxury moved. The best with that tax put back to 30 scored the same against it over 300 games (0.494 for the best, give or take 0.008). The edge comes from the other 37 numbers that differ from the night's best: war sooner (warAt 170 to 140), no guns among its field units (5 to 0), more on production and wonders in its cities, a wider spread of its attacks.
  - **Its games against itself are shorter** (64): over at turn 307 in the middle game (the night's best 402, today's hard 428); 47% end before muskets, 33% from muskets to bombers, 20% with bombers (the night's best 17, 42, 41); 51 of 64 have a winner by turn 600 (43); 33.3 cities taken or razed a game (33.7).
- **Decided the same evening** (decision 195): the night's best is the level 5 rival; the level 1 and level 3 rivals stay.

**After 1.0: the rivals' Militia switch (10 December 2026; decision 190; published the same day at the user's word, before the night of training).**

- `militia` in `MilitaryNumbers` (`src/engine/bots/table.ts`) and in the trainer's list of numbers (`tools/numbers.ts`, 0 or 1, the 64th number). `defenderOrder` in `src/engine/bots/military.ts` orders Militia in place of Defenders for a table with it at 1, with the weapon that defends best as before. Everywhere the bots asked "is this a Defender?" to tell a city's guards from field units they now ask `holdsCities` (Defenders or Militia), so Militia raised as guards stay in their cities, are counted as guards, are re-armed for Defense and are not sent over the sea.
- `src/engine/bots/trained.ts` was written again by `tools/install-bots.ts` from the same three tables: the only change is `"militia": 0` in each.
- Checks: with the switch at 0 the rivals' games are the same to the last figure (64 games a level, medium and hard, every game's length, winner and scores equal to those before the switch; the six-nation check of 28 games equal too). A test plays 30 turns with two guards a city: at 1 the nations raise Militia, every one of them in a city of its nation, and no Defender beyond the four they began with; at 0 no Militia. 710 tests pass; the site builds.

**After 1.0: the New game button (10 December 2026; decision 189; published the same day under the user's "publish all the updates when you finish").**

- The top bar's second button was "New world": it threw the game away and started another on a random world with the last game's nation, rivals and difficulty, with no question asked. It is now "New game" and opens the new game menu (`NewGameDialog`) with a new random seed in the seed box and the size and settings of the last game; Cancel leaves the game in play as it was. The "New world" button on the end-of-game card does the same and is renamed. The World button beside it still opens the menu with the present world filled in.
- In `src/ui/App.tsx` the menu's state is the world it offers (`dialog`), not just open or shut, and the menu is keyed by that world so that its seed box starts from it each time.
- Checked in the preview pane: two presses gave the menu twice with two different seeds, Cancel left the address and the game alone, and Start the game opened the world named in the box. 709 tests pass; the site builds.

**After 1.0: cities that see (10 December 2026; decision 188; published the same day on the user's "publish all the updates when you finish").**

- **Why.** Players said rivals came out of the blue and took their cities. A unit sees 1 hex, a city saw nothing at all (`sightOf` went over units only), and units on foot move 2: a rival could start in the dark and be in the city the same turn. First put to the user as city sight with an alarm; the user wanted no alarm, only to see more round what they hold.
- **The rule.** `CITY_SIGHT = 4` in `src/engine/game/sight.ts`. `sightOf` starts from what a nation's cities see (kept per list of cities, which is a new list whenever a nation gains or loses one) and adds what its units see. The city's own hex and the six beside it count as next to it, so forest and jungle beside a city are seen into and those further off are not, as for a unit; a submarine is seen only from the next hex. The rule is the same for every nation: the computer's cities see too.
- **The land.** What a city sees is explored (`exploreCities`): when the city is founded (`settle` in `src/engine/city/found.ts`, so a hut's tribe as well), when it is taken (`moveOnce`), at the start of every turn of its holder (`startSide`), and when the app opens a game, so a save from before this rule shows the land round the player's cities at once.
- **With decision 182.** A unit a city has seen stays on the map where it stood until it moves, like any unit seen.
- **Checks.** 709 tests pass (four new in `tests/sight.test.ts`: the 4 hexes and no further, and the sight changing hands with the city; a unit 4 off seen and 5 off not, forest hiding one 2 off and not one beside; the land explored at founding, at a turn's start and for an old game; explored for the taker). One old test of the earlier rivals had its three cities moved apart, since a city now saw into the next. In the preview pane a newly founded city showed the land 4 hexes round it. 64 games on the small world, a rival against itself, endings early / middle / modern, against the game as published an hour before: medium 45 / 22 / 33, median 406 turns, 17.9 cities taken a game (41 / 17 / 42, 410, 19.9); hard 44 / 31 / 25, 283, 21.7 (44 / 36 / 20, 290, 24.0). Six nations on the standard world, 28 games: 14 / 54 / 32, median 600, no winner in 16 (11 / 36 / 54, 600, 18). The games take as long to run as before.
- **Not watched in the app.** A rival's unit walking into a city's sight in a real game: the tests cover it.

**After 1.0: Militia (10 December 2026; decision 187; published the same day with decisions 185 and 186: asked whether to run the six-nation check and publish the three, the user said "Sounds good.").**

- **The rule.** A new row in `SOLDIERS` (`src/data/soldiers.ts`): Militia, cost 3, no Attack, Defense or Movement of its own, carrying hand weapons, horses and guns as Defenders do, known from the first turn. Everything else is as for any unit: 1 Production a turn from its city (decision 168), a level for every two fights won, Regulars from a Barracks. It is not one of `FIGHTERS_FOUR`, so `setDrill` does not turn to it and the Training window does not offer it.
- **Its number.** Soldier types are written into saves by number. 6 was the Envoy, which is gone, and a save that holds one drops it (`loadGame`); so Militia are 7 and 6 is never used again. `SOLDIERS` is therefore no longer indexed by number: `soldierDef` and the new `isSoldier` look a type up, and the four places that read `SOLDIERS[n]` use them.
- **Against Defenders.** Militia with a spear cost 19 and defend at 3, exactly as Defenders with a club do for 30; Defenders with a spear cost 36 and defend at 4.5. So for holding a city cheaply Militia are the better buy by Production, and Defenders the better by upkeep and in a single fight. This answers the complaint about the early Defender's price without changing the Defender.
- **The rivals.** They name the types they build, and Militia is not among them: 64 games a level came out the same to the last figure with Militia in the game. Teaching them Militia would be a trained number.
- **In the app.** The city's list offers Militia (3); with a club the order shows 13 Production. The Units window shows them in plain undyed clothes (`DRESS` in `src/render/unitArt.ts`); the help text describes them.
- **Checks.** 705 tests pass (new: the Militia's numbers, prices and weapons; that the training switch does not turn to them and thirty turns of training do not raise them; the numbers 0 to 5 and 7, and 6 not a type). The site builds.

**After 1.0: fixed discovery prices (10 December 2026; decision 186; published the same day with decisions 185 and 187).**

- **The rule.** `AGE_PRICES` in `src/data/discoveries.ts`: 40, 150, 400, 900, 1,600, 2,600 science for a discovery of each of the six ages; `priceOfDiscovery(key)` reads it, and `discoveryCost` in `src/engine/science/science.ts` takes the catch-up off as before (half for a discovery every nation met knows). `DISCOVERY_COST` and `costOfDiscovery` are gone. Until now the n-th discovery a nation made cost 0.8 n squared whatever it was (1, 3, 7 ... 2,977), so choosing one raised the price of every other, and the straight line to a weapon was the cheapest way to it.
- **The curve.** First worked out as the mean of what each age's places cost under the old rule: 31, 185, 508, 985, 1,591, 2,474, shown to the user as 30, 190, 500, 1,000, 1,600, 2,500. The user asked for the first age a little dearer and less of a climb in ages 2 and 3. The prices adopted step up by 3.75, 2.67, 2.25, 1.78 and 1.63 times, each step smaller than the last (the first proposal stepped 6.3, 2.6, 2, 1.6, 1.6). The tree to the end of each age, old rule against new: 308 / 400; 1,976 / 1,750; 7,564 / 6,150; 16,432 / 14,250; 32,340 / 30,250; 62,025 / 61,450. So the whole tree is within 1%, the middle of it up to a fifth cheaper for a nation that learns everything in order.
- **Storming a line.** The straight line to gunpowder with the 12 discoveries it rests on: 3,010 science against 655 before; to the tank about twice what it was. A nation pays what its discoveries cost, however few it has.
- **The rivals.** `researchFor` in `src/engine/bots/government.ts` reckoned the cost of a way through the tree by the old rule; it now adds up the prices of the discoveries on the way. That is the rule read rightly, not a new behaviour; their trained numbers are as they were, trained under the old costs.
- **In the app.** The Science window says the six prices and shows each open discovery's own price and turns; the help text says the same. Looked at in the preview pane: the first age's discoveries each show 40 science.
- **Checks.** 704 tests pass (the test of the old rule replaced by one of the fixed prices: every discovery at its age's price, the steps shrinking, the whole tree 61,450, a price that does not move whatever is learned, the line to gunpowder 3,010). 64 games on the small world, a rival against itself, endings early / middle / modern: medium 41 / 17 / 42, median 410 turns, no winner by 600 in 17 (before: 44 / 33 / 23, 208, 9); hard 44 / 36 / 20, median 290, 16 (before: 44 / 31 / 25, 297, 17). The medium rival's games are about twice as long and twice as many reach turn 600 with no winner; the hard rival's hardly move. The six-nation check before publishing, with huts and Militia in as well (28 games, standard world, the medium rival): 11 / 36 / 54, median 600 turns, no winner by 600 in 18 of 28; before decision 180's check it was 7 / 25 / 68, 600, 15 of 28.

**After 1.0: huts (10 December 2026; decision 185; published the same day with decisions 186 and 187).**

- **The rule.** `src/engine/units/huts.ts`. `placeHuts` puts the huts of a new game by lot (`Rng` of the world's seed and `/huts`, so the same world and starts give the same huts) on land a city could stand on, no nearer than 6 hexes to any nation's start, and as far from one another as the land allows: 24 hexes if it can, then 16, 10, 6, 3. Their number goes by the size of the world: `round(5 x hexes / 5040)`, which is 2, 5 and 8 on the three sizes. The game keeps the hexes of the unopened ones (`GameState.huts`) and what was found in each opened one (`GameState.opened`); both go into saves, and a save from before huts has none.
- **Opening one.** `moveOnce` in `src/engine/units/movement.ts` calls `openHut` for every hex a land unit walks onto, so any nation's unit opens a hut, the computer's included; ships and aircraft do not. One roll of the game's own luck picks the find. A tribe founds a city of one citizen on the hex exactly as Settlers would (the founding moved to `src/engine/city/found.ts` so both use it; a nation with no city yet has its capital there). A discovery is one of those open to the nation, by lot. If the find drawn cannot be (a nation with nothing left to discover), the hut holds money.
- **In the app.** A hut is drawn in the middle of its hex on land the player has explored; the hex panel says what it is; what the player's unit finds is a news line with a sound; the help text describes huts.
- **Checks.** Seven tests in `tests/huts.test.ts` (the counts; the places on three worlds; in every new game; 300 huts opened: the three finds between 70 and 130 times each and nothing ever lost; money when nothing is left to discover; saves; opened once only by walking on). All 704 tests pass, and the build. In the preview pane, small world `lot-3`: the hut was drawn, the player's Defenders walked onto it, the money went from 50 to 100 and the news line showed. A tribe and a discovery were not watched in the app, only in the tests. 64 games of the medium rival against itself on the small world, with huts and without: endings early / middle / modern 44 / 33 / 23 against 41 / 33 / 27, median length 208 turns both, no winner by 600 in 9 against 8: huts do not move the rivals' games.
- **Not done.** The computer's nations do not go looking for huts: they open the ones their units happen to walk onto. Teaching them to look would be a new behaviour, which is a trained number or nothing (the user's rule: new behaviours are trained, never chosen for a goal).

**Put to the user on 10 December 2026, measured in scratch copies, not built.** Three things the user raised with the huts. All figures: 64 games on the small world, a rival against itself, endings early / middle / modern.

- **Warning before a city falls.** Built since as city sight, without the alarm: see the entry on decision 188 above.
- **The early Defender.** Defenders with a spear cost 36 Production, more than Settlers (30); in Civ 1 the like unit cost half what Settlers did. Trial: the Defender soldier at 10 instead of 20 (club 20, spear 26, bow 30, pike 38; weapon prices and upkeep untouched). Medium 44 / 33 / 23, median 208 turns, against 44 / 33 / 23, 208 today; hard 44 / 30 / 27, 309, against 44 / 31 / 25, 297. The rivals' games do not move. Since then the user has added Militia (decision 187), which gives a cheap guard without this change.
- **Fixed discovery prices.** Built since, with a gentler curve: see the entry on decision 186 above.

**After 1.0: the rivals' units the player has seen, two buttons fewer, and a new jet bomber (10 December 2026; decisions 182 to 184; published the same day: asked whether to publish, the user answered with the jet bomber and "Also implement the updates and changes.", which I took as yes).**

- **Units once seen (decision 182).** Until now a rival's unit was drawn only while one of the player's units could see its hex: a unit that killed the player's unit, or walked into a city with nobody in it, was gone from the map the moment it had done so. Now the app keeps a list of the rivals' units the player knows of, each with the hex it was seen on (`Sightings`, `sightingsOf` in `src/engine/game/sight.ts`): a unit is on the list while it is in sight, and stays on it for as long as it stands on that hex. When it moves out of sight it is gone from the list, and so is a unit that is destroyed. "Spotted in any way" also takes in units nobody stood near to see: one that attacks a unit of the player's, an aircraft that bombs a city of the player's, a unit that walks into a city of the player's, and the units at the place of a first meeting. The list is moved on with every state of the rivals' turn, drawn or not, and with every state of the player's own turn; it is written into every save (`GameState.sightings`, which the rules never read). The rivals' own knowledge is unchanged: this is what the player is shown. It is not an order to the map to show where a unit goes: a unit that takes a city and walks out again the same turn (as a rival's Defender did in the check) is shown in the city while the view is there, and is then gone.
- **A city that falls.** It was already kept on the map in its taker's colour (a city on land the player has explored is always drawn). What is new: the view goes to it and stays there a little over a second, with the unit that took it shown in it, before the rivals' turn goes on. A city of one citizen is destroyed when it is taken, as before: there is nothing left of it to show, and the news line says so.
- **A first meeting.** When the player meets a nation and its ruler speaks, the view goes to where they met (`meetingPlace` in `src/engine/diplomacy/diplomacy.ts`: the other nation's unit beside a unit or a city of the player's, or else its city beside the player's unit), and the ruler's words no longer darken the map behind them as much. What a ruler says later shows nothing on the map, as the user chose.
- **The buttons (decision 183).** Names and Grid are gone from the top bar. City names and the grid are both shown, as they were by default; the keys still turn them off and on (Shift+N and G, listed under Keys), since the user spoke of the buttons.
- **The jet bomber (decision 184).** `JET_BOMBER` in `src/render/unitArt.ts` was a white swept-wing aircraft much like the jet fighter. It is now, from above, a long thin grey body, thin wings swept far back across the whole counter from the middle of the body, two dark engine pods ahead of each wing, and a small swept tail: the shape of the heavy bombers of the 1950s, drawn here from nothing but that description. Looked at in the preview pane beside the bomber and the jet fighter, in two nations' colours.
- **A fault found on the way, in the published game too.** Going from a world to a smaller one (standard to small, large to anything) could leave a blank page: for one pass the app worked on the old game with the new world's land, and a unit standing on a hex the smaller world does not have stopped it. Reloading the page brought the game back. The app now works on the newly opened game in that same pass. Checked by nine changes of world in a row, between all three sizes.
- **Checked:** 697 tests pass (three new: a unit once seen, a unit named, the place of a meeting); the site builds. In the preview pane: a rival's unit beside the player's city stayed drawn after the player's only unit walked two hexes away; at a first meeting the view went to the rival's unit standing beside a city with nobody in it; when that unit took the city the view went there, the news said so, and the city was drawn in the taker's colour with 2 citizens. Not watched in the app: a rival's unit attacking a unit of the player's and staying shown afterwards (the same list and the same call as the cases that were watched, and the rule itself is tested).

**After 1.0: starting places by lot, and a large world (9 December 2026; decisions 180 and 181; published the same day on the user's "push the update when you finish.").**

- **Starting places (decision 180).** Until now `startSites` filled the biggest landmass first, one nation to about 70 hexes of land, each as far from the others as the land allowed and on the best land there: over 150 worlds of each kind (small with four nations, standard with four and with six) every nation of every world started on one landmass. Now every hex a city can stand on, on a landmass of at least `START_LAND` (120) hexes, is put in an order drawn by lot (the same for the same world), and the first that are at least `START_GAP` (6, as before) hexes from those before them are the places; smaller landmasses are drawn from only if the big ones have too few. Nothing weighs how good the land is, how far apart the nations are, or who shares a landmass: that is what the user asked for, and I added no exception. Over the same 150 worlds: small worlds, four nations: one landmass 63%, two 35%, three 2%, and the player alone on theirs 6%; standard, four: 41 / 41 / 15 and four landmasses 3%, the player alone 15%; standard, six: 29 / 43 / 23 / 5, alone 7%. A start is worth 10 at the median as `siteWorth` counts it (10th percentile 6, 90th 15); about one in five stands on tundra or desert; the nearest other start is 12 hexes away at the median on a small world and 7 at the 10th percentile.
- **What it does to the rivals' own games** (the same player in every seat; early / middle / modern endings, the turn by which half are over, games with no winner at 600). Small worlds, four nations, 64 games: medium 41 / 33 / 27, 208, 8 (before: 8 / 31 / 61, 397, 14); hard 44 / 30 / 27, 265, 16 (before: 25 / 44 / 31, 299, 18). Standard worlds, 28 games of the medium player: four nations 32 / 29 / 39, 335, 9 (before: 0 / 29 / 71, 600, 14); six nations, the one six-nation check, 7 / 25 / 68, 600, 15 (before: 0 / 29 / 71, 477, 9). So with four nations a game is much more often over before muskets: some nation now starts near a rival or on poor land and falls early. Tried in a scratch copy and not adopted, since the user asked for a plain lot: keeping starts 10, 14 or 18 hexes apart does not bring the early endings back down (hard 42-47% before muskets, medium 36-41%); drawing only from land worth 9 or more does in part (hard 31 / 34 / 34, median 350; medium 38 / 23 / 39, 301); 14 apart and worth 9 together, hard 30 / 38 / 33, 408; medium 25 / 31 / 44, 375. The rivals were trained on the old starts.
- **The large world (decision 181).** `WORLD_SIZES.large` is 104 × 74 = 7,696 hexes. The share of land is the same on every size, but the ice and the open water at the poles take the same rows of any world, so the size was found by measuring: over 40 worlds the large one has 3,231 hexes of land to the standard's 2,162, 1.495 times (102 × 74 gave 1.465). It is the third choice in the New world window and in the page address (`size=large`). Six medium rivals on large worlds, 28 games: 0 / 29 / 71, half the games run all 600 turns, 16 with no winner, and the leader's cities have 2.9 citizens at turn 200 and 8.3 at turn 500. `tools/study.ts` now takes `STUDY_SIZE=large` and `STUDY_NATIONS=6`.
- **Checked:** 694 tests pass (two rewritten for the starts, one new for the large world's land); the site builds; a large world opened in the preview pane with the player's units in place and no errors. Not checked: how long the rivals take over a turn late in a large game in the browser, and a game played by hand from a start alone on a continent.

**After 1.0: the sounds in the manner of an early-1990s PC (9 December 2026; published the same day on the user's "Yes, publish").** The user: "lets add civ 1 sound effects". The sounds of that game are its makers' recordings and cannot go into this one. Asked what to do instead, the user chose original sounds in the manner of a PC of 1991, and named what should have one: "movement, defending an attack, getting killed, bombing", fights by weapon, and city events. `src/ui/sound.ts` now has 27 sounds in place of 12, all made in the browser from square beeps, runs of them and bursts of hiss, none copied: a move by how the unit travels (`moveSound`: on foot, mounted, on wheels or tracks, by sea, by air); a fight by the weapon that attacks (`fightSound`: blades and bows, guns, cannon, from the air); a bomb falling on a city; an attack won, or failed with nothing lost; a unit of yours holding against an attack, and one destroyed; a city taken by you, and one of yours taken or razed; and at the start of a turn one sound for its news, the worst first (disorder, a unit lost for want of upkeep or Food, a discovery, a celebration, something built, a city grown). A square note is on and off at once, as a speaker with one loudness makes it. Checked: 692 tests pass (two new, for the two choices); every sound was rendered in the preview pane and is neither silent nor broken, the longest 1.3 seconds. Nobody has listened to them yet: I cannot hear.

**After 1.0: published again on 9 December 2026.** The user, told that the live game was two days behind and asked whether to play the local build first: "please update to the local current build", and then "no checks, just publish it". Everything below marked "built, not published" for decisions 171 to 178 went out with it: science by strategy and celebrating cities, the faster engine, the three trained players as the game's rivals, the first age for settling, spears at Defense 3, aircraft that fly away, count their attacks and pay to refuel, aircraft over the map, cities side by side, and the rivals keeping theirs 4 apart. The six-nation check was not run, on the user's word; the last full run before it was 690 tests passing and the site building. The rivals are as trained before decisions 174 to 178, with `cityGap` set and not trained.

**After 1.0: the first age for settling, the bots as the game's rivals, and the training of 9 December 2026 (decisions 172 to 178; built, not published).** Done overnight on the user's word ("You have 8 hours to train and to adjust the settings of the game"; "do everything that you need to do to get a good result by late morning"). Every choice here is the user's to keep or undo; nothing is committed or pushed.

- **What training found first.** Round 1 of the day (drift, 260 generations) under the rules as they stood: its best player built a horse first and walked into a neighbour's empty capital. The first nation was out at turn 20 (median); 99% of the cities lost before turn 150 had no soldier in them and 2% fell after a fight. No number alone made holding a city pay: Attack and Defense by age, unit prices, upkeep (with none at all a player that held its cities scored 0.36 against the rusher), starting money. With a Defender to begin with, the first age's Attack halved and the first two ages' Defense half as much again, holding was even with rushing (0.50). Round 2 on those numbers found the next: lances, 5 discoveries in, into empty cities around turn 100 (55% of its mirror games over before muskets, 40% before turn 100). I then tried a rule that kept a nation from an age's discoveries until it knew some of the age before; the user asked "are you changing the tech tree or just making an arbitrary rule about when the bots can discover stuff?", and it came out again for changes to the tree.
- **The rules now (decision 172).** `START_DEFENDERS` (`src/data/soldiers.ts`) is 1: `startGame` (`src/engine/game/start.ts`) places every nation's Settlers and then every nation's Defenders with clubs, so the Settlers keep the ids they had; neither has a home, so neither costs anything. The weapons of the first two ages (`src/data/weapons.ts`), Attack/Defense: club 1/2 (was 1/1), spear 1/5 (1/3; put back to 1/3 the same morning, decision 174), bow 2/2 (2/1), chariot 2/2 (4/1), horse and javelin 1/2 (2/1), sword 4/3 (4/2), pike 1/6 (1/4), catapult 5/2 (5/1); the galley is as it was. Three discoveries (`src/data/discoveries.ts`): the stirrup needs Riding and the Feudal levy, the crossbow Bowmaking and the Feudal levy, Gunpowder the Feudal levy and Scholarship. Discoveries a nation must have to make each, itself counted: lance 10 (was 5), crossbow 10 (5), musket 13 (10), standing army 14, sabre 16 (13), cannon 18 (15); from rifling (24) on nothing moves. The manual's first turns tell the player to fortify the Defenders in the first city. Tests: the start (Settlers, then Defenders, their ids, no home); the new numbers; that the lance, the crossbow and the musket need the Feudal levy.
- **The rivals (decision 173).** `RIVALS_ARE_BOTS` (`src/data/nations.ts`) is the one switch. `setupFor` (`src/ui/setup.ts`) passes `bots` to `startGame`, which gives every rival the table of its grade from `TRAINED_BOTS` (`src/engine/bots/trained.ts`: easy, medium, hard; written by `node tools/install-bots.ts <easy> <medium> <hard> [note]`, never by hand). `game.bots` is saved with the game, so a saved game keeps its rivals and a game from before keeps the old ones. Tests: the three tables are whole; a game set up so gives each rival the table of its grade and the player none; a game not set up so has the old rivals; the app's own start has bots and they play.
- **The bots.** `military.homeGuards` (`src/engine/bots/table.ts`; `guardsFor` in `military.ts`; 0 or 1 in `tools/numbers.ts`): the units that hold a nation's first city if that is more than a city's guards. At 1 the Defender it begins with stays home; at 0 it goes out with the rest. Measured, 1 against 0 for three players: 0.496, 0.525, 0.503 (120 games each), and with it no capital stands empty at turns 10 to 140 where every one did at turn 10. A test plays 12 turns each way. `researchFor` (`government.ts`) is `runScience`'s choice of a discovery, kept for a nation while what it knows, the wonders, its government and its table are the same: the same games to the digit.
- **Tools.** `node tools/league.ts versus <workers> <worlds> <table> <table> [...]` sets pairs of tables against each other for the record (0.5 is even) and trains nothing. `BATTLE_SIM_TUNING` (`src/data/tuning.ts`) has `startTreasury`, `unitSupport` and `celebration` beside the rest, for tools only: in the game each is plain. `tools/study.ts` plays standard worlds with `STUDY_SIZE=standard`. Drift training has three changes (the top of `tools/league.ts`): `DRIFT_CHECK`, told of under the rounds; a number whose step is more than the push (a switch, a count of guards: 17 of the 63) is pushed a whole step in some generations only, where it was pushed every time and decided most games; and `DRIFT_GUESTS` seats tables that stand still in every third world.
- **Tried and not kept.** A guard in every city: 0.33 against the same player without, and two guards 0.21 against one (80 games each). A guard more in cities within 4, 6 or 9 hexes of another nation's city: 0.45, 0.48, 0.40. A guard only in cities of 4, 6 or 9 citizens and more: 0.50, 0.45, 0.46. So under decision 168's upkeep the play that wins holds the first city and no other, and meets raiders in the field: of the cities lost before turn 150, 83% had no soldier in them, and the leader's mirror games make 0.4 Defenders a game among 340 units. It is the upkeep and not the price: with no upkeep at all a guard in every city is even with none (0.51), at half prices with the upkeep it is 0.36. With a tools-only rule that a city with a unit standing in it keeps one of its units for nothing (`freeAtHome` in `src/data/tuning.ts`), one guard everywhere is even (0.50) and two lose (0.41); the leader holding every city under that rule, untrained for it, in 64 mirror games: 43 Defenders made a game, 672 and 561 attacks on Defenders in the third and fourth ages (196 and 40 without), and endings 2/56/42 with the game over at turn 405. Civ 1 itself keeps military units for nothing under its first government (the CivFanatics Civ 1 FAQ on cities: under Despotism "free military support", under the others "1 shield per unit"; a Freeciv forum thread puts it at as many units as the city has citizens, which I could not confirm for Civ 1). With that for a chiefdom (`freeBySize`, tools only) a guard in every city scores 0.41 where it scores 0.29 as the game is, and two 0.33 against one: better, and still not the play that wins, since the guard is paid for from the kingdom on. Decision 168 is the user's, so the game is as it was; this is the first thing to ask them. Farmland with 1 Food less: the top nation's cities 3.8, 7.2 and 8.8 citizens at turns 300, 400 and 500, and bombers in 16% of the endings. No celebration at all: the same sizes to turn 400.

- **The rounds** (`day-9/round-1` and so on; each `progress.txt` has every tenth generation). Round 1: the old rules, 29 minutes, 24,960 games, stopped for the horse rush. Round 2: the Defender and the first numbers, 9 minutes, 14,400 games, stopped for the lance rush. Round 3: the rules as they now are, stopped after 5 minutes because every capital stood empty at turn 10 (the Defender went out with the rest), then run again with `homeGuards` for 37 minutes and 44,514 games: the three lines scored 0.56, 0.62 and 0.96 against the tables they began the round with and 0.87, 0.85 and 0.89 against the day-8 yardstick (`players/day-8-round-3.json`). Round 4: the leader twice and the second line, with the two changes to drift and four guests (the leader made to hold every city, round 1's raider, yesterday's champion, round 3's third line), 42 minutes, 52,002 games: the leader's two lines 0.62 and 0.57 against their start (0.62 and 0.62 over 120 games each) and 0.94 against the yardstick; the second line lost ground (0.34) and was dropped. Round 5: the same again from round 4's two best, 42 minutes, 41,250 games, and no gain: the three lines scored 0.46, 0.50 and 0.35 against round 4's leader (120 games each). A line that has stopped gaining wanders off by chance, so drift got a check (`DRIFT_CHECK`): every so many generations each line plays the table it last kept and goes back to it unless it holds its own.
- **Where training stopped.** Round 6 began with the check on: after 60 generations the three lines scored 0.44, 0.44 and 0.50 against the tables they started from and went back to them. With this push and rate the lines are at the top of what drift can find, so the round was stopped there. The three best tables, on fresh worlds (160 games a pair, 280 with the earlier ones): round 4's third line 0.55 against round 4's first and 0.51 against round 5's second. The hard player is round 4's third line, kept as `players/day-9-round-4.json`.
- **A last test, one number at a time** (the scratch `sweep.ts` and `sweep-run.sh`; `versus` on 14 cores). 113 copies of the hard table, each with one of its 63 numbers moved up or down by its step, or by 15% of its range where it has none, each played against the table as it is: 80 games each (9,040 games, 12 minutes), then the 12 best again on 150 fresh worlds (300 games each). None held: 0.47 to 0.52. So no single step makes the hard player better, which agrees with rounds 5 and 6. What costs it most: going on a planned campaign (0.37), waiting until two units have massed before it attacks a city (0.37), a guard in every city (0.38), stopping at a republic (0.39). Everything else is within 0.06 of even, and 36 of the 113 moves changed no game's winner at all (among them every number for ships, aircraft and walls, and the worth of roads and of settling). `versus` now plays standard worlds with `VERSUS_SIZE=standard`. The same 113 copies on standard worlds (32 games each, 3,616 games, 14 minutes), and the 6 best again on 60 fresh standard worlds (120 games each): 0.46 to 0.51, so none held there either. What costs most on standard worlds: stopping at a republic (0.19), a planned campaign (0.32), no weight on Food (0.36), a guard in every city (0.39). Last, the three tied tables blended number by number, two at a time and all three, against the hard table (200 games each): 0.49, 0.51 and 0.44. Training ended there, at about 13:00 UTC, two and a half hours before the time allowed was up.
- **The three players installed** (`node tools/install-bots.ts players/bots-first.json players/day-8-round-4.json players/day-9-round-4.json`). Easy: the table the bots began training with. Medium: the champion of 8 December. Hard: the above. Hard against medium 0.93, against easy 0.97; medium against easy 0.88 (100, 100 and 60 games). Against today's own earlier stages the hard one scores 0.66 (round 3's second line), 0.78 (the leader round 3 began with), 0.88 (round 1's raider) and 0.90 (round 2's leader). The other choice for the medium one is the leader round 3 began with (`day-9/round-3b/start-2.json`): 0.86 over yesterday's champion and 0.95 over the easy one, so the steps would be 0.95 and 0.78 where they are 0.88 and 0.93; it raids as the hard one does, and yesterday's champion plays the longer game, so the middle level kept that. The six-nation check (24 games on standard worlds, the new hard player in three seats against the published game's hard rival in three): 0.978, 16 won, none lost, 8 with no winner by turn 600.
- **The goals, on 64 mirror games of the hard player on small worlds** (the form the baseline was measured in). Endings before muskets, muskets to bombers, with bombers: 16/48/36% (the user's 22/48/30; round 4's first line 20/48/31, round 5's second 19/45/36). The nation ahead on score at turn 150 lost 34% of the games that went on and had a winner (the goal 20 to 30; the other two 27 and 34), at turn 100 34%, at turn 200 18%. Over before turn 100: 3% (2 games); median game 368 turns; no winner by turn 600 in 21. First nation out at turn 100 (median, to the nearest 25), 3.2 nations left at turn 100, 2.6 at 150, 2.4 at 200 (yesterday's champions under today's rules: 3.4, 3.0, 2.3). Attacks on a city won, by the age of the attacker's weapon: 39% (second), 50%, 68%, 90%, 84% (sixth). The ages as they come (median turn learned): iron working 34, the feudal levy 89, the stirrup 101, gunpowder 151, the railroad 233, steel 272, tracked vehicles 318, flight 442. Weapons first made: sword 42, lance 109, sabre and pistol 159, field gun 282, armoured car 291, tank 321, modern tank 343. In the last 50 turns of the 28 games past turn 400, 84% of attacks were made with sixth-age weapons. Science of the most against the least in a game: 1.3 to 2.0 times with the same player in every seat, 2.0 to 2.8 times among round 3's three different lines.
- **What the hard player's game is like, beyond the goals.** It fights with what moves: of 491 units made a game by the four nations, 212 are modern tanks, 88 sabres with pistols, 77 Settlers, 22 field guns, 21 swords, 18 lances, 17 armoured cars, 12 tanks; 0.1 are Defenders, and it makes no aircraft: its `aircraft` number drifted to 0, where round 3's leader made 20 a game. The number is neutral to winning: the same table with it at 5 or 10 makes about 21 aircraft a game and scores 0.500 against the table as trained on small worlds (120 games each, every world's two games ending the same way) and 0.487 on standard worlds (32 games). Flight is learned at turn 442 (median, by 45 of 256 nations), after most games between such players are decided. It is left as trained: a number set by hand for the look of the late game is a behaviour chosen for a goal. Pikes, crossbows, muskets and rifles are not made at all. Cities change hands often: 28.5 taken or razed a game, 11 of them before turn 150 (the medium player's games: 36 and 4); in 16 games looked at closely, 88% of the cities lost before turn 150 had no soldier inside. This follows from the guard findings above and is the first thing for the user to judge.
- **What each grade of player uses, in its own mirror games** (a game's four nations together). Easy (32 games, median 600 turns: its games seldom end): 153 Settlers, 61 Defenders (spears and muskets), 84 lances, 23 swords, 10 vehicles and ships; temples, courthouses and market halls; 8 wonders. Medium (64 games, median 402 turns): 148 modern tanks, 55 sabres with pistols, 30 crossbows, 29 Rangers, 21 aircraft, 2 Defenders; every building but the Fortress, libraries and universities most of all (30 and 26); 11 wonders. Hard (64 games, median 367 turns): as listed above; no library, no university, no courthouse and no wonder at all (its `wonder` number is 0 and its `science` 0.11, where the medium one has 0.70 and 1.27), and its discoveries come from the Trade of many cities and from the cheaper price of what others know. So the best player does without the Defender, the wonder, the school and the aircraft, and on small worlds, where all the training is done, that is winning play. The hard table with a guard in every city scores 0.38 against itself as trained (80 games). With the medium player's `science` alone it scores 0.49, with its `wonder` alone 0.50 (80 games each), and with both and `aircraft` 5 together 0.41 (120 games; 0.39 against round 5's second line, where the table as trained scores 0.49), building 8.5 wonders, 26 libraries and universities and 11 aircraft a game. On standard worlds, the app's usual ones, the same three together score 0.48 against the table as trained (64 games, 27 of them with no winner by turn 600): there the longer game pays the building back, and neither way of playing wins more. Nothing was changed for this. It is the second thing for the user to judge, and it goes with the first: a city nobody holds is worth raiding, and on a small world raiding pays sooner than building. It also says the hard player is the best on small worlds and no better than a builder on standard ones; a later training could play some of its games on standard worlds (they take about four times as long).
- **The steps between the grades are large.** One easy player among three medium ones scored 0.000 a seat over 96 games (it won none of the 82 that ended). The levels soften this with their mixes (two easy and a medium at the second, two medium and a hard at the fourth), and the app's usual level is still the third (three medium rivals). Every level is harder than the published game's: the easy player scores 0.64 against the published medium rival and 0.44 against the published hard one, the medium player 0.78 against the published hard one (80 games each), and the hard player 0.978 against it in the six-nation check. Whether the first level is still easy enough for a new player is for the user to try.
- **The two trial upkeep rules, trained** (tools only: `freeAtHome` and `freeBySize` in `src/data/tuning.ts`; `day-9/probe-free-guard` and `day-9/probe-civ1-support`; 45 minutes on 7 cores each, 20,556 and 23,148 games, three lines: the hard player holding every city, the hard player as trained, and round 4's first line holding every city). Before training, the installed hard player with a guard in every city against itself as trained: 0.38 as the game is (small worlds, 80 games) and 0.36 on standard worlds (48 games); with a city that has a unit in it keeping one unit for nothing, 0.55 and 0.56 (120 and 48 games); with a chiefdom's city keeping as many as it has citizens, 0.33 on standard worlds. One raider among three holders under the first rule scores 0.23 a seat and one holder among three raiders 0.20 (80 games each; 0.30 and 0.22 as the game is). After training under the first rule one line still holds every city and two do not, and they are even (the holder 0.51 and 0.52 against the other two, 120 games each); against the installed hard player under that rule they score 0.44, 0.52 and 0.52. In its own mirror games the holder makes 67 Defenders a game, fights 1,071 and 733 attacks on cities in the third and fourth ages, and ends 6/45/48 with the median game 445 turns and 8 cities lost before turn 150; the line that does not hold ends 25/55/20, median 245 turns, with 21 lost before turn 150. Under the second rule all three lines gave up their guards. So the Civ 1 form of free support does not bring the guard back, and the first rule makes holding as good as raiding and no better: under it training goes either way. The game is as it was.
- **City sizes.** The rules of Food and mood are as they were. The top nation's citizens a city at turns 100, 200, 300, 400, 500: yesterday's champion under today's rules 2.9, 3.7, 6.5, 9.9, 15.6; the hard player 2.0, 5.0, 8.1, 14.8, 19.4. The new players farm and build more (Food to spare a city at turn 300: 7.4 against 2.1; Production a city at turn 400: 13.6 against 5.2), and three cities in four are held back by mood, not Food. The user asked for city sizes to stay; I left the rules alone because a player's own cities grow by the rules, and say so for the user to decide. The one lever measured, farmland with 1 Food less, is under "Tried and not kept".
- **On a standard world, the app's usual one** (48 mirror games each, four nations). The medium player: 27 of 48 with no winner by turn 600 (the highest score then takes the game); of all 48, none ended before muskets, 17% between muskets and bombers, 83% with bombers; the nation ahead at turn 150 won 76% of those that had a winner. The hard player: 24 of 48 with no winner by turn 600; 2%, 38% and 60%; the nation ahead at turn 150 won 52%; 52 cities taken or razed a game, 10 of them before turn 150; with a guard in every city it scores 0.36 against itself as trained (48 games), as on small worlds. Training and every goal above are on small worlds: on standard ones half the games run their whole 600 turns.
- **Testing a player who only ends turns** (the user's question of 8 December): the rivals hold their fire while a talk of theirs waits for the player's answer, as the app makes the player answer before anything else, so a test that never answers shows rivals that never attack. Answering yes to everything, with the players as installed and four small worlds each, a player with one city is out at turn 52 to 73 against three hard rivals, 82 to 109 against three medium ones, and against three easy ones is out at turns 88 and 192 in two worlds and still there at turn 385 in the other two; with the first Defenders dug in it is the same against the hard ones and 77 to 146 against the medium ones. So the manual's first turns now end with a step on holding the cities a rival can reach with spears.
- **The same test at the mixed levels** (Defender dug in, yes to every offer, four small worlds): at the second level out at turns 121, 134 and 149 and still in at 219 when a rival won; at the fourth out at turns 77 to 132.
- **Checked at the end.** 679 tests pass, the slowest 0.97 s (`npx vitest run`); `npx tsc --noEmit` is clean; the site builds. In the preview pane, with the three players installed: a new game at the top level on a small world, the first city founded with the Settlers, the Defenders with clubs fortified in it, discoveries chosen, eleven turns ended with the rivals playing theirs, the city grown to 2 and the Defenders risen to Veteran; no error in the console from that page load; the manual's tenth step shown in the How to play window. The pane was in the background, so only still pictures were looked at. No file names the user or their folders. Nothing is committed or pushed.
- **After the report: spears at 3 again (decision 174).** `src/data/weapons.ts`: the spear 1/3, the pike 1/6 as it was. The manual's tenth step now says clubs and spears do not hold against swords and pikes do: Bronze working, then Drill. Tests: the spear's numbers, the pike twice the spear, and the fortified spear in `tests/ai.test.ts` (6.75 and 4.5); 679 pass. Every figure above this bullet was measured with the spear at 5. By the yardstick of decision 164 (a Veteran attacker, an Elite Defender fortified in a city): a sword wins 43% against the spear and 28% against the pike, a crossbow 68% and 51%, a lance 70% and 53%.
  - *The three players as installed, with the spear at 3* (`versus`, 100 games a pair; mirrors on the worlds of the studies above). Hard against medium 0.944, medium against easy 0.938, hard against easy 0.993 (0.932, 0.88 and 0.965 before). The hard player against itself, 64 games: endings 25 / 44 / 31 (16 / 48 / 36 before; the goal 22 / 48 / 30), the leader at turn 150 lost 31% (34%), median 299 turns (368), 18 with no winner (21), 1% over before turn 100, 11.5 cities taken before turn 150 (10.9). It still makes 0.1 Defenders a game, and 58% of its nations now learn Drill, at turn 132 (17%, at 490). The medium player against itself: 8 / 33 / 59, median 397 turns, as before.
  - *What it did to the easy player, which nobody chose.* The bots value a discovery by how much better a weapon it brings, and with the club at 2 (decision 172) a spear at 3 is one point better. The easy player learns Bronze working at turn 157 (median; 25 with the spear at 5), so the Feudal levy at 239 (132) and the stirrup at 308 (175); it guards with clubs (35 a game, 7 spears; before 6 and 32), makes 48 lances (84) and takes 6.5 cities a game (21.6); 26 of its 32 games have no winner by turn 600 (22). A control with the spear at 5 on the same worlds gave the old figures exactly, so the change is the cause. The medium player learns Bronze working at turn 76 (12) and Iron working at 105 (59). The first two levels are so easier than the report said.
  - *Three ways out, tried in copies of the tree with the same players, nothing built* (`versus` 100 games a pair; the hard mirror 64 games, the easy one 32). Club 1/1: the easy player learns Bronze working at turn 6 and takes 25.4 cities a game; hard against medium 0.837, medium against easy 0.794; hard mirror 17 / 42 / 41, the leader at 150 lost 19%, the first nation out at turn 75 (median; 100 as the game is), 1% over before turn 100. Club 1/1, bow 2/1, horse and javelin 2/1 and chariot 4/1 (the first age as before decision 172, the starting Defenders kept): Bronze working at 6; 0.896 and 0.711; hard mirror 28 / 41 / 31, the leader lost 14%, 1% over before turn 100; a chariot would beat the starting Defenders with clubs 64% of the time, so training might find the rush again. Horse 2/1 and chariot 4/1 with the club at 2: Bronze working at 105; 0.858 and 0.829; hard mirror 23 / 52 / 25, the leader lost 23%, 3% over before turn 100. With 64 games the shares of endings are give or take about 6 points and the leader's about 8, and the players were trained on decision 172's numbers: only a round of training shows the best play under others. Asked which, the user did not answer, so the club stays at 2.
  - *Aircraft, noted by the user the same morning and left as it is for now:* "I don't think the attack of a bomber needs to be nearly as high, because bombers and fighters are able to attack cities, and if they lose, they don't die... that might be smart to leave it as is for now, but it will be a thing we need to change." As built, in the published game too, an aircraft that loses its attack or its bombing run is shot down and gone (`fallenIn` in `battle.ts`, `bombCity` in `air.ts`, and the test 'is one fight' in `tests/air.test.ts`). What is true is that it seldom loses: a Regular bomber (Attack 225) wins 78% against Elite Defenders with assault rifles fortified in a city, 70% against an Elite anti-aircraft gun and 64% against a jet fighter that comes up; a jet bomber (263) 81%, 73% and 68%; a Fortress is no help against either, where it takes a modern tank from 72% to 53%. The user then recalled decisions 33 and 34, and decision 175 followed the same morning (the next bullet).
- **Aircraft that lose fly away, count their attacks and pay to refuel (decision 175; built, not published).**
  - *The rule.* An aircraft that attacks a hex or bombs a city and loses to a ground unit or a ship is unharmed: nothing happens, it is back at its base and has flown for the turn, and the unit that beat it has won nothing (`fliesAway` in `src/engine/units/unit.ts`; `fallenIn` and `attackHex` in `battle.ts`; `bombCity` in `air.ts`). Only another aircraft (a fighter that comes up, or one that is the best defender of the hex) or an anti-aircraft gun shoots it down. A win is as it was: the defender falls, or the city loses a citizen.
  - *Attacks.* `AIRCRAFT_ATTACKS` (`src/data/weapons.ts`): biplane 2, fighter 2, bomber 3, jet fighter 3, jet bomber 4, my starting numbers. Every attack and every bombing run, won or lost, is one (`fired` on the unit, absent in older saves and read as none; `attacksLeft`). With none left an aircraft neither attacks nor bombs, a fighter does not come up to meet an attacker, and it can still change its base. Coming up to meet an attacker is none of a fighter's own attacks. An aircraft still flies once a turn.
  - *Refuelling.* It costs the weapon's price in money (`REFUEL_MONEY` 1 a point in `src/data/economy.ts`; `refuelPrice` in `game.ts`): biplane 80, fighter 140, bomber 220, jet fighter 240, jet bomber 260. It is done by itself when the aircraft is back at its base with no attacks left, if its nation has the money (`refuelled`); if not it waits, and is refuelled after the income of the first turn its nation can pay, the oldest aircraft first (`refuelSide`, from `startSide`; the turn event `refuelled`). The rule is the same for the player and the rivals.
  - *On screen.* The aircraft's card shows its attacks left, or that it needs so much money to refuel; its orders say the rule. A lost attack that does no harm is played on the map with no burst and the aircraft turning back (`playClash` takes `spared`), and a line says who drove it off; a line says what a refuel cost, or that the aircraft waits for the money. The weapon cards say the attacks and the price, and the manual's Aircraft page the whole rule.
  - *The rivals.* Nothing of theirs was changed: they attack and bomb at the chances their tables ask (`attackAt` and `bombAt`: 50 and 50 for the medium player, 48 and 40 for the hard one, which makes no aircraft), which were trained when a lost attack cost the aircraft. They pay to refuel as the player does. Only training will show how they should fly now.
  - *Measured* (the three players as installed, the worlds of the studies above). Hard against medium 0.944, medium against easy 0.938, hard against easy 0.993: as before. The hard player's 64 mirror games are the same games to the turn, as they must be with no aircraft in them. The medium player's: 8 / 33 / 59, median 397 turns, 17.8 aircraft a game (18.0), and 59 of the 1,223 attacks of its last fifty turns by aircraft (71 of 1,164): aircraft come late (Flight at turn 442) and are few, so the rule moves nothing yet.
  - *Checked.* 683 tests pass (four new: shot down only by a gun or an aircraft; the attacks and the refuel on landing; waiting without money and the start of a turn; a bombing run as an attack; two rewritten); the types check. In the preview pane, in a scene set up in a test game: a bomber on its last attack won, and its nation paid 220 of 500 and the card read 3 of 3 again; a Conscript biplane lost to Elite Defenders with assault rifles, was back at its base unharmed with the enemy still standing, and its card read "No attacks left: needs 80 money to refuel" with 30 in the treasury; no error in the console.
  - *Changed by decision 176, below:* an aircraft is no longer back at its base after an attack, and no longer flies once a turn. The outcome of a lost attack, the count of attacks and the refuel at a base stand.
- **Aircraft over the map (decision 176; built, not published).**
  - *The rule, the user's numbers.* Movement and turns in the air (`movement` and `AIRCRAFT_TURNS` in `src/data/weapons.ts`): biplane 6 and 1, fighter 8 and 2, bomber 8 and 3, jet fighter 14 and 2, jet bomber 10 and 4. An aircraft flies a hex for each point of Movement, over land, sea and every unit, and stays where its move ends: in the air (`aloft` on the unit, the turns it has ended there since it left its base; absent at a base), or landed if that hex is a base with room, a city of its nation or a carrier of it. At the end of its nation's turn an aircraft in the air over a base lands; one that has ended the last of its turns away from a base is lost (`runsOut`, `restSide` in `src/engine/game/game.ts`). At 1 turn it must land in the turn it takes off; at 3 it may end two turns out and must land in the third. It attacks only the hex beside it, each attack for 1 Movement, as many as it has attacks and Movement left; bombing a city is the same, from beside it (`canAttack`, `attackHex` in `battle.ts`; `bombCity` in `air.ts`; `flightOf` and `flyOnce` in `movement.ts`). It is refuelled only at a base.
  - *In the air.* An aircraft in the air stands on no hex: units move and fight under it as if it were not there, it defends nothing, and nothing but a fighter or an anti-aircraft gun can attack it (`unitsAt` leaves it out; `aloftAt`, `allAt`; `strikesAir` in `unit.ts`). Fighters still come up to meet an attacker, from a base or from the air, within their Movement.
  - *Mine, within the user's answers; each is theirs to change.* (1) A fighter or a gun that attacks a hex with enemy aircraft in the air over it fights the best of those first. (2) That fight is one against one: the aircraft falls alone and nothing on the ground is touched. (3) The gun has its +200% against aircraft on Attack too, attacks only from land, and is lost like any attacker if it loses. (4) An aircraft may fly over anything and may not end its move over another nation's unit or city. (5) The hexes marked for a selected aircraft are those it can still get home from in its turns; a click on a hex further off that it can reach still sends it, and it is then lost. (6) Sight is unchanged, 1 hex, and it flies only over land its nation has explored, like every unit. (7) The attacks between refuels are still my numbers of decision 175.
  - *The rivals.* Their flying was rebuilt for the rule and nothing else: an aircraft looks at what it can attack this turn from a hex beside it and still get home in its turns, attacks at the chances its table asks (`attackAt` and `bombAt`, untouched), then flies to the base it reaches or toward one (`strikesFor` and `wayHome` in `src/engine/ai/sortie.ts`; the wing loops in `bots/military.ts` and `ai/skirmishAi.ts`). One that attacked nothing moves to a base nearer the front.
  - *On screen.* An aircraft in the air is drawn lifted over its shadow, above whatever stands under it, and is its own stack to click. Its card says how many turns it has to land. Bases it can reach are ringed green; a base with your own units in it is entered by right-click, as for every unit. Lines say when it has no attacks left, when it lands and what the refuel cost, and when one is lost for staying out. The weapon cards and the manual's Aircraft page say the Movement, the turns and the rule.
  - *Measured* (the three players as installed, cities still four apart, in a copy of the tree). Hard against medium 0.944, medium against easy 0.938, hard against easy 0.993: as before. The hard player makes no aircraft and its 64 mirror games are the same games. The medium player's: 8 / 31 / 61 (8 / 33 / 59), median 397 turns, 17.8 aircraft a game. Its aircraft attacked 138 times in the 64 games and won 86% (107 times and 78% before); 86 times one ended a turn in the air; of 1,142 made, none was lost for staying out. The rule moves nothing in where the players land: aircraft come late and attack little, as before.
  - *Checked.* The air tests were rewritten (35 pass: flying out and staying, landing, running out of turns, attacks from beside, a gun and a fighter against an aircraft in the air, the carrier, bombing, the rivals' wing). In the preview pane, in a scene set up in a test game: a bomber flew three hexes out and its card read "In the air: must land at a base within 3 turns"; it was drawn lifted; beside an enemy unit it attacked and won for 1 Movement; with no attacks left a line said it must land; it landed in its city and 220 of 500 was paid. No error in the console.
- **Cities side by side (decision 177; built, not published).**
  - *The rule.* A city may be founded on any land a city can stand on that has no city on it, the hex beside another city included (`cityBar` and `canFound` in `src/engine/map/development.ts`; the "too close" bar and its cache are gone). `SETTLEMENT.minGap` now only spaces the cities of the map's own planning. Two cities side by side share the land round them as cities near each other always did: a hex is worked by one city. The manual says it. Tests that leaned on the spacing to leave no site were given worlds with truly none.
  - *Measured: the rivals as installed* (64 mirror games each, 32 for the easy player; the same worlds as above; before is with decision 176 and the old spacing). The rivals choose a site by the land round it and nothing in them weighs a city next door, so they found on every good hex.

    | | Hard, before | Hard, after | Medium, before | Medium, after |
    |---|---|---|---|---|
    | Endings: before muskets / muskets to bombers / with bombers | 25 / 44 / 31 | 16 / 84 / 0 | 8 / 31 / 61 | 6 / 80 / 14 |
    | Median length, turns | 299 | 281 | 397 | 332 |
    | Top nation's cities at turn 200, 300, 400 | 17, 18, 18 | 47, 79, 111 | 17, 20, 23 | 29, 65, 102 |
    | Its citizens a city at 200, 300, 400 | 5.0, 8.4, 15.9 | 2.2, 1.8, 1.8 | 3.4, 6.0, 9.4 | 2.4, 2.0, 1.9 |
    | Its citizens in all at 300, 400 | 146, 278 | 145, 196 | 121, 204 | 136, 186 |
    | Discoveries the top nation ends with | 37.2 | 27.7 | 46.9 | 32.5 |
    | Settlers made a game | 73 | 173 | 93 | 162 |
    | Cities taken or razed a game | 29.8 | 63.7 | 29.2 | 68.9 |
    | Leader at turn 150 loses | 31% | 24% | 32% | 37% |

    The modern age goes: the hard player made 193 modern tanks a game and now makes 1; the medium player made 17.8 aircraft and now 0.4, and 53 libraries and universities and now 11. The easy player: 3.2 citizens a city at turn 300 became 2.2, and 2 of 32 games had a winner by turn 600 against 6. Between the grades: hard against medium 0.813 (0.944), medium against easy 0.874 (0.938), hard against easy 0.987 (0.993).
  - *The control: is packing the play that wins?* No. In a scratch copy a player was given a number for how far apart it keeps its own cities, and played the same player without it, under the new rule (100 games each, give or take 0.04). Keeping 4 apart, the old spacing, beats packing: 0.808 for the hard player, 0.713 for the medium. Against 4 apart: 2 apart scores 0.280 and 0.290, 3 apart 0.433 and 0.391, 5 apart 0.358 and 0.514. So the game does not reward a carpet of small cities; the rivals do it because the rule used to space them and their own numbers never had to. The control is not in the game.
  - *Mended by decision 178, below.*
- **The rivals keep their cities apart (decision 178; built, not published).**
  - *What it is.* No rule of the game: `cityBar` and `canFound` are as decision 177 left them, and the player's Settlers found on the hex beside a city. The computer's nations ask one thing more of a place before they choose it, that no city, their own or anybody's, is nearer than so many hexes (`hasRoom` in `src/engine/map/development.ts`). For the three bots it is a number of their tables, `cityGap` in the cities' numbers, 4 in the first table and in the three installed players (`src/engine/bots/table.ts`, `trained.ts`; `sitesFor` in `colonies.ts`, `bestSite` and the first city in `cities.ts`), with a range of 1 to 6 for training (`tools/numbers.ts`); a table of a game saved before it is read as 4 (`cityGapOf`). The older rivals use 4 as it stands (`RIVAL_CITY_GAP` in `src/data/cities.ts`; `siteNear`, the first city and the colonies in `src/engine/ai`).
  - *Why it is theirs to do.* It is the play that wins, measured before it was built (the control under decision 177): 4 apart beats packing 0.808 and 0.713, and beats 2, 3 and, for the hard player, 5 apart.
  - *Measured.* With it the three players land where they did before decision 177, game for game: hard against medium 0.944, medium against easy 0.938, hard against easy 0.993; the hard player's mirror 25 / 44 / 31, median 299 turns, 15.9 citizens a city at turn 400; the medium player's 8 / 31 / 61, median 397, 17.8 aircraft a game; the easy player's 3.3 citizens a city at turn 400.
  - *Checked.* 690 tests pass (three new: the older rival's Settlers go further off from a hex the rules would let them found on; a bot founds no nearer than its number and beside a city with the number at 1; a table without the number reads 4); the types check and the site builds.
  - *Open.* A player may now pack cities where the rivals do not. Whether that pays against them has not been measured: the control says it does not between rivals.
- **What pays and what does not: the buildings, the garrison and the aircraft, measured (9 December 2026; nothing changed).** The user, asked what should come next, agreed to measure what each building returns against its cost and upkeep.
  - *What the rivals build.* The hard rival builds about 173 buildings a game among its four nations, every kind but four: no Library, no University, no part of the Fortress, and no wonder; nor any aircraft, nor a unit to hold a city (`guards` 0). The medium rival builds schools (53 a game), wonders (10) and aircraft (18), and no Fortress and no garrison either.
  - *One thing at a time* (a rival with one number of its table changed against itself unchanged, two nations each, 100 games, give or take 0.03; 0.5 is no difference). Schools: the hard rival with them 0.454 and 0.431; the medium rival without them 0.613. Wonders: the hard rival with them 0.41; the medium rival without them 0.305, so they pay for one and not the other. A unit to hold every city: 0.343 hard, 0.284 medium. The Fortress, with its number raised until it is built: 0.365 and 0.100 hard, 0.216 with a garrison, 0.148 medium. Aircraft: none, some or many makes no difference to the medium rival (0.501, 0.500), and the hard rival is not at Flight before its games are over. Rangers: 0.490.
  - *On paper.* A city of these games makes 2 to 3 Production a turn until about turn 200 and 5 at turn 300, with 1.4 to 2.9 money of tax and 2.2 to 3.6 science at turns 150 to 200. A Library is 90 Production, 33 turns of all the city makes, for +1.8 science and 1 money of upkeep. A part of the Fortress is 60 Production and 2 money a turn, two thirds of the city's tax, and there are four. A unit that stays to hold the city costs 36 Production and then 1 a turn of the 2 to 3 the city makes (decision 168). Whatever does not fight is paid for out of very little.
  - *What would make each pay* (trials in scratch copies; not in the game). Schools at twice the effect: no better (0.472 hard; the medium rival without them 0.731). Schools at half the cost, 45 and 60: even (0.512 hard; without them 0.556 medium). One unit kept for nothing by the city it stands in (`freeAtHome` of the tuning): the garrison is near even (0.449 hard, 0.462 medium). The Fortress with no upkeep 0.454 and 0.388; at half its cost and upkeep 0.342 and 0.196; with no upkeep in cities whose garrison is free 0.438 and 0.260: it loses under every one.
- **Why a garrison does not pay, measured (9 December 2026; nothing changed).** The user, on the numbers above: "Garrisons only cost 1 production. I think that they should be worth keeping for the most part. Losing cities unprotected is a bad strategy. And if there's a lot of unprotected cities, the AIs should be more aggressive about taking over enemy civilizations."
  - *What the games show* (64 mirror games each, counted every fifth turn). The hard rival, which asks for no garrison, still has an armed unit of its own in a city 77% of the time, the medium rival 68%. An empty city has an enemy's armed unit within 3 hexes 4 to 5% of the time: the empty ones lie behind the front. A city is lost once in about 320 turns it stands (hard) and 380 (medium), and seven attacks on a city in ten are won. A nation has about one armed unit a city until turn 200 (0.8 to 1.8 hard, 1.1 to 1.4 medium), and a city makes 3 to 5 Production before its units are paid and 2 to 3 after: a unit's 1 a turn is a fifth to a third of it. With two nations keeping a unit in every city against two that do not, the keepers lost more cities (15.2 a game against 12.9) and took fewer (11.2 against 16.9): they had half the army in the field.
  - *Rivals that go for empty cities* (a trial: a rival told which enemy cities stand empty, seen or not, and making for them at 4 and 10 times a city's worth). Against the hard rival as it is: 0.492 and 0.503, no better. A garrison against those rivals: 0.302, as against any other. They cannot get past the front to the cities that stand empty, and where the front is the cities fall anyway.
  - *A stronger defence in a city* (a trial: every unit in a city of its nation at +50%, +100% and +200% Defense). The garrison: 0.37, 0.36, 0.30 hard; 0.36, 0.39, 0.41 medium. No better.
  - *Richer cities* (a trial: every city makes 1, 2 and 4 more Production). The garrison: 0.37, 0.39, 0.52 hard; 0.31, 0.39, 0.42 medium. It takes about twice the Production a city has.
  - *One unit kept for nothing by the city it stands in* (the trial above): 0.449 and 0.462, the only one near even at the game's own Production.
- **Left for the user, in the order I would ask.** (1) Upkeep and the guard. Under decision 168 the play that wins holds its first city and no other, at every level above the first and on both world sizes. A city with a unit in it keeping one unit for nothing makes holding as good as raiding and no better; Civ 1's own form (a chiefdom's city keeping as many as it has citizens) does not help. The game has decision 168 as the user set it. (2) Decision 172: the Defender every nation begins with, the Attack and Defense of the first two ages, and the three discoveries moved behind the Feudal levy. (3) Decision 173 and the three tables: every level is harder than the published game's, the steps between the grades are large, and the usual level is still the third. (4) City sizes at the top level are above the baseline the user asked to keep (8.1, 14.8 and 19.4 citizens at turns 300, 400 and 500 against 6.5, 9.9 and 15.6) with no rule of Food or mood changed. (5) World size: all training is on small worlds, where raiding beats building; on standard worlds they are even and half the games run all 600 turns. (6) No rival at any level builds a part of the Fortress, and the hard one builds no wonder, school or aircraft. (7) After decision 174: the club's Defense (2 since decision 172, one point under the spear, which is why the easy player puts off Bronze working), and with it the horse and javelin at 1/2 and the chariot at 2/2, both for 28. (8) The Attack of the bombers, which the user means to lower, and the attacks each aircraft makes between refuels, which are my numbers. (9) Decisions 177 and 178: the player may found cities side by side and the rivals keep theirs 4 apart. `cityGap` is a number training can move; it has not been trained, only set. (10) Decision 176: my seven choices within the user's answers, and the chances at which the rivals attack from the air, trained when a lost attack cost the aircraft. (11) Decision 180: starts by a plain lot bring more early endings in four-nation games; drawing only from good land (worth 9 or more) takes back about half of that, and was not adopted because the user asked for a random place.

**After 1.0: published again on 8 December 2026.** The user that evening, asked whether to push the day's later changes: "you can push the changes." The two entries below marked "second push" went out. Before it: 650 tests pass, none over a second; the site builds; the six-nation check again (the game's hard rival against its medium one, 24 games on standard worlds, 8 cores, 13 seconds): no game broke, 22 of 24 had no winner by turn 600, the hard rival scores 0.593.

- **The user's question that evening:** pressing End turn again and again for 220 turns, the rivals took one city: were their turns skipped? No: every End turn works out every rival's whole turn (`runTurn` in `src/ui/turnWorker.ts`, `endPlayerTurn`), and presses made while that is under way are ignored (`fighting` in `App.tsx`). The rivals in the game are the old ones, and under today's rules they seldom finish anything: with six nations 22 or 23 games of 24 have no winner by turn 600, and against round 2's bots the game's hard rival won 4 games of 100.

**After 1.0: the Fortress in four parts with its wall, and the new look of cities and units (built; published 8 December 2026, second push).** Decisions 154 and 155, set by the user on 8 December 2026. 650 tests pass (the Fortress and picture tests rewritten, 4 more than before).

- **The Fortress** (`src/data/buildings.ts`, `FORTRESS_PARTS` 4, `FORTRESS_PERCENT` 50). Built a part at a time: each part costs 60 Production, adds 50% to the Defense of units in the city and costs 2 money a turn, so a full Fortress is 240 Production, +200% and 8 a turn (it was 60, +100% and 1). A city's `buildings` holds the number of parts (`partsBuilt`, `complete` in `city.ts`); finishing the order adds one part and the city waits for its next order; a nation that cannot pay loses a part at a time. A game saved with the old Fortress has one part.
- **Siege guns.** Against a trebuchet, a cannon or a howitzer the Fortress counts for nothing (`breaksWalls` in `battle.ts`). The howitzer still ignores a fort and The Iron Gate as well; the trebuchet and cannon ignore the Fortress only, as the user's words say. Their cards and the manual say so.
- **The fight in the user's picture, now.** Elite Defenders with pike in a forest city with a full Fortress, The Iron Gate, fortified: 12.6 raised by 300% to 50.4 against muskets (the Conscript Rangers' 4.8 would have 9%). Against a cannon the Fortress is gone: 25.2, so Regular Operators with cannon (12) have 32% and Elite ones (16.8) 40%.
- **The wall** (`inWall`, `cityPixels` in `src/render/unitSprites.ts`): stone battlements three pixels thick along the edge of the city's hex, measured from the hex's six corners. One part: a bit of wall at each corner. Two: a little down the sides. Three: a good way down, with a gap in the middle of each side. Four: closed right round. Shown on every city the player has found, rivals' too.
- **The city screen** lists "Fortress, part 3 of 4" to build, and "Fortress, 2 of 4 parts, upkeep 4" among its buildings; the news says a city "has built a part of its Fortress".
- **The rivals.** The old rivals build the first part only, as they built one Fortress before (`ai/economy.ts`). The new bots weigh every part by their `walls` number against its upkeep; with round 2's table (walls 1, money 1) a part is worth less than its 2 upkeep, so they build none until training says otherwise.
- **Cities** fill their whole hex: patches four pixels square, with smaller ones scattered over them, in shades of the holder's colour (the colour itself, two lighter, one darker), a thin dark line of the colour round the hex, and the number of citizens in a dark shade of the colour (62% toward black: navy on blue, a dark muddy orange on orange, a dark pink on pink). A colour too dark to carry a darker number is lightened first; a free city is grey. One pattern for every city.
- **Units** stand on a smaller hexagon of their nation's colour, pointed like the hex, 22 pixels wide and 26 high in a hex of 28 by 32 (`COUNTER`, `inCounter` in `unitArt.ts`): just large enough for the drawing grid, so no figure is cut. About three tenths of the hex shows round it.
- **Names** on the map no longer carry the little flag (`MapLabel.flag` is gone); a capital keeps its star.
- **Seen:** an enlarged sheet of the pictures (eight nations' cities, the wall at 0 to 4 parts, units and stacks), and in the preview a city of 10 with two parts of wall, its name without a flag, a unit on its hexagon beside it, and "Fortress, part 3 of 4" in the build list. Not seen in a game: a trebuchet or cannon attacking a Fortress (tests only).


**After 1.0: fights without reports, the idle city's screen, and cities that ask (built; published 8 December 2026, second push).** Decision 153, set by the user on 8 December 2026, after that day's publishing. 646 tests pass (4 new, in `tests/economy.test.ts`).

- **The enemy's turn.** For a fight with the player the view slides to the hex attacked and the fight is played there (`panTo` in `src/render/mapView.ts`: the slide takes 320 milliseconds, goes the short way round a world that wraps, and does not move a view that already has the hex well inside it; `handleEndTurn` in `App.tsx`). Nothing is written of it: no title, no numbers, no line. A bombing of the player's city also brings the view to the city.
- **The player's own fights** are played on the map as before and nothing is written. The card that held the reports is now `NewsCard.tsx` and holds news only: `BattleReportCard.tsx` is gone. `battleText` in `battleText.ts` is no longer used by the game (its tests remain; the file's other functions are still used).
- **Still written, my call:** lines that are not the report of a fight stay as news: a city taken or destroyed, land wrecked, a discovery stolen, and a bombing with its result (the player's own bombing line still gives the chance). A bombing has no picture on the map, so without the line nothing would show what it did. To be changed if the user wants those gone too.
- **A city with nothing to build.** The news no longer says so ("has nothing to build. Give it an order" and "and waits for a new order" are gone). As the player's turn begins, each of the player's cities with no order has its screen opened, one after another, each once a turn, after the rivals' moves and after the Science window (`idleCities` in `App.tsx`). In the screen the buttons that would give the order flash, all in step: "Build this", every "Build" that is allowed, and "Choose what to build" (`is-flashing` in `styles.css`; lit and still for a player who has asked the system for less movement). The screen may be closed without an order.
- **Cities ask** (`src/engine/city/asks.ts`). `asksOf` says what a city asks for now, only what its nation can build and the city lacks: a Waterworks when it has reached 10 citizens; the cheapest of Temple, Theater and Stadium it lacks when more of its citizens are unhappy than happy or it keeps citizens off the land as entertainers; a Courthouse when corruption takes 2 or more of its Production and Trade together (`COURTHOUSE_ASK`, my number: a Courthouse then saves at least 1, which is its upkeep). As the player's turn begins each new request is one line of news ("Fjalskog asks for a Waterworks: it cannot grow past 10 citizens without one."), and the city remembers it (`asked` on the town) so that it is told once, until the building stands. In the build list the buildings asked for come first, marked with the reason. The rivals' cities ask nobody, and nothing is built by itself.
- **Seen in the preview** (the pane, a small world): the idle capital's screen opening after the Science window with its button flashing; a city of 10 asking for a Waterworks and a Temple, both marked and first in the list; a staged attack on a unit 22 rows from the view, where the view went to the fight and no line was written. The pane was in the background and drew about one frame a second, so the slide itself was not seen moving, only where the view stood before, during and after.


**After 1.0: published on 8 December 2026.** The user that afternoon: "please push the current game to the website." Everything below as far as the last publishing (`b130785`) went out in one commit: the entries marked "published 8 December 2026". The game's version is still shown as 1.0. Before the push: 642 tests pass, none over a second; the site builds; a new game was founded and played 12 turns in the preview with no error.

- **The six-nation check** (the one check kept before publishing): the game's hard player against its medium one (`night-3/levels/level-5.json` and `level-3.json`, the two in `src/engine/ai/trained.ts`), six nations on standard worlds, 24 games on 8 cores, 13 seconds. No game broke. 23 of 24 had no winner by turn 600 (595 turns a game); the hard player scores 0.518. So with six nations the published rivals almost never end a game before the count of the score, as measured before.
- **What the player meets:** the rivals are still the old ones, trained under older rules (before the land under a government, the cheaper discoveries and the new score). The new bots are in the code and play nobody in the game.
- **Round 3 of the bots' training was stopped** at 15:10 at the user's word ("round 3 of training stops right now. We are going to make some updates before starting round 3"), after one generation with no change. Round 2's table (`players/day-7-round-2.json`) is the latest champion. Training waits for the user's updates and word.
- **Round 2's players against the old ones** (asked by the user with the publishing; `tools/duel.ts`, four nations on small worlds, two seats each, under the rules as published, 8 cores, about a minute each). Against the old rivals' best table (`players/day-6-final.json`), 100 games: **0.661**, 39 wins to 20, 41 with no winner by turn 600, 507 turns a game. Against the hard rival now in the game (`night-3/levels/level-5.json`), 100 games: **0.882**, 60 wins to 4, 36 with no winner. Against the medium rival in the game (`level-3.json`), 60 games: **0.934**, 29 wins to 0, 31 with no winner. Round 2's table was trained under the old score (10 a city, 5 a discovery).
- **Taken out before publishing:** the path of the home folder, which carries the user's name, stood in 14 files of `day-6/` (the scratch scripts' imports and three result files). They now use paths from the project's folder; the scripts run as before (`ends.ts` tried).

**After 1.0: Special Ops (built; published 8 December 2026).** Decision 152, set by the user on 8 December 2026. A fifth training level, `Training.SpecialOps` in `src/data/soldiers.ts`: 280% of a Regular's Attack and Defense (twice an Elite's) and 2 more Movement (`movement` in `TrainingDef`, added to the unit's numbers in `numbers.ts`; for an aircraft that is 2 more range). 642 tests pass (5 new, in `tests/training.test.ts`).

- **How a unit gets there.** Two counts kept on Operators only, for all their life, and shown nowhere: `served`, the turns their nation has trained Operators (`runDrill` in `training.ts`, counted for Elite units too), and `beaten`, the units they have beaten attacking or defending, a stack that falls counted unit by unit (`afterWin` in `battle.ts`; a bombing that succeeds counts one, as it does for the other levels). An Elite Operator unit with `SPECIAL_OPS_TURNS` (100) and `SPECIAL_OPS_WINS` (10) becomes Special Ops at once (`withSpecialOps`), whichever count is filled last. With 100 turns of training a unit is Elite long before, so nothing else is asked. Ships and aircraft are run by Operators and can get there too.
- **Hidden.** No countdown: the unit card and the Training window say nothing more of an Elite unit, as before. Nothing reports the promotion: the fight's report names no promotion and the turn's news leaves it out. The manual and the Training window still say levels go as far as Elite. After it happens the unit is called "Special Ops with tank" (my wording) and the Training window counts it as "1 Special Ops".
- **Not seen on screen:** no game was played far enough to have one; the name and the numbers are covered by tests only.
- The rivals do nothing new for it: they train the type they have most of, as before.

**After 1.0: a discovery scores 10 and a city nothing (built; published 8 December 2026).** Decision 151, set by the user on 8 December 2026. `SCORE_PER_DISCOVERY` in `src/data/economy.ts` is 10 (was 5), and the 10 points for each city are gone (`SCORE_PER_CITY`, and `cities` in `ScoreParts`); the Nations screen says so. A citizen was 1 already. The score is now 20 a wonder, 10 a discovery, 1 a citizen and 1 an armed unit. 637 tests pass. Why it was asked: two games of four round-1 bots, measured that day, ended turn 600 with 38 cities of 4.7 citizens each and 24 of the 65 discoveries known; most games between the bots are decided on this score, and it paid more for one more small city than for science. Both changes went in before 14:48, between rounds of the bots' training: rounds 1 and 2 were trained under the old score, round 3 on under the new one.

**After 1.0: the rivals as three bots (built; published 8 December 2026 as code only: the game's rivals are still the old ones; training stopped after round 2).** Decision 150, set by the user on 8 December 2026. The new rivals are in `src/engine/bots/`, written from scratch beside the old ones (`src/engine/ai/`), which are untouched and still play every rival in the game itself. A game says which nations the bots play in `GameState.bots` (their table of numbers); `playSide` hands such a nation's turn to `playBots`, and `stanceOf` asks its government bot where it stands, so new and old rivals play in one game. 627 tests pass (6 new, `tests/bots.test.ts`).

- **The table** (`table.ts`): 43 numbers in three parts, one for each bot. `players/bots-first.json` is the first table: every number a plain guess.
- **The government bot** (`government.ts`, `diplomacy.ts`): changes to the best government it knows, up to the one its table names (`rule`); sets the tax and Luxury its table names and raises tax only while the nation cannot pay its way; chooses what to find out by what each discovery is worth (a weapon by how much better it attacks or defends than the best it can make now, a government it means to have, what lets Settlers improve the land, a building or wonder by what the city bot thinks of it), making for the discovery whose whole way is worth most for the science it costs; and stands for war with a nation it can march to once it is as strong beside it as `warAt`. Its one number for the other two is `share`.
- **How the share is kept** (`play.ts`). Each turn `share` percent of what all the cities make is added to what the military is owed, and what the cities at work on military units make is taken off. A city with something stored goes on with the kind of order it has. The others are open: while the military is owed anything it picks first among them, cities short of Defenders first and then those that make most; the city bot orders the rest. A city one bot wants nothing of goes to the other. The keep of new units and buildings comes from one sum (what the nation would have over with its tax as high as it goes), and the military is asked first there too.
- **The military bot** (`military.ts`): Defenders with the best-defending weapon for a city short of them (`guards`, and `guardsNear` more with an enemy within `alarm` hexes); for the field, `rangers` and `guns` in a hundred and otherwise the unit with the most Attack, Movement and cost counted by `speed` and `thrift`. Money goes first to the Defenders of a city short of them, then at war to every other unit in work, then to better weapons for units in its cities; the city bot may spend only what is above `warChest`. Movement is its own: the best-defending units in a city stay; the rest attack at `attackAt` in the open and at `stormAt` a city they have massed for (`mass` units within three hexes; until then they wait two hexes off), Rangers climb to a hill or mountain first when the fight is likelier won from there, and a unit choosing where to stop counts the ground (`cover`), high ground for Rangers (`perch`) and whether others already stand there in the open (`spread`). It makes for what is worth most for the turns it takes: an enemy unit it would attack (`hunt`, or `defend` near one of its cities) or a city to take (`cities`).
- **The city bot** (`cities.ts`): weighs everything a city could build that is no military unit by what it would bring a turn for each point of Production it costs (its eleven weights), and builds the best; founds cities on the best site within `siteReach`; improves land with the game's own auto Settlers; opens trade routes with Caravans.
- **Calls of mine, not the user's:** the share is kept by a running account of what the military is owed, not city by city each turn; one table for every nation, with no personalities; war and peace belong to the government bot; the city bot leaves its citizens where the game's auto places them; with a share of nothing the military still gets a city the city bot wants nothing of.
- **Left out of this first form:** envoys, colonies over the sea, Caravans helping a wonder, tribute from the player, submarines and aircraft carriers. The old rivals have all of these.
- **Ships and aircraft for the military bot (built on 8 December 2026).** The training reads the project's files at the start of every round, so this was built in a copy of the project and brought in at 14:46 with decision 151, between rounds 2 and 3: rounds 1 and 2 were trained without it, round 3 on with it (`src/engine/bots/`, with the new `fleet.ts`; `tests/bots-fleet.test.ts`; `tools/bots.ts`, `tools/match.ts`; `day-7/sea-build.tar` is the copy as it was). 637 tests pass (10 new). Seven new numbers, 50 in all; a table from before them is read with the first table's numbers for them (`wholeTable`).
  - Aircraft: of its field units and aircraft together `aircraft` in a hundred are aircraft (first 10), and of those `bombers` in a hundred are bombers (50), the rest fighters. Each turn an aircraft takes the fight or the bombing furthest over the chance it asks (`attackAt` for a fight, `bombAt` for a city, first 50; a city it cannot see into counts as even), and otherwise flies to its city nearest an enemy city. A city an enemy aircraft can reach gets `flak` anti-aircraft guns (1), which stay there.
  - Warships: `warships` for each port on open sea (0.25): the ship that carries nobody with the most Attack, cost counted by `thrift`. It fights what is beside it at `attackAt`, lies beside the nearest enemy it sees or off the nearest enemy city on the coast, and goes home with nobody to fight.
  - Ferries: `ferries` of the ship that carries most (2), while every city it could take lies over the sea from its first city and a ferry could land near one. Field units with nothing to make for then walk to a port and board; the ferry waits off the port for more (six turns at most), lands them within three hexes of a city they can take, and they step off and fight as on land. The government bot now stands for war with a nation its ferries can land beside, not only one it can march to.
  - Science: an aircraft counts as a weapon to attack with for a table that keeps aircraft; a discovery that brings a ship is worth `learnSea` (0.5) to a nation with a port on open sea.
  - Money: ships and aircraft in its cities are turned into newer ones of their sort.
  - Calls of mine: no submarines and no aircraft carriers; a bomber bombs any enemy city at the chance its table asks, the last citizen included, whether or not its army is near (the old rivals held back in both cases).
  - Checks: the round 1 table with this code against the old champion, 60 games: 0.664 (26 wins to 13), against 0.675 over 80 with the code as trained: no worse. In a whole game of four such bots nobody built a ship or an aircraft: by turn 600 they know 27 to 38 of the 65 discoveries, the first warship is 20 discoveries deep and the first aircraft 30. So this part does almost nothing in the games the trainer plays now.
- **First games** (four nations on small worlds, two seats each): the first table scores 0.210 against the old rivals' best table (`players/day-6-final.json`) over 80 games, with 5 wins to 46. Three tables with numbers I thought better scored 0.150, 0.060 and 0.134 over 60 games each, so the first table is the start.
- **The trainer** is `tools/bots.ts` (`node tools/bots.ts <minutes> <workers> <folder> <start> [yardstick]`): 24 candidates a generation, each the champion with one to three numbers changed, 40 games each against the champion; the best two play it again over 200 games and the better takes its place at 0.540 or more. The old rivals' best table is a yardstick for the record only. Training began on 8 December 2026 in two-hour rounds (`day-7/scripts/rounds.sh`, results in `day-7/round-N/`), each ending with its own check against the round's start and the yardstick.
- **Round 1** (two hours, 17,220 games, six changes of champion; `day-7/round-1/`, the table also as `players/day-7-round-1.json`). Over 300 games on new worlds its champion scores **0.806 against the first table** (118 games with a winner, 570 turns a game) and **0.625 against the old rivals' best table** (216 with a winner, 477 turns): the new bots beat the old ones. A check apart with `tools/duel.ts` on other worlds, 80 games each: the table against itself 0.500, against the old champion 0.675 (37 wins to 19, 24 with no winner). What changed:
  - government: `rule` 1 to 2 (as far as a republic), `learnRule` 1 to 1.94, `warAt` 100 to 180. The yardstick score stood at 0.368 before the `learnRule` step and at 0.647 after it;
  - cities: `settlersEvery` 3 to 2, `science` 1 to 1.27, `wonder` 1 to 0.70, `routes` 1 to 0.42;
  - military: `stormAt` 40 to 28, `spread` 0.5 to 0.03, `defend` 2 to 1.70, `cities` 1 to 0.86.
  - Games between two tables of the new bots nearly all run to turn 600 (570 to 599 turns on average), so the trainer's own games are mostly decided on score; against the old rivals two games in three have a winner.
- **Round 2** (two hours, 15,660 games; `day-7/round-2/`, the table also as `players/day-7-round-2.json`): one change of champion, `learnDefense` 1 to 1.22. Over 300 games its champion scores **0.540 against round 1's** and **0.655 against the old rivals' best table** (218 with a winner, 472 turns). Under the rules of rounds 1 and 2 the table had all but levelled off. The round's own check was played under the old score; the changes of decision 151 and the ships and aircraft came in while it ran and bind from round 3, which started at 14:58 from this table with 50 numbers.

**After 1.0: the rivals may make for any discovery (built; published 8 December 2026).** For the user's tournament on the tech tree (8 December 2026). A playbook of the old rivals can name any discovery to make for after so many of its weapon goals (`learnAfter`, beside `farmingAfter` and `miningAfter`), and `tools/night.ts` can tune only those numbers and the few that depend on them (`NIGHT_ONLY=tech`, 28 numbers). The tournament ran two generations with no change of champion and was stopped at the user's word when the rebuild as three bots began; `day-6/tech/` holds what there is. Trying one discovery at a time after the first goal (160 games each, `day-6/tech-sweep.txt`, not finished): Trade 0.588, philosophy 0.513, coinage 0.504, masonry 0.490, engineering 0.437.

**After 1.0: the rivals learn Farming (built; published 8 December 2026).** Decision 149, set by the user on 8 December 2026 after the land rule showed the rivals had no farmland. `rushNeeds` in `src/engine/ai/economy.ts` takes Farming and Mining from the playbook's new `farmingAfter` and `miningAfter` the way it takes the governments, and before a government due at the same time; `tools/night.ts` tunes both (52 numbers now). 621 tests pass. The final table (`players/day-6-final.json`) is left without it: the trial table is `day-6/sweep/farm-1.json` (Farming after pikes). Measured with four nations on small worlds (`day-6/farming-sweep.txt`, `day-6/farming-growth.txt`, `day-6/farming-more.txt`):

- **Strength: level.** Against the night's final table without it, Farming after pikes scores 0.519 over 400 games (give or take 0.022); in 200-game trials Farming before anything scores 0.485, after the second goal 0.480 and after the third 0.525. Farming and Mining both before anything lose: 0.426 over 400 games. Mining needs no number: it lies on the way to the lance (the stirrup needs iron working, which needs Mining), which is why `miningAfter` 3 plays the same games as leaving it out.
- **City growth: clearly better** (Farming after pikes in every seat, 120 games, against the same table without). Citizens a city at turn 250: 3.11 (2.63 without); turn 350: 4.46 (3.01); turn 450: 5.63 (3.70); turn 550: 6.78 (5.25). Cities of 10 or more at turn 450: 15% (2%); at turn 550: 28% (14%). The largest city of a nation at turn 550: 11.0 (8.1). Citizens on farmland a city: 0.09 at turn 150, 1.03 at 250, 2.17 at 350, 3.21 at 450. Farmland comes slowly though Farming is known from about turn 60: the few Settlers of the first 150 turns are founding cities.
- **After the switch to a republic** a nation's cities go from 2.26 citizens to 3.26 in 100 turns and 4.67 in 200 (2.16, 2.58 and 2.94 without Farming).
- **The land rule itself adds nothing to that yet.** The same Farming player under the old land rule (scratch copy) has slightly larger cities until late: 3.37 against 3.11 at turn 250, 4.79 against 4.46 at turn 350, 5.80 against 5.63 at turn 450, 6.61 against 6.78 at turn 550, and the same gain after the switch (2.45 to 3.48 in 100 turns). What the rule does is hold a kingdom's farmland to 2 Food; a republic gets the 3 it would have had before.
- **Costs:** Kingship comes about 14 turns later (half of nations by turn 70, not 56) and the republic about 20 (152, not 131). Half the games are over by turn 358 (336 without); 10% have no winner.
- **Still short of Civ 1's sizes:** 42% of cities have no Food left over at turn 350, a worked hex gives 2.1 Food against the 2 its citizen eats, and 11% of cities are held at 10 for want of a Waterworks at turn 450.
- **What it means** (the user, the same day: the rivals play only to win; the game must make the winning play the one with large late cities). Farming is level in strength, so the game does not reward it yet. The work is on the game's figures, tested by whether the table that farms then beats the one that does not.
- The game's own easy, medium and hard rivals are not changed.

**After 1.0: the land under a government (built; published 8 December 2026).** Decision 148, set by the user on 8 December 2026 so that a republic or a democracy can feed large cities, as in Civ 1. In `src/data/governments.ts` the kingdom has `poorLand` like the chiefdom, and the democracy has the new `richTrade` of 1; `ruledYield` in `src/engine/city/city.ts` adds it to a hex that gives `RICH_TRADE_FROM` (3, in `src/data/land.ts`) or more Trade after the +1. The governments' texts and the manual say so. 621 tests pass. Measured with the night's final table in every seat, 120 games of four nations on small worlds, under the old rule on a scratch copy and under the new one (`day-6/land-rule-growth.txt`, `day-6/why-small.txt`, `day-6/city-sizes.txt`; scripts `growth.ts`, `why-small.ts` and `sizes.ts` in `day-6/scripts/`):

- **When the rivals change government** (new rule; the old is within a few turns of it). A kingdom: 91% of nations, half of those by turn 56. A republic: 70%, a quarter by turn 109, half by 131, three quarters by 161. A democracy: 18% (11% under the old rule), half by turn 329; of the nations still in play at turn 450, 68% are democracies (24% before), so the democracy's Trade does draw them.
- **City growth does not change.** Citizens a city under the old rule and the new: turn 150, 2.31 and 2.17; turn 250, 2.72 and 2.63; turn 350, 2.96 and 3.01; turn 450, 3.76 and 3.70; turn 550, 5.13 and 5.25. In the 100 turns after a nation becomes a republic its cities go from 2.16 citizens to 2.58 (2.29 to 2.65 before). No city of 10 until after turn 400 under either.
- **Why: there is no farmland for the rule to act on.** The trained rival works only toward its weapons and its governments, and Farming is not among them: 16% of nations ever learn it, half of those by turn 359. No citizen works farmland at turn 150 or 250, 0.25 a city at turn 350, 1.2 at turn 450. A worked hex gives 1.8 to 2.0 Food and its citizen eats 2, so half the cities have no Food left over (54% at turn 250) and the average city gains 0.6 to 1.1 Food a turn. Only 0.4 worked hexes a city give 3 Food or more, which is all the new rule can touch.
- **Unrest is not what holds them:** next to no citizen is unhappy at any turn, and 64% of cities have a Temple by turn 250. Nor the Waterworks: 1% of cities are held at 10 at turn 450. Settlers eat 0.5 Food a city from turn 250 on.
- So the rule is in and waits on farmland. What to do about Farming is the user's to decide.

**After 1.0: spears defend at 2 again (built; published 8 December 2026).** Decision 147, set by the user on 8 December 2026 after the night's training. The spear in `src/data/weapons.ts` has Defense 2 in place of 3; the pike is as it was. 620 tests pass. Measured with four nations on small worlds (`day-6/spear-2.txt`):

- **The best player is not touched.** The night's final table, which has pikes on its walls before turn 100, scores 0.669 against the rush start and 0.630 against the pikes-first start (200 games each; 0.626 and 0.613 before). Against itself over 240 games it ends as before: 62 / 25 / 13 early / middle / modern, half over by turn 338, 6% won before turn 200.
- **Players that stay on spears end sooner.** The rush start against itself, 240 games: a tenth over by turn 63, a quarter by 84, half by 134 (262 before, over 120 games), and 56% won before turn 200 (34% before). It still loses to pikes first.
- So this change opens early endings only between players who do not go for pikes; it does not move where best play ends.

**After 1.0: science without a limit, and the rivals' own tax and Luxury (built; published 8 December 2026).** Decisions 145 and 146, set by the user on 8 December 2026 just before the overnight training. `fitRates` and `withRates` in `src/engine/city/government.ts` and `setRates` in `src/engine/city/build.ts` hold only tax and Luxury to the government's `mostRate`; the top bar's steps no longer push science's overflow elsewhere, and the governments' texts and the manual say that science has no limit. For the rivals, `likedRates` in `src/engine/ai/economy.ts` takes the playbook's `taxRate` and `luxuryRate` when it names them, and `runRates` moves Luxury to tax as well as science when the nation cannot pay. The trainer (`tools/night.ts`) tunes tax from 0 to 70% and Luxury from 0 to 50%, in tens. 619 tests pass. Not measured by hand: the night's first round started from these rules at once (below).

**The night of 8 December 2026: three rounds of training on these rules (nothing published).** Four nations throughout, small worlds, games to turn 600; no six-nation games, and no rule of the game changed in the night. Everything is in `day-6/`: the rounds in `round-1-pikes/`, `round-1-rush/`, `round-2-near/`, `round-2-wide/` and `round-3/` (each with its `report.txt` and `final.json`), the checks in `check-*.txt`, the trials in `sweep-round-1.txt`, `goals-round-1.txt`, `eras-three-counts.txt` and `whatif-*.txt`, and the scripts in `scripts/`.

- **The rounds.** Round 1 (03:20 to 05:13, seven cores a line): pikes first (`players/day-6-pikes.json`) and the rush (`players/day-6-rush.json`), each with 0% tax and 0% Luxury to start. Round 2 (05:37 to 07:28, six cores a line): two lines from round 1's pikes-first champion, one changing its numbers by the usual 12% of their range and one by 30%. Round 3 (07:29 to 08:54, eight cores): one line from round 2's champion. Round 3 changed nothing in 11 generations, so the night's final table is round 2's: `players/day-6-final.json` (a copy of `day-6/round-2-near/final.json`). About 122,000 games of training in all, besides the checks.
- **The trainer found almost nothing, which is the finding.** Round 1 changed each champion once in two hours (pikes first: Kingship after one weapon goal, not two; the rush: Settlers a little less often). Round 2 changed one number on one line (no field unit besides those for its cities and for war) and nothing on the other. On new worlds round 1's pikes-first champion scores 0.601 against its start over 400 games, and round 2's scores 0.504 against round 1's: level. Under these rules the player sits at the top of what its 50 numbers can give.
- **Pikes first is the stronger opening by a wide margin.** Round 1's pikes-first champion scores 0.671 against the rush champion over 400 games, 0.909 against the day-4 player and 0.724 against the player held to 4 units over its government's number. The rush champion scores 0.369 against the pikes-first start.
- **Every new number tried one at a time** against round 1's champion, 200 games each (give or take 0.035). Tax: 10% scores 0.530, 20% 0.484, 30% 0.430, 50% 0.463. Luxury: 10% 0.496, 20% 0.344, 30% 0.288. The most units on a hex: 2 to 8 all score 0.487 to 0.519, so the number does not matter to this player. An army limit: 4 over scores 0.421, 10 over 0.474, 20 over 0.493. Kingship, the republic and Parliament earlier or later: 0.398 to 0.499, none better. Courthouses sooner or later: level. So the rivals choose 0% tax and 0% Luxury: all Trade to science, and tax raised only when they cannot pay. They do pay: from turn 150 on tax takes more than science (114 against 47 a turn at turns 300 to 349), nearly all of it for the keep of units and buildings.
- **Twelve other orders of weapons to make for**, 200 games each against the same champion: none better (0.402 to 0.511). Leaving out the rifle, stopping at the rifle, adding machine guns on the walls or the modern tank at the end all score 0.50: by then the game is decided. Riding before pikes scores 0.402 and chariots first 0.459.
- **A flaw found and mended in the night** (`src/engine/ai/economy.ts`, with a test): a rival puts up buildings only while its science has not had to give way to tax, and a tax or Luxury it chose itself counted as giving way, so a rival that chose 30% tax or more could stop building. The mark is now the lower of its personality's science and the science it chose. Tables with 0% tax play as before, so round 1 stands; its candidates with high tax were handicapped, and the one-at-a-time trial above was run after the fix. 620 tests pass.
- **Where the champion's games end** (round 2's champion in every seat, 240 games, `whatif-round-2.txt`). By the weapons a fifth of the winner's army carries: early 63%, middle 24%, modern 13%. By its units outside its cities 62 / 24 / 14; by the latest land weapon it knows how to make 46 / 33 / 22 (the pikes it keeps on its walls skew the first count only a little). A tenth of games are over by turn 228, half by 334, three quarters by 467; 10% have no winner; 6% are won before turn 200. The winner knows 28 discoveries at the end. The aim is 30 / 40 / 30.
- **The leader** (`check-final.txt`, the final table in every seat, 42 games, 32 with a winner). The nation with most power at turn 100 goes on to win 59%, at turn 150 65%, at turn 200 77%; the weakest nation at turn 150 wins 13%. The lead changes hands 2.2 times a game, and the winner has led without a break from turn 151 on average, 45% of the way through.
- **What cheaper discoveries would do** (measured on scratch copies of the game with the same champion; the game itself still has `DISCOVERY_COST` 4/3). At a third of the original cost (2/3, half of tonight's), 240 games: 28 / 42 / 30 by the winner's army, 22 / 43 / 35 by its field units, 13 / 42 / 45 by what it can make; half the games over by turn 334 as now; 38 discoveries known at the end. With round 1's champion over 120 games the same cost gave 41 / 33 / 26, so the figure is good to ten or fifteen points. At 0.4 of the original: 47 / 24 / 29. At half: 53 / 24 / 23. At a quarter: 27 / 32 / 42. Unit upkeep at 2 in place of 3 moves nothing toward the later weapons (73 / 13 / 14): it buys units, not science.
- **Best play does not change at the cheaper cost.** On the scratch copy at a third of the original cost the champion still beats the rush start (0.596 over 200 games), and none of the 28 one-number changes or the 12 weapon orders beats it (best 0.527). A short round of training there (`whatif-cost067-round/`, 28 minutes on ten cores, 4 generations, 6,840 games) changed nothing either; four generations is too few to rule a gain out.
- **Recommended next change to the game:** discoveries at a third of the original cost (`DISCOVERY_COST` 2/3), then one short round of training on it to confirm. Not made: it is the user's to decide.
- **What the night did not move:** early endings. Against itself the champion wins 6% of its games before turn 200 and a tenth by turn 228, at any discovery cost; the rush player ends a third of its games before turn 200 but loses to pikes on the walls. Games that end near turn 80 need a change to the early game, not to science.

**After 1.0: discoveries at two thirds of the cost (built; published 8 December 2026).** Decision 144, set by the user on 8 December 2026 before the overnight training, to bring more games to the later weapons. `DISCOVERY_COST` in `src/data/discoveries.ts` is 4/3 in place of 2, and `costOfDiscovery` there gives the cost of a nation's next discovery to the nearest whole number (never less than 1); `discoveryCost` in `src/engine/science/science.ts`, the Science window and the manual use it. The manual also said 66 discoveries; there are 65 since the party state went (decision 134), and it now counts them. 619 tests pass.

Measured first with four nations on seven cores (`day-6/cost-*.txt`): the menu of five ways to play built on `players/day-5-start.json`, 240 games, and pikes first in every seat, 28 games. The weapons are those of the winner at the end.

| Cost, as a share of the old | Early | Middle | Modern | No winner | Half the games over by turn | Discoveries known at turns 400 to 449 | at the end |
|---|---|---|---|---|---|---|---|
| All of it (2) | 58% | 40% | 2% | 17% | 413 | 22.1 | 33.2 |
| Three quarters (1.5) | 47% | 47% | 6% | 13% | 382 | 24.3 | 36.4 |
| **Two thirds (4/3), chosen** | **42%** | **50%** | **8%** | **10%** | **374** | **29.0** | **43.5** |
| Half (1) | 28% | 52% | 20% | 10% | 379 | 32.0 | 53.5 |
| A quarter (0.5) | 13% | 35% | 53% | 11% | 365 | 50.3 | 60.0 |

- **Against the aim of 30 / 40 / 30** the chosen cost takes a quarter of the early endings away and brings few modern ones: 42 / 50 / 8. Half the cost was nearest the aim (28 / 52 / 20). The training that follows may move these either way.
- **Pikes first and the rush are even at the new cost**: 0.734 and 0.662 over the menu, and 0.500 against each other (at the old cost 0.839 and 0.610, and 0.808 against each other). The rush against itself ends 40 / 53 / 8, pikes first against itself 63 / 25 / 13.
- **What a way of playing does to science, at the old cost** (every seat the same, science a turn at turns 400 to 449 and at the end): the war player with no number for its army 36 and 125; the same held to 4 units over 55 and 200; the republic held to 4 over under the old count of units 171 and 361, with 41 discoveries by turn 600 against 27. So how a rival plays moves its science three to five times over. While a rival has a weapon to make for, its science rate already stands as high as its government allows, and what it makes is what is left after paying for its army: the numbers a training can move are the size of the army, when it makes for a republic, the Courthouse and how many cities it founds. A training takes the richer way only where that wins more games.

**After 1.0: a win for every unit of a beaten stack, no limit to a stack, and units in a city at peace (built; published 8 December 2026).** Three rules set by the user on 8 December 2026: decisions 141, 142 and 143.

- **Experience.** `afterWin(unit, beaten)` in `src/engine/units/battle.ts` counts one win for each unit beaten, and `attackHex` gives the attacker that wins the number of enemy units destroyed on the hex. With 2 wins to a level, beating a stack of two in the open is a level at once; a stack of nine takes Conscripts to Elite. A defender that wins has beaten one unit; in a city or a fort only the defender falls, so that is one win. Aircraft are unchanged (one win a fight).
- **No limit to a stack.** `STACK_LIMIT` is gone from `src/engine/game/game.ts`. `mayStop` in `src/engine/units/movement.ts` now refuses only a hex where a nation at peace stands and water with no place aboard a ship; a finished unit no longer waits for room in its city (`src/engine/city/turn.ts`); `roomToLand` gives a city room for any number of aircraft (a carrier still 3). The picture of a stack shows a pip for each unit up to four, and one long bar for five or more (`MOST_PIPS` in `src/render/unitSprites.ts`): four pips are all the top of the hexagon holds.
- **The rivals' habit.** The rivals keep to three of a kind on a hex as before, now by their own habit (`RIVAL_STACK` and `stackOf` in `src/engine/ai/guard.ts`; `packedFor` in `src/engine/ai/skirmishAi.ts` keeps their marches off a hex that holds as many). A new trained number, `stackMost`, lets a rival put another number there, and so lets a city want more than three Defenders; left out it is three, and no rival has it yet. This number is mine, added so that a training can use the room the user's rule made; the trainer may set it from 2 to 8, and how many more guards a city wants near an enemy (`guardNear`) from 0 to 5 in place of 0 to 2.
- **Units in a city.** `afieldOf` in `src/engine/city/city.ts` counts the military units outside the nation's cities, and the unrest of decision 136 goes by that count. What units cost still goes by all of them (`militaryOf`, `upkeepOf`). The rivals' own number (`unitsOver`, decision 137) now holds only the units they raise for the field: a guard for a city and an aircraft are raised whatever it says, and an empty city always orders its defender. The Government window, the city screen, the governments' texts and the manual say "outside your cities".
- **Tests.** 619 pass. New or changed: the wins of a beaten stack; any number of units, ships and aircraft on a hex, and a ship putting in at a full city; a unit raised in a city of three; the bar for a big stack; units in a city not counted for unrest, paid for all the same, and counted again when they march out; the rivals' room for field units; the rivals' stack number.
- **What it did to the game** (four nations, a fifth of the usual games on seven cores, `day-6/`; the player is `players/day-5-start.json`, with no number for its army).
  - *Every seat the same* (28 games, `now-no-cap.txt`): 24 with a winner, 374 turns on average (before the three rules: 26 and 381). The unrest for the army is nearly gone, because most units stand in cities: 0.14 unhappy citizens a city at turns 300 to 349 and 0.78 at the end, where it was about 2. A nation has 22.6 military units at turn 300 and 35.6 at the end; republics 90% by turn 400; science 125 a turn at the end.
  - *A number for the army no longer matters much* (60-game duels against the same player with no number, `cap-duels-4.txt`): 4 over scores 0.454 and 16 over 0.494. Before the rule the player held to 4 over left 82% of games with no winner. With every seat held to 4 over (`now-cap-4.txt`): 22 of 28 with a winner, 401 turns, science 200 a turn at the end.
  - *Where games end* (`check-rules-4.txt`): pikes first now beats the rush clearly, 0.839 against 0.610 over the menu of five (before: 0.769 against 0.655). Pikes first against itself: early 83%, middle 13%, modern 5%; half over by turn 354; 10% with no winner. The rush against itself: 65 / 33 / 3, half over by turn 333, 18% with no winner. The whole menu: 58 / 40 / 2, 17% with no winner. Against the aim of 30 / 40 / 30 the game is still far too early.
  - *The leader* (42 games, `check-lead-4.txt`): the nation with most power at turn 100 wins 68% and at turn 150 73% (before: 61% and 55%); the lead changes hands 1.9 times a game; 34 of 42 games had a winner.

**After 1.0: a refused order says why (built; published 8 December 2026).** Reported by the user on 8 December 2026 with a picture of the rival city Dravovo: "some sort of bug where I can't attack". No fault was found in the rules for attacking. The user's own saves (world `iron-salient-91`, read from the browser and not changed) showed war with all three rivals, and Dravovo taken two turns later. What the game did wrong was to say nothing: a click that neither attacks nor moves was dropped without a word, and the unit lost its selection. Now `whyNot` (`src/ui/whyNot.ts`, called from the click, the right-click and the direction keys in `src/ui/App.tsx`) gives the reason in the message box and the unit stays selected: the nation is at peace (declare war in the Nations window); the enemy is not on the hex beside the unit; the unit has no Movement left; the unit cannot attack; soldiers aboard a ship, or a ship at sea; the hex already holds three units; or enemy units stand beside both hexes, so the unit cannot pass straight from one to the other (the zone rule). A hex that is simply too far still gets no message. 614 tests pass: five new ones hold each message to what the engine itself answers (`tests/whynot.test.ts`).

**After 1.0: the nation that gets ahead stays ahead (measured, nothing changed).** The user's reading on 7 December 2026: the trouble is not attack against defence but that "nations that get ahead [are] dominantly more powerful until they just win". Measured with one way to play in every seat, so that no nation plays better than another (42 games each, a fifth of the usual, on half the cores; `day-2/lead.txt`; power as the power graph counts it).

- **The leader goes on to win.** The nation with most power at turn 50 wins 42% of four-nation games and 43% of six-nation games (chance: 25% and 17%); at turn 75, 73% and 51%; at turn 100, 73% and 66%; at turn 150, 89% and 93%. The weakest nation still in play wins about one game in ten at turn 100 and almost never after turn 150.
- **Its lead widens.** It holds 33% of all power at turn 25 with four nations, 50% at turn 75 and 67% at turn 150: 1.2 times the second, then 1.7, then 3.4. With six nations: 24%, 42% and 58%, and 1.2, 1.4 and 2.4 times the second.
- **Bigger grows faster.** From turn 50 on, the first nation's power grows by a larger share every 25 turns than that of any nation behind it: turns 75 to 100, with four nations, the first by half (x1.51), the second by a third (x1.35), the third not at all (x1.00) and the fourth is cut to a third (x0.37). The same with six nations.
- **The lead seldom changes.** It changes hands 1.4 times a game with four nations and 1.9 with six, looked at every 25 turns, nearly always early: the winner has led without a break from about turn 100, half way through the game.
- **What it shows.** A game is decided by about turn 100 and the rest of it is the leader finishing. Nothing in the game slows a nation for being big, and nothing helps one that is behind.

**After 1.0: the first 3 citizens of a city are content, not 4 (built, not yet published).** Decision 131, set by the user on 7 December 2026 (`CONTENT_CITIZENS` in `src/data/economy.ts`). Nothing else about the mood is changed. The manual reads the figure from the data.

- **Measured** (a fifth of the usual games, on half the cores; `day-2/content3-*.txt`). The rush against itself, 40 games, early / middle / modern, and the turns by which a tenth and half are over. Four nations, small worlds: 88 / 13 / 0, 85 and 141 (before: 85 / 15 / 0, 85 and 141). Six nations, standard worlds: 63 / 30 / 8, 132 and 204 (before: 53 / 35 / 13, 138 and 234). All 240 games of the menu: four nations 80 / 20 / 0, 116 and 202 (before 81 / 18 / 0, 111 and 183); six nations 34 / 54 / 12, 210 and 323 (before 27 / 59 / 14, 217 and 323). The rush scores 0.68 with four nations and 0.75 with six (0.72 and 0.74). All of it is within chance of no change.
- **Why it changes so little.** A rival's city has 1.7 to 2.5 citizens through the first 250 turns, fewer than 3: the limit reaches only a city of 4 or more. Where the size of the nation does make a citizen of a small city unhappy, the guard in the city calms that citizen, or the city puts one to entertaining: 0.1 to 0.2 entertainers a city, and no city in disorder at any time.
- **Tests.** 602 pass: eleven rewritten for the figure.
- **Still open from the same talk with the user, not built:** a grown city producing more; every personality free to choose a republic or a democracy by the count; a second set of the rivals' numbers for a republic and a democracy; the spear's Defense up by one and an hour of training after all of it.

**After 1.0: a city is a coloured box with the number of its citizens, as in Civ 1 (built, not yet published).** Decision 130, asked for by the user on 7 December 2026. A first try, a small number plate over the town's picture, was turned down the same day.

- **The box** (`cityPixels` and `citySprite` in `src/render/unitSprites.ts`). The size and shape of a unit's counter, in the holder's colour, grey (`FREE_CITY`) for a city nobody holds, with a dark line round it and lit from the upper left. The number of citizens is on it in digits 7 pixels by 10, white on a dark colour and dark on a light one; two digits fit.
- **On the map** (`cityBoxes` in `src/ui/App.tsx`). Every city the player has found is drawn so, with the names shown or hidden. The boxes are drawn before the units: a unit drawn on a city covers it, as in Civ 1, and units fortified inside leave it showing with their dots above it.
- **The town's picture is gone** (`src/render/settlementArt.ts`): the houses, churches, keeps, factories and towers of a city are no longer painted, nor the smoke. `paintCities` lays only the packed earth a city stands on, under the box, so that nothing natural is drawn there and what the hex holds does not show. Farmsteads, cabins, mines and forts are as they were.
- **My own choices.** A rival's city shows its number as it is now, like the flag by its name, whether or not the player sees the city this turn. A capital's box is like any other: the star by its name marks it.
- **Checked** in the browser: the capital of a saved game as a blue box with a 3, and the boxes for every nation's colour, for a free city and for two digits, drawn side by side. No errors in the console. Not looked at in a game with rivals' cities in view or with a unit standing on a city.
- **Tests.** 602 pass: one for the box in place of the one for the plate; the test that a city has more buildings for more people is gone with the buildings.

**After 1.0: the win is counted in citizens, and war kills them (built, not yet published).** Set by the user on 7 December 2026, to punish war and reward growing: decisions 128 and 129.

- **The win** (`SUPERPOWER_SHARE` 0.95; 0.85 since 12 December 2026, `citizensOf` and `isSuperpower` in `src/engine/game/game.ts`). A nation is the Dominant Superpower the moment its cities hold 95 in 100 of all the citizens in every city of the world, free cities included. As before, not while a nation in play has yet to found its first city.
- **A won attack on a city** kills one of its citizens, never the last (`attackHex` in `src/engine/units/battle.ts`, `loseCitizen` in `game.ts`; the report's `citizen`). Any attacker, by land, sea or air, against a unit that stands in a city. Bombing a city is as it was (it kills a citizen, and destroys a city of 1).
- **Taking a city** kills one of its citizens, and a city of 1 citizen is destroyed (`moveOnce` in `src/engine/units/movement.ts`; `razeCity` moved from `air.ts` to `game.ts`). A move now says which cities it destroyed (`razed`) and gives back the land as it is after (`ground`); the rivals' turn, their Settlers and Settlers on auto carry the changed land on (`groundSince`). A free city is no different. A nation whose last city is destroyed is finished.
- **The screens.** The fight report says "A citizen of the city was killed." The news of a city taken says that one of its citizens was killed, or that it had 1 citizen and is destroyed. The manual, the Nations window and the card at the end state the rules.
- **The rivals** know nothing of either rule: they still count cities, and take cities of 1 citizen as before.
- **Measured** (a fifth of the usual games, on half the cores; `day-2/citizens-*.txt`). The rush against itself, 40 games, early / middle / modern, and the turns by which a tenth and half are over. Four nations, small worlds: 85 / 15 / 0, 85 and 141 (before: 80 / 15 / 5, 72 and 122). Six nations, standard worlds: 53 / 35 / 13, 138 and 234 (before: 60 / 30 / 10, 137 and 190). All 240 games of the menu: four nations 81 / 18 / 0, 111 and 183 (before 73 / 25 / 2, 84 and 177); six nations 27 / 59 / 14, 217 and 323 (before 30 / 57 / 13, 188 and 290). No game broke.
- **The rush is weaker but still best**: 0.72 with four nations and 0.74 with six (0.81 and 0.84 before).
- **What happens to cities** (the rush against itself, 28 games). Four nations: 35 cities founded a game, 6 taken, 13 destroyed on being taken, 10 citizens killed by won attacks; 22 cities stand at the end with 52 citizens. Six nations: 74 founded, 14 taken, 30 destroyed, 25 citizens killed; 44 cities stand with 138 citizens. Two cities in three that fall are destroyed, because the rivals' cities are so small. Of 28 games, 21 and 22 ended by 95 in 100 of the citizens, 5 and 4 by the last nation left, and 2 each had no winner by turn 600.
- **What it shows.** Games run longer (half of four-nation games about 20 turns, of six-nation games about 45), and the earliest tenth of four-nation games ends about 13 turns later. Four-nation games still end with early weapons nine times in ten.
- **Tests.** 602 pass: the winning tests rewritten for citizens, one added for the citizens of a city taken and the city of 1 destroyed, two for attacks on a city.
- **Not done.** Not tried by hand in the browser. The rivals' tables are not retrained for the rules. The Nations window does not show each nation's share of the world's citizens.

**After 1.0: units cost more, and an army weighs on its city (built, not yet published).** Set by the user on 7 December 2026, to punish the cost of units more.

- **Upkeep** is 3 money a turn for every unit beyond those the cities keep for nothing (`UNIT_UPKEEP`, was 2).
- **Unhappy for the army** (`armsUnhappy` in `src/data/governments.ts`, `armyOf` and the mood in `src/engine/city/city.ts`). A city counts the armed units it built that its nation still has (`home`), wherever they stand: on land, at sea, in the air or in the city itself. Under a chiefdom or a kingdom every 2 of them make 1 citizen unhappy who would have been content; in a republic each makes 1, in a democracy 2; a party state none. Settlers, caravans and envoys do not count, nor a unit no city built, nor the units of a city that has been lost. This comes on top of a war's weight and of too many cities. Units stationed in the city, Temples, Luxury and entertainers answer it as they answer any unhappy citizen.
- **The screens.** The city window says how many are unhappy for how many units, and the rule of the government. The governments' texts and the manual state it.
- **The rivals** know nothing of the rule: their cities put citizens to entertaining as they do for any unrest. A rival now lets its relieved guards go before it counts what it can pay for.
- **Measured** (a fifth of the usual games, on half the cores; `day-2/keep3-arms-*.txt`). The rush against itself, 40 games, early / middle / modern and the turn by which half are over. Four nations: 80 / 15 / 5, 122, a tenth over by 72 (before: 93 / 8 / 0, 127, a tenth by 74). Six nations, standard worlds: 60 / 30 / 10, 190 (before: 45 / 40 / 15, 215). The rush is still the best way to play (0.81 with four nations).
- **Why it changes so little.** A rival's nation is many small cities with few units: 1.3 to 1.5 military units a city, its guard included, in cities of about 2 citizens, through the first 250 turns. A chiefdom keeps 2 units a city for nothing, so the rivals pay nothing for their armies at 2 a turn or at 3; and at 1.4 units a city only one city in five has a citizen unhappy for them (0.2 a city, 0.1 entertainers a city, no city in disorder). The rush wins by founding and taking cities, not by keeping a big army.
- **Tests.** 599 pass: one added for the army's weight; the ones that state the cost of a unit rewritten; the scene of the rival that masses given a kingdom and a bigger city.

**After 1.0: spears defend at 4 and pikes attack at 3 (tried, and put back the same day: spears defend at 3 and pikes attack at 2 again).** Set by the user on 7 December 2026: the Defense of the spear up by one (it was 3) and the Attack of the pike up by one (it was 2). Nothing else is changed; the discovery tree is as it was.

- **Measured** with the guard update in (a fifth of the usual games, on half the cores; `day-2/spear4-pike3-*.txt`; the rush against itself, 40 games; early / middle / modern, and the turn by which half are over). Four nations, small worlds: 90 / 10 / 0, 156, a tenth over by 76 (before: 93 / 8 / 0, 127, a tenth by 74). Six nations, standard worlds: 48 / 35 / 18, 271 (before: 45 / 40 / 15, 215). Over all 240 games of the five ways with six nations: 31 / 57 / 12, half over by 295 (before: 25 / 58 / 16, 297).
- **The rush is still the best way to play**: 0.80 with four nations, 0.74 with six (0.82 and 0.84 before). A rival told to learn pikes still loses to it: 0.41 pikes first, 0.42 after javelins, 0.40 after lances (120 games each, four nations).
- **What it shows.** Half of four-nation games now run about 30 turns longer, but the earliest tenth still ends by turn 76 and nine in ten still end early. The rivals do not learn pikes any sooner for it.
- **Tests.** 598 pass; the one on the figures of spears and pikes rewritten.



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
| Road | 1800 | A third of a Movement point, whatever the land and whatever moves (decision 160) | Bridges rivers. Lets wheeled vehicles through jungle and wetland. |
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

- Any number of units share a hex (decision 142, 8 December 2026; until then three land units, three ships and three aircraft in a city). An aircraft carrier still carries 3 aircraft.
- A stack can move as a group or split up.
- **Attacking:** units attack one at a time, and "Attack with stack" runs every attack in the best order with one click.
- **Defending:** the unit with the best Defense against that attacker takes the fight. If it is destroyed, every other unit on the hex is destroyed with it, as in Civilization, unless the hex is a city or a fort, where only the defender is lost (decision 51).
- **What a ship carries is not a stack.** A transport carries its soldiers and a carrier its 3 aircraft, as before.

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

*The row for engine-driven vehicles, and the paragraph below, are replaced by decision 203: vehicles count attacks, are refilled for money, and are never destroyed for want of supply.*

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

- Any number of ships share a sea hex (decision 142). Ship against ship is a normal fight: the loser is destroyed.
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

- **Dominant Superpower:** control 80% of all cities on the map. *(From 7 December 2026: hold 95 in 100 of all the citizens in the world, decision 128.)*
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
