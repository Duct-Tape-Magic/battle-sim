import { GOLD, SPECIALS } from '../../data/land.ts'
import type { SpecialDef } from '../../data/land.ts'
import { Terrain } from '../../data/terrain.ts'
import type { GridSpec } from '../hex/grid.ts'

/**
 * A generated world. Every array has one entry per hex, in index order
 * (row * width + col).
 */
export interface GameMap extends GridSpec {
  /** The seed text this world was generated from. */
  readonly seed: string
  /** Terrain id of each hex (see src/data/terrain.ts). */
  readonly terrain: Uint8Array
  /**
   * Rivers run through the middle of hexes. A hex with any bit set has a
   * river: it is better land, and nothing else (it does not slow a unit or
   * help a defender). Bit d is set when the river runs on from this hex to
   * its neighbor in direction d (0 = E, 1 = NE, 2 = NW, 3 = W, 4 = SW,
   * 5 = SE): another river hex, which carries the bit back, or the water
   * or ice the river ends in, which carries none.
   */
  readonly rivers: Uint8Array
  /**
   * What the land holds, by hex. Bit 0: a special resource, named by the
   * land it is on (fish in the sea, coal in hills and so on; see
   * src/data/land.ts). Bit 1: on grassland, 1 Production more. Both stay
   * with the hex when Settlers change the land on it.
   */
  readonly specials: Uint8Array
  /**
   * Land: 0 (sea level) to 1 (highest peaks); flat ground stays under 0.5,
   * hills start at 0.2 and mountains at 0.5. Water: -1 (deepest) to 0.
   */
  readonly elevation: Float32Array
  /** 0 (polar cold) to 1 (equatorial heat). */
  readonly temperature: Float32Array
  /** 0 (arid) to 1 (soaked). Water hexes are 1. */
  readonly moisture: Float32Array
}

/** Has a hex a river? */
export function onRiver(map: GameMap, index: number): boolean {
  return (map.rivers[index] ?? 0) !== 0
}

/** Does the river on a hex run on toward its neighbor in a direction? */
export function riverRunsTo(map: GameMap, index: number, direction: number): boolean {
  return ((map.rivers[index] ?? 0) & (1 << direction)) !== 0
}

export const SPECIAL_RESOURCE = 1
export const SPECIAL_SHIELD = 2
/** With SPECIAL_RESOURCE: the hex holds gold, whatever its land. Hills are so marked (PLAN.md, decision 170). */
export const SPECIAL_GOLD = 4

/** The special resource a hex of some land holds, by its marks: its land's own, or gold. Null for none. */
export function specialOf(terrain: number, marks: number): SpecialDef | null {
  if ((marks & SPECIAL_RESOURCE) === 0) return null
  return (marks & SPECIAL_GOLD) !== 0 ? GOLD : (SPECIALS[terrain] ?? null)
}

/**
 * The land a hex is farmed and mined as: its own, or mountains where it holds
 * gold, so that gold in hills takes a mine that adds 1 Production and no
 * farmland, as gold in mountains does. A fort goes by the land itself.
 */
export function improvedAs(map: GameMap, hex: number): number {
  return (map.specials[hex] & SPECIAL_GOLD) !== 0 ? Terrain.Mountain : map.terrain[hex]
}
