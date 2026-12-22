/**
 * Governments: how a nation is ruled (PLAN.md, section 0.3).
 *
 * Every nation starts as a chiefdom. Each other government comes with a
 * discovery. A government says how many military units the nation holds
 * outside its cities in peace (its standing army), how well the land is worked and what its Trade is worth,
 * how many cities it rules well and how corrupt it is past that, how far one rate can be pushed, and how
 * well soldiers in a city keep order.
 *
 * Changing government takes a revolution: for a few turns the nation is
 * ruled as a chiefdom and makes no science, and then the new government
 * begins.
 *
 * This is a data table. Values are starting points to be tuned by playtesting.
 */

import { TUNING } from './tuning.ts'

export const Government = {
  Chiefdom: 0,
  Kingdom: 1,
  Republic: 2,
  Democracy: 3,
} as const

export interface GovernmentDef {
  readonly id: number
  readonly key: string
  readonly name: string
  /** The key of the discovery it comes with, or null for the one every nation starts under. */
  readonly discovery: string | null
  /** Trade added to every worked hex that already gives Trade. */
  readonly tradeBonus: number
  /** Trade added again to a worked hex that gives `RICH_TRADE_FROM` or more Trade with that. */
  readonly richTrade: number
  /** The land is worked poorly: a hex that gives 3 or more of Food, of Production or of Trade gives 1 less of it. */
  readonly poorLand: boolean
  /**
   * The military units the whole nation holds in peace outside its cities:
   * its standing army.
   * With more, citizens are born unhappy in every one of its cities: 1 for
   * every `UNREST_STEP` units beyond, or part of that many. A unit standing
   * in a city of its nation is at peace and is not counted. Null for a
   * government that counts them by `afieldUnhappy` instead.
   */
  readonly peaceUnits: number | null
  /**
   * The citizens each military unit outside the nation's cities makes
   * unhappy in the city it is homed to, as in Civilization (22 December
   * 2026, the user's): 1 in a republic and 2 in a democracy, in peace and at
   * war. A unit with no home upsets nobody. 0 for the two that hold a
   * standing army.
   */
  readonly afieldUnhappy: number
  /** The cities it rules without corruption. */
  readonly ruledCities: number
  /** For each city beyond those, what every city of the nation loses of its Production and of its Trade, in percent. */
  readonly corruption: number
  /** The unhappy citizens each unit in a city makes content. */
  readonly calmPerUnit: number
  /** Its cities can celebrate We Love the President's Day (PLAN.md, decision 171). */
  readonly celebrates: boolean
  /**
   * The turns it keeps a peace it has made or paid for before it can break
   * it. The other side is held by its own government, and a peace either
   * side breaks is gone for both.
   */
  readonly peaceHold: number
  /** What it does, in words. */
  readonly text: string
}

export const GOVERNMENTS: readonly GovernmentDef[] = [
  {
    id: Government.Chiefdom,
    key: 'chiefdom',
    name: 'Chiefdom',
    discovery: null,
    tradeBonus: 0,
    richTrade: 0,
    poorLand: true,
    peaceUnits: 6,
    afieldUnhappy: 0,
    ruledCities: 4,
    corruption: 4,
    calmPerUnit: 1,
    celebrates: false,
    peaceHold: 0,
    text: 'A standing army of 6: holds 6 military units outside its cities in peace. A hex that gives 3 or more of anything gives 1 less of it. Rules 4 cities without corruption; each city more costs every city 4%. Each armed unit in a city calms an unhappy citizen there, up to 3. Can break a peace at once.',
  },
  {
    id: Government.Kingdom,
    key: 'kingdom',
    name: 'Kingdom',
    discovery: 'kingship',
    tradeBonus: 0,
    richTrade: 0,
    poorLand: true,
    peaceUnits: 8,
    afieldUnhappy: 0,
    ruledCities: 6,
    corruption: 3,
    calmPerUnit: 0,
    celebrates: false,
    peaceHold: 3,
    text: 'A standing army of 8: holds 8 military units outside its cities in peace. A hex that gives 3 or more of anything gives 1 less of it, as in a chiefdom. Rules 6 cities without corruption; each city more costs every city 3%. Units in a city calm nobody. Keeps a peace 3 turns before it can break it.',
  },
  {
    id: Government.Republic,
    key: 'republic',
    name: 'Republic',
    discovery: 'republic',
    tradeBonus: 1,
    richTrade: 0,
    poorLand: false,
    peaceUnits: null,
    afieldUnhappy: 1,
    ruledCities: 8,
    corruption: 3,
    calmPerUnit: 0,
    celebrates: true,
    peaceHold: 6,
    text: 'The land gives all it has: no hex gives less for being rich. +1 Trade from every worked hex that gives Trade. Each military unit outside its cities makes 1 citizen unhappy in the city it is homed to, and units in a city calm nobody. Rules 8 cities without corruption; each city more costs every city 3%. Keeps a peace 6 turns before it can break it. A city of 3 or more with no unhappy citizens, and at least as many happy citizens as content ones (those off the land count as content), celebrates We Love the President\'s Day: it grows by 1 citizen every turn it has Food to spare.',
  },
  {
    id: Government.Democracy,
    key: 'democracy',
    name: 'Democracy',
    discovery: 'parliament',
    tradeBonus: 1,
    richTrade: 1,
    poorLand: false,
    peaceUnits: null,
    afieldUnhappy: 2,
    ruledCities: 20,
    corruption: 1,
    calmPerUnit: 0,
    celebrates: true,
    peaceHold: 15,
    text: 'The land gives all it has: no hex gives less for being rich. +1 Trade from every worked hex that gives Trade, and 1 more again from a hex that gives 3 or more with that. Each military unit outside its cities makes 2 citizens unhappy in the city it is homed to, and units in a city calm nobody. Keeps a peace 15 turns before it can break it. Rules 20 cities without corruption; each city more costs every city 1%. A city of 3 or more with no unhappy citizens, and at least as many happy citizens as content ones (those off the land count as content), celebrates We Love the President\'s Day: it grows by 1 citizen every turn it has Food to spare.',
  },
]

export function governmentDef(id: number): GovernmentDef {
  const def = GOVERNMENTS[id]
  if (!def) throw new Error(`Unknown government ${id}`)
  return def
}


/** Past the military units a government holds in peace outside its cities, every this many more (or part of that many) make 1 more citizen unhappy in every city of the nation. */
export const UNREST_STEP = 4

/** How many citizens are born unhappy in every city of a nation with this many military units outside its cities, under a government that holds a standing army. */
export function unrestOf(rule: GovernmentDef, units: number): number {
  return rule.peaceUnits !== null && units > rule.peaceUnits ? Math.ceil((units - rule.peaceUnits) / UNREST_STEP) : 0
}

/** Corruption never takes more than this, in percent. */
export const CORRUPTION_MOST = 75

/**
 * How much of its Production and of its Trade every city of a nation with
 * this many cities loses, in percent: so much for each city beyond those its
 * government rules well. A city with a Courthouse loses half of it
 * (`COURTHOUSE_PERCENT` in the buildings).
 */
export function corruptionOf(rule: GovernmentDef, cities: number): number {
  return Math.min(CORRUPTION_MOST, Math.max(0, cities - rule.ruledCities) * rule.corruption * TUNING.corruption)
}

/** A revolution lasts this many turns before the new government begins. */
export const REVOLUTION_TURNS = 2
