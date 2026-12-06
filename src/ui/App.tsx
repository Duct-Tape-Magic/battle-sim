import { buildingDef } from '../data/buildings.ts'
import { wonderDef, WONDERS } from '../data/wonders.ts'
import { STIR_TURNS } from '../data/economy.ts'
import { chosenGovernment, governmentOf, revolutionOf, startRevolution } from '../engine/city/government.ts'
import { wonderHolder } from '../engine/city/wonders.ts'
import { caravanWorth, errandsOf, runErrand } from '../engine/units/errands.ts'
import type { Errand } from '../engine/units/errands.ts'
import { GovernmentDialog } from './GovernmentDialog.tsx'
import type { ErrandLine } from './UnitCards.tsx'
import { governmentDef } from '../data/governments.ts'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { END_TURN, END_WARNINGS } from '../data/economy.ts'
import type { Rates } from '../data/economy.ts'
import { discoveryDef } from '../data/discoveries.ts'
import { Improvement, improvementDef } from '../data/improvements.ts'
import { terrainDef } from '../data/terrain.ts'
import { askPeace, settleMeetings } from '../engine/ai/diplomacyAi.ts'
import type { TurnStep } from '../engine/ai/skirmishAi.ts'
import { answerTalk, declareWar } from '../engine/diplomacy/diplomacy.ts'
import { dismiss, hire, setCommander } from '../engine/cabinet/cabinet.ts'
import { buy, changeTrade, disband, orderName, rearm, setAuto, setBuild, setRates, toggleWork } from '../engine/city/build.ts'
import type { Trade } from '../engine/city/build.ts'
import { budgetOf, ratesOf } from '../engine/city/city.ts'
import type { TurnEvent } from '../engine/city/turn.ts'
import {
  hasMet,
  holderOf,
  inPlay,
  ownsCity,
  Relation,
  relationOf,
  restSide,
  scoreOf,
  townAt,
  unitById,
  unitsAt,
  winnerOf,
  wonAsSuperpower,
  wonOnScore,
} from '../engine/game/game.ts'
import type { BuildOrder, GameState, Ground } from '../engine/game/game.ts'
import { seesHex, seesUnit, sightOf } from '../engine/game/sight.ts'
import { startGame } from '../engine/game/start.ts'
import { crowdingCity, emptyDevelopment, landAfter } from '../engine/map/development.ts'
import type { Development, LandChange } from '../engine/map/development.ts'
import { buildNeighborTable } from '../engine/hex/grid.ts'
import { generateMap, mapSettings } from '../engine/map/generator.ts'
import { bringsOf, discoveryCost, openDiscoveries, scienceOf, setResearch } from '../engine/science/science.ts'
import { attackHex, targetsOf } from '../engine/units/battle.ts'
import { basesFor, bombCity, bombTargets, flyTo } from '../engine/units/air.ts'
import type { BattleReport } from '../engine/units/battle.ts'
import { destinations, isWater, moveUnit, reachOf } from '../engine/units/movement.ts'
import {
  autoCityFor,
  autoSettle,
  foundBar,
  foundCity,
  orderWork,
  setAutoSettlers,
  workName,
  worksFor,
} from '../engine/units/settlers.ts'
import type { Work } from '../engine/units/settlers.ts'
import { isAircraft, isCaravan, isEnvoy, isSettlers, isShip, unitName } from '../engine/units/unit.ts'
import type { Build, Unit } from '../engine/units/unit.ts'
import { hasBridge, wreck, wreckTarget } from '../engine/units/wreck.ts'
import { buildMapImage, repaintMapImage } from '../render/mapImage.ts'
import type { MapImage } from '../render/mapImage.ts'
import type { MapLabel, MapUnit, MapView } from '../render/mapView.ts'
import { unitSprite } from '../render/unitSprites.ts'
import { BattleReportCard } from './BattleReportCard.tsx'
import type { News } from './BattleReportCard.tsx'
import { CabinetDialog } from './CabinetDialog.tsx'
import { cabinetNews } from './cabinetText.ts'
import { CityDialog } from './CityDialog.tsx'
import { CityPanel, sizeOf } from './CityPanel.tsx'
import { GameOverCard } from './GameOverCard.tsx'
import { Inspector } from './Inspector.tsx'
import { MapCanvas } from './MapCanvas.tsx'
import { Minimap } from './Minimap.tsx'
import { NationsDialog } from './NationsDialog.tsx'
import { NewGameDialog } from './NewGameDialog.tsx'
import { SaveDialog } from './SaveDialog.tsx'
import { ScienceDialog } from './ScienceDialog.tsx'
import { readSetup, setupFor, writeSetup } from './setup.ts'
import type { SetupChoice } from './setup.ts'
import { TalkDialog } from './TalkDialog.tsx'
import { autosave, forgetAutosaves, latestAutosave, resume, worldOf } from './saves.ts'
import { play as playSound, setSoundOn, soundOn } from './sound.ts'
import { HelpDialog } from './HelpDialog.tsx'
import { FIRST_CHAPTER } from './manual.ts'
import { guideShown, markGuideShown } from './firstVisit.ts'
import { TopBar } from './TopBar.tsx'
import { runTurn } from './turnWorker.ts'
import { UnitCards } from './UnitCards.tsx'
import { UnitGallery } from './UnitGallery.tsx'
import { randomSeed, readWorldFromUrl, writeWorldToUrl } from './world.ts'
import type { WorldChoice } from './world.ts'

const NO_HEXES: readonly number[] = []
const NO_WORKS: readonly Work[] = []

/** The world to open with: the one in the page address, or the one of the last game played here, or a new one. */
function firstWorld(): WorldChoice {
  const named = readWorldFromUrl()
  if (named) return named
  const last = latestAutosave()
  return (last && worldOf(last.saved)) ?? { seed: randomSeed(), size: 'standard' }
}

export function App() {
  const [world, setWorld] = useState<WorldChoice>(firstWorld)
  const [grid, setGrid] = useState(true)
  const [names, setNames] = useState(true)
  const [sound, setSound] = useState(soundOn)
  const [selected, setSelected] = useState(-1)
  const [hover, setHover] = useState(-1)
  const [view, setView] = useState<MapView | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [unitsOpen, setUnitsOpen] = useState(false)
  const closeUnits = useCallback(() => setUnitsOpen(false), [])
  const [savesOpen, setSavesOpen] = useState(false)
  const [cabinetOpen, setCabinetOpen] = useState(false)
  const closeCabinet = useCallback(() => setCabinetOpen(false), [])
  const [nationsOpen, setNationsOpen] = useState(false)
  const closeNations = useCallback(() => setNationsOpen(false), [])
  const [scienceOpen, setScienceOpen] = useState(false)
  const [governmentOpen, setGovernmentOpen] = useState(false)
  // The manual, open at a chapter, or null. A new player is shown the guide to the first turns once.
  const [help, setHelp] = useState<string | null>(() => (guideShown() ? null : FIRST_CHAPTER))
  useEffect(() => {
    if (help !== null) markGuideShown()
  }, [help])
  const closeScience = useCallback(() => setScienceOpen(false), [])
  /** The window of the player's city on the selected hex is open. */
  const [cityOpen, setCityOpen] = useState(false)
  const closeCity = useCallback(() => setCityOpen(false), [])
  /** What the player chose for a new game: the nation, the rivals, how hard. */
  const [setup, setSetup] = useState<SetupChoice>(readSetup)
  /** Counts the new games asked for, so that asking again for the same game on the same world starts it afresh. */
  const [gameNo, setGameNo] = useState(0)
  /** A saved game the player asked for: it opens in place of a new game on its world. */
  const [loaded, setLoaded] = useState<{ world: WorldChoice; game: GameState } | null>(null)

  // The world is rebuilt only when the seed or size changes. Every game starts on it with nothing built.
  const map = useMemo(() => generateMap(mapSettings(world.seed, world.size)), [world])
  const planned = useMemo(() => emptyDevelopment(map), [map])
  const neighbors = useMemo(() => buildNeighborTable(map), [map])
  // A new game: the player's nation and its rivals on this world.
  const fresh = useMemo(() => {
    const start: Ground = { map, development: planned, neighbors }
    return startGame(start, setupFor(setup, start))
    // `gameNo` is here so that asking for a new game makes one, even the same game on the same world.
  }, [map, planned, neighbors, setup, gameNo])
  // The game to open with: the saved game the player asked for, or the game last played on this world, or a new one.
  const opening = useMemo(() => {
    const hexes = map.width * map.height
    if (loaded && loaded.world.seed === world.seed && loaded.world.size === world.size) {
      if (loaded.game.explored.every((seen) => seen.length === hexes)) return loaded.game
    }
    return resume(world, hexes) ?? fresh
  }, [map, world, fresh, loaded])
  const [game, setGame] = useState(opening)
  // What stands on the land now: the world as the game found it, with everything the game has done to it. Each
  // new change is carried out on the land as it stood, so a long game does not start over from nothing every time.
  const changes = game.changes
  const landCache = useRef<{ base: Development; changes: readonly LandChange[]; land: Development } | null>(null)
  const land = useMemo(() => {
    const cached = landCache.current
    const grown =
      cached !== null &&
      cached.base === planned &&
      cached.changes.length <= changes.length &&
      cached.changes.every((change, k) => change === changes[k])
    const result = grown
      ? landAfter(map, cached.land, neighbors, changes.slice(cached.changes.length))
      : landAfter(map, planned, neighbors, changes)
    landCache.current = { base: planned, changes, land: result }
    return result
  }, [map, planned, neighbors, changes])
  // Each city is drawn at the size its citizens make it.
  const sizes = game.towns.map((town) => town.citizens).join(' ')
  const development = useMemo<Development>(() => {
    const citizens = new Map(game.towns.map((town) => [town.hex, town.citizens]))
    return {
      ...land,
      cities: land.cities.map((city) => {
        const count = citizens.get(city.hex) ?? 1
        return { ...city, population: count * 5, size: sizeOf(count) as typeof city.size }
      }),
    }
    // The towns are read through `sizes`: the picture changes only when a city's size does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [land, sizes])
  // The picture of the world. When the land changes, only the part that changed is painted again.
  const painted = useRef<{ map: typeof map; development: Development; image: MapImage } | null>(null)
  const image = useMemo(() => {
    const last = painted.current
    const next =
      last !== null && last.map === map
        ? repaintMapImage(last.image, last.development, development)
        : buildMapImage(map, development)
    painted.current = { map, development, image: next }
    return next
  }, [map, development])
  const ground = useMemo<Ground>(() => ({ map, development, neighbors }), [map, development, neighbors])
  const [gameOpening, setGameOpening] = useState(opening)
  /** The selected unit, or -1. It always stands on the selected hex. */
  const [unitId, setUnitId] = useState(-1)
  /** The unit now marching or fighting, which the map draws by itself until it is done. */
  const [marching, setMarching] = useState(-1)
  /** The last fight, or every fight of the enemy's last turn, until closed or something else happens. */
  const [reports, setReports] = useState<readonly BattleReport[]>([])
  /** Cities that changed hands since the report was last cleared. */
  const [news, setNews] = useState<readonly News[]>([])
  const clearReport = useCallback(() => {
    setReports([])
    setNews([])
  }, [])
  /** The enemy's turn is playing out on the map. */
  const [enemyMoving, setEnemyMoving] = useState(false)
  /** A fight or the enemy's turn is playing out on the map: nothing may be ordered until it is over. */
  const fighting = useRef(false)
  /** Counts the games shown: a rivals' turn worked out for a game that has since been replaced is dropped. */
  const gameShown = useRef(0)
  if (gameOpening !== opening) {
    gameShown.current++
    setGameOpening(opening)
    setGame(opening)
    setCityOpen(false)
    setScienceOpen(false)
    setUnitId(-1)
    setMarching(-1)
    clearReport()
    setEnemyMoving(false)
    fighting.current = false
  }
  const winner = winnerOf(game)
  /** The game is over for the player: somebody has won, or the player's last city has fallen. */
  const over = winner !== null || !inPlay(game, game.player)
  // The end of the game is heard once, when it comes.
  useEffect(() => {
    if (over) playSound(winner === game.player ? 'victory' : 'defeat')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over])
  /** What a rival has said and waits to have answered. Nothing else can be done until it is. */
  const talk = over ? null : (game.talks[0] ?? null)
  const nationNames = useMemo(() => game.nations.map((nation) => nation.name), [game.nations])

  // Fog of war: the land the player has seen, and what the player's units see now.
  const explored = game.explored[game.player]
  const sight = useMemo(() => sightOf(ground, game, game.player), [ground, game])
  // Who holds each city, by its hex.
  const cities = game.cities
  const holders = useMemo(() => {
    const byHex = new Map<number, { nation: number; color: number }>()
    cities.forEach((held, nation) => {
      for (const hex of held) byHex.set(hex, { nation, color: game.nations[nation].color })
    })
    return byHex
  }, [cities, game.nations])
  const holderColors = useMemo(() => {
    const byHex = new Map<number, string>()
    for (const [hex, holder] of holders) byHex.set(hex, `#${holder.color.toString(16).padStart(6, '0')}`)
    return byHex
  }, [holders])
  /** "You took Elmbury." and the like, for every city taken on a move. */
  const cityNews = useCallback(
    (taken: readonly number[], by: number, before: GameState): News[] =>
      // A rival taking a city the player has never seen is no news: the player does not know the place.
      taken
        .filter((hex) => by === game.player || before.explored[game.player][hex] === 1)
        .map((hex) => {
          const name = development.cities[development.cityAt[hex]]?.name ?? 'a city'
          const from = holderOf(before, hex)
          const who = (nation: number): string => game.nations[nation]?.name ?? 'A rival'
          if (by === game.player) return { text: `You took ${name} from ${who(from)}.`, good: true }
          if (from === game.player) return { text: `${who(by)} took ${name} from you.`, good: false }
          return { text: `${who(by)} took ${name} from ${who(from)}.`, good: false }
        }),
    [development, game.player, game.nations],
  )
  const labels = useMemo<readonly MapLabel[]>(
    () =>
      names
        ? development.cities
            .filter((city) => explored[city.hex] === 1)
            .map((city) => ({
              hex: city.hex,
              text: city.capital ? `★ ${city.name}` : city.name,
              major: city.capital,
              flag: holders.get(city.hex)?.color,
            }))
        : [],
    [development, names, explored, holders],
  )
  const home = useMemo(() => opening.units.find((unit) => unit.owner === opening.player)?.hex ?? -1, [opening])

  const unit = useMemo(() => {
    const found = unitId >= 0 ? unitById(game, unitId) : null
    return found && found.hex === selected && found.owner === game.player ? found : null
  }, [game, unitId, selected])
  const reach = useMemo(
    () => (unit && !over ? reachOf(ground, game, unit, { explored, sight }) : null),
    [ground, game, unit, over, explored, sight],
  )
  // An aircraft goes nowhere over the map: its marks are the bases it could land at.
  const marks = useMemo(
    () => (unit && !over && isAircraft(unit) ? basesFor(ground, game, unit) : reach ? destinations(reach) : NO_HEXES),
    [ground, game, unit, over, reach],
  )
  const targets = useMemo(
    () => (unit && !over ? targetsOf(ground, game, unit) : NO_HEXES),
    [ground, game, unit, over],
  )
  // What the selected unit would wreck where it stands, in words for its button, or '' for nothing.
  const wreckLabel = useMemo(() => {
    const what = unit && !over ? wreckTarget(ground, unit, game) : null
    if (!unit || what === null) return ''
    if (what === 'improvement') return `Wreck the ${improvementDef(development.improvements[unit.hex]).name.toLowerCase()}`
    if (what === 'railroad') return 'Wreck the railroad'
    return hasBridge(ground, unit.hex) ? 'Wreck the road and its bridge' : 'Wreck the road'
  }, [ground, development, unit, over])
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
      // At sea the ship is shown, not the soldiers aboard it.
      const top = stack.find((one) => one.id === unitId) ?? (isWater(ground, hex) ? stack.find(isShip) : undefined) ?? stack[0]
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
    setCityOpen(false)
    setDialogOpen(false)
    setSavesOpen(false)
    setCabinetOpen(false)
    setNationsOpen(false)
    setScienceOpen(false)
  }, [])

  /** Open a saved game, on whichever world it was played. */
  const openSave = useCallback(
    (where: WorldChoice, saved: GameState) => {
      setLoaded({ world: where, game: saved })
      changeWorld(where)
    },
    [changeWorld],
  )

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

  /** Send the selected unit to a hex. Says whether it was allowed to go. */
  const march = useCallback(
    (index: number): boolean => {
      if (!unit || over || index < 0 || index === unit.hex) return false
      if (isAircraft(unit)) {
        const flown = flyTo(ground, game, unit.id, index)
        if (!flown) return false
        playSound('move')
        setGame(flown)
        clearReport()
        setSelected(index)
        return true
      }
      const move = moveUnit(ground, game, unit.id, index)
      if (!move) return false
      // An enemy nobody had seen barred the very first step: the unit stays, and the click is spent.
      if (move.path.length < 2) return true
      playSound('move')
      // Coming up beside a nation the player had not met, the player meets it: its ruler speaks at once.
      setGame(settleMeetings(ground, move.game))
      clearReport()
      setNews(cityNews(move.captured, unit.owner, game))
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
    [ground, game, unit, view, over, clearReport, cityNews],
  )

  /**
   * Attack a hex with the selected unit. Says whether it was allowed to. The fight is decided at once,
   * played out on the map, and only then shown in the units and the report.
   */
  const fight = useCallback(
    (index: number): boolean => {
      if (!unit || over) return false
      const battle = attackHex(ground, game, unit.id, index)
      if (!battle) return false
      const before = game
      const { report: result } = battle
      const finish = (): void => {
        fighting.current = false
        playSound(result.won ? 'won' : 'lost')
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
      clearReport()
      playSound('clash')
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
    [ground, game, unit, view, over],
  )

  /** Wreck what the selected unit stands on. */
  const handleWreck = useCallback(() => {
    if (!unit || over || fighting.current) return
    const next = wreck(ground, game, unit.id)
    if (!next) return
    setGame(next)
    clearReport()
  }, [ground, game, unit, over])

  /** May the player give an order now? Not while a fight or the enemy's turn plays out, nor once the game is over. */
  const free = (): boolean => !fighting.current && !over && talk === null

  // What the selected Settlers could build where they stand, and whether they could found a city there.
  const works = useMemo(
    () => (unit && !over && isSettlers(unit) && unit.movesLeft > 0 ? worksFor(ground, game, unit) : NO_WORKS),
    [ground, game, unit, over],
  )
  const cityBar = useMemo(() => {
    if (!unit || !isSettlers(unit)) return null
    const bar = foundBar(ground, unit)
    // A city the player has not found is not named.
    const near = bar.startsWith('too close') ? crowdingCity(ground.map, ground.development, unit.hex) : null
    return near && explored[near.hex] !== 1 ? 'too close to another city' : bar
  }, [ground, unit, explored])

  // The city the selected Settlers work for on auto, or would work for: the nearest one the player holds.
  const autoCityName = useMemo(() => {
    if (!unit || !isSettlers(unit)) return ''
    const city = unit.tends >= 0 ? unit.tends : autoCityFor(ground, game, unit)
    return city >= 0 ? (ground.development.cities[ground.development.cityAt[city]]?.name ?? '') : ''
  }, [ground, game, unit])

  const handleWork = useCallback(
    (build: Build) => {
      if (!unit || !free()) return
      const next = orderWork(ground, game, unit.id, build)
      if (next) setGame(next)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ground, game, unit, over],
  )

  const handleFound = useCallback(() => {
    if (!unit || !free()) return
    const founded = foundCity(ground, game, unit.id)
    if (!founded) return
    setGame(founded.game)
    setUnitId(-1)
    clearReport()
    const name = founded.ground.development.cities[founded.ground.development.cityAt[unit.hex]]?.name ?? 'a city'
    setNews([{ text: `You founded ${name}.`, good: true }])
    playSound('found')
    // The new city's window opens, as it does on a click.
    setCityOpen(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ground, game, unit, over, clearReport])

  const handleAutoSettlers = useCallback(
    (auto: boolean) => {
      if (!unit || !free()) return
      let next = setAutoSettlers(ground, game, unit.id, auto)
      // Set to auto, they go about it at once.
      if (auto) next = autoSettle(ground, next, unit.id)
      setGame(next)
      const now = unitById(next, unit.id)
      if (now && now.hex !== unit.hex) setSelected(now.hex)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ground, game, unit, over],
  )

  /** What the selected caravan or envoy could do where it stands. */
  const errands = useMemo((): ErrandLine[] => {
    if (!unit || over || unit.owner !== game.player || !(isCaravan(unit) || isEnvoy(unit))) return []
    const named = (hex: number): string => development.cities[development.cityAt[hex]]?.name ?? 'the city'
    return errandsOf(ground, game, unit).map((one) => {
      const town = townAt(game, one.city)
      const label =
        one.errand === 'help'
          ? `Help build ${town?.build?.kind === 'wonder' ? wonderDef(town.build.wonder).name : 'a wonder'} in ${named(one.city)}`
          : one.errand === 'route'
            ? `Open a trade route to ${named(one.city)}`
            : one.errand === 'embassy'
              ? `Open an embassy in ${named(one.city)}`
              : one.errand === 'steal'
                ? `Steal a discovery in ${named(one.city)}`
                : `Stir up ${named(one.city)} for ${one.price} money`
      return { errand: one.errand, city: one.city, label, bar: one.bar }
    })
  }, [ground, game, unit, over, development])

  const handleErrand = useCallback(
    (errand: Errand, city: number) => {
      if (!unit || !free()) return
      const done = runErrand(ground, game, unit.id, errand, city)
      if (!done) return
      const named = (hex: number): string => development.cities[development.cityAt[hex]]?.name ?? 'the city'
      const them = game.nations[holderOf(game, city)]?.name ?? 'that nation'
      const town = townAt(game, city)
      const text =
        errand === 'help'
          ? `Your caravan added ${caravanWorth(game, game.player)} Production to ${town?.build?.kind === 'wonder' ? wonderDef(town.build.wonder).name : 'the wonder'}.`
          : errand === 'route'
            ? `A trade route joins ${named(unit.home)} and ${named(city)}: each gets more Trade every turn.`
            : errand === 'embassy'
              ? `You have an embassy with ${them}: see Nations.`
              : errand === 'steal'
                ? done.stolen !== null
                  ? `Your envoy stole the secret of ${discoveryDef(done.stolen).name} from ${them}.`
                  : `Your envoy was caught in ${named(city)}, and is lost.`
                : `${named(city)} is in disorder for ${STIR_TURNS} turns.`
      setGame(done.game)
      setUnitId(-1)
      clearReport()
      setNews([{ text, good: errand !== 'steal' || done.stolen !== null }])
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ground, game, unit, over, development, clearReport],
  )

  /** The cities the selected aircraft could bomb now. */
  const bombs = useMemo(() => {
    if (!unit || over || !isAircraft(unit)) return []
    return bombTargets(ground, game, unit).map((city) => ({ city, name: development.cities[development.cityAt[city]]?.name ?? 'the city' }))
  }, [ground, game, unit, over, development])

  const handleBomb = useCallback(
    (city: number) => {
      if (!unit || !free()) return
      const bombing = bombCity(ground, game, unit.id, city)
      if (!bombing) return
      const name = development.cities[development.cityAt[city]]?.name ?? 'the city'
      const { report } = bombing
      const left = townAt(bombing.game, city)?.citizens ?? 0
      const by = report.odds ? unitName(report.odds.defender) : ''
      const chance = report.odds ? ` (its chance was ${Math.round(report.odds.chance * 100)}%)` : ''
      const text = !report.won
        ? `Your ${unitName(unit)} was shot down over ${name} by ${by}${chance}.`
        : report.razed
          ? `Your ${unitName(unit)} bombed ${name}${chance}: its last citizen is gone, and the city with them.`
          : `Your ${unitName(unit)} bombed ${name}${chance}: it has ${left} ${left === 1 ? 'citizen' : 'citizens'} left.`
      setGame(bombing.game)
      clearReport()
      setNews([{ text, good: report.won }])
      playSound('clash')
      window.setTimeout(() => playSound(report.won ? 'won' : 'lost'), 220)
      if (!report.won) {
        const rest = unitsAt(bombing.game, unit.hex)
        const next = rest.find((one) => one.movesLeft > 0) ?? rest[0]
        setUnitId(next ? next.id : -1)
        if (!next) setSelected(-1)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ground, game, unit, over, development, clearReport],
  )

  const handleRevolution = useCallback(
    (to: number) => {
      if (!free()) return
      const next = startRevolution(game, game.player, to)
      if (next) setGame(next)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, over],
  )

  const handleDisband = useCallback(() => {
    if (!unit || !free()) return
    setGame(disband(game, game.player, unit.id))
    setUnitId(-1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, unit, over])

  // Orders for the city on the selected hex.
  const handleSetBuild = useCallback(
    (order: BuildOrder) => {
      if (!free()) return
      const next = setBuild(game, game.player, selected, order)
      if (next) setGame(next)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, selected, over],
  )
  const handleBuy = useCallback(() => {
    if (!free()) return
    const next = buy(game, game.player, selected)
    if (next) {
      setGame(next)
      playSound('build')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, selected, over])
  const handleCityAuto = useCallback(
    (auto: boolean) => {
      if (free()) setGame(setAuto(ground, game, game.player, selected, auto))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ground, game, selected, over],
  )
  const handleToggleWork = useCallback(
    (hex: number) => {
      if (free()) setGame(toggleWork(ground, game, game.player, selected, hex))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ground, game, selected, over],
  )
  const handleChangeTrade = useCallback(
    (from: Trade) => {
      if (free()) setGame(changeTrade(ground, game, game.player, selected, from))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ground, game, selected, over],
  )
  const handleRates = useCallback(
    (rates: Rates) => {
      if (free()) setGame(setRates(game, game.player, rates))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, over],
  )
  const handleResearch = useCallback(
    (key: string) => {
      if (free()) setGame(setResearch(game, game.player, key))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, over],
  )

  // Orders for the general staff, and for the selected unit's commander and weapon.
  const handleHire = useCallback(
    (id: number) => {
      if (!free()) return
      const next = hire(game, game.player, id)
      if (next) setGame(next)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, over],
  )
  const handleDismiss = useCallback(
    (id: number) => {
      if (free()) setGame(dismiss(game, game.player, id))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, over],
  )
  const handleCommand = useCallback(
    (general: number, inPerson: boolean) => {
      if (unit && free()) setGame(setCommander(game, unit.id, general, inPerson))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, unit, over],
  )
  const handleRearm = useCallback(
    (weapon: number) => {
      if (!unit || !free()) return
      const next = rearm(game, unit.id, weapon)
      if (next) setGame(next)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, unit, over],
  )
  // What the player's scholars work toward, for the top bar: "Rifling 34 of 120, 6 turns".
  const budget = useMemo(() => budgetOf(ground, game, game.player), [ground, game])
  const research = useMemo(() => {
    const science = scienceOf(game, game.player)
    if (science.researching === null) {
      const open = openDiscoveries(game, game.player).length > 0
      return { text: open ? 'Choose a discovery' : 'Everything is discovered', alert: open }
    }
    const cost = discoveryCost(game, game.player)
    const left = Math.max(0, cost - science.beakers)
    const turns = budget.science > 0 ? Math.max(1, Math.ceil(left / budget.science)) : 0
    const when = turns === 0 ? 'no science' : turns === 1 ? '1 turn' : `${turns} turns`
    return { text: `${discoveryDef(science.researching).name} ${Math.min(science.beakers, cost)} of ${cost}, ${when}`, alert: false }
  }, [game, budget])

  /** What happened as the player's turn began, in words. */
  const turnNews = useCallback(
    (events: readonly TurnEvent[], built: Development, turn: number): News[] => {
      const named = (hex: number): string => built.cities[built.cityAt[hex]]?.name ?? 'A city'
      return events.map((event): News => {
        switch (event.kind) {
          case 'deserted':
            return { text: `Your ${unitName(event.unit)} deserted: there was no money for upkeep.`, good: false }
          case 'ruined':
            return {
              text: `There was no money for upkeep: the ${buildingDef(event.building).name} in ${named(event.hex)} has fallen into ruin.`,
              good: false,
            }
          case 'starved':
            return { text: `${named(event.hex)} is starving and is down to ${event.citizens} citizens.`, good: false }
          case 'grew':
            return { text: `${named(event.hex)} grew to ${event.citizens} citizens.`, good: true }
          case 'disorder':
            return event.on
              ? { text: `${named(event.hex)} is in disorder: it makes no Production and no Trade.`, good: false }
              : { text: `Order is back in ${named(event.hex)}.`, good: true }
          case 'completed':
            return event.order.kind === 'building'
              ? { text: `${named(event.hex)} has built a ${orderName(event.order)}, and waits for a new order.`, good: true }
              : event.order.kind === 'wonder'
                ? { text: `${named(event.hex)} has built ${orderName(event.order)}, a wonder of the world.`, good: true }
                : { text: `${named(event.hex)} has built ${orderName(event.order)}.`, good: true }
          case 'government':
            return { text: `The revolution is over. Your nation is now a ${governmentDef(event.government).name.toLowerCase()}.`, good: true }
          case 'waiting':
            return { text: `${named(event.hex)} has nothing to build. Give it an order.`, good: false }
          case 'discovered': {
            const brings = bringsOf(event.key)
            return {
              text: `Your scholars have discovered ${discoveryDef(event.key).name}${brings.length > 0 ? `. It brings: ${brings.join(', ')}` : ''}.`,
              good: true,
            }
          }
          case 'choose':
            return { text: 'Your scholars have nothing to work toward. Choose a discovery.', good: false }
          case 'built':
            return { text: `Your Settlers finished the ${workName(event.build).toLowerCase()}.`, good: true }
          case 'idle':
            return { text: `Your Settlers have nothing left to improve at ${named(event.hex)}. They are off auto.`, good: true }
          default:
            return cabinetNews(event, turn)
        }
      })
    },
    [],
  )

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
      if (mine.length > 0) playSound('select')
      // A click on a city of the player's own opens its window.
      if (index >= 0 && ownsCity(game, game.player, index)) setCityOpen(true)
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
   * End the turn. The rivals' turn is worked out by the background worker and then played back on the
   * map, a move or a fight at a time, showing only what the player's units can see.
   */
  const handleEndTurn = useCallback(() => {
    if (fighting.current || over || talk !== null) return
    const player = game.player
    const before = game
    clearReport()
    playSound('turn')
    fighting.current = true
    setEnemyMoving(true)
    // The player's units rest at once; the rivals' moves follow when they have been worked out.
    let shown = restSide(game, player)
    setGame(shown)
    /** Show a state of this turn, unless the game has been replaced meanwhile (a new game, a loaded one). */
    const show = (next: GameState): void => {
      const from = shown
      shown = next
      setGame((current) => (current === from ? next : current))
    }
    const picture = (one: Unit, count = 1): HTMLCanvasElement =>
      unitSprite(one.soldier, one.weapon, game.nations[one.owner].color, count)
    const who = (nation: number): string => game.nations[nation]?.name ?? 'A rival'
    const mine = gameShown.current
    void runTurn(ground, before).then((end) => {
      if (gameShown.current !== mine) return
      /** The player's next turn has begun: say what happened as it did, and save the game. */
      const begin = (): void => {
        const told = turnNews(end.events, end.ground.development, end.game.turn)
        // A nation the player knew that is no more.
        for (let nation = 0; nation < before.nations.length; nation++) {
          if (nation === player || !inPlay(before, nation) || inPlay(end.game, nation)) continue
          if (hasMet(end.game, player, nation)) told.push({ text: `${who(nation)} is no more: its last city has fallen.`, good: true })
        }
        // Wonders other nations have finished since the player's turn ended.
        for (const wonder of WONDERS) {
          if ((before.wonders[wonder.id] ?? -1) >= 0 || (end.game.wonders[wonder.id] ?? -1) < 0) continue
          const holder = wonderHolder(end.game, wonder.id)
          if (holder === player) continue
          const builder = holder >= 0 && hasMet(end.game, player, holder) ? who(holder) : 'A nation you have not met'
          const lost = before.towns.some((town) => town.build?.kind === 'wonder' && town.build.wonder === wonder.id && ownsCity(before, player, town.hex))
          told.push({ text: `${builder} has built ${wonder.name}${lost ? ': your city that was building it waits for a new order' : ''}.`, good: false })
        }
        // The end is near: the game stops when turn 600 ends.
        const left = END_TURN - end.game.turn
        if (END_WARNINGS.includes(left)) {
          told.push({
            text: `${left} turns are left: the game ends when turn ${END_TURN} ends, and the highest score wins. See Nations for the scores.`,
            good: true,
          })
        }
        if (told.length > 0) setNews((list) => [...list, ...told])
        if (end.events.some((event) => event.kind === 'discovered')) playSound('discover')
        else if (end.events.some((event) => event.kind === 'completed')) playSound('build')
        // Nothing is chosen to work toward: the Science window comes up, so that the choice is made.
        if (end.events.some((event) => event.kind === 'choose') && openDiscoveries(end.game, player).length > 0) {
          setCityOpen(false)
          setScienceOpen(true)
        }
        if (winnerOf(end.game) === null && inPlay(end.game, player)) autosave(world, end.game)
      }
      const finish = (): void => {
        if (gameShown.current !== mine) return
        show(end.game)
        setMarching(-1)
        setEnemyMoving(false)
        fighting.current = false
        begin()
      }
      if (!view || end.steps.length === 0) {
        finish()
        return
      }
      const play = (index: number): void => {
        const step: TurnStep | undefined = end.steps[index]
        if (!step) {
          finish()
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
          const taken = cityNews(step.captured, step.unit.owner, shown)
          show(step.game)
          if (taken.length > 0) {
            setNews((list) => [...list, ...taken])
            playSound('bad')
          }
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
        if (step.kind === 'wreck') {
          show(step.game)
          // Only the player's own land is news: what a rival does to others, the player does not know.
          if (holderOf(step.game, step.city) === player) {
            const what = improvementDef(step.improvement).name.toLowerCase()
            const name = development.cities[development.cityAt[step.city]]?.name ?? 'your city'
            setNews((list) => [...list, { text: `${who(step.unit.owner)} wrecked a ${what} of ${name}.`, good: false }])
          }
          play(index + 1)
          return
        }
        if (step.kind === 'theft') {
          show(step.game)
          // Only a theft from the player is news.
          if (holderOf(step.game, step.city) === player) {
            const name = development.cities[development.cityAt[step.city]]?.name ?? 'your city'
            const text = step.stolen
              ? `An envoy of ${who(step.unit.owner)} stole ${discoveryDef(step.stolen).name} from you in ${name}.`
              : `An envoy of ${who(step.unit.owner)} was caught trying to steal a discovery in ${name}.`
            setNews((list) => [...list, { text, good: step.stolen === null }])
            if (step.stolen) playSound('bad')
          }
          play(index + 1)
          return
        }
        if (step.kind === 'bomb') {
          show(step.game)
          // Only the bombing of the player's own city is news.
          const { report: raid } = step
          if (holderOf(step.game, raid.city) === player) {
            const name = development.cities[development.cityAt[raid.city]]?.name ?? 'your city'
            const left = townAt(step.game, raid.city)?.citizens ?? 0
            const text = raid.won
              ? `${who(raid.unit.owner)} bombed ${name}: it has ${left} ${left === 1 ? 'citizen' : 'citizens'} left.`
              : `${who(raid.unit.owner)} tried to bomb ${name}, and its aircraft was shot down.`
            setNews((list) => [...list, { text, good: !raid.won }])
            if (raid.won) playSound('bad')
          }
          play(index + 1)
          return
        }
        const { report: result } = step
        // A fight between two rivals is theirs: the player sees what is left of it, and gets no report.
        if (result.attacker.owner !== player && result.defender.owner !== player) {
          show(step.game)
          play(index + 1)
          return
        }
        const hex = result.hex
        const left = unitsAt(step.game, hex)
        setMarching(result.attacker.id)
        playSound('clash')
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
            playSound((result.attacker.owner === player) === result.won ? 'won' : 'lost')
            setReports((list) => [...list, result])
            play(index + 1)
          },
        )
      }
      play(0)
    })
  }, [ground, game, development, view, over, talk, world, turnNews, cityNews, clearReport])

  /** Answer what a rival's ruler has said. */
  const handleAnswer = useCallback(
    (from: number, yes: boolean) => {
      if (fighting.current) return
      const next = answerTalk(game, from, yes)
      if (next === game) return
      setGame(next)
      const name = game.nations[from]?.name ?? 'The rival'
      const now = relationOf(next, game.player, from)
      const was = relationOf(game, game.player, from)
      if (now === Relation.Peace && was !== Relation.Peace) setNews((list) => [...list, { text: `You are at peace with ${name}.`, good: true }])
      else if (now === Relation.War && was === Relation.Peace) setNews((list) => [...list, { text: `You are at war with ${name}.`, good: false }])
    },
    [game],
  )

  const handleDeclareWar = useCallback(
    (nation: number) => {
      if (fighting.current || over || talk !== null) return
      const next = declareWar(game, game.player, nation)
      if (!next) return
      setGame(next)
      setNews((list) => [...list, { text: `You declared war on ${game.nations[nation]?.name ?? 'a rival'}.`, good: false }])
    },
    [game, over, talk],
  )

  /** Ask a nation for peace. Its ruler answers at once: the answer comes up as something it has said. */
  const handleAskPeace = useCallback(
    (nation: number) => {
      if (fighting.current || over || talk !== null) return
      const next = askPeace(ground, game, nation)
      if (!next) return
      setGame(next)
      setNationsOpen(false)
    },
    [ground, game, over, talk],
  )

  /** Start a new game: on the world named, with the nation, rivals and difficulty chosen. */
  const newGame = useCallback(
    (where: WorldChoice, choice: SetupChoice) => {
      fighting.current = false
      forgetAutosaves(where)
      writeSetup(choice)
      setSetup(choice)
      setGameNo((count) => count + 1)
      setLoaded(null)
      changeWorld(where)
    },
    [changeWorld],
  )

  /** Start a new game on this world. */
  const playAgain = useCallback(() => {
    fighting.current = false
    gameShown.current++
    forgetAutosaves(world)
    setGame(fresh)
    setSelected(-1)
    setUnitId(-1)
    setMarching(-1)
    clearReport()
    setEnemyMoving(false)
    setSavesOpen(false)
    if (view && home >= 0) view.reveal(home)
  }, [fresh, world, view, home, clearReport])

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

  // The city on the selected hex as the game knows it, if the player has seen it.
  const selectedTown =
    selected >= 0 && explored[selected] === 1 && development.cityAt[selected] >= 0 ? townAt(game, selected) : null
  const townMine = selectedTown !== null && ownsCity(game, game.player, selected)
  /** The window of the player's city is showing: nothing else answers the keyboard meanwhile. */
  const cityShown = cityOpen && townMine && talk === null
  const myCities = game.cities[game.player] ?? NO_HEXES
  /** Show the player's next or previous city in the window. */
  const stepCity = (by: number): void => {
    const at = myCities.indexOf(selected)
    if (at < 0 || myCities.length < 2) return
    setSelected(myCities[(at + by + myCities.length) % myCities.length])
    setUnitId(-1)
  }

  /** Turn the game's sounds on or off. Turning them on is heard. */
  const toggleSound = useCallback(() => {
    setSound((was) => {
      setSoundOn(!was)
      if (!was) playSound('select')
      return !was
    })
  }, [])

  // Keyboard: arrows or WASD move the map, G toggles the grid, N the names, M the sound, U opens the units,
  // Enter ends the turn.
  // While the units or the saved games are open the map's keys rest; those screens close themselves on Escape.
  useEffect(() => {
    if (!view || unitsOpen || savesOpen || cabinetOpen || nationsOpen || scienceOpen || governmentOpen || help !== null || cityShown || talk !== null) return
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
        case 'm':
        case 'M':
          toggleSound()
          break
        case 'h':
        case 'H':
        case '?':
          setHelp(FIRST_CHAPTER)
          break
        case 'u':
        case 'U':
          setUnitsOpen(true)
          break
        case 'c':
        case 'C':
          setCabinetOpen(true)
          break
        case 'r':
        case 'R':
          setNationsOpen(true)
          break
        case 'l':
        case 'L':
          setScienceOpen(true)
          break
        case 'v':
        case 'V':
          setGovernmentOpen(true)
          break
        case 'Enter':
          handleEndTurn()
          break
        case 'Escape':
          setSelected(-1)
          setUnitId(-1)
          setDialogOpen(false)
          clearReport()
          break
        default:
          return
      }
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, unitsOpen, savesOpen, cabinetOpen, nationsOpen, scienceOpen, governmentOpen, help, cityShown, talk, handleEndTurn, clearReport, toggleSound])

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
        money={game.treasury[game.player] ?? 0}
        net={budget.net}
        rates={ratesOf(game, game.player)}
        onRates={handleRates}
        government={chosenGovernment(game, game.player).name}
        mostRate={governmentOf(game, game.player).mostRate}
        freeUnits={governmentOf(game, game.player).freeUnits}
        revolution={revolutionOf(game, game.player) !== null}
        onOpenGovernment={() => setGovernmentOpen(true)}
        research={research.text}
        researchAlert={research.alert && !over}
        onOpenScience={() => setScienceOpen(true)}
        onOpenSaves={() => setSavesOpen(true)}
        names={names}
        onToggleNames={() => setNames((on) => !on)}
        hoverLabel={hoverLabel}
        grid={grid}
        onToggleGrid={() => setGrid((on) => !on)}
        onRandomWorld={() => changeWorld({ seed: randomSeed(), size: world.size })}
        onOpenWorldDialog={() => setDialogOpen(true)}
        onOpenUnits={() => setUnitsOpen(true)}
        onOpenHelp={() => setHelp(FIRST_CHAPTER)}
        onOpenCabinet={() => setCabinetOpen(true)}
        onOpenNations={() => setNationsOpen(true)}
        atWar={game.nations.some(
          (_, nation) => nation !== game.player && inPlay(game, nation) && relationOf(game, game.player, nation) === Relation.War,
        )}
        turn={game.turn}
        cities={game.cities[game.player].length}
        allCities={development.cities.length}
        onEndTurn={handleEndTurn}
        enemyMoving={enemyMoving}
        over={over || talk !== null}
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
          marksOver={unit !== null && isAircraft(unit)}
          targets={targets}
          explored={explored}
          focus={home}
          onTap={handleTap}
          onAltTap={handleAltTap}
          onHover={setHover}
          onReady={setView}
        />
        {view && <Minimap view={view} map={map} image={image} development={development} holders={holderColors} />}
        <BattleReportCard
          news={news}
          reports={reports}
          player={game.player}
          shelterOf={(report) =>
            development.improvements[report.hex] === Improvement.Fort ? 'fort' : 'city'
          }
          nations={nationNames}
          onClose={() => clearReport()}
        />
        {over && !enemyMoving && (
          <GameOverCard
            won={winner === game.player}
            winner={winner === null ? '' : (game.nations[winner]?.name ?? '')}
            how={
              winner !== null && wonAsSuperpower(game) && inPlay(game, game.player)
                ? 'superpower'
                : wonOnScore(game) && inPlay(game, game.player)
                  ? 'score'
                  : game.cities.some((held, nation) => nation !== winner && held.length === 0 && game.home[nation] >= 0)
                    ? 'city'
                    : 'army'
            }
            turns={wonOnScore(game) ? game.turn : game.turn + 1}
            scores={game.nations
              .map((nation, id) => ({ name: nation.name, score: scoreOf(game, id), you: id === game.player, id }))
              .filter((line) => inPlay(game, line.id))
              .sort((a, b) => b.score - a.score || a.id - b.id)}
            onPlayAgain={playAgain}
            onNewWorld={() => changeWorld({ seed: randomSeed(), size: world.size })}
          />
        )}
        <Inspector
          map={map}
          image={image}
          development={development}
          index={selected}
          known={selected < 0 || explored[selected] === 1}
          cityPanel={
            selectedTown && (
              <CityPanel
                ground={ground}
                game={game}
                town={selectedTown}
                holder={townMine ? 'You' : (game.nations[holders.get(selected)?.nation ?? -1]?.name ?? 'A rival')}
                mine={townMine}
                onOpen={() => setCityOpen(true)}
              />
            )
          }
          units={
            unitsHere.length > 0 && (
              <UnitCards
                game={game}
                units={unitsHere}
                selectedId={unit ? unit.id : -1}
                onSelect={setUnitId}
                wreckLabel={wreckLabel}
                onWreck={handleWreck}
                works={works}
                onWork={handleWork}
                foundBar={!over ? cityBar : null}
                onFound={handleFound}
                autoCity={autoCityName}
                onAuto={handleAutoSettlers}
                onDisband={handleDisband}
                onCommand={handleCommand}
                onRearm={handleRearm}
                errands={errands}
                onErrand={handleErrand}
                bombs={bombs}
                onBomb={handleBomb}
                locked={enemyMoving || over}
              />
            )
          }
          onClose={() => {
            setSelected(-1)
            setUnitId(-1)
          }}
        />
        {cityShown && selectedTown && (
          <CityDialog
            ground={ground}
            game={game}
            image={image}
            town={selectedTown}
            name={development.cities[development.cityAt[selected]]?.name ?? ''}
            capital={game.home[game.player] === selected}
            holder="You"
            mine
            locked={enemyMoving || over}
            units={unitsHere.filter((one) => one.owner === game.player)}
            onSelectUnit={(id) => {
              setUnitId(id)
              setCityOpen(false)
            }}
            onPrevious={myCities.length > 1 ? () => stepCity(-1) : undefined}
            onNext={myCities.length > 1 ? () => stepCity(1) : undefined}
            onClose={closeCity}
            onSetBuild={handleSetBuild}
            onBuy={handleBuy}
            onAuto={handleCityAuto}
            onToggleWork={handleToggleWork}
            onChangeTrade={handleChangeTrade}
          />
        )}
        {dialogOpen && (
          <NewGameDialog world={world} setup={setup} onCreate={newGame} onClose={() => setDialogOpen(false)} />
        )}
        {unitsOpen && <UnitGallery onClose={closeUnits} />}
        {cabinetOpen && (
          <CabinetDialog
            game={game}
            locked={enemyMoving || over}
            onHire={handleHire}
            onDismiss={handleDismiss}
            onClose={closeCabinet}
          />
        )}
        {scienceOpen && !cityShown && talk === null && (
          <ScienceDialog
            ground={ground}
            game={game}
            locked={enemyMoving || over}
            onResearch={handleResearch}
            onClose={closeScience}
          />
        )}
        {help !== null && <HelpDialog chapter={help} onClose={() => setHelp(null)} />}
        {governmentOpen && (
          <GovernmentDialog
            game={game}
            locked={enemyMoving || over}
            cityName={(hex) => development.cities[development.cityAt[hex]]?.name ?? 'a city'}
            onRevolution={handleRevolution}
            onClose={() => setGovernmentOpen(false)}
          />
        )}
        {nationsOpen && (
          <NationsDialog
            game={game}
            locked={enemyMoving || over || talk !== null}
            onDeclareWar={handleDeclareWar}
            onAskPeace={handleAskPeace}
            onClose={closeNations}
          />
        )}
        {talk && !enemyMoving && <TalkDialog game={game} talk={talk} onAnswer={handleAnswer} />}
        {savesOpen && (
          <SaveDialog
            world={world}
            game={game}
            onLoad={openSave}
            onRestart={playAgain}
            sound={sound}
            onToggleSound={toggleSound}
            onClose={() => setSavesOpen(false)}
          />
        )}
      </main>
    </div>
  )
}
