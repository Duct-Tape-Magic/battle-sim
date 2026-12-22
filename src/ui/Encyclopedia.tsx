import { useEffect, useMemo, useState } from 'react'
import { BUILDINGS, buildingDef, partsOf } from '../data/buildings.ts'
import { AGE_PRICES, AGES, DISCOVERIES, discoveryDef, priceOfDiscovery } from '../data/discoveries.ts'
import type { DiscoveryDef } from '../data/discoveries.ts'
import { Improvement, IMPROVEMENTS } from '../data/improvements.ts'
import {
  CITY_FOOD,
  CITY_PRODUCTION,
  CLEAR,
  CLEAR_DISCOVERY,
  FARM_FOOD,
  GOLD,
  IMPROVE_TURNS,
  MINE_PRODUCTION,
  PLANT,
  PLANT_DISCOVERY,
  RAIL_PERCENT,
  RICH_GRASS_PRODUCTION,
  RIVER_TRADE,
  ROAD_TRADE,
  ROAD_TRADE_LAND,
  SPECIALS,
  TERRAIN_YIELD,
} from '../data/land.ts'
import type { Yield } from '../data/land.ts'
import { RAILROAD_DISCOVERY, Route, routeDef } from '../data/routes.ts'
import { MOBILITY_CLASSES, MOBILITY_LABELS, TERRAIN, Terrain, terrainDef } from '../data/terrain.ts'
import { WONDERS } from '../data/wonders.ts'
import type { GameState } from '../engine/game/game.ts'
import { bringsOf, leadsTo } from '../engine/science/science.ts'
import { BattleResultsPage } from './BattleResults.tsx'
import { UnitsPage } from './UnitGallery.tsx'
import { YourUnitsPage } from './YourUnits.tsx'

/** The pages of the encyclopedia, in the order of their tabs. */
const PAGES = [
  { key: 'yours', name: 'Your units' },
  { key: 'battles', name: 'Battle results' },
  { key: 'units', name: 'Units' },
  { key: 'discoveries', name: 'Discoveries' },
  { key: 'wonders', name: 'Wonders' },
  { key: 'buildings', name: 'City improvements' },
  { key: 'land', name: 'Land' },
] as const

type PageKey = (typeof PAGES)[number]['key']

interface Props {
  /** The game as it stands: the first two pages count the player's units and battles. */
  game: GameState
  /** What the player's nation has discovered, and what it works toward: both are marked in the tree. */
  known: readonly string[]
  researching: string | null
  onClose: () => void
}

/**
 * The encyclopedia: everything in the game and what it does, in one window
 * (PLAN.md, decision 201). Its pages are read from the game's own tables, so
 * none of them can say something the rules do not. The first two pages are
 * about the game being played: the units the player has, and those lost and
 * destroyed in battle.
 */
export function Encyclopedia({ game, known, researching, onClose }: Props) {
  const [page, setPage] = useState<PageKey>('yours')

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="gallery panel" role="dialog" aria-label="Encyclopedia">
      <header className="gallery-head">
        <h2 className="panel-title">Encyclopedia</h2>
        <div className="pedia-tabs" role="tablist" aria-label="Pages">
          {PAGES.map((one) => (
            <button
              key={one.key}
              type="button"
              role="tab"
              aria-selected={one.key === page}
              className={one.key === page ? 'button is-on' : 'button'}
              onClick={() => setPage(one.key)}
            >
              {one.name}
            </button>
          ))}
        </div>
        <button type="button" className="button square close" onClick={onClose} aria-label="Close" title="Close (Esc)">
          ×
        </button>
      </header>
      <div className="gallery-body" role="tabpanel" aria-label={PAGES.find((one) => one.key === page)?.name}>
        {page === 'yours' && <YourUnitsPage game={game} />}
        {page === 'battles' && <BattleResultsPage game={game} />}
        {page === 'units' && <UnitsPage />}
        {page === 'discoveries' && <DiscoveriesPage known={known} researching={researching} />}
        {page === 'wonders' && <WondersPage />}
        {page === 'buildings' && <BuildingsPage />}
        {page === 'land' && <LandPage />}
      </div>
    </div>
  )
}

// -- Discoveries: the tree --------------------------------------------------------------------------------------

const BOX_W = 150
const BOX_H = 44
const GAP_X = 46
const GAP_Y = 8

interface Placed {
  readonly def: DiscoveryDef
  readonly x: number
  readonly y: number
}

/**
 * Where each discovery stands in the tree. A discovery is one column to the
 * right of the last thing it needs, so every line runs from left to right;
 * in a column they are ordered by where what they need stands, which keeps
 * the lines short.
 */
function layTree(): { placed: Map<string, Placed>; width: number; height: number } {
  const depth = new Map<string, number>()
  const depthOf = (key: string): number => {
    const kept = depth.get(key)
    if (kept !== undefined) return kept
    const needs = discoveryDef(key).needs
    const mine = needs.length === 0 ? 0 : 1 + Math.max(...needs.map(depthOf))
    depth.set(key, mine)
    return mine
  }
  const columns: DiscoveryDef[][] = []
  for (const def of DISCOVERIES) (columns[depthOf(def.key)] ??= []).push(def)
  const row = new Map<string, number>()
  const placed = new Map<string, Placed>()
  let rows = 0
  columns.forEach((column, at) => {
    const listed = (def: DiscoveryDef): number => DISCOVERIES.indexOf(def)
    const pull = (def: DiscoveryDef): number =>
      def.needs.length === 0 ? listed(def) : def.needs.reduce((sum, key) => sum + (row.get(key) ?? 0), 0) / def.needs.length
    const ordered = [...column].sort((a, b) => pull(a) - pull(b) || listed(a) - listed(b))
    // Each takes the row nearest what it needs that is still free below the one before it.
    let next = 0
    for (const def of ordered) {
      const wanted = def.needs.length === 0 ? next : Math.round(pull(def))
      const mine = Math.max(next, wanted)
      row.set(def.key, mine)
      placed.set(def.key, { def, x: at * (BOX_W + GAP_X), y: mine * (BOX_H + GAP_Y) })
      next = mine + 1
      rows = Math.max(rows, next)
    }
  })
  return { placed, width: columns.length * (BOX_W + GAP_X) - GAP_X, height: rows * (BOX_H + GAP_Y) - GAP_Y }
}

/** Everything a discovery needs, and everything those need, back to the start. */
function allNeeds(key: string, into = new Set<string>()): Set<string> {
  for (const need of discoveryDef(key).needs) {
    if (into.has(need)) continue
    into.add(need)
    allNeeds(need, into)
  }
  return into
}

function DiscoveriesPage({ known, researching }: { known: readonly string[]; researching: string | null }) {
  const tree = useMemo(layTree, [])
  const [chosen, setChosen] = useState<string>(researching ?? DISCOVERIES[0].key)
  const have = useMemo(() => new Set(known), [known])
  const before = useMemo(() => allNeeds(chosen), [chosen])
  const def = discoveryDef(chosen)
  const after = leadsTo(chosen)
  const brings = bringsOf(chosen)
  const names = (keys: readonly string[]): string => keys.map((key) => discoveryDef(key).name).join(', ')
  return (
    <>
      <p className="muted pedia-note">
        {DISCOVERIES.length} discoveries in {AGES.length} ages. A line runs from each discovery to the ones that need it. Click one
        to see what it needs, what it leads to and what it brings: everything it needs, back to the start, is outlined. Yours are
        ticked.
      </p>
      <div className="pedia-ages">
        {AGES.map((age) => (
          <span key={age.id} className={`pedia-age age-${age.id}`}>
            {age.id}. {age.name} · {AGE_PRICES[age.id - 1]} science
          </span>
        ))}
      </div>
      <section className="pedia-chosen" aria-live="polite">
        <h3 className="card-name">
          {def.name} <span className="muted">· age {def.age}, {AGES[def.age - 1].name} · {priceOfDiscovery(def.key).toLocaleString('en-US')} science</span>
        </h3>
        <p className="card-line">
          <span className="muted">Needs:</span> {def.needs.length === 0 ? 'nothing' : names(def.needs)}
          {before.size > def.needs.length ? <span className="muted"> ({before.size} discoveries in all)</span> : null}
        </p>
        <p className="card-line">
          <span className="muted">Leads to:</span> {after.length === 0 ? 'nothing more' : after.map((one) => one.name).join(', ')}
        </p>
        <p className="card-line">
          <span className="muted">Brings:</span> {brings.length === 0 ? 'nothing of its own: it is a step to what comes after' : brings.join(', ')}
        </p>
      </section>
      <div className="pedia-tree-scroll">
        <div className="pedia-tree" style={{ width: tree.width, height: tree.height }}>
          <svg className="pedia-lines" width={tree.width} height={tree.height} aria-hidden="true">
            {DISCOVERIES.flatMap((one) =>
              one.needs.map((need) => {
                const from = tree.placed.get(need)!
                const to = tree.placed.get(one.key)!
                const x1 = from.x + BOX_W
                const y1 = from.y + BOX_H / 2
                const x2 = to.x
                const y2 = to.y + BOX_H / 2
                const bend = Math.max(16, (x2 - x1) / 2)
                const lit = (one.key === chosen || before.has(one.key)) && (need === chosen || before.has(need))
                const next = need === chosen
                return (
                  <path
                    key={`${need}>${one.key}`}
                    className={lit ? 'pedia-line is-lit' : next ? 'pedia-line is-next' : 'pedia-line'}
                    d={`M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`}
                  />
                )
              }),
            )}
          </svg>
          {DISCOVERIES.map((one) => {
            const at = tree.placed.get(one.key)!
            const marks = [
              `pedia-box age-${one.age}`,
              one.key === chosen ? 'is-on' : '',
              before.has(one.key) ? 'is-needed' : '',
              have.has(one.key) ? 'is-known' : '',
            ]
            return (
              <button
                key={one.key}
                type="button"
                className={marks.filter(Boolean).join(' ')}
                style={{ left: at.x, top: at.y, width: BOX_W, height: BOX_H }}
                aria-pressed={one.key === chosen}
                title={`${one.name}: age ${one.age}${have.has(one.key) ? ', discovered' : one.key === researching ? ', being worked on' : ''}`}
                onClick={() => setChosen(one.key)}
              >
                <span className="pedia-box-name">
                  {have.has(one.key) ? '✓ ' : one.key === researching ? '… ' : ''}
                  {one.name}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}

// -- Wonders ------------------------------------------------------------------------------------------------------

function WondersPage() {
  return (
    <>
      <p className="muted pedia-note">
        {WONDERS.length} wonders, three to an age. A wonder is built once in all the world, in one city, and works for every city of
        the nation that holds that city. Whoever takes the city takes the wonder. A nation can build a wonder only once another nation
        knows its discovery too.
      </p>
      {AGES.map((age) => (
        <section key={age.id}>
          <h3 className="section-title">
            {age.id}. {age.name}
          </h3>
          <div className="cards wide">
            {WONDERS.filter((one) => one.age === age.id).map((one) => (
              <article key={one.id} className="card">
                <h4 className="card-name">{one.name}</h4>
                <p className="card-line">{one.text}.</p>
                <p className="card-line muted">
                  Costs {one.cost} Production. Comes with the discovery {discoveryDef(one.discovery).name}.
                </p>
              </article>
            ))}
          </div>
        </section>
      ))}
    </>
  )
}

// -- City improvements --------------------------------------------------------------------------------------------

function BuildingsPage() {
  return (
    <>
      <p className="muted pedia-note">
        {BUILDINGS.length} things a city can build for itself. Each costs Production once, and money every turn to keep.
      </p>
      <table className="pedia-table">
        <thead>
          <tr>
            <th scope="col">Improvement</th>
            <th scope="col">What it does</th>
            <th scope="col" className="num">Cost</th>
            <th scope="col" className="num">Upkeep</th>
            <th scope="col">Comes with</th>
            <th scope="col">Needs first</th>
          </tr>
        </thead>
        <tbody>
          {BUILDINGS.map((one) => (
            <tr key={one.id}>
              <th scope="row">{one.name}</th>
              <td>{one.effect}.</td>
              <td className="num">{partsOf(one.id) > 1 ? `${one.cost} a part` : one.cost}</td>
              <td className="num">{partsOf(one.id) > 1 ? `${one.upkeep} a part` : one.upkeep}</td>
              <td>{discoveryDef(one.discovery).name}</td>
              <td>{one.needs === null ? '' : buildingDef(one.needs).name}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

// -- Land ---------------------------------------------------------------------------------------------------------

function gives(one: Yield): string {
  return `${one.food} / ${one.production} / ${one.trade}`
}

function moves(terrain: number): string {
  const def = terrainDef(terrain)
  if (def.water) return 'ships only'
  const costs = MOBILITY_CLASSES.map((kind) => def.moveCost[kind])
  if (costs.every((cost) => cost === costs[0])) return `${costs[0]}`
  return MOBILITY_CLASSES.map((kind) => `${MOBILITY_LABELS[kind].toLowerCase()} ${def.moveCost[kind] ?? 'no'}`).join(', ')
}

function landNames(terrains: readonly number[]): string {
  return terrains.map((id) => terrainDef(id).name.toLowerCase()).join(', ')
}

function LandPage() {
  const farm = IMPROVEMENTS[Improvement.Farmland]
  const mine = IMPROVEMENTS[Improvement.Mine]
  const fort = IMPROVEMENTS[Improvement.Fort]
  const farmLands = Object.keys(FARM_FOOD).map(Number)
  const mineLands = Object.keys(MINE_PRODUCTION).map(Number)
  const slow = Object.keys(IMPROVE_TURNS).map(Number)
  return (
    <>
      <h3 className="section-title">Land</h3>
      <p className="muted pedia-note">
        What a citizen working one hex brings the city, as Food / Production / Trade. A hex with a special resource gives what is
        shown for the resource in place of what the bare land gives. About half of all grassland is rich and gives{' '}
        {RICH_GRASS_PRODUCTION} Production as well. Some hills hold {GOLD.name.toLowerCase()} ({gives(GOLD.gives)}).
      </p>
      <table className="pedia-table">
        <thead>
          <tr>
            <th scope="col">Land</th>
            <th scope="col" className="num">Gives</th>
            <th scope="col">Special resource</th>
            <th scope="col">Movement to enter</th>
            <th scope="col" className="num">Defense</th>
            <th scope="col">Notes</th>
          </tr>
        </thead>
        <tbody>
          {TERRAIN.map((one) => {
            const special = SPECIALS[one.id]
            return (
              <tr key={one.id}>
                <th scope="row">{one.name}</th>
                <td className="num">{gives(TERRAIN_YIELD[one.id])}</td>
                <td className="nowrap">
                  {special
                    ? `${special.name}: ${gives(special.gives)}`
                    : one.id === Terrain.Grassland
                      ? `Rich: ${gives({ ...TERRAIN_YIELD[one.id], production: TERRAIN_YIELD[one.id].production + RICH_GRASS_PRODUCTION })}`
                      : ''}
                </td>
                <td>{moves(one.id)}</td>
                <td className="num">{one.water || !one.defensePercent ? '' : `+${one.defensePercent}%`}</td>
                <td>
                  {[one.sightBonus > 0 ? `A unit here sees ${one.sightBonus} further.` : '', one.notes].filter(Boolean).join(' ')}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="muted pedia-note">
        A river through a hex adds {RIVER_TRADE} Trade. The hex a city stands on is always worked, and gives {CITY_FOOD} more Food
        and at least {CITY_PRODUCTION} Production.
      </p>

      <h3 className="section-title">What Settlers build on it</h3>
      <table className="pedia-table">
        <thead>
          <tr>
            <th scope="col">Work</th>
            <th scope="col">What it does</th>
            <th scope="col">On</th>
            <th scope="col" className="num">Turns</th>
            <th scope="col">Comes with</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{farm.name}</th>
            <td>
              +{FARM_FOOD[farmLands[0]]} Food. {farm.needsWater ? 'Needs water: a river, a lake, the sea, a city or watered farmland beside it.' : ''}
            </td>
            <td>{landNames(farmLands)}</td>
            <td className="num">
              {farm.turns}
              {slow.some((id) => farmLands.includes(id)) ? ` (${slow.filter((id) => farmLands.includes(id)).map((id) => `${terrainDef(id).name.toLowerCase()} ${IMPROVE_TURNS[id]}`).join(', ')})` : ''}
            </td>
            <td>{farm.discovery ? discoveryDef(farm.discovery).name : ''}</td>
          </tr>
          <tr>
            <th scope="row">{mine.name}</th>
            <td>{mineLands.map((id) => `+${MINE_PRODUCTION[id]} Production in ${terrainDef(id).name.toLowerCase()}`).join(', ')}.</td>
            <td>{landNames(mineLands)}</td>
            <td className="num">
              {mineLands.map((id) => `${terrainDef(id).name.toLowerCase()} ${IMPROVE_TURNS[id] ?? 5}`).join(', ')}
            </td>
            <td>{mine.discovery ? discoveryDef(mine.discovery).name : ''}</td>
          </tr>
          <tr>
            <th scope="row">{routeDef(Route.Road).name}</th>
            <td>
              {routeDef(Route.Road).notes} +{ROAD_TRADE} Trade on {landNames(ROAD_TRADE_LAND)}.
            </td>
            <td>any land</td>
            <td className="num">by the land</td>
            <td></td>
          </tr>
          <tr>
            <th scope="row">{routeDef(Route.Railroad).name}</th>
            <td>
              A tenth of a Movement point to move along, whatever the land. A worked hex with a railroad gives {RAIL_PERCENT}% more
              Food, Production and Trade, each rounded down.
            </td>
            <td>over a road</td>
            <td className="num">by the land</td>
            <td>{discoveryDef(RAILROAD_DISCOVERY).name}</td>
          </tr>
          <tr>
            <th scope="row">{fort.name}</th>
            <td>A unit in it defends at +{fort.defensePercent}%, on top of what the land gives.</td>
            <td>{landNames(fort.terrains)}</td>
            <td className="num">{fort.turns}</td>
            <td>{fort.discovery ? discoveryDef(fort.discovery).name : ''}</td>
          </tr>
          {Object.entries(CLEAR).map(([from, work]) => (
            <tr key={`clear-${from}`}>
              <th scope="row">{work.name}</th>
              <td>The hex becomes {terrainDef(work.to).name.toLowerCase()}.</td>
              <td>{terrainDef(Number(from)).name.toLowerCase()}</td>
              <td className="num">{work.turns}</td>
              <td>{discoveryDef(CLEAR_DISCOVERY).name}</td>
            </tr>
          ))}
          <tr>
            <th scope="row">Plant a forest</th>
            <td>The hex becomes forest.</td>
            <td>{landNames(Object.keys(PLANT).map(Number))}</td>
            <td className="num">
              {Object.entries(PLANT)
                .map(([from, work]) => `${terrainDef(Number(from)).name.toLowerCase()} ${work.turns}`)
                .join(', ')}
            </td>
            <td>{discoveryDef(PLANT_DISCOVERY).name}</td>
          </tr>
        </tbody>
      </table>
    </>
  )
}
