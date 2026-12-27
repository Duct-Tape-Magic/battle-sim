import { Building, buildingDef, partsOf } from '../data/buildings.ts'
import { wonderDef, WONDERS } from '../data/wonders.ts'
import { WATERWORKS_LIMIT } from '../data/economy.ts'
import { chosenGovernment, revolutionOf, startRevolution } from '../engine/city/government.ts'
import { wonderHolder } from '../engine/city/wonders.ts'
import { caravanWorth, errandsOf, runErrand } from '../engine/units/errands.ts'
import type { Errand } from '../engine/units/errands.ts'
import { GovernmentDialog } from './GovernmentDialog.tsx'
import type { ErrandLine } from './UnitCards.tsx'
import { governmentDef } from '../data/governments.ts'
import { soldierDef } from '../data/soldiers.ts'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { END_TURN, END_WARNINGS, REVOLT_TURNS } from '../data/economy.ts'
import type { Rates } from '../data/economy.ts'
import { discoveryDef } from '../data/discoveries.ts'
import { Improvement, improvementDef } from '../data/improvements.ts'
import { terrainDef } from '../data/terrain.ts'
import { askPeace, settleMeetings } from '../engine/ai/diplomacyAi.ts'
import { playOn } from '../engine/ai/skirmishAi.ts'
import { withFinalPower } from '../engine/game/power.ts'
import { askTrade } from '../engine/bots/diplomacy.ts'
import type { TurnStep } from '../engine/ai/skirmishAi.ts'
import { answerTalk, declareWar, meetingPlace } from '../engine/diplomacy/diplomacy.ts'
import { buy, changeTrade, disband, orderName, rearm, rehome, rehomeBar, sell, setAuto, setBuild, setRates, toggleWork } from '../engine/city/build.ts'
import type { Trade } from '../engine/city/build.ts'
import { allAutoBuilds, autoBuilds, setAutoBuilds } from '../engine/city/governor.ts'
import { setCityForest, setNationForest } from '../engine/units/forest.ts'
import type { ForestShare } from '../engine/units/forest.ts'
import { budgetOf, inDisorder, partsBuilt, ratesOf } from '../engine/city/city.ts'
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
  allAt,
  runsOut,
  unitsAt,
  winnerOf,
  wonAsSuperpower,
  wonOnScore,
} from '../engine/game/game.ts'
import type { BuildOrder, GameState, Ground } from '../engine/game/game.ts'
import { exploreCities, seesHex, seesUnit, sightingsOf, sightOf } from '../engine/game/sight.ts'
import type { Sightings } from '../engine/game/sight.ts'
import { startGame } from '../engine/game/start.ts'
import { emptyDevelopment, worldAfter } from '../engine/map/development.ts'
import type { Development, LandChange } from '../engine/map/development.ts'
import { buildNeighborTable, gridDistance } from '../engine/hex/grid.ts'
import { generateMap, mapSettings } from '../engine/map/generator.ts'
import type { GameMap } from '../engine/map/types.ts'
import { bringsOf, discoveryCost, openDiscoveries, scienceOf, setResearch } from '../engine/science/science.ts'
import { attackHex, targetsOf } from '../engine/units/battle.ts'
import { shellCity, shellTargets } from '../engine/units/shelling.ts'
import { basesFor, bombCity, bombTargets, getsHome } from '../engine/units/air.ts'
import { setFortified } from '../engine/units/fortify.ts'
import { destinations, moveUnit, reachOf } from '../engine/units/movement.ts'
import {
  autoCityFor,
  autoSettle,
  foundBar,
  foundCity,
  orderWork,
  setAutoSettlers,
  workPhrase,
  worksFor,
} from '../engine/units/settlers.ts'
import type { Work } from '../engine/units/settlers.ts'
import { drillOf, setDrill } from '../engine/units/training.ts'
import { board, getOff, getOffBar, planesToBoard, unitsToPickUp } from '../engine/units/airlift.ts'
import { buildTower, isSentinel, towerAt, towerBar } from '../engine/units/towers.ts'
import { cargoOf, isAircraft, isAloft, isCaravan, isSettlers, isShip, seatsOf, unitName, unitWeapon } from '../engine/units/unit.ts'
import { flightNews, fuelWords } from './battleText.ts'
import type { Build, Unit } from '../engine/units/unit.ts'
import { wreck, wreckTarget } from '../engine/units/wreck.ts'
import { buildMapImage, repaintMapImage } from '../render/mapImage.ts'
import type { MapImage } from '../render/mapImage.ts'
import { DOUBLE_TIME } from '../render/mapView.ts'
import type { MapLabel, MapUnit, MapView } from '../render/mapView.ts'
import { citySprite, fortSprite, garrisonSprite, hutSprite, towerSprite, unitSprite } from '../render/unitSprites.ts'
import { NewsCard } from './NewsCard.tsx'
import type { News } from './NewsCard.tsx'
import { CityDialog } from './CityDialog.tsx'
import { CityPanel, sizeOf } from './CityPanel.tsx'
import { GameOverCard } from './GameOverCard.tsx'
import { Inspector } from './Inspector.tsx'
import { MapCanvas } from './MapCanvas.tsx'
import { Minimap } from './Minimap.tsx'
import { NationsDialog } from './NationsDialog.tsx'
import { PowerDialog } from './PowerDialog.tsx'
import { NewGameDialog } from './NewGameDialog.tsx'
import { SaveDialog } from './SaveDialog.tsx'
import { disasterNews } from './disasterText.ts'
import { ScienceDialog } from './ScienceDialog.tsx'
import { readSetup, setupFor, writeSetup } from './setup.ts'
import type { SetupChoice } from './setup.ts'
import { TalkDialog } from './TalkDialog.tsx'
import { autosave, forgetAutosaves, latestAutosave, resume, saveOnLeaving, worldOf } from './saves.ts'
import { touchFirst } from './device.ts'
import { fightSound, moveSound, play as playSound, setSoundOn, soundOn, wake as wakeSound } from './sound.ts'
import { HelpDialog } from './HelpDialog.tsx'
import { FIRST_CHAPTER } from './manual.ts'
import { guideShown, markGuideShown } from './firstVisit.ts'
import { TopBar } from './TopBar.tsx'
import { TrainingDialog } from './TrainingDialog.tsx'
import { runTurn } from './turnWorker.ts'
import { UnitCards } from './UnitCards.tsx'
import { Encyclopedia } from './Encyclopedia.tsx'
import { randomSeed, readWorldFromUrl, writeWorldToUrl } from './world.ts'
import type { WorldChoice } from './world.ts'
import { actionOf, keyHint, keyName, readBindings, writeBindings } from './keys.ts'
import type { Bindings } from './keys.ts'
import { KeysDialog } from './KeysDialog.tsx'
import { drawnStacks, shipTaken, shownDefender, tapOrder } from './stacks.ts'
import { awaitsOrders, heldInCity, nextWaiting, waitingUnits } from './waiting.ts'
import { whyNot } from './whyNot.ts'

const NO_HEXES: readonly number[] = []
const NO_SIGHTINGS: Sightings = []
const NO_UNITS: readonly number[] = []
/** How long the view stays on a city of the player's that a rival has just taken, in milliseconds. */
const CITY_LOST_PAUSE = 1100
/**
 * The pace at which a rival's move is shown, in milliseconds: a tenth of a second for each (the user's number, 12 December
 * 2026), of which the unit walks its stretch for the first and stands where it stopped for the second.
 */
const RIVAL_WALK_TIME = 70
/** The moves of the rivals made on the map one straight after another before the page takes a breath. */
const STEPS_ON_END = 400
const RIVAL_STAND_TIME = 30
const NO_WORKS: readonly Work[] = []
const NO_PLANES: readonly Unit[] = []
const NO_CARGO: readonly { readonly unit: Unit; readonly bar: string }[] = []
const NO_IDS: ReadonlySet<number> = new Set()
/** The direction each movement key steps in: a place in the table of a hex's six neighbors. */
const STEPS: Readonly<Record<string, number>> = { 'move-e': 0, 'move-ne': 1, 'move-nw': 2, 'move-w': 3, 'move-sw': 4, 'move-se': 5 }
/** What each of the Settlers' keys builds. The road key builds a railroad where the road is laid. */
const WORK_KEYS: Readonly<Record<string, readonly Build[]>> = {
  road: ['road', 'rail'],
  farmland: [Improvement.Farmland],
  mine: [Improvement.Mine],
  lumber: [Improvement.LumberCamp],
  fort: [Improvement.Fort],
  clear: ['clear'],
  plant: ['plant'],
}
/** How far the map moves for one press of a key: hexes right and down. */
const PANS: Readonly<Record<string, readonly [number, number]>> = {
  'pan-left': [-2, 0],
  'pan-right': [2, 0],
  'pan-up': [0, -2],
  'pan-down': [0, 2],
}

/** The world to open with: the one in the page address, or the one of the last game played here, or a new one. */
/**
 * The units the city screen shows: the player's that stand in the city, and
 * those it built wherever they are. One aboard a support plane is listed
 * with the id of the plane that carries it.
 */
function cityUnits(units: readonly Unit[], player: number, city: number): { units: Unit[]; aboard: Map<number, number> } {
  const list: Unit[] = []
  const aboard = new Map<number, number>()
  for (const one of units) {
    if (one.owner !== player) continue
    if (one.hex === city || one.home === city) list.push(one)
    for (const carried of cargoOf(one)) {
      if (carried.home !== city) continue
      list.push(carried)
      aboard.set(carried.id, one.id)
    }
  }
  return { units: list, aboard }
}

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
  /** The game creation menu, when it is open: the world it offers, which the player may change there. */
  const [dialog, setDialog] = useState<WorldChoice | null>(null)
  const [unitsOpen, setUnitsOpen] = useState(false)
  const closeUnits = useCallback(() => setUnitsOpen(false), [])
  const [savesOpen, setSavesOpen] = useState(false)
  const [trainingOpen, setTrainingOpen] = useState(false)
  const closeTraining = useCallback(() => setTrainingOpen(false), [])
  const [nationsOpen, setNationsOpen] = useState(false)
  const closeNations = useCallback(() => setNationsOpen(false), [])
  const [powerOpen, setPowerOpen] = useState(false)
  const closePower = useCallback(() => setPowerOpen(false), [])
  const [scienceOpen, setScienceOpen] = useState(false)
  const [governmentOpen, setGovernmentOpen] = useState(false)
  // The manual, open at a chapter, or null. A new player is shown the guide to the first turns once.
  const [help, setHelp] = useState<string | null>(() => (guideShown() ? null : FIRST_CHAPTER))
  useEffect(() => {
    if (help !== null) markGuideShown()
  }, [help])
  const closeScience = useCallback(() => setScienceOpen(false), [])
  /** The keys the player has chosen, and the window that changes them. */
  const [bindings, setBindings] = useState<Bindings>(readBindings)
  const changeBindings = useCallback((next: Bindings) => {
    setBindings(next)
    writeBindings(next)
  }, [])
  const [keysOpen, setKeysOpen] = useState(false)
  const closeKeys = useCallback(() => setKeysOpen(false), [])
  /** Is there a keyboard? On a tablet or a phone, only once a key of one has been pressed: until then no key is named on the screen. */
  const [keyboard, setKeyboard] = useState(() => !touchFirst())
  useEffect(() => {
    if (keyboard) return
    const onKey = (e: KeyboardEvent): void => {
      // The keyboard on the screen comes up for a text field.
      if (!(e.target instanceof HTMLElement && /^(INPUT|TEXTAREA)$/.test(e.target.tagName))) setKeyboard(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [keyboard])
  // Safari allows sound only from a tap, and stops it when the player goes to another app: each tap sees that it is on.
  useEffect(() => {
    window.addEventListener('pointerup', wakeSound, true)
    return () => window.removeEventListener('pointerup', wakeSound, true)
  }, [])
  /** The key for an action, in brackets, for the words of a button: " (F)", or '' if it has none. */
  const keyOf = useCallback(
    (action: string): string => {
      const hint = keyboard ? keyHint(bindings, action) : ''
      return hint === '' ? '' : ` (${hint})`
    },
    [bindings, keyboard],
  )
  /** The units told "no orders this turn", and those told to wait, in the order they were told. */
  const [passed, setPassed] = useState<ReadonlySet<number>>(NO_IDS)
  const [later, setLater] = useState<readonly number[]>(NO_HEXES)
  /**
   * The game is to go to the next unit that waits for orders, once nothing is playing out on the map:
   * 1 if the selected unit has nothing left to do, 2 whether it has or not. 0 for no.
   */
  const [seek, setSeek] = useState<0 | 1 | 2>(1)
  /** The window of the player's city on the selected hex is open. */
  const [cityOpen, setCityOpen] = useState(false)
  /** The player's cities that had nothing to build as the turn began: the game shows the screen of each, once. */
  const [idleCities, setIdleCities] = useState<readonly number[]>(NO_HEXES)
  const closeCity = useCallback(() => setCityOpen(false), [])
  /** What the player chose for a new game: the nation, the rivals, how hard. */
  const [setup, setSetup] = useState<SetupChoice>(readSetup)
  /** Counts the new games asked for, so that asking again for the same game on the same world starts it afresh. */
  const [gameNo, setGameNo] = useState(0)
  /** A saved game the player asked for: it opens in place of a new game on its world. */
  const [loaded, setLoaded] = useState<{ world: WorldChoice; game: GameState } | null>(null)

  // The world is rebuilt only when the seed or size changes. Every game starts on it with nothing built.
  const bare = useMemo(() => generateMap(mapSettings(world.seed, world.size)), [world])
  const planned = useMemo(() => emptyDevelopment(bare), [bare])
  const neighbors = useMemo(() => buildNeighborTable(bare), [bare])
  // A new game: the player's nation and its rivals on this world.
  const fresh = useMemo(() => {
    const start: Ground = { map: bare, development: planned, neighbors }
    return startGame(start, setupFor(setup, start))
    // `gameNo` is here so that asking for a new game makes one, even the same game on the same world.
  }, [bare, planned, neighbors, setup, gameNo])
  // The game to open with: the saved game the player asked for, or the game last played on this world, or a new one.
  const opening = useMemo(() => {
    const hexes = bare.width * bare.height
    // A game saved before cities could see: the player's cities look about them as it opens.
    const looked = (one: GameState): GameState => exploreCities({ map: bare, development: planned, neighbors }, one, one.player)
    if (loaded && loaded.world.seed === world.seed && loaded.world.size === world.size) {
      if (loaded.game.explored.every((seen) => seen.length === hexes)) return looked(loaded.game)
    }
    const kept = resume(world, hexes)
    return kept ? looked(kept) : fresh
  }, [bare, planned, neighbors, world, fresh, loaded])
  const [played, setGame] = useState(opening)
  // The game that was opened last. When another is opened (a new world, a loaded save) this pass already works on
  // it: the game in play until now may belong to another world, with units on hexes this one does not have.
  const [gameOpening, setGameOpening] = useState(opening)
  const game = gameOpening !== opening ? opening : played
  // The land now, and what stands on it: the world as the game found it, with everything the game has done to it.
  // Each new change is carried out on the land as it stood, so a long game does not start over from nothing every
  // time. The map is the world's own until Settlers clear, drain or plant a hex of it.
  const changes = game.changes
  const landCache = useRef<{ base: Development; changes: readonly LandChange[]; map: GameMap; land: Development } | null>(null)
  const lived = useMemo(() => {
    const cached = landCache.current
    const grown =
      cached !== null &&
      cached.base === planned &&
      cached.changes.length <= changes.length &&
      cached.changes.every((change, k) => change === changes[k])
    const result = grown
      ? worldAfter(cached.map, cached.land, neighbors, changes.slice(cached.changes.length))
      : worldAfter(bare, planned, neighbors, changes)
    landCache.current = { base: planned, changes, map: result.map, land: result.development }
    return result
  }, [bare, planned, neighbors, changes])
  const map = lived.map
  const land = lived.development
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
  const painted = useRef<{ bare: GameMap; development: Development; image: MapImage } | null>(null)
  const image = useMemo(() => {
    const last = painted.current
    const next =
      last !== null && last.bare === bare
        ? repaintMapImage(last.image, last.development, development, map)
        : buildMapImage(map, development)
    painted.current = { bare, development, image: next }
    return next
  }, [bare, map, development])
  const ground = useMemo<Ground>(() => ({ map, development, neighbors }), [map, development, neighbors])
  /** The selected unit, or -1. It always stands on the selected hex. */
  const [unitId, setUnitId] = useState(-1)
  /** The unit now marching or fighting, which the map draws by itself until it is done. */
  const [marching, setMarching] = useState(-1)
  /** What has happened since the news was last cleared: cities changing hands, what the turn brought. Fights are not written up: they are seen on the map. */
  const [news, setNews] = useState<readonly News[]>([])
  const clearReport = useCallback(() => {
    setNews([])
  }, [])
  /** The enemy's turn is playing out on the map. */
  const [enemyMoving, setEnemyMoving] = useState(false)
  /** A fight or the enemy's turn is playing out on the map: nothing may be ordered until it is over. */
  const fighting = useRef(false)
  /** The player has asked for the rest of the rivals' moves of this turn to be skipped: nothing more of them is shown. */
  const skipping = useRef(false)
  /** Counts the games shown: a rivals' turn worked out for a game that has since been replaced is dropped. */
  const gameShown = useRef(0)
  /**
   * The rivals' units the player knows of (decision 182): a unit once seen stays on the map where it stands until
   * it moves. Kept beside the game it was worked out for, and moved on with every state of the game that is shown.
   */
  const seen = useRef<{ game: GameState | null; list: Sightings }>({ game: null, list: opening.sightings ?? NO_SIGHTINGS })
  /** A nation the player has just met, whose ruler is about to speak: the view goes to where they met. */
  const greeting = useRef<Set<number>>(new Set())
  const met = useRef<readonly boolean[] | null>(null)
  /** How many of the game's opened huts the player has been told of: what is in the next one of theirs is news. */
  const hutsTold = useRef(opening.opened?.length ?? 0)
  if (gameOpening !== opening) {
    gameShown.current++
    hutsTold.current = opening.opened?.length ?? 0
    seen.current = { game: null, list: opening.sightings ?? NO_SIGHTINGS }
    met.current = null
    greeting.current = new Set()
    setGameOpening(opening)
    setGame(opening)
    setCityOpen(false)
    setIdleCities(NO_HEXES)
    setScienceOpen(false)
    setUnitId(-1)
    setMarching(-1)
    clearReport()
    setEnemyMoving(false)
    fighting.current = false
    setPassed(NO_IDS)
    setLater(NO_HEXES)
    setSeek(1)
  }
  const winner = winnerOf(game)
  /** The game is over for the player: somebody has won, or the player's last city has fallen. */
  const over = winner !== null || !inPlay(game, game.player)
  // The end of the game is heard once, when it comes.
  useEffect(() => {
    if (over) playSound(winner === game.player ? 'victory' : 'defeat')
    // The city screen covers the map: it closes, so that the end of the game is seen.
    if (over) setCityOpen(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over])
  /** What a rival has said and waits to have answered. Nothing else can be done until it is. */
  const talk = over ? null : (game.talks[0] ?? null)

  // Fog of war: the land the player has seen, and what the player's units see now.
  const explored = game.explored[game.player]
  const sight = useMemo(() => sightOf(ground, game, game.player), [ground, game])
  // What the player knows of the rivals' units, brought up to this state of the game if it has not been already.
  if (seen.current.game !== game) seen.current = { game, list: sightingsOf(ground, game, game.player, seen.current.list) }
  const sightings = seen.current.list
  /** Does the player know this unit is where it is? Its own, the ones in sight, and the ones seen that have not moved. */
  const knows = useMemo(() => {
    const where = new Map<number, number>()
    for (const [id, hex] of sightings) where.set(id, hex)
    return (one: Unit): boolean => seesUnit(ground, sight, one) || where.get(one.id) === one.hex
  }, [ground, sight, sightings])
  // The game as a save keeps it: with what the player knows of the rivals' units.
  const kept = useMemo(() => ({ ...game, sightings }), [game, sightings])
  // A tablet or a phone may close the game while another app is in front: the turn is saved as the player leaves it,
  // or as it was before the rivals began to move.
  const settled = useRef<{ world: WorldChoice; game: GameState } | null>(null)
  useEffect(() => {
    if (over) settled.current = null
    else if (!enemyMoving) settled.current = { world, game: kept }
  }, [world, kept, enemyMoving, over])
  useEffect(() => {
    if (!touchFirst()) return
    let last: GameState | null = null
    const onLeave = (): void => {
      const now = settled.current
      if (document.visibilityState !== 'hidden' || !now || now.game === last) return
      last = now.game
      saveOnLeaving(now.world, now.game)
    }
    document.addEventListener('visibilitychange', onLeave)
    return () => document.removeEventListener('visibilitychange', onLeave)
  }, [])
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
    (taken: readonly number[], razed: readonly number[], by: number, before: GameState): News[] =>
      // A rival taking a city the player has never seen is no news: the player does not know the place.
      [...taken, ...razed]
        .filter((hex) => by === game.player || before.explored[game.player][hex] === 1)
        .map((hex) => {
          const name = development.cities[development.cityAt[hex]]?.name ?? 'a city'
          const from = holderOf(before, hex)
          const who = (nation: number): string => game.nations[nation]?.name ?? 'A rival'
          // Taking a city kills one of its citizens, and a city of one citizen is destroyed.
          const cost = razed.includes(hex) ? ' It had 1 citizen, and is destroyed.' : ' One of its citizens was killed.'
          if (by === game.player) return { text: `You took ${name} from ${who(from)}.${cost}`, good: true }
          if (from === game.player) return { text: `${who(by)} took ${name} from you.${cost}`, good: false }
          return { text: `${who(by)} took ${name} from ${who(from)}.${cost}`, good: false }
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
            }))
        : [],
    [development, names, explored],
  )
  // The cities in disorder that the player can see: a riot plays over each. A city whose citizens place themselves never
  // is, so of the rivals' cities only one that does not is looked at.
  const riots = useMemo(
    () =>
      game.towns
        .filter((town) => explored[town.hex] === 1 && (!town.auto || ownsCity(game, game.player, town.hex)) && inDisorder(ground, game, town))
        .map((town) => town.hex),
    [ground, game, explored],
  )
  const home = useMemo(() => opening.units.find((unit) => unit.owner === opening.player)?.hex ?? -1, [opening])

  const unit = useMemo(() => {
    const found = unitId >= 0 ? unitById(game, unitId) : null
    // A unit fortified in a city of yours is inside it: it is woken from the city's screen, and not selected here.
    return found && found.hex === selected && found.owner === game.player && !heldInCity(game, found) ? found : null
  }, [game, unitId, selected])
  const reach = useMemo(
    () => (unit && !over ? reachOf(ground, game, unit, { explored, sight }) : null),
    [ground, game, unit, over, explored, sight],
  )
  // An aircraft's marks are the hexes it can fly to and still be back at a base in the turns it has. It may fly
  // further, and be lost. The bases it can land at this turn are ringed.
  const marks = useMemo(() => {
    if (!reach) return NO_HEXES
    const stops = destinations(reach)
    return unit && isAircraft(unit) ? stops.filter((hex) => getsHome(ground, game, unit, hex, reach.left[hex])) : stops
  }, [ground, game, unit, reach])
  const bases = useMemo(
    () => (unit && reach && isAircraft(unit) ? basesFor(ground, game, unit, undefined, reach) : NO_HEXES),
    [ground, game, unit, reach],
  )
  const targets = useMemo(
    () => (unit && !over ? [...targetsOf(ground, game, unit), ...shellTargets(ground, game, unit)] : NO_HEXES),
    [ground, game, unit, over],
  )
  // What the selected unit would wreck where it stands, in words for its button, or '' for nothing.
  const wreckLabel = useMemo(() => {
    const what = unit && !over ? wreckTarget(ground, unit, game) : null
    if (!unit || what === null) return ''
    if (what === 'improvement') return `Wreck the ${improvementDef(development.improvements[unit.hex]).name.toLowerCase()}`
    if (what === 'railroad') return 'Wreck the railroad'
    return 'Wreck the road'
  }, [ground, development, unit, over])
  // Only the units the player knows of are shown, on the map and in the panel.
  const unitsHere = useMemo(() => (selected >= 0 ? allAt(game, selected).filter(knows) : []), [game, selected, knows])

  // Every city the player has found fills its hex with shades of its holder's colour, with the number of its citizens
  // and as much wall round it as its Fortress has parts.
  const cityBoxes = useMemo<readonly MapUnit[]>(
    () =>
      game.towns
        .filter((town) => explored[town.hex] === 1)
        .map((town) => ({
          hex: town.hex,
          picture: citySprite(town.citizens, holders.get(town.hex)?.color ?? null, partsBuilt(town, Building.Fortress)),
        })),
    [game.towns, explored, holders],
  )
  // The watchtowers on the land the player has explored, each in the colour of whoever holds it.
  const towerBoxes = useMemo<readonly MapUnit[]>(
    () => (game.towers ?? []).filter((tower) => explored[tower.hex] === 1 && development.cityAt[tower.hex] < 0).map((tower) => ({ hex: tower.hex, picture: towerSprite(game.nations[tower.owner]?.color ?? 0) })),
    [game.towers, game.nations, explored, development],
  )
  // The forts on the land the player has explored. A unit in one is drawn over the keep, and the wall shows round it.
  const fortBoxes = useMemo<readonly MapUnit[]>(() => {
    const boxes: MapUnit[] = []
    development.improvements.forEach((improvement, hex) => {
      if (improvement === Improvement.Fort && explored[hex] === 1 && development.cityAt[hex] < 0) boxes.push({ hex, picture: fortSprite() })
    })
    return boxes
  }, [explored, development])
  // The huts nobody has opened, on the land the player has explored.
  const hutBoxes = useMemo<readonly MapUnit[]>(
    () => (game.huts ?? []).filter((hex) => explored[hex] === 1).map((hex) => ({ hex, picture: hutSprite() })),
    [game.huts, explored],
  )
  // One picture per occupied hex: the selected unit if it stands there, or else the first that is not fortified.
  // A fortified unit is greyed. Units fortified in a city are inside it: the city shows, with a mark for each.
  // The units come after the cities: a unit drawn on a city covers it.
  const mapUnits = useMemo<readonly MapUnit[]>(() => {
    const drawn = game.units.filter((one) => one.id !== marching && knows(one))
    return [
      ...hutBoxes,
      ...fortBoxes,
      ...towerBoxes,
      ...cityBoxes,
      ...drawnStacks(ground, drawn, unitId).map(({ hex, top, count, faded, aloft }) => ({
        hex,
        picture: top ? unitSprite(top.soldier, top.weapon, game.nations[top.owner].color, count, faded) : garrisonSprite(count),
        raised: aloft,
      })),
    ]
  }, [ground, game, knows, unitId, marching, cityBoxes, hutBoxes, fortBoxes, towerBoxes])
  /** How many of the player's units still wait for orders this turn. */
  const waiting = useMemo(() => (over ? 0 : waitingUnits(game, passed).length), [game, passed, over])

  const changeWorld = useCallback((next: WorldChoice) => {
    setWorld((current) =>
      current.seed === next.seed && current.size === next.size ? current : next,
    )
    setSelected(-1)
    setUnitId(-1)
    setHover(-1)
    setCityOpen(false)
    setDialog(null)
    setSavesOpen(false)
    setTrainingOpen(false)
    setNationsOpen(false)
    setPowerOpen(false)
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
      const move = moveUnit(ground, game, unit.id, index)
      if (!move) return false
      // An enemy nobody had seen barred the very first step: the unit stays, and the click is spent.
      if (move.path.length < 2) return true
      // Taking a city has its own sound; any other move sounds as the unit travels.
      playSound(move.captured.length + move.razed.length > 0 ? 'taken' : moveSound(unitWeapon(unit)))
      // Coming up beside a nation the player had not met, the player meets it: its ruler speaks at once.
      setGame(settleMeetings(ground, move.game))
      clearReport()
      setNews(
        isAircraft(unit)
          ? flightNews(ground, move.game, unit, move.refuel)
          : [
              ...cityNews(move.captured, move.razed, unit.owner, game),
              // A vehicle that came in with no attacks left was refilled on the spot.
              ...(move.refuel > 0 ? [{ text: `Your ${unitName(unit)} was refilled for ${move.refuel} money.`, good: true }] : []),
            ],
      )
      // It may have stopped short of where it was sent, on meeting an enemy it had not seen.
      setSelected(move.path[move.path.length - 1])
      // Once it has arrived with nothing left to do, the game goes to the next unit that waits.
      setSeek(1)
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

  /** Fire on a city with nobody in it from the selected ship. Says whether it was allowed to. */
  const shell = useCallback(
    (index: number): boolean => {
      if (!unit || over) return false
      const shelling = shellCity(ground, game, unit.id, index)
      if (!shelling) return false
      const before = game
      const { won } = shelling.report
      const finish = (): void => {
        fighting.current = false
        setGame((current) => (current === before ? shelling.game : current))
        setMarching((current) => (current === unit.id ? -1 : current))
        setSeek(1)
        const name = development.cities[development.cityAt[index]]?.name ?? 'the city'
        const left = townAt(shelling.game, index)?.citizens ?? 0
        const ship = unitWeapon(unit)?.name.toLowerCase() ?? 'ship'
        setNews([
          won
            ? { text: `Your ${ship} fired on ${name}: nobody is in it, and it has ${left} ${left === 1 ? 'citizen' : 'citizens'} left.`, good: true }
            : { text: `Your ${ship} fired on ${name}: nobody is in it, and its last citizen was spared.`, good: false },
        ])
      }
      clearReport()
      playSound(fightSound(unitWeapon(unit)))
      const drawn = (one: GameState): HTMLCanvasElement => {
        const town = townAt(one, index)
        return citySprite(town?.citizens ?? 1, holders.get(index)?.color ?? null, town ? partsBuilt(town, Building.Fortress) : 0)
      }
      if (!view) {
        finish()
        return true
      }
      fighting.current = true
      setMarching(unit.id)
      view.playClash(unitSprite(unit.soldier, unit.weapon, game.nations[unit.owner].color, 1), drawn(game), drawn(shelling.game), unit.hex, index, true, finish, false, gridDistance(ground.map, unit.hex, index))
      return true
    },
    [ground, game, unit, view, over, development, holders, clearReport],
  )

  /**
   * Attack a hex with the selected unit. Says whether it was allowed to. The fight is decided at once,
   * played out on the map, and only then shown in the units. Nothing is written of it.
   */
  const fight = useCallback(
    (index: number): boolean => {
      if (!unit || over) return false
      const battle = attackHex(ground, game, unit.id, index)
      if (!battle) return shell(index)
      const before = game
      const { report: result } = battle
      /** The attacker is gone. An aircraft that a ground unit or a ship beats is not: it flies back. */
      const fell = result.destroyed.some((one) => one.id === unit.id)
      const spared = !result.won && !fell
      const finish = (): void => {
        fighting.current = false
        playSound(result.won ? 'won' : fell ? 'killed' : 'lost')
        setGame((current) => (current === before ? battle.game : current))
        setMarching((current) => (current === unit.id ? -1 : current))
        setSeek(1)
        // Of an aircraft, or a vehicle that counts its attacks, there is something to tell: that nothing came of the attack, and what its fuel cost.
        const fuel = fell ? '' : fuelWords(unit, result.refuel).trim()
        if (spared) {
          setNews([{ text: `Your ${unitName(unit)} was driven off by ${unitName(result.defender)}: nothing was lost on either side.${fuel === '' ? '' : ` ${fuel}`}`, good: false }])
        } else if (fuel !== '') setNews([{ text: `Your ${unitName(unit)}: ${fuel.charAt(0).toLowerCase()}${fuel.slice(1)}`, good: result.refuel > 0 }])
        if (!fell) return
        // What shot an aircraft down is told: in a city full of tanks it may be the one gun, or an aircraft at its base there.
        if (isAircraft(unit)) setNews([{ text: `Your ${unitWeapon(unit)?.name.toLowerCase() ?? 'aircraft'} was shot down by an enemy ${unitWeapon(result.defender)?.name.toLowerCase() ?? 'gun'}.`, good: false }])
        // The selected unit is gone: the next of its stack takes over, or nothing is selected.
        const rest = allAt(battle.game, unit.hex).filter((one) => one.owner === unit.owner)
        const next = rest.find((one) => one.movesLeft > 0) ?? rest[0]
        setUnitId(next ? next.id : -1)
        if (!next) setSelected(-1)
      }
      clearReport()
      playSound(fightSound(unitWeapon(unit)))
      if (!view) {
        finish()
        return true
      }
      const picture = (one: Unit, count = 1): HTMLCanvasElement =>
        unitSprite(one.soldier, one.weapon, game.nations[one.owner].color, count)
      const met = shownDefender(result)
      const left = unitsAt(battle.game, index)
      fighting.current = true
      setMarching(unit.id)
      view.playClash(
        picture(unit),
        picture(met.unit, met.count),
        left.length > 0 ? picture(left[0], left.length) : null,
        unit.hex,
        index,
        result.won,
        finish,
        spared,
        // A destroyer fires from where it lies: the further the hex, the smaller the part of the way its picture runs.
        gridDistance(ground.map, unit.hex, index),
      )
      return true
    },
    [ground, game, unit, view, over, shell],
  )

  /** Tell the player why the selected unit may neither attack a hex nor go there, if there is a reason worth telling. Says whether it did. */
  const refused = useCallback(
    (index: number): boolean => {
      if (!unit || over || unit.owner !== game.player) return false
      const why = whyNot(ground, game, unit, index, knows)
      if (!why) return false
      clearReport()
      setNews([{ text: why, good: false }])
      return true
    },
    [ground, game, unit, over, clearReport, knows],
  )

  /** Wreck what the selected unit stands on. */
  const handleWreck = useCallback(() => {
    if (!unit || over || fighting.current) return
    const next = wreck(ground, game, unit.id)
    if (!next) return
    setGame(next)
    clearReport()
    setSeek(1)
  }, [ground, game, unit, over])

  /** May the player give an order now? Not while a fight or the enemy's turn plays out, nor once the game is over. */
  const free = (): boolean => !fighting.current && !over && talk === null

  // What the selected Settlers could build where they stand, and whether they could found a city there.
  const works = useMemo(
    () => (unit && !over && isSettlers(unit) && unit.movesLeft > 0 ? worksFor(ground, game, unit) : NO_WORKS),
    [ground, game, unit, over],
  )
  const cityBar = useMemo(() => (unit && isSettlers(unit) ? foundBar(ground, unit) : null), [ground, unit])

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
      if (!next) return
      setGame(next)
      setSeek(1)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ground, game, unit, over],
  )

  // Why the selected Sentinel cannot build a watchtower here, '' if it can, or null for any other unit.
  const lookoutBar = useMemo(() => (unit && isSentinel(unit) ? towerBar(ground, game, unit) : null), [ground, game, unit])
  const handleTower = useCallback(() => {
    if (!unit || !free()) return
    const next = buildTower(ground, game, unit.id)
    if (!next) return
    setGame(next)
    setUnitId(-1)
    playSound('build')
    setSeek(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ground, game, unit, over])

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
    // The new city's screen opens: unless this city has won the game. When it closes, the next unit that waits is gone to.
    if (winnerOf(founded.game) === null) setCityOpen(true)
    setSeek(1)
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
      if (auto) setSeek(1)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ground, game, unit, over],
  )

  /** What the selected caravan could do where it stands. */
  const errands = useMemo((): ErrandLine[] => {
    if (!unit || over || unit.owner !== game.player || !isCaravan(unit)) return []
    const named = (hex: number): string => development.cities[development.cityAt[hex]]?.name ?? 'the city'
    return errandsOf(ground, game, unit).map((one) => {
      const town = townAt(game, one.city)
      const label =
        one.errand === 'help'
          ? `Help build ${town?.build?.kind === 'wonder' ? wonderDef(town.build.wonder).name : 'a wonder'} in ${named(one.city)}`
          : `Open a trade route to ${named(one.city)}`
      return { errand: one.errand, city: one.city, label, bar: one.bar }
    })
  }, [ground, game, unit, over, development])

  const handleErrand = useCallback(
    (errand: Errand, city: number) => {
      if (!unit || !free()) return
      const done = runErrand(ground, game, unit.id, errand, city)
      if (!done) return
      const named = (hex: number): string => development.cities[development.cityAt[hex]]?.name ?? 'the city'
      const town = townAt(game, city)
      const text =
        errand === 'help'
          ? `Your caravan added ${caravanWorth(game, game.player)} Production to ${town?.build?.kind === 'wonder' ? wonderDef(town.build.wonder).name : 'the wonder'}.`
          : `A trade route joins ${named(unit.home)} and ${named(city)}: each gets more Trade every turn.`
      setGame(done)
      setUnitId(-1)
      clearReport()
      setSeek(1)
      setNews([{ text, good: true }])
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
      const shotDown = report.destroyed.some((one) => one.id === unit.id)
      const text =
        (!report.won
          ? shotDown
            ? `Your ${unitName(unit)} was shot down over ${name} by ${by}${chance}.`
            : `Your ${unitName(unit)} was driven off from ${name} by ${by}${chance}. Nothing was lost on either side.`
          : report.razed
            ? `Your ${unitName(unit)} bombed ${name}${chance}: its last citizen is gone, and the city with them.`
            : `Your ${unitName(unit)} bombed ${name}${chance}: it has ${left} ${left === 1 ? 'citizen' : 'citizens'} left.`) +
        (shotDown ? '' : fuelWords(unit, report.refuel))
      setGame(bombing.game)
      clearReport()
      setSeek(1)
      setNews([{ text, good: report.won }])
      // The bomb falls and bursts; then how it went.
      playSound('bomb')
      window.setTimeout(() => playSound(report.won ? 'won' : shotDown ? 'killed' : 'lost'), 760)
      if (shotDown) {
        const rest = allAt(bombing.game, unit.hex).filter((one) => one.owner === unit.owner)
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

  const homeName = unit && unit.home >= 0 ? (ground.development.cities[ground.development.cityAt[unit.home]]?.name ?? '') : ''

  /** Make the city the selected unit stands in its home: it pays for the unit from now on. */
  const handleRehome = useCallback(() => {
    if (!unit || !free()) return
    const next = rehome(game, unit.id)
    if (next) setGame(next)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, unit, over])

  const handleDisband = useCallback(() => {
    if (!unit || !free()) return
    setGame(disband(game, game.player, unit.id))
    setUnitId(-1)
    setSeek(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, unit, over])

  /** Fortify the selected unit, or wake it. Fortified, it is not gone to for orders again until it is woken. */
  const handleFortify = useCallback(() => {
    if (!unit || !free()) return
    const next = setFortified(game, unit.id, !unit.fortified)
    if (next === game) return
    setGame(next)
    if (!unit.fortified) setSeek(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, unit, over])

  /** The support planes the selected unit could go aboard where it stands. */
  const planes = useMemo(() => (unit && !over ? planesToBoard(game, unit) : NO_PLANES), [game, unit, over])

  /** The units aboard the selected support plane, each with why it cannot get off here, or ''. */
  const cargo = useMemo(
    () => (unit ? cargoOf(unit).map((one) => ({ unit: one, bar: getOffBar(ground, game, unit.id, one.id) })) : NO_CARGO),
    [ground, game, unit],
  )

  /** The land units the selected support plane could pick up where it is. Not those fortified inside a city: they are woken there first. */
  const under = useMemo(
    () => (unit && !over && seatsOf(unit) > 0 ? unitsToPickUp(game, unit).filter((one) => !heldInCity(game, one)) : NO_PLANES),
    [game, unit, over],
  )

  /** Take a unit under the selected support plane aboard it. */
  const handlePickUp = useCallback(
    (unitId: number) => {
      if (!unit || !free()) return
      const next = board(game, unitId, unit.id)
      if (next) setGame(next)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, unit, over],
  )

  /** Put the selected unit aboard a support plane where it stands: the plane is selected in its place. */
  const handleBoard = useCallback(
    (planeId: number) => {
      if (!unit || !free()) return
      const next = board(game, unit.id, planeId)
      if (!next) return
      setGame(next)
      setUnitId(planeId)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, unit, over],
  )

  /** Set a unit down from the selected support plane onto the land it is over. */
  const handleGetOff = useCallback(
    (unitId: number) => {
      if (!unit || !free()) return
      const next = getOff(ground, game, unit.id, unitId)
      if (next) setGame(next)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ground, game, unit, over],
  )

  /** The selected unit gets no orders this turn: the game goes on to the next that waits. */
  const handleSkip = useCallback(() => {
    if (!unit || !free()) return
    setPassed((ids) => new Set(ids).add(unit.id))
    setSeek(1)
    // `talk`: a ruler answered leaves the unit as it was, and `free` must be asked anew.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unit, over, talk])

  /** Go to the next unit that waits for orders. The selected one, if it waits too, is come back to after the others. */
  const handleWait = useCallback(() => {
    if (!free()) return
    if (unit) setLater((ids) => [...ids.filter((id) => id !== unit.id), unit.id])
    setSeek(2)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unit, over, talk])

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
  const handleSell = useCallback(
    (building: number) => {
      if (!free()) return
      const next = sell(game, game.player, selected, building)
      if (next) {
        setGame(next)
        playSound('build')
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, selected, over],
  )
  const handleAutoBuilds = useCallback(
    (on: boolean) => {
      if (free()) setGame(setAutoBuilds(ground, game, game.player, selected, on))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ground, game, selected, over],
  )
  const handleForest = useCallback(
    (share: ForestShare | 'nation') => {
      if (free()) setGame(setCityForest(game, game.player, selected, share))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, selected, over],
  )
  const handleNationForest = useCallback(
    (share: ForestShare) => {
      if (free()) setGame(setNationForest(game, share))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, over],
  )
  const handleAllAutoBuilds = useCallback(
    (on: boolean) => {
      if (free()) setGame(allAutoBuilds(ground, game, game.player, on))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ground, game, over],
  )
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

  // The training switch, and the selected unit's weapon.
  const handleTrain = useCallback(
    (soldier: number) => {
      if (free()) setGame(setDrill(game, game.player, soldier))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, over],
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
    (events: readonly TurnEvent[], built: Development, who: (nation: number) => string): News[] => {
      const named = (hex: number): string => built.cities[built.cityAt[hex]]?.name ?? 'A city'
      return events.flatMap((event): News[] => [wordsOf(event)].filter((one): one is News => one !== null))
      /** One event in words, or null for one that is shown and not told. */
      function wordsOf(event: TurnEvent): News | null {
        switch (event.kind) {
          case 'unpaid':
            return { text: `${named(event.hex)} had too little Production to pay for the units it built: your ${unitName(event.unit)} is disbanded.`, good: false }
          case 'hungry':
            return { text: `${named(event.hex)} had no Food left for its Settlers: they are lost.`, good: false }
          case 'homeless': {
            const home = built.cities[built.cityAt[event.hex]]?.name
            return { text: `Your ${unitName(event.unit)} is lost: ${home ? `${home}, the city that built it, is no longer yours` : 'the city that built it is gone'}.`, good: false }
          }
          case 'ruined':
            return {
              text: `There was no money for upkeep: the ${buildingDef(event.building).name} in ${named(event.hex)} has fallen into ruin.`,
              good: false,
            }
          case 'disaster':
            return disasterNews(event, named(event.hex))
          case 'starved':
            return { text: `${named(event.hex)} is starving and is down to ${event.citizens} citizens.`, good: false }
          case 'grew':
            return { text: `${named(event.hex)} grew to ${event.citizens} citizens.`, good: true }
          case 'celebrated':
            return { text: `${named(event.hex)} celebrates We Love the President's Day and grew to ${event.citizens} citizens.`, good: true }
          case 'disorder':
            return event.on
              ? { text: `${named(event.hex)} is in disorder: it makes no Production and no Trade.`, good: false }
              : { text: `Order is back in ${named(event.hex)}.`, good: true }
          case 'riots': {
            const turns = event.turns === 1 ? '1 turn' : `${event.turns} turns`
            return {
              text:
                event.turns < REVOLT_TURNS
                  ? `${named(event.hex)} has been in disorder for ${turns}. After ${REVOLT_TURNS} in a row it goes over to a nation you are at war with.`
                  : `${named(event.hex)} has been in disorder for ${turns}. It goes over to a nation the moment you are at war with one.`,
              good: false,
            }
          }
          case 'revolt': {
            const units = event.units === 0 ? '' : event.units === 1 ? ', and 1 unit of yours went with it' : `, and ${event.units} units of yours went with it`
            return { text: `${named(event.hex)} has revolted after ${REVOLT_TURNS} turns of disorder and joined ${who(event.to)}${units}.`, good: false }
          }
          case 'completed':
            return event.order.kind === 'building'
              ? {
                  text:
                    partsOf(event.order.building) > 1
                      ? `${named(event.hex)} has built a part of its ${orderName(event.order)}.`
                      : `${named(event.hex)} has built a ${orderName(event.order)}.`,
                  good: true,
                }
              : event.order.kind === 'wonder'
                ? { text: `${named(event.hex)} has built ${orderName(event.order)}, a wonder of the world.`, good: true }
                : { text: `${named(event.hex)} has built ${orderName(event.order)}.`, good: true }
          case 'government':
            return { text: `The revolution is over. Your nation is now a ${governmentDef(event.government).name.toLowerCase()}.`, good: true }
          case 'waiting':
            // Not told: the game takes the player to the city's screen instead.
            return null
          case 'asks': {
            const building = buildingDef(event.building).name
            const why =
              event.why === 'grow'
                ? `it cannot grow past ${WATERWORKS_LIMIT} citizens without one`
                : event.why === 'unrest'
                  ? 'its citizens are restless'
                  : 'corruption is taking its Production and Trade'
            return { text: `${named(event.hex)} asks for a ${building}: ${why}.`, good: false }
          }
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
            return { text: `Your Settlers finished ${workPhrase(event.build)}.`, good: true }
          case 'idle':
            return { text: `Your Settlers have nothing left to improve at ${named(event.hex)} or at any other city. They are off auto.`, good: true }
          case 'trained': {
            const level = event.units === 1 ? '1 unit' : `${event.units} units`
            return { text: `Training: ${level} of your ${soldierDef(event.soldier).name} rose a level.`, good: true }
          }
          case 'refuelled': {
            const planes = event.units - event.vehicles
            const what = [planes > 0 ? `${planes} aircraft` : '', event.vehicles > 0 ? (event.vehicles === 1 ? '1 vehicle' : `${event.vehicles} vehicles`) : ''].filter((part) => part !== '').join(' and ')
            return { text: `${what} ${event.units === 1 ? 'was' : 'were'} refuelled for ${event.paid} money.`, good: true }
          }
        }
      }
    },
    [],
  )

  // A click selects. With a unit selected, a click on an enemy beside it attacks, and a click on a hex
  // it may go to sends it there.
  // A click on your own units always selects them: moving in with them is the right-click.
  // A click on a city of your own takes a unit from it; a double click opens the city.
  /** The timer of a click that waits to see whether it is the first half of a double click, or 0. */
  const cityTap = useRef(0)
  /** The newest way to handle a click, for a click that has waited. */
  const tapNow = useRef<(index: number, sure: boolean) => void>(() => {})
  const handleTap = useCallback(
    (index: number, sure = false) => {
      window.clearTimeout(cityTap.current)
      cityTap.current = 0
      if (fighting.current) return
      const mine = index >= 0 ? tapOrder(ground, index, allAt(game, index).filter((one) => one.owner === game.player)) : []
      // Those of them a click can select: not the ones fortified inside a city.
      const pickable = mine.filter((one) => !heldInCity(game, one))
      // A click on an empty city of your own would send the selected unit there. It waits a moment first:
      // a second click makes it a double click, which opens the city and sends nobody.
      if (!sure && mine.length === 0 && unit && unit.hex !== index && index >= 0 && ownsCity(game, game.player, index)) {
        cityTap.current = window.setTimeout(() => {
          cityTap.current = 0
          tapNow.current(index, true)
        }, DOUBLE_TIME + 30)
        return
      }
      if (mine.length === 0 && (fight(index) || march(index))) return
      // An order the rules refuse is answered: the unit stays selected and the player is told why.
      if (mine.length === 0 && refused(index)) return
      if (index === selected) {
        // The same hex again: the next unit of the stack, and after the last one, let go.
        // With the hex selected and no unit of it (a city just looked into), the first unit there.
        const next = unit ? pickable[pickable.findIndex((one) => one.id === unit.id) + 1] : pickable[0]
        if (next) {
          setUnitId(next.id)
        } else {
          setSelected(-1)
          setUnitId(-1)
        }
        return
      }
      setSelected(index)
      // At sea the ship is taken, always: its soldiers come after it. Anywhere else the unit taken is one that
      // waits for orders, if there is one; or else one with Movement left; or else the first.
      const ship = shipTaken(ground, index, pickable)
      const taken = ship ?? pickable.find((one) => awaitsOrders(one) && !passed.has(one.id)) ?? pickable.find((one) => one.movesLeft > 0) ?? pickable[0]
      setUnitId(taken?.id ?? -1)
      if (mine.length > 0) playSound('select')
    },
    [ground, game, fight, march, refused, selected, unit, passed],
  )
  useEffect(() => {
    tapNow.current = handleTap
  }, [handleTap])

  /** A double click: on a city of the player's own it opens the city's screen. Anywhere else it is one more click. */
  const handleDoubleTap = useCallback(
    (index: number) => {
      if (fighting.current) return
      if (index < 0 || !ownsCity(game, game.player, index)) {
        handleTap(index)
        return
      }
      window.clearTimeout(cityTap.current)
      cityTap.current = 0
      if (selected !== index) {
        setSelected(index)
        setUnitId(-1)
      }
      setCityOpen(true)
    },
    [game, selected, handleTap],
  )

  const handleAltTap = useCallback(
    (index: number) => {
      if (!fighting.current && !march(index)) refused(index)
    },
    [march, refused],
  )

  /**
   * End the turn. The rivals' turn is worked out by the background worker and then played back on the
   * map, a move or a fight at a time, showing only what the player's units can see.
   */
  const handleEndTurn = useCallback(() => {
    // Asked again while the rivals' moves are being shown: the rest of them are skipped, the one that plays out now too.
    if (enemyMoving) {
      skipping.current = true
      view?.hurry()
      return
    }
    if (fighting.current || over || talk !== null) return
    skipping.current = false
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
    const mine = gameShown.current
    /**
     * Show a state of this turn. What the player knows of the rivals' units is moved on with every one of them, drawn
     * or not; `spotted` names units the player has now seen though none of their own stands near.
     */
    const show = (next: GameState, spotted: readonly number[] = NO_UNITS): void => {
      const from = shown
      shown = next
      if (gameShown.current === mine) seen.current = { game: next, list: sightingsOf(ground, next, player, seen.current.list, spotted) }
      setGame((current) => (current === from ? next : current))
    }
    const picture = (one: Unit, count = 1): HTMLCanvasElement =>
      unitSprite(one.soldier, one.weapon, game.nations[one.owner].color, count)
    const who = (nation: number): string => game.nations[nation]?.name ?? 'A rival'
    void runTurn(ground, before).then((end) => {
      if (gameShown.current !== mine) return
      /** The player's next turn has begun: say what happened as it did, and save the game. */
      const begin = (): void => {
        const told = turnNews(end.events, end.ground.development, who)
        // The aircraft that ended the last of their turns in the air away from a base.
        for (const one of before.units) {
          if (one.owner === player && isAloft(one) && runsOut(before, one)) {
            told.unshift({ text: `Your ${unitName(one)} was out of turns in the air, away from a base: it is lost.`, good: false })
          }
        }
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
        if (END_WARNINGS.includes(left) && end.game.playOn !== true) {
          told.push({
            text: `${left} turns are left: the game ends when turn ${END_TURN} ends, and the highest score wins. See Nations for the scores.`,
            good: true,
          })
        }
        if (told.length > 0) setNews((list) => [...list, ...told])
        // One sound for the turn's news: the worst first, then the best.
        const happened = (kind: string): boolean => end.events.some((event) => event.kind === kind)
        if (happened('revolt')) playSound('cityLost')
        else if (end.events.some((event) => (event.kind === 'disorder' && event.on) || event.kind === 'riots')) playSound('disorder')
        else if (end.events.some((event) => event.kind === 'disaster' && event.stopped === '')) playSound('bad')
        else if (happened('starved') || happened('unpaid') || happened('hungry') || happened('homeless')) playSound('bad')
        else if (happened('discovered')) playSound('discover')
        else if (happened('celebrated')) playSound('celebrate')
        else if (happened('completed')) playSound('build')
        else if (happened('grew')) playSound('grew')
        // Nothing is chosen to work toward: the Science window comes up, so that the choice is made.
        if (end.events.some((event) => event.kind === 'choose') && openDiscoveries(end.game, player).length > 0) {
          setCityOpen(false)
          setScienceOpen(true)
        }
        if (winnerOf(end.game) === null && inPlay(end.game, player)) autosave(world, { ...end.game, sightings: seen.current.list })
        // A new turn: every unit that is not fortified, at work or on auto waits for orders again.
        setPassed(NO_IDS)
        setLater(NO_HEXES)
        // Cities with nothing to build: the game goes to the screen of each before it goes to the units.
        setIdleCities(
          winnerOf(end.game) === null
            ? end.game.towns.filter((town) => town.build === null && !autoBuilds(town) && ownsCity(end.game, player, town.hex)).map((town) => town.hex)
            : NO_HEXES,
        )
        setSeek(1)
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
      /** The attacks on the player that were skipped, by the rival: how many, and the units each side lost in them. */
      const skipped = new Map<number, { fights: number; lost: number; destroyed: number }>()
      const play = (index: number, rested = false): void => {
        // Moves nobody sees follow one another without a pause, each called from the last: in a turn of thousands the browser would
        // run out of room for that, so every so often a new start is made.
        if (index % STEPS_ON_END === STEPS_ON_END - 1 && !rested) {
          window.setTimeout(() => {
            if (gameShown.current === mine) play(index, true)
          }, 0)
          return
        }
        const step: TurnStep | undefined = end.steps[index]
        if (!step) {
          // Nobody saw them: what they came to is told.
          const units = (count: number): string => (count === 1 ? '1 unit' : `${count} units`)
          const told = [...skipped].map(([rival, { fights, lost, destroyed }]) => ({
            text: `${who(rival)} attacked you ${fights === 1 ? 'once' : `${fights} times`}: you lost ${units(lost)} and destroyed ${units(destroyed)}.`,
            good: lost === 0,
          }))
          if (told.length > 0) setNews((list) => [...list, ...told])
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
          const taken = cityNews(step.captured, step.razed, step.unit.owner, shown)
          const fallen = [...step.captured, ...step.razed].filter((hex) => holderOf(shown, hex) === player)
          const fromPlayer = fallen.length > 0
          /** The move is made on the map, and what it took is told. */
          const made = (): void => {
            // A unit that walks into a city of the player's is seen doing it, though nobody stood there to see.
            show(step.game, fromPlayer ? [step.unit.id] : NO_UNITS)
            if (taken.length > 0) {
              setNews((list) => [...list, ...taken])
              playSound(fromPlayer ? 'cityLost' : 'bad')
            }
          }
          /** The unit is seen to walk the stretch, and only then is the move made on the map: a city it takes changes colour as it walks in. */
          const walk = (then: () => void): void => {
            if (stretch.length < 2 || skipping.current) {
              made()
              then()
              return
            }
            setMarching(step.unit.id)
            view.playMarch(
              picture(step.unit),
              stretch,
              () => {
                if (gameShown.current !== mine) return
                made()
                setMarching(-1)
                then()
              },
              RIVAL_WALK_TIME / (stretch.length - 1),
            )
          }
          const next = (pause: number): void => {
            window.setTimeout(() => {
              if (gameShown.current === mine) play(index + 1)
            }, pause)
          }
          if (fromPlayer && !skipping.current) {
            // The view goes to the city that falls: the unit walks in, and the view stays a moment on the city in its taker's colour.
            view.panTo(fallen[0], () => {
              if (gameShown.current === mine) walk(() => next(skipping.current ? 0 : CITY_LOST_PAUSE))
            })
            return
          }
          if (stretch.length >= 2 && !skipping.current) {
            // The view glides to the middle of the stretch while the unit still stands where it was; then it is seen to walk, and
            // stands a moment where it stopped before the next move is shown.
            view.panTo(stretch[Math.floor(stretch.length / 2)], () => {
              if (gameShown.current === mine) walk(() => next(skipping.current ? 0 : RIVAL_STAND_TIME))
            })
            return
          }
          made()
          play(index + 1)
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
        if (step.kind === 'bomb') {
          // Only the bombing of the player's own city is news. The aircraft that did it is seen.
          const { report: raid } = step
          show(step.game, holderOf(step.game, raid.city) === player ? [raid.unit.id] : NO_UNITS)
          if (holderOf(step.game, raid.city) === player) {
            if (!skipping.current) view.focus(raid.city)
            const name = development.cities[development.cityAt[raid.city]]?.name ?? 'your city'
            const left = townAt(step.game, raid.city)?.citizens ?? 0
            const ship = isShip(raid.unit)
            /** A ship fires several times on end: only what it left of the city is told. */
            const fired = `${who(raid.unit.owner)} fired on ${name} from the sea: `
            const text = ship
              ? `${fired}it has ${left} ${left === 1 ? 'citizen' : 'citizens'} left.`
              : raid.won
              ? `${who(raid.unit.owner)} bombed ${name}: it has ${left} ${left === 1 ? 'citizen' : 'citizens'} left.`
              : raid.destroyed.some((one) => one.id === raid.unit.id)
                ? `${who(raid.unit.owner)} tried to bomb ${name}, and its aircraft was shot down.`
                : `${who(raid.unit.owner)} tried to bomb ${name}, and its aircraft was driven off.`
            setNews((list) => [...(ship ? list.filter((one) => !one.text.startsWith(fired)) : list), { text, good: !raid.won }])
            playSound('bomb')
            if (raid.won) window.setTimeout(() => playSound('bad'), 760)
          }
          play(index + 1)
          return
        }
        const { report: result } = step
        // A fight between two rivals is theirs: the player sees what is left of it.
        if (result.attacker.owner !== player && result.defender.owner !== player) {
          show(step.game)
          play(index + 1)
          return
        }
        /** The fight is not shown: it is done, and counted for the news. */
        const skip = (): void => {
          const rival = result.attacker.owner === player ? result.defender.owner : result.attacker.owner
          const count = skipped.get(rival) ?? { fights: 0, lost: 0, destroyed: 0 }
          for (const one of result.destroyed) count[one.owner === player ? 'lost' : 'destroyed'] += 1 + (one.cargo?.length ?? 0)
          skipped.set(rival, { ...count, fights: count.fights + 1 })
          show(step.game, [result.attacker.id, result.defender.id, ...result.stack.map((one) => one.id)])
          play(index + 1)
        }
        if (skipping.current) {
          skip()
          return
        }
        // The view goes to where the attack falls, and the fight is played there. Nothing is written of it.
        const hex = result.hex
        const met = shownDefender(result)
        const left = unitsAt(step.game, hex)
        view.panTo(hex, () => {
          if (gameShown.current !== mine) return
          if (skipping.current) {
            skip()
            return
          }
          setMarching(result.attacker.id)
          playSound(fightSound(unitWeapon(result.attacker)))
          view.playClash(
            picture(result.attacker),
            picture(met.unit, met.count),
            left.length > 0 ? picture(left[0], left.length) : null,
            result.attacker.hex,
            hex,
            result.won,
            () => {
              // Whoever fought the player is seen: it stays on the map where it stands until it moves.
              show(step.game, [result.attacker.id, result.defender.id, ...result.stack.map((one) => one.id)])
              setMarching(-1)
              // The player's unit attacked (a fighter that came up, say): won, shot down, or driven off. Or it was attacked: it held, or it fell.
              const fell = result.destroyed.some((one) => one.id === result.attacker.id)
              if (result.attacker.owner === player) playSound(result.won ? 'won' : fell ? 'killed' : 'lost')
              else playSound(result.won ? 'killed' : 'held')
              play(index + 1)
            },
            !result.won && !result.destroyed.some((one) => one.id === result.attacker.id),
            gridDistance(ground.map, result.attacker.hex, hex),
          )
        })
      }
      play(0)
    })
  }, [ground, game, development, view, over, talk, world, turnNews, cityNews, clearReport, enemyMoving])

  /** The player has won, and goes on with the game. It is saved as they do. */
  const handlePlayOn = useCallback(() => {
    if (fighting.current || winnerOf(game) !== game.player) return
    const on = playOn(ground, game)
    clearReport()
    setGame(on.game)
    autosave(world, { ...on.game, sightings: seen.current.list })
    if (on.events !== null) {
      // It was won as a turn ended: the next has begun, and what happened as it did is told.
      const told = turnNews(on.events, on.ground.development, (nation) => game.nations[nation]?.name ?? 'A rival')
      if (told.length > 0) setNews(told)
      setPassed(NO_IDS)
      setLater(NO_HEXES)
    }
    setSeek(1)
  }, [ground, game, world, turnNews, clearReport])

  /** Answer what a rival's ruler has said. */
  const handleAnswer = useCallback(
    (from: number, yes: boolean, takes?: string) => {
      if (fighting.current) return
      const next = answerTalk(game, from, yes, takes)
      if (next === game) return
      setGame(next)
      const name = game.nations[from]?.name ?? 'The rival'
      const learned = scienceOf(next, game.player).known.find((key) => !scienceOf(game, game.player).known.includes(key))
      if (learned !== undefined) setNews((list) => [...list, { text: `You traded science with ${name}: you learned ${discoveryDef(learned).name}.`, good: true }])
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

  /** Trade science with a nation: the player takes the discovery named, and the nation takes what it likes best. */
  const handleTrade = useCallback(
    (nation: number, takes: string) => {
      if (fighting.current || over || talk !== null) return
      const next = askTrade(game, nation, takes)
      if (!next) return
      setGame(next)
      const gave = scienceOf(next, nation).known.find((key) => !scienceOf(game, nation).known.includes(key))
      const name = game.nations[nation]?.name ?? 'the rival'
      setNews((list) => [...list, { text: `You traded science with ${name}: you learned ${discoveryDef(takes).name}${gave === undefined ? '' : `, and it learned ${discoveryDef(gave).name}`}.`, good: true }])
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
    seen.current = { game: null, list: NO_SIGHTINGS }
    met.current = null
    greeting.current = new Set()
    hutsTold.current = 0
    forgetAutosaves(world)
    setGame(fresh)
    setSelected(-1)
    setUnitId(-1)
    setMarching(-1)
    clearReport()
    setEnemyMoving(false)
    setSavesOpen(false)
    setPassed(NO_IDS)
    setLater(NO_HEXES)
    setSeek(1)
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
    // `bare` and not `map`: land that Settlers change must not move the view.
  }, [view, selected, bare])

  // The city on the selected hex as the game knows it, if the player has seen it.
  const selectedTown =
    selected >= 0 && explored[selected] === 1 && development.cityAt[selected] >= 0 ? townAt(game, selected) : null
  const townMine = selectedTown !== null && ownsCity(game, game.player, selected)
  /** The window of the player's city is showing: nothing else answers the keyboard meanwhile. */
  // What the player's units find in a hut is news, however they came to walk onto it (decision 185).
  useEffect(() => {
    const opened = game.opened ?? []
    const fresh = opened.slice(hutsTold.current).filter((find) => find.nation === game.player)
    hutsTold.current = opened.length
    if (fresh.length === 0) return
    const told = fresh.map((find): News => {
      if (find.kind === 'tribe') return { text: `Your unit found a hut: an advanced tribe joins you, and founds the city of ${find.city ?? 'a new city'}.`, good: true }
      if (find.kind === 'discovery' && find.key !== null) return { text: `Your unit found a hut: its people taught you ${discoveryDef(find.key).name}.`, good: true }
      return { text: `Your unit found a hut: it held ${find.money} money.`, good: true }
    })
    setNews((list) => [...list, ...told])
    const last = fresh[fresh.length - 1]
    playSound(last.kind === 'tribe' ? 'found' : last.kind === 'discovery' ? 'discover' : 'celebrate')
  }, [game.opened, game.player])
  // A nation the player has only now met: when its ruler speaks, the view goes to where the two met, and the units
  // met there are seen (they may stand beside a city of the player's with nobody in it). Later words show nothing.
  const [, setGlance] = useState(0)
  useEffect(() => {
    const now = game.nations.map((_, nation) => nation !== game.player && hasMet(game, game.player, nation))
    const was = met.current
    met.current = now
    if (!was || was.length !== now.length) return
    now.forEach((known, nation) => {
      if (known && !was[nation]) greeting.current.add(nation)
    })
  }, [game])
  useEffect(() => {
    if (!view || !talk || enemyMoving || !greeting.current.has(talk.from)) return
    greeting.current.delete(talk.from)
    const hex = meetingPlace(ground, game, game.player, talk.from)
    if (hex < 0) return
    const there = allAt(game, hex).map((one) => one.id)
    seen.current = { game, list: sightingsOf(ground, game, game.player, seen.current.list, there) }
    setGlance((count) => count + 1)
    view.focus(hex)
  }, [view, talk, enemyMoving, ground, game])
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

  // Going from unit to unit, as in Civilization: when the selected unit has nothing left to do this turn,
  // the nearest unit that still waits for orders is selected, and the map goes to it. It waits for whatever
  // is playing out on the map, and for the city screen to close.
  useEffect(() => {
    if (seek === 0 || !view || marching !== -1 || enemyMoving || cityShown || talk !== null || idleCities.length > 0) return
    setSeek(0)
    if (over) return
    let done = passed
    if (unit && awaitsOrders(unit) && !passed.has(unit.id)) {
      // It has Movement left. If there is anything it could do with it, it keeps the player's attention.
      const idle = marks.length === 0 && targets.length === 0 && works.length === 0 && cityBar !== '' && lookoutBar !== '' && errands.length === 0 && bombs.length === 0
      if (!idle && seek === 1) return
      // A unit that can do nothing where it stands is not come back to this turn.
      if (idle) {
        done = new Set(passed).add(unit.id)
        setPassed(done)
      }
    }
    const next = nextWaiting(ground, game, done, later, unit ? unit.hex : selected >= 0 ? selected : home)
    if (!next) return
    setSelected(next.hex)
    setUnitId(next.id)
    // The map goes to it: unless it is already well in view, it is put in the middle of the screen.
    view.focus(next.hex)
  }, [seek, view, marching, enemyMoving, cityShown, talk, idleCities, over, unit, passed, later, marks, targets, works, cityBar, lookoutBar, errands, bombs, ground, game, selected, home])

  // A city with nothing to build: instead of being told, the player is taken to its screen, where the
  // buttons that give it an order flash. One city at a time, each once a turn, after whatever is playing
  // out on the map and after the Science window. Closing the screen without an order is allowed.
  useEffect(() => {
    if (idleCities.length === 0 || !view || marching !== -1 || enemyMoving || cityShown || talk !== null || scienceOpen) return
    const [hex, ...rest] = idleCities
    setIdleCities(over ? NO_HEXES : rest)
    if (over) return
    // It may have been given an order since, or lost.
    if (townAt(game, hex)?.build !== null || !ownsCity(game, game.player, hex)) return
    setSelected(hex)
    setUnitId(-1)
    setCityOpen(true)
    view.focus(hex)
  }, [idleCities, view, marching, enemyMoving, cityShown, talk, scienceOpen, over, game])

  // A button pressed with the mouse or a finger lets go of the keyboard. It would keep it otherwise, and the next Space,
  // meant for a unit, would press it again: End turn above all. In a window the keyboard stays where it is.
  useEffect(() => {
    /** The last press was the mouse's or a finger's, not a key's. */
    let pointed = false
    const onDown = (): void => {
      pointed = true
    }
    const onKey = (): void => {
      pointed = false
    }
    const onClick = (e: MouseEvent): void => {
      if (!pointed || !(e.target instanceof Element)) return
      const pressed = e.target.closest('button, a, summary, input[type="checkbox"]')
      if (pressed instanceof HTMLElement && !pressed.closest('[role="dialog"]')) pressed.blur()
    }
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('click', onClick, true)
    }
  }, [])

  // The keyboard: every action has a key, and the player may change any of them (see keys.ts and the Keys window).
  // While a window is open the map's keys rest; the windows close themselves on Escape.
  useEffect(() => {
    if (!view || unitsOpen || savesOpen || trainingOpen || nationsOpen || powerOpen || scienceOpen || governmentOpen || keysOpen || help !== null || cityShown || talk !== null) return
    /** Do what a key is for. Says whether there was anything to do. */
    const act = (action: string): boolean => {
      if (action in PANS) {
        view.panBy(PANS[action][0], PANS[action][1])
        return true
      }
      if (action in STEPS) {
        if (!unit || fighting.current) return false
        const hex = neighbors[unit.hex * 6 + STEPS[action]]
        return hex >= 0 && (fight(hex) || march(hex) || refused(hex))
      }
      if (action in WORK_KEYS) {
        const build = WORK_KEYS[action].find((one) => works.some((work) => work.build === one))
        if (build === undefined) return false
        handleWork(build)
        return true
      }
      if (action.startsWith('order-')) {
        const place = Number(action.slice(6)) - 1
        if (!unit) return false
        if (isAircraft(unit)) {
          if (!bombs[place]) return false
          handleBomb(bombs[place].city)
          return true
        }
        const errand = errands[place]
        if (!errand || errand.bar !== '') return false
        handleErrand(errand.errand, errand.city)
        return true
      }
      switch (action) {
        case 'fortify':
          handleFortify()
          return unit !== null
        case 'skip':
          handleSkip()
          return unit !== null
        case 'wait':
          handleWait()
          return true
        case 'show-unit':
          if (selected >= 0) view.focus(selected, true)
          return selected >= 0
        case 'open-city':
          if (selected < 0 || !ownsCity(game, game.player, selected)) return false
          setCityOpen(true)
          return true
        case 'wreck':
          handleWreck()
          return wreckLabel !== ''
        case 'disband':
          handleDisband()
          return unit !== null
        case 'rehome':
          if (!unit || rehomeBar(game, unit.id) !== '') return false
          handleRehome()
          return true
        case 'found':
          if (lookoutBar === '') {
            handleTower()
            return true
          }
          if (cityBar !== '') return false
          handleFound()
          return true
        case 'auto':
          if (!unit || !isSettlers(unit)) return false
          handleAutoSettlers(unit.tends < 0)
          return true
        case 'end-turn':
          handleEndTurn()
          return true
        case 'grid':
          setGrid((on) => !on)
          return true
        case 'names':
          setNames((on) => !on)
          return true
        case 'sound':
          toggleSound()
          return true
        case 'let-go':
          setSelected(-1)
          setUnitId(-1)
          setDialog(null)
          clearReport()
          return true
        case 'science':
          setScienceOpen(true)
          return true
        case 'training':
          setTrainingOpen(true)
          return true
        case 'nations':
          setNationsOpen(true)
          return true
        case 'power':
          setPowerOpen(true)
          return true
        case 'government':
          setGovernmentOpen(true)
          return true
        case 'units':
          setUnitsOpen(true)
          return true
        case 'game':
          setSavesOpen(true)
          return true
        case 'help':
          setHelp(FIRST_CHAPTER)
          return true
        case 'keys':
          setKeysOpen(true)
          return true
        default:
          return false
      }
    }
    const onKey = (e: KeyboardEvent): void => {
      const name = keyName(e)
      if (name === null) return
      const target = e.target
      if (target instanceof HTMLElement) {
        if (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return
        // A button reached with the keyboard is pressed by Enter and Space, as everywhere: but Space never ends the turn.
        const endTurn = name === 'Space' && target.classList.contains('end-turn')
        if ((name === 'Enter' || name === 'Space') && !endTurn && /^(BUTTON|A|SUMMARY)$/.test(target.tagName) && target.matches(':focus-visible')) return
      }
      const action = actionOf(bindings, name)
      if (action === null) return
      // A key held down moves the map on and on, and does nothing else twice.
      if (e.repeat && !(action in PANS)) {
        e.preventDefault()
        return
      }
      if (act(action)) e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [
    handleWork,
    handleFortify,
    handleSkip,
    handleWait,
    handleBomb,
    handleErrand,
    handleFound,
    handleAutoSettlers,
    handleWreck,
    handleDisband,
    view,
    unitsOpen,
    savesOpen,
    trainingOpen,
    nationsOpen,
    powerOpen,
    scienceOpen,
    governmentOpen,
    keysOpen,
    help,
    cityShown,
    talk,
    bindings,
    unit,
    selected,
    game,
    neighbors,
    works,
    errands,
    bombs,
    cityBar,
    lookoutBar,
    handleTower,
    wreckLabel,
    fight,
    march,
    refused,
    handleEndTurn,
    clearReport,
    toggleSound,
  ])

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
        revolution={revolutionOf(game, game.player) !== null}
        onOpenGovernment={() => setGovernmentOpen(true)}
        research={research.text}
        researchAlert={research.alert && !over}
        onOpenScience={() => setScienceOpen(true)}
        onOpenSaves={() => setSavesOpen(true)}
        hoverLabel={hoverLabel}
        onNewGame={() => setDialog({ seed: randomSeed(), size: world.size })}
        onOpenWorldDialog={() => setDialog(world)}
        onOpenUnits={() => setUnitsOpen(true)}
        onOpenHelp={() => setHelp(FIRST_CHAPTER)}
        training={soldierDef(drillOf(game, game.player)).name}
        onOpenTraining={() => setTrainingOpen(true)}
        onOpenNations={() => setNationsOpen(true)}
        onOpenPower={() => setPowerOpen(true)}
        atWar={game.nations.some(
          (_, nation) => nation !== game.player && inPlay(game, nation) && relationOf(game, game.player, nation) === Relation.War,
        )}
        turn={game.turn}
        playOn={game.playOn === true}
        cities={game.cities[game.player].length}
        allCities={development.cities.length}
        onEndTurn={handleEndTurn}
        enemyMoving={enemyMoving}
        over={over || talk !== null}
        waiting={talk === null ? waiting : 0}
        onNextUnit={handleWait}
        onOpenKeys={() => setKeysOpen(true)}
        keyOf={keyOf}
        keyboard={keyboard}
      />
      <main className="stage" ref={stageRef}>
        <MapCanvas
          map={map}
          world={bare}
          image={image}
          labels={labels}
          grid={grid}
          selected={selected}
          selectionStyle={unit ? 'unit' : 'hex'}
          units={mapUnits}
          marks={marks}
          bases={bases}
          targets={targets}
          riots={riots}
          explored={explored}
          focus={home}
          onTap={handleTap}
          onDoubleTap={handleDoubleTap}
          onAltTap={handleAltTap}
          onHover={setHover}
          onReady={setView}
        />
        {view && <Minimap view={view} map={map} image={image} development={development} holders={holderColors} />}
        <NewsCard news={news} onClose={() => clearReport()} />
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
            onPlayOn={handlePlayOn}
            onPlayAgain={playAgain}
            onNewGame={() => setDialog({ seed: randomSeed(), size: world.size })}
          />
        )}
        <Inspector
          map={map}
          image={image}
          development={development}
          index={selected}
          known={selected < 0 || explored[selected] === 1}
          tower={selected >= 0 && explored[selected] === 1 ? (game.nations[towerAt(game, selected)?.owner ?? -1]?.name ?? '') : ''}
          hut={selected >= 0 && explored[selected] === 1 && (game.huts ?? []).includes(selected)}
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
                towerBar={!over ? lookoutBar : null}
                onTower={handleTower}
                autoCity={autoCityName}
                onAuto={handleAutoSettlers}
                onDisband={handleDisband}
                homeName={homeName}
                onRehome={handleRehome}
                onRearm={handleRearm}
                errands={errands}
                onErrand={handleErrand}
                bombs={bombs}
                onBomb={handleBomb}
                planes={planes}
                onBoard={handleBoard}
                cargo={cargo}
                onGetOff={handleGetOff}
                under={under}
                onPickUp={handlePickUp}
                onFortify={handleFortify}
                onSkip={handleSkip}
                onWait={handleWait}
                waits={unit !== null && awaitsOrders(unit) && !passed.has(unit.id)}
                keyOf={keyOf}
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
            lockedWhy={
              over
                ? 'The game is over: no more orders can be given.'
                : enemyMoving
                  ? 'Your rivals are moving: orders wait until they have finished.'
                  : undefined
            }
            {...cityUnits(game.units, game.player, selected)}
            onSelectUnit={(id) => {
              // A unit out of the city is gone to on the map.
              // One aboard a support plane is gone to as its plane.
              const carrier = game.units.find((one) => cargoOf(one).some((carried) => carried.id === id))
              const target = carrier ? carrier.id : id
              const picked = game.units.find((one) => one.id === target)
              const hex = picked?.hex ?? selected
              // A unit fortified in a city is woken here, and nowhere else.
              if (picked && heldInCity(game, picked) && !enemyMoving && !over) setGame(setFortified(game, picked.id, false))
              if (hex !== selected) {
                setSelected(hex)
                view?.focus(hex)
              }
              setUnitId(target)
              setCityOpen(false)
            }}
            onPrevious={myCities.length > 1 ? () => stepCity(-1) : undefined}
            onNext={myCities.length > 1 ? () => stepCity(1) : undefined}
            onClose={closeCity}
            onSetBuild={handleSetBuild}
            onBuy={handleBuy}
            onSell={handleSell}
            onAuto={handleCityAuto}
            onAutoBuilds={handleAutoBuilds}
            onAllAutoBuilds={handleAllAutoBuilds}
            onForest={handleForest}
            onNationForest={handleNationForest}
            onToggleWork={handleToggleWork}
            onChangeTrade={handleChangeTrade}
          />
        )}
        {dialog && (
          <NewGameDialog key={`${dialog.seed}/${dialog.size}`} world={dialog} setup={setup} onCreate={newGame} onClose={() => setDialog(null)} />
        )}
        {unitsOpen && (
          <Encyclopedia
            game={game}
            known={scienceOf(game, game.player).known}
            researching={scienceOf(game, game.player).researching}
            onClose={closeUnits}
          />
        )}
        {trainingOpen && <TrainingDialog game={game} locked={enemyMoving || over} onTrain={handleTrain} onClose={closeTraining} />}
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
        {keysOpen && <KeysDialog bindings={bindings} onChange={changeBindings} onClose={closeKeys} />}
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
            onTrade={handleTrade}
            onClose={closeNations}
          />
        )}
        {powerOpen && <PowerDialog game={over && !enemyMoving ? withFinalPower(ground, game) : game} onClose={closePower} />}
        {talk && !enemyMoving && <TalkDialog game={game} talk={talk} onAnswer={handleAnswer} />}
        {savesOpen && (
          <SaveDialog
            world={world}
            game={kept}
            onLoad={openSave}
            onRestart={playAgain}
            sound={sound}
            onToggleSound={toggleSound}
            grid={grid}
            onToggleGrid={() => setGrid((on) => !on)}
            names={names}
            onToggleNames={() => setNames((on) => !on)}
            onClose={() => setSavesOpen(false)}
          />
        )}
      </main>
    </div>
  )
}
