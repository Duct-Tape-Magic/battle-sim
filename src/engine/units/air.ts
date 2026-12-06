/**
 * Aircraft (PLAN.md, section 0.6, stage C6).
 *
 * An aircraft does not move over the map. It is based in a city of its
 * nation or on an aircraft carrier, three to a base, and once a turn it
 * flies as far as its Movement, which is its range in hexes, to do one of
 * three things:
 *
 * - attack a hex where its nation sees an enemy (see battle.ts): win or
 *   lose it is back at its base, unless it is shot down;
 * - bomb a city of a nation it is at war with: the same fight against
 *   whatever defends the city best, and a win takes one citizen from the
 *   city and leaves the defender alone. A city bombed below one citizen is
 *   gone from the map, and its wonders with it;
 * - land at another base of its nation that has room.
 *
 * An aircraft in a city is defended like anything else there, and one on a
 * carrier goes down with it.
 */

import { nextUint32 } from '../core/rng.ts'
import { creditWin } from '../cabinet/cabinet.ts'
import { atWar, groundAfter, holderOf, roomToLand, townAt, unitById } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { afterWin, defenseOf, inRange } from './battle.ts'
import type { Odds } from './battle.ts'
import { SPENT } from './movement.ts'
import { isAircraft, isLandUnit } from './unit.ts'
import type { Unit } from './unit.ts'

/** Has this aircraft still its flight for the turn? */
export function canFly(unit: Unit): boolean {
  return isAircraft(unit) && unit.movesLeft >= SPENT
}

/** The bases an aircraft could land at now: cities and carriers of its nation in its range with room for it. */
export function basesFor(ground: Ground, game: GameState, unit: Unit): number[] {
  if (!canFly(unit)) return []
  const list: number[] = []
  const add = (hex: number): void => {
    if (!list.includes(hex) && inRange(ground, unit, hex) && roomToLand(game, unit.owner, hex) > 0) list.push(hex)
  }
  for (const hex of game.cities[unit.owner] ?? []) add(hex)
  for (const other of game.units) if (other.owner === unit.owner) add(other.hex)
  return list
}

/** Land an aircraft at another base. It has flown for the turn. Null, and nothing changes, if it cannot. */
export function flyTo(ground: Ground, game: GameState, unitId: number, hex: number): GameState | null {
  const unit = unitById(game, unitId)
  if (!unit || !basesFor(ground, game, unit).includes(hex)) return null
  return { ...game, units: game.units.map((other) => (other.id === unitId ? { ...other, hex, movesLeft: 0 } : other)) }
}

/** The cities an aircraft could bomb now: those of a nation its own is at war with, in its range, that its nation has seen. */
export function bombTargets(ground: Ground, game: GameState, unit: Unit): number[] {
  if (!canFly(unit)) return []
  const list: number[] = []
  game.cities.forEach((held, nation) => {
    if (nation === unit.owner || !atWar(game, unit.owner, nation)) return
    for (const hex of held) {
      if (inRange(ground, unit, hex) && game.explored[unit.owner]?.[hex] === 1) list.push(hex)
    }
  })
  return list
}

/** What happened when an aircraft bombed a city. */
export interface BombReport {
  readonly unit: Unit
  /** The city's hex. */
  readonly city: number
  /** The fight with whatever defended the city best, or null for a city nothing defended. */
  readonly odds: Odds | null
  readonly roll: number
  /** The bombs fell on the city: it lost a citizen. Otherwise the aircraft was shot down. */
  readonly won: boolean
  /** The city had one citizen, and is gone from the map. */
  readonly razed: boolean
  /** The units lost: the aircraft, or what stood in a city that is gone and cannot stand on bare land. */
  readonly destroyed: readonly Unit[]
}

export interface Bombing {
  readonly game: GameState
  /** The land as it is after: changed only when the city is gone. */
  readonly ground: Ground
  readonly report: BombReport
}

/**
 * The city on a hex is gone from the map. Its nation holds it no more, the
 * trade routes that ran to it end, and the ships and aircraft that stood in
 * it are lost. A nation that loses its last city this way is finished.
 */
export function razeCity(ground: Ground, game: GameState, hex: number): { game: GameState; ground: Ground; lost: Unit[] } {
  const loser = holderOf(game, hex)
  const cities = game.cities.map((held) => held.filter((other) => other !== hex))
  const finished = loser >= 0 && cities[loser].length === 0
  const lost = game.units.filter((unit) => (unit.hex === hex && !isLandUnit(unit)) || (finished && unit.owner === loser))
  const gone = new Set(lost.map((unit) => unit.id))
  const change = { kind: 'raze', hex } as const
  return {
    game: {
      ...game,
      cities,
      towns: game.towns
        .filter((town) => town.hex !== hex)
        .map((town) => (town.routes.includes(hex) ? { ...town, routes: town.routes.filter((other) => other !== hex) } : town)),
      units: game.units.filter((unit) => !gone.has(unit.id)),
      talks: finished ? game.talks.filter((talk) => talk.from !== loser) : game.talks,
      changes: [...game.changes, change],
    },
    ground: groundAfter(ground, change),
    lost,
  }
}

/** Bomb a city. Null, and nothing changes, if the aircraft cannot. */
export function bombCity(ground: Ground, game: GameState, unitId: number, hex: number): Bombing | null {
  const unit = unitById(game, unitId)
  const town = townAt(game, hex)
  if (!unit || !town || !bombTargets(ground, game, unit).includes(hex)) return null
  const odds = defenseOf(ground, game, unit, hex)
  const rng = { ...game.rng }
  const roll = nextUint32(rng) / 4294967296
  const won = odds === null || roll < odds.chance
  if (!won) {
    const after: GameState = {
      ...game,
      rng,
      units: game.units.filter((other) => other.id !== unitId).map((other) => (other.id === odds.defender.id ? afterWin(other) : other)),
    }
    return {
      game: creditWin(after, odds.defender.owner),
      ground,
      report: { unit, city: hex, odds, roll, won, razed: false, destroyed: [unit] },
    }
  }
  const flown = game.units.map((other) => (other.id === unitId ? { ...afterWin(other), movesLeft: 0 } : other))
  let after: GameState = creditWin({ ...game, rng, units: flown }, unit.owner)
  if (town.citizens > 1) {
    after = { ...after, towns: after.towns.map((other) => (other.hex === hex ? { ...other, citizens: other.citizens - 1 } : other)) }
    return { game: after, ground, report: { unit, city: hex, odds, roll, won, razed: false, destroyed: [] } }
  }
  const razed = razeCity(ground, after, hex)
  return { game: razed.game, ground: razed.ground, report: { unit, city: hex, odds, roll, won, razed: true, destroyed: razed.lost } }
}
