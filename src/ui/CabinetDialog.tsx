import { useEffect, useState } from 'react'
import {
  INVENTIONS,
  inventionDef,
  OfficialKind,
  PORTFOLIOS,
  PORTFOLIOS_NOW,
  Portfolio,
  quirkDef,
  SEATS,
  TACTICS,
  TACTICS_NOW,
} from '../data/cabinet.ts'
import { turnName } from '../data/economy.ts'
import {
  advocateBonus,
  ageOf,
  cabinetOf,
  feeOf,
  has,
  hireBar,
  ledBy,
  ledInPerson,
  nearRetiring,
  openInventions,
  rankOf,
  salariesOf,
  salaryOf,
  turnsLeft,
  workNeeded,
  workOf,
} from '../engine/cabinet/cabinet.ts'
import type { Official } from '../engine/cabinet/cabinet.ts'
import type { GameState } from '../engine/game/game.ts'
import { unitName } from '../engine/units/unit.ts'
import { trim } from './battleText.ts'
import { doesText, kindName, specialtyText } from './cabinetText.ts'

interface Props {
  game: GameState
  /** Nothing may be ordered just now: the enemy is moving, or the game is over. */
  locked: boolean
  onHire: (id: number) => void
  onDismiss: (id: number) => void
  /** Put an inventor on an invention, by its key, or on nothing. */
  onProject: (id: number, key: string | null) => void
  onClose: () => void
}

/** The player's War Cabinet: who sits in it, who could, and what its inventors and generals have done. */
export function CabinetDialog({ game, locked, onHire, onDismiss, onProject, onClose }: Props) {
  const nation = game.player
  const cabinet = cabinetOf(game, nation)
  /** The official the player has asked to dismiss, until they say they mean it. */
  const [leaving, setLeaving] = useState(-1)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const empty = SEATS - cabinet.officials.length
  const open = openInventions(game, nation)

  /** What an official in office is doing now. */
  const work = (official: Official) => {
    if (official.kind === OfficialKind.Inventor) {
      return (
        <label className="official-work">
          <span className="muted">Works on</span>
          <select
            value={official.project ?? ''}
            disabled={locked}
            onChange={(e) => onProject(official.id, e.target.value === '' ? null : e.target.value)}
          >
            <option value="">Nothing</option>
            {open.map((invention) => {
              // How long this inventor would take alone, from where the work stands.
              const left = workNeeded(game, nation, invention) - (cabinet.progress[invention.key] ?? 0)
              const turns = Math.max(1, Math.ceil(left / workOf(official, invention)))
              return (
                <option key={invention.key} value={invention.key}>
                  {invention.name} ({turns} turns alone)
                </option>
              )
            })}
          </select>
          {official.project === null ? (
            open.length > 0 && <span className="is-warning">Idle: give them a project.</span>
          ) : (
            <span className="muted">{progressText(game, official.project)}</span>
          )}
        </label>
      )
    }
    if (official.kind === OfficialKind.General) {
      const led = ledBy(game, nation, official.id)
      const own = ledInPerson(game, nation, official.id)
      const through = led - (own ? 1 : 0)
      const parts: string[] = []
      if (own) parts.push(`leads ${unitName(own)} in person`)
      if (through > 0) parts.push(`${through === 1 ? '1 unit' : `${through} units`} through subordinates`)
      return (
        <span className="official-work muted">
          {parts.length > 0
            ? `Now: ${parts.join(', and ')}.`
            : 'Leads no unit. Give units a commander in a city when you buy them, or on their card.'}
        </span>
      )
    }
    return null
  }

  return (
    <div
      className="dialog-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="panel dialog cabinet-dialog" role="dialog" aria-label="War Cabinet">
        <button type="button" className="button square close" onClick={onClose} aria-label="Close the cabinet">
          ×
        </button>
        <h2 className="panel-title">War Cabinet</h2>
        <p className="muted">
          {cabinet.officials.length} of {SEATS} seats filled · salaries {salariesOf(game, nation)} a turn · new candidates
          on {turnName(cabinet.refreshAt).toLowerCase()}. Inventors make new weapons, generals lead units and develop tactics, advocates
          help the whole nation.
        </p>

        <h3 className="section-title">In office</h3>
        <ul className="official-list">
          {cabinet.officials.map((official) => (
            <li key={official.id}>
              <span className="official-name">
                {official.name}
                <span className="muted">
                  {kindName(official.kind)}, {ageOf(official, game.turn)} · {specialtyText(official)} · paid{' '}
                  {salaryOf(official)} a turn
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
                    {kindName(candidate.kind)}, {ageOf(candidate, game.turn)} · {specialtyText(candidate)}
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

        <h3 className="section-title">Inventions</h3>
        <ul className="fact-list">
          {INVENTIONS.map((invention) => {
            const made = cabinet.invented.find((one) => one.key === invention.key)
            const quirk = made ? quirkDef(made.quirk) : null
            let state: string
            if (made) state = `invented by ${made.by}${quirk && quirk.name !== '' ? ` · ${quirk.name}: ${quirk.text}` : ''}`
            else if (invention.needs !== null && !has(cabinet, invention.needs)) {
              state = `needs the ${(inventionDef(invention.needs)?.name ?? invention.needs).toLowerCase()} first`
            } else state = progressText(game, invention.key)
            return (
              <li key={invention.key} className={made ? 'is-done' : undefined}>
                <span className="fact-name">{invention.name}</span> <span className="muted">{state}</span>
              </li>
            )
          })}
        </ul>

        <h3 className="section-title">Tactics</h3>
        <ul className="fact-list">
          {TACTICS_NOW.map((id) => {
            const tactic = TACTICS[id]
            const done = cabinet.tactics.includes(id)
            const by = cabinet.officials.filter((one) => one.kind === OfficialKind.General && one.trait === id)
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

        <h3 className="section-title">Advocates' work</h3>
        <ul className="fact-list">
          {PORTFOLIOS_NOW.map((id) => {
            const bonus = advocateBonus(game, nation, id)
            const figure = id === Portfolio.Morale ? Math.round(bonus) : trim(bonus)
            return (
              <li key={id} className={bonus > 0 ? 'is-done' : undefined}>
                <span className="fact-name">{PORTFOLIOS[id].name}</span>{' '}
                <span className="muted">{bonus > 0 ? `${PORTFOLIOS[id].text.replace('#', String(figure))}.` : 'no advocate'}</span>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

/** How far an invention is along: "12 of 40 done, 7 turns left", or that nobody is at work on it. */
function progressText(game: GameState, key: string): string {
  const cabinet = cabinetOf(game, game.player)
  const invention = inventionDef(key)
  if (!invention) return ''
  const done = trim(cabinet.progress[key] ?? 0)
  const left = turnsLeft(game, game.player, key)
  // A sample of the weapon, taken from an enemy, halves the work.
  const work = workNeeded(game, game.player, invention)
  const sample = work < invention.work ? ' (half the work: you hold one to study)' : ''
  if (left === null) return Number(done) > 0 ? `${done} of ${work} done${sample}, nobody at work on it` : `${work} work${sample}, nobody at work on it`
  return `${done} of ${work} done${sample}, ${left === 1 ? '1 turn' : `${left} turns`} left`
}
