import { useMemo } from 'react'
import type { GameState } from '../engine/game/game.ts'
import { numbersOf, unitName, unitWeapon } from '../engine/units/unit.ts'
import type { Unit } from '../engine/units/unit.ts'
import { paintUnit } from '../render/unitArt.ts'
import { Picture } from './UnitGallery.tsx'

interface Props {
  game: GameState
  /** The units on the selected hex. */
  units: readonly Unit[]
  /** The id of the selected unit, or -1. */
  selectedId: number
  onSelect: (id: number) => void
}

/** The units on the selected hex, one card each. Click one of your own to select it. */
export function UnitCards({ game, units, selectedId, onSelect }: Props) {
  if (units.length === 0) return null
  const owner = game.nations[units[0].owner]
  const mine = units[0].owner === game.player
  return (
    <section className="unit-cards" aria-label="Units on this hex">
      <h3 className="section-title">
        {owner.name} · {units.length === 1 ? '1 unit' : `${units.length} units`}
      </h3>
      {units.map((unit) => (
        <UnitCard
          key={unit.id}
          unit={unit}
          color={owner.color}
          selected={unit.id === selectedId}
          onSelect={mine ? onSelect : null}
        />
      ))}
      {mine && (
        <p className="muted unit-help">
          <span className="mouse-only">
            Click a marked hex to move there. Right-click to move in with your own units.
          </span>
          <span className="touch-only">Tap a marked hex to move there. Press and hold to move in with your own units.</span>
        </p>
      )}
    </section>
  )
}

function UnitCard({
  unit,
  color,
  selected,
  onSelect,
}: {
  unit: Unit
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
          {unit.movesLeft > 0 ? `Movement ${trim(unit.movesLeft)} of ${numbers.movement} left` : 'Has moved this turn'}
        </span>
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

/** A number with at most one decimal place, and none when it is whole. */
function trim(value: number): string {
  return String(Math.round(value * 10) / 10)
}
