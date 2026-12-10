import { canPay } from '../engine/diplomacy/diplomacy.ts'
import type { GameState, Talk } from '../engine/game/game.ts'
import { talkText } from './diplomacyText.ts'

interface Props {
  game: GameState
  talk: Talk
  onAnswer: (from: number, yes: boolean) => void
}

/** A rival's ruler has said something to the player. Nothing else can be done until it is answered. */
export function TalkDialog({ game, talk, onAnswer }: Props) {
  const words = talkText(game, talk)
  const able = canPay(game, talk)
  const color = `#${(game.nations[talk.from]?.color ?? 0).toString(16).padStart(6, '0')}`
  return (
    <div className="dialog-backdrop talk-backdrop">
      <div className="panel dialog talk-dialog" role="alertdialog" aria-label={words.title}>
        <h2 className="panel-title">
          <span className="flag-dot" style={{ background: color }} aria-hidden="true" /> {words.title}
        </h2>
        <p>{words.text}</p>
        {words.yes !== '' && !able && (
          <p className="is-warning">You have {game.treasury[game.player] ?? 0}: not enough to pay.</p>
        )}
        <div className="dialog-actions">
          <button type="button" className="button" onClick={() => onAnswer(talk.from, false)}>
            {words.no}
          </button>
          {words.yes !== '' && (
            <button type="button" className="button primary" disabled={!able} onClick={() => onAnswer(talk.from, true)}>
              {words.yes}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
