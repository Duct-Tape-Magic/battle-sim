import { useEffect } from 'react'
import { Hint } from './Hint.tsx'
import { AGE_PRICES, AGES, CATCH_UP_PERCENT, DISCOVERIES, discoveryDef, priceOfDiscovery } from '../data/discoveries.ts'
import { budgetOf, ratesOf } from '../engine/city/city.ts'
import type { GameState, Ground } from '../engine/game/game.ts'
import { bringsOf, discoveryCost, leadsTo, openDiscoveries, scienceOf } from '../engine/science/science.ts'

interface Props {
  ground: Ground
  game: GameState
  /** Nothing may be ordered just now: the rivals are moving, or the game is over. */
  locked: boolean
  /** Set what the player's scholars work toward. */
  onResearch: (key: string) => void
  onClose: () => void
}

/** "3 turns", "1 turn". */
function turns(count: number): string {
  return count === 1 ? '1 turn' : `${count} turns`
}

/**
 * The Science window: what the player's scholars work toward and how far
 * along they are, the discoveries open to them with what each brings, and
 * everything the nation knows, age by age (PLAN.md, section 0.3). Esc closes it.
 */
export function ScienceDialog({ ground, game, locked, onResearch, onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const nation = game.player
  const science = scienceOf(game, nation)
  const open = openDiscoveries(game, nation)
  const cost = discoveryCost(game, nation)
  const made = budgetOf(ground, game, nation).science
  const rates = ratesOf(game, nation)
  const left = Math.max(0, cost - science.beakers)
  const when = made > 0 ? turns(Math.max(1, Math.ceil(left / made))) : 'never at this rate'
  const known = new Set(science.known)
  const current = science.researching === null ? null : discoveryDef(science.researching)
  return (
    <div
      className="dialog-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="panel dialog science-dialog" role="dialog" aria-label="Science">
        <button type="button" className="button square close" onClick={onClose} aria-label="Close" title="Close (Esc)">
          ×
        </button>
        <h2 className="panel-title">
          Science{' '}
          <Hint>
            Your cities turn the science share of their Trade into discoveries. Every discovery has a fixed price by its age, whatever you
            learn first: {AGE_PRICES.map((price) => price.toLocaleString('en-US')).join(', ')} science for the six ages in turn. Four at
            the end cost far more: Entrenchment {priceOfDiscovery('entrenchment').toLocaleString('en-US')}, Rocketry{' '}
            {priceOfDiscovery('rocketry').toLocaleString('en-US')}, the jet engine {priceOfDiscovery('jet-engine').toLocaleString('en-US')} and
            Heavy jets {priceOfDiscovery('heavy-jets').toLocaleString('en-US')}. One that the nations you have met already know costs less:{' '}
            {CATCH_UP_PERCENT}% less when all of them know it.
          </Hint>
        </h2>
        <p className="muted">
          Science rate {rates.science}% · {made} science a turn
        </p>

        <h3 className="section-title">Working toward</h3>
        {current ? (
          <>
            <p className="build-now">
              <strong>{current.name}</strong>
              <span className="muted">
                {' '}
                · {Math.min(science.beakers, cost)} of {cost} science · {when}
              </span>
            </p>
            <div className="progress" role="img" aria-label={`${Math.min(science.beakers, cost)} of ${cost} science`}>
              <span style={{ width: `${Math.min(100, (science.beakers / cost) * 100)}%` }} />
            </div>
          </>
        ) : open.length > 0 ? (
          <p className="build-now is-warning">
            Nothing: choose a discovery below
            {science.beakers > 0 ? ` (${science.beakers} stored)` : ''}
          </p>
        ) : (
          <p className="muted">There is nothing left to discover.</p>
        )}

        {open.length > 0 && (
          <>
            <h3 className="section-title">Open to you</h3>
            <ul className="official-list discovery-list">
              {open.map((one) => {
                const brings = bringsOf(one.key)
                const leads = leadsTo(one.key)
                const chosen = science.researching === one.key
                // Its own price: what is stored counts toward whichever is chosen.
                const price = discoveryCost(game, nation, one.key)
                const toGo = Math.max(0, price - science.beakers)
                return (
                  <li key={one.key} className={chosen ? 'is-current' : undefined}>
                    <span className="official-name">
                      {one.name}
                      <span className="muted">
                        {AGES[one.age - 1]?.name ?? ''} · {price.toLocaleString('en-US')} science
                        {made > 0 ? ` · ${turns(Math.max(1, Math.ceil(toGo / made)))}` : ''}
                      </span>
                    </span>
                    <span className="official-does">
                      {brings.length > 0 ? `Brings: ${brings.join(', ')}.` : 'Brings nothing by itself.'}
                    </span>
                    {leads.length > 0 && (
                      <span className="official-does muted">
                        Leads to:{' '}
                        {leads
                          .map((next) => {
                            const others = next.needs.filter((need) => need !== one.key && !known.has(need))
                            return others.length > 0
                              ? `${next.name} (with ${others.map((need) => discoveryDef(need).name).join(' and ')})`
                              : next.name
                          })
                          .join(', ')}
                        .
                      </span>
                    )}
                    <span className="official-action">
                      <button type="button" className="button" disabled={locked || chosen} onClick={() => onResearch(one.key)}>
                        {chosen ? 'In work' : 'Work toward this'}
                      </button>
                    </span>
                  </li>
                )
              })}
            </ul>
            <p className="muted">What is stored carries over when you change what you work toward.</p>
          </>
        )}

        <h3 className="section-title">What you know</h3>
        <ul className="fact-list">
          {AGES.map((age) => {
            const all = DISCOVERIES.filter((one) => one.age === age.id)
            const have = all.filter((one) => known.has(one.key))
            if (have.length === 0) return null
            return (
              <li key={age.id} className={have.length === all.length ? 'is-done' : undefined}>
                <span className="fact-name">
                  {age.name}
                  <span className="muted">
                    {' '}
                    {have.length} of {all.length}
                  </span>
                </span>
                <span className="fact-text">{have.map((one) => one.name).join(', ')}</span>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
