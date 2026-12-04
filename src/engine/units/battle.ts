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
 * - A unit's commander adds to its Attack or its Defense, and so do some of
 *   the tactics its nation's generals have developed (PLAN.md, sections 3.3
 *   and 3.10). Every general of the winning nation gains experience.
 * - A general who leads a destroyed unit in person escapes half the time,
 *   and is lost otherwise.
 * - Half the time the winner takes the loser's weapons. They are laid in the
 *   depot of the winner's nearest city, to issue or to sell.
 */

import { Building, FORTRESS_PERCENT } from '../../data/buildings.ts'
import {
  AMBUSH_PERCENT,
  DEEP_TRENCHES_PERCENT,
  ESCAPE_PERCENT,
  HOME_GUARD_PERCENT,
  Tactic,
  WOODS_COVER_PERCENT,
} from '../../data/cabinet.ts'
import { LOOT_PERCENT, WINS_PER_PROMOTION } from '../../data/economy.ts'
import { Improvement, improvementDef } from '../../data/improvements.ts'
import { Soldier, Training } from '../../data/soldiers.ts'
import { Route } from '../../data/routes.ts'
import { DUG_IN_PERCENT, RIVER_DEFENSE_PERCENT, Terrain, terrainDef } from '../../data/terrain.ts'
import { nextUint32 } from '../core/rng.ts'
import { commandIn, creditWin, generalOf, hasTactic, leave } from '../cabinet/cabinet.ts'
import type { Official } from '../cabinet/cabinet.ts'
import { atWar, ownsCity, townAt, unitById, unitsAt, withLots, withTown } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { gridDistance } from '../hex/grid.ts'
import { routeAt } from '../map/development.ts'
import { hasRiver } from '../map/types.ts'
import { SPENT } from './movement.ts'
import { numbersOf } from './unit.ts'
import type { Unit } from './unit.ts'

/** The Movement an attack costs. */
export const ATTACK_COST = 1

/** One thing that raises the defender's Defense, or the attacker's Attack: "Hills", 50. */
export interface Bonus {
  readonly label: string
  readonly percent: number
}

/** How a fight between two units stands before the roll. */
export interface Odds {
  readonly attacker: Unit
  readonly defender: Unit
  /** The attacker's Attack before the bonuses. */
  readonly baseAttack: number
  /** What raises the attacker's Attack: its commander, an ambush. */
  readonly attackBonuses: readonly Bonus[]
  /** The attacker's Attack with the bonuses. */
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

/** Land an attack can be sprung from: forest, jungle, hills or mountain. */
const ROUGH: readonly number[] = [Terrain.Forest, Terrain.Jungle, Terrain.Hills, Terrain.Mountain]
const WOODS: readonly number[] = [Terrain.Forest, Terrain.Jungle]

/** What raises the Attack of a unit attacking a neighboring hex. */
function attackBonusesFor(ground: Ground, attacker: Unit, defender: Unit, game?: GameState): Bonus[] {
  const bonuses: Bonus[] = []
  const rough = ROUGH.includes(ground.map.terrain[attacker.hex])
  if (attacker.soldier === Soldier.Raiders && rough) bonuses.push({ label: 'Ambush', percent: AMBUSH_PERCENT })
  if (game) {
    const command = commandIn(game, attacker, shelters(ground, defender.hex), rough)
    if (command && command.attackPercent !== 0) bonuses.push({ label: command.label, percent: command.attackPercent })
  }
  return bonuses
}

/** What raises the Defense of a unit attacked from a neighboring hex. */
function bonusesFor(ground: Ground, attacker: Unit, defender: Unit, game?: GameState): Bonus[] {
  const { map, development } = ground
  const hex = defender.hex
  const bonuses: Bonus[] = []
  const land = terrainDef(map.terrain[hex])
  const has = (unit: Unit, tactic: number): boolean => game !== undefined && hasTactic(game, unit.owner, tactic)
  if (WOODS.includes(map.terrain[hex]) && has(defender, Tactic.WoodsCover)) {
    bonuses.push({ label: `${land.name} (woods cover)`, percent: WOODS_COVER_PERCENT })
  } else if (land.defensePercent !== 0) {
    bonuses.push({ label: land.name, percent: land.defensePercent })
  }
  const built = improvementDef(development.improvements[hex])
  if (built.defensePercent !== 0) bonuses.push({ label: built.name, percent: built.defensePercent })
  const fortress = (game && development.cityAt[hex] >= 0 ? townAt(game, hex)?.buildings[Building.Fortress] : 0) ?? 0
  if (fortress > 0) bonuses.push({ label: 'Fortress', percent: fortress * FORTRESS_PERCENT })
  if (defender.dugIn) {
    if (has(defender, Tactic.DeepTrenches)) bonuses.push({ label: 'Dug in (deep trenches)', percent: DEEP_TRENCHES_PERCENT })
    else bonuses.push({ label: 'Dug in', percent: DUG_IN_PERCENT })
  }
  const direction = directionTo(ground, attacker.hex, hex)
  // A road or railroad across the river is a bridge, and takes the river out of it.
  if (
    direction >= 0 &&
    hasRiver(map, attacker.hex, direction) &&
    routeAt(development, attacker.hex, direction) === Route.None &&
    !has(attacker, Tactic.RiverCrossing)
  ) {
    bonuses.push({ label: 'Across a river', percent: RIVER_DEFENSE_PERCENT })
  }
  if (
    game &&
    defender.soldier === Soldier.Militia &&
    ownsCity(game, defender.owner, hex) &&
    has(defender, Tactic.HomeGuard)
  ) {
    bonuses.push({ label: 'Home guard', percent: HOME_GUARD_PERCENT })
  }
  if (game) {
    const command = commandIn(game, defender, false, false)
    if (command && command.defensePercent !== 0) bonuses.push({ label: command.label, percent: command.defensePercent })
  }
  return bonuses
}

/**
 * How a fight between these two units would stand. With the game, a city's
 * Fortress counts for its defender, and so do both sides' commanders and
 * their nations' tactics.
 */
export function oddsBetween(ground: Ground, attacker: Unit, defender: Unit, game?: GameState): Odds {
  const baseAttack = numbersOf(attacker).attack
  const attackBonuses = attackBonusesFor(ground, attacker, defender, game)
  const attack = (baseAttack * (100 + attackBonuses.reduce((sum, bonus) => sum + bonus.percent, 0))) / 100
  const baseDefense = numbersOf(defender).defense
  const bonuses = bonusesFor(ground, attacker, defender, game)
  const percent = bonuses.reduce((sum, bonus) => sum + bonus.percent, 0)
  const defense = (baseDefense * (100 + percent)) / 100
  const chance = attack + defense > 0 ? attack / (attack + defense) : 0
  return { attacker, defender, baseAttack, attackBonuses, attack, baseDefense, bonuses, defense, chance }
}

/** May this unit attack that hex now? Only a unit of a nation its own is at war with. */
export function canAttack(ground: Ground, game: GameState, unit: Unit, hex: number): boolean {
  if (unit.movesLeft < SPENT || numbersOf(unit).attack <= 0) return false
  if (directionTo(ground, unit.hex, hex) < 0) return false
  return game.units.some((other) => other.hex === hex && other.owner !== unit.owner && atWar(game, unit.owner, other.owner))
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
  /** The generals who led a destroyed unit in person, and whether each got away. */
  readonly generals: readonly { readonly official: Official; readonly escaped: boolean }[]
  /** The loser's weapons, if the winner took them, and the city whose depot they went to. */
  readonly loot: { readonly weapon: number; readonly quirk: number; readonly hex: number } | null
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

/** The city a nation holds that is nearest a hex, or -1 if it holds none. */
function nearestCity(ground: Ground, game: GameState, nation: number, hex: number): number {
  let best = -1
  let least = Infinity
  for (const city of game.cities[nation] ?? []) {
    const far = gridDistance(ground.map, hex, city)
    if (far < least) {
      least = far
      best = city
    }
  }
  return best
}

/** Attack a neighboring hex. Returns null, and changes nothing, if the unit may not. */
export function attackHex(ground: Ground, game: GameState, unitId: number, hex: number): Battle | null {
  const unit = unitById(game, unitId)
  if (!unit) return null
  const odds = oddsAgainst(ground, game, unit, hex)
  if (!odds) return null

  const rng = { ...game.rng }
  const rolled = nextUint32(rng)
  const roll = rolled / 4294967296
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
  // A general who led a destroyed unit in person gets away half the time.
  const generals: { official: Official; escaped: boolean }[] = []
  for (const lost of destroyed) {
    const official = lost.inPerson ? generalOf(game, lost) : null
    if (official) generals.push({ official, escaped: (nextUint32(rng) / 4294967296) * 100 < ESCAPE_PERCENT })
  }
  let after: GameState = { ...game, units, rng }
  for (const one of generals) {
    const owner = destroyed.find((lost) => lost.commander === one.official.id)?.owner ?? -1
    if (!one.escaped) after = leave(after, owner, one.official.id)
  }
  const victor = won ? unit.owner : odds.defender.owner
  after = creditWin(after, victor)

  // The loser's weapons, half the time: the last digits of the roll decide, which say nothing of who won.
  let loot: BattleReport['loot'] = null
  const loser = destroyed[0]
  const depot = nearestCity(ground, after, victor, loser.hex)
  if (loser.weapon !== null && depot >= 0 && rolled % 100 < LOOT_PERCENT) {
    const town = townAt(after, depot)
    if (town) {
      after = withTown(after, { ...town, depot: withLots(town.depot, loser.weapon, loser.quirk, 1) })
      loot = { weapon: loser.weapon, quirk: loser.quirk, hex: depot }
    }
  }
  return { game: after, report: { ...odds, won, roll, destroyed, stack, sheltered, promoted, generals, loot } }
}
