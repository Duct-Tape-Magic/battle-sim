import { useEffect, useState } from 'react'
import { SEATS, TACTICS, TACTICS_NOW } from '../data/cabinet.ts'
import { turnName } from '../data/economy.ts'
import {
  ageOf,
  cabinetOf,
  feeOf,
  hireBar,
  ledBy,
  ledInPerson,
  nearRetiring,
  rankOf,
  salariesOf,
  salaryOf,
} from '../engine/cabinet/cabinet.ts'
import type { Official } from '../engine/cabinet/cabinet.ts'
import type { GameState } from '../engine/game/game.ts'
import { unitName } from '../engine/units/unit.ts'
import { doesText, specialtyText } from './cabinetText.ts'

interface Props {
  game: GameState
  /** Nothing may be ordered just now: the enemy is moving, or the game is over. */
  locked: boolean
  onHire: (id: number) => void
  onDismiss: (id: number) => void
  onClose: () => void
}

/** The player's general staff: who serves on it, who could, and the tactics its generals have developed. */
export function CabinetDialog({ game, locked, onHire, onDismiss, onClose }: Props) {
  const nation = game.player
  const cabinet = cabinetOf(game, nation)
  /** The general the player has asked to dismiss, until they say they mean it. */
  const [leaving, setLeaving] = useState(-1)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const empty = SEATS - cabinet.officials.length

  /** What a general in office leads now. */
  const work = (official: Official) => {
    const led = ledBy(game, nation, official.id)
    const own = ledInPerson(game, nation, official.id)
    const through = led - (own ? 1 : 0)
    const parts: string[] = []
    if (own) parts.push(`leads ${unitName(own)} in person`)
    if (through > 0) parts.push(`${through === 1 ? '1 unit' : `${through} units`} through subordinates`)
    return (
      <span className="official-work muted">
        {parts.length > 0 ? `Now: ${parts.join(', and ')}.` : 'Leads no unit. Give a unit a commander on its card.'}
      </span>
    )
  }

  return (
    <div
      className="dialog-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="panel dialog cabinet-dialog" role="dialog" aria-label="General staff">
        <button type="button" className="button square close" onClick={onClose} aria-label="Close the general staff">
          ×
        </button>
        <h2 className="panel-title">General staff</h2>
        <p className="muted">
          {cabinet.officials.length} of {SEATS} seats filled · salaries {salariesOf(game, nation)} a turn · new candidates
          on {turnName(cabinet.refreshAt).toLowerCase()}. A general leads one unit in person and any number through
          subordinates, and develops a tactic for the whole nation at level 5.
        </p>

        <h3 className="section-title">In office</h3>
        {cabinet.officials.length === 0 && <p className="muted">You have no general yet.</p>}
        <ul className="official-list">
          {cabinet.officials.map((official) => (
            <li key={official.id}>
              <span className="official-name">
                {official.name}
                <span className="muted">
                  General, {ageOf(official, game.turn)} · {specialtyText(official)} · paid {salaryOf(official)} a turn
                </span>
              </span>
              <span className="official-does">{doesText(official)}</span>
              {work(official)}
              {nearRetiring(official, game.turn) && (
                <span className="is-warning">
                  {ageOf(official, game.turn) >= 55 ? 'May retire at any time.' : 'May retire soon.'}
                </span>
              )}
              {leaving === official.id ? (
                <span className="official-action">
                  <button
                    type="button"
                    className="button"
                    disabled={locked}
                    onClick={() => {
                      onDismiss(official.id)
                      setLeaving(-1)
                    }}
                  >
                    Dismiss for good
                  </button>
                  <button type="button" className="button is-quiet" onClick={() => setLeaving(-1)}>
                    Keep
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  className="button is-quiet official-action"
                  disabled={locked}
                  onClick={() => setLeaving(official.id)}
                >
                  Dismiss
                </button>
              )}
            </li>
          ))}
        </ul>
        <p className="muted">
          {empty === 0
            ? 'Every seat is filled. Dismiss someone to make room.'
            : `${empty === 1 ? '1 seat is' : `${empty} seats are`} empty.`}
        </p>

        <h3 className="section-title">Candidates</h3>
        {cabinet.candidates.length === 0 && <p className="muted">Nobody is waiting. New candidates come on {turnName(cabinet.refreshAt).toLowerCase()}.</p>}
        <ul className="official-list">
          {cabinet.candidates.map((candidate) => {
            const bar = hireBar(game, nation, candidate.id)
            return (
              <li key={candidate.id}>
                <span className="official-name">
                  {candidate.name}
                  <span className="muted">
                    General, {ageOf(candidate, game.turn)} · {specialtyText(candidate)}
                  </span>
                </span>
                <span className="official-does">{doesText(candidate)}</span>
                <span className="official-action">
                  <button
                    type="button"
                    className="button"
                    disabled={locked || bar !== ''}
                    title={bar === '' ? undefined : `Cannot: ${bar}`}
                    onClick={() => onHire(candidate.id)}
                  >
                    Hire for {feeOf(candidate)}
                  </button>
                  <span className="muted">then {salaryOf(candidate)} a turn</span>
                </span>
              </li>
            )
          })}
        </ul>

        <h3 className="section-title">Tactics</h3>
        <ul className="fact-list">
          {TACTICS_NOW.map((id) => {
            const tactic = TACTICS[id]
            const done = cabinet.tactics.includes(id)
            const by = cabinet.officials.filter((one) => one.trait === id)
            const state = done
              ? 'developed'
              : by.length > 0
                ? `${by.map((one) => `${one.name} (level ${rankOf(one)})`).join(', ')} will develop it at level 5`
                : 'no general of yours brings it'
            return (
              <li key={id} className={done ? 'is-done' : undefined}>
                <span className="fact-name">{tactic.name}</span> <span className="muted">{state}</span>
                <span className="fact-text muted">{tactic.gain}.</span>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
