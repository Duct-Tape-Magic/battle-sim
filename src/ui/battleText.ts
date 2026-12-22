/**
 * A fight put into words for the battle report.
 *
 * Kept apart from the screen so the wording can be tested by itself.
 */

import { trainingDef } from '../data/soldiers.ts'
import type { BattleReport, Bonus } from '../engine/units/battle.ts'
import { refuelPrice, unitById } from '../engine/game/game.ts'
import type { GameState, Ground } from '../engine/game/game.ts'
import { getsHome } from '../engine/units/air.ts'
import { attacksLeft, countsAttacks, isAircraft, isAloft, unitName } from '../engine/units/unit.ts'
import type { Unit } from '../engine/units/unit.ts'

export interface BattleText {
  /** "Victory" or "Defeat", as the player sees it. */
  readonly title: string
  readonly playerWon: boolean
  /** Who attacked whom. */
  readonly opening: string
  /** The attacker's Attack and what it is made of. */
  readonly attack: string
  /** The defender's Defense and what it is made of. */
  readonly defense: string
  /** The attacker's chance to win. */
  readonly chance: string
  /** Who was destroyed. */
  readonly outcome: string
}

/** A number with at most one decimal place, and none when it is whole. */
export function trim(value: number): string {
  return String(Math.round(value * 10) / 10)
}

function bonusText(bonus: Bonus): string {
  return `${bonus.label.toLowerCase()} ${bonus.percent > 0 ? '+' : ''}${bonus.percent}%`
}

/**
 * What to say of an aircraft's fuel after an attack, as a sentence with a
 * space before it: nothing while it has attacks left; for one that attacked
 * from its base, that it was refuelled and for how much, or that it waits
 * for the money; for one in the air, that it must land. `unit` is the
 * aircraft as it was before the attack, and `paid` what its nation paid.
 */
export function fuelWords(unit: Unit, paid: number): string {
  if (!countsAttacks(unit)) return ''
  // One that attacked from its base is given the attack back there and then, for its share of the whole price.
  if (paid > 0) return ` It was ${isAircraft(unit) ? 'refuelled' : 'refilled'} for ${paid} money.`
  if (attacksLeft(unit) > 1) return ''
  // A vehicle: it is refilled in a city or at a watchtower of its nation or aboard a carrier, and until then it moves and defends but does not attack.
  if (!isAircraft(unit)) return ` It has no attacks left: it is refilled in a city or at a watchtower of yours, or aboard an aircraft carrier, for ${refuelPrice(unit)} money.`
  if (isAloft(unit)) return ` It has no attacks left: it must land at a base, where it is refuelled for ${refuelPrice(unit)} money.`
  return ` It has no attacks left: it waits at its base until you have ${refuelPrice(unit)} money to refuel it.`
}

/**
 * What to tell of an aircraft that has just flown: that it landed and was
 * refuelled, that it landed and waits for the money, or that from where it
 * is now it can no longer be back at a base in the turns it has. Nothing
 * otherwise. `before` is the aircraft as it was, and `paid` what its nation
 * paid on its landing.
 */
export function flightNews(ground: Ground, game: GameState, before: Unit, paid: number): { text: string; good: boolean }[] {
  const now = unitById(game, before.id)
  if (!now || !isAircraft(now)) return []
  if (paid > 0) return [{ text: `Your ${unitName(now)} landed and was refuelled for ${paid} money.`, good: true }]
  if (!isAloft(now)) {
    // A support plane makes no attacks and is never refuelled: of its landing there is nothing to tell.
    if (!countsAttacks(now) || attacksLeft(now) > 0) return []
    return [{ text: `Your ${unitName(now)} landed with no attacks left: it waits until you have ${refuelPrice(now)} money to refuel it.`, good: false }]
  }
  if (getsHome(ground, game, now, now.hex, now.movesLeft)) return []
  return [{ text: `Your ${unitName(now)} can no longer reach a base in the turns it may be in the air: it will be lost.`, good: false }]
}

/**
 * `shelter` is what the defender's hex is, if it kept the rest of a stack
 * alive: "city" or "fort". `nations` are the names of the nations, by their
 * numbers: with them a rival's unit goes by its nation's name, and without
 * them it is "the enemy's".
 */
export function battleText(report: BattleReport, player: number, shelter: string, nations: readonly string[] = []): BattleText {
  const { attacker, defender, won } = report
  const mine = (unit: Unit): boolean => unit.owner === player
  const rival = (unit: Unit): string | undefined => nations[unit.owner]
  const named = (unit: Unit, start: boolean): string =>
    `${mine(unit) ? (start ? 'Your' : 'your') : (rival(unit) ?? (start ? 'Enemy' : 'enemy'))} ${unitName(unit)}`
  const playerWon = mine(attacker) === won

  const parts = [trim(report.baseDefense), ...report.bonuses.map(bonusText)]
  const defense =
    report.bonuses.length > 0 ? `${trim(report.defense)} (${parts.join(', ')})` : trim(report.defense)
  const attack =
    report.attackBonuses.length > 0
      ? `${trim(report.attack)} (${[trim(report.baseAttack), ...report.attackBonuses.map(bonusText)].join(', ')})`
      : trim(report.attack)

  const attackerFell = report.destroyed.some((unit) => unit.id === attacker.id)
  let outcome: string
  if (!won) {
    // An aircraft that a ground unit or a ship beats flies away unharmed.
    outcome = attackerFell
      ? `${named(attacker, true)} was ${isAircraft(attacker) ? 'shot down' : 'destroyed'}.`
      : `${named(attacker, true)} was driven off. Nothing was lost on either side.`
  } else if (report.intercepted) {
    outcome = `${named(defender, true)} was shot down. Nothing on the ground was touched.`
  } else {
    const others = report.stack.length - 1
    outcome = `${named(defender, true)} was destroyed`
    if (others === 0) outcome += '.'
    else if (report.sheltered) {
      outcome += `. The ${shelter} saved the other ${others === 1 ? 'unit' : `${others} units`} on the hex.`
    } else {
      outcome += `, and the other ${others === 1 ? 'unit' : `${others} units`} on the hex with it.`
    }
  }

  if (report.citizen) outcome += ' A citizen of the city was killed.'
  if (mine(attacker) && !attackerFell) outcome += fuelWords(attacker, report.refuel)

  if (report.promoted) {
    const whose = mine(report.promoted) ? 'Your' : rival(report.promoted) ? `The ${rival(report.promoted)}` : 'The enemy'
    outcome += ` ${whose} unit is promoted to ${trainingDef(report.promoted.training).name}.`
  }

  return {
    title: playerWon ? 'Victory' : 'Defeat',
    playerWon,
    opening: report.intercepted
      ? `${named(attacker, true)} flew to attack, and ${named(defender, false)} came up to meet it.`
      : `${named(attacker, true)} attacked ${named(defender, false)}.`,
    attack,
    defense,
    chance: `${Math.round(report.chance * 100)}%`,
    outcome,
  }
}
