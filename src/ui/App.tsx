import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { FIRST_YEAR } from '../data/cities.ts'
import { improvementDef } from '../data/improvements.ts'
import { terrainDef } from '../data/terrain.ts'
import { endTurn, groundOf, unitById, unitsAt } from '../engine/game/game.ts'
import { startSkirmish } from '../engine/game/skirmish.ts'
import { developmentAt, planDevelopment } from '../engine/map/developmentPlan.ts'
import { generateMap, mapSettings } from '../engine/map/generator.ts'
import { destinations, moveUnit, reachOf } from '../engine/units/movement.ts'
import type { Unit } from '../engine/units/unit.ts'
import { buildMapImage } from '../render/mapImage.ts'
import type { MapLabel, MapUnit, MapView } from '../render/mapView.ts'
import { unitSprite } from '../render/unitSprites.ts'
import { Inspector } from './Inspector.tsx'
import { MapCanvas } from './MapCanvas.tsx'
import { Minimap } from './Minimap.tsx'
import { NewWorldDialog } from './NewWorldDialog.tsx'
import { TopBar } from './TopBar.tsx'
import { UnitCards } from './UnitCards.tsx'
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

const NO_HEXES: readonly number[] = []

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

  // The game: two armies on this world. It starts again whenever the world changes.
  const ground = useMemo(() => groundOf(map, development), [map, development])
  const opening = useMemo(() => startSkirmish(groundOf(map, developmentAt(plan, FIRST_YEAR))), [map, plan])
  const [game, setGame] = useState(opening)
  const [gameOpening, setGameOpening] = useState(opening)
  /** The selected unit, or -1. It always stands on the selected hex. */
  const [unitId, setUnitId] = useState(-1)
  /** The unit now sliding along its path, which the map draws by itself until it arrives. */
  const [marching, setMarching] = useState(-1)
  if (gameOpening !== opening) {
    setGameOpening(opening)
    setGame(opening)
    setUnitId(-1)
    setMarching(-1)
  }
  const home = useMemo(() => opening.units.find((unit) => unit.owner === opening.player)?.hex ?? -1, [opening])

  const unit = useMemo(() => {
    const found = unitId >= 0 ? unitById(game, unitId) : null
    return found && found.hex === selected && found.owner === game.player ? found : null
  }, [game, unitId, selected])
  const reach = useMemo(() => (unit ? reachOf(ground, game, unit) : null), [ground, game, unit])
  const marks = useMemo(() => (reach ? destinations(reach) : NO_HEXES), [reach])
  const unitsHere = useMemo(() => (selected >= 0 ? unitsAt(game, selected) : []), [game, selected])

  // One picture per occupied hex: the selected unit if it stands there, or else the first to arrive.
  const mapUnits = useMemo<readonly MapUnit[]>(() => {
    const stacks = new Map<number, Unit[]>()
    for (const one of game.units) {
      if (one.id === marching) continue
      const stack = stacks.get(one.hex)
      if (stack) stack.push(one)
      else stacks.set(one.hex, [one])
    }
    const list: MapUnit[] = []
    for (const [hex, stack] of stacks) {
      const top = stack.find((one) => one.id === unitId) ?? stack[0]
      list.push({ hex, picture: unitSprite(top.soldier, top.weapon, game.nations[top.owner].color, stack.length) })
    }
    return list
  }, [game, unitId, marching])

  const changeWorld = useCallback((next: WorldChoice) => {
    setWorld((current) =>
      current.seed === next.seed && current.size === next.size ? current : next,
    )
    setSelected(-1)
    setUnitId(-1)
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

  /** Send the selected unit to a hex. Says whether it was allowed to go. */
  const march = useCallback(
    (index: number): boolean => {
      if (!unit || index < 0 || index === unit.hex) return false
      const move = moveUnit(ground, game, unit.id, index)
      if (!move) return false
      setGame(move.game)
      setSelected(index)
      if (view) {
        const id = unit.id
        setMarching(id)
        view.playMarch(unitSprite(unit.soldier, unit.weapon, game.nations[unit.owner].color), move.path, () =>
          setMarching((current) => (current === id ? -1 : current)),
        )
      }
      return true
    },
    [ground, game, unit, view],
  )

  // A click selects, and with a unit selected a click on a hex it may go to sends it there.
  // A click on your own units always selects them: moving in with them is the right-click.
  const handleTap = useCallback(
    (index: number) => {
      const mine = index >= 0 ? unitsAt(game, index).filter((one) => one.owner === game.player) : []
      if (mine.length === 0 && march(index)) return
      if (index === selected) {
        // The same hex again: the next unit of the stack, and after the last one, let go.
        const next = unit ? mine[mine.findIndex((one) => one.id === unit.id) + 1] : undefined
        if (next) {
          setUnitId(next.id)
        } else {
          setSelected(-1)
          setUnitId(-1)
        }
        return
      }
      setSelected(index)
      setUnitId((mine.find((one) => one.movesLeft > 0) ?? mine[0])?.id ?? -1)
    },
    [game, march, selected, unit],
  )

  const handleAltTap = useCallback(
    (index: number) => {
      march(index)
    },
    [march],
  )

  const handleEndTurn = useCallback(() => setGame((current) => endTurn(current)), [])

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

  // Keyboard: arrows or WASD move the map, G toggles the grid, N the names, [ and ] step the year, U opens the units,
  // Enter ends the turn.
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
        case 'Enter':
          setGame((current) => endTurn(current))
          break
        case 'Escape':
          setSelected(-1)
          setUnitId(-1)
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
        turn={game.turn}
        onEndTurn={handleEndTurn}
      />
      <main className="stage" ref={stageRef}>
        <MapCanvas
          map={map}
          image={image}
          labels={labels}
          grid={grid}
          selected={selected}
          selectionStyle={unit ? 'unit' : 'hex'}
          units={mapUnits}
          marks={marks}
          focus={home}
          onTap={handleTap}
          onAltTap={handleAltTap}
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
          units={
            unitsHere.length > 0 && (
              <UnitCards game={game} units={unitsHere} selectedId={unit ? unit.id : -1} onSelect={setUnitId} />
            )
          }
          onClose={() => {
            setSelected(-1)
            setUnitId(-1)
          }}
        />
        {dialogOpen && (
          <NewWorldDialog world={world} onCreate={changeWorld} onClose={() => setDialogOpen(false)} />
        )}
        {unitsOpen && <UnitGallery onClose={closeUnits} />}
      </main>
    </div>
  )
}
