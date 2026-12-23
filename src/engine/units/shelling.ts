/**
 * Ships that fire on a city with nobody in it (PLAN.md, decision 213).
 *
 * A ship that can attack fires on an enemy city beside it, or as far off as
 * it shells the land (the destroyer). With units in the city it is a fight
 * like any other (battle.ts). With none, every shot kills one of its
 * citizens, for one point of Movement, and never the last: a ship does not
 * wipe a city off the map. It is no fight: nobody wins or loses anything by
 * it, and no dice are thrown.
 *
 * Forest and jungle hide who is in a city from a ship that is not beside
 * it. It may fire all the same, and finds out who is there by it.
 */

import { atWar, loseCitizen, townAt, unitById, unitsByHex } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { seesHex, sightOf } from '../game/sight.ts'
import { watched } from '../game/watch.ts'
import { gridDistance } from '../hex/grid.ts'
import type { BombReport } from './air.ts'
import { ATTACK_COST } from './battle.ts'
import { SPENT } from './movement.ts'
import { isShip, numbersOf, shellRange } from './unit.ts'
import type { Unit } from './unit.ts'

/**
 * The enemy cities with nobody in them that this ship may fire on now,
 * beside those `targetsOf` gives. One down to its last citizen is among
 * them only while trees hide that: there the shot does nothing.
 */
export function shellTargets(ground: Ground, game: GameState, unit: Unit): number[] {
  if (!isShip(unit) || unit.movesLeft < SPENT || numbersOf(unit).attack <= 0) return []
  const range = Math.max(1, shellRange(unit))
  const list: number[] = []
  game.cities.forEach((held, nation) => {
    if (nation === unit.owner || !atWar(game, unit.owner, nation)) return
    for (const hex of held) {
      if (gridDistance(ground.map, unit.hex, hex) > range || unitsByHex(game.units).has(hex)) continue
      if ((townAt(game, hex)?.citizens ?? 0) > 1 || !seesHex(ground, sightOf(ground, game, unit.owner), hex)) list.push(hex)
    }
  })
  return list.sort((a, b) => a - b)
}

export interface Shelling {
  readonly game: GameState
  /** As a bombing run is told: `won` says whether a citizen was killed. */
  readonly report: BombReport
}

/** Fire on a city with nobody in it. Null, and nothing changes, if the ship cannot. */
export function shellCity(ground: Ground, game: GameState, unitId: number, hex: number): Shelling | null {
  return watched(
    ground,
    game,
    () => {
      const unit = unitById(game, unitId)
      if (!unit || !shellTargets(ground, game, unit).includes(hex)) return null
      const left = unit.movesLeft - ATTACK_COST
      const fired: Unit = { ...unit, movesLeft: left < SPENT ? 0 : left, fortified: false, dugIn: false }
      const won = (townAt(game, hex)?.citizens ?? 0) > 1
      const after = loseCitizen({ ...game, units: game.units.map((other) => (other.id === unitId ? fired : other)) }, hex)
      return { game: after, report: { unit, city: hex, odds: null, roll: 0, won, razed: false, destroyed: [], refuel: 0 } }
    },
    () => ({ kind: 'attack', unit: unitId, hex }),
  )
}
