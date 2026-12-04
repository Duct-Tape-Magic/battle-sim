import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { improvementDef } from '../data/improvements.ts'
import { terrainDef } from '../data/terrain.ts'
import { developmentAt, planDevelopment } from '../engine/map/developmentPlan.ts'
import { generateMap, mapSettings } from '../engine/map/generator.ts'
import { buildMapImage } from '../render/mapImage.ts'
import type { MapLabel, MapView } from '../render/mapView.ts'
import { Inspector } from './Inspector.tsx'
import { MapCanvas } from './MapCanvas.tsx'
import { Minimap } from './Minimap.tsx'
import { NewWorldDialog } from './NewWorldDialog.tsx'
import { TopBar } from './TopBar.tsx'
import { UnitGallery } from './UnitGallery.tsx'
import {
  cleanYear,
  randomSeed,
  readWorldFromUrl,
  readYearFromUrl,
  writeWorldToUrl,
  YEAR_STEP,
} from './world.ts'
import type { WorldChoice } from './world.ts'

export function App() {
  const [world, setWorld] = useState<WorldChoice>(
    () => readWorldFromUrl() ?? { seed: randomSeed(), size: 'standard' },
  )
  const [year, setYear] = useState(readYearFromUrl)
  const [grid, setGrid] = useState(true)
  const [names, setNames] = useState(true)
  const [selected, setSelected] = useState(-1)
  const [hover, setHover] = useState(-1)
  const [view, setView] = useState<MapView | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [unitsOpen, setUnitsOpen] = useState(false)
  const closeUnits = useCallback(() => setUnitsOpen(false), [])

  // The world is rebuilt only when the seed or size changes. Its history of
  // building is planned once, and the picture is repainted for each year.
  const map = useMemo(() => generateMap(mapSettings(world.seed, world.size)), [world])
  const plan = useMemo(() => planDevelopment(map), [map])
  const development = useMemo(() => developmentAt(plan, year), [plan, year])
  const image = useMemo(() => buildMapImage(map, development), [map, development])
  const labels = useMemo<readonly MapLabel[]>(
    () =>
      names
        ? development.cities.map((city) => ({
            hex: city.hex,
            text: city.capital ? `★ ${city.name}` : city.name,
            major: city.capital,
          }))
        : [],
    [development, names],
  )

  const changeWorld = useCallback((next: WorldChoice) => {
    setWorld((current) =>
      current.seed === next.seed && current.size === next.size ? current : next,
    )
    setSelected(-1)
    setHover(-1)
    setDialogOpen(false)
  }, [])

  const changeYear = useCallback((next: number) => setYear(cleanYear(next)), [])

  // Keep the page address in step with the world, in both directions.
  useEffect(() => {
    writeWorldToUrl(world, year)
  }, [world, year])

  useEffect(() => {
    const onHashChange = (): void => {
      const next = readWorldFromUrl()
      if (next) changeWorld(next)
      setYear(readYearFromUrl())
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

  // Keyboard: arrows or WASD move the map, G toggles the grid, N the names, [ and ] step the year, U opens the units.
  // While the units are open the map's keys rest; that screen closes itself on Escape.
  useEffect(() => {
    if (!view || unitsOpen) return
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
        case 'g':
        case 'G':
          setGrid((on) => !on)
          break
        case 'n':
        case 'N':
          setNames((on) => !on)
          break
        case 'u':
        case 'U':
          setUnitsOpen(true)
          break
        case '[':
          setYear((current) => cleanYear(current - YEAR_STEP))
          break
        case ']':
          setYear((current) => cleanYear(current + YEAR_STEP))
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
  }, [view, unitsOpen])

  let hoverLabel = ''
  if (hover >= 0 && hover < map.terrain.length) {
    const col = hover % map.width
    const row = (hover - col) / map.width
    const city = development.cities[development.cityAt[hover]]
    const improvement = development.improvements[hover]
    const built = city ? `${city.name} · ` : improvement !== 0 ? `${improvementDef(improvement).name} · ` : ''
    hoverLabel = `${built}${terrainDef(map.terrain[hover]).name} · ${col}, ${row}`
  }

  return (
    <div className="app">
      <TopBar
        world={world}
        year={year}
        onYear={changeYear}
        names={names}
        onToggleNames={() => setNames((on) => !on)}
        hoverLabel={hoverLabel}
        grid={grid}
        onToggleGrid={() => setGrid((on) => !on)}
        onRandomWorld={() => changeWorld({ seed: randomSeed(), size: world.size })}
        onOpenWorldDialog={() => setDialogOpen(true)}
        onOpenUnits={() => setUnitsOpen(true)}
      />
      <main className="stage" ref={stageRef}>
        <MapCanvas
          map={map}
          image={image}
          labels={labels}
          grid={grid}
          selected={selected}
          onTap={handleTap}
          onHover={setHover}
          onReady={setView}
        />
        {view && <Minimap view={view} map={map} image={image} development={development} />}
        <Inspector
          map={map}
          image={image}
          development={development}
          index={selected}
          world={world}
          onClose={() => setSelected(-1)}
        />
        {dialogOpen && (
          <NewWorldDialog world={world} onCreate={changeWorld} onClose={() => setDialogOpen(false)} />
        )}
        {unitsOpen && <UnitGallery onClose={closeUnits} />}
      </main>
    </div>
  )
}
