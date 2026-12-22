/**
 * Natural disasters (data/disasters.ts), the same for every nation.
 *
 * - At the start of its turn a nation is struck one time in
 *   `DISASTER_TURNS`. One of the disasters that could strike it is drawn,
 *   and then one of the cities it could strike.
 * - Each strikes only where it belongs: a flood a city on a river, an
 *   earthquake one on hills or beside hills or a mountain, pirates one on
 *   the coast. And only a city with something to lose to it.
 * - A famine and a flood empty the store of Food and take a citizen, a
 *   plague takes a quarter of the citizens, a fire and an earthquake a
 *   building or one part of a Fortress, and pirates the stored Production
 *   and some of the nation's money. Never the last citizen, never a wonder,
 *   and never a building another one there needs.
 * - A city with the building that stops a disaster, or whose nation holds
 *   the wonder that stands for it, loses nothing.
 *
 * The chance is drawn from the game's random numbers without moving them
 * on, so that a disaster does not change the fights that follow.
 */

import { Building, BUILDINGS, buildingDef } from '../../data/buildings.ts'
import { DISASTER_TURNS, DISASTERS, PIRATES_MONEY, PLAGUE_PERCENT } from '../../data/disasters.ts'
import type { DisasterDef, DisasterKind } from '../../data/disasters.ts'
import { FOUNDING_CITIZENS } from '../../data/economy.ts'
import { Terrain } from '../../data/terrain.ts'
import { WONDERS } from '../../data/wonders.ts'
import { Rng } from '../core/rng.ts'
import { withTown } from '../game/game.ts'
import type { GameState, Ground, Town } from '../game/game.ts'
import { forEachWithin } from '../hex/regions.ts'
import { has, townsOf } from './city.ts'
import { wonderSum } from './wonders.ts'

export interface DisasterEvent {
  readonly kind: 'disaster'
  readonly disaster: DisasterKind
  readonly hex: number
  /** The name of the building or wonder that kept it from the city, or '' when it struck. */
  readonly stopped: string
  /** What the city lost, and what its nation did. `building` is -1 for none. */
  readonly citizens: number
  readonly food: number
  readonly building: number
  readonly production: number
  readonly money: number
}

/** The buildings of a city a disaster may take: those no other building there needs, nor the one in work. */
function losable(town: Town): number[] {
  const needed = (id: number): boolean =>
    BUILDINGS.some((other) => other.needs === id && has(town, other.id)) || (town.build?.kind === 'building' && buildingDef(town.build.building).needs === id)
  return BUILDINGS.filter((one) => has(town, one.id) && !needed(one.id)).map((one) => one.id)
}

/** Does the city stand on hills, or beside hills or a mountain? */
function onHighGround(ground: Ground, hex: number): boolean {
  let high = false
  forEachWithin(ground.neighbors, hex, 1, (other) => {
    const land = ground.map.terrain[other]
    if (land === Terrain.Hills || land === Terrain.Mountain) high = true
  })
  return high || ground.map.terrain[hex] === Terrain.Hills
}

/** Could this disaster strike the city: does it belong there, and has the city something to lose to it? */
export function couldStrike(ground: Ground, game: GameState, nation: number, town: Town, kind: DisasterKind): boolean {
  switch (kind) {
    case 'famine':
      return town.food > 0 || town.citizens > FOUNDING_CITIZENS
    case 'plague':
      return town.citizens > FOUNDING_CITIZENS
    case 'fire':
      return losable(town).length > 0
    case 'flood':
      return ground.map.rivers[town.hex] !== 0 && (town.food > 0 || town.citizens > FOUNDING_CITIZENS)
    case 'earthquake':
      return losable(town).length > 0 && onHighGround(ground, town.hex)
    case 'pirates':
      return town.port && (town.shields > 0 || (game.treasury[nation] ?? 0) > 0)
  }
}

/** What keeps a disaster from a city: the name of its building, or of the wonder that stands for one, or '' for nothing. */
function stopper(game: GameState, nation: number, town: Town, def: DisasterDef): string {
  if (def.stoppedBy === null) return ''
  if (has(town, def.stoppedBy)) return buildingDef(def.stoppedBy).name
  const effect = def.stoppedBy === Building.Granary ? 'granary' : def.stoppedBy === Building.Barracks ? 'barracks' : null
  if (effect === null || wonderSum(game, nation, town.hex, effect) <= 0) return ''
  return WONDERS.find((one) => one.effect === effect)?.name ?? ''
}

/** Strike a city with a disaster. `pick` chooses one of so many, for the building lost. */
export function strike(game: GameState, nation: number, town: Town, def: DisasterDef, pick: (count: number) => number): { game: GameState; event: DisasterEvent } {
  const none: DisasterEvent = { kind: 'disaster', disaster: def.kind, hex: town.hex, stopped: '', citizens: 0, food: 0, building: -1, production: 0, money: 0 }
  const stopped = stopper(game, nation, town, def)
  if (stopped !== '') return { game, event: { ...none, stopped } }
  const spare = Math.max(0, town.citizens - FOUNDING_CITIZENS)
  const without = (citizens: number): Town => ({ ...town, citizens: town.citizens - citizens, worked: town.worked.slice(0, town.citizens - citizens) })
  switch (def.kind) {
    case 'famine':
    case 'flood': {
      const citizens = Math.min(spare, 1)
      return { game: withTown(game, { ...without(citizens), food: 0 }), event: { ...none, citizens, food: town.food } }
    }
    case 'plague': {
      const citizens = Math.min(spare, Math.max(1, Math.floor((town.citizens * PLAGUE_PERCENT) / 100)))
      return { game: withTown(game, without(citizens)), event: { ...none, citizens } }
    }
    case 'fire':
    case 'earthquake': {
      const open = losable(town)
      if (open.length === 0) return { game, event: none }
      const building = open[pick(open.length)]
      const buildings = town.buildings.map((had, id) => (id === building ? Math.max(0, had - 1) : had))
      return { game: withTown(game, { ...town, buildings }), event: { ...none, building } }
    }
    case 'pirates': {
      const money = Math.min(Math.max(0, game.treasury[nation] ?? 0), town.citizens * PIRATES_MONEY)
      const paid = { ...game, treasury: game.treasury.map((had, owner) => (owner === nation ? had - money : had)) }
      return { game: withTown(paid, { ...town, shields: 0 }), event: { ...none, production: town.shields, money } }
    }
  }
}

/** The disaster of a nation's turn, if there is one. */
export function runDisaster(ground: Ground, game: GameState, nation: number): { game: GameState; event: DisasterEvent | null } {
  const { a, b, c, d } = game.rng
  const rng = new Rng(`${ground.map.seed}/disaster/${game.turn}/${nation}/${a}/${b}/${c}/${d}`)
  if (rng.int(DISASTER_TURNS) !== 0) return { game, event: null }
  const towns = townsOf(game, nation)
  const open = DISASTERS.map((def) => ({ def, towns: towns.filter((town) => couldStrike(ground, game, nation, town, def.kind)) })).filter((one) => one.towns.length > 0)
  if (open.length === 0) return { game, event: null }
  const { def, towns: at } = open[rng.int(open.length)]
  return strike(game, nation, at[rng.int(at.length)], def, (count) => rng.int(count))
}
