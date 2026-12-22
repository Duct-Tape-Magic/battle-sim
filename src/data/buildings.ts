/**
 * Buildings: what a city can build, once each, with its Production
 * (PLAN.md, section 0.3). A building costs a little money every turn to
 * keep, and comes with a discovery.
 *
 * This is a data table. Values are starting points to be tuned by playtesting.
 */

export const Building = {
  Barracks: 0,
  Academy: 1,
  Granary: 2,
  Waterworks: 3,
  Temple: 4,
  Theater: 5,
  Stadium: 6,
  MarketHall: 7,
  Exchange: 8,
  Library: 9,
  University: 10,
  Fortress: 11,
  Workshop: 12,
  Factory: 13,
  Harbor: 14,
  Courthouse: 15,
} as const

export type BuildingId = (typeof Building)[keyof typeof Building]

export interface BuildingDef {
  readonly id: BuildingId
  readonly key: string
  readonly name: string
  /** The Production it takes to build. */
  readonly cost: number
  /** What it costs in money each turn to keep. */
  readonly upkeep: number
  /** The discovery a nation needs before it can build one. */
  readonly discovery: string
  /** The building a city must have first, or null. */
  readonly needs: BuildingId | null
  /** How many unhappy citizens it makes content. */
  readonly content: number
  /** What it does, in a few words. */
  readonly effect: string
}

/** What a Market hall adds to a city's tax and Luxury, in percent, and what an Exchange adds again (PLAN.md, decision 171). */
export const MARKET_PERCENT = 50
export const EXCHANGE_PERCENT = 100
/** What a Library adds to a city's science, in percent, and what a University adds again (PLAN.md, decision 171). */
export const LIBRARY_PERCENT = 50
export const UNIVERSITY_PERCENT = 100
/** What a Workshop and a Factory add to a city's Production, in percent. */
export const WORKSHOP_PERCENT = 25
export const FACTORY_PERCENT = 50
/** A Fortress is built a part at a time, each at the building's cost and each with its upkeep. */
export const FORTRESS_PARTS = 4
/** Defense a unit in a city gains for each part of its Fortress, in percent. */
export const FORTRESS_PERCENT = 50
/** What a Courthouse takes off the corruption in its city, in percent. */
export const COURTHOUSE_PERCENT = 50
/** The share of its Food a city with a Granary keeps when it grows, in percent. */
export const GRANARY_PERCENT = 50

const b = (
  id: BuildingId,
  key: string,
  name: string,
  cost: number,
  upkeep: number,
  discovery: string,
  effect: string,
  needs: BuildingId | null = null,
  content = 0,
): BuildingDef => ({ id, key, name, cost, upkeep, discovery, needs, content, effect })

export const BUILDINGS: readonly BuildingDef[] = [
  b(Building.Barracks, 'barracks', 'Barracks', 40, 1, 'feudal-levy', 'Units built here are Regulars, not Conscripts, and no pirates raid the city'),
  b(Building.Academy, 'academy', 'Academy', 100, 2, 'standing-army', 'Units built here are Veterans', Building.Barracks),
  b(Building.Granary, 'granary', 'Granary', 60, 1, 'farming', 'The city keeps half its Food when it grows, and no famine strikes it'),
  b(Building.Waterworks, 'waterworks', 'Waterworks', 100, 2, 'engineering', 'Lets the city grow past 10 citizens, and no plague or fire strikes it'),
  b(Building.Temple, 'temple', 'Temple', 40, 1, 'rites', 'Makes 2 unhappy citizens content', null, 2),
  b(Building.Theater, 'theater', 'Theater', 60, 1, 'philosophy', 'Makes 3 unhappy citizens content', null, 3),
  b(Building.Stadium, 'stadium', 'Stadium', 100, 2, 'engineering', 'Makes 4 unhappy citizens content', null, 4),
  b(Building.MarketHall, 'market-hall', 'Market hall', 80, 1, 'coinage', '+50% tax and Luxury'),
  b(Building.Exchange, 'exchange', 'Exchange', 120, 2, 'banking', 'Another +100% tax and Luxury', Building.MarketHall),
  b(Building.Library, 'library', 'Library', 90, 1, 'writing', '+50% science'),
  b(Building.University, 'university', 'University', 120, 2, 'scholarship', 'Another +100% science', Building.Library),
  b(Building.Fortress, 'fortress', 'Fortress', 60, 2, 'masonry', 'Built in 4 parts. Each part: +50% Defense for units in the city, and its own upkeep. No help against a trebuchet, cannon, howitzer or fighter'),
  b(Building.Workshop, 'workshop', 'Workshop', 80, 1, 'guilds', '+25% Production'),
  b(Building.Factory, 'factory', 'Factory', 140, 3, 'factory-system', 'Another +50% Production', Building.Workshop),
  b(Building.Harbor, 'harbor', 'Harbor', 60, 1, 'compass', '+1 Food from every water hex the city works. Only in a city on the coast'),
  b(Building.Courthouse, 'courthouse', 'Courthouse', 40, 1, 'laws', 'Halves the corruption in the city'),
]

/** How many times a building can be built in one city: its parts. */
export function partsOf(id: number): number {
  return id === Building.Fortress ? FORTRESS_PARTS : 1
}

export function buildingDef(id: number): BuildingDef {
  const def = BUILDINGS[id]
  if (!def) throw new Error(`Unknown building id ${id}`)
  return def
}

/** Food a Harbor adds to every water hex its city works. */
export const HARBOR_FOOD = 1
