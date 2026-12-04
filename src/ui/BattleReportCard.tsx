import type { BattleReport } from '../engine/units/battle.ts'
import { battleText } from './battleText.ts'

interface Props {
  /** The fights to report, in the order they were fought. */
  reports: readonly BattleReport[]
  /** The nation the person at the screen plays. */
  player: number
  /** What the defender's hex is, if it is one that saves the rest of a stack: "city" or "fort". */
  shelterOf: (report: BattleReport) => string
  onClose: () => void
}

/**
 * What happened in the last fight, or in every fight of the enemy's turn:
 * who attacked whom, the numbers, and who was destroyed.
 */
export function BattleReportCard({ reports, player, shelterOf, onClose }: Props) {
  if (reports.length === 0) return null
  const texts = reports.map((report) => battleText(report, player, shelterOf(report)))
  const tone = texts.every((text) => text.playerWon) ? 'is-won' : texts.every((text) => !text.playerWon) ? 'is-lost' : ''
  return (
    <section className={`panel battle-report ${tone}`} aria-label="Battle report" aria-live="polite">
      <button type="button" className="button square close" onClick={onClose} aria-label="Close the battle report">
        ×
      </button>
      {texts.length === 1
        ? texts.map((text, index) => (
            <article key={index} className={text.playerWon ? 'battle is-won' : 'battle is-lost'}>
              <h2 className="battle-title">{text.title}</h2>
              <p className="battle-line">{text.opening}</p>
              <dl className="battle-numbers">
                <dt>Attack</dt>
                <dd>{text.attack}</dd>
                <dt>Defense</dt>
                <dd>{text.defense}</dd>
                <dt>Attacker's chance</dt>
                <dd>{text.chance}</dd>
              </dl>
              <p className="battle-line battle-outcome">{text.outcome}</p>
            </article>
          ))
        : // Several fights, as after the enemy's turn: each in short.
          texts.map((text, index) => (
            <article key={index} className={text.playerWon ? 'battle is-short is-won' : 'battle is-short is-lost'}>
              {index === 0 && <h2 className="battle-title battle-count">{texts.length} fights</h2>}
              <p className="battle-line battle-outcome">{text.outcome}</p>
              <p className="battle-line battle-detail">
                {text.opening} Attack {text.attack} against Defense {text.defense}: a {text.chance} chance.
              </p>
            </article>
          ))}
    </section>
  )
}
