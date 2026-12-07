/**
 * Governments: how a nation is ruled (PLAN.md, section 0.3).
 *
 * Every nation starts as a chiefdom. Each other government comes with a
 * discovery. A government says how many units each city keeps for nothing,
 * what the land's Trade is worth, how a war sits with the people, how far
 * one rate can be pushed, and how well soldiers in a city keep order.
 *
 * Changing government takes a revolution: for a few turns the nation is
 * ruled as a chiefdom and makes no science, and then the new government
 * begins.
 *
 * This is a data table. Values are starting points to be tuned by playtesting.
 */

export const Government = {
  Chiefdom: 0,
  Kingdom: 1,
  Republic: 2,
  Democracy: 3,
  PartyState: 4,
} as const

export interface GovernmentDef {
  readonly id: number
  readonly key: string
  readonly name: string
  /** The key of the discovery it comes with, or null for the one every nation starts under. */
  readonly discovery: string | null
  /** The units each city keeps for nothing. */
  readonly freeUnits: number
  /** Trade added to every worked hex that already gives Trade. */
  readonly tradeBonus: number
  /** The land is worked poorly: a hex that gives 3 or more of Food, of Production or of Trade gives 1 less of it. */
  readonly poorLand: boolean
  /**
   * The cities it rules in peace. With more, 1 more citizen is born unhappy
   * in every city, and 1 more again for every `RESTLESS_STEP` cities beyond.
   */
  readonly calmCities: number
  /** Citizens more who are unhappy in every city while the nation is at war. */
  readonly warUnhappy: number
  /** The most any one of tax, science and Luxury can be set to, in percent. */
  readonly mostRate: number
  /** The unhappy citizens each unit in a city makes content. */
  readonly calmPerUnit: number
  /** Rivals' envoys cannot stir up its cities. */
  readonly steady: boolean
  /** What it does, in words. */
  readonly text: string
}

export const GOVERNMENTS: readonly GovernmentDef[] = [
  {
    id: Government.Chiefdom,
    key: 'chiefdom',
    name: 'Chiefdom',
    discovery: null,
    freeUnits: 2,
    tradeBonus: 0,
    poorLand: true,
    calmCities: 4,
    warUnhappy: 0,
    mostRate: 60,
    calmPerUnit: 1,
    steady: false,
    text: 'Each city keeps 2 units for nothing. A hex that gives 3 or more of anything gives 1 less of it. Rules 4 cities in peace. No rate above 60%.',
  },
  {
    id: Government.Kingdom,
    key: 'kingdom',
    name: 'Kingdom',
    discovery: 'kingship',
    freeUnits: 3,
    tradeBonus: 0,
    poorLand: false,
    calmCities: 6,
    warUnhappy: 0,
    mostRate: 70,
    calmPerUnit: 1,
    steady: false,
    text: 'Each city keeps 3 units for nothing. Rules 6 cities in peace. No rate above 70%.',
  },
  {
    id: Government.Republic,
    key: 'republic',
    name: 'Republic',
    discovery: 'republic',
    freeUnits: 1,
    tradeBonus: 1,
    poorLand: false,
    calmCities: 8,
    warUnhappy: 1,
    mostRate: 80,
    calmPerUnit: 0,
    steady: false,
    text: '+1 Trade from every worked hex that gives Trade. Each city keeps 1 unit for nothing. At war, 1 more citizen is unhappy in every city, and units in a city calm nobody. Rules 8 cities in peace. No rate above 80%.',
  },
  {
    id: Government.Democracy,
    key: 'democracy',
    name: 'Democracy',
    discovery: 'parliament',
    freeUnits: 0,
    tradeBonus: 1,
    poorLand: false,
    calmCities: 10,
    warUnhappy: 2,
    mostRate: 100,
    calmPerUnit: 0,
    steady: true,
    text: '+1 Trade from every worked hex that gives Trade. Every unit is paid for. At war, 2 more citizens are unhappy in every city, and units in a city calm nobody. Envoys cannot stir up its cities. Rules 10 cities in peace. Any rate up to 100%.',
  },
  {
    id: Government.PartyState,
    key: 'party-state',
    name: 'Party state',
    discovery: 'party-state',
    freeUnits: 3,
    tradeBonus: 0,
    poorLand: false,
    calmCities: 8,
    warUnhappy: 0,
    mostRate: 80,
    calmPerUnit: 2,
    steady: false,
    text: 'Each city keeps 3 units for nothing, and each unit in a city calms 2 unhappy citizens. Rules 8 cities in peace. No rate above 80%.',
  },
]

export function governmentDef(id: number): GovernmentDef {
  const def = GOVERNMENTS[id]
  if (!def) throw new Error(`Unknown government ${id}`)
  return def
}

/** Past the cities a government rules in peace, every this many more make 1 more citizen unhappy in every city. */
export const RESTLESS_STEP = 4

/** How many more citizens are born unhappy in every city of a nation with this many cities. */
export function restlessOf(rule: GovernmentDef, cities: number): number {
  return cities > rule.calmCities ? 1 + Math.floor((cities - rule.calmCities - 1) / RESTLESS_STEP) : 0
}

/** A revolution lasts this many turns before the new government begins. */
export const REVOLUTION_TURNS = 2
