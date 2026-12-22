import { useEffect, useRef } from 'react'
import type { GameMap } from '../engine/map/types.ts'
import { landFocus } from '../render/focus.ts'
import type { MapImage } from '../render/mapImage.ts'
import { MapView } from '../render/mapView.ts'
import type { MapLabel, MapUnit, SelectionStyle } from '../render/mapView.ts'

interface Props {
  map: GameMap
  /** The world as it was made. The map is the same world with whatever land Settlers have changed since. */
  world: GameMap
  image: MapImage
  /** Names to write on the map. */
  labels: readonly MapLabel[]
  grid: boolean
  selected: number
  /** A plain ring for a hex, or the turning green ring for a selected unit. */
  selectionStyle: SelectionStyle
  /** The units to draw, one entry per hex that holds any. */
  units: readonly MapUnit[]
  /** Hexes the selected unit may go to. */
  marks: readonly number[]
  /** The bases the selected aircraft may land at: ringed over the units there. */
  bases: readonly number[]
  /** Hexes the selected unit may attack. */
  targets: readonly number[]
  /** Cities in disorder: a riot plays over each. */
  riots: readonly number[]
  /** 1 on every hex the player has seen: the rest of the world is hidden. */
  explored: Uint8Array
  /** The hex a new world opens on, or -1 for the middle of its largest land. */
  focus: number
  onTap: (index: number) => void
  /** A second click or tap on the same hex, straight after the first. */
  onDoubleTap: (index: number) => void
  /** A right-click, or a press-and-hold on a touch screen. */
  onAltTap: (index: number) => void
  onHover: (index: number) => void
  /** Called with the view once it exists, and with null when it goes away. */
  onReady: (view: MapView | null) => void
}

/** The canvas the world is drawn on. All the real work happens in MapView. */
export function MapCanvas({
  map,
  world,
  image,
  labels,
  grid,
  selected,
  selectionStyle,
  units,
  marks,
  bases,
  targets,
  riots,
  explored,
  focus,
  onTap,
  onDoubleTap,
  onAltTap,
  onHover,
  onReady,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<MapView | null>(null)
  /** The world the view was last pointed at. */
  const shownMap = useRef<GameMap | null>(null)

  // The view always calls the newest handlers without being rebuilt.
  const handlers = useRef({ onTap, onDoubleTap, onAltTap, onHover })
  useEffect(() => {
    handlers.current = { onTap, onDoubleTap, onAltTap, onHover }
  }, [onTap, onDoubleTap, onAltTap, onHover])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const view = new MapView(canvas, {
      onTap: (index) => handlers.current.onTap(index),
      onDoubleTap: (index) => handlers.current.onDoubleTap(index),
      onAltTap: (index) => handlers.current.onAltTap(index),
      onHover: (index) => handlers.current.onHover(index),
    })
    viewRef.current = view
    onReady(view)
    return () => {
      view.destroy()
      viewRef.current = null
      shownMap.current = null
      onReady(null)
    }
  }, [onReady])

  // A new world opens on its largest stretch of land. A new picture of the
  // same world, or land that Settlers have changed on it, leaves the view where it is.
  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const fresh = shownMap.current !== world
    shownMap.current = world
    view.setWorld(map, image, fresh ? (focus >= 0 ? focus : landFocus(map)) : -1)
    // Only a new world moves the view: `focus` is read when one arrives, and not followed after that.
  }, [world, map, image])

  useEffect(() => {
    viewRef.current?.setFog(explored)
  }, [explored])

  useEffect(() => {
    viewRef.current?.setLabels(labels)
  }, [labels])

  useEffect(() => {
    viewRef.current?.setGrid(grid)
  }, [grid])

  useEffect(() => {
    viewRef.current?.setSelected(selected, selectionStyle)
  }, [selected, selectionStyle])

  useEffect(() => {
    viewRef.current?.setUnits(units)
  }, [units])

  useEffect(() => {
    viewRef.current?.setMarks(marks, bases)
  }, [marks, bases])

  useEffect(() => {
    viewRef.current?.setTargets(targets)
  }, [targets])

  useEffect(() => {
    viewRef.current?.setRiots(riots)
  }, [riots])

  return <canvas ref={canvasRef} className="map-canvas" aria-label="World map" />
}
