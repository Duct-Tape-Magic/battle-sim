/**
 * Prints what the world generator produces over many seeds: how much of the
 * map is land, the mix of terrain, how common rivers are, and what the
 * settlement planner builds on it by each year.
 *
 * Run with:  npm run map:stats
 */

import { CITY_SIZES, INDUSTRIES } from '../src/data/cities.ts'
import { IMPROVEMENTS, Improvement } from '../src/data/improvements.ts'
import { TERRAIN } from '../src/data/terrain.ts'
import { developmentAt, planDevelopment } from '../src/engine/map/developmentPlan.ts'
import { generateMap, mapSettings, WORLD_SIZES } from '../src/engine/map/generator.ts'
import type { WorldSizeKey } from '../src/engine/map/generator.ts'

const SEEDS = 40
const YEARS = [1800, 1850, 1900, 1950, 2000]

/** An average over the seeds, to one decimal place. */
function average(total: number): string {
  return (total / SEEDS).toFixed(1).padStart(7)
}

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
  let planMs = 0
  let cities = 0
  let capitals = 0
  let ports = 0
  const industries = INDUSTRIES.map(() => 0)
  // One row of totals per year.
  const roads = YEARS.map(() => 0)
  const rails = YEARS.map(() => 0)
  const improved = YEARS.map(() => IMPROVEMENTS.map(() => 0))
  const sizes = YEARS.map(() => CITY_SIZES.map(() => 0))
  const people = YEARS.map(() => 0)

  for (let s = 0; s < SEEDS; s++) {
    const started = performance.now()
    const map = generateMap(mapSettings(`stats-${s}`, size))
    ms += performance.now() - started

    const planStarted = performance.now()
    const plan = planDevelopment(map)
    planMs += performance.now() - planStarted
    cities += plan.sites.length
    for (const site of plan.sites) {
      if (site.capital) capitals++
      if (site.port) ports++
      industries[site.industry]!++
    }
    YEARS.forEach((year, y) => {
      const world = developmentAt(plan, year)
      for (let i = 0; i < world.roads.length; i++) {
        if (world.roads[i] !== 0) roads[y]!++
        if (world.rails[i] !== 0) rails[y]!++
        improved[y]![world.improvements[i]!]!++
      }
      for (const city of world.cities) {
        sizes[y]![city.size]!++
        people[y]! += city.population
      }
    })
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
  console.log(`  land hexes a river runs through: ${percent(riverHexes, land)}`)
  console.log('  terrain             of map   of land')
  for (const def of TERRAIN) {
    const count = totals[def.id]!
    console.log(
      `    ${def.name.padEnd(16)} ${percent(count, hexes)}   ${def.water ? '' : percent(count, land)}`,
    )
  }
  console.log(`  settled, on average per world (${(planMs / SEEDS).toFixed(1)} ms to plan):`)
  console.log(
    `    cities ${average(cities).trim()}, of them ${average(capitals).trim()} capitals and ${average(ports).trim()} ports`,
  )
  console.log(
    `    industries: ${INDUSTRIES.map((def) => `${def.name} ${percent(industries[def.id]!, cities).trim()}`).join(', ')}`,
  )
  const built = IMPROVEMENTS.filter((def) => def.id !== Improvement.None)
  console.log(
    `    year   road hexes  with rail  ${built.map((def) => def.name.padStart(11)).join(' ')}   ${CITY_SIZES.map(
      (def) => def.name.padStart(10),
    ).join(' ')}   people (thousands)`,
  )
  YEARS.forEach((year, y) => {
    console.log(
      `    ${year}   ${average(roads[y]!)}    ${average(rails[y]!)}   ${built
        .map((def) => average(improved[y]![def.id]!).padStart(11))
        .join(' ')}   ${CITY_SIZES.map((def) => average(sizes[y]![def.id]!).padStart(10)).join(' ')}   ${average(people[y]!)}`,
    )
  })
}
