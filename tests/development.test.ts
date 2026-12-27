import { describe, expect, it } from 'vitest'
import {
  CITY_WORK_RADIUS,
  citySizeFor,
  CitySize,
  FIRST_YEAR,
  INDUSTRIES,
  Industry,
  LAST_YEAR,
  SETTLEMENT,
} from '../src/data/cities.ts'
import { Improvement, improvementDef } from '../src/data/improvements.ts'
import { NAME_STYLES } from '../src/data/placeNames.ts'
import { Route, routeDef } from '../src/data/routes.ts'
import { TERRAIN, Terrain } from '../src/data/terrain.ts'
import { Rng } from '../src/engine/core/rng.ts'
import { buildNeighborTable, gridDistance } from '../src/engine/hex/grid.ts'
import type { GridSpec } from '../src/engine/hex/grid.ts'
import { HexPathfinder } from '../src/engine/hex/path.ts'
import { distanceField, forEachWithin, labelRegions } from '../src/engine/hex/regions.ts'
import {
  cityLand,
  emptyDevelopment,
  hasWaterNextDoor,
  improvementBar,
  joinRoutes,
  possibleImprovements,
  routeAt,
} from '../src/engine/map/development.ts'
import type { Development } from '../src/engine/map/development.ts'
import { developmentAt, planDevelopment, populationAt } from '../src/engine/map/developmentPlan.ts'
import { generateMap, mapSettings } from '../src/engine/map/generator.ts'
import { inventName, NameBook } from '../src/engine/map/placeNames.ts'
import { riverCourses } from '../src/engine/map/riverNetwork.ts'
import { riverRunsTo, SPECIAL_GOLD } from '../src/engine/map/types.ts'
import type { GameMap } from '../src/engine/map/types.ts'

const YEARS = [1800, 1825, 1850, 1875, 1900, 1925, 1950, 1975, 2000]

/**
 * Looks at every pair of neighboring hexes that both have a road: how many
 * are left unjoined (roads, or railroads where both have track), how many
 * have a river running through one or both of them, and how many are a city
 * and its neighbor.
 */
function neighborsWithRoads(
  map: GameMap,
  neighbors: Int32Array,
  development: Development,
): { apart: number; onRivers: number; besideCities: number } {
  // A city always has a road, whether or not one has reached it yet.
  const hasRoad = (i: number): boolean => development.roads[i] !== 0 || development.cityAt[i] >= 0
  const found = { apart: 0, onRivers: 0, besideCities: 0 }
  for (let i = 0; i < map.width * map.height; i++) {
    for (let d = 0; d < 3; d++) {
      const j = neighbors[i * 6 + d]
      if (j < 0) continue
      const bit = 1 << d
      if (hasRoad(i) && hasRoad(j)) {
        if ((development.roads[i] & bit) === 0) found.apart++
        if (map.rivers[i] !== 0 || map.rivers[j] !== 0) found.onRivers++
        if (development.cityAt[i] >= 0 || development.cityAt[j] >= 0) found.besideCities++
      }
      if (development.rails[i] !== 0 && development.rails[j] !== 0 && (development.rails[i] & bit) === 0) found.apart++
    }
  }
  return found
}

describe('areas of the map', () => {
  const grid: GridSpec = { width: 12, height: 10, wrap: true }
  const neighbors = buildNeighborTable(grid)
  const n = grid.width * grid.height
  const middle = 5 * grid.width + 6

  it('visits everything within a few steps once, nearest first', () => {
    const seen: number[] = []
    const steps: number[] = []
    forEachWithin(neighbors, middle, 2, (index, distance) => {
      seen.push(index)
      steps.push(distance)
    })
    // One hex, then a ring of six, then a ring of twelve.
    expect(seen.length).toBe(19)
    expect(new Set(seen).size).toBe(19)
    expect(seen[0]).toBe(middle)
    expect(steps).toEqual([...steps].sort((a, b) => a - b))
    for (let k = 0; k < seen.length; k++) expect(gridDistance(grid, middle, seen[k])).toBe(steps[k])
  })

  it('measures steps to the nearest source', () => {
    const distance = distanceField(n, neighbors, (i) => i === middle)
    let wrong = 0
    for (let i = 0; i < n; i++) if (distance[i] !== gridDistance(grid, middle, i)) wrong++
    expect(wrong).toBe(0)
  })

  it('groups cells that hang together', () => {
    // Two columns of a wrapping grid are fenced off, leaving two separate bands.
    const fence = (i: number): boolean => i % grid.width === 3 || i % grid.width === 8
    const regions = labelRegions(n, neighbors, (i) => !fence(i))
    expect(regions.sizes.length).toBe(2)
    expect(regions.sizes[0] + regions.sizes[1]).toBe(n - 2 * grid.height)
    expect(regions.label[3]).toBe(-1)
    expect(regions.label[0]).toBe(regions.label[grid.width - 1])
    expect(regions.label[5]).not.toBe(regions.label[0])
  })
})

describe('pathfinder', () => {
  const grid: GridSpec = { width: 14, height: 10, wrap: true }
  const neighbors = buildNeighborTable(grid)
  const finder = new HexPathfinder(grid, neighbors)
  const at = (col: number, row: number): number => row * grid.width + col
  const flat = (): number => 1

  it('takes the shortest way over open ground, with or without a hint of the least step', () => {
    for (const [from, to] of [
      [at(2, 2), at(9, 7)],
      [at(0, 0), at(13, 9)],
      [at(6, 4), at(6, 4)],
    ]) {
      for (const minStep of [0, 1]) {
        const path = finder.find(from, to, flat, minStep)
        expect(path).not.toBeNull()
        if (!path) continue
        expect(path.hexes[0]).toBe(from)
        expect(path.hexes[path.hexes.length - 1]).toBe(to)
        expect(path.cost).toBe(gridDistance(grid, from, to))
        expect(path.hexes.length).toBe(path.cost + 1)
        for (let k = 0; k + 1 < path.hexes.length; k++) {
          expect(gridDistance(grid, path.hexes[k], path.hexes[k + 1])).toBe(1)
        }
      }
    }
  })

  it('crosses the seam of a wrapping world when that is shorter', () => {
    const path = finder.find(at(0, 4), at(13, 4), flat, 1)
    expect(path?.cost).toBe(1)
  })

  it('goes round what it cannot cross, and gives up when walled in', () => {
    // A wall down column 6 with a single gap at the bottom row.
    const wall = (to: number): boolean => to % grid.width === 6 && Math.floor(to / grid.width) < 9
    const fenced = (_from: number, to: number): number => (wall(to) || to % grid.width === 13 ? Infinity : 1)
    const path = finder.find(at(4, 1), at(8, 1), fenced, 1)
    expect(path).not.toBeNull()
    expect(path?.hexes.some((hex) => wall(hex))).toBe(false)
    expect(path?.hexes).toContain(at(6, 9))

    const sealed = (_from: number, to: number): number => (to % grid.width === 6 || to % grid.width === 13 ? -1 : 1)
    expect(finder.find(at(4, 1), at(8, 1), sealed, 1)).toBeNull()
  })

  it('prefers a longer road over a shorter slog', () => {
    // Row 5 is a road; everything else is rough.
    const cost = (_from: number, to: number): number => (Math.floor(to / grid.width) === 5 ? 0.2 : 3)
    const path = finder.find(at(2, 4), at(10, 4), cost, 0.2)
    expect(path).not.toBeNull()
    const onRoad = path?.hexes.filter((hex) => Math.floor(hex / grid.width) === 5).length ?? 0
    expect(onRoad).toBeGreaterThanOrEqual(6)
  })

  it('spreads out to give the cost to everywhere at once', () => {
    const bars = (_from: number, to: number): number => (to % grid.width === 6 ? Infinity : 1 + (to % 3))
    const costs = finder.spread(at(2, 2), bars)
    expect(costs[at(2, 2)]).toBe(0)
    expect(costs[at(6, 2)]).toBe(Infinity)
    for (const goal of [at(4, 7), at(9, 1), at(12, 8)]) {
      expect(costs[goal]).toBe(finder.find(at(2, 2), goal, bars)?.cost)
    }
  })

  it('finds the same path every time', () => {
    const bumpy = (from: number, to: number): number => 1 + ((from * 7 + to * 13) % 5)
    const first = finder.find(at(1, 1), at(11, 8), bumpy, 1)
    const again = new HexPathfinder(grid, neighbors).find(at(1, 1), at(11, 8), bumpy, 1)
    expect(again).toEqual(first)
  })
})

describe('river courses', () => {
  const map = generateMap(mapSettings('battle-sim'))
  const n = map.width * map.height
  const neighbors = buildNeighborTable(map)
  const { down, flow } = riverCourses(map, neighbors)
  const isRiver = (hex: number): boolean => map.rivers[hex] !== 0
  /** The river hex the water of a river hex runs on into, or -1 at a mouth and where a river ends. */
  const nextDown = (hex: number): number => {
    if (down[hex] < 0) return -1
    const next = neighbors[hex * 6 + down[hex]]
    return next >= 0 && isRiver(next) ? next : -1
  }

  it('gives a flow to every river hex on the map and to no other', () => {
    let rivers = 0
    let wrong = 0
    for (let hex = 0; hex < n; hex++) {
      if (isRiver(hex)) {
        rivers++
        if (flow[hex] < 1) wrong++
      } else if (flow[hex] !== 0 || down[hex] !== -1) {
        wrong++
      }
    }
    expect(down.length).toBe(n)
    expect(flow.length).toBe(n)
    expect(rivers).toBeGreaterThan(100)
    expect(wrong).toBe(0)
  })

  it('knows the way down from every river hex, or that its river ends there', () => {
    let wrong = 0
    let mouths = 0
    for (let hex = 0; hex < n; hex++) {
      if (!isRiver(hex)) continue
      const d = down[hex]
      if (d < 0) {
        // The river ends on this hex: it runs on into no water.
        for (let side = 0; side < 6; side++) {
          const other = neighbors[hex * 6 + side]
          if (riverRunsTo(map, hex, side) && other >= 0 && !isRiver(other) && TERRAIN[map.terrain[other]].water) wrong++
        }
        continue
      }
      // The water leaves over a side the river really runs on over.
      if (!riverRunsTo(map, hex, d)) wrong++
      const next = neighbors[hex * 6 + d]
      if (next < 0) wrong++
      else if (isRiver(next)) {
        // On into the next river hex, which carries the link back and does not send its water here.
        if (!riverRunsTo(map, next, (d + 3) % 6) || down[next] === (d + 3) % 6) wrong++
      } else {
        // A mouth: on into water that has no river.
        mouths++
        if (!TERRAIN[map.terrain[next]].water) wrong++
      }
    }
    expect(wrong).toBe(0)
    expect(mouths).toBeGreaterThan(5)
  })

  it('runs downstream to a mouth or an end without ever going round in a circle, growing as streams join', () => {
    let broken = 0
    for (let hex = 0; hex < n; hex++) {
      if (!isRiver(hex)) continue
      const next = nextDown(hex)
      // The next hex carries at least this one's water and its own.
      if (next >= 0 && flow[next] <= flow[hex]) broken++
      let steps = 0
      let last = hex
      for (let at = hex; at >= 0; at = nextDown(at)) {
        last = at
        if (++steps > n) break
      }
      if (steps > n) broken++
      // Where the walk stops, the river runs out into water or just ends.
      const out = down[last]
      if (out >= 0 && isRiver(neighbors[last * 6 + out])) broken++
    }
    expect(broken).toBe(0)
  })

  it('gathers the water of every river hex above it', () => {
    // A hex carries itself plus everything that drains straight into it.
    const feeding = new Int32Array(n)
    for (let hex = 0; hex < n; hex++) {
      const next = isRiver(hex) ? nextDown(hex) : -1
      if (next >= 0) feeding[next] += flow[hex]
    }
    let wrong = 0
    let springs = 0
    for (let hex = 0; hex < n; hex++) {
      if (!isRiver(hex)) continue
      // A spring: nothing drains into it, so its flow is 1.
      if (feeding[hex] === 0) springs++
      if (flow[hex] !== feeding[hex] + 1) wrong++
    }
    expect(wrong).toBe(0)
    expect(springs).toBeGreaterThan(10)
  })

  it('ends every river in the sea, a lake or the ice', () => {
    let rivers = 0
    let ends = 0
    let wet = 0
    let gathered = 0
    for (let hex = 0; hex < n; hex++) {
      if (!isRiver(hex)) continue
      rivers++
      if (nextDown(hex) >= 0) continue
      // The last hex of a river: its water runs on into a hex with no river.
      ends++
      gathered += flow[hex]
      const beyond = down[hex] >= 0 ? map.terrain[neighbors[hex * 6 + down[hex]]] : -1
      if (beyond >= 0 && (TERRAIN[beyond].water || beyond === Terrain.Snow)) wet++
    }
    expect(ends).toBeGreaterThan(5)
    expect(wet).toBe(ends)
    // Every river hex drains through exactly one of those ends.
    expect(gathered).toBe(rivers)
  })

  it('runs a river that reaches no water on under the ice', () => {
    // The small world "india" has such a river: three hexes long, down to the ice in the south.
    const world = generateMap(mapSettings('india', 'small'))
    const around = buildNeighborTable(world)
    const courses = riverCourses(world, around)
    const lasts: number[] = []
    for (let hex = 0; hex < world.rivers.length; hex++) {
      if (world.rivers[hex] === 0) continue
      // Every river hex of a generated world knows its way down.
      expect(courses.down[hex]).toBeGreaterThanOrEqual(0)
      const beyond = around[hex * 6 + courses.down[hex]]
      if (world.rivers[beyond] === 0 && !TERRAIN[world.terrain[beyond]].water) lasts.push(hex)
    }
    expect(lasts.length).toBe(1)
    const last = lasts[0]
    expect(world.terrain[around[last * 6 + courses.down[last]]]).toBe(Terrain.Snow)
    // Its river: every river hex joined to it, upstream.
    const river = [last]
    for (let k = 0; k < river.length; k++) {
      for (let d = 0; d < 6; d++) {
        const other = around[river[k] * 6 + d]
        if (!riverRunsTo(world, river[k], d) || world.rivers[other] === 0 || river.includes(other)) continue
        river.push(other)
      }
    }
    expect(river.length).toBe(3)
    for (const hex of river) {
      // From each of its hexes the way down leads to the last.
      let at = hex
      for (let steps = 0; at !== last && steps < river.length; steps++) at = around[at * 6 + courses.down[at]]
      expect(at).toBe(last)
    }
    // All three hexes drain through the last: the spring carries 1, the next 2, the last 3.
    expect(river.map((hex) => courses.flow[hex]).sort()).toEqual([1, 2, 3])
    expect(courses.flow[last]).toBe(3)

    // A hand-made river that runs on nowhere ends on its lowest hex.
    const rivers = world.rivers.slice()
    rivers[last] &= ~(1 << courses.down[last])
    const cut = riverCourses({ ...world, rivers }, around)
    let lowest = river[0]
    for (const hex of river) if (world.elevation[hex] < world.elevation[lowest]) lowest = hex
    expect(river.filter((hex) => cut.down[hex] < 0)).toEqual([lowest])
    expect(cut.flow[lowest]).toBe(3)
  })

  it('is empty on a world with no rivers', () => {
    const dry: GameMap = { ...map, rivers: new Uint8Array(map.rivers.length) }
    const none = riverCourses(dry)
    expect(none.down.every((d) => d === -1)).toBe(true)
    expect(none.flow.every((water) => water === 0)).toBe(true)
  })
})

describe('place names', () => {
  it('invents names that read as words and never repeats one', () => {
    const rng = new Rng('names-test')
    const book = new NameBook()
    const names: string[] = []
    for (let k = 0; k < 240; k++) {
      names.push(book.next(k, { coast: k % 2 === 0, river: k % 3 === 0, high: k % 5 === 0, woods: k % 7 === 0 }, rng))
    }
    expect(new Set(names).size).toBe(names.length)
    for (const name of names) {
      expect(name).toMatch(/^[A-Z][A-Za-z]+( [A-Za-z0-9]+)*$/)
      expect(name.length).toBeGreaterThanOrEqual(4)
      expect(name.length).toBeLessThanOrEqual(22)
    }
  })

  it('gives the same name for the same luck', () => {
    const plain = { coast: false, river: false, high: false, woods: false }
    for (const style of NAME_STYLES) {
      expect(inventName(style, plain, new Rng('same'))).toBe(inventName(style, plain, new Rng('same')))
    }
  })
})

for (const seed of ['battle-sim', 'alpha']) {
  describe(`settlement planner (${seed})`, () => {
    const map = generateMap(mapSettings(seed, 'small'))
    const n = map.width * map.height
    const neighbors = buildNeighborTable(map)
    const plan = planDevelopment(map)
    const byYear = YEARS.map((year) => developmentAt(plan, year))
    const last = byYear[byYear.length - 1]
    const isWater = (i: number): boolean => TERRAIN[map.terrain[i]].water

    it('plans the same history every time', () => {
      const again = planDevelopment(generateMap(mapSettings(seed, 'small')))
      expect(again.sites).toEqual(plan.sites)
      expect(again.roadSince).toEqual(plan.roadSince)
      expect(again.railSince).toEqual(plan.railSince)
      expect(again.improvement).toEqual(plan.improvement)
      expect(again.improvementSince).toEqual(plan.improvementSince)
      expect(again.workedBy).toEqual(plan.workedBy)
    })

    it('stands cities on land people can live on, well apart, each with a name of its own', () => {
      const sites = plan.sites
      expect(sites.length).toBeGreaterThanOrEqual(8)
      expect(new Set(sites.map((site) => site.name)).size).toBe(sites.length)
      for (let id = 0; id < sites.length; id++) {
        const site = sites[id]
        expect(site.id).toBe(id)
        expect(plan.cityAt[site.hex]).toBe(id)
        expect(isWater(site.hex)).toBe(false)
        expect([Terrain.Snow, Terrain.Mountain]).not.toContain(map.terrain[site.hex])
        expect(site.quality).toBeGreaterThanOrEqual(0)
        expect(site.quality).toBeLessThanOrEqual(1)
        expect(site.startPopulation).toBeGreaterThan(0)
        expect(site.river).toBe(map.rivers[site.hex] !== 0)
        // A port has its harbor on a side that really is water.
        expect(site.port).toBe(site.harbor >= 0)
        if (site.port) expect(isWater(neighbors[site.hex * 6 + site.harbor])).toBe(true)
        for (let other = id + 1; other < sites.length; other++) {
          expect(gridDistance(map, site.hex, sites[other].hex)).toBeGreaterThanOrEqual(SETTLEMENT.minGap)
        }
      }
      let cityHexes = 0
      for (let i = 0; i < n; i++) if (plan.cityAt[i] >= 0) cityHexes++
      expect(cityHexes).toBe(sites.length)
    })

    it('raises a few capitals far apart and gathers every city into a region around one', () => {
      const capitals = plan.sites.filter((site) => site.capital)
      expect(capitals.length).toBeGreaterThanOrEqual(SETTLEMENT.minCapitals)
      expect(capitals.length).toBeLessThanOrEqual(SETTLEMENT.maxCapitals)
      for (const site of plan.sites) {
        expect(site.region).toBeGreaterThanOrEqual(0)
        expect(site.region).toBeLessThan(capitals.length)
      }
      // Every region has exactly one capital, and it is its own region's.
      expect(new Set(capitals.map((site) => site.region)).size).toBe(capitals.length)
      for (let a = 0; a < capitals.length; a++) {
        for (let b = a + 1; b < capitals.length; b++) {
          expect(gridDistance(map, capitals[a].hex, capitals[b].hex)).toBeGreaterThan(SETTLEMENT.minGap)
        }
      }
    })

    it('lays roads over land only, the same seen from both ends', () => {
      let wrong = 0
      let links = 0
      for (let i = 0; i < n; i++) {
        for (let d = 0; d < 6; d++) {
          const since = plan.roadSince[i * 6 + d]
          const rail = plan.railSince[i * 6 + d]
          if (since === 0 && rail === 0) continue
          links++
          const j = neighbors[i * 6 + d]
          if (j < 0 || isWater(i) || isWater(j)) {
            wrong++
            continue
          }
          const back = j * 6 + ((d + 3) % 6)
          if (plan.roadSince[back] !== since || plan.railSince[back] !== rail) wrong++
          if (since < FIRST_YEAR || since > LAST_YEAR) wrong++
          // A railroad is always also a road, and never comes before railroads were invented.
          if (rail !== 0 && (rail < since || rail < routeDef(Route.Railroad).since)) wrong++
        }
      }
      expect(links).toBeGreaterThan(20)
      expect(wrong).toBe(0)
    })

    it('joins every city to the others on its landmass by road in the end', () => {
      const lands = labelRegions(n, neighbors, (i) => !isWater(i))
      // Walk the finished road network outward from each city.
      const network = new Int32Array(n).fill(-1)
      for (const site of plan.sites) {
        if (network[site.hex] >= 0) continue
        network[site.hex] = site.id
        const queue = [site.hex]
        for (let k = 0; k < queue.length; k++) {
          for (let d = 0; d < 6; d++) {
            if ((last.roads[queue[k]] & (1 << d)) === 0) continue
            const j = neighbors[queue[k] * 6 + d]
            if (network[j] < 0) {
              network[j] = site.id
              queue.push(j)
            }
          }
        }
      }
      const networkOfLand = new Map<number, number>()
      let split = 0
      for (const site of plan.sites) {
        const land = lands.label[site.hex]
        const known = networkOfLand.get(land)
        if (known === undefined) networkOfLand.set(land, network[site.hex])
        else if (known !== network[site.hex]) split++
      }
      expect(split).toBe(0)
    })

    it('joins the capitals of a landmass by railroad in the end, leaving some roads without track', () => {
      const lands = labelRegions(n, neighbors, (i) => !isWater(i))
      const line = new Int32Array(n).fill(-1)
      for (const site of plan.sites) {
        if (!site.capital || line[site.hex] >= 0) continue
        line[site.hex] = site.id
        const queue = [site.hex]
        for (let k = 0; k < queue.length; k++) {
          for (let d = 0; d < 6; d++) {
            if ((last.rails[queue[k]] & (1 << d)) === 0) continue
            const j = neighbors[queue[k] * 6 + d]
            if (line[j] < 0) {
              line[j] = site.id
              queue.push(j)
            }
          }
        }
      }
      const lineOfLand = new Map<number, number>()
      let split = 0
      for (const site of plan.sites) {
        if (!site.capital) continue
        const land = lands.label[site.hex]
        const known = lineOfLand.get(land)
        if (known === undefined) lineOfLand.set(land, line[site.hex])
        else if (known !== line[site.hex]) split++
      }
      expect(split).toBe(0)
      // Railroads are the main lines, not every road: a good part of the network stays plain road.
      let roads = 0
      let rails = 0
      for (let i = 0; i < n; i++) {
        if (last.roads[i] !== 0) roads++
        if (last.rails[i] !== 0) rails++
      }
      expect(rails).toBeGreaterThan(roads * 0.25)
      expect(rails).toBeLessThan(roads * 0.9)
    })

    it('joins every pair of neighboring hexes that both have a road, or both a railroad', () => {
      let onRivers = 0
      let besideCities = 0
      for (const development of byYear) {
        const found = neighborsWithRoads(map, neighbors, development)
        expect(found.apart).toBe(0)
        onRivers += found.onRivers
        besideCities += found.besideCities
        // So joining them up again changes nothing.
        const roads = development.roads.slice()
        const rails = development.rails.slice()
        joinRoutes(neighbors, development.cityAt, roads, rails)
        expect(roads).toEqual(development.roads)
        expect(rails).toEqual(development.rails)
      }
      // Nothing keeps neighbors apart, a river least of all: some of the links run onto a river hex or along one.
      expect(onRivers).toBeGreaterThan(0)
      expect(besideCities).toBeGreaterThan(0)
    })

    it('never runs a road or railroad to a hex that has none', () => {
      // A link is there exactly when both of its hexes have a road. The test
      // above is one half of that; this is the other, for every year.
      for (const development of byYear) {
        for (let i = 0; i < n; i++) {
          for (let d = 0; d < 6; d++) {
            const bit = 1 << d
            if ((development.roads[i] & bit) === 0) continue
            const j = neighbors[i * 6 + d]
            expect(j).toBeGreaterThanOrEqual(0)
            expect(development.roads[j] & (1 << ((d + 3) % 6))).not.toBe(0)
            if ((development.rails[i] & bit) !== 0) expect(development.rails[j] & (1 << ((d + 3) % 6))).not.toBe(0)
          }
        }
      }
    })

    it('gives every industry to some cities, and shipyards only to ports', () => {
      const held = INDUSTRIES.map(() => 0)
      for (const site of plan.sites) {
        held[site.industry]++
        if (site.industry === Industry.Shipyard) expect(site.port).toBe(true)
      }
      for (const cities of held) {
        expect(cities).toBeGreaterThanOrEqual(2)
        expect(cities).toBeLessThanOrEqual(plan.sites.length / 2)
      }
      let shares = 0
      for (const industry of INDUSTRIES) shares += industry.share
      expect(shares).toBeCloseTo(1, 9)
    })

    it('only ever adds to the world as the years go by', () => {
      let lost = 0
      for (let k = 1; k < byYear.length; k++) {
        const before = byYear[k - 1]
        const after = byYear[k]
        expect(after.year).toBe(YEARS[k])
        for (let i = 0; i < n; i++) {
          if ((before.roads[i] & ~after.roads[i]) !== 0) lost++
          if ((before.rails[i] & ~after.rails[i]) !== 0) lost++
          if (before.improvements[i] !== 0 && after.improvements[i] !== before.improvements[i]) lost++
        }
        for (const city of after.cities) {
          if (city.population < before.cities[city.id].population) lost++
          if (city.size < before.cities[city.id].size) lost++
        }
      }
      expect(lost).toBe(0)
      // The world really does grow.
      const count = (bits: Uint8Array): number => bits.reduce((sum, value) => sum + (value !== 0 ? 1 : 0), 0)
      expect(count(last.roads)).toBeGreaterThan(count(byYear[0].roads))
      expect(count(last.improvements)).toBeGreaterThan(count(byYear[0].improvements))
      expect(count(byYear[0].rails)).toBe(0)
      expect(count(last.rails)).toBeGreaterThan(0)
    })

    it('keeps railroads on roads and gives cities their size from their people', () => {
      for (const development of byYear) {
        let stray = 0
        for (let i = 0; i < n; i++) {
          if ((development.rails[i] & ~development.roads[i]) !== 0) stray++
          for (let d = 0; d < 6; d++) {
            const bit = 1 << d
            const expected =
              (development.rails[i] & bit) !== 0 ? Route.Railroad : (development.roads[i] & bit) !== 0 ? Route.Road : Route.None
            if (routeAt(development, i, d) !== expected) stray++
          }
        }
        expect(stray).toBe(0)
        for (const city of development.cities) {
          expect(city.population).toBe(populationAt(plan.sites[city.id], development.year))
          expect(city.size).toBe(citySizeFor(city.population))
        }
      }
      expect(byYear[0].cities.every((city) => city.size !== CitySize.GreatCity)).toBe(true)
    })

    it('improves only land of the right kind, within reach of the city that works it', () => {
      for (const development of byYear) {
        let wrong = 0
        for (let i = 0; i < n; i++) {
          const kind = development.improvements[i]
          if (kind === Improvement.None) continue
          const def = improvementDef(kind)
          // Settlers no longer build lumber camps, so no land is listed for one: in this
          // old pre-built world they still stand, and only ever in forest.
          const rightLand =
            kind === Improvement.LumberCamp ? map.terrain[i] === Terrain.Forest : def.terrains.includes(map.terrain[i])
          if (!rightLand || development.cityAt[i] >= 0) wrong++
          if (def.builtBy === 'city') {
            const worker = development.workedBy[i]
            if (worker < 0 || gridDistance(map, i, development.cities[worker].hex) > CITY_WORK_RADIUS) wrong++
          }
          // Farmland always has its water, in every year: no field is laid out ahead of its ditch.
          if (kind === Improvement.Farmland && !hasWaterNextDoor(map, development, neighbors, i)) wrong++
        }
        expect(wrong).toBe(0)
      }
      expect(last.improvements.includes(Improvement.Farmland)).toBe(true)
    })

    it('shares the land out so that no hex is worked by two cities', () => {
      let wrong = 0
      for (let i = 0; i < n; i++) {
        const worker = plan.workedBy[i]
        if (worker < 0) continue
        if (isWater(i)) wrong++
        const reach = gridDistance(map, i, plan.sites[worker].hex)
        if (reach > CITY_WORK_RADIUS) wrong++
        // No other city is nearer.
        for (const site of plan.sites) if (gridDistance(map, i, site.hex) < reach) wrong++
      }
      expect(wrong).toBe(0)
      for (const site of plan.sites) expect(plan.workedBy[site.hex]).toBe(site.id)
    })

    it('builds forts out in the country, on a road, well apart', () => {
      const forts: number[] = []
      for (let i = 0; i < n; i++) if (plan.improvement[i] === Improvement.Fort) forts.push(i)
      expect(forts.length).toBeGreaterThanOrEqual(2)
      for (const fort of forts) {
        expect(plan.workedBy[fort]).toBe(-1)
        expect(last.roads[fort]).not.toBe(0)
        expect(plan.improvementSince[fort]).toBeLessThanOrEqual(1900)
      }
      for (let a = 0; a < forts.length; a++) {
        for (let b = a + 1; b < forts.length; b++) {
          expect(gridDistance(map, forts[a], forts[b])).toBeGreaterThanOrEqual(SETTLEMENT.fortGap)
        }
      }
    })

    it('adds up what each city gets from its land', () => {
      let farmland = 0
      let mines = 0
      let camps = 0
      for (const city of last.cities) {
        const land = cityLand(last, neighbors, city.id)
        expect(land.worked).toBeGreaterThanOrEqual(1)
        farmland += land.counts[Improvement.Farmland]
        mines += land.counts[Improvement.Mine]
        camps += land.counts[Improvement.LumberCamp]
      }
      const total = (kind: number): number => last.improvements.reduce((sum, value) => sum + (value === kind ? 1 : 0), 0)
      expect(farmland).toBe(total(Improvement.Farmland))
      expect(mines).toBe(total(Improvement.Mine))
      expect(camps).toBe(total(Improvement.LumberCamp))
      expect(farmland).toBeGreaterThan(0)
      expect(mines + camps).toBeGreaterThan(0)
    })
  })
}

describe('routes join up in the world the gaps were reported in', () => {
  // "hollow-falcon-90", Standard size. The two roads into Zaramare, and the
  // railroad and the road beside Gavenza, stood on neighboring hexes with a
  // river between them and were not joined. Rivers have since moved off the
  // hex sides and into the hexes, where a road simply runs over them: the
  // rule that nothing keeps two neighboring roads apart is still checked
  // here, on and off the rivers.
  const map = generateMap(mapSettings('hollow-falcon-90', 'standard'))
  const neighbors = buildNeighborTable(map)
  const plan = planDevelopment(map)

  it('leaves no two neighboring hexes with roads unjoined, in any year', () => {
    let onRivers = 0
    for (const year of YEARS) {
      const found = neighborsWithRoads(map, neighbors, developmentAt(plan, year))
      expect(found.apart).toBe(0)
      onRivers += found.onRivers
    }
    expect(onRivers).toBeGreaterThan(0)
  })

  it('joins the hexes on either side of a city wherever both have a road', () => {
    const world = developmentAt(plan, 1900)
    let pairs = 0
    for (const city of world.cities) {
      for (let d = 0; d < 6; d++) {
        const a = neighbors[city.hex * 6 + d]
        const b = neighbors[city.hex * 6 + ((d + 1) % 6)]
        if (a < 0 || b < 0 || world.roads[a] === 0 || world.roads[b] === 0) continue
        pairs++
        // From `a`, the next hex round the city lies two directions on.
        expect(routeAt(world, a, (d + 2) % 6)).not.toBe(Route.None)
        expect(routeAt(world, b, (d + 5) % 6)).not.toBe(Route.None)
        // And both run into the city.
        expect(routeAt(world, city.hex, d)).not.toBe(Route.None)
        expect(routeAt(world, city.hex, (d + 1) % 6)).not.toBe(Route.None)
      }
    }
    expect(pairs).toBeGreaterThan(0)
  })
})

describe('routes join up', () => {
  const grid = generateMap(mapSettings('battle-sim', 'small'))
  const n = grid.width * grid.height
  const neighbors = buildNeighborTable(grid)
  const noCities = new Int16Array(n).fill(-1)
  // Five hexes in a row, west to east, well away from the edges.
  const row = [0, 1, 2, 3, 4].map((k) => 10 * grid.width + 10 + k)
  const EAST = 1
  const WEST = 1 << 3

  /** Roads on the first two hexes and the last two, joined in pairs, with a gap between the pairs. */
  const twoStubs = (): Uint8Array => {
    const roads = new Uint8Array(n)
    roads[row[0]] = EAST
    roads[row[1]] = WEST
    roads[row[3]] = EAST
    roads[row[4]] = WEST
    return roads
  }

  it('leaves roads alone when they are not side by side', () => {
    const roads = twoStubs()
    const rails = new Uint8Array(n)
    joinRoutes(neighbors, noCities, roads, rails)
    expect(roads).toEqual(twoStubs())
    expect(rails.every((bits) => bits === 0)).toBe(true)
  })

  it('links two neighboring hexes as soon as both have a road', () => {
    // Close the gap with a road hex that is linked to only one side.
    const roads = twoStubs()
    roads[row[1]] |= EAST
    roads[row[2]] = WEST
    const rails = new Uint8Array(n)
    joinRoutes(neighbors, noCities, roads, rails)
    // The middle hex now runs on to the east as well, and its neighbor runs back to it.
    expect(roads[row[2]]).toBe(WEST | EAST)
    expect(roads[row[3]]).toBe(WEST | EAST)
    expect(rails.every((bits) => bits === 0)).toBe(true)
    // Nothing reaches out to a hex with no road: the rows above and below stay empty.
    let roadHexes = 0
    for (const bits of roads) if (bits !== 0) roadHexes++
    expect(roadHexes).toBe(5)
  })

  it('links every neighbor that has a road, all the way round a hex', () => {
    // Six roads that each pass one of the hexes around the middle one, pointing away from it.
    const middle = row[2]
    const roads = new Uint8Array(n)
    const rails = new Uint8Array(n)
    for (let d = 0; d < 6; d++) {
      const ring = neighbors[middle * 6 + d]
      const beyond = neighbors[ring * 6 + d]
      roads[ring] |= 1 << d
      roads[beyond] |= 1 << ((d + 3) % 6)
    }
    // The middle hex has no road yet: the ring joins up round it and leaves it alone.
    joinRoutes(neighbors, noCities, roads, rails)
    expect(roads[middle]).toBe(0)
    for (let d = 0; d < 6; d++) {
      const ring = neighbors[middle * 6 + d]
      // Each ring hex: out to its own road, and to the ring hexes on either side.
      expect(roads[ring]).toBe((1 << d) | (1 << ((d + 2) % 6)) | (1 << ((d + 4) % 6)))
    }
    // Give the middle hex a road and it is joined to all six.
    roads[middle] = 1
    joinRoutes(neighbors, noCities, roads, rails)
    expect(roads[middle]).toBe(0b111111)
    for (let d = 0; d < 6; d++) expect(roads[neighbors[middle * 6 + d]] & (1 << ((d + 3) % 6))).not.toBe(0)
  })

  it('links railroad to railroad by rail, and railroad to road by road', () => {
    // Hexes 0 and 1 are railroad, hex 2 is railroad linked to nothing nearby but its own spur, hex 3 and 4 are plain road.
    const roads = twoStubs()
    const rails = new Uint8Array(n)
    rails[row[0]] = EAST
    rails[row[1]] = WEST
    const north = neighbors[row[2] * 6 + 1]
    roads[row[2]] = 1 << 1
    rails[row[2]] = 1 << 1
    roads[north] = 1 << 4
    rails[north] = 1 << 4
    joinRoutes(neighbors, noCities, roads, rails)
    // Track meets track: hex 1 and hex 2 are joined by rail (and so by road).
    expect(rails[row[1]] & EAST).toBe(EAST)
    expect(rails[row[2]] & WEST).toBe(WEST)
    expect(roads[row[1]] & EAST).toBe(EAST)
    // Track meets road: hex 2 and hex 3 are joined by road only.
    expect(roads[row[2]] & EAST).toBe(EAST)
    expect(roads[row[3]] & WEST).toBe(WEST)
    expect(rails[row[2]] & EAST).toBe(0)
    expect(rails[row[3]]).toBe(0)
    // A railroad is still always a road.
    for (let i = 0; i < n; i++) expect(rails[i] & ~roads[i]).toBe(0)
  })

  it('runs a road that passes beside a city into it, because a city always has a road', () => {
    const cityAt = new Int16Array(n).fill(-1)
    cityAt[row[2]] = 0
    const roads = twoStubs()
    const rails = new Uint8Array(n)
    rails[row[3]] = EAST
    rails[row[4]] = WEST
    joinRoutes(neighbors, cityAt, roads, rails)
    // The road from the west and the railroad from the east both run into the city, as roads.
    expect(roads[row[2]]).toBe(WEST | EAST)
    expect(roads[row[1]]).toBe(WEST | EAST)
    expect(roads[row[3]]).toBe(WEST | EAST)
    // The city has no track of its own, so the railroad stops beside it.
    expect(rails[row[2]]).toBe(0)
    expect(rails[row[3]]).toBe(EAST)
  })
})

describe('rules for improving land', () => {
  const map = generateMap(mapSettings('battle-sim', 'small'))
  const n = map.width * map.height
  const neighbors = buildNeighborTable(map)
  const bare = emptyDevelopment(map)
  const plan = planDevelopment(map)
  const settled = developmentAt(plan, 1900)

  it('starts with nothing built', () => {
    expect(bare.cities.length).toBe(0)
    expect(bare.roads.every((bits) => bits === 0)).toBe(true)
    expect(bare.improvements.every((kind) => kind === 0)).toBe(true)
    expect(bare.cityAt.every((id) => id === -1)).toBe(true)
  })

  it('says why an improvement cannot go on a hex', () => {
    const city = settled.cities[0]
    for (const kind of [Improvement.Farmland, Improvement.Mine, Improvement.LumberCamp, Improvement.Fort]) {
      expect(improvementBar(map, settled, neighbors, city.hex, kind)).toBe('a city stands here')
    }
    expect(possibleImprovements(map, settled, neighbors, city.hex)).toEqual([])
    let checked = 0
    let wetHills = 0
    let dryHills = 0
    let goldHills = 0
    for (let i = 0; i < n; i++) {
      const terrain = map.terrain[i]
      if (settled.cityAt[i] >= 0) continue
      if (TERRAIN[terrain].water) {
        expect(possibleImprovements(map, settled, neighbors, i)).toEqual([])
      } else if (terrain === Terrain.Forest) {
        // Nothing a city works goes in a forest any more: lumber camps are no longer built anywhere.
        expect(improvementBar(map, bare, neighbors, i, Improvement.LumberCamp)).toBe('wrong kind of land')
        expect(improvementBar(map, bare, neighbors, i, Improvement.Mine)).toBe('wrong kind of land')
        expect(improvementBar(map, bare, neighbors, i, Improvement.Farmland)).toBe('wrong kind of land')
        expect(possibleImprovements(map, bare, neighbors, i)).toEqual([Improvement.Fort])
        checked++
      } else if (terrain === Terrain.Hills) {
        // Hills take a mine and a fort anywhere, and farmland where there is water. Gold in hills is worked as in
        // mountains: it takes a mine and a fort, and never farmland.
        if ((map.specials[i] & SPECIAL_GOLD) !== 0) {
          expect(improvementBar(map, bare, neighbors, i, Improvement.Farmland)).toBe('wrong kind of land')
          expect(possibleImprovements(map, bare, neighbors, i)).toEqual([Improvement.Mine, Improvement.Fort])
          goldHills++
        } else if (hasWaterNextDoor(map, bare, neighbors, i)) {
          expect(possibleImprovements(map, bare, neighbors, i)).toEqual([
            Improvement.Farmland,
            Improvement.Mine,
            Improvement.Fort,
          ])
          wetHills++
        } else {
          expect(improvementBar(map, bare, neighbors, i, Improvement.Farmland)).toBe('no water next door')
          expect(possibleImprovements(map, bare, neighbors, i)).toEqual([Improvement.Mine, Improvement.Fort])
          dryHills++
        }
        checked++
      } else if (terrain === Terrain.Mountain) {
        // A mountain takes a mine and a fort, and no farmland.
        expect(possibleImprovements(map, bare, neighbors, i)).toEqual([Improvement.Mine, Improvement.Fort])
        checked++
      }
    }
    expect(checked).toBeGreaterThan(10)
    expect(wetHills).toBeGreaterThan(0)
    expect(dryHills).toBeGreaterThan(0)
    expect(goldHills).toBeGreaterThan(0)
  })

  it('lets farmland spread from water one hex at a time', () => {
    // A stretch of grassland with no water of its own, beside one that has a river.
    let dry = -1
    let wet = -1
    for (let i = 0; i < n && dry < 0; i++) {
      if (map.terrain[i] !== Terrain.Grassland || hasWaterNextDoor(map, bare, neighbors, i)) continue
      for (let d = 0; d < 6; d++) {
        const j = neighbors[i * 6 + d]
        if (j >= 0 && map.terrain[j] === Terrain.Grassland && hasWaterNextDoor(map, bare, neighbors, j)) {
          dry = i
          wet = j
        }
      }
    }
    expect(dry).toBeGreaterThanOrEqual(0)
    expect(improvementBar(map, bare, neighbors, dry, Improvement.Farmland)).toBe('no water next door')
    expect(improvementBar(map, bare, neighbors, wet, Improvement.Farmland)).toBe('')
    // Once the wet hex is farmed, its ditches carry water to the dry one.
    const improvements = new Uint8Array(n)
    improvements[wet] = Improvement.Farmland
    const farmed = { ...bare, improvements }
    expect(improvementBar(map, farmed, neighbors, dry, Improvement.Farmland)).toBe('')
    expect(possibleImprovements(map, farmed, neighbors, dry)).toContain(Improvement.Farmland)
  })
})
