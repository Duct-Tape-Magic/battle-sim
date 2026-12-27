/**
 * The manual: how to play, a chapter to a subject. The Help window shows
 * it. The first chapter is the guide a new player is shown once.
 *
 * It is written from the rules as they are built (PLAN.md, section 0.6).
 * Numbers that the rules keep in one place are read from there.
 */

import { GOVERNOR_TURNS } from '../engine/city/governor.ts'
import { CITY_SIGHT } from '../engine/game/sight.ts'
import { HUT_MONEY, HUTS_STANDARD } from '../engine/units/huts.ts'
import { FORTRESS_PARTS, FORTRESS_PERCENT } from '../data/buildings.ts'
import { DISASTER_TURNS, PIRATES_MONEY } from '../data/disasters.ts'
import { AGE_PRICES, AGES, DISCOVERIES, discoveryDef, OWN_PRICES } from '../data/discoveries.ts'
import { BROKEN_PEACE_TURNS, DIFFICULTIES, TRADE_TURNS } from '../data/nations.ts'
import { CELEBRATE_FROM, CONTENT_CITIZENS, END_TURN, REVOLT_TURNS, SCIENTIST_YIELD, SETTLERS_FOOD, SPECIALIST_YIELD, START_TREASURY, SUPERPOWER_SHARE, UNIT_SUPPORT, WINS_PER_PROMOTION } from '../data/economy.ts'
import { CORRUPTION_MOST, GOVERNMENTS, REVOLUTION_TURNS, UNREST_STEP } from '../data/governments.ts'
import { CLEAR, FARM_FOOD, FOREST_SHARE_START, GOLD, IMPROVE_TURNS, IMPROVE_TURNS_USUAL, MINE_PRODUCTION, PLANT, POOR_RULE_FROM, RAIL_PERCENT, RICH_TRADE_FROM, SPECIALS, TERRAIN_YIELD } from '../data/land.ts'
import { DUG_IN_PERCENT, ENTRENCHED_PERCENT, Terrain, terrainDef } from '../data/terrain.ts'
import { Improvement, improvementDef } from '../data/improvements.ts'
import { RAIL_TURNS } from '../data/routes.ts'
import { RANGER_HILLS_PERCENT, RANGER_MOUNTAIN_PERCENT, SENTINEL_SIGHT, TOWER_SIGHT, Soldier, soldierDef, TRAIN_TURNS } from '../data/soldiers.ts'
import { airTurnsOf, attacksOf, HANGAR, refuelOf, weaponByKey, weaponsNow } from '../data/weapons.ts'

/** A stretch of a chapter: a paragraph, a list of points, or numbered steps. */
export type Block =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'points'; readonly points: readonly string[] }
  | { readonly kind: 'steps'; readonly steps: readonly string[] }

export interface Chapter {
  readonly key: string
  readonly title: string
  readonly blocks: readonly Block[]
}

const text = (line: string): Block => ({ kind: 'text', text: line })
const points = (...list: string[]): Block => ({ kind: 'points', points: list })
const steps = (...list: string[]): Block => ({ kind: 'steps', steps: list })

/** "2 Food, 1 Production": what a hex gives, leaving out what it gives none of. */
function gives(one: { readonly food: number; readonly production: number; readonly trade: number }): string {
  const parts: string[] = []
  if (one.food > 0) parts.push(`${one.food} Food`)
  if (one.production > 0) parts.push(`${one.production} Production`)
  if (one.trade > 0) parts.push(`${one.trade} Trade`)
  return parts.length > 0 ? parts.join(', ') : 'nothing'
}

/** One line of the land table: what a kind of land gives, and what it gives with its special resource. */
function landLine(terrain: number, note = ''): string {
  const special = SPECIALS[terrain]
  const with_ = special ? ` With ${special.name}: ${gives(special.gives)}.` : ''
  return `${terrainDef(terrain).name}: ${gives(TERRAIN_YIELD[terrain])}.${with_}${note === '' ? '' : ` ${note}`}`
}

export const MANUAL: readonly Chapter[] = [
  {
    key: 'first',
    title: 'Your first turns',
    blocks: [
      text(
        `You lead a nation from its first city to the present day, in ${END_TURN} turns. You start with one unit of Settlers, one of Defenders with clubs, ${START_TREASURY} in money and an empty world. Here is a good way to begin.`,
      ),
      steps(
        'Your Settlers are selected when the game opens. Press Found a city (or the B key). They stand on good land already. This city is your capital.',
        'The city window opens. Under Build a unit, order Settlers, and close the window.',
        'Your Defenders stand in the city. Select them and press Fortify (the F key), and leave them there: a city with nobody in it can be walked into. No city built them, so they cost nothing to keep.',
        'Press End turn (or Enter). The Science window comes up: choose Farming or Bronze working to work toward.',
        `Settlers need a city of 2 citizens and take one with them. Until they found a city they eat ${SETTLERS_FOOD} Food a turn from the city that built them, and if its store of Food runs out they are lost.`,
        'Found a second city a few hexes away, on grassland or plains, with a river, the sea or a special resource in reach. Keep doing this: more cities mean more of everything, until your government can rule no more of them in peace.',
        'Set a unit of Settlers to Auto in a city. They lay roads and farmland, dig mines, clear jungle and keep a share of the land as forest by themselves, and go on to your nearest other city when it is done.',
        'When your cities grow and people turn unhappy, build a Temple, or move a little of your Trade to Luxury with the arrows in the top bar.',
        'Sooner or later a rival walks up and speaks. Peace lets you grow. War lets you take cities, if your army is the better one.',
        'Your rivals look for cities with nobody in them, and the first swords are about by turn 50. Clubs and spears do not hold against swords, and pikes do: learn Bronze working and then Drill early, and put Defenders with pikes in the cities a rival can reach.',
      ),
      text(
        'Everything on the screen explains itself when you click it: a hex, a unit, a city. This window stays under Help in the top bar (or press H).',
      ),
    ],
  },
  {
    key: 'winning',
    title: 'Winning',
    blocks: [
      points(
        `You win the moment your cities hold ${Math.round(SUPERPOWER_SHARE * 100)} in every 100 citizens in the world. The citizens of every city count, whoever holds it.`,
        'You win if you are the only nation left.',
        `Otherwise the game ends when turn ${END_TURN} ends, and the highest score wins: 10 for a city, 1 for a citizen, 1 for a unit, 5 for a discovery and 20 for a wonder.`,
        'When you have won you may play on for as long as you like: nobody wins after that, and turn 600 ends nothing.',
        'You are out of the game when you lose your last city.',
      ),
      text('The Nations window (N) shows every nation you have met, its score and how you stand with it.'),
      text('The Power window (Shift+G) has three graphs, with a line for every nation over the turns. Military adds up what each unit is worth in battle: 3 for Defenders with clubs, 242 for a tank, 284 for an attack helicopter. Tech is all the science a nation has made so far. Civil is what its cities put out: three times their Production before units are paid, and the money and science their Trade would make at half tax and half science. A nation is marked far ahead while its shares of the three, added up, are 30 in 100 more than any other nation has, in a game whose rivals team up on such a nation.'),
    ],
  },
  {
    key: 'map',
    title: 'The map and the controls',
    blocks: [
      points(
        'Move the map with a two-finger swipe, the scroll wheel or the arrow keys. On a touch screen, drag it. Click or drag on the small map to jump.',
        'The game goes from unit to unit. A unit waits for orders while it has Movement left and is not fortified, at work or on auto. When the unit you are on has nothing left to do, the map goes to the nearest one that still waits. The top bar counts them.',
        'Give each unit an order: move it, Fortify it (F), tell it No orders for this turn (Space), or Wait (W) to come back to it after the others. You may end the turn at any time: units that still wait are left where they are.',
        'When you end the turn your rivals move. Each move your units and cities can see is shown in turn: the view glides to it and the unit walks its way, a tenth of a second for each move. The End turn button reads Skip moves meanwhile: press it (or Enter) to skip the rest, attacks on you too. What you lost is told in the news.',
        'Click a hex to see what it is. Click a hex with your units to select one; click it again for the next unit there.',
        'With a unit selected, the hexes it can reach have a blue dot. Click one to go there. An enemy it can attack is ringed in red: click it to attack.',
        'Or step one hex with the keys: Q and E go up, A and D across, Z and C down. The number pad does the same with 7 and 9, 4 and 6, 1 and 3. A step onto an enemy attacks it.',
        'To move in with your own units, or to board a ship, right-click the hex (press and hold on a touch screen), or step there with a key.',
        'Click a city of yours to take a unit from it. Double-click the city to open its screen (or press O).',
        'A unit is a counter in its nation\'s colour, with the land showing round it. Dots above it count the units on the hex. A fortified unit is greyed. Units fortified in a city are inside it: the city shows, with a dot for each of them. A city is a box in its nation\'s colour, grey if nobody holds it, and the number on it is how many citizens it has. A unit drawn on a city covers it.',
        `You see only the land you have explored and the units your own units and cities can see. A unit sees the hexes next to it, and further from hills and mountains. A city sees ${CITY_SIGHT} hexes every way, with or without anybody in it, so a rival coming for it is seen on the way. Forest and jungle hide the units in them from all but the next hex. A rival's unit you have seen stays on the map where it stands until it moves: one that attacked you, bombed you or walked into your city is seen too. When you first meet a nation, the map goes to where you met.`,
      ),
      text('Keys: Enter ends the turn. S opens Science, T the Training, N the Nations, Shift+G the Power, V the Government and wonders, U the Encyclopedia, H this Help. G shows the grid, Shift+N the city names, Shift+M turns the sound on or off. Esc closes a window.'),
      text('Settlers: B founds a city, R builds a road or a railroad, I lays farmland, M digs a mine, L builds a lumber camp, Shift+F a fort, K clears the land, P plants a forest, Shift+A puts them on auto or takes them off it. Shift+P wrecks what a unit stands on, Shift+H makes the city it stands in its home, and Shift+D disbands it.'),
      text('Every one of these keys can be changed. Open Keys in the top bar (Shift+K), click a key and press the one you want.'),
    ],
  },
  {
    key: 'cities',
    title: 'Cities',
    blocks: [
      text('Each citizen works one hex within two hexes of the city. A hex is worked by one city at a time: where two cities reach the same hex, either may put a citizen on it while the other has none there, and it is free again the moment that city takes its citizen off. In the city screen a hex another city is working is shown faintly. A hex gives Food, Production and Trade, by its land and by what Settlers have built on it (see The land). The city hex itself is worked for nothing, as if it had farmland and a road; it gives 1 more Food than the land would, and always at least 1 Production.'),
      points(
        'Food feeds the citizens, 2 each. What is left over fills the store, and a full store adds a citizen. A city needs a Waterworks to grow past 10.',
        'Production goes into the one thing the city is building: a unit, a building or a wonder.',
        'Trade is split into tax (money), science and Luxury by the three rates in the top bar. The rates are for the whole nation, and any government may put anything from 0 to 100% into each.',
      ),
      text('A city builds the same unit again and again until you change the order. After a building or a wonder it waits for a new order and stores its Production meanwhile. Whatever a city finishes empties its store: anything stored beyond the cost is gone, so a big store is best spent on something dear, such as a wonder.'),
      text('Buy finishes the order for money, and it is ready next turn: 3 money for each Production still missing on a unit, 2 on a building, 4 on a wonder, and double if nothing has gone in yet.'),
      text('Sell, beside a building in the city screen, sells it for 1 money for each Production it cost: the price is on the button, and the money comes at once. A city sells one building a turn. A building another one needs is sold after it: the University before the Library, the Academy before the Barracks, the Exchange before the Market hall, the Factory before the Workshop. A Fortress sells a part at a time. Wonders are never sold.'),
      text(`Auto, under what the city builds, lets a city choose its own city improvements: it never asks you what to build, and it always builds one while any is left. It works out what each improvement would bring over the next ${GOVERNOR_TURNS} turns, a point of Food, Production, money and science each counting one, and builds the one that brings most for the turns it takes, of those that bring more than their upkeep. With none that does yet, it builds the most useful: the one that brings most against its upkeep at the size the city is growing to, the cheaper of equals. It does not look at your income, so watch your Money: a nation that cannot pay loses a building. It never builds a Granary while you hold the Great Storehouse. It builds no units, no wonders and no Barracks, Academy or Fortress: order one of those by hand and the city builds it once, then chooses again. All cities on auto and All cities off set every city you hold at once; a city you found or take later starts off auto.`),
      text(`Natural disasters strike every nation alike, about once in ${DISASTER_TURNS} turns, at one of its cities:`),
      points(
        'Famine empties the store of Food and takes a citizen. A Granary keeps it out.',
        'Plague takes a quarter of the citizens. A Waterworks keeps it out.',
        'Fire destroys a building, or one part of a Fortress. A Waterworks keeps it out.',
        'Flood strikes a city on a river: it empties the store of Food and takes a citizen. Nothing keeps it out.',
        'Earthquake strikes a city on hills, or beside hills or a mountain: it destroys a building, or one part of a Fortress. Nothing keeps it out.',
        `Pirates raid a city on the coast: they take all its stored Production, and ${PIRATES_MONEY} money for each of its citizens. A Barracks keeps them out.`,
      ),
      text('A disaster never takes the last citizen, a wonder, or a building that another one in the city needs. The Great Storehouse counts as a Granary in every city of yours, and the Grand Arsenal as a Barracks.'),
      text('The city screen covers the map. The citizens stand in a row across the top. On the left is what the city makes, a mark for each Food, Production and Trade, how its people feel, and its store of Food. In the middle is its land. On the right is what it builds, with Change and Buy, and its buildings.'),
      text('Click a hex of the land to put a citizen on it or take one off. A worked hex shows a mark for everything it gives. A citizen off the land entertains, collects tax or studies: click one in the row to change their trade. Leave Auto ticked and the city sees to this itself, and feeds itself first.'),
    ],
  },
  {
    key: 'land',
    title: 'The land',
    blocks: [
      text('What a hex gives the city that works it depends on its land. Some hexes hold a special resource, drawn on the map as a small picture: they give much more. Choose the place for a city by what lies within two hexes of it.'),
      points(
        landLine(Terrain.Grassland, 'About half of it has rich soil, drawn as a clump of grain, and gives 1 Production as well.'),
        landLine(Terrain.Plains),
        landLine(Terrain.Forest),
        landLine(Terrain.Hills, `About one hill in 25 holds ${GOLD.name} instead: ${gives(GOLD.gives)}, worked as gold in mountains is.`),
        landLine(Terrain.Mountain),
        landLine(Terrain.Desert),
        landLine(Terrain.Jungle),
        landLine(Terrain.Wetland),
        landLine(Terrain.Tundra),
        landLine(Terrain.Snow),
        `The sea: ${gives(TERRAIN_YIELD[Terrain.Ocean])}. With ${SPECIALS[Terrain.Ocean]?.name ?? 'Fish'}: ${gives(SPECIALS[Terrain.Ocean]?.gives ?? TERRAIN_YIELD[Terrain.Ocean])}.`,
      ),
      points(
        'A river runs through the middle of some hexes. It gives its hex 1 more Trade, and it is water for farmland on its own hex and on the hexes beside it. It does nothing to marching or to fights.',
        'A road gives 1 more Trade on grassland, plains and desert.',
        `A railroad gives its hex half as much Food, Production and Trade again (${RAIL_PERCENT}% of each, rounded down), as in Civ 1.`,
        `A chiefdom and a kingdom work their land poorly: a hex that gives ${POOR_RULE_FROM} or more of Food, of Production or of Trade gives 1 less of it. A republic and a democracy get all of it, and 1 Trade more from every hex that gives Trade; a democracy gets 1 more again from a hex that gives ${RICH_TRADE_FROM} or more with that. Grassland with farmland that feeds 3 under a king feeds 4 in a republic, so cities grow larger and faster there.`,
      ),
    ],
  },
  {
    key: 'mood',
    title: 'Happy and unhappy citizens',
    blocks: [
      text(`The first ${CONTENT_CITIZENS} citizens of a city are content and the rest are unhappy. If a city has more unhappy citizens than happy ones it is in disorder: it makes no Production and no Trade until that is put right.`),
      text(`A city that the start of your turn finds in disorder ${REVOLT_TURNS} turns in a row revolts: it goes over to one of the nations you are at war with, picked by chance, and your units in it and the units it built go with it. At war with nobody, it stays yours, in disorder. A city left to place its own citizens keeps enough of them entertaining that it is never in disorder, so only a city whose citizens you place yourself can revolt.`),
      text(`Military units outside your cities make citizens unhappy, in peace and at war. In ${GOVERNMENTS.filter((one) => one.afieldUnhappy > 0).map((one) => `a ${one.name.toLowerCase()} each makes ${one.afieldUnhappy}`).join(' and in ')} unhappy in the city it is homed to; the Assembly Hall takes 1 off that. A unit with no home, such as those you began with, upsets nobody. ${GOVERNMENTS.filter((one) => one.peaceUnits !== null).map((one) => `A ${one.name.toLowerCase()} holds ${one.peaceUnits} outside its cities in peace`).join(', and ').replace(', and A', ', and a')}: for every ${UNREST_STEP} beyond, or part of ${UNREST_STEP}, one more citizen is unhappy in every city of yours. A unit in any city of yours upsets nobody, and a ship in port and an aircraft based in a city are in a city. Settlers, Sentinels and support planes are not military units: they cannot attack, and they make nobody unhappy anywhere. Every military unit is still paid for, in a city or out of it (see Money). The city screen says how many.`),
      text(`A big nation is corrupt, and how corrupt goes by its government. For each city beyond those the government rules well, every city of yours loses some of its Production and of its Trade, up to ${CORRUPTION_MOST}%: ${GOVERNMENTS.map((one) => `a ${one.name.toLowerCase()} ${one.corruption}% for each city past ${one.ruledCities}`).join(', ')}. With 20 cities a chiefdom loses ${16 * 3}% of everything, a kingdom ${14 * 2}%, a republic ${12}% and a democracy nothing. A Courthouse halves the loss in its city. The city screen says what it comes to.`),
      points(
        'Every 2 Luxury, from Trade or from entertainers, make one content citizen happy, or one unhappy citizen content, whether the size of the city or your units upset them.',
        'A Temple calms 2 citizens, a Theater 3 and a Stadium 4, whether the size of the city or your units upset them.',
        'Each armed unit in the city calms one, up to 3, in a chiefdom only.',
        `An entertainer makes ${SPECIALIST_YIELD} Luxury and is not unhappy; a tax collector makes ${SPECIALIST_YIELD} tax, and a scientist ${SCIENTIST_YIELD} science.`,
        'Some wonders make citizens content in every city.',
      ),
      text(`We Love the President's Day: under a republic or a democracy, a city of ${CELEBRATE_FROM} or more citizens with no unhappy citizens, and at least as many happy citizens as content ones (those off the land count as content), celebrates. It grows by a citizen every turn it has Food to spare, whatever its store holds. Raise the Luxury rate to bring it about.`),
    ],
  },
  {
    key: 'money',
    title: 'Money',
    blocks: [
      text('Tax comes in. The keep of your buildings (1 to 3 each a turn) goes out. The top bar shows your money and what it gains or loses a turn.'),
      text(`Units cost no money. Every unit, Settlers and ships too, costs the city that built it (its home) ${UNIT_SUPPORT} Production a turn, wherever it is, taken off before the city builds. A city that cannot pay for all the units it built (one in disorder makes nothing to pay with) disbands the newest of them each turn until it can. If its home is taken or razed, a unit is lost with it. A unit standing in another of your cities can make that city its home (Shift+H, or the button under its card): from then on that city pays for it. The units you start with have no home and cost nothing. If you cannot pay your money, a building falls into ruin.`),
    ],
  },
  {
    key: 'science',
    title: 'Science',
    blocks: [
      text(
        `The science of all your cities adds up toward one discovery you have chosen in the Science window (S). Each discovery needs one or two earlier ones. Every discovery has a fixed price by its age, whatever you learn first, so choosing one changes the price of no other: ${AGE_PRICES.map((price, age) => `${price.toLocaleString('en-US')} science in the age of ${AGES[age].name.toLowerCase()}`).join(', ')}. The early ones come quickly and the last ones take the whole game; the straight line to a late weapon is no cheaper than its discoveries are. Two at the very end cost far more than their age: Entrenchment ${OWN_PRICES['entrenchment'].toLocaleString('en-US')} and the jet engine ${OWN_PRICES['jet-engine'].toLocaleString('en-US')} (the Modern bomber). Four discoveries bring aircraft: Flight the Bomber and the anti-aircraft gun, The helicopter the attack helicopter, Heavy aircraft the support plane and the Air defense, and the jet engine the Modern bomber. A discovery that two other nations know costs you a third of its price, whether you have met them or not, so a nation that falls behind catches up.`,
      ),
      text(`There are ${DISCOVERIES.length} discoveries in six ages, from Farming to the jet engine. A discovery brings weapons, buildings, wonders, governments or things Settlers can build. The window says what each one brings and what it leads to.`),
      text('Libraries and Universities raise a city\'s science. So do citizens set to study.'),
    ],
  },
  {
    key: 'units',
    title: 'Units',
    blocks: [
      text('A unit is soldiers plus a weapon. A city builds it for the Production cost of the two together. The Encyclopedia (U) opens on Your units, a count of the units you have and how well trained they are; its Battle results page counts the units you have lost in battle and those you have destroyed, by kind and by nation, and says how lucky you were: the chance of winning at least as many if all your fights were fought again at the same odds; its Units page shows the types of soldier and every weapon with its numbers. Click a unit of yours on the map and its card says the turn it was made and the units it has destroyed.'),
      points(
        'Defenders have Defense +50%. Attackers have Attack +50%. Both carry anything held in the hand, ride any horse and serve any gun.',
        `Militia carry the same weapons and add nothing to them: no Attack, no Defense, no Movement, and your nation cannot train them. Their men cost ${soldierDef(Soldier.Militia).cost} Production, where Defenders and Attackers cost ${soldierDef(Soldier.Defender).cost}: Militia with a spear cost ${soldierDef(Soldier.Militia).cost + weaponByKey('spear').cost}, Defenders with one ${soldierDef(Soldier.Defender).cost + weaponByKey('spear').cost}. Like every unit they cost their city 1 Production a turn.`,
        `Rangers carry the same weapons and have 1 more Movement. Attacking from hills their Attack is +${RANGER_HILLS_PERCENT}%, and from a mountain +${RANGER_MOUNTAIN_PERCENT}%. Their men cost ${soldierDef(Soldier.Ranger).cost} Production, where Defenders and Attackers cost ${soldierDef(Soldier.Defender).cost}.`,
        'Operators run the machines: chariots, armored cars and tanks, every ship and every aircraft. Nobody else can, and Operators carry nothing else. They have no bonus.',
        'Attack and Defense come from the weapon, changed by the soldiers who carry it. Movement is how far it goes in a turn.',
        'A unit is raised as Conscripts (80% of its numbers), as Regulars (100%) in a city with a Barracks and as Veterans (120%) in a city with an Academy.',
        `Every ${WINS_PER_PROMOTION} wins, attacking or defending, a unit goes up a level, as far as Elite (140%). A unit that attacks a stack and destroys it counts a win for every unit of the stack.`,
        `Training raises it too. In the Training window (T) you choose one of the four types that can be trained (Defenders, Attackers, Rangers, Operators; not Militia): every unit of that type goes up a level after ${TRAIN_TURNS} turns of training. A unit keeps the turns it has trained when you turn to another type. Training costs nothing.`,
        'A unit standing in a city of yours can be re-armed with a newer weapon for money. It keeps its soldiers, its training and its wins.',
        `Armored cars and tanks make only so many attacks before they must be refilled: ${weaponsNow().filter((weapon) => weapon.travel !== 'air' && attacksOf(weapon) > 0).map((weapon) => `the ${weapon.name.toLowerCase()} ${attacksOf(weapon)}, for ${refuelOf(weapon)} money`).join('; ')}. A vehicle with none left still moves and defends, and is never lost for it. It is refilled in a city or at a watchtower of yours, or aboard an aircraft carrier of yours, as soon as you have the money: when it comes in, or at the start of a turn. One that has made only some of its attacks is refilled too, for that share of the price.`,
        'Any number of units share a hex. Outside a city or a fort, a stack that loses its fight is lost whole.',
      ),
      text('Settlers carry no weapon and cannot fight.'),
      text(`A Sentinel comes with ${discoveryDef(soldierDef(Soldier.Sentinel).discovery ?? '').name} and costs ${soldierDef(Soldier.Sentinel).cost}. It has no Attack and no Defense, so whatever attacks it destroys it. It moves 3 and sees ${SENTINEL_SIGHT} hexes, where other units see 1. On any land but a city it builds a watchtower (B), at once, and is used up. A watchtower sees ${TOWER_SIGHT} hexes every way for as long as the game lasts. It is a base too, as a city is: any number of your aircraft can land there and are refuelled, and a tank or an armored car that comes to it is refilled, for the same money. Nothing destroys it, but a land unit of a nation at war with its holder takes it by walking onto it. Units in forest and jungle stay hidden from it unless they are on the next hex.`),
      text('Settlers, Sentinels and support planes are not military units: they cannot attack, and they make no citizen unhappy (see Happy and unhappy citizens).'),
    ],
  },
  {
    key: 'fights',
    title: 'Fights',
    blocks: [
      text('A fight is one roll. The attacker wins with a chance of its Attack divided by its Attack plus the defender\'s Defense, and the loser is destroyed. Nobody is worn down and nobody retreats. A fight is played out on the map, and nothing is written of it.'),
      points(
        'The defender is the unit on the hex with the best Defense.',
        `The land helps the defender: forest, hills and mountains most. So does a fort, a Fortress in a city (+${FORTRESS_PERCENT}% for each of its ${FORTRESS_PARTS} parts, which show as wall round the city), and being fortified. A river makes no difference.`,
        `Fortify is an order (F). The unit stays where it is until you give it another order, and the game no longer comes to it for orders. Once it has stood a whole turn without moving or attacking it defends at +${DUG_IN_PERCENT}%. With Entrenchment, a late discovery, a unit fortified outside a city is entrenched and defends at +${ENTRENCHED_PERCENT}% instead; inside a city it is only fortified. A unit that only stands still, without the order, gets nothing. A ship, an aircraft or an unarmed unit given the same order stands on sentry: it waits, and gets nothing for it.`,
        'A unit fortified or on sentry in a city of yours is inside the city: a click on the map does not select it. To wake it, open the city (double-click it, or O) and click the unit under Units: it is woken, and the city closes with it selected.',
        'If the defender is destroyed, every unit on its hex is destroyed with it, unless the hex is a city or a fort: there only the defender is lost.',
        'A unit may not step from one hex beside an enemy unit straight to another hex beside one.',
        'Each attack won against a unit in a city kills one of the city\'s citizens, but never its last.',
        'Walk into a city with nobody in it and it is yours. Any land unit takes it, Settlers too. Taking it kills one of its citizens, and a city with only 1 citizen is destroyed: it is gone from the map.',
        'A trebuchet, a cannon and an attack helicopter take no notice of a Fortress; a Bomber and a Modern bomber meet all of it. A howitzer takes no notice of forts either.',
      ),
    ],
  },
  {
    key: 'settlers',
    title: 'What Settlers do',
    blocks: [
      points(
        'A city, on any land a city can stand on, even the hex beside another city.',
        'A road: a step along it costs a third of a Movement point, whatever the land, and on grassland, plains and desert it adds 1 Trade.',
        `Farmland on grassland, plains, desert or hills (with Farming): ${FARM_FOOD[Terrain.Grassland]} more Food. It needs water: a river through the hex or beside it, a lake or the sea, a city, or other farmland with water. It takes ${IMPROVE_TURNS_USUAL} turns, ${IMPROVE_TURNS[Terrain.Hills]} in hills.`,
        `A mine (with Mining): ${MINE_PRODUCTION[Terrain.Hills]} more Production in hills, ${MINE_PRODUCTION[Terrain.Mountain]} more in mountains, in desert and on gold wherever it lies. It takes ${IMPROVE_TURNS[Terrain.Hills]} turns in hills and mountains. Gold takes no farmland, in hills or in mountains.`,
        `Clearing (with Farming): forest becomes plains in ${CLEAR[Terrain.Forest].turns} turns, and jungle or wetland becomes grassland in ${CLEAR[Terrain.Jungle].turns}.`,
        `Planting a forest (with Bronze working) on grassland or plains in ${PLANT[Terrain.Grassland].turns} turns, or on jungle or wetland in ${PLANT[Terrain.Jungle].turns}.`,
        `A fort (with Masonry), on any land but wetland, mountains too, in ${improvementDef(Improvement.Fort).turns} turns: units in it defend at +${improvementDef(Improvement.Fort).defensePercent}%, on top of what the land gives, and are not lost together. A stone wall round its hex shows it, whoever stands in it.`,
        `A railroad over a road (with The railroad), in ${RAIL_TURNS} turns, starting from a city or from a railroad on the next hex. Moving along it costs almost nothing, and its hex gives half as much Food, Production and Trade again.`,
      ),
      text(`Settlers eat ${SETTLERS_FOOD} Food a turn from the city that built them, for as long as they are in the field, and cost it ${UNIT_SUPPORT} Production like any unit. A city with no Food left in its store loses its Settlers before it loses a citizen, and if the city is taken or razed its Settlers are lost with it. The Settlers you start with eat nothing.`),
      text('A special resource stays with its hex when the land changes, and becomes the resource of the new land: clear a forest with Game and you have plains with Horses.'),
      text('Tick Auto on a unit of Settlers in a city and they improve that city\'s land by themselves, the hexes its citizens work first. When it is done they go on to your nearest other city with land left to improve, and come off Auto only when there is none. An enemy unit can wreck what stands on a hex.'),
      text(`Settlers on auto also keep a share of each city's land as forest. Of a city's forest, grassland, plains, jungle and wetland, so much is to be forest: where there is more they clear it, the forest that could be farmed first, and where there is less they plant it, jungle and wetland first and then the land that cannot be farmed. A new game starts at ${FOREST_SHARE_START}%. Under the city's land on the city screen you set the share for every city, and another for that city if you like; "Leave forest alone" stops it, and a game saved before there was a share starts there. A hex with a special resource is never changed and is not counted. Clearing takes Farming and planting takes Bronze working. The rivals' Settlers leave forest alone.`),
    ],
  },
  {
    key: 'ships',
    title: 'Ships',
    blocks: [
      text('Sailors crew ships, and a ship is built in a city beside the water. A ship keeps to the water and may put in at a city of yours. A galley keeps to the coast.'),
      points(
        'Some ships carry land units. Right-click a ship beside your unit to go aboard. When the ship sails, those aboard go with it, and they step off onto the land beside it.',
        'Units aboard a ship stand on sentry: the game does not come to them for orders. To land one, click the ship\'s hex until that unit is selected, then send it ashore.',
        'A ship attacks a ship beside it, or the land units on a shore hex beside it. When a ship is sunk, everything on its hex goes down with it.',
        `A destroyer does neither: it shells the land. It attacks the enemy units your nation sees on any land hex within ${weaponByKey('destroyer').shells} hexes of it, beside it or not, and when it loses nothing happens to it. It sees ${weaponByKey('destroyer').sight} hexes itself, as far as it fires: only a unit in forest or jungle further off than the next hex has to be seen by somebody else. It attacks no ship, and defends itself when one attacks it.`,
        'A ship may also fire on an enemy city with nobody in it. Each shot takes a point of Movement and kills one citizen, but never the last. Trees do not save a city: a ship in range fires on it whether you see who is in it or not.',
        `A battleship sees ${weaponByKey('battleship').sight} hexes every way and an aircraft carrier ${weaponByKey('aircraft-carrier').sight}, where other units see 1.`,
        'A Harbor gives a city 1 more Food from every water hex it works.',
      ),
    ],
  },
  {
    key: 'aircraft',
    title: 'Aircraft',
    blocks: [
      text(`Aircrew fly aircraft. An aircraft flies over the map like any unit, over land and sea alike, a hex for each point of its Movement, and over whatever stands there. Its base is a city or a watchtower of yours, any number of them, or an aircraft carrier, which has ${HANGAR} places that its aircraft share with the land units aboard: ending its move there it lands. Anywhere else it is in the air.`),
      points(
        `An aircraft may be in the air only so many turns: ${weaponsNow().filter((weapon) => weapon.travel === 'air' && airTurnsOf(weapon) !== Infinity).map((weapon) => `the ${weapon.name.toLowerCase()} ${airTurnsOf(weapon)}`).join(', ')}. At 1 it must land in the turn it takes off; at 3 it may end two turns in the air and must land in the third. One that ends the last of its turns away from a base is lost. The attack helicopter never has to land. The hexes marked for a selected aircraft are those it can fly to and still get home from, and its bases are ringed in green.`,
        'It attacks an enemy on the hex beside it, ringed in red, on land or at sea. Each attack takes a point of Movement, and it may make several in a turn. It is one roll, as in any fight. If it wins, what it attacked is destroyed. If a ground unit or a ship beats it, nothing happens: the aircraft is unharmed.',
        'It bombs a city beside it of a nation you are at war with (the buttons on its card). It fights the city\'s best defender. A win takes one citizen from the city, and a city with one citizen is gone from the map. A loss does nothing.',
        'An aircraft in the air stands on no hex. Other units move and fight under it as if it were not there, and it may not end its move over a unit or a city of another nation.',
      ),
      points(
        'Three things shoot an aircraft down: an anti-aircraft gun or an Air defense (which comes with Heavy aircraft and is twice as strong), whose Attack and Defense are tripled against it; an attack helicopter; and any aircraft at its base in the city attacked, if nothing there defends better. And only an anti-aircraft gun, an Air defense and an attack helicopter can attack an aircraft that is in the air: when one attacks a hex with enemy aircraft over it, it fights the best of those, and not what stands under them. The guns of a rival do it: one fires on an aircraft of yours in the air beside it, and drives up to one it sees within its Movement.',
        `The attack helicopter never has to land: it comes back to a base only to be given its attacks again. It sees ${weaponByKey('attack-helicopter').sight} hexes every way and carries 1 land unit, as a support plane carries ${weaponByKey('support-plane').seats}. It attacks an aircraft in the air as it attacks anything else, at its plain Attack. When it loses an attack nothing happens to it, against an aircraft too: only an anti-aircraft gun or an Air defense that it attacks and loses to shoots it down. In the air it is destroyed only by an anti-aircraft gun, an Air defense or another attack helicopter that attacks it and wins.`,
        `An aircraft makes only so many attacks before it must be refuelled: ${weaponsNow().filter((weapon) => weapon.travel === 'air' && attacksOf(weapon) > 0).map((weapon) => `the ${weapon.name.toLowerCase()} ${attacksOf(weapon)}`).join(', ')}. Bombing a city is one of them. When it is at a base it is refuelled by itself for money, each aircraft at its own price for all its attacks: ${weaponsNow().filter((weapon) => weapon.travel === 'air' && attacksOf(weapon) > 0).map((weapon) => `the ${weapon.name.toLowerCase()} ${refuelOf(weapon)}`).join(', ')}. One that has made only some of them pays that share of the price. If you do not have the money it gets back as many attacks as you can pay for, and the rest at the start of the first turn you can.`,
        'An aircraft carrier takes its aircraft where it goes. If it is sunk they are lost.',
        `An aircraft carrier also carries land units: ${HANGAR} places in all, for land units and aircraft in any mix. A tank or an armored car aboard with no attacks left is refilled there as in a city of yours.`,
      ),
      points(
        `The support plane makes no attacks and is never refuelled. It sees ${weaponByKey('support-plane').sight} hexes every way, where other units see 1, and carries ${weaponByKey('support-plane').seats} land units of any kind.`,
        'A unit goes aboard a plane that is where the unit is: in a city of yours or at a watchtower of yours where the plane stands, or out in the field with the plane in the air over it. Select the unit and choose Board, or select the plane and choose Pick up. An attack helicopter carries a unit the same way. Aboard, it is on no hex: it defends nothing, and it is lost if the plane is. A unit fortified in a city is woken there first.',
        'It gets off on the land the plane is over (the buttons on the plane\'s card), if no unit or city of another nation is there and it is land the unit can cross. All aboard get off when the plane lands in a city of yours. A unit that gets off moves no more that turn.',
      ),
    ],
  },
  {
    key: 'government',
    title: 'Governments and wonders',
    blocks: [
      text(`You start as a chiefdom. Kingdom, Republic and Democracy come with discoveries. Each sets how high tax and Luxury may go (science has no limit), how many military units your nation holds in peace outside its cities (its standing army), how many cities it rules well, and how your people take a war. Changing takes a revolution of ${REVOLUTION_TURNS} turns, and for those turns you are ruled as a chiefdom. The Government window (V) lists them all.`),
      text('A wonder is built once in the whole world, by the first nation to finish it, and gives its owner one strong effect in every city they hold. Whoever holds its city holds the wonder. You can build a wonder only once another nation has made its discovery too, so the nation ahead in science does not take them all. The same window lists the 18 wonders and who has them.'),
    ],
  },
  {
    key: 'nations',
    title: 'War and peace',
    blocks: [
      text('You meet a nation when your units or cities come beside theirs. Its ruler speaks to you, and you can speak to it from the Nations window (N).'),
      points(
        'At peace, neither of you may attack the other, walk into the other\'s cities or wreck the other\'s land.',
        'A strong nation may ask a price for peace.',
        `A peace made or paid for holds each side by its own government: ${GOVERNMENTS.map((one) => `a ${one.name.toLowerCase()} ${one.peaceHold === 0 ? 'can break it at once' : `after ${one.peaceHold} turns`}`).join(', ')}. Paying a price for a peace you already have starts the count again.`,
        'War one side declares is war for both: the other need not wait to fight back.',
        `Once a peace is broken, the two nations cannot make peace again for ${BROKEN_PEACE_TURNS} turns, whoever broke it.`,
        `At peace you can trade science from the Nations window: one discovery each. You choose what you take, from what the other nation knows and you could learn now, and it chooses the same way. A rival may offer you a trade too, and trades with any nation but the one far ahead of every other on the power graphs. Two nations trade, or one refuses the other, once in ${TRADE_TURNS} turns.`,
      ),
    ],
  },
  {
    key: 'levels',
    title: 'Difficulty, worlds and saves',
    blocks: [
      text(`New game opens the new game menu every time, with a new random world filled in; nothing starts until you press its button. There you choose your nation, how many rivals you face, the size of the world and the difficulty: ${DIFFICULTIES.map((one) => one.name).join(', ')}. A rival is one of three players: one from the middle of training, one that is the best that training found and founds its first cities where they can make Settlers at once, with Settlers the first thing they make, and one that founds its first cities the same way, plans its wars (it scouts a nation, gathers a force beside its cities or aboard ships, and strikes them all at once), works out its Luxury every turn, and teams up: while one nation is 30 in 100 ahead of every other on the power graphs, it keeps peace with the rest and makes war on that one. A Recruit's rivals are all the first, a Captain's all the second, a Marshal's all the third. A Sergeant meets two of the first in three and one of the second, a Colonel two of the second in three and one of the third; which rival is the odd one changes with the world, and you are not told. No level gives them more income or lower prices than you have, and every rival knows only the land its own units have seen, as you do.`),
      text('A world is made from its seed: the same seed and size always give the same world. The page address holds both, so a link opens the same world.'),
      text(`A few huts stand about every world: ${HUTS_STANDARD} on a standard one, fewer on a small one and more on a large one, far apart and away from where the nations start. The first land unit of any nation to walk onto a hut finds one of three things, each as likely as the others: an advanced tribe that joins the nation as a new city on that hex, ${HUT_MONEY} money, or a discovery it could have worked toward. Nothing bad is ever in a hut, and once opened it is gone.`),
      text('There are three sizes of world: small, standard, and large, which has half as much land again as the standard one. Every nation starts at a place drawn by lot from all the land of the world, yours too. Some games you start beside a rival; some games you start alone on a continent, and meet nobody until you have ships.'),
      text('The game saves itself at the start of every turn, in this browser, and carries on from there when you come back. The Game button saves under a name, loads, and saves to a file you can keep or move to another device.'),
      text('To play on an iPad as an app: open the game in Safari, tap Share, then Add to Home Screen. It opens full screen from its own icon and works with no internet. The app keeps its own saved games, apart from those in Safari: to take one along, save it to a file in Safari and load the file in the app. On a tablet or a phone the game also saves when you leave it part way through a turn.'),
    ],
  },
]

/** The version of the game, as the Help window shows it. */
export const VERSION = '1.0'

/** The chapter a new player is shown first. */
export const FIRST_CHAPTER = MANUAL[0].key
