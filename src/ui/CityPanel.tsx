import { useEffect, useMemo, useRef, useState } from 'react'
import { BUILDINGS, buildingDef } from '../data/buildings.ts'
import { CITY_SIZES, CitySize } from '../data/cities.ts'
import { WATERWORKS_LIMIT } from '../data/economy.ts'
import { carriesNoWeapon, Soldier, soldierDef, trainingDef } from '../data/soldiers.ts'
import { WONDERS } from '../data/wonders.ts'
import type { WeaponDef } from '../data/weapons.ts'
import {
  buyBar,
  buyPrice,
  canSendSettlers,
  orderBar,
  orderCost,
  orderName,
  sameOrder,
  trainingAt,
  turnsLeft,
} from '../engine/city/build.ts'
import type { Trade } from '../engine/city/build.ts'
import { canRaise } from '../engine/cabinet/cabinet.ts'
import { canGrow, centerYield, growthNeed, has, landOf, outputOf, routeTrade, yieldOf } from '../engine/city/city.ts'
import { governmentOf } from '../engine/city/government.ts'
import { wonderCity, wondersIn } from '../engine/city/wonders.ts'
import type { Output } from '../engine/city/city.ts'
import type { BuildOrder, GameState, Ground, Town } from '../engine/game/game.ts'
import { DIRECTION_VECTORS } from '../engine/hex/hex.ts'
import { buildingsOf, knows, soldiersOf, weaponsOf } from '../engine/science/science.ts'
import { unitNumbers } from '../engine/units/numbers.ts'
import { hexPixels } from '../render/mapImage.ts'
import type { MapImage } from '../render/mapImage.ts'
import { HEX_H, HEX_W, ROW_STEP } from '../render/pixelHex.ts'
import { trim } from './battleText.ts'

/** The size of a city by its citizens: a Town has 1 to 5, a City 6 to 11, a Great city 12 or more. */
export function sizeOf(citizens: number): number {
  return citizens >= 12 ? CitySize.GreatCity : citizens >= 6 ? CitySize.City : CitySize.Town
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
  /** Set what the city builds. */
  onSetBuild: (order: BuildOrder) => void
  /** Finish what the city is building at once, for money. */
  onBuy: () => void
  onAuto: (auto: boolean) => void
  onToggleWork: (land: number) => void
  /** Give one of the city's specialists the next trade. */
  onChangeTrade: (from: Trade) => void
}

type Props = CityProps

/** "3 turns", "1 turn". */
function turns(count: number): string {
  return count === 1 ? '1 turn' : `${count} turns`
}

/** When a city's order will be done, in words. */
function whenDone(ground: Ground, game: GameState, town: Town): string {
  if (!town.build) return ''
  const left = turnsLeft(ground, game, game.player, town)
  if (left === null) return 'never at this rate: the city makes no Production'
  return left <= 1 ? 'done next turn' : `done in ${turns(left)}`
}

/** How a city's Food stands, in words. */
function growthText(town: Town, output: Output): string {
  const need = growthNeed(town)
  if (output.surplus < 0) {
    if (town.food + output.surplus >= 0) return `eating its store: ${turns(Math.floor(town.food / -output.surplus))} left`
    return town.citizens > 1 ? 'starving: loses a citizen next turn' : 'starving'
  }
  if (!canGrow(town)) return `needs a Waterworks to grow past ${WATERWORKS_LIMIT}`
  if (output.surplus === 0) return 'not growing'
  return `grows in ${turns(Math.max(1, Math.ceil((need - town.food) / output.surplus)))}`
}

/**
 * The few lines the sidebar shows about the city on the selected hex. A
 * city of the player's own has a button that opens its window (see
 * CityDialog.tsx), where everything is done.
 */
export function CityPanel({
  ground,
  game,
  town,
  holder,
  mine,
  onOpen,
}: Pick<Props, 'ground' | 'game' | 'town' | 'holder' | 'mine'> & { onOpen: () => void }) {
  const size = CITY_SIZES[sizeOf(town.citizens)].name
  const output = mine ? outputOf(ground, game, town) : null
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
        {output && (
          <>
            <dt>Order</dt>
            <dd className={output.mood.disorder ? 'is-bad' : undefined}>{output.mood.disorder ? 'In disorder' : 'In order'}</dd>
            <dt>Makes</dt>
            <dd>
              Food {output.surplus >= 0 ? '+' : '−'}
              {Math.abs(output.surplus)} · Production {output.production} · Trade {output.trade}
            </dd>
            <dt>Building</dt>
            <dd className={town.build ? undefined : 'is-bad'}>
              {town.build ? `${orderName(town.build)}, ${whenDone(ground, game, town)}` : 'Nothing: it waits for an order'}
            </dd>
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

/** The figures of a city of the player's own: its Food, its Production, its Trade and the mood of its people. */
export function CityFacts({ ground, game, town }: Props) {
  const output = outputOf(ground, game, town)
  const { mood } = output
  const need = growthNeed(town)
  return (
    <>
      {mood.disorder && town.stirred > 0 && (
        <p className="city-disorder">
          In disorder: an envoy has stirred the city up. It makes no Production and no Trade for{' '}
          {town.stirred === 1 ? '1 more turn' : `${town.stirred} more turns`}.
        </p>
      )}
      {mood.disorder && town.stirred <= 0 && (
        <p className="city-disorder">
          In disorder: more citizens are unhappy than happy. The city makes no Production and no Trade until order is
          back. Raise the Luxury rate, take citizens off the land to entertain, station units here, or build a Temple.
        </p>
      )}
      <dl className="facts">
        <dt>Food</dt>
        <dd className={output.surplus < 0 ? 'is-bad' : undefined}>
          {output.food} in, {output.eaten} eaten · store {town.food} of {need} · {growthText(town, output)}
        </dd>
        <dt>Production</dt>
        <dd>{output.production} a turn, into what the city builds</dd>
        <dt>Trade</dt>
        <dd>{output.trade} a turn, split at your rates</dd>
        <dt>Gives</dt>
        <dd>
          {output.tax} tax · {output.science} science · {output.luxury} Luxury
          <span className="muted city-unrest">With what its specialists and buildings add.</span>
        </dd>
        <dt>People</dt>
        <dd>
          {mood.happy} happy · {mood.content} content · {mood.unhappy} unhappy
          {mood.calmed.length > 0 && (
            <span className="muted city-unrest">
              Made content: {mood.calmed.map((part) => `${part.citizens} by ${calmer(part.label)}`).join(', ')}.
            </span>
          )}
          {mood.war > 0 && (
            <span className="muted city-unrest">
              {mood.war} unhappy because of the war: a {governmentOf(game, game.player).name.toLowerCase()} bears war badly.
            </span>
          )}
        </dd>
        {town.routes.length > 0 && (
          <>
            <dt>Routes</dt>
            <dd>
              {town.routes
                .map((other) => `${ground.development.cities[ground.development.cityAt[other]]?.name ?? 'a city'} +${routeTrade(game, game.player, other)}`)
                .join(' · ')}{' '}
              Trade
            </dd>
          </>
        )}
        <dt>Upkeep</dt>
        <dd>{output.upkeep} a turn for its buildings</dd>
      </dl>
    </>
  )
}

/** "the Temple", "2 units stationed": what made unhappy citizens content, as it reads in a sentence. */
function calmer(label: string): string {
  if (label.startsWith('The ')) return `the ${label.slice(4)}`
  return /^\d/.test(label) ? label : `the ${label}`
}

/** One citizen in the row. */
function Person({ kind, label, onClick }: { kind: string; label: string; onClick?: () => void }) {
  const figure = (
    <svg className={`citizen is-${kind}`} viewBox="0 0 10 16" role="img" aria-label={label}>
      <rect x="3" y="0" width="4" height="4" className="citizen-head" />
      <rect x="2" y="5" width="6" height="6" className="citizen-body" />
      <rect x="2" y="11" width="2" height="5" className="citizen-legs" />
      <rect x="6" y="11" width="2" height="5" className="citizen-legs" />
    </svg>
  )
  if (!onClick) return <span title={label}>{figure}</span>
  return (
    <button type="button" className="citizen-button" title={`${label}. Click to change their trade.`} onClick={onClick}>
      {figure}
    </button>
  )
}

/** The citizens of the city in a row: those on the land by their mood, then the specialists by their trade. */
export function Citizens({ ground, game, town, locked, onChangeTrade }: Props) {
  const { mood } = outputOf(ground, game, town)
  const row: { kind: string; label: string; trade?: Trade }[] = []
  const add = (count: number, kind: string, label: string, trade?: Trade): void => {
    for (let k = 0; k < count; k++) row.push({ kind, label, trade })
  }
  add(mood.happy, 'happy', 'A happy citizen, at work on the land')
  add(mood.content, 'content', 'A content citizen, at work on the land')
  add(mood.unhappy, 'unhappy', 'An unhappy citizen, at work on the land')
  add(mood.entertainers, 'entertainer', 'An entertainer: 2 Luxury', 'entertainer')
  add(mood.taxmen, 'taxman', 'A tax collector: 2 tax', 'taxman')
  add(mood.scientists, 'scientist', 'A scientist: 2 science', 'scientist')
  const specialists = mood.entertainers + mood.taxmen + mood.scientists
  return (
    <>
      <h3 className="section-title">Citizens</h3>
      <div className="citizen-row">
        {row.map((one, k) => (
          <Person
            key={k}
            kind={one.kind}
            label={one.label}
            onClick={one.trade && !locked ? () => onChangeTrade(one.trade as Trade) : undefined}
          />
        ))}
      </div>
      <p className="muted">
        On the land: {mood.happy} happy (gold), {mood.content} content (green), {mood.unhappy} unhappy (red).
        {specialists > 0
          ? ` Off the land: ${mood.entertainers} entertaining (purple), ${mood.taxmen} collecting tax (white), ${mood.scientists} studying (blue). Click one to change their trade.`
          : ' A citizen taken off the land entertains, and can be set to collect tax or to study.'}
      </p>
    </>
  )
}

/** The city's land, two hexes around it, with a ring on every hex a citizen works. Click a hex to move a citizen. */
export function LandMap({ ground, game, image, town, locked, onAuto, onToggleWork }: Props) {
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
  const worked = outputOf(ground, game, town).worked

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

  return (
    <>
      <h3 className="section-title">Land</h3>
      <div className="land-map">
        <canvas ref={canvasRef} width={width} height={height} />
        <svg viewBox={`0 0 ${width} ${height}`} aria-label="The land this city works">
          {cells
            .filter((cell) => cell.hex === town.hex || land.includes(cell.hex))
            .map((cell) => {
              const own = cell.hex === town.hex
              const gives = own ? centerYield(ground, cell.hex) : yieldOf(ground, cell.hex)
              const on = own || worked.includes(cell.hex)
              const cx = cell.x + HEX_W / 2
              const cy = cell.y + HEX_H / 2
              return (
                <g
                  key={cell.hex}
                  className={own ? 'land-hex is-city' : on ? 'land-hex is-worked' : 'land-hex'}
                  onClick={locked || own ? undefined : () => onToggleWork(cell.hex)}
                >
                  <path
                    d={`M${cx} ${cell.y + 1} ${cell.x + HEX_W - 1} ${cell.y + 8} ${cell.x + HEX_W - 1} ${cell.y + 23} ${cx} ${cell.y + HEX_H - 2} ${cell.x + 1} ${cell.y + 23} ${cell.x + 1} ${cell.y + 8}Z`}
                  />
                  <text x={cx} y={cy + (own ? 9 : 4)}>
                    <tspan className="is-food">{gives.food}</tspan>
                    <tspan className="is-production" dx="1.5">
                      {gives.production}
                    </tspan>
                    <tspan className="is-trade" dx="1.5">
                      {gives.trade}
                    </tspan>
                  </text>
                  <title>
                    {own ? 'The city itself: worked for nothing. ' : on ? 'A citizen works this hex. ' : ''}
                    {gives.food} Food, {gives.production} Production, {gives.trade} Trade
                  </title>
                </g>
              )
            })}
        </svg>
      </div>
      <p className="muted">
        Each hex shows its <span className="key-food">Food</span>, <span className="key-production">Production</span> and{' '}
        <span className="key-trade">Trade</span>. Ringed hexes are worked, one for each citizen on the land. Click a hex to
        put a citizen on it or take one off.
      </p>
      <label className="check">
        <input type="checkbox" checked={town.auto} disabled={locked} onChange={(e) => onAuto(e.target.checked)} />
        Auto: the city places its own citizens, and keeps enough off the land to stay in order.
      </label>
    </>
  )
}

/** The weapon soldiers of a type are offered first: the newest the nation can make that they are trained on. */
function usualWeapon(weapons: readonly WeaponDef[], soldier: number): WeaponDef | undefined {
  const trained = soldierDef(soldier).trainedOn
  const fitting = weapons.filter((weapon) => trained.includes(weapon.kind))
  return fitting[fitting.length - 1] ?? weapons[weapons.length - 1]
}

/** What the city is building, and the button that buys it. */
export function BuildNow({ ground, game, town, locked, onBuy }: Props) {
  const nation = game.player
  const order = town.build
  const price = buyPrice(game, nation, town)
  const barToBuy = buyBar(game, nation, town.hex)
  const waitsForCitizen = order?.kind === 'unit' && order.soldier === Soldier.Settlers && !canSendSettlers(town)
  return (
    <>
      <h3 className="section-title">Building now</h3>
      {order ? (
        <p className="build-now">
          <strong>{orderName(order)}</strong>
          <span className="muted">
            {' '}
            · {Math.min(town.shields, orderCost(game, nation, order))} of {orderCost(game, nation, order)} Production ·{' '}
            {whenDone(ground, game, town)}
          </span>
          {waitsForCitizen && <span className="is-warning"> Settlers take a citizen: the city must have two.</span>}
        </p>
      ) : (
        <p className="build-now is-warning">
          Nothing. The city waits for an order, and stores its Production meanwhile
          {town.shields > 0 ? ` (${town.shields} stored)` : ''}.
        </p>
      )}
      {order && (
        <div className="buy-row">
          <button type="button" className="button" disabled={locked || barToBuy !== ''} onClick={onBuy}>
            {price === null ? 'Buy' : `Buy for ${price}`}
          </button>
          <span className="muted">
            {barToBuy === 'ready next turn'
              ? 'It is ready next turn.'
              : barToBuy !== ''
                ? `Cannot buy: ${barToBuy}.`
                : 'Money finishes it at once: it is ready next turn.'}
          </span>
        </div>
      )}
    </>
  )
}

/** Everything the city could build instead: a unit of any soldiers and weapon the nation knows, or a building. */
export function BuildChoices({ ground, game, town, locked, onSetBuild }: Props) {
  const nation = game.player
  const output = outputOf(ground, game, town)
  const soldiers = soldiersOf(game, nation).filter((one) => canRaise(game, nation, one.id))
  const weapons = weaponsOf(game, nation)
  const [soldier, setSoldier] = useState<number>(() =>
    town.build?.kind === 'unit' ? town.build.soldier : soldiers.some((one) => one.id === Soldier.Infantry) ? Soldier.Infantry : Soldier.Militia,
  )
  const [pickedWeapon, setPickedWeapon] = useState<number>(() => (town.build?.kind === 'unit' && town.build.weapon !== null ? town.build.weapon : -1))
  const settlers = carriesNoWeapon(soldier)
  // Sailors are offered ships, Aircrew aircraft, and everyone else the rest.
  const sailors = soldier === Soldier.Sailors
  const aircrew = soldier === Soldier.Aircrew
  const offered = weapons.filter((one) => (one.travel === 'sea') === sailors && (one.travel === 'air') === aircrew)
  const weapon = settlers ? null : (offered.find((one) => one.id === pickedWeapon) ?? usualWeapon(offered, soldier) ?? null)
  const unitOrder: BuildOrder = { kind: 'unit', soldier, weapon: weapon ? weapon.id : null }
  const unitBar = orderBar(game, nation, town.hex, unitOrder)
  const training = trainingAt(game, town)
  const numbers = unitNumbers(soldier, weapon, training)
  const timeFor = (order: BuildOrder): string => {
    const missing = Math.max(0, orderCost(game, nation, order) - town.shields)
    if (missing === 0) return 'next turn'
    return output.production > 0 ? turns(Math.ceil(missing / output.production)) : 'no Production'
  }

  const order = town.build
  const toBuild = buildingsOf(game, nation).filter((building) => !has(town, building.id))
  const free = governmentOf(game, nation).freeUnits
  const wonders = WONDERS.filter((wonder) => knows(game, nation, wonder.discovery) && wonderCity(game, wonder.id) < 0)
  return (
    <>
      <h3 className="section-title">Build a unit</h3>
      <div className="buy-row">
        <select
          value={soldier}
          onChange={(e) => {
            // Other soldiers are offered the weapon they are trained on.
            setSoldier(Number(e.target.value))
            setPickedWeapon(-1)
          }}
          aria-label="Soldiers"
        >
          {soldiers.map((one) => (
            <option key={one.id} value={one.id}>
              {one.name} ({one.cost})
            </option>
          ))}
        </select>
        {!settlers && weapon && (
          <select value={weapon.id} onChange={(e) => setPickedWeapon(Number(e.target.value))} aria-label="Weapon">
            {offered.map((one) => (
              <option key={one.id} value={one.id}>
                {one.name} ({one.cost})
              </option>
            ))}
          </select>
        )}
      </div>
      <p className="buy-numbers">
        {soldier === Soldier.Settlers
          ? 'Attack 0 · Defense 1 · Movement 2. Build roads and improvements, and found cities. They take one citizen with them.'
          : settlers
            ? soldierDef(soldier).special
          : `${trainingDef(training).name}s · Attack ${trim(numbers.attack)} · Defense ${trim(numbers.defense)} · ${weapon?.travel === 'air' ? `Flies ${numbers.movement} hexes from its base` : `Movement ${numbers.movement}`}${numbers.trained ? '' : ' · not trained on this weapon'}${weapon && weapon.special !== '' ? `. ${weapon.special}.` : ''}`}
      </p>
      <div className="buy-row">
        <button
          type="button"
          className="button"
          disabled={locked || unitBar !== '' || sameOrder(order, unitOrder)}
          onClick={() => onSetBuild(unitOrder)}
        >
          {sameOrder(order, unitOrder) ? 'In work' : 'Build this'}
        </button>
        <span className="muted">
          {unitBar !== '' ? `Cannot: ${unitBar}.` : `${orderCost(game, nation, unitOrder)} Production · ${timeFor(unitOrder)}`}
        </span>
      </div>
      <p className="muted">
        A city keeps building the same unit until you change its order.{' '}
        {free === 0
          ? 'Under your government every unit costs 1 money a turn.'
          : `Under your government each city keeps ${free === 1 ? '1 unit' : `${free} units`} for nothing; every unit beyond costs 1 money a turn.`}{town.port ? '' : ' Ships are built only in a city beside water.'}
      </p>

      <h3 className="section-title">Build a building</h3>
      {toBuild.length === 0 && <p className="muted">The city has every building you know how to build.</p>}
      <ul className="building-list">
        {toBuild.map((building) => {
          const one: BuildOrder = { kind: 'building', building: building.id }
          const bar = orderBar(game, nation, town.hex, one)
          const current = sameOrder(order, one)
          return (
            <li key={building.id} className={current ? 'is-current' : undefined}>
              <span className="building-name">
                {building.name}
                <span className="muted">
                  {' '}
                  {orderCost(game, nation, one)} Production · {timeFor(one)} · upkeep {building.upkeep}
                </span>
              </span>
              <span className="muted building-effect">
                {building.effect}
                {bar !== '' && `. Cannot: ${bar}`}
              </span>
              <button type="button" className="button" disabled={locked || bar !== '' || current} onClick={() => onSetBuild(one)}>
                {current ? 'In work' : 'Build'}
              </button>
            </li>
          )
        })}
      </ul>
      <p className="muted">What is stored carries over when you change the order. More buildings come with discoveries.</p>

      <h3 className="section-title">Build a wonder</h3>
      {wonders.length === 0 && <p className="muted">No wonder you know how to build is left to build.</p>}
      <ul className="building-list">
        {wonders.map((wonder) => {
          const one: BuildOrder = { kind: 'wonder', wonder: wonder.id }
          const bar = orderBar(game, nation, town.hex, one)
          const current = sameOrder(order, one)
          return (
            <li key={wonder.id} className={current ? 'is-current' : undefined}>
              <span className="building-name">
                {wonder.name}
                <span className="muted">
                  {' '}
                  {orderCost(game, nation, one)} Production · {timeFor(one)} · no upkeep
                </span>
              </span>
              <span className="muted building-effect">
                {wonder.text}
                {bar !== '' && `. Cannot: ${bar}`}
              </span>
              <button type="button" className="button" disabled={locked || bar !== '' || current} onClick={() => onSetBuild(one)}>
                {current ? 'In work' : 'Build'}
              </button>
            </li>
          )
        })}
      </ul>
      <p className="muted">
        A wonder is built once in the world: the first nation to finish it has it, and it goes with its city. Caravans
        from your other cities can add their Production to it.
      </p>
    </>
  )
}

/** The buildings the city has. */
export function Buildings({ game, town }: Props) {
  const built = BUILDINGS.filter((building) => has(town, building.id))
  const wonders = wondersIn(game, town.hex)
  return (
    <>
      {wonders.length > 0 && (
        <>
          <h3 className="section-title">Wonders</h3>
          <ul className="building-list">
            {wonders.map((wonder) => (
              <li key={wonder.id} className="is-built">
                <span className="building-name">{wonder.name}</span>
                <span className="muted building-effect">{wonder.text}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <h3 className="section-title">Buildings</h3>
      {built.length === 0 ? (
        <p className="muted">None yet.</p>
      ) : (
        <ul className="building-list">
          {built.map((building) => (
            <li key={building.id} className="is-built">
              <span className="building-name">
                {buildingDef(building.id).name}
                <span className="muted"> upkeep {building.upkeep}</span>
              </span>
              <span className="muted building-effect">{building.effect}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
