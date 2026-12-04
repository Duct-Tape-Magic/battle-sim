import { useMemo } from 'react'
import { DUG_IN_PERCENT } from '../data/terrain.ts'
import { ownsCity, runsOut, turnsFromLoss } from '../engine/game/game.ts'
import type { GameState } from '../engine/game/game.ts'
import { workName } from '../engine/units/settlers.ts'
import type { Work } from '../engine/units/settlers.ts'
import { isSettlers, numbersOf, unitName, unitWeapon } from '../engine/units/unit.ts'
import type { Build, Unit } from '../engine/units/unit.ts'
import { paintUnit } from '../render/unitArt.ts'
import { trim } from './battleText.ts'
import { Picture } from './UnitGallery.tsx'

interface Props {
  game: GameState
  /** The units on the selected hex. */
  units: readonly Unit[]
  /** The id of the selected unit, or -1. */
  selectedId: number
  onSelect: (id: number) => void
  /** What the selected unit would wreck where it stands, as the words for its button, or '' for nothing. */
  wreckLabel: string
  onWreck: () => void
  /** What the selected unit, if it is Settlers with Movement left, could build where it stands. */
  works: readonly Work[]
  onWork: (build: Build) => void
  /** Why the selected Settlers cannot found a city here, '' if they can, or null if the selected unit is not Settlers. */
  foundBar: string | null
  onFound: () => void
  /** The name of the city the selected Settlers work for on auto, or would if put on it. '' if you hold none. */
  autoCity: string
  onAuto: (auto: boolean) => void
  onDisband: () => void
}

/** The units on the selected hex, one card each. Click one of your own to select it. */
export function UnitCards({
  game,
  units,
  selectedId,
  onSelect,
  wreckLabel,
  onWreck,
  works,
  onWork,
  foundBar,
  onFound,
  autoCity,
  onAuto,
  onDisband,
}: Props) {
  if (units.length === 0) return null
  const owner = game.nations[units[0].owner]
  const mine = units[0].owner === game.player
  const chosen = mine ? units.find((unit) => unit.id === selectedId) : undefined
  return (
    <section className="unit-cards" aria-label="Units on this hex">
      <h3 className="section-title">
        {owner.name} · {units.length === 1 ? '1 unit' : `${units.length} units`}
      </h3>
      {units.map((unit) => (
        <UnitCard
          key={unit.id}
          unit={unit}
          supply={mine ? supplyLine(game, unit) : null}
          color={owner.color}
          selected={unit.id === selectedId}
          onSelect={mine ? onSelect : null}
        />
      ))}
      {chosen && foundBar !== null && (
        <div className="unit-order">
          <div className="order-buttons">
            {works.map((work) => (
              <button key={work.build} type="button" className="button" onClick={() => onWork(work.build)}>
                {work.name} ({work.turns} turns)
              </button>
            ))}
            <button
              type="button"
              className="button"
              disabled={foundBar !== ''}
              title={foundBar === '' ? undefined : `Cannot: ${foundBar}`}
              onClick={onFound}
            >
              Found a city
            </button>
          </div>
          {foundBar !== '' && foundBar !== 'no Movement left' && <span className="muted">No city here: {foundBar}.</span>}
          <label className="check">
            <input
              type="checkbox"
              checked={chosen.tends >= 0}
              disabled={autoCity === ''}
              onChange={(e) => onAuto(e.target.checked)}
            />
            {autoCity === '' ? 'Auto: you hold no city to work for' : `Auto: improve the land of ${autoCity} by themselves`}
          </label>
        </div>
      )}
      {mine && wreckLabel !== '' && (
        <div className="unit-order">
          <button type="button" className="button" onClick={onWreck}>
            {wreckLabel}
          </button>
          <span className="muted">Uses up the unit's Movement for this turn.</span>
        </div>
      )}
      {chosen && (
        <div className="unit-order">
          <button type="button" className="button is-quiet" onClick={onDisband}>
            Disband
          </button>
          <span className="muted">The unit is gone for good, and so is its upkeep.</span>
        </div>
      )}
      {mine && (
        <p className="muted unit-help">
          <span className="mouse-only">
            Click a hex with a green dot to move there, or an enemy ringed in red to attack it. Right-click to move in
            with your own units.
          </span>
          <span className="touch-only">
            Tap a hex with a green dot to move there, or an enemy ringed in red to attack it. Press and hold to move in
            with your own units.
          </span>
        </p>
      )}
    </section>
  )
}

/** What a vehicle's card says about getting home, or null for a unit that needs no supply. */
function supplyLine(game: GameState, unit: Unit): { text: string; urgent: boolean } | null {
  const turns = turnsFromLoss(unit)
  if (turns === null) return null
  if (ownsCity(game, unit.owner, unit.hex)) return { text: 'In your city: supplied', urgent: false }
  if (runsOut(game, unit)) return { text: 'Must reach your city this turn or it is lost', urgent: true }
  return { text: `Must reach your city within ${turns} turns`, urgent: turns <= 3 }
}

function UnitCard({
  unit,
  supply,
  color,
  selected,
  onSelect,
}: {
  unit: Unit
  supply: { text: string; urgent: boolean } | null
  color: number
  selected: boolean
  onSelect: ((id: number) => void) | null
}) {
  const picture = useMemo(() => paintUnit(unit.soldier, unitWeapon(unit), color), [unit.soldier, unit.weapon, color])
  const numbers = numbersOf(unit)
  const body = (
    <>
      <Picture picture={picture} scale={2} label={unitName(unit)} />
      <span className="unit-card-text">
        <span className="unit-card-name">{unitName(unit)}</span>
        <span className="unit-card-line">
          Attack {trim(numbers.attack)} · Defense {trim(numbers.defense)}
        </span>
        <span className={unit.movesLeft > 0 ? 'unit-card-line' : 'unit-card-line muted'}>
          {unit.movesLeft > 0 ? `Movement ${trim(unit.movesLeft)} of ${numbers.movement} left` : 'No Movement left'}
        </span>
        {unit.dugIn && !isSettlers(unit) && <span className="unit-card-line dug-in">Dug in: Defense +{DUG_IN_PERCENT}%</span>}
        {unit.job && (
          <span className="unit-card-line dug-in">
            Building: {workName(unit.job.build).toLowerCase()}, {unit.job.left === 1 ? '1 turn' : `${unit.job.left} turns`} left
          </span>
        )}
        {unit.tends >= 0 && !unit.job && <span className="unit-card-line muted">On auto</span>}
        {supply && <span className={supply.urgent ? 'unit-card-line supply is-urgent' : 'unit-card-line supply'}>{supply.text}</span>}
      </span>
    </>
  )
  if (!onSelect) return <div className="unit-card">{body}</div>
  return (
    <button
      type="button"
      className={selected ? 'unit-card is-selected' : 'unit-card'}
      aria-pressed={selected}
      onClick={() => onSelect(unit.id)}
    >
      {body}
    </button>
  )
}
