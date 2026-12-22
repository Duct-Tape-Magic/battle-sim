import { hasMet } from '../engine/game/game.ts'
import type { GameState } from '../engine/game/game.ts'
import { Hint } from './Hint.tsx'
import { byKind, kindName } from './YourUnits.tsx'

/** One line of the battle results: one kind of soldier with one weapon. */
export interface ResultRow {
  readonly soldier: number
  readonly weapon: number | null
  /** "Defenders with pike", "Settlers". */
  readonly name: string
  /** How many the player has lost in battle. */
  readonly lost: number
  /** How many the player has destroyed of each nation in the table's columns. */
  readonly destroyed: readonly number[]
}

export interface Results {
  /** The rival nations, a column each: every one the player has met. */
  readonly rivals: readonly number[]
  readonly rows: readonly ResultRow[]
}

/** The player's battle results: a row for each kind of unit lost or destroyed, in the order of the Your units page. */
export function resultsOf(game: GameState): Results {
  const { player } = game
  const battles = game.battles ?? []
  const rivals = game.nations
    .map((_, nation) => nation)
    .filter((nation) => nation !== player && (hasMet(game, player, nation) || battles.some((one) => one.owner === nation)))
  const rows = new Map<string, { soldier: number; weapon: number | null; name: string; lost: number; destroyed: number[] }>()
  for (const { owner, soldier, weapon, count } of battles) {
    const key = `${soldier}/${weapon ?? ''}`
    const row = rows.get(key) ?? { soldier, weapon, name: kindName(soldier, weapon), lost: 0, destroyed: rivals.map(() => 0) }
    if (owner === player) row.lost += count
    else row.destroyed[rivals.indexOf(owner)] += count
    rows.set(key, row)
  }
  return { rivals, rows: [...rows.values()].sort(byKind) }
}

const sum = (counts: readonly number[]): number => counts.reduce((all, count) => all + count, 0)

/** A count in the table: nothing is written for none. */
const shown = (count: number): string => (count === 0 ? '' : String(count))

/** The page of the encyclopedia with the units the player has lost in battle, and those of each rival the player has destroyed. */
export function BattleResultsPage({ game }: { game: GameState }) {
  const { rivals, rows } = resultsOf(game)
  if (rows.length === 0) return <p className="muted pedia-note">No unit lost or destroyed in battle yet.</p>
  const lost = sum(rows.map((row) => row.lost))
  const destroyed = rivals.map((_, at) => sum(rows.map((row) => row.destroyed[at])))
  const flag = (nation: number) => (
    <span className="flag-dot" style={{ background: `#${game.nations[nation].color.toString(16).padStart(6, '0')}` }} aria-hidden="true" />
  )
  return (
    <>
      <p className="muted pedia-note">
        Lost {lost} · Destroyed {sum(destroyed)}{' '}
        <Hint label="What is counted">
          Every unit destroyed in a fight you were in counts, unit by unit when a whole stack falls. Units you disband, and aircraft lost
          for want of a base, do not.
        </Hint>
      </p>
      <table className="pedia-table roster results">
        <thead>
          <tr>
            <th scope="col" rowSpan={2}>
              Unit
            </th>
            <th scope="col">You lost</th>
            {rivals.length > 0 && (
              <th scope="colgroup" colSpan={rivals.length + 1}>
                You destroyed
              </th>
            )}
          </tr>
          <tr>
            <th scope="col" className="num">
              {flag(game.player)} {game.nations[game.player].name}
            </th>
            {rivals.map((nation) => (
              <th key={nation} scope="col" className="num">
                {flag(nation)} {game.nations[nation].name}
              </th>
            ))}
            {rivals.length > 0 && (
              <th scope="col" className="num">
                Total
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.soldier}/${row.weapon ?? ''}`}>
              <th scope="row">{row.name}</th>
              <td className="num">{shown(row.lost)}</td>
              {row.destroyed.map((count, at) => (
                <td key={rivals[at]} className="num">
                  {shown(count)}
                </td>
              ))}
              {rivals.length > 0 && <td className="num">{shown(sum(row.destroyed))}</td>}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">All units</th>
            <td className="num">{lost}</td>
            {destroyed.map((count, at) => (
              <td key={rivals[at]} className="num">
                {count}
              </td>
            ))}
            {rivals.length > 0 && <td className="num">{sum(destroyed)}</td>}
          </tr>
        </tfoot>
      </table>
    </>
  )
}
