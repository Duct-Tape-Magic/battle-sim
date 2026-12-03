/**
 * Prints what the world generator produces over many seeds: how much of the
 * map is land, the mix of terrain, and how common rivers are.
 *
 * Run with:  npm run map:stats
 */

import { TERRAIN } from '../src/data/terrain.ts'
import { generateMap, mapSettings, WORLD_SIZES } from '../src/engine/map/generator.ts'
import type { WorldSizeKey } from '../src/engine/map/generator.ts'

const SEEDS = 40

function percent(part: number, whole: number): string {
  return whole === 0 ? '   -  ' : `${((100 * part) / whole).toFixed(1).padStart(5)}%`
}

for (const size of Object.keys(WORLD_SIZES) as WorldSizeKey[]) {
  const { label, width, height } = WORLD_SIZES[size]
  const totals = new Array<number>(TERRAIN.length).fill(0)
  let hexes = 0
  let land = 0
  let riverHexes = 0
  let minLand = 1
  let maxLand = 0
  let ms = 0

  for (let s = 0; s < SEEDS; s++) {
    const started = performance.now()
    const map = generateMap(mapSettings(`stats-${s}`, size))
    ms += performance.now() - started
    let mapLand = 0
    for (let i = 0; i < map.terrain.length; i++) {
      const t = map.terrain[i]!
      totals[t]!++
      if (!TERRAIN[t]!.water) {
        mapLand++
        if (map.rivers[i] !== 0) riverHexes++
      }
    }
    hexes += map.terrain.length
    land += mapLand
    const share = mapLand / map.terrain.length
    if (share < minLand) minLand = share
    if (share > maxLand) maxLand = share
  }

  console.log(`\n${label} (${width} x ${height}), ${SEEDS} seeds, ${(ms / SEEDS).toFixed(1)} ms per map`)
  console.log(
    `  land ${percent(land, hexes)} of the map (from ${(100 * minLand).toFixed(1)}% to ${(100 * maxLand).toFixed(1)}%)`,
  )
  console.log(`  land hexes beside a river: ${percent(riverHexes, land)}`)
  console.log('  terrain             of map   of land')
  for (const def of TERRAIN) {
    const count = totals[def.id]!
    console.log(
      `    ${def.name.padEnd(16)} ${percent(count, hexes)}   ${def.water ? '' : percent(count, land)}`,
    )
  }
}
