import { useEffect, useMemo, useRef, useState } from 'react'
import { Building, BUILDINGS } from '../data/buildings.ts'
import { quirkDef } from '../data/cabinet.ts'
import { CITY_SIZES, CitySize, industryDef } from '../data/cities.ts'
import { EXCHANGE_SELL_PERCENT, SECOND_INDUSTRY, SELL_PERCENT, turnName, WATERWORKS_LIMIT } from '../data/economy.ts'
import { Soldier, soldierDef, Training, trainingDef } from '../data/soldiers.ts'
import type { SoldierId } from '../data/soldiers.ts'
import { weaponDef } from '../data/weapons.ts'
import { canRaise, quirkFor } from '../engine/cabinet/cabinet.ts'
import {
  canGrow,
  growthNeed,
  harvestOf,
  landOf,
  levelOf,
  MOOD_NAMES,
  moodOf,
  taxOf,
  unrestOf,
  workedOf,
  yieldOf,
} from '../engine/city/city.ts'
import {
  buildingBar,
  buyArmsBar,
  industriesOf,
  marketPrice,
  mercenaryBar,
  mercenaryPrice,
  nextMade,
  normalStock,
  offerTo,
  priceFor,
  priceLadder,
  recruitIn,
  recruitsMost,
  recruitTraining,
  refillCost,
  sellPrice,
  SOLDIERS_FOR_SALE,
  sourceOf,
  unitBar,
  weaponsForSale,
} from '../engine/city/market.ts'
import { countIn } from '../engine/game/game.ts'
import type { GameState, Ground, Town } from '../engine/game/game.ts'
import { DIRECTION_VECTORS } from '../engine/hex/hex.ts'
import { FRESH, numbersOf } from '../engine/units/unit.ts'
import { hexPixels } from '../render/mapImage.ts'
import type { MapImage } from '../render/mapImage.ts'
import { HEX_H, HEX_W, ROW_STEP } from '../render/pixelHex.ts'
import { trim } from './battleText.ts'
import { commandChoices, commandValue } from './cabinetText.ts'

/** The size of a city by its citizens: a Town has 1 to 5, a City 6 to 11, a Great city 12 or more. */
export function sizeOf(citizens: number): number {
  return citizens >= 12 ? CitySize.GreatCity : citizens >= 6 ? CitySize.City : CitySize.Town
}

/** A unit the player might buy again: its soldiers, its weapon and its commander. */
export interface Design {
  readonly soldier: number
  readonly weapon: number | null
  /** The quirk of the weapon's design. */
  readonly quirk: number
  /** The id of the general it is led by, or -1 for nobody, and whether the general leads it in person. */
  readonly commander: number
  readonly inPerson: boolean
}

export interface CityProps {
  ground: Ground
  game: GameState
  image: MapImage
  town: Town
  /** Who holds the city, in words: "You", or the name of a rival. */
  holder: string
  /** The player holds it and may give it orders now. */
  mine: boolean
  /** Nothing may be ordered just now: the enemy is moving, or the game is over. */
  locked: boolean
  /** The unit the player bought last, offered again with one click. */
  last: Design | null
  onBuyUnit: (design: Design) => void
  /** Buy one weapon of a design from the market for the depot, or sell one from the depot to the market. */
  onBuyArms: (weapon: number, quirk: number) => void
  onSellArms: (weapon: number, quirk: number) => void
  onHireMercenaries: () => void
  onBuyBuilding: (building: number) => void
  onAuto: (auto: boolean) => void
  onToggleWork: (land: number) => void
}

type Props = CityProps

/**
 * The few lines the sidebar shows about the city on the selected hex. A
 * city of the player's own has a button that opens its window (see
 * CityDialog.tsx), where everything is done.
 */
export function CityPanel({ game, town, holder, mine, onOpen }: Pick<Props, 'game' | 'town' | 'holder' | 'mine'> & { onOpen: () => void }) {
  const size = CITY_SIZES[sizeOf(town.citizens)].name
  return (
    <>
      <h3 className="section-title">{mine ? 'Your city' : 'City'}</h3>
      <dl className="facts">
        {!mine && (
          <>
            <dt>Held by</dt>
            <dd>{holder}</dd>
          </>
        )}
        <dt>Citizens</dt>
        <dd>
          {town.citizens} ({size})
        </dd>
        {mine && (
          <>
            <dt>Mood</dt>
            <dd className={moodOf(game, town) === 'calm' ? undefined : 'is-bad'}>{MOOD_NAMES[moodOf(game, town)]}</dd>
            <dt>Tax</dt>
            <dd>{taxOf(game, town)} a turn</dd>
          </>
        )}
      </dl>
      {mine && (
        <div className="buy-row">
          <button type="button" className="button" onClick={onOpen}>
            Open the city
          </button>
        </div>
      )}
    </>
  )
}

/** The figures of a city of the player's own: its mood, its tax, its Food and Materials, its industry and its recruits. */
export function CityFacts(props: Props) {
  const { ground, game, town } = props
  const unrest = unrestOf(game, town)
  const harvest = harvestOf(ground, town)
  const need = growthNeed(town)
  let growth: string
  if (harvest.surplus < 0) {
    growth =
      town.food + harvest.surplus < 0
        ? town.citizens > 1
          ? 'starving: loses a citizen next turn'
          : 'starving'
        : `eating its store: ${Math.floor(town.food / -harvest.surplus)} turns left`
  } else if (!canGrow(town)) growth = `needs a Waterworks to grow past ${WATERWORKS_LIMIT}`
  else if (harvest.surplus === 0) growth = 'not growing'
  else growth = `grows in ${Math.max(1, Math.ceil((need - town.food) / harvest.surplus))} turns`
  const industries = industriesOf(ground, town).map((id) => industryDef(id).name)
  const most = recruitsMost(ground, town)
  const back = recruitIn(ground, game, town)
  const making = nextMade(ground, game, town)
  let made = 'every stock is full'
  if (making) {
    const short = refillCost(ground, town, making.weapon) - town.materials
    const turns = harvest.materials > 0 ? Math.max(1, Math.ceil(short / harvest.materials)) : null
    made = `next: ${lotName(making.weapon, making.quirk).toLowerCase()}${turns === null ? '' : turns === 1 ? ' next turn' : ` in ${turns} turns`}`
  }
  return (
    <>
      <dl className="facts">
        <dt>Mood</dt>
        <dd className={unrest.mood === 'calm' ? undefined : 'is-bad'}>
          {MOOD_NAMES[unrest.mood]}
          {unrest.mood === 'restless' && ': pays half its tax'}
          {unrest.mood === 'revolt' && ': pays no tax and raises no units'}
          <span className="muted city-unrest">
            Unrest {unrest.points}
            {unrest.parts.length > 0 &&
              ` = ${unrest.parts.map((part) => `${part.points > 0 ? '+' : '−'}${Math.abs(part.points)} ${part.label}`).join(', ')}`}
            . Restless at 2, in revolt at 3.
          </span>
        </dd>
        <dt>Tax</dt>
        <dd>{taxOf(game, town)} a turn</dd>
        <dt>Food</dt>
        <dd>
          {harvest.food} in, {harvest.eaten} eaten · store {town.food} of {need} · {growth}
        </dd>
        <dt>Materials</dt>
        <dd>
          {harvest.materials} a turn make weapons for the market · {made}
        </dd>
        <dt>Industry</dt>
        <dd>
          {industries.join(' and ')}{' '}
          <span className="muted">
            (
            {industries
              .map((name) =>
                name === 'Farming'
                  ? 'twice the recruits, and more horse weapons, made faster'
                  : name === 'Gunsmiths'
                    ? 'more hand weapons, made faster'
                    : name === 'Foundry'
                      ? 'more artillery, made faster'
                      : 'ships, when there are ships',
              )
              .join('; ')}
            )
          </span>
        </dd>
        <dt>Recruits</dt>
        <dd className={town.recruits === 0 ? 'is-bad' : undefined}>
          {town.recruits} of {most}
          {back !== null && ` · one more ${back === 1 ? 'next turn' : `in ${back} turns`}`}
        </dd>
      </dl>
    </>
  )
}

/** The city's land, two hexes around it, with a mark on every hex a citizen works. Click a hex to move a citizen. */
export function LandMap({ ground, image, town, locked, onAuto, onToggleWork }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const width = 5 * HEX_W
  const height = 4 * ROW_STEP + HEX_H
  // Every hex within two of the city, with where it sits in the little picture.
  const cells = useMemo(() => {
    const found = [{ hex: town.hex, q: 0, r: 0, steps: 0 }]
    const seen = new Set([town.hex])
    for (let k = 0; k < found.length; k++) {
      const here = found[k]
      if (here.steps === 2) continue
      for (let d = 0; d < 6; d++) {
        const next = ground.neighbors[here.hex * 6 + d]
        if (next < 0 || seen.has(next)) continue
        seen.add(next)
        found.push({ hex: next, q: here.q + DIRECTION_VECTORS[d].q, r: here.r + DIRECTION_VECTORS[d].r, steps: here.steps + 1 })
      }
    }
    return found.map((cell) => ({
      hex: cell.hex,
      x: 2 * HEX_W + cell.q * HEX_W + (cell.r * HEX_W) / 2,
      y: 2 * ROW_STEP + cell.r * ROW_STEP,
    }))
  }, [ground.neighbors, town.hex])
  const land = useMemo(() => landOf(ground, town.hex), [ground, town.hex])
  const worked = workedOf(ground, town)

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, width, height)
    const scratch = document.createElement('canvas')
    scratch.width = HEX_W
    scratch.height = HEX_H
    const pen = scratch.getContext('2d')
    if (!pen) return
    for (const cell of cells) {
      const col = cell.hex % ground.map.width
      const row = (cell.hex - col) / ground.map.width
      const data = pen.createImageData(HEX_W, HEX_H)
      data.data.set(new Uint8ClampedArray(hexPixels(image, col, row).buffer))
      pen.putImageData(data, 0, 0)
      // Land that belongs to another city, or to none, is shown faintly.
      ctx.globalAlpha = cell.hex === town.hex || land.includes(cell.hex) ? 1 : 0.3
      ctx.drawImage(scratch, cell.x, cell.y)
    }
    ctx.globalAlpha = 1
  }, [cells, ground.map.width, image, land, town.hex, width, height])

  const idle = town.citizens - worked.length
  return (
    <>
      <h3 className="section-title">Land</h3>
      <div className="land-map">
        <canvas ref={canvasRef} width={width} height={height} />
        <svg viewBox={`0 0 ${width} ${height}`} aria-label="The land this city works">
          {cells
            .filter((cell) => land.includes(cell.hex))
            .map((cell) => {
              const gives = yieldOf(ground, cell.hex)
              const on = worked.includes(cell.hex)
              const cx = cell.x + HEX_W / 2
              const cy = cell.y + HEX_H / 2
              return (
                <g
                  key={cell.hex}
                  className={on ? 'land-hex is-worked' : 'land-hex'}
                  onClick={locked ? undefined : () => onToggleWork(cell.hex)}
                >
                  <path
                    d={`M${cx} ${cell.y + 1} ${cell.x + HEX_W - 1} ${cell.y + 8} ${cell.x + HEX_W - 1} ${cell.y + 23} ${cx} ${cell.y + HEX_H - 2} ${cell.x + 1} ${cell.y + 23} ${cell.x + 1} ${cell.y + 8}Z`}
                  />
                  <text x={cx} y={cy + 4} className={gives.food > 0 ? 'is-food' : 'is-materials'}>
                    {gives.food > 0 ? gives.food : gives.materials}
                  </text>
                  <title>
                    {on ? 'A citizen works this hex. ' : ''}
                    {gives.food > 0 ? `${gives.food} Food` : `${gives.materials} Materials`}
                  </title>
                </g>
              )
            })}
        </svg>
      </div>
      <p className="muted">
        Ringed hexes are worked, one for each citizen. Green numbers are Food, brown are Materials.
        {idle > 0 && ` ${idle === 1 ? '1 citizen has' : `${idle} citizens have`} no hex to work.`}
      </p>
      <label className="check">
        <input type="checkbox" checked={town.auto} disabled={locked} onChange={(e) => onAuto(e.target.checked)} />
        Auto: the city picks its hexes, most Food first. Click a hex to choose yourself.
      </label>
    </>
  )
}

/** "Rifled musket (Sturdy)": a design by its weapon and the quirk it carries. */
export function lotName(weapon: number, quirk: number): string {
  const stamp = quirkDef(quirk).name
  return `${weaponDef(weapon).name}${stamp === '' ? '' : ` (${stamp})`}`
}

/** A design of a weapon in a city: how many its market has, and how many lie in the depot. */
interface Arms {
  readonly weapon: number
  readonly quirk: number
  readonly stock: number
  readonly depot: number
}

/**
 * Every design the city has or could have: the weapons its holder makes,
 * and whatever else lies in its market or its depot, in the order of the
 * weapons table.
 */
function designsAt(game: GameState, town: Town): Arms[] {
  const nation = game.player
  const seen = new Map<string, Arms>()
  const add = (weapon: number, quirk: number): void => {
    const key = `${weapon}:${quirk}`
    if (!seen.has(key)) {
      seen.set(key, { weapon, quirk, stock: countIn(town.stock, weapon, quirk), depot: countIn(town.depot, weapon, quirk) })
    }
  }
  for (const weapon of weaponsForSale(game, nation)) add(weapon.id, quirkFor(game, nation, weapon.id))
  for (const lot of [...town.stock, ...town.depot]) if (lot.count > 0) add(lot.weapon, lot.quirk)
  return [...seen.values()].sort((a, b) => a.weapon - b.weapon || a.quirk - b.quirk)
}

/** Buying a unit: soldiers, a weapon, a commander, and what they make together. */
export function Recruiting({ game, town, locked, last, onBuyUnit }: Props) {
  const nation = game.player
  const designs = designsAt(game, town)
  const [soldier, setSoldier] = useState<number>(Soldier.Infantry)
  const [pickedArms, setPickedArms] = useState(`${designs[0].weapon}:${designs[0].quirk}`)
  // The commander picked last is offered again, as long as that general is still in office.
  const [picked, setPicked] = useState(() => (last ? commandValue(last.commander, last.inPerson) : 'none'))
  const settlers = soldier === Soldier.Settlers
  const arms = designs.find((one) => `${one.weapon}:${one.quirk}` === pickedArms) ?? designs[0]
  const weapon = settlers ? null : arms.weapon
  const training = recruitTraining(town)
  const quirk = quirkDef(settlers ? 0 : arms.quirk)
  const numbers = numbersOf({ ...FRESH, id: -1, owner: nation, hex: town.hex, soldier: soldier as SoldierId, weapon, movesLeft: 0, training, quirk: quirk.id })
  const price = priceFor(game, nation, town.hex, soldier, weapon, training, quirk.id)
  const bar = unitBar(game, nation, town.hex, soldier, weapon, settlers ? undefined : quirk.id)
  const choices = commandChoices(game, nation)
  const command = choices.find((choice) => choice.value === picked) ?? choices[0]
  const waiting = game.orders.filter((order) => order.hex === town.hex)
  const again = last && (last.soldier !== soldier || last.weapon !== weapon || last.quirk !== quirk.id) ? last : null
  const againQuirk = again && again.weapon !== null ? again.quirk : undefined
  const againBar = again ? unitBar(game, nation, town.hex, again.soldier, again.weapon, againQuirk) : ''
  // Where the weapon comes from, and what the next ones will cost.
  const source = weapon === null ? null : sourceOf(game, town, weapon, quirk.id)
  const ladder = weapon === null ? [] : priceLadder(game, town, weapon, quirk.id)
  let from = ''
  if (source?.from === 'depot') from = 'The weapon comes from your depot here, for nothing.'
  else if (source && ladder.length > 1) from = `The weapon is ${ladder[0]} now. The next ${ladder.length === 2 ? 'one costs' : 'ones cost'} ${ladder.slice(1).join(', ')}: the fewer the market has left, the dearer.`
  else if (source) from = `The weapon is ${ladder[0]}: it is the last one the market has.`
  return (
    <>
      <h3 className="section-title">Buy a unit</h3>
      <div className="buy-row">
        <select value={soldier} onChange={(e) => setSoldier(Number(e.target.value))} aria-label="Soldiers">
          {SOLDIERS_FOR_SALE.filter((id) => canRaise(game, nation, id)).map((id) => (
            <option key={id} value={id}>
              {soldierDef(id).name}
            </option>
          ))}
        </select>
        {!settlers && (
          <select value={`${arms.weapon}:${arms.quirk}`} onChange={(e) => setPickedArms(e.target.value)} aria-label="Weapon">
            {designs.map((one) => (
              <option key={`${one.weapon}:${one.quirk}`} value={`${one.weapon}:${one.quirk}`}>
                {lotName(one.weapon, one.quirk)}
                {one.depot > 0 ? ` · ${one.depot} in depot` : one.stock > 0 ? ` · ${one.stock} left` : ' · none left'}
              </option>
            ))}
          </select>
        )}
      </div>
      {!settlers && choices.length > 1 && (
        <div className="buy-row">
          <select value={command.value} onChange={(e) => setPicked(e.target.value)} aria-label="Commander">
            {choices.map((choice) => (
              <option key={choice.value} value={choice.value}>
                {choice.label}
              </option>
            ))}
          </select>
        </div>
      )}
      <p className="buy-numbers">
        {settlers
          ? 'Attack 0 · Defense 1 · Movement 2. Build roads and improvements, and found cities. They take one citizen with them.'
          : `${trainingDef(training).name}s · Attack ${trim(numbers.attack)} · Defense ${trim(numbers.defense)} · Movement ${numbers.movement}${numbers.trained ? '' : ' · not trained on this weapon'}${quirk.name === '' ? '' : ` · ${quirk.name} design: ${quirk.text}`}`}
      </p>
      <div className="buy-row">
        <button
          type="button"
          className="button"
          disabled={locked || bar !== ''}
          onClick={() =>
            onBuyUnit({
              soldier,
              weapon,
              quirk: quirk.id,
              commander: settlers ? -1 : command.general,
              inPerson: !settlers && command.inPerson,
            })
          }
        >
          Buy for {price}
        </button>
        {bar !== '' && <span className="muted">Cannot: {bar}.</span>}
      </div>
      {!settlers && bar === '' && from !== '' && <p className="muted">{from}</p>}
      {again && (
        <div className="buy-row">
          <button type="button" className="button" disabled={locked || againBar !== ''} onClick={() => onBuyUnit(again)}>
            Again: {designName(again)} for {priceFor(game, nation, town.hex, again.soldier, again.weapon, training, againQuirk)}
          </button>
        </div>
      )}
      <p className="muted">
        A unit takes one recruit, musters here at the start of your next turn and costs upkeep every turn after.
        {waiting.length > 0 && ` Mustering: ${waiting.map((order) => designName(order)).join(', ')}.`}
      </p>
    </>
  )
}

/** "Infantry with musket", "Settlers". */
export function designName(design: { readonly soldier: number; readonly weapon: number | null }): string {
  const soldiers = soldierDef(design.soldier).name
  return design.weapon === null ? soldiers : `${soldiers} with ${weaponDef(design.weapon).name.toLowerCase()}`
}

/**
 * The city's market and your depot in it: what the market has of each
 * weapon and asks for the next one, what lies in the depot and what the
 * market would pay for it, and any mercenaries waiting to be hired here.
 */
export function Market({ ground, game, town, locked, onBuyArms, onSellArms, onHireMercenaries }: Props) {
  const nation = game.player
  const designs = designsAt(game, town)
  const offer = offerTo(game, nation)
  const here = offer && offer.hex === town.hex ? offer : null
  const hireBar = here ? mercenaryBar(game, nation) : ''
  const share = town.buildings[Building.Exchange] ? EXCHANGE_SELL_PERCENT : SELL_PERCENT
  return (
    <>
      <h3 className="section-title">Market and depot</h3>
      <ul className="market-list">
        {designs.map((one) => {
          const ask = marketPrice(game, town, one.weapon, one.quirk)
          const buyBar = buyArmsBar(game, nation, town.hex, one.weapon, one.quirk)
          const keeps = normalStock(ground, town, one.weapon)
          return (
            <li key={`${one.weapon}:${one.quirk}`}>
              <span className="market-name">
                {lotName(one.weapon, one.quirk)}
                <span className="muted">
                  {one.stock} of {keeps} in the market{one.depot > 0 && ` · ${one.depot} in your depot`}
                </span>
              </span>
              <span className="market-actions">
                <button
                  type="button"
                  className="button"
                  disabled={locked || buyBar !== ''}
                  title={buyBar === '' ? 'Buy one for your depot here' : `Cannot: ${buyBar}`}
                  onClick={() => onBuyArms(one.weapon, one.quirk)}
                >
                  {ask === null ? 'None left' : `Buy ${ask}`}
                </button>
                {one.depot > 0 && (
                  <button
                    type="button"
                    className="button is-quiet"
                    disabled={locked}
                    title="Sell one from your depot to the market"
                    onClick={() => onSellArms(one.weapon, one.quirk)}
                  >
                    Sell {sellPrice(game, town, one.weapon, one.quirk)}
                  </button>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      <p className="muted">
        A weapon costs its price while the market has four or more, and double for the last one. Weapons in your depot
        arm the units you buy or re-arm here for nothing. The market pays {share}% of what it would then sell a weapon
        for.
      </p>
      {here && (
        <div className="mercenaries">
          <p>
            <strong>Mercenaries for hire:</strong> {trainingDef(Training.Veteran).name} {designName(here).replace(/^./, (c) => c.toLowerCase())}
            {here.quirk === 0 ? '' : ` (${quirkDef(here.quirk).name})`}, until {turnName(here.until).toLowerCase()}. They bring their own
            weapons and take no recruit.
          </p>
          <div className="buy-row">
            <button type="button" className="button" disabled={locked || hireBar !== ''} onClick={onHireMercenaries}>
              Hire for {mercenaryPrice(here)}
            </button>
            {hireBar !== '' && <span className="muted">Cannot: {hireBar}.</span>}
          </div>
        </div>
      )}
    </>
  )
}

/** The buildings of the city, and the ones it could be given. */
export function Buildings({ ground, game, town, locked, onBuyBuilding }: Props) {
  // A Factory gives the city the industry that goes with the one it has.
  const first = ground.development.cities[ground.development.cityAt[town.hex]]?.industry ?? 0
  const second = industryDef(SECOND_INDUSTRY[first] ?? first).name
  return (
    <>
      <h3 className="section-title">Buildings</h3>
      <ul className="building-list">
        {BUILDINGS.map((building) => {
          const level = levelOf(town, building.id)
          const done = level >= building.levels
          const bar = done ? '' : buildingBar(game, game.player, town.hex, building.id)
          return (
            <li key={building.id} className={level > 0 ? 'is-built' : undefined}>
              <span className="building-name">
                {building.name}
                {building.levels > 1 && level > 0 && ` ${level} of ${building.levels}`}
                {level > 0 && building.levels === 1 && ' ✓'}
              </span>
              <span className="muted building-effect">
                {building.id === Building.Factory ? `A second industry: ${second}` : building.effect}
              </span>
              {!done && (
                <button
                  type="button"
                  className="button"
                  disabled={locked || bar !== ''}
                  title={bar === '' ? undefined : `Cannot: ${bar}`}
                  onClick={() => onBuyBuilding(building.id)}
                >
                  {building.price}
                </button>
              )}
            </li>
          )
        })}
      </ul>
      <p className="muted">One building per city per turn. It stands at once.</p>
    </>
  )
}
