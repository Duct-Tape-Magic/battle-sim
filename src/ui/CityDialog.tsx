import { useEffect } from 'react'
import { CITY_SIZES } from '../data/cities.ts'
import { workedOf } from '../engine/city/city.ts'
import { unitName } from '../engine/units/unit.ts'
import type { Unit } from '../engine/units/unit.ts'
import { Buildings, CityFacts, LandMap, Market, Recruiting, sizeOf } from './CityPanel.tsx'
import type { CityProps } from './CityPanel.tsx'

interface Props extends CityProps {
  /** The city's name, and whether it is the nation's capital. */
  name: string
  capital: boolean
  /** The player's units standing in the city. */
  units: readonly Unit[]
  /** Close the window with one of those units selected, ready for orders. */
  onSelectUnit: (id: number) => void
  /** Step to the player's previous or next city. Missing when this is the only one. */
  onPrevious?: () => void
  onNext?: () => void
  onClose: () => void
}

/** One citizen in the row: at work on the land, or with no hex to work. */
function Citizen({ working }: { working: boolean }) {
  return (
    <svg
      className={working ? 'citizen is-working' : 'citizen'}
      viewBox="0 0 10 16"
      role="img"
      aria-label={working ? 'A citizen at work' : 'A citizen with no hex to work'}
    >
      <rect x="3" y="0" width="4" height="4" className="citizen-head" />
      <rect x="2" y="5" width="6" height="6" className="citizen-body" />
      <rect x="2" y="11" width="2" height="5" className="citizen-legs" />
      <rect x="6" y="11" width="2" height="5" className="citizen-legs" />
    </svg>
  )
}

/**
 * The window of a city of the player's own, opened by clicking the city:
 * its land and citizens on the left, its figures and buildings in the
 * middle, and what it can raise and trade on the right (PLAN.md, section
 * 0.3). Esc closes it, and the arrow keys step through the player's cities.
 */
export function CityDialog(props: Props) {
  const { ground, town, name, capital, units, onSelectUnit, onPrevious, onNext, onClose } = props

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
  const working = workedOf(ground, town).length
  return (
    <div
      className="dialog-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="panel dialog city-dialog" role="dialog" aria-label={`The city of ${name}`}>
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
          <h2 className="panel-title">
            {capital ? '★ ' : ''}
            {name}
          </h2>
          <span className="muted">
            {capital ? 'Your capital · ' : ''}
            {size} · {town.citizens} {town.citizens === 1 ? 'citizen' : 'citizens'}
          </span>
          <div className="spacer" />
          <button type="button" className="button square" onClick={onClose} aria-label="Close the city" title="Close (Esc)">
            ×
          </button>
        </header>

        <div className="city-columns">
          <section className="city-column" aria-label="Land and citizens">
            <LandMap {...props} />
            <h3 className="section-title">Citizens</h3>
            <div className="citizen-row">
              {Array.from({ length: town.citizens }, (_, k) => (
                <Citizen key={k} working={k < working} />
              ))}
            </div>
            <p className="muted">
              {working} at work on the land
              {town.citizens > working ? `, ${town.citizens - working} with no hex to work` : ''}. Each citizen pays tax.
            </p>
          </section>

          <section className="city-column" aria-label="Figures and buildings">
            <h3 className="section-title">The city</h3>
            <CityFacts {...props} />
            <Buildings {...props} />
          </section>

          <section className="city-column" aria-label="Units and market">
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
                      <span className="muted">{unit.movesLeft > 0 ? ' · can move' : ' · has moved'}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Recruiting {...props} />
            <Market {...props} />
          </section>
        </div>
      </div>
    </div>
  )
}
