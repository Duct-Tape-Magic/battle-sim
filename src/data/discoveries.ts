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
  d('automatic-fire', 'Automatic fire', 5, 'rifling', 'steel'),
  d('high-explosives', 'High explosives', 5, 'steel', 'chemistry'),
  d('electricity', 'Electricity', 5, 'steam-engine'),
  // It needed Ironclads until 14 December 2026: that discovery went with the ironclad, the one thing it brought.
  d('steel-hulls', 'Steel hulls', 5, 'steel', 'naval-gunnery'),
  // 6. Engines and flight
  d('engine', 'The oil engine', 6, 'steel', 'chemistry'),
  d('flight', 'Flight', 6, 'engine'),
  d('tracked-vehicles', 'Tracked vehicles', 6, 'engine', 'automatic-fire'),
  d('radio', 'Radio', 6, 'electricity'),
  // It was Submarines until 14 December 2026: the submarine is gone, and the destroyer comes with this.
  d('bombardment', 'Bombardment', 6, 'engine', 'steel-hulls'),
  // Four discoveries bring aircraft, each its own (the user, 14 December 2026: "The aircraft discoveries should be flight, which
  // brings the bomber. Then helicopter, which brings the heli. Then heavy aircraft, which brings the support plane. Then jet
  // engine, which brings the modern bomber. Get rid of the filler. No more heavy jets. allow anti-aircraft gun with flight.
  // Allow air defense With Heavy aircraft. Delete rocketry."). Heavy aircraft was All-metal aircraft.
  d('helicopter', 'The helicopter', 6, 'flight'),
  d('heavy-aircraft', 'Heavy aircraft', 6, 'helicopter', 'radio'),
  d('naval-aviation', 'Naval aviation', 6, 'heavy-aircraft', 'steel-hulls'),
  d('electronics', 'Electronics', 6, 'radio'),
  d('combined-arms', 'Combined arms', 6, 'tracked-vehicles', 'radio'),
  d('entrenchment', 'Entrenchment', 6, 'combined-arms', 'high-explosives'),
  d('small-arms', 'Modern small arms', 6, 'automatic-fire', 'electronics'),
  // The jet engine comes last and costs far more than anything else (`OWN_PRICES`): it brings the Modern bomber. It needed
  // Rocketry, which needed Combined arms; with Rocketry gone it needs Combined arms itself.
  d('jet-engine', 'The jet engine', 6, 'heavy-aircraft', 'combined-arms'),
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
 * What a discovery costs in science: one fixed price for every discovery of
 * an age, whatever else the nation knows and whatever it learns first
 * (PLAN.md, decision 186). Choosing one discovery changes the price of no
 * other, and the straight line to a late weapon costs what its discoveries
 * cost, however few they are.
 *
 * Until 10 December 2026 the price went by how many discoveries a nation
 * had made: 0.8 of the square of which one it was, so that the first cost 1
 * and the sixty-first 2,977. The whole tree cost 62,025 then and costs
 * 61,450 now. The first age is dearer than its discoveries were (40 against
 * a mean of 31) and the second and third cheaper (150 and 400 against 185
 * and 508), so that the price climbs less steeply there, as the user asked.
 */
export const AGE_PRICES: readonly number[] = [40, 150, 400, 900, 1600, 2600]

/**
 * A discovery that two nations know costs every other nation a third of its
 * price (the user, 15 December 2026: "Once two civilizations have a science
 * then all the others can discover it at one third the cost"). Any two
 * nations, met or not, and a nation out of the game still counts: once it is
 * so, it stays so. The first nation and the second pay the full price.
 * Until then a discovery cost a nation up to half less by how many of the
 * nations it had met knew it.
 */
export const SHARED_BY = 2
export const SHARED_PRICE_PARTS = 3

/**
 * The discoveries that cost more than their age (12 December 2026): Entrenchment and The jet engine. Rocketry (8,000) and
 * Heavy jets (24,000) cost more too until they went, on 14 December 2026; the jet engine's price is as it was.
 */
export const OWN_PRICES: Readonly<Record<string, number>> = {
  entrenchment: 6000,
  'jet-engine': 20000,
}

/** The science a discovery costs, before anything is taken off for what the nations a nation has met know. */
export function priceOfDiscovery(key: string): number {
  return Math.max(1, Math.round((OWN_PRICES[key] ?? AGE_PRICES[discoveryDef(key).age - 1]) * TUNING.discoveryCost))
}
