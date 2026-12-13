/**
 * The computer's answer to a city that cannot pay for its units: a unit
 * costs the city that built it 1 Production a turn, and a city that cannot
 * pay loses one (PLAN.md, decision 168). Before its turn ends, a unit whose
 * home is short and that stands in another of its nation's cities with
 * Production to spare makes that city its home, the newest first, as a
 * player would with the Home order.
 */

import { UNIT_SUPPORT } from '../../data/economy.ts'
import { disband, rehome } from '../city/build.ts'
import { outputOf, supportedBy, townsOf } from '../city/city.ts'
import { townAt } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { isSettlers, numbersOf } from '../units/unit.ts'

/**
 * A city that cannot pay for its units loses the newest, and the newest is often the Settlers it has just sent out: a citizen and
 * their city lost for a soldier's keep. Where that would happen, the city lets go of soldiers instead, the weakest first and never
 * one that stands in it, until it can pay or has none to let go (13 December 2026; for the rivals whose table feeds its Settlers).
 */
export function keepSettlers(ground: Ground, start: GameState, nation: number): GameState {
  let game = start
  for (const hex of townsOf(game, nation).map((town) => town.hex)) {
    for (;;) {
      const town = townAt(game, hex)
      if (!town || outputOf(ground, game, town).unpaid <= 0) break
      const kept = supportedBy(game, hex, nation)
      if (kept.length === 0 || !isSettlers(kept[kept.length - 1])) break
      const strength = (id: number): number => {
        const unit = kept.find((one) => one.id === id)
        const numbers = unit ? numbersOf(unit) : null
        return numbers ? numbers.attack + numbers.defense : 0
      }
      const spare = kept.filter((unit) => !isSettlers(unit) && unit.hex !== hex).sort((a, b) => strength(a.id) - strength(b.id) || a.id - b.id)[0]
      if (!spare) break
      const after = disband(game, nation, spare.id)
      if (after === game) break
      game = after
    }
  }
  return game
}

export function rehomeUnpaid(ground: Ground, start: GameState, nation: number): GameState {
  let game = start
  for (const town of townsOf(game, nation)) {
    let short = outputOf(ground, game, town).unpaid
    if (short <= 0) continue
    for (const unit of supportedBy(game, town.hex, nation).reverse()) {
      if (short <= 0) break
      if (unit.hex === town.hex) continue
      const there = townAt(game, unit.hex)
      // Only to a city that would still make something once it pays for the unit.
      if (!there || outputOf(ground, game, there).production <= UNIT_SUPPORT) continue
      const moved = rehome(game, unit.id)
      if (!moved) continue
      game = moved
      short -= UNIT_SUPPORT
    }
  }
  return game
}
