/**
 * A fight put into words for the battle report.
 *
 * Kept apart from the screen so the wording can be tested by itself.
 */

import { trainingDef } from '../data/soldiers.ts'
import { weaponDef } from '../data/weapons.ts'
import type { BattleReport, Bonus } from '../engine/units/battle.ts'
import { unitName } from '../engine/units/unit.ts'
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
  // A commander keeps their capital letters.
  const label = /General |subordinate/.test(bonus.label) ? bonus.label : bonus.label.toLowerCase()
  return `${label} ${bonus.percent > 0 ? '+' : ''}${bonus.percent}%`
}

/**
 * `shelter` is what the defender's hex is, if it kept the rest of a stack
 * alive: "city" or "fort". `depot` is the name of the city the loser's
 * weapons went to, if the winner took them. `nations` are the names of the
 * nations, by their numbers: with them a rival's unit goes by its nation's
 * name, and without them it is "the enemy's".
 */
export function battleText(
  report: BattleReport,
  player: number,
  shelter: string,
  depot = '',
  nations: readonly string[] = [],
): BattleText {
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

  let outcome: string
  if (!won) {
    outcome = `${named(attacker, true)} was destroyed.`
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

  if (report.promoted) {
    const whose = mine(report.promoted) ? 'Your' : rival(report.promoted) ? `The ${rival(report.promoted)}` : 'The enemy'
    outcome += ` ${whose} unit is promoted to ${trainingDef(report.promoted.training).name}.`
  }

  // A general who led a destroyed unit in person got away, or did not.
  for (const { official, escaped } of report.generals) {
    outcome += escaped
      ? ` General ${official.name} got away, and leads no unit now.`
      : ` General ${official.name} was lost with the unit.`
  }

  // The loser's weapons, when the winner took them.
  if (report.loot) {
    const arms = weaponDef(report.loot.weapon).name.toLowerCase()
    outcome += playerWon
      ? ` You took its weapons: a ${arms} for one unit lies in your depot${depot === '' ? '' : ` at ${depot}`}.`
      : ` ${rival(won ? attacker : defender) ?? 'The enemy'} took its weapons.`
  }

  return {
    title: playerWon ? 'Victory' : 'Defeat',
    playerWon,
    opening: `${named(attacker, true)} attacked ${named(defender, false)}.`,
    attack,
    defense,
    chance: `${Math.round(report.chance * 100)}%`,
    outcome,
  }
}
