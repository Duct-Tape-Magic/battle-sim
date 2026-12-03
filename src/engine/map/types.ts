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
   * Rivers run along hex edges. Bit d is set when a river follows the edge
   * in direction d (0 = E, 1 = NE, 2 = NW, 3 = W, 4 = SW, 5 = SE). Both hexes
   * that share an edge carry the bit, each for its own side.
   */
  readonly rivers: Uint8Array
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

export function hasRiver(map: GameMap, index: number, direction: number): boolean {
  return ((map.rivers[index] ?? 0) & (1 << direction)) !== 0
}
