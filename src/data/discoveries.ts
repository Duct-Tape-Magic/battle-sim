/**
 * Discoveries: the tree of what a nation learns, paid for by science
 * (PLAN.md, section 0.3).
 *
 * A nation works on one discovery at a time. Each needs one or two earlier
 * ones. What a discovery unlocks is said where the thing itself is defined:
 * a weapon, a soldier type, a building and a thing Settlers can build each
 * name the discovery they wait for.
 *
 * The tree is our own, drawn from real history, in six ages.
 *
 * This is a data table. Values are starting points to be tuned by playtesting.
 */

import { TUNING } from './tuning.ts'

export interface AgeDef {
  readonly id: number
  readonly name: string
}

export const AGES: readonly AgeDef[] = [
  { id: 1, name: 'Stone and bronze' },
  { id: 2, name: 'Iron' },
  { id: 3, name: 'Castles' },
  { id: 4, name: 'Gunpowder' },
  { id: 5, name: 'Steam and steel' },
  { id: 6, name: 'Engines and flight' },
]

export interface DiscoveryDef {
  readonly key: string
  readonly name: string
  /** The age it belongs to: 1 to 6. */
  readonly age: number
  /** The keys of the discoveries a nation must have first: none, one or two. */
  readonly needs: readonly string[]
}

const d = (key: string, name: string, age: number, ...needs: string[]): DiscoveryDef => ({ key, name, age, needs })

export const DISCOVERIES: readonly DiscoveryDef[] = [
  // 1. Stone and bronze
  d('farming', 'Farming', 1),
  d('bronze-working', 'Bronze working', 1),
  d('bowmaking', 'Bowmaking', 1),
  d('masonry', 'Masonry', 1),
  d('rites', 'Burial rites', 1),
  d('writing', 'Writing', 1),
  d('oars', 'Oars and rafts', 1),
  d('riding', 'Horse riding', 1),
  d('the-wheel', 'The wheel', 1, 'riding'),
  d('mining', 'Mining', 1, 'bronze-working'),
  // 2. Iron
  d('iron-working', 'Iron working', 2, 'bronze-working', 'mining'),
  d('drill', 'Drill', 2, 'bronze-working'),
  d('coinage', 'Coinage', 2, 'bronze-working'),
  d('mathematics', 'Mathematics', 2, 'writing', 'masonry'),
  d('laws', 'Written law', 2, 'writing'),
  d('kingship', 'Kingship', 2, 'rites', 'laws'),
  d('engineering', 'Engineering', 2, 'masonry', 'the-wheel'),
  d('philosophy', 'Philosophy', 2, 'rites', 'writing'),
  d('trade', 'Trade', 2, 'coinage', 'writing'),
  // 3. Castles
  d('feudal-levy', 'Feudal levy', 3, 'kingship', 'iron-working'),
  d('stirrup', 'The stirrup', 3, 'riding', 'feudal-levy'),
  d('crossbow', 'The crossbow', 3, 'bowmaking', 'feudal-levy'),
  d('siegecraft', 'Siegecraft', 3, 'mathematics', 'engineering'),
  d('sails', 'Sail and rudder', 3, 'oars', 'mathematics'),
  d('scholarship', 'Scholarship', 3, 'philosophy', 'mathematics'),
  d('guilds', 'Guilds', 3, 'trade', 'engineering'),
  d('banking', 'Banking', 3, 'trade', 'laws'),
  d('republic', 'The republic', 3, 'laws', 'philosophy'),
  d('compass', 'The compass', 3, 'sails'),
  d('medicine', 'Medicine', 3, 'philosophy', 'farming'),
  // 4. Gunpowder
  d('gunpowder', 'Gunpowder', 4, 'feudal-levy', 'scholarship'),
  d('cannon-founding', 'Cannon founding', 4, 'gunpowder', 'siegecraft'),
  d('light-horse', 'Light horse', 4, 'gunpowder', 'stirrup'),
  d('standing-army', 'Standing army', 4, 'gunpowder', 'feudal-levy'),
  d('naval-gunnery', 'Naval gunnery', 4, 'compass', 'cannon-founding'),
  d('printing', 'Printing', 4, 'scholarship', 'guilds'),
  d('economics', 'Economics', 4, 'banking', 'printing'),
  d('parliament', 'Parliament', 4, 'republic', 'printing'),
  // The railroad comes in this age (PLAN.md, decision 170).
  d('railroad', 'The railroad', 4, 'economics', 'engineering'),
  // 5. Steam and steel
  d('steam-engine', 'The steam engine', 5, 'economics', 'engineering'),
  d('rifling', 'Rifling', 5, 'standing-army', 'economics'),
  d('steel', 'Steel', 5, 'cannon-founding', 'steam-engine'),
  d('chemistry', 'Chemistry', 5, 'medicine', 'printing'),
  d('factory-system', 'The factory system', 5, 'steam-engine', 'economics'),
  d('ironclads', 'Ironclads', 5, 'steam-engine', 'naval-gunnery'),
  d('automatic-fire', 'Automatic fire', 5, 'rifling', 'steel'),
  d('high-explosives', 'High explosives', 5, 'steel', 'chemistry'),
  d('electricity', 'Electricity', 5, 'steam-engine'),
  d('steel-hulls', 'Steel hulls', 5, 'steel', 'ironclads'),
  // 6. Engines and flight
  d('engine', 'The oil engine', 6, 'steel', 'chemistry'),
  d('flight', 'Flight', 6, 'engine'),
  d('tracked-vehicles', 'Tracked vehicles', 6, 'engine', 'automatic-fire'),
  d('radio', 'Radio', 6, 'electricity'),
  d('submarines', 'Submarines', 6, 'engine', 'steel-hulls'),
  d('metal-aircraft', 'All-metal aircraft', 6, 'flight', 'radio'),
  d('naval-aviation', 'Naval aviation', 6, 'metal-aircraft', 'steel-hulls'),
  d('rocketry', 'Rocketry', 6, 'metal-aircraft', 'high-explosives'),
  d('jet-engine', 'The jet engine', 6, 'metal-aircraft', 'rocketry'),
  d('electronics', 'Electronics', 6, 'radio'),
  d('combined-arms', 'Combined arms', 6, 'tracked-vehicles', 'radio'),
  d('small-arms', 'Modern small arms', 6, 'automatic-fire', 'electronics'),
]

const BY_KEY = new Map(DISCOVERIES.map((one) => [one.key, one]))

export function discoveryDef(key: string): DiscoveryDef {
  const def = BY_KEY.get(key)
  if (!def) throw new Error(`Unknown discovery "${key}"`)
  return def
}

/**
 * The age a game starts in. Every discovery of an earlier age is known to
 * every nation from the first turn: in the first age, none.
 */
export const START_AGE = 1

/** The discoveries every nation knows from the first turn. */
export function startingDiscoveries(): string[] {
  return DISCOVERIES.filter((one) => one.age < START_AGE).map((one) => one.key)
}

/**
 * What a discovery costs in science, for each point of the square of which
 * discovery it is: a nation's tenth costs 100 times this. The early ones
 * come quickly and the late ones slowly. It was 2 until 8 December 2026,
 * then four thirds (PLAN.md, decision 144), and 0.8 since the tuning of
 * decisions 163 and 164, which measured about two games in five then
 * ending with bombers.
 */
export const DISCOVERY_COST = 0.8

/**
 * A discovery the nations a nation has met already know costs it less: this
 * much less, in percent, when every one of them knows it, and in proportion
 * when some do (one of three: a third of it). The nation that is behind
 * catches up; the one ahead pays full price for what nobody knows yet.
 */
export const CATCH_UP_PERCENT = 50

/** The science a nation's next discovery costs when it has made this many in play: 1, 5, 12, 21, 33 and so on, to the nearest whole number. */
export function costOfDiscovery(made: number): number {
  return Math.max(1, Math.round(DISCOVERY_COST * TUNING.discoveryCost * (made + 1) ** 2))
}
