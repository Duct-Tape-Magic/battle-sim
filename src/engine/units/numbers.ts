/**
 * The three numbers of a unit: Attack, Defense and Movement.
 *
 * The weapon sets them, the soldier type shifts them, and a type using a kind
 * of weapon it is not trained on loses most of its Attack and Defense
 * (PLAN.md, section 3.3). The training of the men multiplies Attack and
 * Defense. Generals, terrain and the special rules written on a weapon come
 * on top of these, in battle.
 */

import { soldierDef, Training, trainingDef, UNTRAINED_CUT } from '../../data/soldiers.ts'
import type { WeaponDef } from '../../data/weapons.ts'

export interface UnitNumbers {
  readonly attack: number
  readonly defense: number
  readonly movement: number
  /** Is the soldier type trained on this kind of weapon? */
  readonly trained: boolean
}

/** What soldiers with no weapon at all amount to. Settlers are always like this. */
export const UNARMED: UnitNumbers = { attack: 0, defense: 1, movement: 2, trained: true }

export function unitNumbers(
  soldierId: number,
  weapon: WeaponDef | null,
  training: number = Training.Regular,
): UnitNumbers {
  if (!weapon) return UNARMED
  const soldier = soldierDef(soldierId)
  const trained = soldier.trainedOn.includes(weapon.kind)
  const kept = trained ? 100 : 100 - UNTRAINED_CUT[weapon.kind]
  const level = trainingDef(training).percent
  return {
    attack: (weapon.attack * (100 + soldier.attackPercent) * kept * level) / 1000000,
    defense: (weapon.defense * (100 + soldier.defensePercent) * kept * level) / 1000000,
    movement: weapon.movement + (weapon.travel === 'foot' ? soldier.movementOnFoot : 0),
    trained,
  }
}
