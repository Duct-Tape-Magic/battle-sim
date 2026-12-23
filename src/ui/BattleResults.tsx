import { hasMet } from '../engine/game/game.ts'
import type { GameState } from '../engine/game/game.ts'
import { luckOf } from '../engine/units/luck.ts'
import type { Luck } from '../engine/units/luck.ts'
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

/**
 * The luck in a word. Lucky is judged by the chance of doing at least as well, unlucky by the chance of doing at
 * most as well: after a fight or two neither is small, and the word is "Average".
 */
export function luckWord({ atLeast, atMost }: Luck): string {
  const lucky = atLeast <= atMost
  const chance = Math.min(atLeast, atMost)
  if (chance > 0.3) return 'Average'
  const word = lucky ? 'lucky' : 'unlucky'
  if (chance > 0.1) return lucky ? 'Lucky' : 'Unlucky'
  return chance > 0.02 ? `Very ${word}` : `Extremely ${word}`
}

/** A chance as a percentage, finer near the two ends, where it matters. */
export function chanceText(chance: number): string {
  const percent = chance * 100
  if (percent >= 100 - 1e-9) return '100%'
  if (percent < 0.01) return 'less than 0.01%'
  if (percent > 99.9) return 'more than 99.9%'
  if (percent < 0.1) return `${percent.toFixed(2)}%`
  return percent < 10 || percent > 99 ? `${percent.toFixed(1)}%` : `${Math.round(percent)}%`
}

/** How lucky the player has been in every fight so far. */
function LuckPanel({ luck }: { luck: Luck }) {
  const word = luckWord(luck)
  // Halfway between the chance of doing worse and that of doing no better: the middle of the bar is what luck gives most often.
  const place = (1 - luck.atLeast + luck.atMost) / 2
  return (
    <section className="luck">
      <h3 className="section-title">
        Luck: <span className="luck-word">{word}</span>{' '}
        <Hint label="How luck is worked out">
          If every fight of this game were fought again at the same odds, this is the chance that you would win at least as many as you did.
          The lower it is, the luckier you were. Attacks and defenses both count, and driving an aircraft off is a win. Fights from before
          the game kept count of luck are left out.
        </Hint>
      </h3>
      <div className="luck-bar" role="img" aria-label={word}>
        <span style={{ left: `${(place * 100).toFixed(1)}%` }} />
      </div>
      <div className="luck-ends muted" aria-hidden="true">
        <span>Unlucky</span>
        <span>Lucky</span>
      </div>
      <p>
        Chance of doing at least this well: <strong>{chanceText(luck.atLeast)}</strong>
      </p>
      <p className="muted">
        Won {luck.won} of {luck.fought} {luck.fought === 1 ? 'fight' : 'fights'} · {luck.expected.toFixed(1)} expected
      </p>
    </section>
  )
}

/** The page of the encyclopedia with the units the player has lost in battle, and those of each rival the player has destroyed. */
export function BattleResultsPage({ game }: { game: GameState }) {
  const { rivals, rows } = resultsOf(game)
  const luck = luckOf(game.fights)
  const panel = luck && <LuckPanel luck={luck} />
  if (rows.length === 0) {
    return (
      <>
        {panel}
        <p className="muted pedia-note">No unit lost or destroyed in battle yet.</p>
      </>
    )
  }
  const lost = sum(rows.map((row) => row.lost))
  const destroyed = rivals.map((_, at) => sum(rows.map((row) => row.destroyed[at])))
  const flag = (nation: number) => (
    <span className="flag-dot" style={{ background: `#${game.nations[nation].color.toString(16).padStart(6, '0')}` }} aria-hidden="true" />
  )
  return (
    <>
      {panel}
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
