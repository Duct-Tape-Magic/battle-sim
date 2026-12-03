import { useEffect, useRef } from 'react'
import type { GameMap } from '../engine/map/types.ts'
import { landFocus } from '../render/focus.ts'
import type { MapImage } from '../render/mapImage.ts'
import { MapView } from '../render/mapView.ts'

interface Props {
  map: GameMap
  image: MapImage
  grid: boolean
  selected: number
  onTap: (index: number) => void
  onHover: (index: number) => void
  /** Called with the view once it exists, and with null when it goes away. */
  onReady: (view: MapView | null) => void
}

/** The canvas the world is drawn on. All the real work happens in MapView. */
export function MapCanvas({ map, image, grid, selected, onTap, onHover, onReady }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<MapView | null>(null)

  // The view always calls the newest handlers without being rebuilt.
  const handlers = useRef({ onTap, onHover })
  useEffect(() => {
    handlers.current = { onTap, onHover }
  }, [onTap, onHover])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const view = new MapView(canvas, {
      onTap: (index) => handlers.current.onTap(index),
      onHover: (index) => handlers.current.onHover(index),
    })
    viewRef.current = view
    onReady(view)
    return () => {
      view.destroy()
      viewRef.current = null
      onReady(null)
    }
  }, [onReady])

  // A new world opens on its largest stretch of land.
  useEffect(() => {
    viewRef.current?.setWorld(map, image, landFocus(map))
  }, [map, image])

  useEffect(() => {
    viewRef.current?.setGrid(grid)
  }, [grid])

  useEffect(() => {
    viewRef.current?.setSelected(selected)
  }, [selected])

  return <canvas ref={canvasRef} className="map-canvas" aria-label="World map" />
}
