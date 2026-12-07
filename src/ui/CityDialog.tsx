import { useEffect, useState } from 'react'
import { CITY_SIZES } from '../data/cities.ts'
import { isAircraft, isLandUnit, isUnarmed, unitName } from '../engine/units/unit.ts'
import type { Unit } from '../engine/units/unit.ts'
import { BuildChoices, Buildings, BuildNow, Citizens, FoodStore, LandMap, People, Resources, sizeOf } from './CityPanel.tsx'
import type { CityProps } from './CityPanel.tsx'

interface Props extends CityProps {
  /** The city's name, and whether it is the nation's capital. */
  name: string
  capital: boolean
  /** The player's units standing in the city. */
  units: readonly Unit[]
  /** Why nothing may be ordered just now, in words, while the screen is locked. */
  lockedWhy?: string
  /** Close the screen with one of those units selected, ready for orders. */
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
 * store of Food; in the middle its land, and the units that stand in it;
 * on the right what it builds, and its buildings or what it could build
 * instead (PLAN.md, section 0.3). Esc closes it, and the arrow keys step
 * through the player's cities.
 */
export function CityDialog(props: Props) {
  const { town, name, capital, units, lockedWhy, onSelectUnit, onPrevious, onNext, onClose } = props
  // The right-hand side shows the buildings, or the list to choose a new order from. A city with no order starts on the list.
  const [choosing, setChoosing] = useState<{ hex: number; on: boolean }>({ hex: town.hex, on: town.build === null })
  const listShown = choosing.hex === town.hex ? choosing.on : town.build === null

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

        <section className="city-column is-land" aria-label="The city's land and the units in it">
          <div className="city-box">
            <LandMap {...props} />
          </div>
          <div className="city-box">
            <h3 className="section-title">Units here</h3>
            {units.length === 0 ? (
              <p className="muted">No unit of yours stands in the city.</p>
            ) : (
              <ul className="city-units">
                {units.map((unit) => (
                  <li key={unit.id}>
                    <button
                      type="button"
                      className="button is-quiet"
                      onClick={() => onSelectUnit(unit.id)}
                      title="Close the city with this unit selected"
                    >
                      {unitName(unit)}
                      <span className="muted">
                        {unit.fortified
                          ? isLandUnit(unit) && !isUnarmed(unit)
                            ? ' · fortified'
                            : ' · on sentry'
                          : isAircraft(unit)
                            ? unit.movesLeft > 0
                              ? ' · can fly'
                              : ' · has flown'
                            : unit.movesLeft > 0
                              ? ' · can move'
                              : ' · has moved'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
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
