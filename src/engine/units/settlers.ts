/**
 * Settlers: the unit that builds (PLAN.md, section 3.6).
 *
 * - An order sets them to one piece of work where they stand: a road, a
 *   railroad over a road, an improvement the land can take, or a change to
 *   the land itself (clearing forest to plains, jungle or wetland to
 *   grassland, or planting a forest). It uses up their Movement for the
 *   turn and takes a number of turns that depends on the land. Marching
 *   off abandons the work.
 * - They can found a city where they stand, if the land can hold one and no
 *   other city is too near. The Settlers are used up, and a town of one
 *   citizen appears.
 * - On auto they look after one city's land by themselves: they walk to the
 *   nearest hex of its land that could give more, and improve it. With that
 *   city done they move on to the nearest other city that has land left.
 */

import { FOUNDING_CITIZENS } from '../../data/economy.ts'
import { BUILDINGS } from '../../data/buildings.ts'
import { Improvement, improvementDef } from '../../data/improvements.ts'
import { CLEAR, CLEAR_DISCOVERY, IMPROVE_TURNS, IMPROVE_TURNS_USUAL, PLANT, PLANT_DISCOVERY, ROAD_TRADE_LAND } from '../../data/land.ts'
import { NAME_STYLES } from '../../data/placeNames.ts'
import { RAIL_TURNS } from '../../data/routes.ts'
import { Terrain, TERRAIN, terrainDef } from '../../data/terrain.ts'
import { Rng } from '../core/rng.ts'
import { groundAfter, unitById } from '../game/game.ts'
import type { GameState, Ground, Town } from '../game/game.ts'
import { gridDistance } from '../hex/grid.ts'
import { canTakeRail, canTakeRoad, cityBar, possibleImprovements } from '../map/development.ts'
import { SPECIAL_RESOURCE } from '../map/types.ts'
import { canImprove, canLayRail, knows, scienceOf } from '../science/science.ts'
import type { LandChange } from '../map/development.ts'
import { inventName } from '../map/placeNames.ts'
import { landOf, yieldOf } from '../city/city.ts'
import { marchToward, routeTo, SPENT } from './movement.ts'
import { isSettlers } from './unit.ts'
import type { Build, Unit } from './unit.ts'

/** Turns it takes Settlers to lay a stretch of road. */
export const ROAD_TURNS = 2

/** One thing Settlers could build where they stand. */
export interface Work {
  readonly build: Build
  readonly name: string
  readonly turns: number
}

/** What a piece of work is called. Clearing is named for the land it is done on, if that is given. */
export function workName(build: Build, terrain = -1): string {
  if (build === 'road') return 'Road'
  if (build === 'rail') return 'Railroad'
  if (build === 'clear') return CLEAR[terrain]?.name ?? 'Clearing the land'
  if (build === 'plant') return PLANT[terrain]?.name ?? 'Planting a forest'
  return improvementDef(build).name
}

/** A piece of work as it reads after "finished" or "at work on": "the road", "clearing the land". */
export function workPhrase(build: Build): string {
  if (build === 'clear') return 'clearing the land'
  if (build === 'plant') return 'planting the forest'
  return `the ${workName(build).toLowerCase()}`
}

/** The turns a piece of work takes on a kind of land. */
export function workTurns(build: Build, terrain = -1): number {
  if (build === 'road') return ROAD_TURNS
  if (build === 'rail') return RAIL_TURNS
  if (build === 'clear') return CLEAR[terrain]?.turns ?? 0
  if (build === 'plant') return PLANT[terrain]?.turns ?? 0
  const def = improvementDef(build)
  return def.builtBy === 'city' ? (IMPROVE_TURNS[terrain] ?? IMPROVE_TURNS_USUAL) : def.turns
}

/** Can a nation's Settlers clear land, and plant forest? */
export function canClear(game: GameState, nation: number): boolean {
  return knows(game, nation, CLEAR_DISCOVERY)
}
export function canPlant(game: GameState, nation: number): boolean {
  return knows(game, nation, PLANT_DISCOVERY)
}

/**
 * What these Settlers could do on the hex they stand on: a road, if one
 * can start here; whichever improvements the land takes that their nation
 * has discovered, if it has none; and clearing the land or planting a
 * forest, where the land can be changed. Nothing for any other unit, and
 * nothing in a city.
 */
export function worksFor(ground: Ground, game: GameState, unit: Unit): Work[] {
  const { map, development, neighbors } = ground
  if (!isSettlers(unit) || development.cityAt[unit.hex] >= 0) return []
  const builds: Build[] = []
  if (canTakeRoad(map, development, neighbors, unit.hex)) builds.push('road')
  if (canLayRail(game, unit.owner) && canTakeRail(development, neighbors, unit.hex)) builds.push('rail')
  if (development.improvements[unit.hex] === Improvement.None) {
    for (const improvement of possibleImprovements(map, development, neighbors, unit.hex)) {
      if (canImprove(game, unit.owner, improvement)) builds.push(improvement)
    }
  }
  const terrain = map.terrain[unit.hex]
  if (CLEAR[terrain] && canClear(game, unit.owner)) builds.push('clear')
  if (PLANT[terrain] && canPlant(game, unit.owner)) builds.push('plant')
  return builds.map((build) => ({ build, name: workName(build, terrain), turns: workTurns(build, terrain) }))
}

/**
 * Set Settlers to build something where they stand. It uses up their
 * Movement for the turn. Returns null, and changes nothing, if they cannot.
 */
export function orderWork(ground: Ground, game: GameState, unitId: number, build: Build): GameState | null {
  const unit = unitById(game, unitId)
  if (!unit || unit.movesLeft < SPENT || !worksFor(ground, game, unit).some((work) => work.build === build)) return null
  const job = { build, left: workTurns(build, ground.map.terrain[unit.hex]) }
  return {
    ...game,
    units: game.units.map((other) => (other.id === unitId ? { ...other, movesLeft: 0, fortified: false, dugIn: false, job } : other)),
  }
}

/** The city Settlers put on auto would work for: the nearest one their nation holds, or -1 if it holds none. */
export function autoCityFor(ground: Ground, game: GameState, unit: Unit): number {
  let best = -1
  let nearest = Infinity
  for (const hex of game.cities[unit.owner] ?? []) {
    const far = gridDistance(ground.map, unit.hex, hex)
    if (far < nearest || (far === nearest && hex < best)) {
      nearest = far
      best = hex
    }
  }
  return best
}

/**
 * Put Settlers on auto for the nearest city their nation holds, or take
 * them off. Taken off, they drop the work auto gave them.
 */
export function setAutoSettlers(ground: Ground, game: GameState, unitId: number, auto: boolean): GameState {
  const unit = unitById(game, unitId)
  if (!unit || !isSettlers(unit) || unit.tends >= 0 === auto) return game
  const city = auto ? autoCityFor(ground, game, unit) : -1
  if (auto && city < 0) return game
  return {
    ...game,
    units: game.units.map((other) => (other.id === unitId ? { ...other, tends: city, job: auto ? other.job : null, fortified: auto ? false : other.fortified } : other)),
  }
}

/** Has a city's land a hex left that Settlers on auto would improve? */
export function landLeft(ground: Ground, game: GameState, nation: number, city: number): boolean {
  return landOf(ground, city).some((hex) => autoBuild(ground, game, nation, hex) !== null)
}

/**
 * The city Settlers on auto move on to when the one they tend is done or
 * lost: the nearest other city of their nation that they can walk to and
 * that has land left to improve, or -1 if there is none.
 */
export function nextAutoCity(ground: Ground, game: GameState, unit: Unit): number {
  const from = routeTo(ground, 'foot', unit.hex)
  let best = -1
  let nearest = Infinity
  for (const hex of game.cities[unit.owner] ?? []) {
    if (hex === unit.tends || from.at(hex) === Infinity || !landLeft(ground, game, unit.owner, hex)) continue
    const far = gridDistance(ground.map, unit.hex, hex)
    if (far < nearest || (far === nearest && hex < best)) {
      nearest = far
      best = hex
    }
  }
  return best
}

/** What Settlers finished at the start of a turn. */
export interface Finished {
  readonly unit: Unit
  readonly build: Build
}

/**
 * A turn of work for one nation's Settlers. Work that is done changes the
 * land: the new ground comes back with the game.
 */
export function workOn(
  ground: Ground,
  game: GameState,
  nation: number,
): { game: GameState; ground: Ground; finished: Finished[] } {
  const finished: Finished[] = []
  const changes: LandChange[] = []
  const units = game.units.map((unit) => {
    if (unit.owner !== nation || !unit.job) return unit
    if (unit.job.left > 1) return { ...unit, job: { ...unit.job, left: unit.job.left - 1 } }
    const { build } = unit.job
    const terrain = ground.map.terrain[unit.hex]
    if (build === 'road') changes.push({ kind: 'road', hex: unit.hex })
    else if (build === 'rail') changes.push({ kind: 'rail', hex: unit.hex })
    else if (build === 'clear' || build === 'plant') {
      const to = (build === 'clear' ? CLEAR : PLANT)[terrain]?.to
      if (to !== undefined) changes.push({ kind: 'terrain', hex: unit.hex, terrain: to })
    } else changes.push({ kind: 'improve', hex: unit.hex, improvement: build })
    finished.push({ unit, build })
    return { ...unit, job: null }
  })
  if (changes.length === 0 && units.every((unit, k) => unit === game.units[k])) return { game, ground, finished }
  let after = ground
  for (const change of changes) after = groundAfter(after, change)
  return { game: { ...game, units, changes: [...game.changes, ...changes] }, ground: after, finished }
}

/** Why these Settlers cannot found a city where they stand, in a few words, or '' if they can. */
export function foundBar(ground: Ground, unit: Unit): string {
  if (!isSettlers(unit)) return 'only Settlers found cities'
  if (unit.movesLeft < SPENT) return 'no Movement left'
  return cityBar(ground.map, ground.development, unit.hex)
}

/**
 * A name for a city a nation founds on a hex: in the nation's own style, by
 * the land around it, and not one already on the map.
 */
export function nameFor(ground: Ground, hex: number, nation = 0): string {
  const { map, development, neighbors } = ground
  let woods = false
  let coast = false
  for (let d = 0; d < 6; d++) {
    const other = neighbors[hex * 6 + d]
    if (other < 0) continue
    if (TERRAIN[map.terrain[other]].water) coast = true
    if (map.terrain[other] === Terrain.Forest) woods = true
  }
  const style = NAME_STYLES[Math.max(0, nation) % NAME_STYLES.length]
  const kind = { coast, river: map.rivers[hex] !== 0, high: map.terrain[hex] === Terrain.Hills, woods }
  const taken = new Set(development.cities.map((city) => city.name))
  const rng = new Rng(`${map.seed}/founded/${hex}/${development.cities.length}`)
  for (let attempt = 0; attempt < 60; attempt++) {
    const name = inventName(style, kind, rng)
    if (!taken.has(name)) return name
  }
  return `New town ${development.cities.length + 1}`
}

/** Does a hex have water beside it? A city there is a port. */
export function besideWater(ground: Ground, hex: number): boolean {
  for (let d = 0; d < 6; d++) {
    const other = ground.neighbors[hex * 6 + d]
    if (other >= 0 && terrainDef(ground.map.terrain[other]).water) return true
  }
  return false
}

/** A town as it is on the day it is founded. */
export function newTown(ground: Ground, hex: number): Town {
  return {
    hex,
    citizens: FOUNDING_CITIZENS,
    food: 0,
    shields: 0,
    build: null,
    buildings: BUILDINGS.map(() => 0),
    auto: true,
    worked: [],
    taxmen: 0,
    scientists: 0,
    port: besideWater(ground, hex),
    routes: [],
  }
}

/**
 * Found a city where the Settlers stand. They are used up, and a town of
 * one citizen appears that their nation holds. A nation's first city is its
 * capital, and its home from then on. The land changes, so the new ground
 * comes back with the game. Null, and nothing changes, if they cannot.
 */
export function foundCity(ground: Ground, game: GameState, unitId: number): { game: GameState; ground: Ground } | null {
  const unit = unitById(game, unitId)
  if (!unit || foundBar(ground, unit) !== '') return null
  const nation = unit.owner
  const first = (game.home[nation] ?? -1) < 0
  const change: LandChange = {
    kind: 'city',
    hex: unit.hex,
    name: nameFor(ground, unit.hex, nation),
    ...(first ? { capital: true } : {}),
    region: nation,
  }
  return {
    game: {
      ...game,
      units: game.units.filter((other) => other.id !== unitId),
      towns: [...game.towns, newTown(ground, unit.hex)],
      cities: game.cities.map((held, owner) => (owner === nation ? [...held, unit.hex] : held)),
      home: first ? game.home.map((hex, owner) => (owner === nation ? unit.hex : hex)) : game.home,
      changes: [...game.changes, change],
    },
    ground: groundAfter(ground, change),
  }
}

/**
 * What a nation's auto Settlers would do on a hex: a mine in hills and
 * mountains and farmland on open land, of those it has discovered (in a
 * desert farmland where there is water, or else a mine); then a road where
 * a road brings Trade; then jungle and wetland cleared to grassland, unless
 * the hex holds a special resource, which clearing would lose; and last a
 * railroad where it brings more of something: half again, rounded down, is
 * more only of what the hex gives 2 or more of. They leave forest alone.
 * Null for nothing.
 */
export function autoBuild(ground: Ground, game: GameState, nation: number, hex: number): Build | null {
  // The answer comes of the land and of what the nation knows, and every Settlers of a nation asks about the same hexes in a turn: it is kept for both as they are.
  const known = scienceOf(game, nation).known
  if (!builds || builds.development !== ground.development || builds.map !== ground.map || builds.neighbors !== ground.neighbors || builds.known !== known) {
    builds = { development: ground.development, map: ground.map, neighbors: ground.neighbors, known, of: new Map() }
  }
  const kept = builds.of.get(hex)
  if (kept !== undefined) return kept
  const build = autoBuildNow(ground, game, nation, hex)
  builds.of.set(hex, build)
  return build
}
let builds: { readonly development: Ground['development']; readonly map: Ground['map']; readonly neighbors: Int32Array; readonly known: readonly string[]; readonly of: Map<number, Build | null> } | null = null

function autoBuildNow(ground: Ground, game: GameState, nation: number, hex: number): Build | null {
  const { map, development, neighbors } = ground
  const terrain = map.terrain[hex]
  if (development.cityAt[hex] >= 0) return null
  if (development.improvements[hex] === Improvement.None) {
    const possible = possibleImprovements(map, development, neighbors, hex)
    const high = terrain === Terrain.Hills || terrain === Terrain.Mountain
    for (const improvement of high ? [Improvement.Mine, Improvement.Farmland] : [Improvement.Farmland, Improvement.Mine]) {
      if (possible.includes(improvement) && canImprove(game, nation, improvement)) return improvement
    }
  }
  if (ROAD_TRADE_LAND.includes(terrain) && canTakeRoad(map, development, neighbors, hex)) return 'road'
  // Land that gives next to nothing as it is. Gems and oil are worth more than the grassland they would become.
  if ((terrain === Terrain.Jungle || terrain === Terrain.Wetland) && (map.specials[hex] & SPECIAL_RESOURCE) === 0 && canClear(game, nation)) return 'clear'
  // A railroad where it brings more Food, Production or Trade, and first the road it runs on.
  const gives = yieldOf(ground, hex)
  if (canLayRail(game, nation) && (gives.food > 1 || gives.production > 1 || gives.trade > 1)) {
    if (canTakeRail(development, neighbors, hex)) return 'rail'
    const railNextDoor = [0, 1, 2, 3, 4, 5].some((d) => {
      const other = neighbors[hex * 6 + d]
      return other >= 0 && (development.rails[other] !== 0 || development.cityAt[other] >= 0)
    })
    if (railNextDoor && canTakeRoad(map, development, neighbors, hex)) return 'road'
  }
  return null
}

/**
 * One turn for Settlers on auto that are at no work. They start on the hex
 * they stand on if it is land of their city that could give more; otherwise
 * they walk toward the nearest such hex that no other Settlers are on. With
 * nothing left to improve they stay put. `cities` are the cities whose land
 * they look after: the one they tend, unless the caller names others.
 */
export function autoSettle(
  ground: Ground,
  game: GameState,
  unitId: number,
  cities?: readonly number[],
): GameState {
  const unit = unitById(game, unitId)
  if (!unit || !isSettlers(unit) || unit.job || unit.movesLeft < SPENT) return game
  const mine = new Set<number>()
  for (const hex of cities ?? (unit.tends >= 0 ? [unit.tends] : [])) for (const land of landOf(ground, hex)) mine.add(land)
  const wanted = (hex: number): boolean => mine.has(hex) && autoBuild(ground, game, unit.owner, hex) !== null
  if (wanted(unit.hex)) {
    return orderWork(ground, game, unitId, autoBuild(ground, game, unit.owner, unit.hex) as Build) ?? game
  }
  // With no hex left to improve there is nowhere to go, whoever stands where.
  let left = false
  for (const hex of mine) {
    if (wanted(hex)) {
      left = true
      break
    }
  }
  if (!left) return game
  const taken = new Set<number>()
  const closed = new Set<number>()
  for (const other of game.units) {
    if (other.id !== unitId && isSettlers(other)) taken.add(other.hex)
    if (other.owner !== unit.owner) closed.add(other.hex)
  }
  // Only the land of its cities is asked about, so the search need go no further than that (see `Spread`).
  const from = routeTo(ground, 'foot', unit.hex)
  let target = -1
  for (const hex of mine) {
    if (!wanted(hex) || taken.has(hex) || closed.has(hex) || from.at(hex) === Infinity) continue
    if (target < 0 || from.at(hex) < from.at(target) || (from.at(hex) === from.at(target) && hex < target)) target = hex
  }
  if (target < 0) return game
  const move = marchToward(ground, game, unit, target)
  if (!move) return game
  // Arrived with Movement to spare: start at once.
  const arrived = unitById(move.game, unitId)
  if (arrived && arrived.hex === target && arrived.movesLeft >= SPENT) {
    return orderWork(ground, move.game, unitId, autoBuild(ground, game, unit.owner, target) as Build) ?? move.game
  }
  return move.game
}
