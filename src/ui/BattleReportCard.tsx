import type { BattleReport } from '../engine/units/battle.ts'
import { battleText } from './battleText.ts'

/** Something that happened besides a fight, such as a city changing hands. */
export interface News {
  readonly text: string
  /** Good for the player, or bad. */
  readonly good: boolean
}

interface Props {
  /** What else happened, told before the fights. */
  news: readonly News[]
  /** The fights to report, in the order they were fought. */
  reports: readonly BattleReport[]
  /** The nation the person at the screen plays. */
  player: number
  /** What the defender's hex is, if it is one that saves the rest of a stack: "city" or "fort". */
  shelterOf: (report: BattleReport) => string
  /** The name of the city a fight's captured weapons went to, or '' if none were taken. */
  depotOf: (report: BattleReport) => string
  /** The names of the nations, by their numbers. */
  nations: readonly string[]
  onClose: () => void
}

/**
 * What happened in the last fight, or in every fight of the rivals' turn:
 * who attacked whom, the numbers, and who was destroyed.
 */
export function BattleReportCard({ news, reports, player, shelterOf, depotOf, nations, onClose }: Props) {
  if (reports.length === 0 && news.length === 0) return null
  const texts = reports.map((report) => battleText(report, player, shelterOf(report), depotOf(report), nations))
  const good = [...news.map((item) => item.good), ...texts.map((text) => text.playerWon)]
  const tone = good.every((one) => one) ? 'is-won' : good.every((one) => !one) ? 'is-lost' : ''
  return (
    <section className={`panel battle-report ${tone}`} aria-label="Battle report" aria-live="polite">
      <button type="button" className="button square close" onClick={onClose} aria-label="Close the report">
        ×
      </button>
      {news.map((item, index) => (
        <article key={`news ${index}`} className={item.good ? 'battle is-short is-won' : 'battle is-short is-lost'}>
          <p className="battle-line battle-outcome">{item.text}</p>
        </article>
      ))}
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
        : // Several fights, as after the rivals' turn: each in short.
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
