import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { FIRST_YEAR } from '../data/cities.ts'
import { Improvement, improvementDef } from '../data/improvements.ts'
import { terrainDef } from '../data/terrain.ts'
import { endPlayerTurn } from '../engine/ai/skirmishAi.ts'
import type { TurnStep } from '../engine/ai/skirmishAi.ts'
import { groundOf, unitById, unitsAt, winnerOf } from '../engine/game/game.ts'
import type { GameState, Ground } from '../engine/game/game.ts'
import { seesHex, seesUnit, sightOf } from '../engine/game/sight.ts'
import { startSkirmish } from '../engine/game/skirmish.ts'
import { wreckedDevelopment } from '../engine/map/development.ts'
import { developmentAt, planDevelopment } from '../engine/map/developmentPlan.ts'
import { buildNeighborTable } from '../engine/hex/grid.ts'
import { generateMap, mapSettings } from '../engine/map/generator.ts'
import { attackHex, targetsOf } from '../engine/units/battle.ts'
import type { BattleReport } from '../engine/units/battle.ts'
import { destinations, moveUnit, reachOf } from '../engine/units/movement.ts'
import type { Unit } from '../engine/units/unit.ts'
import { hasBridge, wreck, wreckTarget } from '../engine/units/wreck.ts'
import { buildMapImage } from '../render/mapImage.ts'
import type { MapLabel, MapUnit, MapView } from '../render/mapView.ts'
import { unitSprite } from '../render/unitSprites.ts'
import { BattleReportCard } from './BattleReportCard.tsx'
import { GameOverCard } from './GameOverCard.tsx'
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
  const planned = useMemo(() => developmentAt(plan, year), [plan, year])
  const neighbors = useMemo(() => buildNeighborTable(map), [map])
  // The game: two armies on this world. It starts again whenever the world changes.
  const opening = useMemo(() => startSkirmish(groundOf(map, developmentAt(plan, FIRST_YEAR))), [map, plan])
  const [game, setGame] = useState(opening)
  // What stands on the land now: what was built, less what the game's units have wrecked.
  const wrecks = game.wrecks
  const development = useMemo(() => wreckedDevelopment(planned, neighbors, wrecks), [planned, neighbors, wrecks])
  const image = useMemo(() => buildMapImage(map, development), [map, development])
  const ground = useMemo<Ground>(() => ({ map, development, neighbors }), [map, development, neighbors])
  const [gameOpening, setGameOpening] = useState(opening)
  /** The selected unit, or -1. It always stands on the selected hex. */
  const [unitId, setUnitId] = useState(-1)
  /** The unit now marching or fighting, which the map draws by itself until it is done. */
  const [marching, setMarching] = useState(-1)
  /** The last fight, or every fight of the enemy's last turn, until closed or something else happens. */
  const [reports, setReports] = useState<readonly BattleReport[]>([])
  /** The enemy's turn is playing out on the map. */
  const [enemyMoving, setEnemyMoving] = useState(false)
  /** A fight or the enemy's turn is playing out on the map: nothing may be ordered until it is over. */
  const fighting = useRef(false)
  if (gameOpening !== opening) {
    setGameOpening(opening)
    setGame(opening)
    setUnitId(-1)
    setMarching(-1)
    setReports([])
    setEnemyMoving(false)
    fighting.current = false
  }
  const winner = winnerOf(game)

  // Fog of war: the land the player has seen, and what the player's units see now.
  const explored = game.explored[game.player]
  const sight = useMemo(() => sightOf(ground, game, game.player), [ground, game])
  const labels = useMemo<readonly MapLabel[]>(
    () =>
      names
        ? development.cities
            .filter((city) => explored[city.hex] === 1)
            .map((city) => ({
              hex: city.hex,
              text: city.capital ? `★ ${city.name}` : city.name,
              major: city.capital,
            }))
        : [],
    [development, names, explored],
  )
  const home = useMemo(() => opening.units.find((unit) => unit.owner === opening.player)?.hex ?? -1, [opening])

  const unit = useMemo(() => {
    const found = unitId >= 0 ? unitById(game, unitId) : null
    return found && found.hex === selected && found.owner === game.player ? found : null
  }, [game, unitId, selected])
  const reach = useMemo(
    () => (unit && winner === null ? reachOf(ground, game, unit, { explored, sight }) : null),
    [ground, game, unit, winner, explored, sight],
  )
  const marks = useMemo(() => (reach ? destinations(reach) : NO_HEXES), [reach])
  const targets = useMemo(
    () => (unit && winner === null ? targetsOf(ground, game, unit) : NO_HEXES),
    [ground, game, unit, winner],
  )
  // What the selected unit would wreck where it stands, in words for its button, or '' for nothing.
  const wreckLabel = useMemo(() => {
    const what = unit && winner === null ? wreckTarget(ground, unit) : null
    if (!unit || what === null) return ''
    if (what === 'improvement') return `Wreck the ${improvementDef(development.improvements[unit.hex]).name.toLowerCase()}`
    if (what === 'railroad') return 'Wreck the railroad'
    return hasBridge(ground, unit.hex) ? 'Wreck the road and its bridge' : 'Wreck the road'
  }, [ground, development, unit, winner])
  // Only the units the player can see are shown, on the map and in the panel.
  const unitsHere = useMemo(
    () => (selected >= 0 ? unitsAt(game, selected).filter((one) => seesUnit(ground, sight, one)) : []),
    [ground, game, selected, sight],
  )

  // One picture per occupied hex: the selected unit if it stands there, or else the first to arrive.
  const mapUnits = useMemo<readonly MapUnit[]>(() => {
    const stacks = new Map<number, Unit[]>()
    for (const one of game.units) {
      if (one.id === marching || !seesUnit(ground, sight, one)) continue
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
  }, [ground, game, sight, unitId, marching])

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
      if (!unit || winner !== null || index < 0 || index === unit.hex) return false
      const move = moveUnit(ground, game, unit.id, index)
      if (!move) return false
      // An enemy nobody had seen barred the very first step: the unit stays, and the click is spent.
      if (move.path.length < 2) return true
      setGame(move.game)
      setReports([])
      // It may have stopped short of where it was sent, on meeting an enemy it had not seen.
      setSelected(move.path[move.path.length - 1])
      if (view) {
        const id = unit.id
        setMarching(id)
        view.playMarch(unitSprite(unit.soldier, unit.weapon, game.nations[unit.owner].color), move.path, () =>
          setMarching((current) => (current === id ? -1 : current)),
        )
      }
      return true
    },
    [ground, game, unit, view, winner],
  )

  /**
   * Attack a hex with the selected unit. Says whether it was allowed to. The fight is decided at once,
   * played out on the map, and only then shown in the units and the report.
   */
  const fight = useCallback(
    (index: number): boolean => {
      if (!unit || winner !== null) return false
      const battle = attackHex(ground, game, unit.id, index)
      if (!battle) return false
      const before = game
      const { report: result } = battle
      const finish = (): void => {
        fighting.current = false
        setGame((current) => (current === before ? battle.game : current))
        setMarching((current) => (current === unit.id ? -1 : current))
        setReports([result])
        if (result.won) return
        // The selected unit is gone: the next of its stack takes over, or nothing is selected.
        const rest = unitsAt(battle.game, unit.hex)
        const next = rest.find((one) => one.movesLeft > 0) ?? rest[0]
        setUnitId(next ? next.id : -1)
        if (!next) setSelected(-1)
      }
      setReports([])
      if (!view) {
        finish()
        return true
      }
      const picture = (one: Unit, count = 1): HTMLCanvasElement =>
        unitSprite(one.soldier, one.weapon, game.nations[one.owner].color, count)
      const left = unitsAt(battle.game, index)
      fighting.current = true
      setMarching(unit.id)
      view.playClash(
        picture(unit),
        picture(result.stack[0], result.stack.length),
        left.length > 0 ? picture(left[0], left.length) : null,
        unit.hex,
        index,
        result.won,
        finish,
      )
      return true
    },
    [ground, game, unit, view, winner],
  )

  /** Wreck what the selected unit stands on. */
  const handleWreck = useCallback(() => {
    if (!unit || winner !== null || fighting.current) return
    const next = wreck(ground, game, unit.id)
    if (!next) return
    setGame(next)
    setReports([])
  }, [ground, game, unit, winner])

  // A click selects. With a unit selected, a click on an enemy beside it attacks, and a click on a hex
  // it may go to sends it there.
  // A click on your own units always selects them: moving in with them is the right-click.
  const handleTap = useCallback(
    (index: number) => {
      if (fighting.current) return
      const mine = index >= 0 ? unitsAt(game, index).filter((one) => one.owner === game.player) : []
      if (mine.length === 0 && (fight(index) || march(index))) return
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
    [game, fight, march, selected, unit],
  )

  const handleAltTap = useCallback(
    (index: number) => {
      if (!fighting.current) march(index)
    },
    [march],
  )

  /**
   * End the turn. The enemy's turn is worked out at once and then played back on the map, a move or a
   * fight at a time, showing only what the player's units can see.
   */
  const handleEndTurn = useCallback(() => {
    if (fighting.current || winner !== null) return
    const end = endPlayerTurn(ground, game)
    const player = game.player
    setReports([])
    if (!view || end.steps.length === 0) {
      setGame(end.game)
      return
    }
    const picture = (one: Unit, count = 1): HTMLCanvasElement =>
      unitSprite(one.soldier, one.weapon, game.nations[one.owner].color, count)
    /** Show a state of this turn, unless the game has been replaced meanwhile (a new world). */
    let shown = end.rested
    const show = (next: GameState): void => {
      const from = shown
      shown = next
      setGame((current) => (current === from ? next : current))
    }
    const play = (index: number): void => {
      const step: TurnStep | undefined = end.steps[index]
      if (!step) {
        show(end.game)
        setMarching(-1)
        setEnemyMoving(false)
        fighting.current = false
        return
      }
      if (step.kind === 'move') {
        // The stretch of its way the player's units can see: the longest, and the last of equals.
        const eyes = sightOf(ground, shown, player)
        let stretch: number[] = []
        let run: number[] = []
        for (const hex of step.path) {
          if (seesHex(ground, eyes, hex)) {
            run.push(hex)
            if (run.length >= stretch.length) stretch = run
          } else {
            run = []
          }
        }
        show(step.game)
        if (stretch.length < 2) {
          play(index + 1)
          return
        }
        setMarching(step.unit.id)
        view.playMarch(picture(step.unit), stretch, () => {
          setMarching(-1)
          play(index + 1)
        })
        return
      }
      const { report: result } = step
      const hex = result.defender.hex
      const left = unitsAt(step.game, hex)
      setMarching(result.attacker.id)
      view.playClash(
        picture(result.attacker),
        picture(result.stack[0], result.stack.length),
        left.length > 0 ? picture(left[0], left.length) : null,
        result.attacker.hex,
        hex,
        result.won,
        () => {
          show(step.game)
          setMarching(-1)
          setReports((list) => [...list, result])
          play(index + 1)
        },
      )
    }
    fighting.current = true
    setEnemyMoving(true)
    setGame(end.rested)
    play(0)
  }, [ground, game, view, winner])

  /** Start the skirmish on this world again. */
  const playAgain = useCallback(() => {
    fighting.current = false
    setGame(opening)
    setSelected(-1)
    setUnitId(-1)
    setMarching(-1)
    setReports([])
    setEnemyMoving(false)
    if (view && home >= 0) view.reveal(home)
  }, [opening, view, home])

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
          handleEndTurn()
          break
        case 'Escape':
          setSelected(-1)
          setUnitId(-1)
          setDialogOpen(false)
          setReports([])
          break
        default:
          return
      }
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, unitsOpen, handleEndTurn])

  let hoverLabel = ''
  if (hover >= 0 && hover < map.terrain.length) {
    const col = hover % map.width
    const row = (hover - col) / map.width
    if (explored[hover] === 1) {
      const city = development.cities[development.cityAt[hover]]
      const improvement = development.improvements[hover]
      const built = city ? `${city.name} · ` : improvement !== 0 ? `${improvementDef(improvement).name} · ` : ''
      hoverLabel = `${built}${terrainDef(map.terrain[hover]).name} · ${col}, ${row}`
    } else {
      hoverLabel = `Unexplored · ${col}, ${row}`
    }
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
        enemyMoving={enemyMoving}
        over={winner !== null}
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
          targets={targets}
          explored={explored}
          focus={home}
          onTap={handleTap}
          onAltTap={handleAltTap}
          onHover={setHover}
          onReady={setView}
        />
        {view && <Minimap view={view} map={map} image={image} development={development} />}
        <BattleReportCard
          reports={reports}
          player={game.player}
          shelterOf={(report) =>
            development.improvements[report.defender.hex] === Improvement.Fort ? 'fort' : 'city'
          }
          onClose={() => setReports([])}
        />
        {winner !== null && !enemyMoving && (
          <GameOverCard
            won={winner === game.player}
            turns={game.turn + 1}
            onPlayAgain={playAgain}
            onNewWorld={() => changeWorld({ seed: randomSeed(), size: world.size })}
          />
        )}
        <Inspector
          map={map}
          image={image}
          development={development}
          index={selected}
          world={world}
          known={selected < 0 || explored[selected] === 1}
          units={
            unitsHere.length > 0 && (
              <UnitCards
                game={game}
                units={unitsHere}
                selectedId={unit ? unit.id : -1}
                onSelect={setUnitId}
                wreckLabel={wreckLabel}
                onWreck={handleWreck}
              />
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
