import { useState } from 'react'
import { discoveryDef } from '../data/discoveries.ts'
import { canPay } from '../engine/diplomacy/diplomacy.ts'
import { couldTake } from '../engine/diplomacy/trade.ts'
import type { GameState, Talk } from '../engine/game/game.ts'
import { talkText } from './diplomacyText.ts'

interface Props {
  game: GameState
  talk: Talk
  /** `takes`: for a trade of science, the discovery the player takes. */
  onAnswer: (from: number, yes: boolean, takes?: string) => void
}

/** A rival's ruler has said something to the player. Nothing else can be done until it is answered. */
export function TalkDialog({ game, talk, onAnswer }: Props) {
  const words = talkText(game, talk)
  // For a trade of science: what the player could take, and what they have picked.
  const choices = talk.kind === 'trade' ? couldTake(game, game.player, talk.from) : []
  const [picked, setPicked] = useState('')
  const takes = choices.includes(picked) ? picked : (choices[0] ?? '')
  const able = canPay(game, talk) && (talk.kind !== 'trade' || takes !== '')
  const color = `#${(game.nations[talk.from]?.color ?? 0).toString(16).padStart(6, '0')}`
  return (
    <div className="dialog-backdrop talk-backdrop">
      <div className="panel dialog talk-dialog" role="alertdialog" aria-label={words.title}>
        <h2 className="panel-title">
          <span className="flag-dot" style={{ background: color }} aria-hidden="true" /> {words.title}
        </h2>
        <p>{words.text}</p>
        {talk.kind === 'trade' && choices.length > 0 && (
          <label className="field">
            <span className="field-label">You take</span>
            <select value={takes} onChange={(e) => setPicked(e.target.value)}>
              {choices.map((key) => (
                <option key={key} value={key}>
                  {discoveryDef(key).name}
                </option>
              ))}
            </select>
          </label>
        )}
        {words.yes !== '' && !able && talk.kind !== 'trade' && (
          <p className="is-warning">You have {game.treasury[game.player] ?? 0}: not enough to pay.</p>
        )}
        <div className="dialog-actions">
          <button type="button" className="button" onClick={() => onAnswer(talk.from, false)}>
            {words.no}
          </button>
          {words.yes !== '' && (
            <button type="button" className="button primary" disabled={!able} onClick={() => onAnswer(talk.from, true, talk.kind === 'trade' ? takes : undefined)}>
              {words.yes}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
