import { useEffect } from 'react'
import { Hint } from './Hint.tsx'
import { FIGHTERS_FOUR, soldierDef, TRAIN_TURNS, TRAININGS, Training } from '../data/soldiers.ts'
import type { GameState } from '../engine/game/game.ts'
import { drillLeft, drillOf } from '../engine/units/training.ts'

interface Props {
  game: GameState
  /** Nothing may be ordered just now: the rivals are moving, or the game is over. */
  locked: boolean
  onTrain: (soldier: number) => void
  onClose: () => void
}

/** What a nation has of one type, in words: "2 Conscripts, 1 Veteran", or "none yet". */
export function levelsText(game: GameState, nation: number, soldier: number): string {
  const counts = TRAININGS.map(() => 0)
  for (const unit of game.units) {
    if (unit.owner === nation && unit.soldier === soldier && unit.weapon !== null) counts[unit.training]++
  }
  const parts = TRAININGS.filter((level) => counts[level.id] > 0).map((level) => {
    const count = counts[level.id]
    // "Elite" and "Special Ops" read the same for one unit and for many.
    return `${count} ${count === 1 || level.id >= Training.Elite ? level.name : `${level.name}s`}`
  })
  return parts.length === 0 ? 'none yet' : parts.join(', ')
}

/** The turns until the next unit of a type rises a level if the nation trains it, or 0 if none can rise. */
export function nextRise(game: GameState, nation: number, soldier: number): number {
  let least = 0
  for (const unit of game.units) {
    if (unit.owner !== nation || unit.soldier !== soldier || unit.weapon === null) continue
    const left = drillLeft(unit)
    if (left > 0 && (least === 0 || left < least)) least = left
  }
  return least
}

/** The training switch: which of the four types the player's nation trains now. */
export function TrainingDialog({ game, locked, onTrain, onClose }: Props) {
  const player = game.player
  const now = drillOf(game, player)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="dialog-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="panel dialog government-dialog" role="dialog" aria-label="Training">
        <button type="button" className="button square close" onClick={onClose} aria-label="Close the training">
          ×
        </button>
        <h2 className="panel-title">
          Training{' '}
          <Hint>
            Your nation trains one type of soldier at a time. Every unit of that type rises a level after {TRAIN_TURNS} turns of training:
            Conscripts to Regulars, Regulars to Veterans, Veterans to Elite. A unit keeps the turns it has trained when you turn to another
            type. Training costs nothing. A unit also rises a level for every 2 fights it wins.
          </Hint>
        </h2>
        <ul className="building-list">
          {FIGHTERS_FOUR.map((id) => {
            const type = soldierDef(id)
            const current = id === now
            const rise = nextRise(game, player, id)
            return (
              <li key={id} className={current ? 'is-current' : undefined}>
                <span className="building-name">
                  {type.name}
                  {current && <span className="muted"> in training now</span>}
                </span>
                <span className="muted building-effect">
                  You have: {levelsText(game, player, id)}.
                  {rise > 0 && ` ${current ? 'The next rises' : 'Trained, the next would rise'} in ${rise === 1 ? '1 turn' : `${rise} turns`}.`}
                </span>
                {!current && (
                  <button type="button" className="button" disabled={locked} onClick={() => onTrain(id)}>
                    Train {type.name}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
