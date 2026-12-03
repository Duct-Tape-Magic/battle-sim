/**
 * The settlement planner: turns a bare world into a history of what was
 * built on it.
 *
 *   1. Sites     the best places for cities, spread across the land.
 *   2. Capitals  a few great cities far apart, each with a region around it
 *                whose cities share a style of name.
 *   3. Roads     every city joined to its near neighbors by the cheapest
 *                route across the land. Nearby cities are linked from the
 *                start; longer roads follow over the century.
 *   4. Railroads laid along the main roads from the 1830s, biggest cities first.
 *                Neighboring hexes that both have a road, or both a railroad,
 *                are always joined, as in Civilization, with a bridge where a
 *                river runs between them. So routes are laid to keep clear of
 *                each other except where they meet.
 *   5. Forts     at passes and bridges on the roads.
 *   6. Land      each city improves the land around it as it grows:
 *                farmland, mines and lumber camps.
 *
 * Everything in the plan carries the year it appears, so the plan answers
 * "what did the world look like in 1870?" for any year (see developmentAt).
 * Nothing is ever taken away: a later year always shows everything an
 * earlier one did.
 *
 * The same world always gets exactly the same plan. Like the generator, this
 * file keeps to arithmetic that is identical in every browser (see
 * src/engine/core/math.ts).
 */

import {
  CITY_WORK_RADIUS,
  citySizeFor,
  FIRST_YEAR,
  Industry,
  industryDef,
  LAST_YEAR,
  SETTLEMENT,
  SITE_NEAR,
  SITE_ON,
} from '../../data/cities.ts'
import type { IndustryId } from '../../data/cities.ts'
import { Improvement, improvementDef } from '../../data/improvements.ts'
import { NAME_STYLES } from '../../data/placeNames.ts'
import { Route, routeDef } from '../../data/routes.ts'
import { TERRAIN, Terrain } from '../../data/terrain.ts'
import { clamp } from '../core/math.ts'
import { Rng } from '../core/rng.ts'
import { buildNeighborTable, gridDistance } from '../hex/grid.ts'
import type { GridSpec } from '../hex/grid.ts'
import { HexPathfinder } from '../hex/path.ts'
import type { StepCost } from '../hex/path.ts'
import { forEachWithin, labelRegions } from '../hex/regions.ts'
import type { City, Development } from './development.ts'
import { NameBook } from './placeNames.ts'
import type { GameMap } from './types.ts'

/** A city as the planner knows it: where it is and how it will grow. */
export interface CitySite {
  readonly id: number
  readonly name: string
  readonly hex: number
  readonly capital: boolean
  readonly region: number
  readonly port: boolean
  readonly harbor: number
  readonly river: boolean
  /** How good the site is: 0 for the poorest city in the world, 1 for the best. */
  readonly quality: number
  readonly industry: IndustryId
  /** Thousands of people in 1800. */
  readonly startPopulation: number
  /** How fast it grows next to an ordinary city (1). */
  readonly growth: number
}

/** A world's whole history of building. Years of 0 mean "never". */
export interface DevelopmentPlan extends GridSpec {
  readonly sites: readonly CitySite[]
  readonly cityAt: Int16Array
  readonly workedBy: Int16Array
  /** The year a road first runs along each link, at [hex * 6 + direction]. */
  readonly roadSince: Uint16Array
  /** The year the link becomes a railroad. Never earlier than its road. */
  readonly railSince: Uint16Array
  /** What each hex is improved to in the end, and the year that happens. */
  readonly improvement: Uint8Array
  readonly improvementSince: Uint16Array
}

/** How many times its 1800 size an ordinary city has reached by a year. */
function growthBy(year: number): number {
  const table = SETTLEMENT.growth
  if (year <= table[0][0]) return table[0][1]
  for (let k = 1; k < table.length; k++) {
    if (year <= table[k][0]) {
      const [y0, m0] = table[k - 1]
      const [y1, m1] = table[k]
      return m0 + ((m1 - m0) * (year - y0)) / (y1 - y0)
    }
  }
  return table[table.length - 1][1]
}

/** A city's population in a year, in thousands. It never shrinks from one year to the next. */
export function populationAt(site: CitySite, year: number): number {
  const people = site.startPopulation * (1 + (growthBy(year) - 1) * site.growth)
  return Math.round(people * 10) / 10
}

/** How many hexes of land a city of a given population (in thousands) has improved. */
function improvedHexes(population: number): number {
  return Math.floor(1.2 + 0.85 * Math.sqrt(population))
}

/** A year rounded up to the next multiple of five. */
function fiveYear(year: number): number {
  return 5 * Math.ceil(year / 5)
}

export function planDevelopment(map: GameMap): DevelopmentPlan {
  const { width, height, wrap } = map
  const n = width * height
  const grid: GridSpec = { width, height, wrap }
  const neighbors = buildNeighborTable(grid)
  const terrain = map.terrain
  const stream = (label: string): Rng => new Rng(`${map.seed}/development/${label}`)
  const isWater = (i: number): boolean => TERRAIN[terrain[i]].water

  // --- Survey: seas, lakes and landmasses ----------------------------------------
  const waters = labelRegions(n, neighbors, isWater)
  const lands = labelRegions(n, neighbors, (i) => !isWater(i))
  /** The direction of the most open sea beside each land hex, or -1. */
  const seaSide = new Int8Array(n).fill(-1)
  const lakeSide = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    if (isWater(i)) continue
    let mostOpen = -1
    for (let d = 0; d < 6; d++) {
      const j = neighbors[i * 6 + d]
      if (j < 0 || !isWater(j)) continue
      if (waters.sizes[waters.label[j]] < SETTLEMENT.seaSize) {
        lakeSide[i] = 1
        continue
      }
      let open = 0
      for (let e = 0; e < 6; e++) {
        const k = neighbors[j * 6 + e]
        if (k >= 0 && isWater(k)) open++
      }
      if (open > mostOpen) {
        mostOpen = open
        seaSide[i] = d
      }
    }
  }
  const liveable = (i: number): boolean =>
    !isWater(i) && terrain[i] !== Terrain.Snow && terrain[i] !== Terrain.Mountain

  // --- 1. Sites ---------------------------------------------------------------------
  const score = new Float64Array(n)
  const siteRng = stream('sites')
  let liveableCount = 0
  for (let i = 0; i < n; i++) {
    // The roll is always taken so that one hex's result never shifts another's.
    const roll = siteRng.float()
    if (!liveable(i)) continue
    liveableCount++
    let near = 0
    forEachWithin(neighbors, i, CITY_WORK_RADIUS, (j, distance) => {
      if (distance > 0) near += SITE_NEAR[terrain[j]]
    })
    let value = SITE_ON[terrain[i]] * (0.45 + (0.55 * near) / 18)
    if (map.rivers[i] !== 0) value += SETTLEMENT.riverBonus
    if (seaSide[i] >= 0) value += SETTLEMENT.seaBonus
    else if (lakeSide[i] === 1) value += SETTLEMENT.lakeBonus
    if (map.temperature[i] < 0.2) value *= 0.6
    score[i] = value + 0.08 * roll
  }

  const picks: number[] = []
  const barred = new Uint8Array(n)
  const crowd = new Float64Array(n).fill(1)
  const place = (hex: number): void => {
    picks.push(hex)
    const gap = SETTLEMENT.minGap
    const span = SETTLEMENT.crowdReach - gap + 1
    forEachWithin(neighbors, hex, SETTLEMENT.crowdReach, (j, distance) => {
      // No city right beside this one, and fewer than usual a little further out.
      if (distance < gap) barred[j] = 1
      else crowd[j] *= 0.4 + (0.6 * (distance - gap + 1)) / span
    })
  }
  const wanted = liveableCount === 0 ? 0 : Math.max(1, Math.round(liveableCount / SETTLEMENT.hexesPerCity))
  while (picks.length < wanted) {
    let best = -1
    let bestValue = 0
    for (let i = 0; i < n; i++) {
      if (score[i] <= 0 || barred[i] === 1) continue
      const value = score[i] * crowd[i]
      if (value > bestValue) {
        best = i
        bestValue = value
      }
    }
    if (best < 0) break
    place(best)
  }
  // Islands: any landmass with room for a town gets one, so every coast has a harbor worth taking.
  const landRoom = new Int32Array(lands.sizes.length)
  const landBest = new Int32Array(lands.sizes.length).fill(-1)
  const landHasCity = new Uint8Array(lands.sizes.length)
  for (const hex of picks) landHasCity[lands.label[hex]] = 1
  for (let i = 0; i < n; i++) {
    if (!liveable(i)) continue
    const land = lands.label[i]
    landRoom[land]++
    if (barred[i] === 0 && (landBest[land] < 0 || score[i] > score[landBest[land]])) landBest[land] = i
  }
  for (let land = 0; land < landRoom.length; land++) {
    if (landHasCity[land] === 1 || landRoom[land] < SETTLEMENT.islandMinLand) continue
    const hex = landBest[land]
    // An earlier island's town may have barred this spot since it was noted.
    if (hex >= 0 && barred[hex] === 0) place(hex)
  }
  picks.sort((a, b) => a - b)
  const count = picks.length

  const cityAt = new Int16Array(n).fill(-1)
  for (let id = 0; id < count; id++) cityAt[picks[id]] = id

  // --- 2. Capitals and regions ------------------------------------------------------
  const capitalCount = Math.min(
    count,
    clamp(Math.round(count / SETTLEMENT.citiesPerCapital), SETTLEMENT.minCapitals, SETTLEMENT.maxCapitals),
  )
  const capitals: number[] = []
  const isCapital = new Uint8Array(count)
  while (capitals.length < capitalCount) {
    let best = -1
    let bestValue = -1
    for (let id = 0; id < count; id++) {
      if (isCapital[id] === 1) continue
      // Good sites, as far as possible from the capitals already chosen.
      let apart = 20
      for (const other of capitals) apart = Math.min(apart, gridDistance(grid, picks[id], picks[other]))
      const value = (score[picks[id]] * apart) / 20
      if (value > bestValue) {
        best = id
        bestValue = value
      }
    }
    if (best < 0) break
    capitals.push(best)
    isCapital[best] = 1
  }
  const regionOf = new Int32Array(count)
  for (let id = 0; id < count; id++) {
    let nearest = Infinity
    for (let k = 0; k < capitals.length; k++) {
      const steps = gridDistance(grid, picks[id], picks[capitals[k]])
      if (steps < nearest) {
        nearest = steps
        regionOf[id] = k
      }
    }
  }

  // --- Quality, people, industry and names ------------------------------------------
  let lowest = Infinity
  let highest = -Infinity
  for (const hex of picks) {
    lowest = Math.min(lowest, score[hex])
    highest = Math.max(highest, score[hex])
  }
  const quality = new Float64Array(count)
  for (let id = 0; id < count; id++) {
    const q = highest > lowest ? (score[picks[id]] - lowest) / (highest - lowest) : 0.5
    quality[id] = isCapital[id] === 1 ? Math.max(q, 0.75) : q
  }

  // What lies around each city, for its industry and its name.
  const around = (hex: number, kind: number): number => {
    let found = 0
    forEachWithin(neighbors, hex, CITY_WORK_RADIUS, (j, distance) => {
      if (distance > 0 && terrain[j] === kind) found++
    })
    return found
  }
  const byQuality = picks.map((_, id) => id).sort((a, b) => quality[b] - quality[a] || a - b)
  const industry = new Uint8Array(count)
  const holders = [0, 0, 0, 0]
  let assigned = 0
  for (const id of byQuality) {
    const hex = picks[id]
    const grass = around(hex, Terrain.Grassland)
    const forest = around(hex, Terrain.Forest)
    const hills = around(hex, Terrain.Hills)
    const mountain = around(hex, Terrain.Mountain)
    const shallows = around(hex, Terrain.Coast)
    const pull = [0, 0, 0, 0]
    pull[Industry.Farming] = (grass + (map.rivers[hex] !== 0 ? 2 : 0)) / 9
    pull[Industry.Gunsmiths] = (0.9 * forest + 0.6 * hills) / 6
    pull[Industry.Foundry] = (1.1 * hills + 1.3 * mountain) / 5
    pull[Industry.Shipyard] = seaSide[hex] >= 0 ? (1 + 0.4 * shallows + 0.25 * forest) / 9 : 0
    let best = 0
    let bestValue = -Infinity
    for (let k = 0; k < pull.length; k++) {
      // Only a port builds ships.
      if (k === Industry.Shipyard && seaSide[hex] < 0) continue
      // An industry that already has more than its share of the cities counts for less.
      const crowding = holders[k] / (assigned + 1) / (industryDef(k).share * pull.length)
      const value = pull[k] - 2.4 * crowding
      if (value > bestValue) {
        best = k
        bestValue = value
      }
    }
    industry[id] = best
    holders[best]++
    assigned++
  }

  const growthRng = stream('growth')
  const nameRng = stream('names')
  const styleOrder = nameRng.shuffle(NAME_STYLES.map((_, k) => k))
  const book = new NameBook()
  const sites: CitySite[] = []
  for (let id = 0; id < count; id++) {
    const hex = picks[id]
    const port = seaSide[hex] >= 0
    const river = map.rivers[hex] !== 0
    const q = quality[id]
    const name = book.next(
      styleOrder[regionOf[id] % styleOrder.length],
      {
        coast: port || lakeSide[hex] === 1,
        river,
        high: terrain[hex] === Terrain.Hills || around(hex, Terrain.Mountain) >= 2,
        woods: terrain[hex] === Terrain.Forest || terrain[hex] === Terrain.Jungle || around(hex, Terrain.Forest) >= 8,
      },
      nameRng,
    )
    const people =
      SETTLEMENT.populationBase +
      SETTLEMENT.populationSpread * q * q +
      (isCapital[id] === 1 ? SETTLEMENT.capitalPopulation : 0)
    sites.push({
      id,
      name,
      hex,
      capital: isCapital[id] === 1,
      region: regionOf[id],
      port,
      harbor: seaSide[hex],
      river,
      quality: q,
      industry: industry[id] as IndustryId,
      startPopulation: Math.round(people * 10) / 10,
      growth: 0.75 + 0.5 * growthRng.float() + (port ? 0.15 : 0) + (river ? 0.08 : 0),
    })
  }

  // The land each city works: every hex within reach, shared out to the nearest city.
  const workedBy = new Int16Array(n).fill(-1)
  const workSteps = new Uint8Array(n).fill(255)
  for (const site of sites) {
    forEachWithin(neighbors, site.hex, CITY_WORK_RADIUS, (j, distance) => {
      if (isWater(j) || (cityAt[j] >= 0 && cityAt[j] !== site.id)) return
      if (distance < workSteps[j]) {
        workSteps[j] = distance
        workedBy[j] = site.id
      }
    })
  }

  // --- 3. Roads ---------------------------------------------------------------------
  const roadSince = new Uint16Array(n * 6)
  const railSince = new Uint16Array(n * 6)
  const finder = new HexPathfinder(grid, neighbors)
  const road = routeDef(Route.Road)
  const rail = routeDef(Route.Railroad)
  /** The work of laying one link of a route, before any saving from what is already there. */
  const linkWork = (work: readonly number[], bridgeWork: number): StepCost => {
    return (from, to, direction) => {
      const a = work[terrain[from]]
      const b = work[terrain[to]]
      if (!(a > 0) || !(b > 0)) return Infinity
      return (a + b) / 2 + ((map.rivers[from] & (1 << direction)) !== 0 ? bridgeWork : 0)
    }
  }
  const roadWork = linkWork(road.workByTerrain, road.bridgeWork)
  const railWork = linkWork(rail.workByTerrain, rail.bridgeWork)

  // How hard it is to build a road between every pair of cities.
  const fromCity: Float64Array[] = sites.map((site) => finder.spread(site.hex, roadWork))
  const between = (a: number, b: number): number =>
    a < b ? fromCity[a][sites[b].hex] : fromCity[b][sites[a].hex]

  interface Link {
    readonly a: number
    readonly b: number
    readonly work: number
    /** Part of the smallest set of roads that joins every city to the rest of its landmass. */
    trunk: boolean
    roadYear: number
  }
  const pairs: Link[] = []
  for (let a = 0; a < count; a++) {
    for (let b = a + 1; b < count; b++) {
      const work = between(a, b)
      if (work < Infinity) pairs.push({ a, b, work, trunk: false, roadYear: 0 })
    }
  }
  pairs.sort((x, y) => x.work - y.work || x.a - y.a || x.b - y.b)
  const group = sites.map((_, id) => id)
  const groupOf = (id: number): number => {
    while (group[id] !== id) {
      group[id] = group[group[id]]
      id = group[id]
    }
    return id
  }
  for (const pair of pairs) {
    const ga = groupOf(pair.a)
    const gb = groupOf(pair.b)
    if (ga === gb) continue
    group[ga] = gb
    pair.trunk = true
  }
  // Beyond the trunk roads, two cities get a direct road when no third city
  // lies between them: none that would make the trip by way of it nearly as
  // short. That adds the loops a real road network has, and no more.
  const links = pairs.filter((pair) => {
    if (pair.trunk) return true
    if (pair.work > SETTLEMENT.roadFar) return false
    for (let c = 0; c < count; c++) {
      if (c === pair.a || c === pair.b) continue
      const first = between(pair.a, c)
      const second = between(c, pair.b)
      if (first * first + second * second < pair.work * pair.work) return false
    }
    return true
  })

  const directionTo = (from: number, to: number): number => {
    for (let d = 0; d < 6; d++) if (neighbors[from * 6 + d] === to) return d
    return -1
  }
  const span = SETTLEMENT.roadFar - SETTLEMENT.roadNear
  for (const link of links) {
    // Short roads, trunk roads and roads to a capital come first.
    const ease =
      link.work * (link.trunk ? 0.7 : 1) * (sites[link.a].capital || sites[link.b].capital ? 0.8 : 1)
    const late = clamp((ease - SETTLEMENT.roadNear) / span, 0, 1.3)
    link.roadYear = ease <= SETTLEMENT.roadNear ? FIRST_YEAR : fiveYear(FIRST_YEAR + late * (SETTLEMENT.roadsDoneBy - FIRST_YEAR))
  }
  const byRoadYear = [...links].sort((x, y) => x.roadYear - y.roadYear || x.work - y.work || x.a - y.a || x.b - y.b)

  // As in Civilization, a hex either has a road or it has not, and two
  // neighboring hexes that both have one are joined without anyone ordering
  // it. Railroads work the same way. The planner counts on that: a step
  // between two hexes that already have a road is a step along a road, and a
  // new road keeps clear of the old ones except where it joins them, so that
  // the country does not fill up with short cuts between roads that happen
  // to pass side by side.
  //
  // A river is the one thing the planner will not take for granted while it
  // lays the roads: until a road has been laid across, somebody still has
  // the bridge to build. Once every road is down, neighbors on opposite
  // banks are joined like any others (see "Routes join up" below).
  /** While routes are being laid: do these neighbors count as joined once both have a route? */
  const routesCanJoin = (hex: number, direction: number): boolean => (map.rivers[hex] & (1 << direction)) === 0
  /** The year each hex first has a road, and a railroad. 0 is never. */
  const roadAt = new Uint16Array(n)
  const railAt = new Uint16Array(n)
  const noteYear = (years: Uint16Array, hex: number, year: number): void => {
    if (years[hex] === 0 || year < years[hex]) years[hex] = year
  }
  /** How many hexes beside this one, not counting `from`, a new route here would join up with. */
  const wouldTouch = (years: Uint16Array, hex: number, from: number): number => {
    let touching = 0
    for (let d = 0; d < 6; d++) {
      const j = neighbors[hex * 6 + d]
      if (j >= 0 && j !== from && years[j] > 0 && routesCanJoin(hex, d)) touching++
    }
    return touching
  }
  const roadStep: StepCost = (from, to, d) => {
    const work = roadWork(from, to, d)
    if (roadAt[to] === 0) return work + SETTLEMENT.routeCrowding * wouldTouch(roadAt, to, from)
    // Two hexes with roads are already joined, unless a river with no bridge parts them.
    const joined = roadAt[from] > 0 && (roadSince[from * 6 + d] > 0 || routesCanJoin(from, d))
    return joined ? work * SETTLEMENT.roadReuse : work
  }
  for (const link of byRoadYear) {
    // A new road joins an old one wherever that saves work, so roads merge into highways.
    const path = finder.find(sites[link.a].hex, sites[link.b].hex, roadStep, SETTLEMENT.roadReuse)
    if (!path) continue
    for (let k = 0; k + 1 < path.hexes.length; k++) {
      const from = path.hexes[k]
      const to = path.hexes[k + 1]
      const d = directionTo(from, to)
      if (roadSince[from * 6 + d] === 0) {
        roadSince[from * 6 + d] = link.roadYear
        roadSince[to * 6 + ((d + 3) % 6)] = link.roadYear
      }
      noteYear(roadAt, from, link.roadYear)
      noteYear(roadAt, to, link.roadYear)
    }
  }

  // --- 4. Railroads -----------------------------------------------------------------
  // The better cities get a station, and every capital does. The main lines
  // are the shortest set of lines that joins all the stations of a landmass;
  // a line may pass through a lesser town on its way without stopping there.
  const stationCount = Math.round(count * SETTLEMENT.railStationShare)
  const busyCount = Math.round(count * SETTLEMENT.railBranchShare)
  const hasStation = new Uint8Array(count)
  const isBusy = new Uint8Array(count)
  byQuality.forEach((id, rank) => {
    if (rank < stationCount || isCapital[id] === 1) hasStation[id] = 1
    if (rank < busyCount) isBusy[id] = 1
  })
  const weight = (link: Link): number => {
    const poorer = Math.min(sites[link.a].quality, sites[link.b].quality)
    const touchesCapital = sites[link.a].capital || sites[link.b].capital
    return 0.55 * (1 - poorer) + 0.45 * Math.min(1, link.work / SETTLEMENT.roadFar) - (touchesCapital ? 0.2 : 0)
  }
  const byWeight = (x: Link, y: Link): number => weight(x) - weight(y) || x.a - y.a || x.b - y.b
  const railGroup = sites.map((_, id) => id)
  const railGroupOf = (id: number): number => {
    while (railGroup[id] !== id) {
      railGroup[id] = railGroup[railGroup[id]]
      id = railGroup[id]
    }
    return id
  }
  const mainLines: Link[] = []
  const isMainLine = new Set<Link>()
  // `pairs` runs from the easiest link to the hardest, so this picks the shortest lines first.
  for (const pair of pairs) {
    if (hasStation[pair.a] === 0 || hasStation[pair.b] === 0) continue
    const ga = railGroupOf(pair.a)
    const gb = railGroupOf(pair.b)
    if (ga === gb) continue
    railGroup[ga] = gb
    mainLines.push(pair)
    isMainLine.add(pair)
  }
  mainLines.sort(byWeight)
  // Later, the busiest cities get a second line where a road already joins them directly.
  const branchLines = links
    .filter((link) => !isMainLine.has(link) && isBusy[link.a] === 1 && isBusy[link.b] === 1)
    .sort(byWeight)
  const railJobs: { link: Link; year: number }[] = []
  mainLines.forEach((link, k) => {
    const share = mainLines.length > 1 ? k / (mainLines.length - 1) : 0
    railJobs.push({ link, year: fiveYear(SETTLEMENT.railFrom + share * (SETTLEMENT.railMainBy - SETTLEMENT.railFrom)) })
  })
  branchLines.forEach((link, k) => {
    const share = branchLines.length > 1 ? k / (branchLines.length - 1) : 0
    railJobs.push({ link, year: fiveYear(1900 + share * (SETTLEMENT.railBranchBy - 1900)) })
  })
  railJobs.sort((x, y) => x.year - y.year || byWeight(x.link, y.link))
  for (const job of railJobs) {
    const year = Math.max(job.year, rail.since)
    // Track follows the road where it can: upgrading is cheaper than cutting a new line.
    const path = finder.find(
      sites[job.link.a].hex,
      sites[job.link.b].hex,
      (from, to, d) => {
        const at = from * 6 + d
        const work = railWork(from, to, d)
        const open = routesCanJoin(from, d)
        // Two hexes with track are already joined, unless a river with no bridge parts them.
        if (railAt[from] > 0 && railAt[to] > 0 && (railSince[at] > 0 || open)) return work * SETTLEMENT.railReuse
        const alongRoad =
          roadAt[from] > 0 &&
          roadAt[from] <= year &&
          roadAt[to] > 0 &&
          roadAt[to] <= year &&
          ((roadSince[at] > 0 && roadSince[at] <= year) || open)
        const cost = work * (alongRoad ? SETTLEMENT.railAlongRoad : 1)
        if (railAt[to] > 0) return cost
        // New track keeps clear of other track, and a line cut across open country keeps clear of roads too.
        const touching = roadAt[to] > 0 ? wouldTouch(railAt, to, from) : wouldTouch(roadAt, to, from)
        return cost + SETTLEMENT.routeCrowding * touching
      },
      SETTLEMENT.railReuse,
    )
    if (!path) continue
    for (let k = 0; k + 1 < path.hexes.length; k++) {
      const from: number = path.hexes[k]
      const to: number = path.hexes[k + 1]
      const d = directionTo(from, to)
      const there = from * 6 + d
      const back = to * 6 + ((d + 3) % 6)
      if (railSince[there] === 0) {
        railSince[there] = year
        railSince[back] = year
      }
      // A railroad is also a road.
      if (roadSince[there] === 0 || roadSince[there] > year) {
        roadSince[there] = year
        roadSince[back] = year
      }
      for (const hex of [from, to]) {
        noteYear(railAt, hex, year)
        noteYear(roadAt, hex, year)
      }
    }
  }

  // --- 5. Forts ---------------------------------------------------------------------
  // Forts are sited by the roads as they were laid, before neighbors are
  // joined up below: a bridge on a through road is worth guarding, the short
  // link between two roads that happen to pass on either bank is not.
  const improvement = new Uint8Array(n)
  const improvementSince = new Uint16Array(n)
  const fortLand = improvementDef(Improvement.Fort).terrains
  const fortRng = stream('forts')
  const fortSpots: { hex: number; value: number }[] = []
  for (let i = 0; i < n; i++) {
    const roll = fortRng.float()
    // Out in the country, on a road, on ground a fort can stand on.
    if (isWater(i) || workedBy[i] >= 0 || !fortLand.includes(terrain[i])) continue
    let onRoad = false
    let bridge = false
    let peaks = 0
    for (let d = 0; d < 6; d++) {
      if (roadSince[i * 6 + d] > 0) {
        onRoad = true
        if ((map.rivers[i] & (1 << d)) !== 0) bridge = true
      }
      const j = neighbors[i * 6 + d]
      if (j >= 0 && terrain[j] === Terrain.Mountain) peaks++
    }
    // A fort guards a road, even one that has yet to be built past it.
    if (!onRoad) continue
    const value = (terrain[i] === Terrain.Hills ? 2 : 0) + (peaks >= 2 ? 1.5 : 0) + (bridge ? 2 : 0)
    // Only a pass, a bridge or a height is worth walls.
    if (value >= 1.5) fortSpots.push({ hex: i, value: value + 0.5 * roll })
  }
  fortSpots.sort((x, y) => y.value - x.value || x.hex - y.hex)
  const fortsWanted = Math.round(count / SETTLEMENT.citiesPerFort)
  const tooNearFort = new Uint8Array(n)
  const forts: number[] = []
  for (const spot of fortSpots) {
    if (forts.length >= fortsWanted) break
    if (tooNearFort[spot.hex] === 1) continue
    forts.push(spot.hex)
    forEachWithin(neighbors, spot.hex, SETTLEMENT.fortGap - 1, (j) => {
      tooNearFort[j] = 1
    })
  }
  forts.forEach((fort, k) => {
    // The best four in ten are old strongholds; the rest are raised over the century.
    const old = Math.ceil(forts.length * 0.4)
    const share = k < old ? 0 : (k - old + 1) / (forts.length - old)
    improvement[fort] = Improvement.Fort
    improvementSince[fort] = fiveYear(FIRST_YEAR + share * 100)
  })

  // --- Routes join up ---------------------------------------------------------------
  // Last of all for the routes: every pair of neighboring hexes that both
  // have a road is linked from the first year both do, and the same for
  // railroads. Nothing keeps neighbors apart: across a river the link is a
  // bridge. A city has a road from the start, so a road that passes beside
  // one runs into it.
  const hasRoadFrom = roadAt.slice()
  for (const site of sites) hasRoadFrom[site.hex] = FIRST_YEAR
  for (let i = 0; i < n; i++) {
    if (hasRoadFrom[i] === 0) continue
    for (let d = 0; d < 3; d++) {
      const j = neighbors[i * 6 + d]
      if (j < 0 || hasRoadFrom[j] === 0) continue
      const there = i * 6 + d
      const back = j * 6 + d + 3
      const roadYear = Math.max(hasRoadFrom[i], hasRoadFrom[j])
      if (roadSince[there] === 0 || roadSince[there] > roadYear) {
        roadSince[there] = roadYear
        roadSince[back] = roadYear
      }
      if (railAt[i] === 0 || railAt[j] === 0) continue
      const railYear = Math.max(railAt[i], railAt[j])
      if (railSince[there] === 0 || railSince[there] > railYear) {
        railSince[there] = railYear
        railSince[back] = railYear
      }
    }
  }

  // --- 6. The land around each city ---------------------------------------------------
  for (const site of sites) {
    const tastes = industryDef(site.industry).landUse
    interface Option {
      readonly hex: number
      readonly kind: number
      readonly value: number
      taken: boolean
    }
    const options: Option[] = []
    forEachWithin(neighbors, site.hex, CITY_WORK_RADIUS, (hex, distance) => {
      if (distance === 0 || workedBy[hex] !== site.id || improvement[hex] !== Improvement.None) return
      const kind = terrain[hex]
      let use: number = Improvement.None
      let value = 0
      if (kind === Terrain.Grassland || kind === Terrain.Desert) {
        use = Improvement.Farmland
        value = (kind === Terrain.Desert ? 0.7 : 1) + (map.rivers[hex] !== 0 ? 0.2 : 0)
      } else if (kind === Terrain.Hills || kind === Terrain.Mountain) {
        use = Improvement.Mine
        value = kind === Terrain.Hills ? 0.8 : 0.6
      } else if (kind === Terrain.Forest) {
        use = Improvement.LumberCamp
        value = 0.55
      } else {
        return
      }
      // Land right beside the city is worked first.
      if (distance === 1) value += 0.2
      options.push({ hex, kind: use, value: value * tastes[use], taken: false })
    })

    // Farmland needs water next door. Here that is a river, a lake or the
    // sea, any city, or one of this city's own fields laid out earlier.
    const fields = new Set<number>()
    const watered = (hex: number): boolean => {
      if (map.rivers[hex] !== 0) return true
      for (let d = 0; d < 6; d++) {
        const j = neighbors[hex * 6 + d]
        if (j >= 0 && (isWater(j) || cityAt[j] >= 0 || fields.has(j))) return true
      }
      return false
    }
    const order: Option[] = []
    const made = [0, 0, 0, 0, 0]
    for (;;) {
      let best: Option | null = null
      let bestValue = 0
      for (const option of options) {
        if (option.taken) continue
        if (option.kind === Improvement.Farmland && !watered(option.hex)) continue
        // Each further hex of the same kind is worth a little less, so a city mixes its land use.
        const value = option.value / (1 + 0.3 * made[option.kind])
        if (value > bestValue || (value === bestValue && best !== null && option.hex < best.hex)) {
          best = option
          bestValue = value
        }
      }
      if (best === null) break
      best.taken = true
      made[best.kind]++
      if (best.kind === Improvement.Farmland) fields.add(best.hex)
      order.push(best)
    }

    // The city works more of its land as it grows.
    let year = FIRST_YEAR
    for (let k = 0; k < order.length; k++) {
      while (year <= LAST_YEAR && improvedHexes(populationAt(site, year)) <= k) year += 5
      if (year > LAST_YEAR) break
      improvement[order[k].hex] = order[k].kind
      improvementSince[order[k].hex] = year
    }
  }

  return { width, height, wrap, sites, cityAt, workedBy, roadSince, railSince, improvement, improvementSince }
}

/** The world as the plan has it in a given year. */
export function developmentAt(plan: DevelopmentPlan, year: number): Development {
  const n = plan.width * plan.height
  const when = clamp(Math.floor(year), FIRST_YEAR, 0xffff)
  const cities: City[] = plan.sites.map((site) => {
    const population = populationAt(site, when)
    return {
      id: site.id,
      name: site.name,
      hex: site.hex,
      capital: site.capital,
      region: site.region,
      population,
      size: citySizeFor(population),
      industry: site.industry,
      port: site.port,
      harbor: site.harbor,
      river: site.river,
    }
  })
  const roads = new Uint8Array(n)
  const rails = new Uint8Array(n)
  const improvements = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    for (let d = 0; d < 6; d++) {
      const road = plan.roadSince[i * 6 + d]
      const rail = plan.railSince[i * 6 + d]
      if (road > 0 && road <= when) roads[i] |= 1 << d
      if (rail > 0 && rail <= when) rails[i] |= 1 << d
    }
    const since = plan.improvementSince[i]
    if (since > 0 && since <= when) improvements[i] = plan.improvement[i]
  }
  return { year: when, cities, cityAt: plan.cityAt, workedBy: plan.workedBy, roads, rails, improvements }
}
