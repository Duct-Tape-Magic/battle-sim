/**
 * Fights.
 *
 * A fight is one roll, as in Civilization: the attacker wins with a chance
 * of Attack ÷ (Attack + Defense), and the loser is destroyed. Nobody is
 * worn down and nobody retreats.
 *
 * - A unit attacks a neighboring hex held by another nation. It needs some
 *   Movement left, and the attack costs it one point. Win or lose, it stays
 *   where it is.
 * - The defender is the unit on that hex with the best Defense. Its Defense
 *   is raised by the land it stands on, by a fort, by being dug in, and by a
 *   river between it and the attacker. The bonuses are added together.
 * - If the defender is destroyed, every unit on its hex is destroyed with
 *   it, unless the hex is a city or a fort, where only the defender is lost.
 * - The winner counts the fight. Every second fight won, a unit is promoted
 *   one level of training, up to Elite.
 */

import { Building, FORTRESS_PERCENT } from '../../data/buildings.ts'
import { WINS_PER_PROMOTION } from '../../data/economy.ts'
import { Improvement, improvementDef } from '../../data/improvements.ts'
import { Training } from '../../data/soldiers.ts'
import { Route } from '../../data/routes.ts'
import { DUG_IN_PERCENT, RIVER_DEFENSE_PERCENT, terrainDef } from '../../data/terrain.ts'
import { nextUint32 } from '../core/rng.ts'
import { townAt, unitById, unitsAt } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { routeAt } from '../map/development.ts'
import { hasRiver } from '../map/types.ts'
import { SPENT } from './movement.ts'
import { numbersOf } from './unit.ts'
import type { Unit } from './unit.ts'

/** The Movement an attack costs. */
export const ATTACK_COST = 1

/** One thing that raises the defender's Defense: "Hills", 50. */
export interface Bonus {
  readonly label: string
  readonly percent: number
}

/** How a fight between two units stands before the roll. */
export interface Odds {
  readonly attacker: Unit
  readonly defender: Unit
  /** The attacker's Attack. */
  readonly attack: number
  /** The defender's Defense before the bonuses. */
  readonly baseDefense: number
  readonly bonuses: readonly Bonus[]
  /** The defender's Defense with the bonuses. */
  readonly defense: number
  /** The attacker's chance to win, from 0 to 1. */
  readonly chance: number
}

/** The direction from a hex to a neighbor, or -1 if they are not neighbors. */
function directionTo(ground: Ground, from: number, to: number): number {
  for (let d = 0; d < 6; d++) if (ground.neighbors[from * 6 + d] === to) return d
  return -1
}

/** Does only the defender fall here, and not the whole stack? True in a city or a fort. */
export function shelters(ground: Ground, hex: number): boolean {
  const { development } = ground
  return development.cityAt[hex] >= 0 || development.improvements[hex] === Improvement.Fort
}

/** What raises the Defense of a unit attacked from a neighboring hex. */
function bonusesFor(ground: Ground, attacker: Unit, defender: Unit, game?: GameState): Bonus[] {
  const { map, development } = ground
  const hex = defender.hex
  const bonuses: Bonus[] = []
  const land = terrainDef(map.terrain[hex])
  if (land.defensePercent !== 0) bonuses.push({ label: land.name, percent: land.defensePercent })
  const built = improvementDef(development.improvements[hex])
  if (built.defensePercent !== 0) bonuses.push({ label: built.name, percent: built.defensePercent })
  const fortress = (game && development.cityAt[hex] >= 0 ? townAt(game, hex)?.buildings[Building.Fortress] : 0) ?? 0
  if (fortress > 0) bonuses.push({ label: 'Fortress', percent: fortress * FORTRESS_PERCENT })
  if (defender.dugIn) bonuses.push({ label: 'Dug in', percent: DUG_IN_PERCENT })
  const direction = directionTo(ground, attacker.hex, hex)
  // A road or railroad across the river is a bridge, and takes the river out of it.
  if (
    direction >= 0 &&
    hasRiver(map, attacker.hex, direction) &&
    routeAt(development, attacker.hex, direction) === Route.None
  ) {
    bonuses.push({ label: 'Across a river', percent: RIVER_DEFENSE_PERCENT })
  }
  return bonuses
}

/** How a fight between these two units would stand. With the game, a city's Fortress counts for its defender. */
export function oddsBetween(ground: Ground, attacker: Unit, defender: Unit, game?: GameState): Odds {
  const attack = numbersOf(attacker).attack
  const baseDefense = numbersOf(defender).defense
  const bonuses = bonusesFor(ground, attacker, defender, game)
  const percent = bonuses.reduce((sum, bonus) => sum + bonus.percent, 0)
  const defense = (baseDefense * (100 + percent)) / 100
  const chance = attack + defense > 0 ? attack / (attack + defense) : 0
  return { attacker, defender, attack, baseDefense, bonuses, defense, chance }
}

/** May this unit attack that hex now? */
export function canAttack(ground: Ground, game: GameState, unit: Unit, hex: number): boolean {
  if (unit.movesLeft < SPENT || numbersOf(unit).attack <= 0) return false
  if (directionTo(ground, unit.hex, hex) < 0) return false
  return game.units.some((other) => other.hex === hex && other.owner !== unit.owner)
}

/** The neighboring hexes this unit may attack now. */
export function targetsOf(ground: Ground, game: GameState, unit: Unit): number[] {
  const list: number[] = []
  for (let d = 0; d < 6; d++) {
    const hex = ground.neighbors[unit.hex * 6 + d]
    if (hex >= 0 && !list.includes(hex) && canAttack(ground, game, unit, hex)) list.push(hex)
  }
  return list
}

/**
 * The fight this unit would have on attacking that hex: against the unit
 * there with the best Defense (the first to arrive, between equals). Null if
 * it may not attack it.
 */
export function oddsAgainst(ground: Ground, game: GameState, unit: Unit, hex: number): Odds | null {
  if (!canAttack(ground, game, unit, hex)) return null
  let best: Odds | null = null
  for (const other of unitsAt(game, hex)) {
    const odds = oddsBetween(ground, unit, other, game)
    if (!best || odds.defense > best.defense) best = odds
  }
  return best
}

/** What happened in a fight. */
export interface BattleReport extends Odds {
  /** Did the attacker win? */
  readonly won: boolean
  /** The number rolled, from 0 to 1: the attacker won if it came in under its chance. */
  readonly roll: number
  /** Every unit destroyed: the loser first, then any that fell with it. */
  readonly destroyed: readonly Unit[]
  /** The units of the defender's hex before the fight. */
  readonly stack: readonly Unit[]
  /** The stack stood in a city or a fort, so only its defender could fall. */
  readonly sheltered: boolean
  /** The winner as it is after the fight, if the win promoted it, or null. */
  readonly promoted: Unit | null
}

/** A unit after a fight it won: one more win to its name, and promoted if that makes enough. */
export function afterWin(unit: Unit): Unit {
  if (unit.training >= Training.Elite) return unit
  return unit.wins + 1 >= WINS_PER_PROMOTION
    ? { ...unit, training: unit.training + 1, wins: 0 }
    : { ...unit, wins: unit.wins + 1 }
}

export interface Battle {
  readonly game: GameState
  readonly report: BattleReport
}

/** Attack a neighboring hex. Returns null, and changes nothing, if the unit may not. */
export function attackHex(ground: Ground, game: GameState, unitId: number, hex: number): Battle | null {
  const unit = unitById(game, unitId)
  if (!unit) return null
  const odds = oddsAgainst(ground, game, unit, hex)
  if (!odds) return null

  const rng = { ...game.rng }
  const roll = nextUint32(rng) / 4294967296
  const won = roll < odds.chance
  const stack = unitsAt(game, hex)
  const sheltered = shelters(ground, hex)
  let destroyed: Unit[]
  if (!won) destroyed = [unit]
  else if (sheltered) destroyed = [odds.defender]
  else destroyed = [odds.defender, ...stack.filter((other) => other.id !== odds.defender.id)]

  const gone = new Set(destroyed.map((other) => other.id))
  const left = unit.movesLeft - ATTACK_COST
  const winner = won ? unit.id : odds.defender.id
  let promoted: Unit | null = null
  const units: Unit[] = []
  for (const other of game.units) {
    if (gone.has(other.id)) continue
    let now = other.id === unit.id ? { ...other, movesLeft: left < SPENT ? 0 : left, dugIn: false } : other
    if (other.id === winner) {
      now = afterWin(now)
      if (now.training !== other.training) promoted = now
    }
    units.push(now)
  }
  return { game: { ...game, units, rng }, report: { ...odds, won, roll, destroyed, stack, sheltered, promoted } }
}
