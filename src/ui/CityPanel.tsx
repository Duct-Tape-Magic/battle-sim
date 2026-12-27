import { useEffect, useMemo, useRef, useState } from 'react'
import { Building, BUILDINGS, buildingDef, partsOf } from '../data/buildings.ts'
import { CITY_SIZES, CitySize } from '../data/cities.ts'
import { REVOLT_TURNS, SCIENTIST_YIELD, SETTLERS_FOOD, SPECIALIST_YIELD, UNIT_SUPPORT, WATERWORKS_LIMIT } from '../data/economy.ts'
import { UNREST_STEP, unrestOf } from '../data/governments.ts'
import { Improvement, improvementDef } from '../data/improvements.ts'
import { POOR_RULE_FROM } from '../data/land.ts'
import { terrainDef } from '../data/terrain.ts'
import { carriesNoWeapon, Soldier, soldierDef, trainingDef } from '../data/soldiers.ts'
import { WONDERS } from '../data/wonders.ts'
import { airTurnsOf } from '../data/weapons.ts'
import type { WeaponDef } from '../data/weapons.ts'
import {
  buyBar,
  buyPrice,
  sellBar,
  sellPrice,
  canSendSettlers,
  orderBar,
  orderCost,
  orderName,
  sameOrder,
  trainingAt,
  turnsLeft,
} from '../engine/city/build.ts'
import { asksOf } from '../engine/city/asks.ts'
import { autoBuilds } from '../engine/city/governor.ts'
import { Hint } from './Hint.tsx'
import { cityForest, FOREST_SHARES, forestPlan, nationForest } from '../engine/units/forest.ts'
import type { ForestShare } from '../engine/units/forest.ts'
import { canClear, canPlant } from '../engine/units/settlers.ts'
import type { Ask, Need } from '../engine/city/asks.ts'
import type { Trade } from '../engine/city/build.ts'
import {
  townsOf,
  afieldOf,
  awayFrom,
  unhappyPerUnit,
  canGrow,
  centerYield,
  complete,
  growthNeed,
  has,
  reachOf,
  outputOf,
  partsBuilt,
  richGrass,
  routeTrade,
  ruledYield,
  workBar,
  specialAt,
  yieldFor,
} from '../engine/city/city.ts'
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
  /** Sell one of the city's buildings, or a part of its Fortress. */
  onSell: (building: number) => void
  onAuto: (auto: boolean) => void
  /** Put the city on auto for what it builds, or take it off. */
  onAutoBuilds: (on: boolean) => void
  /** Put every city of the player on auto for what it builds, or take every one off. */
  onAllAutoBuilds: (on: boolean) => void
  /** Set the share of the city's land Settlers on auto keep as forest: null to leave it alone, 'nation' to follow the nation's. */
  onForest: (share: ForestShare | 'nation') => void
  /** Set the share for every city that has none of its own. */
  onNationForest: (share: ForestShare) => void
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
            <dd className={output.mood.disorder ? 'is-bad' : undefined}>
              {output.mood.disorder ? 'In disorder' : output.mood.celebrating ? "In order: We Love the President's Day" : 'In order'}
            </dd>
            <dt>Makes</dt>
            <dd>
              Food {output.surplus >= 0 ? '+' : '−'}
              {Math.abs(output.surplus)} · Production {output.production} · Trade {output.trade}
            </dd>
            <dt>Building</dt>
            <dd className={town.build || autoBuilds(town) ? undefined : 'is-bad'}>
              {town.build
                ? `${orderName(town.build)}, ${whenDone(ground, game, town)}`
                : autoBuilds(town)
                  ? 'Nothing (on auto)'
                  : 'Nothing'}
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

type PipKind = 'food' | 'production' | 'trade' | 'luxury' | 'tax' | 'science'

/** A row of small marks, one for each unit of something. The first `used` are faint, and `short` more are hollow: what is missing. */
function Pips({ count, kind, used = 0, short = 0 }: { count: number; kind: PipKind; used?: number; short?: number }) {
  const marks: string[] = []
  for (let k = 0; k < count; k++) marks.push(k < used ? ' is-used' : '')
  for (let k = 0; k < short; k++) marks.push(' is-short')
  return (
    <span className="pips" aria-hidden="true">
      {marks.map((extra, k) => (
        <i key={k} className={`pip is-${kind}${extra}`} />
      ))}
    </span>
  )
}

/**
 * What the city makes each turn, a mark for each unit of it: its Food
 * (what the citizens eat first, then what is left over), its Production,
 * its Trade, and what the Trade is split into.
 */
export function Resources({ ground, game, town }: Props) {
  const output = outputOf(ground, game, town)
  const rule = governmentOf(game, game.player)
  const held = game.cities[game.player]?.length ?? 0
  const fed = Math.min(output.food, output.eaten)
  return (
    <>
      <h3 className="section-title">
        City resources{' '}
        <Hint>
          Food is what comes in less what the citizens and the city's Settlers eat. Production goes into what the city builds. Trade is
          split at your rates into Luxury, tax and science.
          {rule.poorLand && ` A ${rule.name.toLowerCase()} works its land poorly: a hex that gives ${POOR_RULE_FROM} or more of anything gives 1 less.`}
        </Hint>
      </h3>
      <div className="resource-rows">
        <div
          className="resource-row"
          title={`${output.food} Food comes in and the citizens eat ${output.eaten - output.settlers}${output.settlers > 0 ? `, the Settlers this city built ${output.settlers}` : ''}.`}
        >
          <span className="resource-name key-food">Food</span>
          <span className="resource-marks">
            <Pips count={fed} kind="food" used={fed} short={Math.max(0, -output.surplus)} />
            <Pips count={Math.max(0, output.surplus)} kind="food" />
          </span>
          <span className={output.surplus < 0 ? 'resource-number is-bad' : 'resource-number'}>
            {output.surplus >= 0 ? '+' : '−'}
            {Math.abs(output.surplus)}
          </span>
        </div>
        <div className="resource-row" title="Production goes into what the city builds.">
          <span className="resource-name key-production">Production</span>
          <span className="resource-marks">
            <Pips count={output.production} kind="production" />
          </span>
          <span className="resource-number">{output.production}</span>
        </div>
        <div className="resource-row" title="Trade is split at your rates into Luxury, tax and science.">
          <span className="resource-name key-trade">Trade</span>
          <span className="resource-marks">
            <Pips count={output.trade} kind="trade" />
          </span>
          <span className="resource-number">{output.trade}</span>
        </div>
        <div className="resource-row is-split" title="What the Trade comes to, with what the specialists and buildings add.">
          <span className="resource-name">Gives</span>
          <span className="resource-marks">
            <Pips count={output.luxury} kind="luxury" />
            <Pips count={output.tax} kind="tax" />
            <Pips count={output.science} kind="science" />
          </span>
        </div>
      </div>
      <p className="muted">
        <span className="key-luxury">{output.luxury} Luxury</span> · <span className="key-tax">{output.tax} tax</span> ·{' '}
        <span className="key-science">{output.science} science</span> · upkeep {output.upkeep} for its buildings
      </p>
      {town.routes.length > 0 && (
        <p className="muted">
          Trade routes:{' '}
          {town.routes
            .map((other) => `${ground.development.cities[ground.development.cityAt[other]]?.name ?? 'a city'} +${routeTrade(game, game.player, other)}`)
            .join(' · ')}
        </p>
      )}
      {output.units > 0 && (
        <p className={output.unpaid > 0 ? 'is-warning' : 'muted'}>
          Its units: −{output.units} Production
          {output.unpaid > 0 && ` · ${output.unpaid} unpaid, one disbands`}{' '}
          <Hint>
            Every unit costs the city that built it {UNIT_SUPPORT} Production a turn, wherever it is, taken off before the city builds. A
            city that cannot pay disbands the newest unit it built, next turn. Give some a new home (a unit in another of your cities can
            make it its home), disband some, or raise its Production.
          </Hint>
        </p>
      )}
      {output.corruption.percent > 0 && (
        <p className="is-warning">
          Corruption {output.corruption.percent}%: −{output.corruption.production} Production, −{output.corruption.trade} Trade{' '}
          <Hint>
            You hold {held} cities, and a {rule.name.toLowerCase()} rules {rule.ruledCities} well. Every city beyond costs every city of
            yours {rule.corruption}% of its Production and Trade.{' '}
            {has(town, Building.Courthouse) ? 'The Courthouse here has halved it.' : 'A Courthouse here would halve it.'}
          </Hint>
        </p>
      )}
    </>
  )
}

/** How the people of the city feel, and why. */
export function People({ ground, game, town }: Props) {
  const { mood } = outputOf(ground, game, town)
  const rule = governmentOf(game, game.player)
  const afield = afieldOf(game, game.player)
  const away = awayFrom(game, town.hex, game.player)
  const specialists = mood.entertainers + mood.taxmen + mood.scientists
  return (
    <>
      <h3 className="section-title">The people</h3>
      {mood.disorder && (
        <p className="city-disorder">
          In disorder: no Production, no Trade
          {(town.riots ?? 0) > 0 && ` · turn ${town.riots} of ${REVOLT_TURNS}`}{' '}
          <Hint>
            More citizens are unhappy than happy. The city makes no Production and no Trade until order is back. Raise the Luxury rate,
            take citizens off the land to entertain,{rule.calmPerUnit > 0 ? ' station units here,' : ''} or build a Temple. A city found in
            disorder {REVOLT_TURNS} turns in a row goes over to a nation you are at war with, with your units in it and the units it built.
          </Hint>
        </p>
      )}
      {mood.celebrating && (
        <p className="city-celebrating">
          We Love the President&rsquo;s Day{' '}
          <Hint>
            No citizen is unhappy and at least as many are happy as content. The city grows by a citizen every turn it has Food to spare.
          </Hint>
        </p>
      )}
      <p>
        <span className="key-happy">{mood.happy} happy</span> · <span className="key-content">{mood.content} content</span> ·{' '}
        <span className="key-unhappy">{mood.unhappy} unhappy</span>
        {specialists > 0 && ` · ${specialists} off the land`}
      </p>
      {mood.unrest > 0 && (
        <p className="muted">
          {mood.unrest} unhappy because of your army{' '}
          <Hint>
            {rule.peaceUnits === null
              ? `${away} military ${away === 1 ? 'unit' : 'units'} homed here ${away === 1 ? 'is' : 'are'} outside your cities, and in a ${rule.name.toLowerCase()} each makes ${unhappyPerUnit(game, game.player, town.hex)} unhappy here. Bring them into any city of yours, give them another home, disband them, set citizens to entertain, or build a Temple, a Theater or a Stadium here.`
              : `You have ${afield} military ${afield === 1 ? 'unit' : 'units'} outside your cities, and a ${rule.name.toLowerCase()} holds ${rule.peaceUnits} there in peace. Every ${UNREST_STEP} beyond, or part of ${UNREST_STEP}, make 1 more citizen unhappy in every city. Bring units into your cities, disband some, or change your government.`}
          </Hint>
        </p>
      )}
      {mood.unrest === 0 && unrestOf(rule, afield + 1) > 0 && (
        <p className="muted">
          Army outside your cities: {afield}, the most in peace{' '}
          <Hint>
            Your {rule.name.toLowerCase()} holds {rule.peaceUnits} military units outside your cities in
            peace: one more and every city has another unhappy citizen. Units standing in a city of yours do not count.
          </Hint>
        </p>
      )}
      {mood.calmed.length > 0 && (
        <p className="muted">Made content: {mood.calmed.map((part) => `${part.citizens} by ${calmer(part.label)}`).join(', ')}.</p>
      )}
    </>
  )
}

/** The city's store of Food: it fills as the citizens leave Food over, and a full store makes a new citizen. */
export function FoodStore({ ground, game, town }: Props) {
  const output = outputOf(ground, game, town)
  const need = growthNeed(town)
  return (
    <>
      <h3 className="section-title">Food store</h3>
      <div className="meter is-food" role="img" aria-label={`${town.food} of ${need} Food stored`}>
        <span style={{ width: `${Math.min(100, (100 * town.food) / Math.max(1, need))}%` }} />
      </div>
      <p className={output.surplus < 0 ? 'is-warning' : undefined}>
        {town.food} of {need} · {growthText(town, output)}
      </p>
      {output.settlers > 0 && (
        <p className="muted">
          Its Settlers eat {output.settlers} Food a turn <Hint>Until they found a city. If the store runs out they are lost.</Hint>
        </p>
      )}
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
  add(mood.entertainers, 'entertainer', `An entertainer: ${SPECIALIST_YIELD} Luxury`, 'entertainer')
  add(mood.taxmen, 'taxman', `A tax collector: ${SPECIALIST_YIELD} tax`, 'taxman')
  add(mood.scientists, 'scientist', `A scientist: ${SCIENTIST_YIELD} science`, 'scientist')
  return (
    <div
      className="citizen-row"
      title="On the land: happy (gold), content (green), unhappy (red). Off the land: entertaining (purple), collecting tax (white), studying (blue)."
    >
      {row.map((one, k) => (
        <Person
          key={k}
          kind={one.kind}
          label={one.label}
          onClick={one.trade && !locked ? () => onChangeTrade(one.trade as Trade) : undefined}
        />
      ))}
    </div>
  )
}

/** Everything about one hex of a city's land in a line, for when the pointer rests on it. */
function landTitle(ground: Ground, hex: number, own: boolean, on: boolean, gives: { food: number; production: number; trade: number }): string {
  const { map, development } = ground
  const parts = [terrainDef(map.terrain[hex]).name]
  const special = specialAt(map, hex)
  if (special) parts.push(special.name.toLowerCase())
  if (richGrass(map, hex)) parts.push('rich soil')
  if (map.rivers[hex] !== 0) parts.push('a river')
  if (!own && development.improvements[hex] !== Improvement.None) parts.push(improvementDef(development.improvements[hex]).name.toLowerCase())
  if (!own && development.rails[hex] !== 0) parts.push('a railroad')
  else if (!own && development.roads[hex] !== 0) parts.push('a road')
  const what = `${parts.join(', ')}: ${gives.food} Food, ${gives.production} Production, ${gives.trade} Trade.`
  return own ? `The city itself, on ${what} Worked for nothing.` : on ? `${what} A citizen works this hex.` : what
}

/** The marks on a hex that is worked: a row each for its Food, its Production and its Trade. */
function LandPips({ cx, cy, gives }: { cx: number; cy: number; gives: { food: number; production: number; trade: number } }) {
  const rows = (['food', 'production', 'trade'] as const).filter((kind) => gives[kind] > 0)
  const top = cy - (rows.length * 6) / 2 + 0.7
  return (
    <>
      {rows.map((kind, r) => {
        const count = gives[kind]
        // More than four in a row are packed closer, to stay on the hex.
        const step = Math.min(5, 20 / count)
        const left = cx - ((count - 1) * step + 4.2) / 2
        return Array.from({ length: count }, (_, k) => (
          <rect key={`${kind}${k}`} className={`land-pip is-${kind}`} x={left + k * step} y={top + r * 6} width="4.2" height="4.6" />
        ))
      })}
    </>
  )
}

/** The city's land, two hexes around it, with a ring on every hex a citizen works. Click a hex to move a citizen. */
export function LandMap({ ground, game, image, town, locked, onToggleWork }: Props) {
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
  // Every hex within the city's reach, with why it cannot put a citizen there: '' for a hex it can work, its own or one another city has and is not working.
  const reach = useMemo(() => new Map(reachOf(ground, town.hex).map((hex) => [hex, workBar(ground, game, town.hex, hex)])), [ground, game, town.hex])
  const worked = outputOf(ground, game, town).worked
  // What each hex gives is shown as the city gets it, under its nation's government.
  const rule = governmentOf(game, game.player)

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
      // Land the city cannot work now is shown faintly: another city's own hex, or a hex another city has a citizen on.
      ctx.globalAlpha = cell.hex === town.hex || reach.get(cell.hex) === '' ? 1 : 0.3
      ctx.drawImage(scratch, cell.x, cell.y)
    }
    ctx.globalAlpha = 1
  }, [cells, ground.map.width, image, reach, town.hex, width, height])

  return (
    <div className="land-map">
      <canvas ref={canvasRef} width={width} height={height} />
      <svg viewBox={`0 0 ${width} ${height}`} aria-label="The land this city works">
        {cells
          .filter((cell) => cell.hex === town.hex || reach.has(cell.hex))
          .map((cell) => {
            const own = cell.hex === town.hex
            const gives = ruledYield(own ? centerYield(ground, cell.hex) : yieldFor(ground, town, cell.hex), rule)
            const on = own || worked.includes(cell.hex)
            const bar = own ? '' : (reach.get(cell.hex) ?? '')
            const cx = cell.x + HEX_W / 2
            const cy = cell.y + HEX_H / 2
            return (
              <g
                key={cell.hex}
                className={own ? 'land-hex is-city' : bar !== '' ? 'land-hex is-taken' : on ? 'land-hex is-worked' : 'land-hex'}
                onClick={locked || own || bar !== '' ? undefined : () => onToggleWork(cell.hex)}
              >
                <path
                  d={`M${cx} ${cell.y + 1} ${cell.x + HEX_W - 1} ${cell.y + 8} ${cell.x + HEX_W - 1} ${cell.y + 23} ${cx} ${cell.y + HEX_H - 2} ${cell.x + 1} ${cell.y + 23} ${cell.x + 1} ${cell.y + 8}Z`}
                />
                {on ? (
                  <LandPips cx={cx} cy={own ? cy + 5 : cy} gives={gives} />
                ) : (
                  <text x={cx} y={cy + 9}>
                    <tspan className="is-food">{gives.food}</tspan>
                    <tspan className="is-production" dx="1.5">
                      {gives.production}
                    </tspan>
                    <tspan className="is-trade" dx="1.5">
                      {gives.trade}
                    </tspan>
                  </text>
                )}
                <title>{bar !== '' ? `${landTitle(ground, cell.hex, own, on, gives)} ${bar}.` : landTitle(ground, cell.hex, own, on, gives)}</title>
              </g>
            )
          })}
      </svg>
    </div>
  )
}

/** Under the land, on one line where there is room: Auto for the city's citizens, and the forest its Settlers keep. */
export function LandControls(props: Props) {
  const { town, locked, mine, onAuto } = props
  return (
    <div className="land-controls">
      <label className="check">
        <input type="checkbox" checked={town.auto} disabled={locked} onChange={(e) => onAuto(e.target.checked)} />
        Auto citizens
        <Hint>
          A worked hex shows a mark for each <span className="key-food">Food</span>, <span className="key-production">Production</span> and{' '}
          <span className="key-trade">Trade</span> it gives, and the others show the same as numbers. Click a hex to put a citizen on it
          or take one off. A hex shown faintly has a citizen of another city on it: it is free again as soon as that city takes its
          citizen off. On Auto the city places its own citizens, and keeps enough off the land to stay in order.
        </Hint>
      </label>
      {mine && <ForestSetting {...props} />}
    </div>
  )
}

/** A share as a choice in a list, and back. */
const shareValue = (share: ForestShare | 'nation'): string => (share === 'nation' ? 'nation' : share === null ? 'alone' : String(share))
const shareOf = (value: string): ForestShare | 'nation' => (value === 'nation' ? 'nation' : value === 'alone' ? null : Number(value))

/** How much of the city's land Settlers on auto keep as forest: the city's own share, and the nation's. */
function ForestSetting({ ground, game, town, locked, onForest, onNationForest }: Props) {
  const nation = nationForest(game)
  const plan = forestPlan(ground, game, game.player, town.hex)
  const shares = FOREST_SHARES.map((share) => (
    <option key={share} value={share}>
      {share}% forest
    </option>
  ))
  // What stands in the way of the work, if anything does.
  const short = plan && plan.forest < plan.aim && !canPlant(game, game.player)
  const over = plan && plan.forest > plan.aim && !canClear(game, game.player)
  return (
    <>
      <label className="forest-row">
        Forest here
        <select value={shareValue(cityForest(town))} disabled={locked} onChange={(e) => onForest(shareOf(e.target.value))}>
          <option value="nation">As every city ({nation === null ? 'left alone' : `${nation}%`})</option>
          <option value="alone">Leave forest alone</option>
          {shares}
        </select>
      </label>
      <label className="forest-row">
        Every city
        <select
          value={shareValue(nation)}
          disabled={locked}
          onChange={(e) => {
            const share = shareOf(e.target.value)
            if (share !== 'nation') onNationForest(share)
          }}
        >
          <option value="alone">Leave forest alone</option>
          {shares}
        </select>
        <Hint>
          Settlers on auto keep this share of the city's forest, grassland, plains, jungle and wetland as forest: they clear forest above
          it and plant below it. A hex with a special resource is left as it is, and is not counted. A city follows the share of every
          city until you give it its own. Clearing takes Farming, and planting takes Bronze working.
        </Hint>
      </label>
      {plan && (
        <span className="forest-count muted">
          Forest {plan.forest} of {plan.open} hexes{plan.forest !== plan.aim && `, to be ${plan.aim}`}
          {short && <span className="is-warning"> · needs Bronze working</span>}
          {over && <span className="is-warning"> · needs Farming</span>}
        </span>
      )}
    </>
  )
}

/** The weapon soldiers of a type are offered first: the newest the nation can make that is carried in the hand, or the newest vehicle for Operators. */
function usualWeapon(weapons: readonly WeaponDef[], soldier: number): WeaponDef | undefined {
  const first = soldier === Soldier.Operator ? 'vehicle' : 'hand'
  const fitting = weapons.filter((weapon) => weapon.kind === first)
  return fitting[fitting.length - 1] ?? weapons[weapons.length - 1]
}

/** What the city is building, how far along it is, and the buttons that buy it and change it. */
export function BuildNow({
  ground,
  game,
  town,
  locked,
  onBuy,
  onAutoBuilds,
  onAllAutoBuilds,
  choosing,
  onChoose,
}: Props & { choosing: boolean; onChoose: (on: boolean) => void }) {
  const nation = game.player
  const order = town.build
  const auto = autoBuilds(town)
  const mine = townsOf(game, nation)
  const onAutoCount = mine.filter(autoBuilds).length
  const price = buyPrice(game, nation, town)
  const barToBuy = buyBar(game, nation, town.hex)
  const waitsForCitizen = order?.kind === 'unit' && order.soldier === Soldier.Settlers && !canSendSettlers(town)
  const cost = order ? orderCost(game, nation, order) : 0
  const stored = Math.min(town.shields, cost)
  return (
    <>
      <h3 className="section-title">Production</h3>
      {order ? (
        <>
          <p className="build-now">
            <strong>{orderName(order)}</strong>
          </p>
          <div className="meter is-production" role="img" aria-label={`${stored} of ${cost} Production`}>
            <span style={{ width: `${cost > 0 ? (100 * stored) / cost : 0}%` }} />
          </div>
          <p className="muted">
            {stored} of {cost} Production · {whenDone(ground, game, town)}
            {waitsForCitizen && <span className="is-warning"> Settlers take a citizen: the city must have two.</span>}
          </p>
        </>
      ) : auto ? (
        <p className="build-now">
          Nothing: no improvement to build
          {town.shields > 0 ? ` (${town.shields} stored)` : ''}
        </p>
      ) : (
        <p className="build-now is-warning">
          Nothing: waiting for an order
          {town.shields > 0 ? ` (${town.shields} stored)` : ''}
        </p>
      )}
      <div className="buy-row">
        <button
          type="button"
          className={choosing ? 'button is-on' : !order && !auto && !locked ? 'button is-flashing' : 'button'}
          onClick={() => onChoose(!choosing)}
        >
          {choosing ? 'Show the buildings' : order ? 'Change' : 'Choose what to build'}
        </button>
        {order && (
          <button
            type="button"
            className="button"
            disabled={locked || barToBuy !== ''}
            onClick={onBuy}
            title={
              barToBuy === 'ready next turn'
                ? 'It is ready next turn.'
                : barToBuy !== ''
                  ? `Cannot buy: ${barToBuy}.`
                  : 'Money finishes it at once: it is ready next turn.'
            }
          >
            {price === null ? 'Buy' : `Buy for ${price}`}
          </button>
        )}
        {order && barToBuy !== '' && barToBuy !== 'ready next turn' && <span className="muted">Cannot buy: {barToBuy}.</span>}
      </div>
      <label className="check">
        <input type="checkbox" checked={auto} disabled={locked} onChange={(e) => onAutoBuilds(e.target.checked)} />
        Auto: the city chooses its improvements
        <Hint>
          On auto the city always builds a city improvement while one is left, and never asks what to build. It does not look at your
          income: watch your Money, for a nation that cannot pay loses a building. It builds no units, wonders, Barracks, Academy or
          Fortress: what you order here by hand it builds once, then it chooses again. The two buttons put every city you hold on auto,
          or take every one off.
        </Hint>
      </label>
      <div className="buy-row">
        <button
          type="button"
          className="button"
          disabled={locked || onAutoCount === mine.length}
          onClick={() => onAllAutoBuilds(true)}
          title="Every city you hold chooses its own city improvements from now on. What each is building now it finishes first."
        >
          All cities on auto
        </button>
        <button
          type="button"
          className="button"
          disabled={locked || onAutoCount === 0}
          onClick={() => onAllAutoBuilds(false)}
          title="Every city you hold waits for your orders again. What each is building now it goes on with."
        >
          All cities off
        </button>
        <span className="muted">
          {onAutoCount} of {mine.length} on auto
        </span>
      </div>
    </>
  )
}

/** What the build list says beside a building the city asks for. */
const ASKED: Readonly<Record<Need, string>> = {
  grow: 'The city asks for this: it cannot grow without one.',
  unrest: 'The city asks for this: its citizens are restless.',
  corruption: 'The city asks for this: corruption is taking its Production and Trade.',
}

/** Everything the city could build instead: a unit of any soldiers and weapon the nation knows, or a building. */
export function BuildChoices({ ground, game, town, locked, onSetBuild }: Props) {
  const nation = game.player
  const output = outputOf(ground, game, town)
  const weapons = weaponsOf(game, nation)
  // Operators are offered once the nation can make a machine for them to run.
  const soldiers = soldiersOf(game, nation).filter((one) => carriesNoWeapon(one.id) || weapons.some((weapon) => one.carries.includes(weapon.kind)))
  const [soldier, setSoldier] = useState<number>(() => (town.build?.kind === 'unit' ? town.build.soldier : Soldier.Attacker))
  const [pickedWeapon, setPickedWeapon] = useState<number>(() => (town.build?.kind === 'unit' && town.build.weapon !== null ? town.build.weapon : -1))
  const settlers = carriesNoWeapon(soldier)
  // Operators are offered the machines, and everyone else the rest.
  const offered = weapons.filter((one) => soldierDef(soldier).carries.includes(one.kind))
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
  // A city with no order: the buttons that would give it one flash.
  const flash = order === null && !locked ? ' is-flashing' : ''
  // What the city asks for is marked, and comes first.
  const asked = asksOf(ground, game, town)
  const askedFor = (building: number): Ask | undefined => asked.find((ask) => ask.building === building)
  const toBuild = buildingsOf(game, nation)
    .filter((building) => !complete(town, building.id))
    .sort((a, b) => Number(askedFor(b.id) !== undefined) - Number(askedFor(a.id) !== undefined))
  const wonders = WONDERS.filter((wonder) => knows(game, nation, wonder.discovery) && wonderCity(game, wonder.id) < 0)
  return (
    <>
      <h3 className="section-title">
        Build a unit{' '}
        <Hint>
          A city keeps building the same unit until you change its order. Every unit costs the city that built it {UNIT_SUPPORT} Production
          a turn, wherever it is, and no money; Settlers eat {SETTLERS_FOOD} Food from it besides. If the city is taken or razed, the units
          it built are lost with it.{town.port ? '' : ' Ships are built only in a city beside water.'} What is stored carries over when you
          change the order, and is all used up by whatever the city finishes.
        </Hint>
      </h3>
      <div className="buy-row">
        <select
          value={soldier}
          onChange={(e) => {
            // Other soldiers are offered their own usual weapon.
            setSoldier(Number(e.target.value))
            setPickedWeapon(-1)
          }}
          aria-label="Soldiers"
        >
          {[false, true].map((unarmed) => (
            <optgroup key={String(unarmed)} label={unarmed ? 'Not military' : 'Military'}>
              {soldiers
                .filter((one) => carriesNoWeapon(one.id) === unarmed)
                .map((one) => (
                  <option key={one.id} value={one.id}>
                    {one.name} ({one.cost})
                  </option>
                ))}
            </optgroup>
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
          ? 'Attack 0 · Defense 1 · Movement 2'
          : settlers
            ? `Attack ${numbers.attack} · Defense ${numbers.defense} · Movement ${numbers.movement}`
          : `${trainingDef(training).name}s · Attack ${trim(numbers.attack)} · Defense ${trim(numbers.defense)} · ${weapon?.travel === 'air' ? `Movement ${numbers.movement}${airTurnsOf(weapon) === Infinity ? '' : `, in the air ${airTurnsOf(weapon) === 1 ? '1 turn' : `${airTurnsOf(weapon)} turns`}`}` : `Movement ${numbers.movement}`}`}
        {soldier === Soldier.Settlers ? (
          <>
            {' '}
            <Hint>
              Settlers build roads and improvements, and found cities. They take one citizen with them, and eat {SETTLERS_FOOD} Food a turn
              from this city until they found one.
            </Hint>
          </>
        ) : settlers ? (
          soldierDef(soldier).special !== '' && (
            <>
              {' '}
              <Hint>{soldierDef(soldier).special}</Hint>
            </>
          )
        ) : (
          weapon &&
          weapon.special !== '' && (
            <>
              {' '}
              <Hint>{weapon.special}.</Hint>
            </>
          )
        )}
      </p>
      <div className="buy-row">
        <button
          type="button"
          className={`button${unitBar === '' ? flash : ''}`}
          disabled={locked || unitBar !== '' || sameOrder(order, unitOrder)}
          onClick={() => onSetBuild(unitOrder)}
        >
          {sameOrder(order, unitOrder) ? 'In work' : 'Build this'}
        </button>
        <span className="muted">
          {unitBar !== '' ? `Cannot: ${unitBar}.` : `${orderCost(game, nation, unitOrder)} Production · ${timeFor(unitOrder)}`}
        </span>
      </div>

      <h3 className="section-title">Build a building</h3>
      {toBuild.length === 0 && <p className="muted">None left to build.</p>}
      <ul className="building-list">
        {toBuild.map((building) => {
          const one: BuildOrder = { kind: 'building', building: building.id }
          const bar = orderBar(game, nation, town.hex, one)
          const current = sameOrder(order, one)
          const ask = askedFor(building.id)
          return (
            <li key={building.id} className={current ? 'is-current' : ask ? 'is-asked' : undefined}>
              <span className="building-name">
                {building.name}
                {partsOf(building.id) > 1 && `, part ${partsBuilt(town, building.id) + 1} of ${partsOf(building.id)}`}
                {ask && <span className="building-asked"> · asked for</span>}{' '}
                <Hint label={`What the ${building.name} does`}>
                  {building.effect}.{ask && ` ${ASKED[ask.why]}`}
                </Hint>
              </span>
              <span className="muted building-effect">
                {orderCost(game, nation, one)} Production · {timeFor(one)} · upkeep {building.upkeep}
                {bar !== '' && ` · cannot: ${bar}`}
              </span>
              <button type="button" className={`button${bar === '' ? flash : ''}`} disabled={locked || bar !== '' || current} onClick={() => onSetBuild(one)}>
                {current ? 'In work' : 'Build'}
              </button>
            </li>
          )
        })}
      </ul>

      <h3 className="section-title">
        Build a wonder{' '}
        <Hint>A wonder is built once in the world: the first nation to finish it has it, and it goes with its city.</Hint>
      </h3>
      {wonders.length === 0 && <p className="muted">None left to build.</p>}
      <ul className="building-list">
        {wonders.map((wonder) => {
          const one: BuildOrder = { kind: 'wonder', wonder: wonder.id }
          const bar = orderBar(game, nation, town.hex, one)
          const current = sameOrder(order, one)
          return (
            <li key={wonder.id} className={current ? 'is-current' : undefined}>
              <span className="building-name">
                {wonder.name} <Hint label={`What ${wonder.name} does`}>{wonder.text}.</Hint>
              </span>
              <span className="muted building-effect">
                {orderCost(game, nation, one)} Production · {timeFor(one)} · no upkeep
                {bar !== '' && ` · cannot: ${bar}`}
              </span>
              <button type="button" className="button" disabled={locked || bar !== '' || current} onClick={() => onSetBuild(one)}>
                {current ? 'In work' : 'Build'}
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}

/** Sells a building of the player's city: its price on the button, and a second click to be sure. */
function SellButton({
  game,
  town,
  building,
  locked,
  asking,
  onAsk,
  onSell,
}: {
  game: GameState
  town: Town
  building: number
  locked: boolean
  asking: boolean
  onAsk: (building: number) => void
  onSell: (building: number) => void
}) {
  const bar = sellBar(game, game.player, town.hex, building)
  const price = sellPrice(building)
  return (
    <button
      type="button"
      className={asking ? 'button is-on' : 'button'}
      disabled={locked || bar !== ''}
      title={bar !== '' ? `Cannot sell: ${bar}.` : asking ? 'Click again to sell it.' : `Sells it for ${price} money. A city sells one building a turn.`}
      onClick={() => {
        if (!asking) return onAsk(building)
        onAsk(-1)
        onSell(building)
      }}
      onBlur={() => asking && onAsk(-1)}
    >
      {asking ? `Sure? ${price}` : `Sell ${price}`}
    </button>
  )
}

/** The buildings the city has. */
export function Buildings({ game, town, mine, locked, onSell }: Props) {
  const built = BUILDINGS.filter((building) => has(town, building.id))
  // Selling is asked twice: the first click arms the button, the second sells.
  const [asking, setAsking] = useState(-1)
  const wonders = wondersIn(game, town.hex)
  return (
    <>
      {wonders.length > 0 && (
        <>
          <h3 className="section-title">Wonders</h3>
          <ul className="building-list">
            {wonders.map((wonder) => (
              <li key={wonder.id} className="is-built">
                <span className="building-name">
                  {wonder.name} <Hint label={`What ${wonder.name} does`}>{wonder.text}.</Hint>
                </span>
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
                {partsOf(building.id) > 1 && `, ${partsBuilt(town, building.id)} of ${partsOf(building.id)} parts`}
                <span className="muted"> upkeep {building.upkeep * partsBuilt(town, building.id)}</span>{' '}
                <Hint label={`What the ${building.name} does`}>{building.effect}.</Hint>
              </span>
              {mine && <SellButton game={game} town={town} building={building.id} locked={locked} asking={asking === building.id} onAsk={setAsking} onSell={onSell} />}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
