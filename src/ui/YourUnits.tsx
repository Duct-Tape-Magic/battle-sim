import { soldierDef, SOLDIERS, Training, TRAININGS } from '../data/soldiers.ts'
import { Hint } from './Hint.tsx'
import { weaponDef } from '../data/weapons.ts'
import type { GameState } from '../engine/game/game.ts'
import { cargoOf } from '../engine/units/unit.ts'
import type { Unit } from '../engine/units/unit.ts'

/** One line of the count: the units of one kind of soldier with one weapon. */
export interface RosterRow {
  readonly soldier: number
  /** The weapon's id, or null for soldiers who carry none (Settlers, a caravan). */
  readonly weapon: number | null
  /** "Defenders with pike", "Settlers". */
  readonly name: string
  readonly total: number
  /** How many stand at each training level, by the level's id: Special Ops last. All 0 for soldiers who carry no weapon. */
  readonly levels: readonly number[]
}

/** What a kind of unit is called: "Defenders with pike", "Settlers". */
export function kindName(soldier: number, weapon: number | null): string {
  return weapon === null ? soldierDef(soldier).name : `${soldierDef(soldier).name} with ${weaponDef(weapon).name.toLowerCase()}`
}

/** The order of kinds of unit in a table: that of the soldiers' list, and then the weapons'. */
export function byKind(a: { soldier: number; weapon: number | null }, b: { soldier: number; weapon: number | null }): number {
  const order = (soldier: number): number => SOLDIERS.findIndex((def) => def.id === soldier)
  return order(a.soldier) - order(b.soldier) || (a.weapon ?? -1) - (b.weapon ?? -1)
}

/**
 * A nation's units, counted: a row for each kind of soldier with each
 * weapon it has, in the order of the soldiers' list and then the weapons',
 * with how many stand at each training level. Units aboard a support plane
 * are counted with the rest.
 */
export function rosterOf(game: GameState, nation: number): RosterRow[] {
  const rows = new Map<string, { soldier: number; weapon: number | null; total: number; levels: number[] }>()
  const count = (unit: Unit): void => {
    const key = `${unit.soldier}/${unit.weapon ?? ''}`
    const row = rows.get(key) ?? { soldier: unit.soldier, weapon: unit.weapon, total: 0, levels: TRAININGS.map(() => 0) }
    row.total++
    if (unit.weapon !== null) row.levels[unit.training]++
    rows.set(key, row)
    for (const aboard of cargoOf(unit)) count(aboard)
  }
  for (const unit of game.units) if (unit.owner === nation) count(unit)
  return [...rows.values()].sort(byKind).map((row) => ({ ...row, name: kindName(row.soldier, row.weapon) }))
}

/** The first page of the encyclopedia: the units the player's nation has, kind by kind, and how well trained they are. */
export function YourUnitsPage({ game }: { game: GameState }) {
  const rows = rosterOf(game, game.player)
  const total = rows.reduce((sum, row) => sum + row.total, 0)
  // Special Ops get their column once the nation has one: the game says nothing of that level before.
  const levels = TRAININGS.filter((level) => level.id !== Training.SpecialOps || rows.some((row) => row.levels[level.id] > 0))
  const sums = levels.map((level) => rows.reduce((sum, row) => sum + row.levels[level.id], 0))
  if (rows.length === 0) return <p className="muted pedia-note">Your nation has no units.</p>
  return (
    <>
      <p className="muted pedia-note">
        Your nation has {total === 1 ? '1 unit' : `${total} units`}{' '}
        <Hint>
          Each row is one kind of soldier with one weapon; the columns count how many of them stand at each training level. Soldiers who
          carry no weapon have no training.
        </Hint>
      </p>
      <table className="pedia-table roster">
        <thead>
          <tr>
            <th scope="col">Unit</th>
            <th scope="col" className="num">
              Total
            </th>
            {levels.map((level) => (
              <th key={level.id} scope="col" className={level.id === Training.SpecialOps ? 'num special-ops' : 'num'}>
                {level.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.soldier}/${row.weapon ?? ''}`}>
              <th scope="row">{row.name}</th>
              <td className="num">{row.total}</td>
              {levels.map((level) => (
                <td key={level.id} className={level.id === Training.SpecialOps && row.levels[level.id] > 0 ? 'num special-ops' : 'num'}>
                  {row.weapon === null || row.levels[level.id] === 0 ? '' : row.levels[level.id]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">All units</th>
            <td className="num">{total}</td>
            {sums.map((sum, at) => (
              <td key={levels[at].id} className="num">
                {sum === 0 ? '' : sum}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </>
  )
}
