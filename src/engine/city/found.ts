/**
 * The founding of a city: its name, the town as it is on its first day, and
 * the change to the land and the game. Settlers found cities this way
 * (units/settlers.ts), and so does the tribe of a hut (units/huts.ts).
 */

import { BUILDINGS } from '../../data/buildings.ts'
import { FOUNDING_CITIZENS } from '../../data/economy.ts'
import { NAME_STYLES } from '../../data/placeNames.ts'
import { Terrain, TERRAIN, terrainDef } from '../../data/terrain.ts'
import { Rng } from '../core/rng.ts'
import { groundAfter } from '../game/game.ts'
import { exploreCities } from '../game/sight.ts'
import type { GameState, Ground, Town } from '../game/game.ts'
import type { LandChange } from '../map/development.ts'
import { inventName } from '../map/placeNames.ts'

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
 * A nation has a new city on a hex: a town of one citizen that it holds. A
 * nation's first city is its capital, and its home from then on. The land
 * changes, so the new ground comes back with the game. Whether a city may
 * stand there is for the caller to have asked (`cityBar`).
 */
export function settle(ground: Ground, game: GameState, nation: number, hex: number): { game: GameState; ground: Ground } {
  const first = (game.home[nation] ?? -1) < 0
  const change: LandChange = {
    kind: 'city',
    hex,
    name: nameFor(ground, hex, nation),
    ...(first ? { capital: true } : {}),
    region: nation,
  }
  const founded: GameState = {
    ...game,
    towns: [...game.towns, newTown(ground, hex)],
    cities: game.cities.map((held, owner) => (owner === nation ? [...held, hex] : held)),
    home: first ? game.home.map((at, owner) => (owner === nation ? hex : at)) : game.home,
    changes: [...game.changes, change],
  }
  // The new city sees the land round it at once.
  return { game: exploreCities(ground, founded, nation), ground: groundAfter(ground, change) }
}
