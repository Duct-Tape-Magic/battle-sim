import { useEffect, useState } from 'react'
import { DIFFICULTIES, personalityDef } from '../data/nations.ts'
import { peaceBar } from '../engine/ai/diplomacyAi.ts'
import { powerOf, warBar } from '../engine/diplomacy/diplomacy.ts'
import { chosenGovernment, revolutionOf } from '../engine/city/government.ts'
import { wondersOf } from '../engine/city/wonders.ts'
import { hasMet, inPlay, Relation, relationOf, scoreOf } from '../engine/game/game.ts'
import { scienceOf } from '../engine/science/science.ts'
import { hasEmbassy } from '../engine/units/errands.ts'
import type { GameState } from '../engine/game/game.ts'
import { relationName } from './diplomacyText.ts'

interface Props {
  game: GameState
  /** Nothing may be ordered just now: the rivals are moving, or the game is over. */
  locked: boolean
  onDeclareWar: (nation: number) => void
  onAskPeace: (nation: number) => void
  onClose: () => void
}

/** Every nation the player has met: how strong it is, how the two stand, and the buttons for war and peace. */
export function NationsDialog({ game, locked, onDeclareWar, onAskPeace, onClose }: Props) {
  const player = game.player
  /** The nation the player has asked to declare war on, until they say they mean it. */
  const [warOn, setWarOn] = useState(-1)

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

  /** What the player's embassy with a nation reports, or that there is none. */
  const embassy = (nation: number): string => {
    if (!hasEmbassy(game, player, nation)) return 'No embassy'
    const rule = revolutionOf(game, nation) ? 'In revolution' : chosenGovernment(game, nation).name
    const wonders = wondersOf(game, nation).length
    const wars = game.nations
      .map((other, id) => ({ name: other.name, id }))
      .filter((other) => other.id !== nation && other.id !== player && inPlay(game, other.id) && hasMet(game, nation, other.id))
      .filter((other) => relationOf(game, nation, other.id) === Relation.War)
      .map((other) => other.name)
    return `Embassy: ${rule} · money ${game.treasury[nation] ?? 0} · ${scienceOf(game, nation).known.length} discoveries · ${
      wonders === 1 ? '1 wonder' : `${wonders} wonders`
    }${wars.length > 0 ? ` · at war with ${wars.join(', ')}` : ''}`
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
        <h2 className="panel-title">Nations</h2>
        <p className="muted">
          You are at war with a nation until you meet it and make peace. At peace neither of you may attack the other,
          walk into the other's cities or wreck the other's land; either may declare war again. Strength is the Attack
          and Defense of every unit, and 5 for each city.{level ? ` Difficulty: ${level.name}.` : ''}
        </p>
        <p className="muted">
          A nation whose cities hold 95 in every 100 citizens in the world wins at once. Otherwise the game
          ends when turn 600 ends, and the highest score wins: 20 for each wonder,
          10 for each discovery, and 1 for each citizen and armed unit. An envoy sent to a nation's city can open
          an embassy: this screen then shows how that nation is ruled, its money, what it knows and whom it fights.
        </p>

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
                    <span className="muted nation-embassy">{embassy(nation)}</span>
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
                          <button
                            type="button"
                            className="button is-quiet"
                            disabled={locked || bar !== ''}
                            title={bar === '' ? undefined : `Cannot: ${bar}`}
                            onClick={() => setWarOn(nation)}
                          >
                            Declare war
                          </button>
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
            : `${unmet === 1 ? '1 nation is' : `${unmet} nations are`} out there that you have not met. You meet a nation when a unit of yours stands next to one of its units or cities.`}
        </p>
      </div>
    </div>
  )
}
