/**
 * Wonders: great works, each built once in the whole world (PLAN.md,
 * section 0.3).
 *
 * There are 18, three for each age, and each comes with a discovery. A
 * city builds one like a building, once another nation knows its discovery
 * too (`rivalKnows`). Each does one thing, for every city of
 * the nation that holds the city it stands in (PLAN.md, decision 196: none
 * works for its own city alone). A wonder goes with its city: whoever takes
 * the city has the wonder.
 *
 * The names and effects are our own.
 *
 * This is a data table. Values are starting points to be tuned by playtesting.
 */

/** What a wonder adds to. */
export type WonderEffect =
  /** Citizens more who are content. */
  | 'content'
  /** Food, Production, Trade, tax or science added to a city. */
  | 'production'
  | 'trade'
  | 'tax'
  | 'science'
  /** Percent added to a city's Production, to its tax and Luxury, or to its science. */
  | 'productionPercent'
  | 'taxPercent'
  | 'sciencePercent'
  /** Trade from every water hex a city works. */
  | 'seaTrade'
  /** The city counts as having a Granary, or a Barracks. */
  | 'granary'
  | 'barracks'
  /** Percent added to the Defense of a unit in a city, or to the Attack of a land unit. */
  | 'cityDefense'
  | 'attack'
  /** A war makes nobody unhappy, whatever the government. */
  | 'calmUnits'

export interface WonderDef {
  readonly id: number
  readonly key: string
  readonly name: string
  /** The age of its discovery: 1 to 6. */
  readonly age: number
  /** The key of the discovery a nation needs before it can build it. */
  readonly discovery: string
  /** The Production it costs. */
  readonly cost: number
  readonly effect: WonderEffect
  /** How much of it: citizens, points or percent. 1 for an effect that is simply there. */
  readonly amount: number
  /** What it does, in words. */
  readonly text: string
}

const w = (
  id: number,
  key: string,
  name: string,
  age: number,
  discovery: string,
  cost: number,
  effect: WonderEffect,
  amount: number,
  text: string,
): WonderDef => ({ id, key, name, age, discovery, cost, effect, amount, text })

export const WONDERS: readonly WonderDef[] = [
  // 1. Stone and bronze
  w(0, 'standing-stones', 'The Standing Stones', 1, 'rites', 120, 'content', 1, '1 more content citizen in every city of yours'),
  w(1, 'great-storehouse', 'The Great Storehouse', 1, 'masonry', 120, 'granary', 1, 'Every city of yours keeps half its Food when it grows, as with a Granary'),
  w(2, 'pilots-tower', "The Pilots' Tower", 1, 'oars', 100, 'seaTrade', 1, '+1 Trade from every water hex your cities work'),
  // 2. Iron
  w(3, 'royal-road', 'The Royal Road', 2, 'trade', 180, 'trade', 2, '+2 Trade in every city of yours'),
  w(4, 'law-pillar', 'The Pillar of Laws', 2, 'laws', 180, 'tax', 2, '+2 money a turn from every city of yours'),
  w(5, 'iron-gate', 'The Iron Gate', 2, 'iron-working', 180, 'cityDefense', 25, 'Units in your cities defend 25% better'),
  // 3. Castles
  w(6, 'house-of-scholars', 'The House of Scholars', 3, 'scholarship', 260, 'sciencePercent', 17, '+17% science in every city of yours'),
  w(7, 'merchants-hall', "The Merchants' Hall", 4, 'economics', 260, 'taxPercent', 17, '+17% tax and Luxury in every city of yours'),
  w(8, 'great-hospice', 'The Great Hospice', 3, 'medicine', 260, 'content', 2, '2 more content citizens in every city of yours'),
  // 4. Gunpowder
  w(9, 'grand-arsenal', 'The Grand Arsenal', 4, 'cannon-founding', 340, 'barracks', 1, 'Units built in any city of yours are Regulars, as with a Barracks'),
  w(10, 'printing-house', 'The Printing House', 4, 'printing', 340, 'science', 2, '+2 science in every city of yours'),
  w(11, 'assembly-hall', 'The Assembly Hall', 4, 'parliament', 340, 'calmUnits', 1, 'Each military unit outside your cities makes 1 citizen fewer unhappy in its home city: none in a republic, and 1 in a democracy'),
  // 5. Steam and steel
  w(12, 'great-ironworks', 'The Great Ironworks', 5, 'chemistry', 440, 'productionPercent', 8, '+8% Production in every city of yours'),
  w(13, 'great-exhibition', 'The Great Exhibition', 5, 'factory-system', 440, 'production', 2, '+2 Production in every city of yours'),
  w(14, 'power-station', 'The Grand Power Station', 5, 'electricity', 440, 'content', 1, '1 more content citizen in every city of yours'),
  // 6. Engines and flight
  w(15, 'research-institute', 'The Research Institute', 6, 'electronics', 560, 'sciencePercent', 33, '+33% science in every city of yours'),
  w(16, 'broadcasting-house', 'Broadcasting House', 6, 'radio', 560, 'trade', 3, '+3 Trade in every city of yours'),
  w(17, 'proving-ground', 'The Proving Ground', 6, 'combined-arms', 560, 'attack', 10, 'Your land units attack 10% better'),
]

export function wonderDef(id: number): WonderDef {
  const def = WONDERS[id]
  if (!def) throw new Error(`Unknown wonder ${id}`)
  return def
}
