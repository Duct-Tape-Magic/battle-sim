/**
 * Huts (PLAN.md, decision 185): a few stand about the world when a game
 * begins, about five on a standard world. The first land unit of any nation
 * to walk onto one finds, by equal chances, one of three things, and the
 * hut is gone:
 *
 * - an advanced tribe, which joins the nation as a new city on that hex;
 * - money;
 * - a discovery the nation could have worked toward.
 *
 * Nothing bad is ever in a hut. If what was drawn cannot be (a city stands
 * on the hex already, or the nation has nothing left to discover), the hut
 * holds money.
 */

import { nextUint32, Rng } from '../core/rng.ts'
import { settle } from '../city/found.ts'
import type { GameState, Ground } from '../game/game.ts'
import { gridDistance } from '../hex/grid.ts'
import { canFound } from '../map/development.ts'
import { learn, openDiscoveries } from '../science/science.ts'

/** How many huts a standard world of 84 x 60 hexes has; other worlds have them by their size. */
export const HUTS_STANDARD = 5
const STANDARD_HEXES = 84 * 60
/** The money in a hut. */
export const HUT_MONEY = 50
/** No hut stands nearer than this to where a nation starts. */
export const HUT_START_GAP = 6
/** Huts are put as far apart as this if the land allows, and nearer only when it does not. */
const HUT_GAPS = [24, 16, 10, 6, 3]

/** What a nation found in a hut. */
export interface HutFind {
  readonly hex: number
  readonly nation: number
  /** The turn it was opened on. */
  readonly turn: number
  readonly kind: 'tribe' | 'money' | 'discovery'
  /** The money, for money. */
  readonly money: number
  /** The key of the discovery, for a discovery. */
  readonly key: string | null
  /** The name of the new city, for a tribe. */
  readonly city: string | null
}

/** How many huts a world of this many hexes has. */
export function hutCount(hexes: number): number {
  return Math.max(1, Math.round((HUTS_STANDARD * hexes) / STANDARD_HEXES))
}

/**
 * Where the huts of a new game stand: land a city could stand on, away from
 * every nation's start and spread over the world, drawn by lot, the same
 * for the same world and the same starts.
 */
export function placeHuts(ground: Ground, starts: readonly number[]): number[] {
  const { map, development } = ground
  const n = map.width * map.height
  const places: number[] = []
  for (let hex = 0; hex < n; hex++) {
    if (!canFound(map, development, hex)) continue
    if (starts.some((start) => gridDistance(map, hex, start) < HUT_START_GAP)) continue
    places.push(hex)
  }
  const lot = new Rng(`${map.seed}/huts`)
  for (let k = places.length - 1; k > 0; k--) {
    const other = lot.int(k + 1)
    const kept = places[k]
    places[k] = places[other]
    places[other] = kept
  }
  const count = hutCount(n)
  const huts: number[] = []
  for (const gap of HUT_GAPS) {
    for (const hex of places) {
      if (huts.length >= count) return huts
      if (huts.every((other) => gridDistance(map, hex, other) >= gap)) huts.push(hex)
    }
  }
  return huts
}

/** Is there a hut on the hex? */
export function hutAt(game: GameState, hex: number): boolean {
  return game.huts !== undefined && game.huts.includes(hex)
}

/**
 * A nation's land unit has walked onto a hex. If a hut stands there the
 * nation has what is in it, and the hut is gone; the land changes when a
 * tribe's city appears, so the ground comes back with the game. Nothing
 * changes where there is no hut.
 */
export function openHut(ground: Ground, game: GameState, nation: number, hex: number): { game: GameState; ground: Ground } {
  if (!hutAt(game, hex)) return { game, ground }
  const rng = { ...game.rng }
  const roll = nextUint32(rng) % 3
  const left = (game.huts ?? []).filter((other) => other !== hex)
  const base = { hex, nation, turn: game.turn, money: 0, key: null, city: null }
  const note = (after: GameState, find: HutFind): GameState => ({ ...after, rng, huts: left, opened: [...(game.opened ?? []), find] })

  if (roll === 0 && canFound(ground.map, ground.development, hex)) {
    const settled = settle(ground, game, nation, hex)
    const name = settled.ground.development.cities[settled.ground.development.cityAt[hex]]?.name ?? null
    return { game: note(settled.game, { ...base, kind: 'tribe', city: name }), ground: settled.ground }
  }
  if (roll === 1) {
    const open = openDiscoveries(game, nation)
    if (open.length > 0) {
      const key = open[nextUint32(rng) % open.length].key
      return { game: note(learn(game, nation, key), { ...base, kind: 'discovery', key }), ground }
    }
  }
  const paid: GameState = { ...game, treasury: game.treasury.map((money, owner) => (owner === nation ? money + HUT_MONEY : money)) }
  return { game: note(paid, { ...base, kind: 'money', money: HUT_MONEY }), ground }
}
