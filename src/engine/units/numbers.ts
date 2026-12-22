/**
 * The three numbers of a unit: Attack, Defense and Movement.
 *
 * The weapon sets them and the soldier type shifts them (PLAN.md, section
 * 3.3). The training of the men multiplies Attack and Defense. Terrain and
 * the special rules written on a weapon or a soldier type come on top of
 * these, in battle.
 */

import { Soldier, soldierDef, Training, trainingDef } from '../../data/soldiers.ts'
import type { WeaponDef } from '../../data/weapons.ts'

export interface UnitNumbers {
  readonly attack: number
  readonly defense: number
  readonly movement: number
}

/** What soldiers with no weapon at all amount to. Settlers are always like this. */
export const UNARMED: UnitNumbers = { attack: 0, defense: 1, movement: 2 }
/** A Sentinel: it cannot fight at all, and whoever attacks it wins. */
export const SENTINEL: UnitNumbers = { attack: 0, defense: 0, movement: 3 }

export function unitNumbers(
  soldierId: number,
  weapon: WeaponDef | null,
  training: number = Training.Regular,
): UnitNumbers {
  if (!weapon) return soldierId === Soldier.Sentinel ? SENTINEL : UNARMED
  const soldier = soldierDef(soldierId)
  const level = trainingDef(training)
  return {
    attack: (weapon.attack * (100 + soldier.attackPercent) * level.percent) / 10000,
    defense: (weapon.defense * (100 + soldier.defensePercent) * level.percent) / 10000,
    movement: weapon.movement + soldier.movement + level.movement,
  }
}
