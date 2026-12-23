import { useMemo, useState } from 'react'
import { Hint } from './Hint.tsx'
import { Improvement } from '../data/improvements.ts'
import { TOWER_SIGHT, trainingDef } from '../data/soldiers.ts'
import { DUG_IN_PERCENT, ENTRENCHED_PERCENT } from '../data/terrain.ts'
import { airTurnsOf, attacksOf } from '../data/weapons.ts'
import { rearmBar, rearmPrice, rehomeBar } from '../engine/city/build.ts'
import { atBase, ownsCity, refuelPrice, runsOut, townAt, turnsFromLoss } from '../engine/game/game.ts'
import type { GameState } from '../engine/game/game.ts'
import { knows, weaponsOf } from '../engine/science/science.ts'
import { workPhrase } from '../engine/units/settlers.ts'
import { drillLeft, drillOf } from '../engine/units/training.ts'
import type { Work } from '../engine/units/settlers.ts'
import type { Errand } from '../engine/units/errands.ts'
import { heldInCity } from './waiting.ts'
import { attacksLeft, cargoOf, carriesOf, hangarOf, hovers, isAircraft, isAloft, isCaravan, isLandUnit, isShip, isUnarmed, killsOf, numbersOf, seatsOf, unitName, unitWeapon } from '../engine/units/unit.ts'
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
  /** Why the selected Sentinel cannot build a watchtower here, '' if it can, or null if the selected unit is no Sentinel. */
  towerBar: string | null
  onTower: () => void
  /** The name of the city the selected Settlers work for on auto, or would if put on it. '' if you hold none. */
  autoCity: string
  onAuto: (auto: boolean) => void
  onDisband: () => void
  /** The name of the city that built the selected unit and pays for it, or '' for a unit no city built. */
  homeName: string
  /** Make the city the selected unit stands in its home. */
  onRehome: () => void
  /** Give the selected unit, which stands in a city of yours, another weapon you know how to make. */
  onRearm: (weapon: number) => void
  /** What the selected caravan could do where it stands, each with the words for its button. */
  errands: readonly ErrandLine[]
  onErrand: (errand: Errand, city: number) => void
  /** The cities the selected aircraft could bomb now, each with its name. */
  bombs: readonly { readonly city: number; readonly name: string }[]
  onBomb: (city: number) => void
  /** The support planes the selected unit could go aboard where it stands. */
  planes: readonly Unit[]
  onBoard: (plane: number) => void
  /** The units aboard the selected support plane, each with why it cannot get off where the plane is, or ''. */
  cargo: readonly { readonly unit: Unit; readonly bar: string }[]
  onGetOff: (unit: number) => void
  /** The land units the selected support plane could pick up where it is. */
  under: readonly Unit[]
  onPickUp: (unit: number) => void
  /** Fortify the selected unit, or wake it. */
  onFortify: () => void
  /** The selected unit gets no orders this turn. */
  onSkip: () => void
  /** Go to the next unit that waits, and come back to this one. */
  onWait: () => void
  /** The selected unit waits for orders this turn: it has not been passed over, fortified or set to work. */
  waits: boolean
  /** The key for an action, in brackets with a space before it, or '' if it has none: " (F)". */
  keyOf: (action: string) => string
  /** Nothing may be ordered just now: the enemy is moving, or the game is over. */
  locked: boolean
}

/** The key action that orders Settlers to build this. */
function workAction(build: Build): string {
  if (build === 'road' || build === 'rail') return 'road'
  if (build === 'clear' || build === 'plant') return build
  if (build === Improvement.Farmland) return 'farmland'
  if (build === Improvement.Mine) return 'mine'
  if (build === Improvement.LumberCamp) return 'lumber'
  return build === Improvement.Fort ? 'fort' : ''
}

/** Something a caravan could do, with the words for its button. */
export interface ErrandLine {
  readonly errand: Errand
  readonly city: number
  readonly label: string
  /** Why it cannot be done, or ''. */
  readonly bar: string
}

/** The units on the selected hex, one card each. Click one of your own to select it. */
/**
 * The units on a hex, a list for each nation that has some there, the
 * player's first: an aircraft in the air is over the hex whoever stands on
 * it, so two nations can be on one hex.
 */
export function UnitCards(props: Props) {
  const { game, units } = props
  const owners = [...new Set(units.map((unit) => unit.owner))].sort((a, b) => Number(b === game.player) - Number(a === game.player))
  return (
    <>
      {owners.map((owner) => (
        <NationCards key={owner} {...props} units={units.filter((unit) => unit.owner === owner)} />
      ))}
    </>
  )
}

/** The units of one nation on a hex. */
function NationCards({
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
  towerBar,
  onTower,
  autoCity,
  onAuto,
  onDisband,
  homeName,
  onRehome,
  onRearm,
  errands,
  onErrand,
  bombs,
  onBomb,
  planes,
  onBoard,
  under,
  onPickUp,
  cargo,
  onGetOff,
  onFortify,
  onSkip,
  onWait,
  waits,
  keyOf,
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
          empty={emptyLine(game, unit)}
          training={mine ? trainingLine(game, unit) : ''}
          record={mine ? recordLine(unit) : ''}
          sea={seaLine(game, unit, units)}
          dugIn={unit.fortified ? fortifiedLine(game, unit, numbersOf(unit).movement) : ''}
          color={owner.color}
          selected={unit.id === selectedId}
          onSelect={mine && !heldInCity(game, unit) ? onSelect : null}
          held={mine && heldInCity(game, unit)}
        />
      ))}
      {chosen && (
        <div className="unit-order">
          <div className="order-buttons">
            <button
              type="button"
              className="button"
              disabled={locked || (!chosen.fortified && chosen.job !== null)}
              title={
                chosen.fortified
                  ? 'Wake the unit: it waits for orders again, and what it had from fortifying is gone'
                  : isLandUnit(chosen) && !isUnarmed(chosen)
                    ? `Stay here until given another order. A fortified unit that has not moved in a turn defends at +${DUG_IN_PERCENT}%`
                    : 'Stay here until given another order'
              }
              onClick={onFortify}
            >
              {chosen.fortified ? 'Wake' : isLandUnit(chosen) && !isUnarmed(chosen) ? 'Fortify' : 'Sentry'}
              {keyOf('fortify')}
            </button>
            <button
              type="button"
              className="button"
              disabled={locked || !waits}
              title="This unit gets no orders this turn: go on to the next unit that waits"
              onClick={onSkip}
            >
              No orders{keyOf('skip')}
            </button>
            <button
              type="button"
              className="button"
              disabled={locked}
              title="Go to the next unit that waits for orders, and come back to this one after the others"
              onClick={onWait}
            >
              Wait{keyOf('wait')}
            </button>
          </div>
        </div>
      )}
      {chosen && foundBar !== null && (
        <div className="unit-order">
          <div className="order-buttons">
            {works.map((work) => (
              <button key={work.build} type="button" className="button" onClick={() => onWork(work.build)}>
                {work.name} ({work.turns} turns){keyOf(workAction(work.build))}
              </button>
            ))}
            <button
              type="button"
              className="button"
              disabled={foundBar !== ''}
              title={foundBar === '' ? undefined : `Cannot: ${foundBar}`}
              onClick={onFound}
            >
              Found a city{keyOf('found')}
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
            {keyOf('auto')}
          </label>
        </div>
      )}
      {chosen && towerBar !== null && (
        <div className="unit-order">
          <div className="order-buttons">
            <button type="button" className="button" disabled={locked || towerBar !== ''} title={towerBar === '' ? undefined : `Cannot: ${towerBar}`} onClick={onTower}>
              Build a watchtower{keyOf('found')}
            </button>
            <Hint>
              It stands at once and for good, and sees {TOWER_SIGHT} hexes every way. Your aircraft can land there and
              refuel, and tanks and armored cars are refilled there. The Sentinel is used up. An enemy land unit that walks onto it takes it.
            </Hint>
          </div>
          {towerBar !== '' && towerBar !== 'no Movement left' && <span className="muted">No watchtower here: {towerBar}.</span>}
        </div>
      )}
      {chosen && isCaravan(chosen) && (
        <div className="unit-order">
          <div className="order-buttons">
            {errands.map((one, place) => (
              <button
                key={`${one.errand} ${one.city}`}
                type="button"
                className="button"
                disabled={locked || one.bar !== ''}
                title={one.bar === '' ? undefined : `Cannot: ${one.bar}`}
                onClick={() => onErrand(one.errand, one.city)}
              >
                {one.label}
                {keyOf(`order-${place + 1}`)}
              </button>
            ))}
          </div>
          <span className="muted">
            {errands.length === 0
              ? 'No city in reach'
              : errands
                  .filter((one) => one.bar !== '')
                  .map((one) => `${one.label}: ${one.bar}`)
                  .join(' · ')}{' '}
            <Hint>
              A caravan acts on a city it stands in or beside: it helps build a wonder there, or opens a trade route to it from the city
              that built it. Either uses the unit up.
            </Hint>
          </span>
        </div>
      )}
      {chosen && planes.length > 0 && (
        <div className="unit-order">
          <div className="order-buttons">
            <button type="button" className="button" disabled={locked} onClick={() => onBoard(planes[0].id)}>
              Board the {unitWeapon(planes[0])?.name.toLowerCase() ?? 'plane'}
            </button>
            <Hint>
              The plane carries it wherever it flies, and it is lost if the plane is. Aboard, it defends nothing. It gets off on open land
              under the plane, or when the plane lands in a city of yours, and moves no more that turn.
            </Hint>
          </div>
        </div>
      )}
      {chosen && seatsOf(chosen) > 0 && (
        <div className="unit-order">
          {cargo.length > 0 && (
            <div className="order-buttons">
              {cargo.map((one) => (
                <button
                  key={one.unit.id}
                  type="button"
                  className="button"
                  disabled={locked || one.bar !== ''}
                  title={one.bar !== '' ? `Cannot get off here: ${one.bar}` : 'Set this unit down on the hex the plane is over. It moves no more this turn'}
                  onClick={() => onGetOff(one.unit.id)}
                >
                  Set down {unitName(one.unit)}
                </button>
              ))}
            </div>
          )}
          {under.length > 0 && (
            <div className="order-buttons">
              {under.map((one) => (
                <button
                  key={one.id}
                  type="button"
                  className="button"
                  disabled={locked}
                  title="Take this unit aboard. It moves no more this turn"
                  onClick={() => onPickUp(one.id)}
                >
                  Pick up {unitName(one)}
                </button>
              ))}
            </div>
          )}
          <span className="muted">
            Carries {seatsOf(chosen) === 1 ? '1 land unit' : `${seatsOf(chosen)} land units`}{' '}
            <Hint>
              It carries {seatsOf(chosen) === 1 ? '1 land unit' : `${seatsOf(chosen)} land units`} of any kind. It picks up a unit of yours that is where the plane is: in
              a city where it stands, or out in the field with the plane in the air over the unit. It gets off on open land under the
              plane, where no unit or city of another nation is, and all aboard get off when the plane lands in a city of yours. If the
              plane is lost, so are they.
            </Hint>
          </span>
        </div>
      )}
      {chosen && isAircraft(chosen) && (
        <div className="unit-order">
          {bombs.length > 0 && (
            <div className="order-buttons">
              {bombs.map((one, place) => (
                <button key={one.city} type="button" className="button" disabled={locked} onClick={() => onBomb(one.city)}>
                  Bomb {one.name}
                  {keyOf(`order-${place + 1}`)}
                </button>
              ))}
            </div>
          )}
          <span className="muted">
            {hovers(chosen) ? 'Never has to land' : `In the air ${airTurnsOf(unitWeapon(chosen)) === 1 ? '1 turn' : `${airTurnsOf(unitWeapon(chosen))} turns`}`} · {attacksOf(unitWeapon(chosen))}{' '}
            {attacksOf(unitWeapon(chosen)) === 1 ? 'attack' : 'attacks'}{' '}
            <Hint label="How aircraft fly and fight">
            An aircraft flies over land and sea, a hex for each point of Movement. Its base is a city, a watchtower or an aircraft carrier of
            yours, ringed in green: right-click one where your own units stand to land there.{' '}
            {hovers(chosen)
              ? 'It never has to land: it comes back to a base only for its attacks. Click an enemy beside it, ringed in red, to attack: each attack takes a point of Movement. It attacks an aircraft in the air as it attacks anything else. If it loses, nothing happens: only an anti-aircraft gun or an Air defense shoots it down.'
              : `It may be in the air ${airTurnsOf(unitWeapon(chosen)) === 1 ? '1 turn: it must land in the turn it takes off' : `${airTurnsOf(unitWeapon(chosen))} turns`}, and is lost if it ends the last of them away from a base: the hexes marked are those it can still get home from. Click an enemy beside it, ringed in red, to attack: each attack takes a point of Movement. If a ground unit or a ship beats it, nothing happens: only an anti-aircraft gun, an Air defense or an attack helicopter shoots it down.`}{' '}
            {attacksOf(unitWeapon(chosen)) > 0
              ? `It makes ${attacksOf(unitWeapon(chosen))} ${attacksOf(unitWeapon(chosen)) === 1 ? 'attack' : 'attacks'} before it must be refuelled. At a base it is given back those it has made as soon as you have the money: ${refuelPrice(chosen)} for all of them, a share of that for fewer.`
              : 'It makes no attacks, and is never refuelled.'}
            {bombs.length > 0 ? ' Bombing a city is the same fight against its best defender: a win takes one citizen from the city, and a city with one citizen is gone from the map.' : ''}
            </Hint>
          </span>
        </div>
      )}
      {mine && wreckLabel !== '' && (
        <div className="unit-order">
          <button type="button" className="button" title="Uses up the unit's Movement for this turn" onClick={onWreck}>
            {wreckLabel}
            {keyOf('wreck')}
          </button>
        </div>
      )}
      {chosen && !isUnarmed(chosen) && ownsCity(game, chosen.owner, chosen.hex) && (
        <Rearm key={chosen.id} game={game} unit={chosen} locked={locked} onRearm={onRearm} />
      )}
      {chosen && (
        <div className="unit-order">
          {rehomeBar(game, chosen.id) === '' && (
            <button type="button" className="button" disabled={locked} onClick={onRehome}>
              Make this city its home{keyOf('rehome')}
            </button>
          )}
          <span className="muted">
            {homeName !== '' ? `Home: ${homeName}` : 'No home city'}{' '}
            <Hint>
              {homeName !== ''
                ? `${homeName} pays 1 Production a turn for the unit. If ${homeName} is lost, so is the unit. In another city of yours it can make that city its home.`
                : 'No city built it: it costs nothing to keep.'}
            </Hint>
          </span>
        </div>
      )}
      {chosen && (
        <div className="unit-order">
          <button type="button" className="button is-quiet" title="The unit is gone for good, and so is its upkeep" onClick={onDisband}>
            Disband{keyOf('disband')}
          </button>
        </div>
      )}
      {mine && !(chosen && isAircraft(chosen)) && (
        <p className="muted unit-help">
          How to move{' '}
          <Hint>
          <span className="mouse-only">
            Click a hex with a blue dot to move there, or an enemy ringed in red to attack it. Right-click to move in
            with your own units. The keys step one hex: up{keyOf('move-nw')}
            {keyOf('move-ne')}, across{keyOf('move-w')}
            {keyOf('move-e')}, down{keyOf('move-sw')}
            {keyOf('move-se')}.
          </span>
          <span className="touch-only">
            Tap a hex with a blue dot to move there, or an enemy ringed in red to attack it. Press and hold to move in
            with your own units.
          </span>
          </Hint>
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
  if (isAircraft(unit)) return atSea && !isAloft(unit) ? 'On an aircraft carrier: goes where it goes' : ''
  if (!isShip(unit)) return atSea ? 'Aboard a ship: steps off onto land beside it' : ''
  if (hangarOf(unit) > 0) {
    const aboard = here.filter((one) => !isShip(one) && !isAloft(one)).length
    return atSea
      ? `Carries ${hangarOf(unit)} in all, land units and aircraft · ${aboard} aboard here`
      : `Carries ${hangarOf(unit)} in all at sea, land units and aircraft`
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

/**
 * What a fortified unit's card says. An armed land unit defends better once
 * it has stood a whole turn: one that has not moved this turn will have by
 * the time anyone can attack it. Any other unit only waits.
 */
function fortifiedLine(game: GameState, unit: Unit, movement: number): string {
  if (!isLandUnit(unit) || isUnarmed(unit)) return 'On sentry: waits here for orders'
  // Outside a city, a nation that knows Entrenchment digs in far deeper.
  const entrenches = knows(game, unit.owner, 'entrenchment') && townAt(game, unit.hex) === null
  const percent = entrenches ? ENTRENCHED_PERCENT : DUG_IN_PERCENT
  return unit.dugIn || unit.movesLeft >= movement
    ? `${entrenches ? 'Entrenched' : 'Fortified'}: Defense +${percent}%`
    : `${entrenches ? 'Entrenching' : 'Fortifying'}: Defense +${percent}% from your next turn`
}

/**
 * What a unit's card says of its life: the turn it was made, as the top bar
 * counts turns, and the units it has destroyed (`killsOf`). A unit of a
 * game saved before the turn was kept says only its kills; one that
 * carries no weapon says only its turn.
 */
export function recordLine(unit: Unit): string {
  const kills = killsOf(unit)
  const made = unit.made === undefined ? '' : `Made on turn ${unit.made + 1}`
  const killed = isUnarmed(unit) ? '' : kills === 1 ? '1 kill' : `${kills} kills`
  return [made, killed].filter(Boolean).join(' · ')
}

/** What a unit's card says of its training: the turns until it rises a level, for a unit of the type its nation trains. */
function trainingLine(game: GameState, unit: Unit): string {
  const left = drillLeft(unit)
  if (isUnarmed(unit) || left === 0 || drillOf(game, unit.owner) !== unit.soldier) return ''
  return `In training: ${trainingDef(unit.training + 1).name} in ${left === 1 ? '1 turn' : `${left} turns`}`
}

/** What an aircraft's card says about getting back to a base, or null for a unit that is not in the air. */
function supplyLine(game: GameState, unit: Unit): { text: string; urgent: boolean } | null {
  // An aircraft in the air must be back at a base in the turns it has.
  if (!isAloft(unit)) return null
  if (runsOut(game, unit)) return { text: 'In the air: must land at a base this turn or it is lost', urgent: true }
  const left = turnsFromLoss(unit)
  if (left === null) return { text: 'In the air: it never has to land', urgent: false }
  return { text: `In the air: must land at a base within ${left} turns`, urgent: left <= 2 }
}

/** What the card of a unit with no attacks left says of getting them back. */
function emptyLine(game: GameState, unit: Unit): string {
  const price = refuelPrice(unit)
  if (isAircraft(unit)) return isAloft(unit) ? `No attacks left: refuelled at a base for ${price} money` : `No attacks left: needs ${price} money to refuel`
  return atBase(game, unit)
    ? `No attacks left: needs ${price} money to be refilled`
    : `No attacks left: refilled in a city or at a watchtower of yours, or aboard an aircraft carrier for ${price} money`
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
      <Hint>The unit keeps its soldiers, its training and its wins. Its old weapon is gone.</Hint>
    </div>
  )
}

function UnitCard({
  unit,
  supply,
  training,
  record,
  sea,
  dugIn,
  color,
  selected,
  onSelect,
  held,
  empty,
}: {
  unit: Unit
  /** What the card says when the unit has no attacks left. */
  empty: string
  /** It is fortified inside a city of the player's: it is woken from the city's screen. */
  held: boolean
  /** What the card says of a ship's load, or of soldiers aboard one, or '' for neither. */
  sea: string
  /** What the card says of a fortified unit, or '' for one that is not. */
  dugIn: string
  supply: { text: string; urgent: boolean } | null
  /** How far its training has come, or '' for a unit its nation is not training. */
  training: string
  /** The turn it was made and its kills, or '' for a unit that is not the player's. */
  record: string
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
        {seatsOf(unit) > 0 && (
          <span className="unit-card-line">
            {cargoOf(unit).length} of {seatsOf(unit)} land units aboard
          </span>
        )}
        {attacksOf(unitWeapon(unit)) > 0 && (
          <span className={attacksLeft(unit) > 0 ? 'unit-card-line' : 'unit-card-line muted'}>
            {attacksLeft(unit) > 0 ? `Attacks left: ${attacksLeft(unit)} of ${attacksOf(unitWeapon(unit))}` : empty}
          </span>
        )}
        {training !== '' && <span className="unit-card-line training">{training}</span>}
        {sea !== '' && <span className="unit-card-line dug-in">{sea}</span>}
        {dugIn !== '' && <span className="unit-card-line dug-in">{dugIn}</span>}
        {held && <span className="unit-card-line muted">Inside the city: open the city and click it there to wake it</span>}
        {unit.job && (
          <span className="unit-card-line dug-in">
            At work on {workPhrase(unit.job.build)}: {unit.job.left === 1 ? '1 turn' : `${unit.job.left} turns`} left
          </span>
        )}
        {unit.tends >= 0 && !unit.job && <span className="unit-card-line muted">On auto</span>}
        {record !== '' && <span className="unit-card-line muted">{record}</span>}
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
