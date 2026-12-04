import type { BattleReport } from '../engine/units/battle.ts'
import { battleText } from './battleText.ts'

interface Props {
  report: BattleReport
  /** The nation the person at the screen plays. */
  player: number
  /** What the defender's hex is, if it is one that saves the rest of a stack: "city" or "fort". */
  shelter: string
  onClose: () => void
}

/** What happened in the last fight: who attacked whom, the numbers, and who was destroyed. */
export function BattleReportCard({ report, player, shelter, onClose }: Props) {
  const text = battleText(report, player, shelter)
  return (
    <section
      className={text.playerWon ? 'panel battle-report is-won' : 'panel battle-report is-lost'}
      aria-label="Battle report"
      aria-live="polite"
    >
      <div className="battle-head">
        <h2 className="battle-title">{text.title}</h2>
        <button type="button" className="button square close" onClick={onClose} aria-label="Close the battle report">
          ×
        </button>
      </div>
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
    </section>
  )
}
