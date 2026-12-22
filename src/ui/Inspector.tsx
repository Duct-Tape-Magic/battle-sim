import { HUT_MONEY } from '../engine/units/huts.ts'
import { TOWER_SIGHT } from '../data/soldiers.ts'
import { Hint } from './Hint.tsx'
import { useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { CITY_SIZES } from '../data/cities.ts'
import { Improvement, improvementDef } from '../data/improvements.ts'
import type { ImprovementDef } from '../data/improvements.ts'
import { CLEAR, improvementAdds, PLANT, RIVER_TRADE } from '../data/land.ts'
import { Route, routeDef } from '../data/routes.ts'
import { MOBILITY_CLASSES, MOBILITY_LABELS, terrainDef } from '../data/terrain.ts'
import { centerYield, richGrass, specialAt, yieldOf } from '../engine/city/city.ts'
import { buildNeighborTable } from '../engine/hex/grid.ts'
import { ALL_DIRECTIONS, DIRECTION_LABELS } from '../engine/hex/hex.ts'
import { improvementBar, possibleImprovements, routeAt } from '../engine/map/development.ts'
import type { Development } from '../engine/map/development.ts'
import { improvedAs } from '../engine/map/types.ts'
import type { GameMap } from '../engine/map/types.ts'
import { hexPixels } from '../render/mapImage.ts'
import type { MapImage } from '../render/mapImage.ts'
import { HEX_H, HEX_W } from '../render/pixelHex.ts'

interface Props {
  map: GameMap
  image: MapImage
  /** What has been built on the world in the year being shown. */
  development: Development
  /** The selected hex, or -1 for none. */
  index: number
  /** The units on the selected hex, shown above everything else about it. */
  units?: ReactNode
  /** Has the player seen the selected hex? If not, nothing about it is told. */
  known?: boolean
  /** A hut nobody has opened stands on the selected hex. */
  hut?: boolean
  /** The name of the nation that holds the watchtower on the selected hex, '' with none. */
  tower?: string
  /** Everything about the city on the selected hex, if there is one. */
  cityPanel?: ReactNode
  onClose: () => void
}

/** The panel that explains the selected hex. Nothing is shown when no hex is selected. */
export function Inspector({ map, image, development, index, units, known = true, hut = false, tower = '', cityPanel, onClose }: Props) {
  const neighbors = useMemo(() => buildNeighborTable(map), [map])
  if (index < 0 || index >= map.terrain.length) {
    return null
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
            <p className="inspector-notes">No unit of yours has seen it.</p>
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
  const river = map.rivers[index] !== 0
  const special = specialAt(map, index)
  const rich = richGrass(map, index)
  const cityId = development.cityAt[index]
  const city = cityId >= 0 ? development.cities[cityId] : null
  const improvement = improvementDef(development.improvements[index])
  const workerId = development.workedBy[index]
  const worker = workerId >= 0 ? development.cities[workerId] : null
  const rails = ALL_DIRECTIONS.filter((d) => routeAt(development, index, d) === Route.Railroad)
  const roads = ALL_DIRECTIONS.filter((d) => routeAt(development, index, d) === Route.Road)
  const fortBonus = improvement.defensePercent
  // What the hex gives the city that works it, with everything built on it.
  const ground = { map, development, neighbors }
  const gives = city ? centerYield(ground, index) : yieldOf(ground, index)

  return (
    <aside className="panel inspector" aria-label="Selected hex">
      <div className="inspector-head">
        <HexPicture image={image} col={col} row={row} />
        <div className="inspector-title">
          <h2 className="panel-title">
            {city ? city.name : def.name} <Hint label={`About ${def.name.toLowerCase()}`}>{def.notes}</Hint>
          </h2>
          <div className="muted">
            {city && `${CITY_SIZES[city.size].name}${city.capital ? ', a capital' : ''} · `}Hex {col}, {row}
          </div>
          {city && <p className="inspector-notes">Stands on {def.name.toLowerCase()}</p>}
          {tower !== '' && (
            <p className="inspector-notes">
              A watchtower of {tower}{' '}
              <Hint>
                It sees {TOWER_SIGHT} hexes every way for the nation that holds it, whose aircraft land and refuel at it and whose tanks and armored cars are refilled there. It is never destroyed. A land unit of a nation at war with
                that one takes it by walking onto it.
              </Hint>
            </p>
          )}
          {hut && (
            <p className="inspector-notes">
              A hut{' '}
              <Hint>
                Walk a land unit onto it to find what is in it: a tribe that joins you as a new city, {HUT_MONEY} money, or a discovery.
              </Hint>
            </p>
          )}
        </div>
        <button type="button" className="button square close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>

      {units}

      {city && cityPanel}

      {improvement.id !== Improvement.None && (
        <>
          <h3 className="section-title">{improvement.name}</h3>
          <p>{improvement.notes}</p>
          <dl className="facts">
            <dt>Gives</dt>
            <dd>{yieldText(improvement, map.terrain[index]) || 'Nothing on this land'}</dd>
            <dt>{improvement.builtBy === 'city' ? 'Worked by' : 'Built by'}</dt>
            <dd>{improvement.builtBy === 'city' ? (worker ? worker.name : 'No city') : 'Settlers'}</dd>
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
              // Every land unit may enter a city: one the land would stop goes in at the price of going in on foot.
              const cost = def.moveCost[kind] ?? (city ? def.moveCost.foot : null)
              return (
                <div key={kind} className={cost === null ? 'move-cell blocked' : 'move-cell'}>
                  <span className="move-kind">{MOBILITY_LABELS[kind]}</span>
                  <span className="move-cost">{cost === null ? 'No entry' : cost}</span>
                </div>
              )
            })}
          </div>

          <dl className="facts">
            <dt>Gives</dt>
            <dd>
              {gives.food} Food · {gives.production} Production · {gives.trade} Trade
              {city ? ' to the city on it' : ' to a city that works it'}
            </dd>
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
            {special && (
              <>
                <dt>{special.name}</dt>
                <dd>
                  Food {special.gives.food} · Production {special.gives.production} · Trade {special.gives.trade}
                </dd>
              </>
            )}
            {rich && (
              <>
                <dt>Rich soil</dt>
                <dd>+1 Production</dd>
              </>
            )}
            {river && (
              <>
                <dt>River</dt>
                <dd>+{RIVER_TRADE} Trade · water for farmland</dd>
              </>
            )}
            {!city && (
              <>
                <dt>Settlers could</dt>
                <dd>{couldTake(map, development, neighbors, index)}</dd>
              </>
            )}
          </dl>
        </>
      )}
    </aside>
  )
}

/** What an improvement gives on a kind of land, in a few words. */
function yieldText(def: ImprovementDef, terrain: number): string {
  const parts: string[] = []
  const adds = improvementAdds(def.id, terrain)
  if (adds.food > 0) parts.push(`+${adds.food} Food`)
  if (adds.production > 0) parts.push(`+${adds.production} Production`)
  if (def.defensePercent > 0) parts.push(`+${def.defensePercent}% defense`)
  return parts.join(', ')
}

/** What Settlers could do to a hex: the improvements it could be given, and the land it could be turned into. */
function couldTake(map: GameMap, development: Development, neighbors: Int32Array, index: number): string {
  const terrain = map.terrain[index]
  const improved = improvedAs(map, index)
  const options =
    development.improvements[index] === Improvement.None
      ? possibleImprovements(map, development, neighbors, index).map((id) => {
          const def = improvementDef(id)
          return `build ${def.name.toLowerCase()} (${yieldText(def, improved)})`
        })
      : []
  for (const work of [CLEAR[terrain], PLANT[terrain]]) {
    if (work) options.push(`${work.name.toLowerCase()}, making ${terrainDef(work.to).name.toLowerCase()} of it`)
  }
  const dry = improvementBar(map, development, neighbors, index, Improvement.Farmland) === 'no water next door'
  const text = options.length > 0 ? sentence(joinWords(options)) : 'Nothing'
  return dry ? `${text}. Farmland needs water: a river, a lake, the sea, a city or other farmland beside it.` : text
}

function sentence(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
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
