import { useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { CITY_SIZES, industryDef } from '../data/cities.ts'
import { Improvement, IMPROVEMENTS, improvementDef } from '../data/improvements.ts'
import type { ImprovementDef } from '../data/improvements.ts'
import { Route, routeDef } from '../data/routes.ts'
import {
  MOBILITY_CLASSES,
  MOBILITY_LABELS,
  RIVER_DEFENSE_PERCENT,
  RIVER_CROSSING_COST,
  TERRAIN,
  terrainDef,
} from '../data/terrain.ts'
import { buildNeighborTable } from '../engine/hex/grid.ts'
import { ALL_DIRECTIONS, DIRECTION_LABELS } from '../engine/hex/hex.ts'
import { cityLand, improvementBar, possibleImprovements, routeAt } from '../engine/map/development.ts'
import type { City, Development } from '../engine/map/development.ts'
import { WORLD_SIZES } from '../engine/map/generator.ts'
import { hasRiver } from '../engine/map/types.ts'
import type { GameMap } from '../engine/map/types.ts'
import { hexPixels } from '../render/mapImage.ts'
import type { MapImage } from '../render/mapImage.ts'
import { HEX_H, HEX_W } from '../render/pixelHex.ts'
import type { WorldChoice } from './world.ts'

interface Props {
  map: GameMap
  image: MapImage
  /** What has been built on the world in the year being shown. */
  development: Development
  /** The selected hex, or -1 for none. */
  index: number
  world: WorldChoice
  /** The units on the selected hex, shown above everything else about it. */
  units?: ReactNode
  /** Has the player seen the selected hex? If not, nothing about it is told. */
  known?: boolean
  onClose: () => void
}

/** The panel that explains the selected hex, or the world when nothing is selected. */
export function Inspector({ map, image, development, index, world, units, known = true, onClose }: Props) {
  const neighbors = useMemo(() => buildNeighborTable(map), [map])
  if (index < 0 || index >= map.terrain.length) {
    return <WorldSummary map={map} development={development} world={world} />
  }
  if (!known) {
    const column = index % map.width
    return (
      <aside className="panel inspector" aria-label="Selected hex">
        <div className="inspector-head">
          <div className="inspector-title">
            <h2 className="panel-title">Unexplored</h2>
            <div className="muted">
              Hex {column}, {(index - column) / map.width}
            </div>
            <p className="inspector-notes">Nobody in your army has seen this land yet. Send a unit there to find out what it is.</p>
          </div>
          <button type="button" className="button square close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
      </aside>
    )
  }

  const def = terrainDef(map.terrain[index])
  const col = index % map.width
  const row = (index - col) / map.width
  const riverSides = ALL_DIRECTIONS.filter((d) => hasRiver(map, index, d)).map(
    (d) => DIRECTION_LABELS[d],
  )
  const cityId = development.cityAt[index]
  const city = cityId >= 0 ? development.cities[cityId] : null
  const improvement = improvementDef(development.improvements[index])
  const workerId = development.workedBy[index]
  const worker = workerId >= 0 ? development.cities[workerId] : null
  const rails = ALL_DIRECTIONS.filter((d) => routeAt(development, index, d) === Route.Railroad)
  const roads = ALL_DIRECTIONS.filter((d) => routeAt(development, index, d) === Route.Road)
  const fortBonus = improvement.defensePercent

  return (
    <aside className="panel inspector" aria-label="Selected hex">
      <div className="inspector-head">
        <HexPicture image={image} col={col} row={row} />
        <div className="inspector-title">
          <h2 className="panel-title">{city ? city.name : def.name}</h2>
          <div className="muted">
            {city && `${CITY_SIZES[city.size].name}${city.capital ? ', a capital' : ''} · `}Hex {col}, {row}
          </div>
          <p className="inspector-notes">
            {city ? `Stands on ${def.name.toLowerCase()}. ${def.notes}` : def.notes}
          </p>
        </div>
        <button type="button" className="button square close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>

      {units}

      {city && <CityFacts city={city} development={development} neighbors={neighbors} />}

      {improvement.id !== Improvement.None && (
        <>
          <h3 className="section-title">{improvement.name}</h3>
          <p>{improvement.notes}</p>
          <dl className="facts">
            <dt>Gives</dt>
            <dd>{yieldText(improvement)}</dd>
            <dt>{improvement.builtBy === 'city' ? 'Worked by' : 'Built by'}</dt>
            <dd>{improvement.builtBy === 'city' ? (worker ? worker.name : 'No city') : 'Engineers'}</dd>
          </dl>
        </>
      )}

      {(rails.length > 0 || roads.length > 0) && (
        <>
          <h3 className="section-title">{rails.length > 0 ? 'Railroad' : 'Road'}</h3>
          <dl className="facts">
            {rails.length > 0 && (
              <>
                <dt>Railroad</dt>
                <dd>To the {joinWords(rails.map((d) => DIRECTION_LABELS[d]))}</dd>
              </>
            )}
            {roads.length > 0 && (
              <>
                <dt>Road</dt>
                <dd>To the {joinWords(roads.map((d) => DIRECTION_LABELS[d]))}</dd>
              </>
            )}
          </dl>
          <p className="inspector-notes">{routeDef(rails.length > 0 ? Route.Railroad : Route.Road).notes}</p>
        </>
      )}

      {!def.water && (
        <>
          <h3 className="section-title">Movement cost{city ? ` on ${def.name.toLowerCase()}` : ''}</h3>
          <div className="move-grid">
            {MOBILITY_CLASSES.map((kind) => {
              const cost = def.moveCost[kind]
              return (
                <div key={kind} className={cost === null ? 'move-cell blocked' : 'move-cell'}>
                  <span className="move-kind">{MOBILITY_LABELS[kind]}</span>
                  <span className="move-cost">{cost === null ? 'No entry' : cost}</span>
                </div>
              )
            })}
          </div>

          <dl className="facts">
            <dt>Defense</dt>
            <dd>
              {def.defensePercent + fortBonus > 0
                ? `+${def.defensePercent + fortBonus}% for the defender`
                : 'No bonus'}
              {fortBonus > 0 && ` (${fortBonus}% of it from the fort)`}
            </dd>
            <dt>Sight</dt>
            <dd>{def.sightBonus > 0 ? `+${def.sightBonus} hex${def.sightBonus > 1 ? 'es' : ''}` : 'Normal'}</dd>
            <dt>Cover</dt>
            <dd>{def.hidesUnits ? 'Hides units until an enemy is next to them' : 'None'}</dd>
            <dt>Climate</dt>
            <dd>
              {warmthWord(map.temperature[index])}, {wetnessWord(map.moisture[index])},{' '}
              {heightWord(map.elevation[index])}
            </dd>
            {riverSides.length > 0 && (
              <>
                <dt>River</dt>
                <dd>
                  On the {joinWords(riverSides)} side{riverSides.length > 1 ? 's' : ''}. Crossing costs +
                  {RIVER_CROSSING_COST} movement, and a defender attacked across it gets +{RIVER_DEFENSE_PERCENT}%.
                </dd>
              </>
            )}
            {!city && improvement.id === Improvement.None && (
              <>
                <dt>Could take</dt>
                <dd>{couldTake(map, development, neighbors, index)}</dd>
              </>
            )}
          </dl>
        </>
      )}
    </aside>
  )
}

/** What a city is and what it gets from the land around it. */
function CityFacts({
  city,
  development,
  neighbors,
}: {
  city: City
  development: Development
  neighbors: Int32Array
}) {
  const land = cityLand(development, neighbors, city.id)
  const industry = industryDef(city.industry)
  const improved = IMPROVEMENTS.filter(
    (def) => def.id !== Improvement.None && def.builtBy === 'city' && land.counts[def.id] > 0,
  ).map((def) => countText(land.counts[def.id], def))
  return (
    <>
      <h3 className="section-title">City in {development.year}</h3>
      <dl className="facts">
        <dt>People</dt>
        <dd>{Math.round(city.population * 1000).toLocaleString('en-US')}</dd>
        <dt>Industry</dt>
        <dd>
          {industry.name}. {industry.makes}.
        </dd>
        <dt>Harbor</dt>
        <dd>{city.port ? `Sea port, facing ${DIRECTION_LABELS[city.harbor]}` : 'None'}</dd>
        <dt>Land</dt>
        <dd>
          Works {land.worked} hexes{improved.length > 0 ? `: ${joinWords(improved)}` : ', none improved yet'}
        </dd>
        <dt>Yield</dt>
        <dd>
          Food {land.food} · Materials {land.materials}
        </dd>
      </dl>
    </>
  )
}

/** "3 mines", "1 lumber camp", "6 farmland". */
function countText(count: number, def: ImprovementDef): string {
  const plural = count > 1 && def.id !== Improvement.Farmland ? 's' : ''
  return `${count} ${def.name.toLowerCase()}${plural}`
}

/** What an improvement gives, in a few words. */
function yieldText(def: ImprovementDef): string {
  const parts: string[] = []
  if (def.food > 0) parts.push(`+${def.food} food`)
  if (def.materials > 0) parts.push(`+${def.materials} materials`)
  if (def.defensePercent > 0) parts.push(`+${def.defensePercent}% defense`)
  return parts.join(', ')
}

/** The improvements a bare hex could be given, with what each would bring. */
function couldTake(map: GameMap, development: Development, neighbors: Int32Array, index: number): string {
  const options = possibleImprovements(map, development, neighbors, index).map((id) => {
    const def = improvementDef(id)
    return `${def.name} (${yieldText(def)})`
  })
  const dry = improvementBar(map, development, neighbors, index, Improvement.Farmland) === 'no water next door'
  const text = options.length > 0 ? joinWords(options) : 'Nothing'
  return dry ? `${text}. Farmland needs water next door.` : text
}

function WorldSummary({
  map,
  development,
  world,
}: {
  map: GameMap
  development: Development
  world: WorldChoice
}) {
  const landPercent = useMemo(() => {
    let land = 0
    for (let i = 0; i < map.terrain.length; i++) if (!TERRAIN[map.terrain[i]].water) land++
    return Math.round((100 * land) / map.terrain.length)
  }, [map])
  const built = useMemo(() => {
    const counts = IMPROVEMENTS.map(() => 0)
    let roads = 0
    let rails = 0
    for (let i = 0; i < development.improvements.length; i++) {
      counts[development.improvements[i]]++
      if (development.roads[i] !== 0) roads++
      if (development.rails[i] !== 0) rails++
    }
    return {
      counts,
      roads,
      rails,
      capitals: development.cities.filter((city) => city.capital).length,
    }
  }, [development])

  return (
    <aside className="panel inspector summary" aria-label="About this world">
      <h2 className="panel-title">{WORLD_SIZES[world.size].label}</h2>
      <div className="muted summary-stats">
        {map.width} × {map.height} hexes · {landPercent}% land · wraps east to west
      </div>
      <div className="summary-stats summary-built">
        <span className="muted">In {development.year}:</span> {development.cities.length} cities, {built.capitals}{' '}
        of them capitals · {built.roads} hexes with a road, {built.rails} with a railroad ·{' '}
        {built.counts[Improvement.Farmland]} farmland, {built.counts[Improvement.Mine]} mines,{' '}
        {built.counts[Improvement.LumberCamp]} lumber camps, {built.counts[Improvement.Fort]} forts
      </div>
      <p className="hint">
        <span className="mouse-only">
          Destroy the enemy army (red) before it destroys yours. Click one of your units (blue) to select it.
          Then click a hex with a green dot to move it there, or an enemy beside it to attack. The map is dark
          until your units have seen it. End the turn at the top: the enemy moves, and you move again. Swipe
          with two fingers, or scroll, to move the map.
        </span>
        <span className="touch-only">
          Destroy the enemy army (red) before it destroys yours. Tap one of your units (blue) to select it. Then
          tap a hex with a green dot to move it there, or an enemy beside it to attack. The map is dark until
          your units have seen it. End the turn at the top: the enemy moves, and you move again. Drag to move
          the map.
        </span>
      </p>
    </aside>
  )
}

/** A close-up of one hex, copied straight from the world picture. */
function HexPicture({ image, col, row }: { image: MapImage; col: number; row: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    const pixels = hexPixels(image, col, row)
    const data = ctx.createImageData(HEX_W, HEX_H)
    data.data.set(new Uint8ClampedArray(pixels.buffer))
    ctx.putImageData(data, 0, 0)
  }, [image, col, row])
  return <canvas ref={canvasRef} className="hex-picture" width={HEX_W} height={HEX_H} />
}

function joinWords(words: readonly string[]): string {
  if (words.length <= 1) return words.join('')
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
}

function warmthWord(t: number): string {
  if (t < 0.1) return 'Polar'
  if (t < 0.22) return 'Cold'
  if (t < 0.4) return 'Cool'
  if (t < 0.63) return 'Mild'
  if (t < 0.8) return 'Warm'
  return 'Hot'
}

function wetnessWord(m: number): string {
  if (m < 0.15) return 'arid'
  if (m < 0.38) return 'dry'
  if (m < 0.65) return 'moderate rain'
  if (m < 0.85) return 'wet'
  return 'very wet'
}

function heightWord(h: number): string {
  if (h < 0.12) return 'lowland'
  if (h < 0.5) return 'upland'
  return 'highland'
}
