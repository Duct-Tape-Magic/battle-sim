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
 *   river between it and the attacker. The bonuses are added together. A
 *   fort, a Fortress and a wonder that strengthens cities are no help
 *   against a howitzer.
 * - If the defender is destroyed, every unit on its hex is destroyed with
 *   it, unless the hex is a city or a fort, where only the defender is lost.
 * - The winner counts the fight. Every second fight won, a unit is promoted
 *   one level of training, up to Elite.
 * - A unit's commander adds to its Attack or its Defense, and so do some of
 *   the tactics its nation's generals have developed (PLAN.md, sections 3.3
 *   and 3.10). Every general of the winning nation gains experience.
 * - A general who leads a destroyed unit in person escapes half the time,
 *   and is lost otherwise.
 * - At sea the ships fight, and what they carry goes down with them: a
 *   ship attacks ships beside it and land units on the shore, and stays
 *   where it is. Land units do not attack from aboard a ship, nor attack a
 *   ship at sea. A submarine attacks ships only.
 * - An aircraft attacks any hex within its Movement of its base that its
 *   nation can see, once a turn, and is back at its base whoever wins. An
 *   anti-aircraft gun defends three times as well against it. A fighter of
 *   the defending nation based within its own Movement of the hex comes up
 *   to meet it, if it defends better than anything on the hex: then the
 *   fight is between the two aircraft, and nothing on the hex is touched.
 *   A fighter's Attack and Defense are doubled against another aircraft.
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
import { WINS_PER_PROMOTION } from '../../data/economy.ts'
import { Improvement, improvementDef } from '../../data/improvements.ts'
import { Soldier, Training } from '../../data/soldiers.ts'
import { Route } from '../../data/routes.ts'
import { DUG_IN_PERCENT, RIVER_DEFENSE_PERCENT, Terrain, terrainDef } from '../../data/terrain.ts'
import { wondersFor } from '../city/wonders.ts'
import { nextUint32 } from '../core/rng.ts'
import { commandIn, creditWin, generalOf, hasTactic, leave } from '../cabinet/cabinet.ts'
import type { Official } from '../cabinet/cabinet.ts'
import { atWar, ownsCity, townAt, unitById, unitsAt } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { routeAt } from '../map/development.ts'
import { hasRiver } from '../map/types.ts'
import { ANTI_AIRCRAFT_PERCENT, FIGHTER_PERCENT } from '../../data/weapons.ts'
import { gridDistance } from '../hex/grid.ts'
import { seesUnit, sightOf } from '../game/sight.ts'
import type { Sight } from '../game/sight.ts'
import { isWater, SPENT } from './movement.ts'
import { carriesOf, hangarOf, isAircraft, isFighter, isLandUnit, isShip, numbersOf, unitWeapon } from './unit.ts'
import type { Unit } from './unit.ts'

/** The Movement an attack costs. */
export const ATTACK_COST = 1

/** What a destroyer adds to its Attack against a submarine, in percent. */
export const DESTROYER_PERCENT = 100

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
  if (unitWeapon(attacker)?.key === 'destroyer' && unitWeapon(defender)?.key === 'submarine') {
    bonuses.push({ label: 'Destroyer against a submarine', percent: DESTROYER_PERCENT })
  }
  if (isFighter(attacker) && isAircraft(defender)) bonuses.push({ label: 'Fighter against an aircraft', percent: FIGHTER_PERCENT })
  if (game) {
    const command = commandIn(game, attacker, shelters(ground, defender.hex), rough)
    if (command && command.attackPercent !== 0) bonuses.push({ label: command.label, percent: command.attackPercent })
    // A wonder of its nation that sharpens every attack on land.
    if (isLandUnit(attacker)) {
      for (const wonder of wondersFor(game, attacker.owner, -1)) {
        if (wonder.effect === 'attack') bonuses.push({ label: wonder.name, percent: wonder.amount })
      }
    }
  }
  return bonuses
}

/** What raises the Defense of a unit attacked from a neighboring hex. */
function bonusesFor(ground: Ground, attacker: Unit, defender: Unit, game?: GameState): Bonus[] {
  const { map, development } = ground
  const hex = defender.hex
  const bonuses: Bonus[] = []
  // An aircraft fights in the air: the land under it and the walls round it are no help.
  if (isAircraft(defender)) {
    if (isFighter(defender) && isAircraft(attacker)) bonuses.push({ label: 'Fighter against an aircraft', percent: FIGHTER_PERCENT })
    const command = game ? commandIn(game, defender, false, false) : null
    if (command && command.defensePercent !== 0) bonuses.push({ label: command.label, percent: command.defensePercent })
    return bonuses
  }
  if (isAircraft(attacker) && unitWeapon(defender)?.key === 'anti-aircraft-gun') {
    bonuses.push({ label: 'Anti-aircraft gun against an aircraft', percent: ANTI_AIRCRAFT_PERCENT })
  }
  const land = terrainDef(map.terrain[hex])
  const has = (unit: Unit, tactic: number): boolean => game !== undefined && hasTactic(game, unit.owner, tactic)
  if (WOODS.includes(map.terrain[hex]) && has(defender, Tactic.WoodsCover)) {
    bonuses.push({ label: `${land.name} (woods cover)`, percent: WOODS_COVER_PERCENT })
  } else if (land.defensePercent !== 0) {
    bonuses.push({ label: land.name, percent: land.defensePercent })
  }
  // A howitzer's shells come down over the walls: a city or a fort is no help against it.
  const walls = unitWeapon(attacker)?.key !== 'howitzer'
  const built = improvementDef(development.improvements[hex])
  if (walls && built.defensePercent !== 0) bonuses.push({ label: built.name, percent: built.defensePercent })
  const fortress = (game && development.cityAt[hex] >= 0 ? townAt(game, hex)?.buildings[Building.Fortress] : 0) ?? 0
  if (walls && fortress > 0) bonuses.push({ label: 'Fortress', percent: FORTRESS_PERCENT })
  // A wonder of its nation that strengthens every city it holds.
  if (walls && game && development.cityAt[hex] >= 0 && ownsCity(game, defender.owner, hex)) {
    for (const wonder of wondersFor(game, defender.owner, hex)) {
      if (wonder.effect === 'cityDefense') bonuses.push({ label: wonder.name, percent: wonder.amount })
    }
  }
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

/** How far an aircraft flies from its base, in hexes: its Movement. */
export function rangeOf(unit: Unit): number {
  return isAircraft(unit) ? numbersOf(unit).movement : 0
}

/** Is a hex within an aircraft's range of where it is based? Never the base itself. */
export function inRange(ground: Ground, unit: Unit, hex: number): boolean {
  return hex !== unit.hex && gridDistance(ground.map, unit.hex, hex) <= rangeOf(unit)
}

/**
 * May this unit attack that hex now? Only a unit of a nation its own is at
 * war with. A ship attacks ships beside it and land units on the shore; a
 * submarine attacks ships only. A land unit attacks over land: not from
 * aboard a ship, and not a ship at sea. An aircraft that has not flown this
 * turn attacks any hex in its range where its nation sees an enemy (`sight`
 * is what its nation sees, if the caller has it at hand).
 */
export function canAttack(ground: Ground, game: GameState, unit: Unit, hex: number, sight?: Sight): boolean {
  if (unit.movesLeft < SPENT || numbersOf(unit).attack <= 0) return false
  if (isAircraft(unit)) {
    if (!inRange(ground, unit, hex)) return false
    const seen = sight ?? sightOf(ground, game, unit.owner)
    return game.units.some(
      (other) => other.hex === hex && other.owner !== unit.owner && atWar(game, unit.owner, other.owner) && seesUnit(ground, seen, other),
    )
  }
  if (directionTo(ground, unit.hex, hex) < 0) return false
  const foe = (other: Unit): boolean => other.hex === hex && other.owner !== unit.owner && atWar(game, unit.owner, other.owner)
  if (!isShip(unit)) {
    if (isWater(ground, unit.hex) || isWater(ground, hex)) return false
  } else if (unitWeapon(unit)?.key === 'submarine') {
    return game.units.some((other) => foe(other) && isShip(other))
  }
  return game.units.some(foe)
}

/** The hexes this unit may attack now: neighbors, or for an aircraft every hex in its range where it sees an enemy. */
export function targetsOf(ground: Ground, game: GameState, unit: Unit): number[] {
  const list: number[] = []
  if (isAircraft(unit)) {
    if (unit.movesLeft < SPENT) return list
    const sight = sightOf(ground, game, unit.owner)
    for (const other of game.units) {
      if (other.owner === unit.owner || list.includes(other.hex) || !inRange(ground, unit, other.hex)) continue
      if (canAttack(ground, game, unit, other.hex, sight)) list.push(other.hex)
    }
    return list
  }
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
export function oddsAgainst(ground: Ground, game: GameState, unit: Unit, hex: number, sight?: Sight): Odds | null {
  if (!canAttack(ground, game, unit, hex, sight)) return null
  return defenseOf(ground, game, unit, hex)
}

/**
 * The fight a unit would have with whatever defends a hex best against it,
 * or null if nothing does. For an aircraft that counts the fighters of the
 * defending nation that would come up to meet it.
 */
export function defenseOf(ground: Ground, game: GameState, unit: Unit, hex: number): Odds | null {
  let best: Odds | null = null
  // At sea the ships fight: the land units and aircraft aboard them do not.
  const water = isWater(ground, hex)
  let holder = ground.development.cityAt[hex] >= 0 ? game.cities.findIndex((held) => held.includes(hex)) : -1
  for (const other of unitsAt(game, hex)) {
    if (other.owner === unit.owner) continue
    holder = other.owner
    if (water && !isShip(other)) continue
    const odds = oddsBetween(ground, unit, other, game)
    if (!best || odds.defense > best.defense) best = odds
  }
  if (isAircraft(unit) && holder >= 0) {
    for (const other of game.units) {
      if (other.owner !== holder || other.hex === hex || !isFighter(other) || !inRange(ground, other, hex)) continue
      const odds = oddsBetween(ground, unit, other, game)
      if (!best || odds.defense > best.defense) best = odds
    }
  }
  return best
}

/** What happened in a fight. */
export interface BattleReport extends Odds {
  /** The hex that was attacked. The defender stood there, unless it was a fighter that came up from its base. */
  readonly hex: number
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
  /** The defender was a fighter that came up from its base: nothing on the hex was touched. */
  readonly intercepted: boolean
  /** The winner as it is after the fight, if the win promoted it, or null. */
  readonly promoted: Unit | null
  /** The generals who led a destroyed unit in person, and whether each got away. */
  readonly generals: readonly { readonly official: Official; readonly escaped: boolean }[]
}

/**
 * The land units that stand on water with no ship of their side to carry
 * them, once the units in `gone` are taken away: more of them on a hex than
 * the ships left there carry. The last to come aboard are the first lost.
 * The same for aircraft at sea with no carrier left under them.
 */
export function adrift(ground: Ground, all: readonly Unit[], gone: ReadonlySet<number>): Unit[] {
  const room = new Map<string, number>()
  const hangar = new Map<string, number>()
  const key = (unit: Unit): string => `${unit.owner}:${unit.hex}`
  for (const unit of all) {
    if (gone.has(unit.id) || !isShip(unit)) continue
    room.set(key(unit), (room.get(key(unit)) ?? 0) + carriesOf(unit))
    hangar.set(key(unit), (hangar.get(key(unit)) ?? 0) + hangarOf(unit))
  }
  const lost: Unit[] = []
  for (const unit of all) {
    if (gone.has(unit.id) || isShip(unit) || !isWater(ground, unit.hex)) continue
    // Soldiers need a ship that carries them, aircraft a carrier.
    const places = isAircraft(unit) ? hangar : room
    const left = places.get(key(unit)) ?? 0
    if (left > 0) places.set(key(unit), left - 1)
    else lost.push(unit)
  }
  return lost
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
  const intercepted = odds.defender.hex !== hex
  const sheltered = shelters(ground, hex)
  let destroyed: Unit[]
  if (!won) destroyed = [unit]
  else if (sheltered || intercepted) destroyed = [odds.defender]
  else destroyed = [odds.defender, ...stack.filter((other) => other.id !== odds.defender.id)]

  // Land units left on the water with no ship under them are lost with it.
  destroyed.push(...adrift(ground, game.units, new Set(destroyed.map((other) => other.id))))
  const gone = new Set(destroyed.map((other) => other.id))
  // An aircraft flies once a turn.
  const left = isAircraft(unit) ? 0 : unit.movesLeft - ATTACK_COST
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

  return { game: after, report: { ...odds, hex, won, roll, destroyed, stack, sheltered, intercepted, promoted, generals } }
}
