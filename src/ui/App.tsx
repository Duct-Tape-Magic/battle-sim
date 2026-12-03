import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { terrainDef } from '../data/terrain.ts'
import { generateMap, mapSettings } from '../engine/map/generator.ts'
import { buildMapImage } from '../render/mapImage.ts'
import type { MapView } from '../render/mapView.ts'
import { tileArt } from '../render/tileArt.ts'
import { Inspector } from './Inspector.tsx'
import { MapCanvas } from './MapCanvas.tsx'
import { Minimap } from './Minimap.tsx'
import { NewWorldDialog } from './NewWorldDialog.tsx'
import { TopBar } from './TopBar.tsx'
import { randomSeed, readWorldFromUrl, writeWorldToUrl } from './world.ts'
import type { WorldChoice } from './world.ts'

/**
 * Which way the view can still zoom: 1 for in, 2 for out, 3 for both.
 * A single number, so the screen is redrawn only when the answer changes.
 */
function useZoomRoom(view: MapView | null): number {
  const subscribe = useCallback(
    (changed: () => void) => (view ? view.onChange(changed) : () => {}),
    [view],
  )
  return useSyncExternalStore(subscribe, () =>
    view ? (view.canZoomIn ? 1 : 0) | (view.canZoomOut ? 2 : 0) : 3,
  )
}

export function App() {
  const [world, setWorld] = useState<WorldChoice>(
    () => readWorldFromUrl() ?? { seed: randomSeed(), size: 'standard' },
  )
  const [grid, setGrid] = useState(true)
  const [selected, setSelected] = useState(-1)
  const [hover, setHover] = useState(-1)
  const [view, setView] = useState<MapView | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const zoomRoom = useZoomRoom(view)

  // The world and its picture are rebuilt only when the seed or size changes.
  const map = useMemo(() => generateMap(mapSettings(world.seed, world.size)), [world])
  const image = useMemo(() => buildMapImage(map, tileArt()), [map])

  const changeWorld = useCallback((next: WorldChoice) => {
    setWorld((current) =>
      current.seed === next.seed && current.size === next.size ? current : next,
    )
    setSelected(-1)
    setHover(-1)
    setDialogOpen(false)
  }, [])

  // Keep the page address in step with the world, in both directions.
  useEffect(() => {
    writeWorldToUrl(world)
  }, [world])

  useEffect(() => {
    const onHashChange = (): void => {
      const next = readWorldFromUrl()
      if (next) changeWorld(next)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [changeWorld])

  const handleTap = useCallback((index: number) => {
    setSelected((current) => (current === index ? -1 : index))
  }, [])

  // Tell the map which part of it the info panel covers, and keep the
  // selected hex from hiding behind that panel.
  const stageRef = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (!view) return
    const measure = (): void => {
      const stage = stageRef.current
      const panel = stage?.querySelector('.inspector')
      if (!stage || !panel) {
        view.setCover(null)
        return
      }
      const outer = stage.getBoundingClientRect()
      const inner = panel.getBoundingClientRect()
      view.setCover({
        left: inner.left - outer.left,
        top: inner.top - outer.top,
        right: inner.right - outer.left,
        bottom: inner.bottom - outer.top,
      })
    }
    measure()
    if (selected >= 0) view.reveal(selected)
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [view, selected, map])

  // Keyboard: arrows or WASD move, + and - zoom, G toggles the grid.
  useEffect(() => {
    if (!view) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
      ) {
        return
      }
      switch (e.key) {
        case 'ArrowLeft':
        case 'a':
        case 'A':
          view.panBy(-2, 0)
          break
        case 'ArrowRight':
        case 'd':
        case 'D':
          view.panBy(2, 0)
          break
        case 'ArrowUp':
        case 'w':
        case 'W':
          view.panBy(0, -2)
          break
        case 'ArrowDown':
        case 's':
        case 'S':
          view.panBy(0, 2)
          break
        case '+':
        case '=':
          view.zoomBy(1)
          break
        case '-':
        case '_':
          view.zoomBy(-1)
          break
        case 'g':
        case 'G':
          setGrid((on) => !on)
          break
        case 'Escape':
          setSelected(-1)
          setDialogOpen(false)
          break
        default:
          return
      }
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view])

  let hoverLabel = ''
  if (hover >= 0 && hover < map.terrain.length) {
    const col = hover % map.width
    const row = (hover - col) / map.width
    hoverLabel = `${terrainDef(map.terrain[hover]).name} · ${col}, ${row}`
  }

  return (
    <div className="app">
      <TopBar
        world={world}
        hoverLabel={hoverLabel}
        grid={grid}
        onToggleGrid={() => setGrid((on) => !on)}
        canZoomIn={(zoomRoom & 1) !== 0}
        canZoomOut={(zoomRoom & 2) !== 0}
        onZoomIn={() => view?.zoomBy(1)}
        onZoomOut={() => view?.zoomBy(-1)}
        onRandomWorld={() => changeWorld({ seed: randomSeed(), size: world.size })}
        onOpenWorldDialog={() => setDialogOpen(true)}
      />
      <main className="stage" ref={stageRef}>
        <MapCanvas
          map={map}
          image={image}
          grid={grid}
          selected={selected}
          onTap={handleTap}
          onHover={setHover}
          onReady={setView}
        />
        {view && <Minimap view={view} image={image} />}
        <Inspector map={map} image={image} index={selected} world={world} onClose={() => setSelected(-1)} />
        {dialogOpen && (
          <NewWorldDialog world={world} onCreate={changeWorld} onClose={() => setDialogOpen(false)} />
        )}
      </main>
    </div>
  )
}
