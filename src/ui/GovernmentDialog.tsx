import { useEffect, useState } from 'react'
import { Hint } from './Hint.tsx'
import { discoveryDef } from '../data/discoveries.ts'
import { corruptionOf, GOVERNMENTS, REVOLUTION_TURNS, UNREST_STEP, unrestOf } from '../data/governments.ts'
import { WONDERS } from '../data/wonders.ts'
import { afieldOf, unhappyPerUnit } from '../engine/city/city.ts'
import { chosenGovernment, governmentOf, revolutionBar, revolutionOf } from '../engine/city/government.ts'
import { wonderCity, wonderHolder } from '../engine/city/wonders.ts'
import { hasMet } from '../engine/game/game.ts'
import type { GameState } from '../engine/game/game.ts'
import { knows, rivalKnows } from '../engine/science/science.ts'

interface Props {
  game: GameState
  /** Nothing may be ordered just now: the rivals are moving, or the game is over. */
  locked: boolean
  /** The name of the city on a hex. */
  cityName: (hex: number) => string
  onRevolution: (to: number) => void
  onClose: () => void
}

/** A discovery's name as it reads inside a sentence: "The republic" becomes "the republic". */
function midSentence(name: string): string {
  return name.startsWith('The ') ? `the ${name.slice(4)}` : name
}

/** How the player's nation is ruled, the governments it could change to, and the wonders of the world. */
export function GovernmentDialog({ game, locked, cityName, onRevolution, onClose }: Props) {
  const player = game.player
  /** The government the player has asked to change to, until they say they mean it. */
  const [asked, setAsked] = useState(-1)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const now = chosenGovernment(game, player)
  const revolution = revolutionOf(game, player)
  // The unrest of the nation goes by who rules it now: a chiefdom, while a revolution lasts.
  const ruling = governmentOf(game, player)
  const held = game.cities[player]?.length ?? 0
  const afield = afieldOf(game, player)
  const unrest = unrestOf(ruling, afield)
  const perUnit = unhappyPerUnit(game, player, -1)
  const corrupt = corruptionOf(ruling, held)
  const mine = WONDERS.filter((wonder) => wonderHolder(game, wonder.id) === player).length
  /** Where a wonder stands, in words. */
  const standing = (wonder: number): string => {
    const hex = wonderCity(game, wonder)
    if (hex < 0) return ''
    const holder = wonderHolder(game, wonder)
    if (holder === player) return `Yours, in ${cityName(hex)}`
    // Its city was bombed off the map: nobody has it, and nobody can build it again.
    if (holder < 0) return 'Lost with its city'
    return hasMet(game, player, holder) ? `Built: ${game.nations[holder].name} has it` : 'Built by a nation you have not met'
  }

  return (
    <div
      className="dialog-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="panel dialog government-dialog" role="dialog" aria-label="Government and wonders">
        <button type="button" className="button square close" onClick={onClose} aria-label="Close the government">
          ×
        </button>
        <h2 className="panel-title">
          Government{' '}
          <Hint>
            Changing government takes a revolution: for {REVOLUTION_TURNS} turns the nation is ruled as a chiefdom and makes no science,
            and then the new government begins.
          </Hint>
        </h2>
        <p className="muted">
          {revolution
            ? `Revolution: a ${GOVERNMENTS[revolution.to].name.toLowerCase()} in ${revolution.left === 1 ? '1 turn' : `${revolution.left} turns`}`
            : `Your nation is a ${now.name.toLowerCase()}`}
        </p>
        <p className={unrest > 0 ? 'is-warning' : 'muted'}>
          Army outside your cities: {ruling.peaceUnits === null ? afield : `${afield} of ${ruling.peaceUnits} in peace`}
          {unrest > 0 && ` · ${unrest} more unhappy in every city`}{' '}
          <Hint>
            {ruling.peaceUnits === null
              ? `In a ${ruling.name.toLowerCase()} each military unit outside your cities makes ${perUnit === 1 ? '1 citizen' : `${perUnit} citizens`} unhappy in the city it is homed to${perUnit < ruling.afieldUnhappy ? ', with your Assembly Hall' : ''}. Units standing in a city of yours do not count, nor does a unit with no home.`
              : `A ${ruling.name.toLowerCase()} holds ${ruling.peaceUnits} military units outside its cities in peace. Units standing in a city of yours do not count. Past that, one more citizen is unhappy in every city of yours for every ${UNREST_STEP} units beyond, or part of ${UNREST_STEP}.`}
          </Hint>
        </p>
        <p className={corrupt > 0 ? 'is-warning' : 'muted'}>
          Corruption: {corrupt > 0 ? `${corrupt}% in every city` : 'none'}{' '}
          <Hint>
            A {ruling.name.toLowerCase()} rules {ruling.ruledCities} cities well. Each city beyond takes {ruling.corruption}% of the
            Production and Trade of every city of yours. A Courthouse halves it in its city.
          </Hint>
        </p>
        <ul className="building-list">
          {GOVERNMENTS.map((one) => {
            const current = !revolution && one.id === now.id
            const coming = revolution?.to === one.id
            const known = one.discovery === null || knows(game, player, one.discovery)
            const bar = revolutionBar(game, player, one.id)
            return (
              <li key={one.id} className={current || coming ? 'is-current' : undefined}>
                <span className="building-name">
                  {one.name}
                  {current && <span className="muted"> your government</span>}
                  {coming && <span className="muted"> after the revolution</span>}
                  {!known && one.discovery !== null && <span className="muted"> comes with {midSentence(discoveryDef(one.discovery).name)}</span>}{' '}
                  <Hint label={`What a ${one.name.toLowerCase()} does`}>{one.text}</Hint>
                </span>
                {known && !current && !coming && asked !== one.id && (
                  <button type="button" className="button" disabled={locked || bar !== ''} title={bar === '' ? undefined : `Cannot: ${bar}`} onClick={() => setAsked(one.id)}>
                    Change to it
                  </button>
                )}
                {asked === one.id && (
                  <button
                    type="button"
                    className="button"
                    disabled={locked || bar !== ''}
                    onClick={() => {
                      onRevolution(one.id)
                      setAsked(-1)
                    }}
                  >
                    Start the revolution
                  </button>
                )}
              </li>
            )
          })}
        </ul>

        <h2 className="panel-title">
          Wonders of the world{' '}
          <Hint>
            Each wonder is built once: the first nation to finish it has it, and whoever holds its city holds the wonder. A city builds
            one as it builds anything else, once another nation knows the wonder's discovery too. Each is worth 20 to your score.
          </Hint>
        </h2>
        <p className="muted">
          You hold {mine} of {WONDERS.length}
        </p>
        <ul className="building-list">
          {WONDERS.map((wonder) => {
            const where = standing(wonder.id)
            const known = knows(game, player, wonder.discovery)
            const open = rivalKnows(game, player, wonder.discovery)
            return (
              <li key={wonder.id} className={wonderHolder(game, wonder.id) === player ? 'is-built' : undefined}>
                <span className="building-name">
                  {wonder.name}
                  <span className="muted">
                    {' '}
                    {where !== '' ? where : known ? `${wonder.cost} Production · ${open ? 'not built yet' : `waits for another nation to discover ${midSentence(discoveryDef(wonder.discovery).name)}`}` : `comes with ${midSentence(discoveryDef(wonder.discovery).name)}`}
                  </span>{' '}
                  <Hint label={`What ${wonder.name} does`}>{wonder.text}.</Hint>
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
