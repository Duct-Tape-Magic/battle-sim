import { useEffect, useMemo, useState } from 'react'
import { CITY_SIZES } from '../data/cities.ts'
import { isAircraft, isLandUnit, isUnarmed, unitName, unitWeapon } from '../engine/units/unit.ts'
import type { Unit } from '../engine/units/unit.ts'
import { paintUnit } from '../render/unitArt.ts'
import { Picture } from './UnitGallery.tsx'
import { BuildChoices, Buildings, BuildNow, Citizens, FoodStore, ForestSetting, LandMap, People, Resources, sizeOf } from './CityPanel.tsx'
import type { CityProps } from './CityPanel.tsx'
import { autoBuilds } from '../engine/city/governor.ts'

interface Props extends CityProps {
  /** The city's name, and whether it is the nation's capital. */
  name: string
  capital: boolean
  /** The player's units that the city built, wherever they are, and those of the player's that stand in it. */
  units: readonly Unit[]
  /** Of those units, the ones aboard a support plane: each with the id of its plane. */
  aboard: ReadonlyMap<number, number>
  /** Why nothing may be ordered just now, in words, while the screen is locked. */
  lockedWhy?: string
  /** Close the screen with one of those units selected, ready for orders; the map goes to one that is away. */
  onSelectUnit: (id: number) => void
  /** Step to the player's previous or next city. Missing when this is the only one. */
  onPrevious?: () => void
  onNext?: () => void
  onClose: () => void
}

/**
 * The screen of a city of the player's own, opened by a double click on the city. It
 * covers the whole map. The citizens stand in a row across the top. Below
 * them, on the left, is what the city makes, how its people feel and its
 * store of Food; in the middle its land, and a picture of every unit it
 * built, in the city or out of it, and of the units of other cities that
 * stand in it; on the right what it builds, and its buildings or what it could build
 * instead (PLAN.md, section 0.3). Esc closes it, and the arrow keys step
 * through the player's cities.
 */
export function CityDialog(props: Props) {
  const { town, name, capital, units, lockedWhy, onSelectUnit, onPrevious, onNext, onClose } = props
  // The right-hand side shows the buildings, or the list to choose a new order from. A city with no order starts on the list.
  const [choosing, setChoosing] = useState<{ hex: number; on: boolean }>({ hex: town.hex, on: town.build === null && !autoBuilds(town) })
  const listShown = choosing.hex === town.hex ? choosing.on : town.build === null && !autoBuilds(town)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const target = e.target as HTMLElement | null
      const typing = target !== null && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowLeft' && !typing) onPrevious?.()
      else if (e.key === 'ArrowRight' && !typing) onNext?.()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, onPrevious, onNext])

  const size = CITY_SIZES[sizeOf(town.citizens)].name
  return (
    <div className="city-screen" role="dialog" aria-label={`The city of ${name}`}>
      <header className="city-head">
        <button
          type="button"
          className="button square"
          onClick={onPrevious}
          disabled={!onPrevious}
          aria-label="Your previous city"
          title="Your previous city (Left arrow)"
        >
          ‹
        </button>
        <button
          type="button"
          className="button square"
          onClick={onNext}
          disabled={!onNext}
          aria-label="Your next city"
          title="Your next city (Right arrow)"
        >
          ›
        </button>
        <div className="city-name">
          <h2 className="panel-title">
            {capital ? '★ ' : ''}
            {name}
          </h2>
          <span className="muted">
            {capital ? 'Your capital · ' : ''}
            {size} · {town.citizens} {town.citizens === 1 ? 'citizen' : 'citizens'}
          </span>
        </div>
        <Citizens {...props} />
        <button type="button" className="button square" onClick={onClose} aria-label="Close the city" title="Close (Esc)">
          ×
        </button>
      </header>

      <div className="city-columns">
        <section className="city-column" aria-label="What the city makes, its people and its Food">
          <div className="city-box">
            <Resources {...props} />
          </div>
          <div className="city-box">
            <People {...props} />
          </div>
          <div className="city-box">
            <FoodStore {...props} />
          </div>
        </section>

        <section className="city-column is-land" aria-label="The city's land and its units">
          <div className="city-box">
            <LandMap {...props} />
            {props.mine && <ForestSetting {...props} />}
          </div>
          <div className="city-box">
            <CityUnits units={units} aboard={props.aboard} city={town.hex} color={props.game.nations[props.game.player].color} onSelect={onSelectUnit} />
          </div>
        </section>

        <section className="city-column" aria-label="What the city builds, and its buildings">
          <div className="city-box">
            <BuildNow {...props} choosing={listShown} onChoose={(on) => setChoosing({ hex: town.hex, on })} />
            {lockedWhy && <p className="is-warning">{lockedWhy}</p>}
          </div>
          <div className="city-box is-list">
            {listShown ? <BuildChoices key={town.hex} {...props} /> : <Buildings {...props} />}
          </div>
        </section>
      </div>
    </div>
  )
}

/** What a unit is doing, in a word or two. */
function unitState(unit: Unit): string {
  if (unit.fortified) return isLandUnit(unit) && !isUnarmed(unit) ? 'fortified' : 'on sentry'
  if (unit.job) return 'at work'
  if (isAircraft(unit)) return unit.movesLeft > 0 ? 'can fly' : 'has flown'
  return unit.movesLeft > 0 ? 'can move' : 'has moved'
}

/**
 * The units of a city, each as its picture: those it built that stand in
 * it, those it built that are out of it, and the units of other cities
 * that stand in it. A click on one closes the city with it selected.
 */
function CityUnits({ units, aboard, city, color, onSelect }: { units: readonly Unit[]; aboard: ReadonlyMap<number, number>; city: number; color: number; onSelect: (id: number) => void }) {
  // A unit aboard a support plane is out of the city, wherever the plane is.
  const inside = units.filter((unit) => unit.home === city && unit.hex === city && !aboard.has(unit.id))
  const away = units.filter((unit) => unit.home === city && (unit.hex !== city || aboard.has(unit.id)))
  const guests = units.filter((unit) => unit.home !== city && unit.hex === city)
  const group = (title: string, list: readonly Unit[], none: string, where: string) => (
    <div className="city-unit-group">
      <h4 className="city-unit-title">
        {title} <span className="muted">· {list.length}</span>
      </h4>
      {list.length === 0 ? (
        <p className="muted">{none}</p>
      ) : (
        <ul className="city-unit-row">
          {list.map((unit) => (
            <li key={unit.id}>
              <UnitTile unit={unit} color={color} where={where} state={aboard.has(unit.id) ? 'aboard a plane' : unitState(unit)} onSelect={onSelect} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
  return (
    <>
      <h3 className="section-title">Units</h3>
      <div className="city-unit-groups">
        {group('Built here, in the city', inside, 'None.', 'built here, in the city')}
        {group('Built here, out of the city', away, 'None.', 'built here, out of the city')}
        {guests.length > 0 && group('Built elsewhere, in the city', guests, '', 'built elsewhere, in the city')}
      </div>
    </>
  )
}

/** One unit as the picture it has on the map, with its name and what it is doing under it. */
function UnitTile({ unit, color, where, state, onSelect }: { unit: Unit; color: number; where: string; state: string; onSelect: (id: number) => void }) {
  const picture = useMemo(() => paintUnit(unit.soldier, unitWeapon(unit), color), [unit.soldier, unit.weapon, color])
  const name = unitName(unit)
  return (
    <button
      type="button"
      className="city-unit"
      onClick={() => onSelect(unit.id)}
      title={`${name}, ${where}, ${state}. ${state === 'fortified' || state === 'on sentry' ? 'Click to wake it and close the city with it selected.' : 'Click to close the city with this unit selected.'}`}
    >
      <Picture picture={picture} scale={2} label={`${name}, ${where}`} />
      <span className="city-unit-name">{name}</span>
      <span className="city-unit-state muted">{state}</span>
    </button>
  )
}
