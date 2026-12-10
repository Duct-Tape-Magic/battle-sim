/**
 * The numbers of the game a balance tournament may change (tools/balance.ts,
 * PLAN.md decision 162). In the game itself every one is at its plain value
 * and changes nothing: a tool sets them for the games it plays by naming
 * them in its environment before the tables are read.
 */

export interface Tuning {
  /** What the Attack and the Defense of every weapon of an age are multiplied by, for the six ages of the discoveries. A weapon stays a whole number, and at least 1 if it had any. */
  readonly attack: readonly number[]
  readonly defense: readonly number[]
  /** Food added to what farmland gives, to grassland, and to the sea and the coast. */
  readonly farmFood: number
  readonly grassFood: number
  readonly seaFood: number
  /** What the cost of every discovery is multiplied by. */
  readonly discoveryCost: number
  /** What the corruption each city too many brings is multiplied by. */
  readonly corruption: number
  /** What the Production a unit costs is multiplied by: Settlers by the second, every other unit by the first. */
  readonly unitCost: number
  readonly settlersCost: number
  /** What the treasury a nation starts with, and the Production a unit costs its home city each turn, are multiplied by. */
  readonly startTreasury: number
  readonly unitSupport: number
  /** 0 for a game in which no city celebrates We Love the President's Day; 1 as the game has it. */
  readonly celebration: number
  /** A trial for tools only: a city with armed units of its nation standing in it keeps so many of the units it built for nothing. None in the game (PLAN.md, decision 168). */
  readonly freeAtHome: number
  /** A trial for tools only, Civ 1's support under its first government: 1 for a chiefdom's city to keep as many units as it has citizens for nothing. 0 in the game (PLAN.md, decision 168). */
  readonly freeBySize: number
}

export const NO_TUNING: Tuning = {
  attack: [1, 1, 1, 1, 1, 1],
  defense: [1, 1, 1, 1, 1, 1],
  farmFood: 0,
  grassFood: 0,
  seaFood: 0,
  discoveryCost: 1,
  corruption: 1,
  unitCost: 1,
  settlersCost: 1,
  startTreasury: 1,
  unitSupport: 1,
  celebration: 1,
  freeAtHome: 0,
  freeBySize: 0,
}

function given(): Partial<Tuning> {
  const text = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.BATTLE_SIM_TUNING
  if (!text) return {}
  try {
    return JSON.parse(text) as Partial<Tuning>
  } catch {
    return {}
  }
}

/** The tuning in force: none, unless a tool has named one. */
export const TUNING: Tuning = { ...NO_TUNING, ...given() }

/** A weapon's number under a tuning: multiplied, whole, and never brought to nothing. */
export function tunedNumber(value: number, factor: number): number {
  return value <= 0 ? value : Math.max(1, Math.round(value * factor))
}
