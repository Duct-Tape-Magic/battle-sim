import { useEffect } from 'react'
import { POWER_PER_CITIZEN } from '../data/economy.ts'
import { inPlay } from '../engine/game/game.ts'
import type { GameState } from '../engine/game/game.ts'
import { powerHeld, powerLines } from '../engine/game/power.ts'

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

/** A round number at or above this, for the top of the scale: 1, 2 or 5 times a power of ten. */
function ceiling(value: number): number {
  const power = 10 ** Math.floor(Math.log10(Math.max(1, value)))
  for (const step of [1, 2, 5, 10]) if (step * power >= value) return step * power
  return 10 * power
}

/** The power graph: what every nation holds, turn by turn, a line to each in its own color. */
export function PowerDialog({ game, onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const colorOf = (nation: number): string => `#${(game.nations[nation]?.color ?? 0x888888).toString(16).padStart(6, '0')}`
  const { from, lines } = powerLines(game)
  const turns = Math.max(0, ...lines.map((line) => line.values.length))
  const top = ceiling(Math.max(1, ...lines.flatMap((line) => line.values)))
  const x = (k: number): number => LEFT + (turns > 1 ? (k * (WIDTH - LEFT - RIGHT)) / (turns - 1) : 0)
  const y = (value: number): number => HEIGHT - BOTTOM - (value * (HEIGHT - TOP - BOTTOM)) / top
  const now = game.nations
    .map((nation, id) => ({ id, name: nation.name, power: powerHeld(game, id), out: !inPlay(game, id) }))
    .sort((a, b) => b.power - a.power)
  const marks = [0, 0.25, 0.5, 0.75, 1].map((share) => Math.round(share * top))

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
        <h2 className="panel-title">Power</h2>
        <p className="muted">
          What each nation holds: {POWER_PER_CITIZEN} for each citizen of its cities, and for each of its units the Production the unit
          cost.
        </p>
        {turns < 2 ? (
          <p className="muted">The graph begins when two turns have ended{from > 0 ? ` (this game's record starts at turn ${from + 1})` : ''}.</p>
        ) : (
          <svg className="power-graph" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Power of every nation, turn by turn">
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
              </span>
              <span className="power-now">{one.power.toLocaleString('en-US')}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
