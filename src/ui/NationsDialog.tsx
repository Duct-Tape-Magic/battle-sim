import { useEffect, useState } from 'react'
import { Hint } from './Hint.tsx'
import { DIFFICULTIES, personalityDef } from '../data/nations.ts'
import { SUPERPOWER_SHARE } from '../data/economy.ts'
import { discoveryDef } from '../data/discoveries.ts'
import { BROKEN_PEACE_TURNS, TRADE_TURNS } from '../data/nations.ts'
import { peaceBar } from '../engine/ai/diplomacyAi.ts'
import { askTradeBar, takesInTrade } from '../engine/bots/diplomacy.ts'
import { couldTake } from '../engine/diplomacy/trade.ts'
import { GOVERNMENTS } from '../data/governments.ts'
import { peaceWait, powerOf, truceWait, warBar } from '../engine/diplomacy/diplomacy.ts'
import { governmentOf } from '../engine/city/government.ts'
import { hasMet, inPlay, Relation, relationOf, scoreOf } from '../engine/game/game.ts'
import type { GameState } from '../engine/game/game.ts'
import { relationName } from './diplomacyText.ts'

interface Props {
  game: GameState
  /** Nothing may be ordered just now: the rivals are moving, or the game is over. */
  locked: boolean
  onDeclareWar: (nation: number) => void
  onAskPeace: (nation: number) => void
  /** Trade science with a nation: `takes` is the discovery the player takes. */
  onTrade: (nation: number, takes: string) => void
  onClose: () => void
}

/** Every nation the player has met: how strong it is, how the two stand, and the buttons for war and peace. */
export function NationsDialog({ game, locked, onDeclareWar, onAskPeace, onTrade, onClose }: Props) {
  const player = game.player
  /** The nation the player has asked to declare war on, until they say they mean it. */
  const [warOn, setWarOn] = useState(-1)
  /** The nation the player is choosing a trade of science with, and the discovery they have picked to take. */
  const [tradeWith, setTradeWith] = useState(-1)
  const [picked, setPicked] = useState('')

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const rivals = game.nations.map((_, nation) => nation).filter((nation) => nation !== player)
  const met = rivals.filter((nation) => hasMet(game, player, nation))
  const unmet = rivals.filter((nation) => !hasMet(game, player, nation) && inPlay(game, nation)).length
  const level = DIFFICULTIES[game.difficulty]
  const swatch = (nation: number) => (
    <span
      className="flag-dot"
      style={{ background: `#${game.nations[nation].color.toString(16).padStart(6, '0')}` }}
      aria-hidden="true"
    />
  )

  /** How long each government keeps a peace: "a chiefdom can break it at once, a kingdom after 3 turns". */
  const holds = GOVERNMENTS.map((one) => `a ${one.name.toLowerCase()} ${one.peaceHold === 0 ? 'can break it at once' : `after ${one.peaceHold} turns`}`).join(', ')
  /** How long the player and a nation must fight on before they can make peace, since one of them broke the last one, or ''. */
  const noPeace = (nation: number): string => {
    const wait = truceWait(game, player, nation)
    return wait <= 0 ? '' : `No peace for ${wait === 1 ? '1 more turn' : `${wait} more turns`}`
  }
  /** How long the player's own government still holds it to its peace with a nation, in words, or ''. */
  const held = (nation: number): string => {
    const wait = peaceWait(game, player, nation)
    if (wait <= 0) return ''
    return `Your ${governmentOf(game, player).name.toLowerCase()} keeps this peace ${wait === 1 ? '1 more turn' : `${wait} more turns`}`
  }

  return (
    <div
      className="dialog-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="panel dialog nations-dialog" role="dialog" aria-label="Nations">
        <button type="button" className="button square close" onClick={onClose} aria-label="Close the nations">
          ×
        </button>
        <h2 className="panel-title">
          Nations{' '}
          <Hint>
            <p>
              You are at war with a nation until you meet it and make peace. At peace neither of you may attack the other, walk into the
              other's cities or wreck the other's land. A peace made or paid for holds each side by its own government: {holds}. War one
              side declares is war for both. Once a peace is broken, the two cannot make peace again for {BROKEN_PEACE_TURNS} turns. Strength is the Attack and Defense of every unit, and 5 for each city.
            </p>
            <p>
              At peace two nations may trade science: one discovery each. Each takes what it chooses, from what the other knows and it
              could learn now. Two nations trade, or one refuses the other, once in {TRADE_TURNS} turns.
            </p>
            <p>
              A nation whose cities hold {Math.round(SUPERPOWER_SHARE * 100)} in every 100 citizens in the world wins at once. Otherwise
              the game ends when turn 600 ends, and the highest score wins: 20 for each wonder, 10 for each discovery, and 1 for each
              citizen and armed unit. You meet a nation when a unit of yours stands next to one of its units or cities.
            </p>
          </Hint>
        </h2>
        {level && <p className="muted">Difficulty: {level.name}</p>}

        <ul className="nation-list">
          <li>
            <span className="nation-name">
              {swatch(player)} {game.nations[player].name}
              <span className="muted">You</span>
            </span>
            <span className="muted">
              {game.cities[player].length} {game.cities[player].length === 1 ? 'city' : 'cities'} · strength{' '}
              {Math.round(powerOf(game, player))} · score {scoreOf(game, player)}
            </span>
          </li>
          {met.map((nation) => {
            const one = game.nations[nation]
            const alive = inPlay(game, nation)
            const cities = game.cities[nation].length
            const atPeace = relationOf(game, player, nation) === Relation.Peace
            const bar = atPeace ? warBar(game, player, nation) : peaceBar(game, nation)
            const tradeBar = atPeace && alive ? askTradeBar(game, nation) : 'only at peace'
            const choices = tradeBar === '' ? couldTake(game, player, nation) : []
            const takes = choices.includes(picked) ? picked : (choices[0] ?? '')
            const theirs = tradeBar === '' ? takesInTrade(game, nation, player) : null
            return (
              <li key={nation} className={alive ? undefined : 'is-gone'}>
                <span className="nation-name">
                  {swatch(nation)} {one.name}
                  <span className="muted">
                    {one.leader === '' ? '' : `${one.leader} · `}
                    {personalityDef(one.personality).name}
                  </span>
                </span>
                {alive ? (
                  <>
                    <span className="muted">
                      {cities} {cities === 1 ? 'city' : 'cities'} · strength {Math.round(powerOf(game, nation))} · score{' '}
                      {scoreOf(game, nation)}
                    </span>
                    <span className={atPeace ? 'nation-relation' : 'nation-relation is-war'}>{relationName(game, nation)}</span>
                    {atPeace && held(nation) !== '' && <span className="muted nation-held">{held(nation)}</span>}
                    {!atPeace && noPeace(nation) !== '' && <span className="muted nation-held">{noPeace(nation)}</span>}
                    <span className="nation-action">
                      {atPeace ? (
                        warOn === nation ? (
                          <>
                            <button
                              type="button"
                              className="button"
                              disabled={locked || bar !== ''}
                              onClick={() => {
                                onDeclareWar(nation)
                                setWarOn(-1)
                              }}
                            >
                              Declare war now
                            </button>
                            <button type="button" className="button is-quiet" onClick={() => setWarOn(-1)}>
                              Keep the peace
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="button"
                              disabled={locked || tradeBar !== ''}
                              title={tradeBar === '' ? 'One discovery each' : `Cannot: ${tradeBar}`}
                              onClick={() => {
                                setTradeWith(tradeWith === nation ? -1 : nation)
                                setPicked('')
                              }}
                            >
                              Trade science
                            </button>
                            <button
                              type="button"
                              className="button is-quiet"
                              disabled={locked || bar !== ''}
                              title={bar === '' ? undefined : `Cannot: ${bar}`}
                              onClick={() => setWarOn(nation)}
                            >
                              Declare war
                            </button>
                          </>
                        )
                      ) : (
                        <button
                          type="button"
                          className="button"
                          disabled={locked || bar !== ''}
                          title={bar === '' ? 'Its ruler answers at once' : `Cannot: ${bar}`}
                          onClick={() => onAskPeace(nation)}
                        >
                          Ask for peace
                        </button>
                      )}
                    </span>
                    {tradeWith === nation && tradeBar === '' && takes !== '' && theirs !== null && (
                      <span className="nation-trade">
                        <label>
                          You take{' '}
                          <select value={takes} onChange={(e) => setPicked(e.target.value)}>
                            {choices.map((key) => (
                              <option key={key} value={key}>
                                {discoveryDef(key).name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <span className="muted">
                          {one.name} takes {discoveryDef(theirs).name}
                        </span>
                        <button
                          type="button"
                          className="button primary"
                          disabled={locked}
                          onClick={() => {
                            onTrade(nation, takes)
                            setTradeWith(-1)
                          }}
                        >
                          Trade
                        </button>
                        <button type="button" className="button is-quiet" onClick={() => setTradeWith(-1)}>
                          Cancel
                        </button>
                      </span>
                    )}
                  </>
                ) : (
                  <span className="muted">Destroyed</span>
                )}
              </li>
            )
          })}
        </ul>
        <p className="muted">
          {unmet === 0
            ? 'You have met every nation.'
            : `${unmet === 1 ? '1 nation' : `${unmet} nations`} not met yet.`}
        </p>
      </div>
    </div>
  )
}
