/**
 * The computer's answer to a city that cannot pay for its units: a unit
 * costs the city that built it 1 Production a turn, and a city that cannot
 * pay loses one (PLAN.md, decision 168). Before its turn ends, a unit whose
 * home is short and that stands in another of its nation's cities with
 * Production to spare makes that city its home, the newest first, as a
 * player would with the Home order.
 */

import { UNIT_SUPPORT } from '../../data/economy.ts'
import { rehome } from '../city/build.ts'
import { outputOf, supportedBy, townsOf } from '../city/city.ts'
import { townAt } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'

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
