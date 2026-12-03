/**
 * Helpers for looking at areas of the map: how far things are from each
 * other, which cells hang together, and what lies within a few steps.
 *
 * They all work from a neighbor table (see grid.ts), so they follow the
 * map's edges and wraparound without knowing about either.
 */

/** Steps from each cell to the nearest source cell (0 on a source, -1 if none can be reached). */
export function distanceField(
  n: number,
  neighbors: Int32Array,
  isSource: (index: number) => boolean,
): Int32Array {
  const distance = new Int32Array(n).fill(-1)
  const queue = new Int32Array(n)
  let head = 0
  let tail = 0
  for (let i = 0; i < n; i++) {
    if (isSource(i)) {
      distance[i] = 0
      queue[tail++] = i
    }
  }
  while (head < tail) {
    const i = queue[head++]!
    for (let d = 0; d < 6; d++) {
      const j = neighbors[i * 6 + d]!
      if (j >= 0 && distance[j]! < 0) {
        distance[j] = distance[i]! + 1
        queue[tail++] = j
      }
    }
  }
  return distance
}

/** Group connected cells that pass the test. label is -1 for cells that fail it. */
export function labelRegions(
  n: number,
  neighbors: Int32Array,
  include: (index: number) => boolean,
): { label: Int32Array; sizes: number[] } {
  const label = new Int32Array(n).fill(-1)
  const sizes: number[] = []
  const stack: number[] = []
  for (let start = 0; start < n; start++) {
    if (label[start]! >= 0 || !include(start)) continue
    const id = sizes.length
    let size = 0
    label[start] = id
    stack.push(start)
    while (stack.length > 0) {
      const i = stack.pop()!
      size++
      for (let d = 0; d < 6; d++) {
        const j = neighbors[i * 6 + d]!
        if (j >= 0 && label[j]! < 0 && include(j)) {
          label[j] = id
          stack.push(j)
        }
      }
    }
    sizes.push(size)
  }
  return { label, sizes }
}

/**
 * Visit every cell within `radius` steps of `start`, nearest first. The
 * start itself is visited at distance 0. Cells at the same distance come in
 * a fixed order, so results never depend on chance.
 */
export function forEachWithin(
  neighbors: Int32Array,
  start: number,
  radius: number,
  visit: (index: number, distance: number) => void,
): void {
  const found = [start]
  const seen = new Set(found)
  visit(start, 0)
  let ringStart = 0
  for (let distance = 1; distance <= radius; distance++) {
    const ringEnd = found.length
    for (let k = ringStart; k < ringEnd; k++) {
      const i = found[k]!
      for (let d = 0; d < 6; d++) {
        const j = neighbors[i * 6 + d]!
        if (j < 0 || seen.has(j)) continue
        seen.add(j)
        found.push(j)
        visit(j, distance)
      }
    }
    ringStart = ringEnd
  }
}
