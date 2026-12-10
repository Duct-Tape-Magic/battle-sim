/**
 * How a rival flies an aircraft over the map (PLAN.md, decision 176): what
 * it could strike this turn and still be back at a base in time, and the
 * way home. What it dares is each rival's own; this only says what is open.
 */

import { atWar, roomToLand } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { seesHex, seesUnit } from '../game/sight.ts'
import type { Sight } from '../game/sight.ts'
import { gridDistance } from '../hex/grid.ts'
import { baseDistance, basesOf, canFly, getsHome } from '../units/air.ts'
import { ATTACK_COST, defenseOf } from '../units/battle.ts'
import { reachBriefly } from '../units/movement.ts'
import { attacksLeft, isAloft, isFighter } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'

/** One thing an aircraft could do this turn. */
export interface Strike {
  /** The hex it would attack, or the city it would bomb. */
  readonly target: number
  /** The hex it would do it from: where it is, or one beside the target that it can fly to this turn. */
  readonly from: number
  /** A bombing run on the city, and not an attack on what stands there. */
  readonly bombs: boolean
  /** Its chance, as far as its side knows. */
  readonly chance: number
  /** The nation it would strike. */
  readonly owner: number
}

/**
 * Everything an aircraft could strike this turn: the enemy units its side
 * sees, for a fighter the enemy aircraft in the air too, and for a bomber
 * the enemy cities its side has seen. Only from a hex beside the target
 * that it can fly to with a point of Movement left for the attack, and from
 * which it would still be back at a base in the turns it has. Of a city it
 * cannot see into it does not know the odds: it takes them for `blind`.
 */
export function strikesFor(ground: Ground, game: GameState, unit: Unit, sight: Sight, blind: number): Strike[] {
  if (!canFly(unit) || attacksLeft(unit) <= 0 || unit.movesLeft < ATTACK_COST) return []
  const nation = unit.owner
  const reach = reachBriefly(ground, game, unit, { explored: game.explored[nation], sight })
  const bases = basesOf(game, nation)
  const span = Math.floor(unit.movesLeft)
  /** The hex beside a target to strike it from: the one it reaches with the most Movement left, of those it gets home from. -1 for none. */
  const standFor = (target: number): number => {
    let best = -1
    let most = -1
    for (let d = 0; d < 6; d++) {
      const beside = ground.neighbors[target * 6 + d]
      if (beside < 0) continue
      const left = beside === unit.hex ? unit.movesLeft : reach.canStop[beside] === 1 ? reach.left[beside] : -1
      if (left < ATTACK_COST || left <= most) continue
      if (!getsHome(ground, game, unit, beside, left - ATTACK_COST, bases)) continue
      best = beside
      most = left
    }
    return best
  }
  const list: Strike[] = []
  const looked = new Set<number>()
  const fighter = isFighter(unit)
  for (const other of game.units) {
    if (other.owner === nation || looked.has(other.hex) || !atWar(game, nation, other.owner)) continue
    if (isAloft(other) && !fighter) continue
    if (gridDistance(ground.map, unit.hex, other.hex) > span || !seesUnit(ground, sight, other)) continue
    looked.add(other.hex)
    const from = standFor(other.hex)
    if (from < 0) continue
    const odds = defenseOf(ground, game, unit, other.hex)
    if (odds) list.push({ target: other.hex, from, bombs: false, chance: odds.chance, owner: odds.defender.owner })
  }
  if (!fighter) {
    game.cities.forEach((held, owner) => {
      if (owner === nation || !atWar(game, nation, owner)) return
      for (const hex of held) {
        if (game.explored[nation]?.[hex] !== 1 || gridDistance(ground.map, unit.hex, hex) > span) continue
        const from = standFor(hex)
        if (from < 0) continue
        const chance = seesHex(ground, sight, hex) ? (defenseOf(ground, game, unit, hex)?.chance ?? 1) : blind
        list.push({ target: hex, from, bombs: true, chance, owner })
      }
    })
  }
  return list
}

/**
 * Where an aircraft in the air should fly now to be back at a base: the
 * base it reaches this turn with the most Movement left, or with none in
 * reach the hex nearest one. -1 if it is at a base, or can get no nearer.
 */
export function wayHome(ground: Ground, game: GameState, unit: Unit, sight: Sight): number {
  if (!isAloft(unit) || !canFly(unit)) return -1
  const nation = unit.owner
  const reach = reachBriefly(ground, game, unit, { explored: game.explored[nation], sight })
  const bases = basesOf(game, nation)
  let best = -1
  let least = baseDistance(ground, game, nation, unit.hex, bases)
  let most = -1
  for (const hex of reach.stops) {
    const far = baseDistance(ground, game, nation, hex, bases)
    // A base that is full by now is no base.
    if (far === 0 && roomToLand(game, nation, hex) <= 0) continue
    if (far > least) continue
    // No nearer than where it is, or no better than the best so far.
    if (far === least && (best < 0 || reach.left[hex] <= most)) continue
    best = hex
    least = far
    most = reach.left[hex]
  }
  return best
}
