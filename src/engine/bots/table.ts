/**
 * The numbers the three bots of a nation decide by (PLAN.md, section 0.6,
 * "the rivals as three bots").
 *
 * A nation the computer plays this way is run by three bots, each with its
 * own part of the table:
 *
 * - the government bot (government.ts) chooses what to find out, how the
 *   nation is ruled, its rates, its wars, and one number that binds the
 *   other two: the share of the nation's Production that goes to military
 *   units;
 * - the military bot (military.ts) has the first pick of the cities up to
 *   that share, orders every military unit, spends the money put by on
 *   the units it needs, and moves and fights with all of them;
 * - the city bot (cities.ts) has the rest of the Production: buildings,
 *   Settlers, Caravans and wonders; it founds the cities and improves the
 *   land.
 *
 * Every number here is found by tournament: nothing but winning scores a
 * table.
 */

import { RIVAL_CITY_GAP } from '../../data/cities.ts'
import type { GameState } from '../game/game.ts'

/** What the government bot decides by. */
export interface GovernmentNumbers {
  /**
   * The share of the nation's Production that goes to military units, in
   * percent, for each of the six ages of the tree of discoveries: `share`
   * in the first, `share2` in the second and so on. A nation is in the age
   * of the newest discovery it has (see share.ts).
   */
  readonly share: number
  readonly share2: number
  readonly share3: number
  readonly share4: number
  readonly share5: number
  readonly share6: number
  /** Points added to that share for each city the nation has lost in the last twenty turns. */
  readonly shareLost: number
  /**
   * The least tax it sets, in percent, for the ten turns after it has lost a city, taken or destroyed: the money buys the units
   * its cities have in work. (With half its cities making too little to keep one more unit, a larger share of the Production
   * raises hardly any.) 0 or left out, its tax goes on as it was.
   */
  readonly taxLost?: number
  /**
   * The tax and the Luxury it sets, in percent, for each of the six ages,
   * as the share goes: `tax` and `luxury` in the first, `tax2` and
   * `luxury2` in the second and so on; what the two leave is science, so
   * all three rates go by the age (PLAN.md, decision 193). Tax goes up by
   * itself while the nation cannot pay its way.
   */
  readonly tax: number
  readonly tax2: number
  readonly tax3: number
  readonly tax4: number
  readonly tax5: number
  readonly tax6: number
  readonly luxury: number
  readonly luxury2: number
  readonly luxury3: number
  readonly luxury4: number
  readonly luxury5: number
  readonly luxury6: number
  /** The Luxury it sets in place of `luxury` under a government whose cities celebrate We Love the President's Day (PLAN.md, decision 171). */
  readonly celebrate: number
  /**
   * Under such a government, in place of `celebrate`: every turn it tries every Luxury and sets the one that brings most, counting
   * for each city that would celebrate and grow a citizen worth what one more would add to the city over this many turns
   * (src/engine/bots/civics.ts). At 0 it sets `celebrate`.
   */
  readonly lovePlan?: number
  /** In that choice, what a point of science is worth beside a point of Production or money (`cities.science` without the number). */
  readonly loveScience?: number
  /** In that choice, at 0.5 or more: Luxury may take the tax as well as the science, while its invasion asks for no money. */
  readonly loveAll?: number
  /**
   * Catching up (14 December 2026): once this share of the discoveries open to it, in percent, is known already to two other
   * nations (from 15 December 2026; before, to a nation it had met), it puts its Trade into science: its tax is `catchUpTax` in every age (raised only as its keep asks), and its cities
   * count a point of science at `catchUpScience` when they choose what to build. It reads this from the prices in its Science
   * window, as a player does: a discovery two other nations know costs a third. At 0, or without the number, it never does.
   */
  readonly catchUp?: number
  readonly catchUpTax?: number
  readonly catchUpScience?: number
  /**
   * Teaming up (14 December 2026). A nation is far ahead while its power, the three graphs of the Power window taken together
   * (`powerShares`), is this many percent of the next nation's or more: 130 is a lead of 30 in 100. While another nation is far
   * ahead, a rival with the number stands for peace with every nation but that one, plans no invasion of them, and with
   * `teamWar` at 0.5 or more stands for war with the one ahead whenever it can reach it (at 0 it goes to war with it as with
   * any nation, and invades it alone). A rival still short of its first cities (`firstCities`) joins nothing. At 0, or
   * without the number, never.
   */
  readonly teamAt?: number
  readonly teamWar?: number
  /**
   * Trading science (15 December 2026; diplomacy/trade.ts). At 1 it trades a discovery for a discovery with any nation it is
   * at peace with, whenever the two can: it offers, and it agrees when asked. At 2 the same, but never with the nation that is
   * far ahead in power (`teamAt` in 100 of the next nation's, or 130 for a table without that number). It takes the discovery
   * that would cost it most. At 0, or without the number, it never trades.
   */
  readonly tradeScience?: number
  /** The highest government it will change to: 0 a chiefdom, 1 a kingdom, 2 a republic, 3 a democracy. */
  readonly rule: number
  /** It makes war on a nation it can march to once it is this strong beside it, in percent of the other's strength. */
  readonly warAt: number
  /**
   * `warAt` for each age after the first, as the share goes: `warAt` in
   * the first age, `warAt2` in the second and so on. A table from before
   * these has its one number in every age.
   */
  readonly warAt2?: number
  readonly warAt3?: number
  readonly warAt4?: number
  readonly warAt5?: number
  readonly warAt6?: number
  /**
   * With bombers of its own, as many as `airWing` or more, it makes war at
   * this share of what its age asks, in percent: at 50, a nation that asks
   * 170 goes to war at 85. At 100 its bombers change nothing.
   */
  readonly warAir?: number
  readonly airWing?: number
  /** It starts no war while it is fighting this many nations. */
  readonly wars: number
  /**
   * It makes war on a nation it can reach whose score is this share, in
   * percent, of the scores it knows (its own and those of the nations it
   * has met), however strong the two are and whatever other wars it has.
   * At 100 it never does.
   */
  readonly leaderAt?: number
  /** What a discovery is worth to it: for a weapon that attacks better, for one that defends better, for a government it means to have, for what lets Settlers improve the land, and for buildings and wonders (by what the city bot thinks of them). */
  readonly learnAttack: number
  readonly learnDefense: number
  readonly learnRule: number
  readonly learnLand: number
  readonly learnWorks: number
  /** What a discovery that brings a new ship is worth. */
  readonly learnSea: number
  /**
   * A nation alone (share.ts): from this turn on, one that has met none of the nations still in play (0: never asked). While
   * alone its military has no more than `shareAlone` of its Production (100: as in its age), and the discovery of the first ship
   * that carries soldiers is worth `aloneSea` to its research (0: nothing more than `learnSea`).
   */
  readonly aloneFrom?: number
  readonly shareAlone?: number
  readonly aloneSea?: number
  /** From this turn a nation that knows of no city of another it can march to makes for ships (`aloneSea`). Without the number: from `aloneFrom`. */
  readonly seaFrom?: number
}

/** What the city bot decides by. */
export interface CityNumbers {
  /** What one more of each thing a turn is worth to it, when it weighs what a city should build. */
  readonly food: number
  readonly production: number
  readonly money: number
  readonly science: number
  /** What a citizen put back to work by a Temple, a Theater or a Stadium is worth. */
  readonly content: number
  /** What a Fortress is worth, and what a Barracks or an Academy is, for each point of Production the city gives to units. */
  readonly walls: number
  readonly training: number
  /** What a wonder is worth, and a trade route. */
  readonly wonder: number
  readonly routes: number
  /** What founding a city is worth, for each point of the site's worth; and what Settlers to improve the land are worth. */
  readonly settle: number
  readonly improve: number
  /**
   * What a city founded over the sea is worth beside one on its own land:
   * 0 and it founds none, 1 the same. And how far over the sea it looks
   * for a place, in hexes from a port of its own (colonies.ts).
   */
  readonly colonies: number
  readonly colonyReach: number
  /** It keeps one unit of Settlers for every this many cities, and one besides. */
  readonly settlersEvery: number
  /**
   * `settlersEvery` for each age after the first, as the share goes. A
   * table from before these has its one number in every age.
   */
  readonly settlersEvery2?: number
  readonly settlersEvery3?: number
  readonly settlersEvery4?: number
  readonly settlersEvery5?: number
  readonly settlersEvery6?: number
  /**
   * Which cities make Settlers: one with at least this much Food left over
   * a turn, that makes at least this much Production, and has at least this
   * many citizens (the game itself asks for 2). At 0, 0 and 2 any city
   * that may, does.
   */
  readonly settlersFood?: number
  readonly settlersProduction?: number
  readonly settlersSize?: number
  /**
   * At 0.5 or more a city orders Settlers only if, a citizen smaller, it could feed them for the walk to their place (its store
   * against one turn's shortfall a hex, times this number), and Settlers short of Food settle on the best place they can still
   * reach. At 0 Settlers are ordered and walk without a thought for Food.
   */
  readonly feedSettlers?: number
  /**
   * Its first cities (14 December 2026): while it has fewer cities than this, fights nobody and knows of a place for one more,
   * its Settlers found a city only where a city could make Settlers at once (a city of one citizen with the Food Settlers eat to
   * spare and `firstMake` Production, by the land it has seen), and every city of its that can makes Settlers before anything
   * else, saving what it makes while it has one citizen; the military is owed no share meanwhile, and has a city only when the
   * city can make no Settlers and wants nothing else. With no such place in reach by the land seen, the best place as its table
   * reckons places. Its first Settlers look for such a place for `capitalWalk` turns, and then go to the place nearest to one
   * that they have seen. At 0, or without the number, as before.
   */
  readonly firstCities?: number
  readonly firstMake?: number
  /** For a table whose first Settlers look for a place (`capitalWalk`): at 0.5 or more they found where a city of one citizen would have this much Food to spare, by the land seen; at 0, where the place looks worth 10. */
  readonly capitalFood?: number
  /** While this many of its Settlers are not yet at work on the land, the next ones improve land even with a place for a city in reach. At 0 a city comes first, always. */
  readonly landFirst?: number
  /**
   * The turns its cities look ahead to choose what to build (src/engine/bots/civics.ts): each thing a city could build is played
   * forward in it, growth and all, and the one that brings most for each turn the city is at it is built. At 0 a city chooses by
   * what each thing brings now for its cost, as before 13 December 2026.
   */
  readonly civicPlan?: number
  /**
   * Settlers kept on the land: for every so many hexes its citizens work that Settlers could still improve and none is at, it
   * has one more unit of Settlers than its cities-to-be ask for (`settlersEvery`), and puts it to that land, a hex somebody works
   * before one nobody does. At 0 its Settlers improve land only when there is no place for a city.
   */
  readonly landPer?: number
  /** For a table that keeps Settlers on the land: the cities it has before it begins to. */
  readonly landFrom?: number
  /** For a table that keeps Settlers on the land, at 0.5 or more: Settlers with no place for a city and no hex a citizen works left to improve are let go. */
  readonly landSpare?: number
  /** For a table that looks ahead: what a new city counts for beside what its look ahead reckons (1 without the number). */
  readonly civicSettle?: number
  /**
   * A city that neither the city bot nor the military wants anything in builds an improvement all the same (`spareBuilding`),
   * and does not stand with no order: at 1 one its income could keep, at 2 any; at 3 and 4 the same, and before the military
   * is offered the city beyond its share; at 5 and 6 as 1 and 2, and a building holds no city: one at a building is asked
   * afresh every turn what it should make, and keeps what it has stored. At 0 such a city stores what it makes.
   */
  readonly alwaysBuild?: number
  /** How much further its Settlers walk to improve a hex a citizen works than one nobody works, in Movement. At 0 they take the nearest. */
  readonly workedFirst?: number
  /**
   * 1, and its Settlers go over the sea while there is still a place for a
   * city they can walk to, when the place over the sea is worth more by
   * `colonies` than the one at home. 0, and only with no place at home.
   */
  readonly colonyEarly?: number
  /** The units that hold a city of its own on another land than its first city's, if that is more than a city's guards. */
  readonly colonyGuards?: number
  /**
   * How many hexes its first Settlers may walk to a better place before they
   * found the nation's first city: they go only where the place looks worth
   * more than the walk. At 0 the city is founded where they start.
   */
  readonly capitalWalk?: number
  /**
   * 1, and it reckons a place for a city it has seen only some of by the land
   * it has seen there, taking the rest to be as good: it settles toward the
   * edge of what it knows. 0, and land it has not seen counts for nothing.
   */
  readonly guessSites?: number
  /**
   * 1, and each of its units of Settlers has a place of its own: no two walk
   * to the same place or to places too near each other for two cities, and a
   * city orders Settlers only for a place nobody is going to. 0, and each
   * takes the best place it knows, whoever else is going there.
   */
  readonly claims?: number
  /**
   * What a city at the size it cannot grow past gives a Waterworks, on top
   * of the Food it has left over: as much as that many points of what its
   * other buildings bring a turn. At 0 it goes by the Food alone, and a
   * table that thinks little of Food and much of money builds none until
   * the city has a great deal of Food over.
   */
  readonly waterworks?: number
  /** Settlers look for a place to found a city no further off than this, and a site must be at least this good. */
  readonly siteReach: number
  readonly siteWorth: number
  /**
   * It founds no city nearer than this many hexes to another city, its own
   * or anybody's: 4 leaves three hexes between two cities, 1 lets them
   * touch. The game has no such rule (PLAN.md, decisions 177 and 178).
   */
  readonly cityGap: number
}

/** What the military bot decides by. */
export interface MilitaryNumbers {
  /** The units that hold each city; this many more while it sees an enemy within `alarm` hexes of the city. */
  readonly guards: number
  readonly guardsNear: number
  readonly alarm: number
  /** The units that hold its first city, the one whose loss can end it, if that is more than a city's guards. */
  readonly homeGuards: number
  /** 0 or 1: at 1 the units it raises to hold a city are Militia, which cost less and defend less, and at 0 Defenders (PLAN.md, decision 190). */
  readonly militia: number
  /** Of its field units, the share that are Rangers and the share that are guns, in percent. */
  readonly rangers: number
  readonly guns: number
  /** What Movement is worth in a field unit: 0 for nothing, 1 for twice the Movement being worth twice the Attack. */
  readonly speed: number
  /** How much the cost counts when it chooses a field unit: 0 for the strongest whatever it costs, 1 for the most Attack for the Production. */
  readonly thrift: number
  /** It attacks in the open at this chance to win or better, in percent; and a city, once it has massed for it, at this. */
  readonly attackAt: number
  readonly stormAt: number
  /** It has massed for a city when this many of its field units stand within three hexes of it. Until then they wait two hexes off. */
  readonly mass: number
  /** What ground that defends twice as well is worth to a unit choosing where to stop, in Movement spent to get there. */
  readonly cover: number
  /** What a hill or a mountain is worth to Rangers choosing where to stop, in Movement spent to get there. */
  readonly perch: number
  /** What it costs a unit to stop where others of its nation stand in the open: a stack there falls together. */
  readonly spread: number
  /**
   * The most of its units it lets stand on one hex in the open: a unit
   * with no other hex to step to waits where it is, so an army that sets
   * out together goes a few at a time. At 0 as many as come.
   */
  readonly stackMost?: number
  /** What it goes for: an enemy unit near one of its cities, an enemy unit anywhere, and a city to take. */
  readonly defend: number
  readonly hunt: number
  readonly cities: number
  /** The money put by that the city bot may not touch: it is for the units the military bot needs. */
  readonly warChest: number
  /**
   * 1 if its field army goes for one city at a time, gathering first what
   * it reckons the city takes (campaign.ts); 0 if every unit chooses for
   * itself. `force` is the part of what it reckons that it sets out with,
   * in percent. `siege` is the share of its field units that are guns while
   * the city it goes for has a Fortress, in percent.
   */
  readonly campaign: number
  readonly force: number
  readonly siege: number
  /**
   * 1 if it makes war by invasion (invasion.ts): one nation chosen, the
   * whole field army gathered, war declared when it has gathered, and every
   * city of the nation stormed at once. `invadeAt`: how strong it must
   * stand beside a nation to choose it, in percent. `invadeForce`: of the
   * field units it reckons the nation's cities take, the share it sets out
   * with, in percent. `invadeOdds`: the chance at which a unit of the
   * strike attacks, in percent. `invadeTurns`: a strike that takes no city
   * for this many turns is given up. `invadeTax`: its tax while it
   * strikes, if that is more than its age asks, in percent. `wing`: the
   * bombers it keeps for an invasion once it can make them. `lift`: the
   * most ferries it builds to carry one over the sea.
   */
  readonly invade?: number
  readonly invadeAt?: number
  readonly invadeForce?: number
  readonly invadeOdds?: number
  readonly invadeTurns?: number
  readonly invadeTax?: number
  readonly wing?: number
  readonly lift?: number
  /** While it has an invasion on, the military has no less than `invadeShare` in 100 of its Production. `invadeUnits`: the most units in the force. `invadeCover`: it strikes when this many in 100 of the cities it knows of the nation have beside them the units they take. */
  readonly invadeShare?: number
  readonly invadeUnits?: number
  readonly invadeCover?: number
  /** `invadeGrade`: over 0, the force is only units whose weapon attacks as well as the lance and no worse than this many in 100 of the best it can make. `invadeHold`: over 0, it strikes only when the units beside the cities are good for this many in 100 of all that holds the nation's cities. `invadeKeep`: 1, and in a strike a unit that is no match for the city it would go for stays in a city of its own. */
  readonly invadeGrade?: number
  readonly invadeHold?: number
  readonly invadeKeep?: number
  /** In a strike with bombers the bombers clear the cities and the units of the force walk in: a unit of the force attacks a city only at this chance or better, in percent. */
  readonly groundOdds?: number
  /** It invades nobody before it can make a weapon for the field that attacks this well: 12, the lance. */
  readonly invadeFrom?: number
  /** `makePeace`: 1, and at war with the nation it means to invade it makes peace first, and deploys in the peace. `invadeDump`: the most units it sends into one city that nobody holds. `invadeScouts`: the units of the force that explore the nation's land while it does not know all its cities. */
  readonly makePeace?: number
  readonly invadeDump?: number
  readonly invadeScouts?: number
  /** `invadeStay`: the units of the force that stay in each city it takes in a strike. `invadeKnow`: of 100 cities of the nation, how many it must know before it strikes with only most of its force in place. */
  readonly invadeStay?: number
  /** `carriers`: the aircraft carriers a table that invades keeps, once it has two bombers for each. `carrierWing`: the bombers a carrier takes aboard. */
  /** `airClears`: its bombers open a city that this many units hold at most, for a unit of the force to walk into. `bomberMin`: the chance in 100 at which a bomber of a strike attacks what holds a city. `airTax`: its tax while a bomber of its strike waits for fuel. */
  readonly airClears?: number
  /** `invadeLand`: at 1 the force of a plan that goes by land is picked from the units on a land where it knows a city of the nation. `airAhead`: how many turns ahead of the force its bombers clear cities in a strike (0: only where a unit walks in the same turn). */
  readonly invadeLand?: number
  /** `scoutsGoIn`: at 1 a scout that is of the force goes for the city of its share in a strike when it can be at it that turn. `scoutsThird`: at 1 no more than a third of the units that could go are scouts of the deployment (one at least). */
  readonly scoutsGoIn?: number
  readonly scoutsThird?: number
  /** `invadeGuard`: while it has an invasion on, each of its own cities within this many hexes of a city it knows of that nation keeps one unit (0: none). */
  readonly invadeGuard?: number
  /** The waits of a plan, in turns: `invadeWait`, how long it deploys by land before it strikes with what is in place (25 without the number); `invadeRest`, how long it rests after a plan (15); `peaceWait`, how long it asks a nation it is at war with for peace before it strikes as it stands (20). */
  readonly invadeWait?: number
  readonly invadeRest?: number
  readonly peaceWait?: number
  /** `invadeLeast`: a strike launched for any reason but enough cities covered (`invadeCover`) asks this many in 100 of all the nation's cities covered; under that it gives the plan up. 0: one city. */
  readonly invadeLeast?: number
  /** `invadeStall`: after this many turns of a strike with no city taken it makes peace again and deploys in it (4 without the number). */
  readonly invadeStall?: number
  readonly airAhead?: number
  readonly bomberMin?: number
  /**
   * The air plan (PLAN.md, 13 December 2026). `airPlan`: at 1 its bombers attack what holds every city of the nation it strikes
   * that they reach, every turn, with no unit of the force needed near, at `airOdds` in 100 or better (20 without the number);
   * where a gun made for aircraft or a fighter would shoot the bomber down, at `attackAt`. `planes`: the support planes it
   * keeps once it can make them: they find the nation's cities in the peace and show its bombers what holds them in the strike.
   * `airlift`: at 1 a support plane carries units of the force to the cities of their share that are far. `airWait`: at 1 a
   * strike waits, while there is time, until its bombers are based within a flight of a city of the nation. `airNow`: at 1,
   * at war with the nation and its bombers so based, it strikes at once and asks for no peace first.
   */
  readonly airPlan?: number
  readonly airOdds?: number
  /** `plainBombers`: at 1 it builds the cheapest bomber it can make, and does not turn it into a better one. `airChest`: with the air plan and a plan on, the money it puts by for fuel, in refuellings of all its bombers; its tax is `airTax` until it has it. */
  readonly plainBombers?: number
  readonly airChest?: number
  /** `airBuys`: at 1, with the air plan and a plan on, it buys the carriers, bombers and support planes its cities have ordered as soon as it has the money. */
  readonly airBuys?: number
  /** `airForward`: at 1, in a strike, a bomber with nothing in reach flies out toward the nearest held city of the nation and stays in the air, to attack next turn and land in a city its force has taken. */
  readonly airForward?: number
  /** `airFrom`: it builds the bombers of its invasion only while its plan has seen this many units in all holding the cities of the nation (0: always). */
  readonly airFrom?: number
  /** `airDeadlyAt`: with the air plan, the chance in 100 a bomber asks to attack a city whose defender would shoot it down, a gun made for aircraft or a fighter that comes up (without it, the chance its table asks of any attack). */
  readonly airDeadlyAt?: number
  /** `carrierFirst`: at 1, once it can make an aircraft carrier it starts one at once in its port that makes most, keeps it in work, and with a plan on puts its price by and buys it. */
  readonly carrierFirst?: number
  /** `invadeOpen`: with a bomber (or always, `invadeOpenAlways` at 1) the ground strikes only when this many in 100 of all the nation's cities stand open as far as it has seen; under that, its force keeps to its ships and its own cities and its bombers make the war. */
  readonly invadeOpen?: number
  readonly invadeOpenAlways?: number
  /** `carrierPlan`: at 1, a carrier lies by the city it remembers most units in, waits off its port for its bombers, and takes land units of the force aboard in the places left, which it puts ashore in the strike. */
  readonly carrierPlan?: number
  /** `airliftArmed`: at 1, its support planes set units down by the cities of a nation with riflemen or armored cars too. */
  readonly airliftArmed?: number
  /** `airColony`: at 1, with no invasion on, a support plane carries Settlers bound over the sea to the place and sets them down on it; and it builds one plane while such Settlers wait. */
  readonly airColony?: number
  readonly planes?: number
  readonly airlift?: number
  readonly airWait?: number
  readonly airNow?: number
  readonly airTax?: number
  /**
   * What a table that invades keeps money for before its cities buy anything:
   * at 1 the fuel of its bombers that wait with no attacks left, at 2 of all
   * its aircraft, at 3 of its vehicles too. At 0 it keeps none, and they are
   * refuelled with what is left over.
   */
  readonly fuelFirst?: number
  /** 1, and in a strike its aircraft land in the city of its own nearest the enemy's cities that they reach, a city just taken too; 0, and at the base nearest them. */
  readonly landForward?: number
  /** For a table that answers bombing: a city within this many hexes of an attack from the air it remembers counts as attacked itself. */
  readonly raidNear?: number
  readonly carriers?: number
  readonly carrierWing?: number
  readonly invadeKnow?: number
  /**
   * 1 if it answers attacks from the air on its cities (fleet.ts): a city
   * attacked in the last twenty turns wants `flakBombed` guns for aircraft
   * and a fighter of its own, a city within three hexes of one wants a gun,
   * and a city attacked `wallsAt` times or more builds its Fortress. And
   * its units attack a hex where an enemy aircraft stands, and its fighters
   * one in the air, at `bomberOdds` in 100 or better.
   */
  readonly respond?: number
  /**
   * Outdated units let go: a field unit standing in one of its cities that could carry a weapon worth this many times its
   * own, and that the nation has not the money to re-arm this turn, is disbanded, and its city has the point of Production
   * a turn it cost. At 0 every unit is kept, as before 14 December 2026.
   */
  readonly retire?: number
  /**
   * Its ships fire on a city beside them with nobody in it (23 December 2026; units/shelling.ts), unless it is of the nation it
   * invades: at 0.5 or more, and without the number.
   */
  readonly shells?: number
  /**
   * A ship that carries and can fight (the frigate, since 14 December 2026): at 0.5 or more, with nobody aboard, it attacks an
   * enemy beside it at the chance a warship asks, before it goes about its carrying. At 0 a ship that carries never attacks.
   */
  readonly broadside?: number
  /** With `retire`, at 0.5 or more: only while it is at war with nobody it has met. In a war every unit is kept. */
  readonly retirePeace?: number
  /** With `retire`, at 0.5 or more: the units that hold its cities go the same way, by their Defense, but never the last in a city. */
  readonly retireAll?: number
  /** 1 if it keeps one unit in a city while armed land units of a nation it is at peace with stand within two hexes of it. */
  readonly wary?: number
  readonly flakBombed?: number
  readonly wallsAt?: number
  readonly bomberOdds?: number
  /** 1 if its units wreck the enemy's land while they wait on it, 0 if they leave it. */
  readonly raids: number
  /** Of its field units and aircraft together, the share that are aircraft; and of its aircraft, the share that are bombers. In percent. */
  readonly aircraft: number
  readonly bombers: number
  /** A bomber bombs a city at this chance to win or better, in percent. */
  readonly bombAt: number
  /** The anti-aircraft guns a city has once an enemy aircraft can reach it. */
  readonly flak: number
  /** The warships it keeps for each of its ports on open sea. */
  readonly warships: number
  /** The ships that carry soldiers it keeps while every city it could take lies over the sea. */
  readonly ferries: number
  /**
   * Of its field units, the share in percent that go over the sea while it
   * is at war with a nation its ferries can land soldiers on, though it
   * has cities to march to as well: for those it keeps its ferries. At 0
   * it goes over the sea only when every city it could take lies there.
   */
  readonly seaShare?: number
  /** A ferry at its own port waits until it has this many soldiers aboard, or is full, before it sails (every twentieth turn it sails all the same). At 1 it waits only for those on their way. */
  readonly landing?: number
  /** This many of its warships keep beside a ferry of its own that is at sea with soldiers aboard. */
  readonly escorts?: number
  /** While it fights no nation it has met, it raises no more field units once it has this many for each of its cities. At 0 it raises them whatever it has. */
  readonly standing?: number
  /** At 0 a city the city bot wants nothing for is not handed to the military beyond its share: it saves what it makes for its next order. Without the number (or at 1) the military has it, as before 14 December 2026. */
  readonly fillIn?: number
  /**
   * A rival sees what a player in its place sees (knows.ts), so it has to
   * explore. `scouts`: the field units it keeps exploring, its fastest,
   * while there is land it can walk to on the edge of what it has seen and
   * no further than `scoutReach` hexes from a city of its own. `seaScouts`:
   * the ships it keeps exploring while there is such water it knows a way
   * to; with fewer ships than that it builds one, the ship that carries
   * most. With fewer units for the field than `scouts` and land to
   * explore, a city orders one: the fastest it can make. `hutReach`: a
   * scout goes for a hut the nation knows of within this many hexes of it
   * before it goes on exploring (0: it goes for none). `explorers`: the
   * field units it ships to lands where it has no city, to explore them,
   * once it has seen its own lands and has a ship that carries.
   */
  readonly scouts?: number
  readonly scoutReach?: number
  readonly hutReach?: number
  readonly explorers?: number
  readonly seaScouts?: number
  /** How many of its ships explore while the nation is alone (`aloneFrom` in the government's numbers), if that is more than `seaScouts`. */
  readonly aloneScouts?: number
  /**
   * The ships that explore while it has met a nation still in play and knows of no city of it (23 December 2026: a rival with 128
   * cities and 1,364 tanks was at war with a player it had never found). With this number, too, a warship that explores looks for the
   * edge of the known sea before it lies beside an enemy, and an aircraft carrier is no ship to explore with. 0, or without it: as before.
   */
  readonly seekScouts?: number
  /** It has found a nation when it knows this many in 100 of its cities, and one at least. Without the number: one is enough. */
  readonly seekKnow?: number
  /**
   * An invasion goes by land only with this many in 100 of its force on a land where the nation has a city: else by ship, though it
   * holds a city there. 0, or without it: one city of its own on such a land is enough, wherever the force stands.
   */
  readonly invadeAshore?: number
  /**
   * The least chance, in percent, at which its aircraft attack a ship that would not shoot them down (23 December 2026: the user's
   * carriers lay off a rival with 128 jet bombers and none took off). Such an attack costs fuel and no aircraft. Without the
   * number it asks what it asks of any attack (`attackAt`), as before.
   */
  readonly shipAt?: number
  /** For the tools only, never trained: 1, and it knows the whole map and every city from the first turn, as every rival did until 11 December 2026. */
  readonly seesAll?: number
  /**
   * For the tools only, never trained: 1, and it plays with the two
   * corrections of 11 December 2026 (what lies over the sea is told by the
   * land itself, so a strait one hex wide counts; and a unit weighs the
   * nearest cities on its own land, not the nearest as the crow flies). 0,
   * and it plays as before them, so the two can be set against each other.
   */
  readonly fixes?: number
}

export interface BotTable {
  /** Tells this table from a playbook of the old rivals. */
  readonly kind: 'bots'
  readonly government: GovernmentNumbers
  readonly cities: CityNumbers
  readonly military: MilitaryNumbers
}

/** The table the tournaments start from: every number a plain guess. */
export const FIRST_BOTS: BotTable = {
  kind: 'bots',
  government: {
    share: 50,
    share2: 50,
    share3: 50,
    share4: 50,
    share5: 50,
    share6: 50,
    shareLost: 0,
    tax: 30,
    tax2: 30,
    tax3: 30,
    tax4: 30,
    tax5: 30,
    tax6: 30,
    luxury: 0,
    luxury2: 0,
    luxury3: 0,
    luxury4: 0,
    luxury5: 0,
    luxury6: 0,
    celebrate: 0,
    rule: 1,
    warAt: 100,
    warAt2: 100,
    warAt3: 100,
    warAt4: 100,
    warAt5: 100,
    warAt6: 100,
    warAir: 100,
    airWing: 1,
    wars: 1,
    leaderAt: 100,
    learnAttack: 1,
    learnDefense: 1,
    learnRule: 1,
    learnLand: 1,
    learnWorks: 1,
    learnSea: 0.5,
    aloneFrom: 0,
    shareAlone: 100,
    aloneSea: 0,
  },
  cities: {
    food: 1,
    production: 1,
    money: 1,
    science: 1,
    content: 1,
    walls: 1,
    training: 1,
    wonder: 1,
    routes: 1,
    settle: 1,
    improve: 1,
    colonies: 1,
    colonyReach: 20,
    settlersEvery: 3,
    settlersEvery2: 3,
    settlersEvery3: 3,
    settlersEvery4: 3,
    settlersEvery5: 3,
    settlersEvery6: 3,
    settlersFood: 0,
    settlersProduction: 0,
    settlersSize: 2,
    landFirst: 0,
    workedFirst: 0,
    colonyEarly: 0,
    colonyGuards: 0,
    capitalWalk: 0,
    guessSites: 0,
    claims: 0,
    feedSettlers: 0,
    capitalFood: 0,
    waterworks: 0,
    siteReach: 10,
    siteWorth: 6,
    cityGap: RIVAL_CITY_GAP,
  },
  military: {
    guards: 1,
    guardsNear: 1,
    alarm: 3,
    homeGuards: 1,
    militia: 0,
    rangers: 10,
    guns: 0,
    speed: 0.5,
    thrift: 0.5,
    attackAt: 50,
    stormAt: 40,
    mass: 2,
    cover: 0.5,
    perch: 1,
    spread: 0.5,
    stackMost: 0,
    defend: 2,
    hunt: 1,
    cities: 1,
    warChest: 60,
    campaign: 0,
    force: 100,
    siege: 30,
    raids: 1,
    aircraft: 10,
    bombers: 50,
    bombAt: 50,
    flak: 1,
    warships: 0.25,
    ferries: 2,
    seaShare: 0,
    landing: 1,
    escorts: 0,
    standing: 0,
    scouts: 2,
    scoutReach: 20,
    hutReach: 6,
    explorers: 1,
    seaScouts: 1,
    aloneScouts: 0,
    seesAll: 0,
    fixes: 1,
    invade: 0,
    invadeAt: 100,
    invadeForce: 100,
    invadeOdds: 40,
    invadeTurns: 25,
    invadeTax: 60,
    wing: 4,
    lift: 4,
    invadeShare: 0,
    invadeUnits: 20,
    invadeCover: 60,
    invadeGrade: 0,
    invadeHold: 0,
    invadeKeep: 0,
    groundOdds: 75,
    invadeFrom: 12,
    makePeace: 1,
    invadeDump: 3,
    invadeScouts: 2,
    invadeStay: 1,
    airClears: 2,
    invadeLand: 0,
    airAhead: 0,
    bomberMin: 50,
    airTax: 100,
    fuelFirst: 1,
    landForward: 1,
    raidNear: 6,
    carriers: 2,
    carrierWing: 3,
    invadeKnow: 75,
    respond: 0,
    wary: 0,
    flakBombed: 2,
    wallsAt: 2,
    bomberOdds: 25,
  },
}

/**
 * A table read from a file, with the first table's number for any it does
 * not name: a table from before a number was added. A table from before
 * the share went by the age has its one share in every age, and one from
 * before the tax and the Luxury did has its one of each in every age.
 */
/** One of a table's numbers that go by the age: the first age's under `name`, the others under `name2` to `name6`. A table of a game saved before they went by the age has the one, for every age. */
export function byAge(numbers: object, name: string, age: number): number {
  const loose = numbers as Record<string, number | undefined>
  const first = loose[name] as number
  const at = Math.max(1, Math.min(6, age))
  return at === 1 ? first : (loose[`${name}${at}`] ?? first)
}

/** Does a table play with the corrections of 11 December 2026? A table of a game saved before them does. */
export function fixed(table: BotTable): boolean {
  return (table.military.fixes ?? 1) >= 0.5
}

/** How far from every other city a table founds its own: a table of a game saved before the number was (decision 178) has none, and is read as the first. */
export function cityGapOf(table: BotTable): number {
  return table.cities.cityGap ?? RIVAL_CITY_GAP
}

export function wholeTable(table: BotTable): BotTable {
  const one = table.government?.share ?? FIRST_BOTS.government.share
  const tax = table.government?.tax ?? FIRST_BOTS.government.tax
  const luxury = table.government?.luxury ?? FIRST_BOTS.government.luxury
  const ages = {
    ...{ share2: one, share3: one, share4: one, share5: one, share6: one },
    ...{ tax2: tax, tax3: tax, tax4: tax, tax5: tax, tax6: tax },
    ...{ luxury2: luxury, luxury3: luxury, luxury4: luxury, luxury5: luxury, luxury6: luxury },
  }
  const war = table.government?.warAt ?? FIRST_BOTS.government.warAt
  const every = table.cities?.settlersEvery ?? FIRST_BOTS.cities.settlersEvery
  return {
    kind: 'bots',
    government: { ...FIRST_BOTS.government, ...ages, ...{ warAt2: war, warAt3: war, warAt4: war, warAt5: war, warAt6: war }, ...table.government },
    cities: { ...FIRST_BOTS.cities, ...{ settlersEvery2: every, settlersEvery3: every, settlersEvery4: every, settlersEvery5: every, settlersEvery6: every }, ...table.cities },
    military: { ...FIRST_BOTS.military, ...table.military },
  }
}

/** Is this a table for the three bots, and not a playbook of the old rivals? */
export function isBotTable(table: unknown): table is BotTable {
  return typeof table === 'object' && table !== null && (table as { kind?: unknown }).kind === 'bots'
}

/** The table a nation's three bots play by, or null for a nation the old rivals play. */
export function botsOf(game: GameState, nation: number): BotTable | null {
  return game.bots?.[nation] ?? null
}

/** What the military is still owed of a nation's Production, in points: less than nothing when it has had more than its share. */
export function owedOf(game: GameState, nation: number): number {
  return game.owed?.[nation] ?? 0
}

export function withOwed(game: GameState, nation: number, owed: number): GameState {
  const list = game.nations.map((_, other) => (other === nation ? owed : (game.owed?.[other] ?? 0)))
  return { ...game, owed: list }
}
