import { TERRAIN, Terrain } from '../data/terrain.ts'
import { buildNeighborTable } from '../engine/hex/grid.ts'
import type { GameMap } from '../engine/map/types.ts'

/**
 * A good hex to show first: the heart of the largest stretch of open land,
 * so a new world never opens on empty ocean.
 */
export function landFocus(map: GameMap): number {
  const n = map.width * map.height
  const neighbors = buildNeighborTable(map)
  const open = new Uint8Array(n)
  let score = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const terrain = map.terrain[i]
    if (!TERRAIN[terrain].water && terrain !== Terrain.Snow) {
      open[i] = 1
      // Frozen ground counts for less, so the view favours greener country.
      score[i] = terrain === Terrain.Tundra ? 0.4 : 1
    }
  }
  // Each pass shares every hex's score with its neighbors. After a few
  // passes a hex scores highly when there is a lot of land all around it.
  for (let pass = 0; pass < 5; pass++) {
    const next = new Float64Array(n)
    for (let i = 0; i < n; i++) {
      let sum = score[i]
      for (let d = 0; d < 6; d++) {
        const j = neighbors[i * 6 + d]
        if (j >= 0) sum += score[j]
      }
      next[i] = sum / 7
    }
    score = next
  }
  let best = -1
  for (let i = 0; i < n; i++) {
    if (open[i] === 1 && (best < 0 || score[i] > score[best])) best = i
  }
  // A world with no open land at all: look at the middle.
  return best >= 0 ? best : (map.height >> 1) * map.width + (map.width >> 1)
}
