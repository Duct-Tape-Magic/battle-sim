import { useEffect, useState } from 'react'
import { Hint } from './Hint.tsx'
import { inPlay } from '../engine/game/game.ts'
import type { GameState } from '../engine/game/game.ts'
import { lastPower, powerLines, powerScale } from '../engine/game/power.ts'
import type { PowerKind } from '../engine/game/power.ts'
import { teamedOn } from '../engine/bots/share.ts'

interface Props {
  game: GameState
  onClose: () => void
}

const WIDTH = 640
const HEIGHT = 300
const LEFT = 48
const RIGHT = 12
const TOP = 10
const BOTTOM = 26

/** The three graphs, with what each counts. */
const GRAPHS: readonly { readonly kind: PowerKind; readonly name: string; readonly counts: string }[] = [
  {
    kind: 'military',
    name: 'Military',
    counts:
      'What every unit is worth in battle, by its Attack, Defense, Movement, and attacks a turn. Defenders with clubs count 3, a tank 242 and an attack helicopter 284.',
  },
  { kind: 'tech', name: 'Tech', counts: 'All the science the nation has made so far.' },
  {
    kind: 'civil',
    name: 'Civil',
    counts:
      'What the cities put out: three times their Production before units are paid, and the money and science their Trade would make at half tax and half science, buildings included.',
  },
]

/** The power graphs: every nation's military, tech or civil power, turn by turn, a line to each in its own color. */
export function PowerDialog({ game, onClose }: Props) {
  const [kind, setKind] = useState<PowerKind>('military')
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const shown = GRAPHS.find((one) => one.kind === kind) ?? GRAPHS[0]
  const colorOf = (nation: number): string => `#${(game.nations[nation]?.color ?? 0x888888).toString(16).padStart(6, '0')}`
  const { from, lines } = powerLines(game, kind)
  const turns = Math.max(0, ...lines.map((line) => line.values.length))
  const { top, step } = powerScale(Math.max(1, ...lines.flatMap((line) => line.values)))
  const x = (k: number): number => LEFT + (turns > 1 ? (k * (WIDTH - LEFT - RIGHT)) / (turns - 1) : 0)
  const y = (value: number): number => HEIGHT - BOTTOM - (value * (HEIGHT - TOP - BOTTOM)) / top
  const now = game.nations
    .map((nation, id) => ({ id, name: nation.name, power: lastPower(game, kind, id), out: !inPlay(game, id) }))
    .sort((a, b) => b.power - a.power)
  const marks = Array.from({ length: Math.round(top / step) + 1 }, (_, k) => k * step)
  // The nation the rivals of this game team up on now, if they do that and one is far enough ahead.
  const team = teamedOn(game)

  return (
    <div
      className="dialog-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="panel dialog power-dialog" role="dialog" aria-label="Power">
        <button type="button" className="button square close" onClick={onClose} aria-label="Close" title="Close (Esc)">
          ×
        </button>
        <h2 className="panel-title">
          Power{' '}
          <Hint>
            {shown.counts}
            {team.lead > 0 &&
              ` A nation is far ahead while it leads every other by ${team.lead} in 100, its shares of the three graphs added up: the rivals that team up keep peace with the rest and make war on it.`}
          </Hint>
        </h2>
        <div className="pedia-tabs" role="tablist" aria-label="Graphs">
          {GRAPHS.map((one) => (
            <button
              key={one.kind}
              type="button"
              role="tab"
              aria-selected={one.kind === kind}
              className={one.kind === kind ? 'button is-on' : 'button'}
              onClick={() => setKind(one.kind)}
            >
              {one.name}
            </button>
          ))}
        </div>
        {turns < 2 ? (
          <p className="muted">The graph begins when two turns have ended{from > 0 ? ` (this game's record starts at turn ${from + 1})` : ''}.</p>
        ) : (
          <svg className="power-graph" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`${shown.name} power of every nation, turn by turn`}>
            {marks.map((mark) => (
              <g key={mark}>
                <line x1={LEFT} x2={WIDTH - RIGHT} y1={y(mark)} y2={y(mark)} className="power-rule" />
                <text x={LEFT - 6} y={y(mark) + 4} textAnchor="end" className="power-label">
                  {mark.toLocaleString('en-US')}
                </text>
              </g>
            ))}
            <text x={LEFT} y={HEIGHT - 6} className="power-label">
              Turn {from + 1}
            </text>
            <text x={WIDTH - RIGHT} y={HEIGHT - 6} textAnchor="end" className="power-label">
              Turn {from + turns}
            </text>
            {lines.map((line) => (
              <polyline
                key={line.nation}
                fill="none"
                stroke={colorOf(line.nation)}
                strokeWidth={line.nation === game.player ? 3 : 1.75}
                strokeLinejoin="round"
                points={line.values.map((value, k) => `${x(k).toFixed(1)},${y(value).toFixed(1)}`).join(' ')}
              />
            ))}
          </svg>
        )}
        <ul className="power-list">
          {now.map((one) => (
            <li key={one.id} className={one.out ? 'muted' : undefined}>
              <span className="flag-dot" style={{ background: colorOf(one.id) }} aria-hidden="true" />
              <span className="power-name">
                {one.name}
                {one.id === game.player ? ' (you)' : ''}
                {one.out ? ', out of the game' : ''}
                {one.id === team.nation ? ', far ahead' : ''}
              </span>
              <span className="power-now">{one.power.toLocaleString('en-US')}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
