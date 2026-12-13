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
  /** The highest government it will change to: 0 a chiefdom, 1 a kingdom, 2 a republic, 3 a democracy. */
  readonly rule: number
  /** It makes war on a nation it can march to once it is this strong beside it, in percent of the other's strength. */
  readonly warAt: number
  /** It starts no war while it is fighting this many nations. */
  readonly wars: number
  /** What a discovery is worth to it: for a weapon that attacks better, for one that defends better, for a government it means to have, for what lets Settlers improve the land, and for buildings and wonders (by what the city bot thinks of them). */
  readonly learnAttack: number
  readonly learnDefense: number
  readonly learnRule: number
  readonly learnLand: number
  readonly learnWorks: number
  /** What a discovery that brings a new ship is worth. */
  readonly learnSea: number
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
    wars: 1,
    learnAttack: 1,
    learnDefense: 1,
    learnRule: 1,
    learnLand: 1,
    learnWorks: 1,
    learnSea: 0.5,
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
  },
}

/**
 * A table read from a file, with the first table's number for any it does
 * not name: a table from before a number was added. A table from before
 * the share went by the age has its one share in every age, and one from
 * before the tax and the Luxury did has its one of each in every age.
 */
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
  return {
    kind: 'bots',
    government: { ...FIRST_BOTS.government, ...ages, ...table.government },
    cities: { ...FIRST_BOTS.cities, ...table.cities },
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
