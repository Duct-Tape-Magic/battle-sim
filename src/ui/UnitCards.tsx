import { useMemo, useState } from 'react'
import { DUG_IN_PERCENT } from '../data/terrain.ts'
import { rearmBar, rearmPrice } from '../engine/city/build.ts'
import { ownsCity, runsOut, turnsFromLoss } from '../engine/game/game.ts'
import type { GameState } from '../engine/game/game.ts'
import { weaponsOf } from '../engine/science/science.ts'
import { workName } from '../engine/units/settlers.ts'
import type { Work } from '../engine/units/settlers.ts'
import type { Errand } from '../engine/units/errands.ts'
import { carriesOf, hangarOf, isAircraft, isCaravan, isEnvoy, isLandUnit, isShip, isUnarmed, numbersOf, unitName, unitWeapon } from '../engine/units/unit.ts'
import type { Build, Unit } from '../engine/units/unit.ts'
import { paintUnit } from '../render/unitArt.ts'
import { trim } from './battleText.ts'
import { commandChoices, commandLine, commandValue } from './cabinetText.ts'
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
  /** Give the selected unit a commander: a general's id, or -1 for nobody, in person or through a subordinate. */
  onCommand: (general: number, inPerson: boolean) => void
  /** Give the selected unit, which stands in a city of yours, another weapon you know how to make. */
  onRearm: (weapon: number) => void
  /** What the selected caravan or envoy could do where it stands, each with the words for its button. */
  errands: readonly ErrandLine[]
  onErrand: (errand: Errand, city: number) => void
  /** The cities the selected aircraft could bomb now, each with its name. */
  bombs: readonly { readonly city: number; readonly name: string }[]
  onBomb: (city: number) => void
  /** Nothing may be ordered just now: the enemy is moving, or the game is over. */
  locked: boolean
}

/** Something a caravan or an envoy could do, with the words for its button. */
export interface ErrandLine {
  readonly errand: Errand
  readonly city: number
  readonly label: string
  /** Why it cannot be done, or ''. */
  readonly bar: string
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
  onCommand,
  onRearm,
  errands,
  onErrand,
  bombs,
  onBomb,
  locked,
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
          command={mine ? commandLine(game, unit) : ''}
          sea={seaLine(game, unit, units)}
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
      {chosen && (isCaravan(chosen) || isEnvoy(chosen)) && (
        <div className="unit-order">
          <div className="order-buttons">
            {errands.map((one) => (
              <button
                key={`${one.errand} ${one.city}`}
                type="button"
                className="button"
                disabled={locked || one.bar !== ''}
                title={one.bar === '' ? undefined : `Cannot: ${one.bar}`}
                onClick={() => onErrand(one.errand, one.city)}
              >
                {one.label}
              </button>
            ))}
          </div>
          <span className="muted">
            {errands.length === 0
              ? isCaravan(chosen)
                ? 'A caravan acts on a city it stands in or beside: it helps build a wonder there, or opens a trade route to it from the city that built it.'
                : 'An envoy acts on a city of another nation it stands beside: it opens an embassy, steals a discovery, or stirs the city up.'
              : `Each of these uses the unit up.${errands.some((one) => one.bar !== '') ? ` ${errands.filter((one) => one.bar !== '').map((one) => `${one.label}: ${one.bar}`).join('. ')}.` : ''}`}
          </span>
        </div>
      )}
      {chosen && isAircraft(chosen) && (
        <div className="unit-order">
          {bombs.length > 0 && (
            <div className="order-buttons">
              {bombs.map((one) => (
                <button key={one.city} type="button" className="button" disabled={locked} onClick={() => onBomb(one.city)}>
                  Bomb {one.name}
                </button>
              ))}
            </div>
          )}
          <span className="muted">
            An aircraft flies once a turn, as far as {numbersOf(chosen).movement} hexes from its base. Click an enemy ringed in red to
            attack it: win or lose, the aircraft is back at its base, unless it is shot down.{' '}
            <span className="mouse-only">Right-click</span>
            <span className="touch-only">Press and hold</span> a city or carrier of yours ringed in green to land there instead.
            {bombs.length > 0 ? ' Bombing a city is the same fight against its best defender: a win takes one citizen from the city, and a city with one citizen is gone from the map.' : ''}
          </span>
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
      {chosen && !isUnarmed(chosen) && <Command game={game} unit={chosen} locked={locked} onCommand={onCommand} />}
      {chosen && !isUnarmed(chosen) && ownsCity(game, chosen.owner, chosen.hex) && (
        <Rearm key={chosen.id} game={game} unit={chosen} locked={locked} onRearm={onRearm} />
      )}
      {chosen && (
        <div className="unit-order">
          <button type="button" className="button is-quiet" onClick={onDisband}>
            Disband
          </button>
          <span className="muted">
            The unit is gone for good, and so is its upkeep.
          </span>
        </div>
      )}
      {mine && !(chosen && isAircraft(chosen)) && (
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

/**
 * What a card says of the sea: for a ship that carries soldiers, how many
 * are aboard; for soldiers on a hex with their ships outside a city, that
 * they are aboard. Ships stand only on water and in their own cities, so
 * soldiers beside a ship anywhere else are at sea.
 */
function seaLine(game: GameState, unit: Unit, here: readonly Unit[]): string {
  const atSea = !ownsCity(game, unit.owner, unit.hex) && here.some(isShip)
  if (isAircraft(unit)) return atSea ? 'On an aircraft carrier: goes where it goes' : ''
  if (!isShip(unit)) return atSea ? 'Aboard a ship: steps off onto land beside it' : ''
  if (hangarOf(unit) > 0) {
    const based = here.filter(isAircraft).length
    return atSea ? `A base for ${hangarOf(unit)} aircraft · ${based} here` : `A base for ${hangarOf(unit)} aircraft at sea`
  }
  const carries = carriesOf(unit)
  if (carries === 0) return ''
  if (!atSea) return `Carries ${carries} land units`
  const aboard = here.filter(isLandUnit).length
  const room = here.filter(isShip).reduce((sum, one) => sum + carriesOf(one), 0)
  return here.filter((one) => isShip(one) && carriesOf(one) > 0).length > 1
    ? `Carries ${carries} land units · ${aboard} of ${room} aboard the ships here`
    : `${aboard} of ${carries} land units aboard`
}

/** What a vehicle's card says about getting home, or null for a unit that needs no supply. */
function supplyLine(game: GameState, unit: Unit): { text: string; urgent: boolean } | null {
  const turns = turnsFromLoss(unit)
  if (turns === null) return null
  if (ownsCity(game, unit.owner, unit.hex)) return { text: 'In your city: supplied', urgent: false }
  if (runsOut(game, unit)) return { text: 'Must reach your city this turn or it is lost', urgent: true }
  return { text: `Must reach your city within ${turns} turns`, urgent: turns <= 3 }
}

/** Who leads the selected unit: nobody, a general in person, or a general's subordinate. */
function Command({
  game,
  unit,
  locked,
  onCommand,
}: {
  game: GameState
  unit: Unit
  locked: boolean
  onCommand: (general: number, inPerson: boolean) => void
}) {
  const choices = commandChoices(game, unit.owner, unit)
  if (choices.length < 2) return null
  const now = commandValue(unit.commander, unit.inPerson)
  return (
    <div className="unit-order">
      <label className="unit-select">
        <span className="muted">Commander</span>
        <select
          value={choices.some((choice) => choice.value === now) ? now : 'none'}
          disabled={locked}
          onChange={(e) => {
            const choice = choices.find((one) => one.value === e.target.value)
            if (choice) onCommand(choice.general, choice.inPerson)
          }}
        >
          {choices.map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.label}
            </option>
          ))}
        </select>
      </label>
      <span className="muted">A new commander's bonus starts with your next turn.</span>
    </div>
  )
}

/** Give the selected unit, which stands in a city of yours, another weapon the nation knows how to make. */
function Rearm({
  game,
  unit,
  locked,
  onRearm,
}: {
  game: GameState
  unit: Unit
  locked: boolean
  onRearm: (weapon: number) => void
}) {
  const [picked, setPicked] = useState(-1)
  // Every weapon the nation can make, the unit's own aside, in the order of the weapons table.
  // A ship is re-armed as a ship, an aircraft as an aircraft, and soldiers with anything else.
  const weapons = weaponsOf(game, unit.owner).filter(
    (weapon) => weapon.id !== unit.weapon && (weapon.travel === 'sea') === isShip(unit) && (weapon.travel === 'air') === isAircraft(unit),
  )
  if (weapons.length === 0) return null
  // The newest weapon is offered first.
  const weapon = weapons.find((one) => one.id === picked) ?? weapons[weapons.length - 1]
  const bar = rearmBar(game, unit.id, weapon.id)
  const price = rearmPrice(game, unit.owner, weapon.id)
  return (
    <div className="unit-order">
      <label className="unit-select">
        <span className="muted">Re-arm with</span>
        <select value={weapon.id} disabled={locked} onChange={(e) => setPicked(Number(e.target.value))}>
          {weapons.map((one) => (
            <option key={one.id} value={one.id}>
              {one.name}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="button"
        disabled={locked || bar !== ''}
        title={bar === '' ? undefined : `Cannot: ${bar}`}
        onClick={() => onRearm(weapon.id)}
      >
        Re-arm for {price}
      </button>
      <span className="muted">The unit keeps its soldiers, its training and its wins. Its old weapon is gone.</span>
    </div>
  )
}

function UnitCard({
  unit,
  supply,
  command,
  sea,
  color,
  selected,
  onSelect,
}: {
  unit: Unit
  /** What the card says of a ship's load, or of soldiers aboard one, or '' for neither. */
  sea: string
  supply: { text: string; urgent: boolean } | null
  /** Who leads it and what that adds, or '' for a unit with no commander. */
  command: string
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
          {isAircraft(unit)
            ? unit.movesLeft > 0
              ? `Flies ${numbers.movement} hexes from here: not flown this turn`
              : 'Has flown this turn'
            : unit.movesLeft > 0
              ? `Movement ${trim(unit.movesLeft)} of ${numbers.movement} left`
              : 'No Movement left'}
        </span>
        {command !== '' && <span className="unit-card-line commander">{command}</span>}
        {sea !== '' && <span className="unit-card-line dug-in">{sea}</span>}
        {unit.dugIn && !isUnarmed(unit) && sea === '' && <span className="unit-card-line dug-in">Dug in: Defense +{DUG_IN_PERCENT}%</span>}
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
