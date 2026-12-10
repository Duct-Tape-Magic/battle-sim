/**
 * Cities: how big they get, what they make, and where they like to stand.
 *
 * This is a data table: values are starting points to be tuned by playtesting.
 */

export const CitySize = {
  Town: 0,
  City: 1,
  GreatCity: 2,
} as const

export type CitySizeId = (typeof CitySize)[keyof typeof CitySize]

export interface CitySizeDef {
  readonly id: CitySizeId
  readonly name: string
  /** Smallest population of this size, in thousands of people. */
  readonly minPopulation: number
}

export const CITY_SIZES: readonly CitySizeDef[] = [
  { id: CitySize.Town, name: 'Town', minPopulation: 0 },
  { id: CitySize.City, name: 'City', minPopulation: 30 },
  { id: CitySize.GreatCity, name: 'Great city', minPopulation: 180 },
]

/** The size of a city with a population, given in thousands of people. */
export function citySizeFor(population: number): CitySizeId {
  if (population >= CITY_SIZES[CitySize.GreatCity].minPopulation) return CitySize.GreatCity
  return population >= CITY_SIZES[CitySize.City].minPopulation ? CitySize.City : CitySize.Town
}

/** A city works the land this many hexes around it. */
export const CITY_WORK_RADIUS = 2

// ---------------------------------------------------------------------------
// Industries
// ---------------------------------------------------------------------------

export const Industry = {
  Farming: 0,
  Gunsmiths: 1,
  Foundry: 2,
  Shipyard: 3,
} as const

export type IndustryId = (typeof Industry)[keyof typeof Industry]

export interface IndustryDef {
  readonly id: IndustryId
  readonly name: string
  /** What the city's market makes cheaply and in quantity. */
  readonly makes: string
  /** About this share of the world's cities take up the industry, where the land suits it. */
  readonly share: number
  /**
   * How much the city values each improvement on the land it works, by
   * improvement id. A foundry town digs mines first; a farming town lays out
   * fields first.
   */
  readonly landUse: readonly number[]
}

//                                           None Farmland Mine Lumber Fort
export const INDUSTRIES: readonly IndustryDef[] = [
  {
    id: Industry.Farming,
    name: 'Farming',
    makes: 'Recruits, and horses for cavalry and gun teams',
    share: 0.32,
    landUse: [0, 1.4, 0.8, 0.8, 0],
  },
  {
    id: Industry.Gunsmiths,
    name: 'Gunsmiths',
    makes: 'Small arms',
    share: 0.25,
    landUse: [0, 1, 1.2, 1.5, 0],
  },
  {
    id: Industry.Foundry,
    name: 'Foundry',
    makes: 'Artillery, and later armor plate for tanks and ships',
    share: 0.23,
    landUse: [0, 1, 1.7, 0.9, 0],
  },
  {
    id: Industry.Shipyard,
    name: 'Shipyard',
    makes: 'Ships, sailors and marines',
    share: 0.2,
    landUse: [0, 1, 0.9, 1.5, 0],
  },
]

export function industryDef(id: number): IndustryDef {
  const def = INDUSTRIES[id]
  if (!def) throw new Error(`Unknown industry id ${id}`)
  return def
}

// ---------------------------------------------------------------------------
// Where cities stand and how they grow
// ---------------------------------------------------------------------------

/** How good a place each terrain is for a city to stand on, and to have nearby. Index = terrain id. */
//                                 Ocean Coast Grass Forest Jungle Hills Mountain Desert Wetland Tundra Snow Plains
export const SITE_ON: readonly number[] = [0, 0, 1, 0.4, 0.3, 0.75, 0, 0.3, 0.2, 0.25, 0, 1]
export const SITE_NEAR: readonly number[] = [0.2, 0.35, 1, 0.5, 0.25, 0.5, 0.2, 0.1, 0.15, 0.15, 0, 0.9]
/** What a special resource within a city's reach adds to the worth of its site, and a river through a hex of it. */
export const SITE_SPECIAL = 0.6
export const SITE_RIVER = 0.3

/**
 * The computer's nations found no city nearer than this many hexes to another
 * city, their own or anybody's: 4 leaves three hexes between two cities. No
 * rule of the game, and nothing binds the player (PLAN.md, decisions 177 and
 * 178). The three bots have it as a number of their tables (`cityGap`), which
 * starts here; the older rivals use it as it stands.
 */
export const RIVAL_CITY_GAP = 4

/** Every knob of the settlement planner in one place. */
export const SETTLEMENT = {
  /** One city for about this many hexes of land that people can live on. */
  hexesPerCity: 40,
  /** The planner sets its cities at least this many hexes apart. No rule of the game: a nation may found a city beside another (PLAN.md, decision 177). */
  minGap: 4,
  /** A city thins out the sites around it this far away. */
  crowdReach: 8,
  /** An island with at least this much liveable land always gets a town. */
  islandMinLand: 6,
  /** One capital for about this many cities, within the limits below. */
  citiesPerCapital: 6,
  minCapitals: 2,
  maxCapitals: 8,
  /** A body of water at least this many hexes across counts as the sea. */
  seaSize: 30,

  riverBonus: 0.18,
  seaBonus: 0.14,
  lakeBonus: 0.06,

  /** People, in thousands, in 1800: this plus `populationSpread` for the best site. */
  populationBase: 3,
  populationSpread: 22,
  capitalPopulation: 18,
  /** How many times its 1800 size an ordinary city reaches by each year. */
  growth: [
    [1800, 1],
    [1850, 1.7],
    [1900, 3.2],
    [1950, 5],
    [2000, 7.5],
  ],

  /** Roads: links at most this hard to build exist in 1800; the rest follow by `roadsDoneBy`. */
  roadNear: 7,
  roadFar: 24,
  roadsDoneBy: 1900,
  /**
   * How much cheaper it is to follow a road that is already there. Nearer 1,
   * more roads cut straight across country; nearer 0, everything funnels onto
   * a few highways.
   */
  roadReuse: 0.65,
  /**
   * Neighboring hexes that both have a road join up by themselves, so a new
   * road or railroad pays this much extra work for every other route it would
   * touch on its way. Higher keeps routes further apart; 0 lets them run side
   * by side and knit into a web.
   */
  routeCrowding: 1.5,

  /** Railroads: the main lines are laid between these years, the branch lines after. */
  railFrom: 1835,
  railMainBy: 1915,
  railBranchBy: 1940,
  /** This share of the cities, the best of them, get a station. Every capital gets one too. */
  railStationShare: 0.55,
  /** The best cities, this share of all, are also joined by branch lines off the main ones. */
  railBranchShare: 0.3,
  /** How much cheaper a railroad is along an existing road, and along existing track. */
  railAlongRoad: 0.5,
  railReuse: 0.25,

  /** One fort for about this many cities. */
  citiesPerFort: 3.4,
  fortGap: 5,
} as const

export const FIRST_YEAR = 1800
export const LAST_YEAR = 2000
