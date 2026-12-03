import { useEffect, useMemo, useRef } from 'react'
import {
  MOBILITY_CLASSES,
  MOBILITY_LABELS,
  RIVER_ATTACK_PENALTY_PERCENT,
  RIVER_CROSSING_COST,
  TERRAIN,
  terrainDef,
} from '../data/terrain.ts'
import { ALL_DIRECTIONS, DIRECTION_LABELS } from '../engine/hex/hex.ts'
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
  /** The selected hex, or -1 for none. */
  index: number
  world: WorldChoice
  onClose: () => void
}

/** The panel that explains the selected hex, or the world when nothing is selected. */
export function Inspector({ map, image, index, world, onClose }: Props) {
  if (index < 0 || index >= map.terrain.length) return <WorldSummary map={map} world={world} />

  const def = terrainDef(map.terrain[index])
  const col = index % map.width
  const row = (index - col) / map.width
  const riverSides = ALL_DIRECTIONS.filter((d) => hasRiver(map, index, d)).map(
    (d) => DIRECTION_LABELS[d],
  )

  return (
    <aside className="panel inspector" aria-label="Selected hex">
      <div className="inspector-head">
        <HexPicture image={image} col={col} row={row} />
        <div className="inspector-title">
          <h2 className="panel-title">{def.name}</h2>
          <div className="muted">
            Hex {col}, {row}
          </div>
          <p className="inspector-notes">{def.notes}</p>
        </div>
        <button type="button" className="button square close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>

      {!def.water && (
        <>
          <h3 className="section-title">Movement cost</h3>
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
            <dd>{def.defensePercent > 0 ? `+${def.defensePercent}% for the defender` : 'No bonus'}</dd>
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
                  {RIVER_CROSSING_COST} movement; attacks across it are {RIVER_ATTACK_PENALTY_PERCENT}% weaker.
                </dd>
              </>
            )}
          </dl>
        </>
      )}
    </aside>
  )
}

function WorldSummary({ map, world }: { map: GameMap; world: WorldChoice }) {
  const landPercent = useMemo(() => {
    let land = 0
    for (let i = 0; i < map.terrain.length; i++) if (!TERRAIN[map.terrain[i]].water) land++
    return Math.round((100 * land) / map.terrain.length)
  }, [map])

  return (
    <aside className="panel inspector summary" aria-label="About this world">
      <h2 className="panel-title">{WORLD_SIZES[world.size].label}</h2>
      <div className="muted summary-stats">
        {map.width} × {map.height} hexes · {landPercent}% land · wraps east to west
      </div>
      <p className="hint">
        <span className="mouse-only">
          Drag to move the map. Scroll to zoom. Click a hex to see what it does.
        </span>
        <span className="touch-only">
          Drag to move the map. Pinch to zoom. Tap a hex to see what it does.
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
