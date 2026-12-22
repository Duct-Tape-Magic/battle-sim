/**
 * Natural disasters (22 December 2026, the user's: "lets add some natural disasters"; asked, the user chose six, one clear
 * loss each, rare, and always on).
 */

import { Building } from './buildings.ts'

/** A nation is struck once in so many turns, by chance, whatever its size: about 12 times in a game of 600 turns. */
export const DISASTER_TURNS = 50
/** The share of a city's citizens a plague takes, in percent, rounded down but at least one. */
export const PLAGUE_PERCENT = 25
/** The money pirates take for each citizen of the city, as far as the nation has it. */
export const PIRATES_MONEY = 10

export type DisasterKind = 'famine' | 'plague' | 'fire' | 'flood' | 'earthquake' | 'pirates'

export interface DisasterDef {
  readonly kind: DisasterKind
  /** The building that keeps it from a city, or null when nothing does. */
  readonly stoppedBy: number | null
}

export const DISASTERS: readonly DisasterDef[] = [
  { kind: 'famine', stoppedBy: Building.Granary },
  { kind: 'plague', stoppedBy: Building.Waterworks },
  { kind: 'fire', stoppedBy: Building.Waterworks },
  { kind: 'flood', stoppedBy: null },
  { kind: 'earthquake', stoppedBy: null },
  { kind: 'pirates', stoppedBy: Building.Barracks },
]
