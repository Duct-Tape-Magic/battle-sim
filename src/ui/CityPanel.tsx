import { useEffect, useMemo, useRef, useState } from 'react'
import { BUILDINGS } from '../data/buildings.ts'
import { quirkDef } from '../data/cabinet.ts'
import { CITY_SIZES, CitySize } from '../data/cities.ts'
import { WATERWORKS_LIMIT } from '../data/economy.ts'
import { Soldier, soldierDef, trainingDef } from '../data/soldiers.ts'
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
  taxOf,
  unrestOf,
  workedOf,
  yieldOf,
} from '../engine/city/city.ts'
import {
  buildingBar,
  priceFor,
  recruitTraining,
  SOLDIERS_FOR_SALE,
  unitBar,
  weaponsForSale,
} from '../engine/city/market.ts'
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
  /** The id of the general it is led by, or -1 for nobody, and whether the general leads it in person. */
  readonly commander: number
  readonly inPerson: boolean
}

interface Props {
  ground: Ground
  game: GameState
  image: MapImage
  town: Town
  /** Who holds the city, in words: "You", "The enemy", "Nobody: a free city". */
  holder: string
  /** The player holds it and may give it orders now. */
  mine: boolean
  /** Nothing may be ordered just now: the enemy is moving, or the game is over. */
  locked: boolean
  /** The unit the player bought last, offered again with one click. */
  last: Design | null
  onBuyUnit: (design: Design) => void
  onBuyBuilding: (building: number) => void
  onAuto: (auto: boolean) => void
  onToggleWork: (land: number) => void
}

/** Everything about the city on the selected hex, and for a city of the player's own, what to do with it. */
export function CityPanel(props: Props) {
  const { ground, game, town, holder, mine } = props
  const size = CITY_SIZES[sizeOf(town.citizens)].name
  if (!mine) {
    return (
      <>
        <h3 className="section-title">City</h3>
        <dl className="facts">
          <dt>Held by</dt>
          <dd>{holder}</dd>
          <dt>Citizens</dt>
          <dd>
            {town.citizens} ({size})
          </dd>
        </dl>
      </>
    )
  }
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
  return (
    <>
      <h3 className="section-title">Your city</h3>
      <dl className="facts">
        <dt>Citizens</dt>
        <dd>
          {town.citizens} ({size})
        </dd>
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
          {harvest.materials} a turn <span className="muted">(no use until weapons are traded)</span>
        </dd>
      </dl>

      <LandMap {...props} />
      <Recruiting {...props} />
      <Buildings {...props} />
    </>
  )
}

/** The city's land, two hexes around it, with a mark on every hex a citizen works. Click a hex to move a citizen. */
function LandMap({ ground, image, town, locked, onAuto, onToggleWork }: Props) {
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

/** Buying a unit: soldiers, a weapon, a commander, and what they make together. */
function Recruiting({ game, town, locked, last, onBuyUnit }: Props) {
  const nation = game.player
  const weapons = weaponsForSale(game, nation)
  const [soldier, setSoldier] = useState<number>(Soldier.Infantry)
  const [weaponId, setWeaponId] = useState(weapons[0].id)
  // The commander picked last is offered again, as long as that general is still in office.
  const [picked, setPicked] = useState(() => (last ? commandValue(last.commander, last.inPerson) : 'none'))
  const settlers = soldier === Soldier.Settlers
  const weapon = settlers ? null : weaponId
  const training = recruitTraining(town)
  const quirk = quirkDef(quirkFor(game, nation, weapon))
  const numbers = numbersOf({ ...FRESH, id: -1, owner: nation, hex: town.hex, soldier: soldier as SoldierId, weapon, movesLeft: 0, training, quirk: quirk.id })
  const price = priceFor(game, nation, soldier, weapon, training)
  const bar = unitBar(game, nation, town.hex, soldier, weapon)
  const choices = commandChoices(game, nation)
  const command = choices.find((choice) => choice.value === picked) ?? choices[0]
  const waiting = game.orders.filter((order) => order.hex === town.hex)
  const again = last && (last.soldier !== soldier || last.weapon !== weapon) ? last : null
  const againBar = again ? unitBar(game, nation, town.hex, again.soldier, again.weapon) : ''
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
          <select value={weaponId} onChange={(e) => setWeaponId(Number(e.target.value))} aria-label="Weapon">
            {weapons.map((one) => {
              const stamp = quirkDef(quirkFor(game, nation, one.id)).name
              return (
                <option key={one.id} value={one.id}>
                  {one.name}
                  {stamp === '' ? '' : ` (${stamp})`}
                </option>
              )
            })}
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
              commander: settlers ? -1 : command.general,
              inPerson: !settlers && command.inPerson,
            })
          }
        >
          Buy for {price}
        </button>
        {bar !== '' && <span className="muted">Cannot: {bar}.</span>}
      </div>
      {again && (
        <div className="buy-row">
          <button type="button" className="button" disabled={locked || againBar !== ''} onClick={() => onBuyUnit(again)}>
            Again: {designName(again)} for {priceFor(game, nation, again.soldier, again.weapon, training)}
          </button>
        </div>
      )}
      <p className="muted">
        A unit musters here at the start of your next turn and costs upkeep every turn after.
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

/** The buildings of the city, and the ones it could be given. */
function Buildings({ game, town, locked, onBuyBuilding }: Props) {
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
              <span className="muted building-effect">{building.effect}</span>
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
