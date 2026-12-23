/**
 * A nation the computer plays.
 *
 * - It makes war and peace as diplomacyAi.ts says, and fights only the
 *   nations it is at war with. While it waits for the player's answer to
 *   something it has said, it does not attack the player.
 * - It spends its money and uses its Settlers as economy.ts says.
 * - The two units with the best Defense are its guard. They go to the city
 *   the army started from and stay there, dug in. They never attack. If that
 *   city is lost, there is no guard: everyone hunts.
 * - Every other unit is a hunter. It goes for the nearest enemy unit its
 *   side can see. When it sees none it goes for the nearest city it can get
 *   to that is free or an enemy's, and takes it by walking in. With no
 *   enemy and no such city, it goes into the nearest city of its side that
 *   has room, so that it does not stand in anybody's way; and a hunter
 *   that cannot get any nearer where it is going falls back toward such a
 *   city, to let whoever blocks the way come past. It
 *   halts on the way as soon as an enemy unit comes into sight. A hunter
 *   stays in any city of its side that has fewer units than its personality
 *   keeps in each (two for a Fortress-builder, one for the others). A
 *   vehicle that has no attacks left turns for the nearest city of its
 *   side, to be refilled. Beside an enemy unit, it
 *   attacks for certain at an even chance or better (an Aggressor at four
 *   chances in ten, a Fortress-builder at six). At a worse chance it may
 *   still attack: the worse the chance, the less likely (see `attackWill`).
 *   When it does not, it holds where it stands and thinks again next turn.
 *   While it holds it wrecks the farmland, mine or lumber camp it stands on,
 *   if that land feeds a city of another nation. It leaves forts and roads
 *   alone: it shelters in the one and marches on the other.
 * - Its ships are no guards and no hunters. A warship attacks an enemy
 *   beside it as a hunter would. Otherwise it makes for the nearest enemy
 *   ship or enemy unit on the shore that it sees; seeing none, it lies off
 *   the nearest enemy city on the coast; and at peace it stays in port.
 * - A ship that carries soldiers is its ferry. While all the cities it
 *   could take lie over the sea, its hunters gather at a port and board
 *   the ferry there. The ferry sails when it is full, when nobody else is
 *   waiting, or every sixth turn regardless, to the shore nearest such a
 *   city, and the hunters step off and hunt. With nobody to carry, it
 *   sails to the coast of a nation it has not met, and then home.
 * - A ferry also carries its colonist (colonies.ts): it waits off the port
 *   the Settlers walk to, and sails them to the place over the sea nearest
 *   by water, where they step off.
 * - Its bombers bomb cities, and its aircraft carrier takes them where they
 *   cannot reach from its cities (air.ts).
 *
 * It plays by the same rules through the same actions as the player. It
 * knows the land from the start, but sees your units only by sight.
 */

import { Improvement } from '../../data/improvements.ts'
import { Soldier } from '../../data/soldiers.ts'
import { Terrain, terrainDef } from '../../data/terrain.ts'
import { nextUint32 } from '../core/rng.ts'
import { isFlak } from '../../data/weapons.ts'
import { allOnAuto, disband, unitCost } from '../city/build.ts'
import { townsOf } from '../city/city.ts'
import { startSide } from '../city/turn.ts'
import type { TurnEvent } from '../city/turn.ts'
import {
  atWar,
  groundAfter,
  hasMet,
  holderOf,
  inPlay,
  ownsCity,
  peacefulCities,
  restSide,
  roomAboard,
  townAt,
  unitById,
  winnerOf,
} from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { recordPower, turnWritten } from '../game/power.ts'
import { seesUnit, sightOf, wouldSeeEnemy } from '../game/sight.ts'
import { gridDistance } from '../hex/grid.ts'
import type { Spread } from '../hex/path.ts'
import { forEachWithin } from '../hex/regions.ts'
import { attackHex, fallenIn, oddsAgainst, targetsOf } from '../units/battle.ts'
import type { BattleReport, Odds } from '../units/battle.ts'
import { isWater, knowledgeOf, moveUnit, pathTo, reachBriefly, routeTo, SPENT } from '../units/movement.ts'
import {
  attacksLeft,
  countsAttacks,
  hangarOf,
  isAircraft,
  isAloft,
  isCaravan,
  isFighter,
  isLandUnit,
  isSettlers,
  isShip,
  isUnarmed,
  mobilityOf,
  numbersOf,
  standsAs,
  unitWeapon,
} from '../units/unit.ts'
import { wreck } from '../units/wreck.ts'
import { fortifyRested } from '../units/fortify.ts'
import { rehomeUnpaid } from './support.ts'
import { END_TURN } from '../../data/economy.ts'
import { talkFrom } from '../diplomacy/diplomacy.ts'
import { withoutStaleOffers } from '../diplomacy/trade.ts'
import { runDiplomacy, settleMeetings } from './diplomacyAi.ts'
import { runEconomy, runSettlers } from './economy.ts'
import { BLIND_ODDS, BOMBER_DARES, FIGHTER_DARES, FOLLOW_UP, frontDistance, wantsCarrier } from './air.ts'
import { coloniesFor } from './colonies.ts'
import {
  aimScore,
  ALARM_TURNS,
  alarmsOf,
  beginAssault,
  chooseObjective,
  defendersKnown,
  defenseKnown,
  look,
  objectiveOf,
  raiseAlarms,
  REACT_REACH,
  shortfallAt,
  SUPPOSED_DEFENDERS,
} from './picture.ts'
import { LEAST_FAIR_PERCENT, personalityOf, playbookOf } from './playbook.ts'
import { fieldArmy, fieldTakesGuard, guardPlan, POST_REACH, stackOf } from './guard.ts'
import { isCarrier, isFerry, LANDING_REACH, seaPorts } from './navy.ts'
import { basesFor, bombCity, canFly } from '../units/air.ts'
import { strikesFor, wayHome } from './sortie.ts'
import type { Strike } from './sortie.ts'
import type { BombReport } from '../units/air.ts'
import { peacePlan, routePartner } from './peace.ts'
import { errandsOf, runErrand } from '../units/errands.ts'
import type { Errand } from '../units/errands.ts'
import type { Mobility, Unit } from '../units/unit.ts'
import { playBots } from '../bots/play.ts'
import { botsOf } from '../bots/table.ts'

/** A hunter always attacks when its chance to win is at least this. */
export const FAIR_CHANCE = 0.5

/**
 * How likely a hunter is to attack, from 0 to 1, given its chance to win.
 * At an even chance or better it always does. Below that its will falls
 * away faster than the chance does: 64% at a 40% chance, 36% at 30%, 16% at
 * 20%, 4% at 10%. It thinks again every turn, so a standoff does not last.
 */
export function attackWill(chance: number, fair = FAIR_CHANCE): number {
  const part = Math.min(1, Math.max(0, chance) / fair)
  return part * part
}

/** What a unit is worth: the Production it took to build. */
export function valueOf(unit: Unit): number {
  return unitCost(unit.soldier, unit.weapon)
}

/**
 * What a fight is worth to the attacker, for a nation that decides by value
 * (`Playbook.byValue`): its chance to win times the worth of everything the
 * fight would destroy if it won, less its chance to lose times the worth of
 * what it would lose. Above 0 the fight is worth starting.
 */
export function worthOf(ground: Ground, game: GameState, odds: Odds, hex: number): number {
  const sum = (units: readonly Unit[]): number => units.reduce((all, unit) => all + valueOf(unit), 0)
  return odds.chance * sum(fallenIn(ground, game, odds, hex, true)) - (1 - odds.chance) * sum(fallenIn(ground, game, odds, hex, false))
}

/**
 * How likely a hunter is to attack at a given chance to win: `attackWill`,
 * or another rule to try out. `fair` is the chance at which its nation's
 * personality always attacks.
 */
export type Will = (chance: number, fair: number) => number
/** How many units stay to guard the city the army started from. */
export const HOME_GUARDS = 2
/** A nation that masses gathers its units no nearer its objective than this many hexes, */
export const GATHER_DISTANCE = 2
/** and counts as gathered those no further from it than this. */
export const READY_DISTANCE = 3
/** It gathers this many turns at most, unless its playbook says otherwise. */
export const MASS_WAIT = 10
/** An aircraft is asked no more often than this in one turn what it would strike next: more than it has attacks. */
const AIR_GOES = 8
/** A unit that chooses its own city to make for weighs this many, the nearest it can get to. */
const OWN_AIM_WEIGHED = 4
/** No unit is given more orders than this in one turn. */
const MOST_ORDERS = 12
/** A ferry that waits for more to board sails anyway every this many turns. */
const FERRY_PATIENCE = 6
/** Hunters this near a ferry, in hexes, are on their way to board it. */
const BOARDING_REACH = 2
/** What a hunter wrecks: the land a city lives on. */
const RAIDED: readonly number[] = [Improvement.Farmland, Improvement.Mine, Improvement.LumberCamp]

/** One thing the computer did, for the screen to play back. */
export type TurnStep =
  | {
      readonly kind: 'move'
      /** The unit as it was before it moved. */
      readonly unit: Unit
      readonly path: readonly number[]
      /** The hexes of the cities it took on the way. */
      readonly captured: readonly number[]
      /** The hexes of the cities of one citizen it took on the way: they are gone from the map. */
      readonly razed: readonly number[]
      /** The game after the move. */
      readonly game: GameState
    }
  | {
      readonly kind: 'fight'
      readonly report: BattleReport
      /** The game after the fight. */
      readonly game: GameState
    }
  | {
      readonly kind: 'wreck'
      /** The unit as it was before it wrecked the land it stands on. */
      readonly unit: Unit
      /** The improvement that is gone (see src/data/improvements.ts). */
      readonly improvement: number
      /** The hex of the city whose land it was. */
      readonly city: number
      /** The game after it. */
      readonly game: GameState
    }
  | {
      readonly kind: 'bomb'
      /** What happened when its aircraft bombed a city. */
      readonly report: BombReport
      /** The game after it. */
      readonly game: GameState
    }

export interface SideTurn {
  /** The game after everything the side did. */
  readonly game: GameState
  /** The land as it stands now: the side may have founded a city or wrecked an improvement. */
  readonly ground: Ground
  readonly steps: readonly TurnStep[]
}

/**
 * The units that guard the home city: the two with the best Defense, the
 * older unit between equals. While one of them is not there yet, the best
 * unit that is stands in for it and stays. So a guard relieved by a unit
 * with a newer weapon does not march off before that unit arrives.
 */
export function guardsOf(game: GameState, nation: number): number[] {
  const home = game.home[nation]
  if (!ownsCity(game, nation, home)) return []
  // Between units that defend equally well, Defenders are the guard.
  const mixed = playbookOf(game, nation).mixed === true
  const defender = (unit: Unit): number => (unit.soldier === Soldier.Defender ? 1 : 0)
  const armed = game.units
    .filter((unit) => unit.owner === nation && !isUnarmed(unit) && isLandUnit(unit))
    .sort((a, b) => numbersOf(b).defense - numbersOf(a).defense || (mixed ? 0 : defender(b) - defender(a)) || a.id - b.id)
  const { homeGuards } = playbookOf(game, nation)
  const guards = armed.slice(0, homeGuards)
  const missing = guards.filter((unit) => unit.hex !== home).length
  const standIns = armed.slice(homeGuards).filter((unit) => unit.hex === home).slice(0, missing)
  return [...guards, ...standIns].map((unit) => unit.id)
}

/**
 * Play one side's whole turn. `will` says how likely a hunter is to attack at
 * a given chance to win; the simulator passes other rules to try them out.
 */
export function playSide(given: Ground, begun: GameState, nation: number, will: Will = attackWill): SideTurn {
  // A rival leaves the placing of citizens to its cities, every one of them: such a city is never in disorder, so none of its cities revolts.
  const { game: start, ground: land } = allOnAuto(given, begun, nation)
  // A nation its three bots play (src/engine/bots) has its turn from them.
  const bots = botsOf(start, nation)
  if (bots) return playBots(land, start, nation, bots)
  let ground = land
  const personality = personalityOf(start, nation)
  const byValue = playbookOf(start, nation).byValue === true
  const boldAtStack = playbookOf(start, nation).boldAtStack ?? 0
  const boldAtCity = playbookOf(start, nation).boldAtCity ?? 0
  const bold = boldAtStack > 0 || boldAtCity > 0
  const memoryTurns = playbookOf(start, nation).memoryTurns ?? 0
  const objectiveTurns = memoryTurns > 0 ? (playbookOf(start, nation).objectiveTurns ?? 0) : 0
  const unitAim = memoryTurns > 0 && objectiveTurns <= 0 && playbookOf(start, nation).unitAim === true
  const massRatio = objectiveTurns > 0 ? (playbookOf(start, nation).massRatio ?? 0) : 0
  const massWait = playbookOf(start, nation).massWait ?? MASS_WAIT
  const assaultBold = massRatio > 0 ? (playbookOf(start, nation).assaultBold ?? 0) : 0
  const reactRatio = memoryTurns > 0 ? (playbookOf(start, nation).reactRatio ?? 0) : 0
  const alarmTurns = playbookOf(start, nation).alarmTurns ?? ALARM_TURNS
  // Whoever has come up to its borders since it last moved, it meets now; then it makes its war and peace.
  let game = runDiplomacy(ground, settleMeetings(ground, start), nation)
  // What came up to its borders while the others moved, it sees now; and takes alarm at what stands near its cities.
  if (memoryTurns > 0) game = look(ground, game, nation, memoryTurns)
  if (reactRatio > 0) game = raiseAlarms(ground, game, nation, alarmTurns)
  game = runEconomy(ground, game, nation)
  const settled = runSettlers(ground, game, nation)
  game = settled.game
  ground = settled.ground
  /** The Settlers it sends over the sea this turn, or -1. */
  const colonist = settled.colonist
  const steps: TurnStep[] = []
  /**
   * What it costs each kind of unit to get to a hex from everywhere else,
   * worked out once a turn. The way never leads through a city of a nation
   * it is at peace with: those are closed to it, and it marches round them.
   */
  const shut = new Set(peacefulCities(game, nation))
  /** 1 on those cities, for every hex. */
  const shutAt = new Uint8Array(ground.map.width * ground.map.height)
  for (const hex of shut) shutAt[hex] = 1
  const costs = new Map<string, Spread>()
  const costTo = (target: number, mobility: Mobility): Spread => {
    const key = `${mobility} ${target}`
    let cost = costs.get(key)
    if (!cost) {
      const ship = mobility === 'sea' || mobility === 'coast'
      // The search goes on later as it is asked about more hexes (see `Spread`): it keeps to the land and the
      // cities as they stand now.
      // The hexes it may not pass: the cities shut to it, and for a ship every city not its own nation's.
      let barred = shutAt
      if (ship) {
        barred = shutAt.slice()
        for (const city of ground.development.cities) if (!ownsCity(game, nation, city.hex)) barred[city.hex] = 1
      }
      // The same search as last turn's, taken further, if no road or city has changed and the same cities are shut.
      cost = routeTo(ground, mobility, target, barred)
      costs.set(key, cost)
    }
    return cost
  }

  /**
   * What it costs a unit to get where `cost` leads from where it is. For
   * soldiers aboard a ship, from the shore beside it: they step off first.
   */
  const costFor = (unit: Unit, cost: Spread): number => {
    if (isShip(unit) || !isWater(ground, unit.hex)) return cost.at(unit.hex)
    let least = Infinity
    for (let d = 0; d < 6; d++) {
      const beside = ground.neighbors[unit.hex * 6 + d]
      if (beside >= 0 && !isWater(ground, beside)) least = Math.min(least, cost.at(beside) + 1)
    }
    return least
  }

  /**
   * Is this nation an enemy to fight now? One it is at war with, the player
   * left alone while an answer to something it said is awaited.
   */
  const foe = (other: number): boolean =>
    other !== nation && atWar(game, nation, other) && !(other === game.player && talkFrom(game, nation) !== null)

  /**
   * The hill or mountain beside an enemy's units or city that Rangers would
   * attack it from: the nearest to them with nobody else's unit on it, a
   * mountain before a hill at the same distance. The hex itself if it holds
   * no enemy or has no high ground beside it.
   */
  const perchBeside = (unit: Unit, target: number): number => {
    const holder = holderOf(game, target)
    const hostile = (holder >= 0 && foe(holder)) || game.units.some((other) => other.hex === target && foe(other.owner))
    if (!hostile) return target
    let best = target
    let least = Infinity
    for (let d = 0; d < 6; d++) {
      const hex = ground.neighbors[target * 6 + d]
      if (hex < 0) continue
      const land = ground.map.terrain[hex]
      if (land !== Terrain.Hills && land !== Terrain.Mountain) continue
      if (ground.development.cityAt[hex] >= 0 || game.units.some((other) => other.hex === hex && other.owner !== nation)) continue
      const far = gridDistance(ground.map, unit.hex, hex) - (land === Terrain.Mountain ? 0.5 : 0)
      if (far < least) {
        least = far
        best = hex
      }
    }
    return best
  }

  /**
   * The hexes a unit of the nation keeps off because as many as it stacks (`stackOf`) of its
   * own kind stand there already: land units for a land unit, ships for a
   * ship. The game lets any number share a hex; this is the rivals' habit.
   */
  const packedFor = (unit: Unit): Set<number> => {
    const kind = standsAs(unit)
    const most = stackOf(game, nation)
    const held = new Map<number, number>()
    const packed = new Set<number>()
    for (const other of game.units) {
      if (other.owner !== nation || other.id === unit.id || standsAs(other) !== kind) continue
      const now = (held.get(other.hex) ?? 0) + 1
      held.set(other.hex, now)
      if (now >= most) packed.add(other.hex)
    }
    return packed
  }

  /**
   * Move a unit as near a hex as it can get this turn. Says whether it
   * moved. A `wary` unit halts at the first hex from which it sees an enemy.
   */
  const approach = (unit: Unit, target: number, wary: boolean, gather = false): boolean => {
    const mobility = mobilityOf(unit)
    if (mobility === null || unit.movesLeft < SPENT || unit.hex === target) return false
    // Rangers going for an enemy make for the high ground beside it, to attack from there.
    const goal = unit.soldier === Soldier.Ranger && !gather ? perchBeside(unit, target) : target
    if (unit.hex === goal) return false
    const cost = costTo(goal, mobility)
    const from = costFor(unit, cost)
    const reach = reachBriefly(ground, game, unit, knowledgeOf(ground, game, nation))
    // A land unit would sooner not stop where others of its nation stand, outside a city: a stack in the open falls together.
    const stackShy = isLandUnit(unit) ? (playbookOf(game, nation).stackShy ?? 0) : 0
    const taken = new Set<number>()
    if (stackShy > 0) {
      for (const other of game.units) {
        if (other.owner === nation && other.id !== unit.id && isLandUnit(other) && !isUnarmed(other) && ground.development.cityAt[other.hex] < 0) taken.add(other.hex)
      }
    }
    const farness = (hex: number): number => cost.at(hex) + (taken.has(hex) ? stackShy : 0)
    const packed = packedFor(unit)
    /** For a unit that gathers: how many units of its nation stand on a hex within the gathering ground, and 0 outside it. */
    const crowd = (hex: number): number =>
      gather && gridDistance(ground.map, hex, target) <= READY_DISTANCE
        ? game.units.filter((other) => other.hex === hex && other.owner === nation && other.id !== unit.id).length
        : 0
    let best = -1
    for (const hex of reach.stops) {
      if (!(cost.at(hex) < from) || packed.has(hex)) continue
      // Gathering, it stops short of the city.
      if (gather && gridDistance(ground.map, hex, target) < GATHER_DISTANCE) continue
      if (best < 0 || better(hex, best)) best = hex
    }
    if (best < 0) return false
    if (wary) {
      const halt = pathTo(reach, best).find(
        (hex) => hex !== unit.hex && reach.canStop[hex] === 1 && wouldSeeEnemy(ground, game, nation, hex, foe),
      )
      if (halt !== undefined) best = halt
    }
    const move = moveUnit(ground, game, unit.id, best)
    if (!move || move.path.length < 2) return false
    // Coming up beside a nation it had not met, it meets it.
    ground = move.ground
    game = settleMeetings(ground, move.game)
    steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, razed: move.razed, game })
    return true

    function high(hex: number): boolean {
      const land = ground.map.terrain[hex]
      return land === Terrain.Hills || land === Terrain.Mountain
    }
    // Nearer first; then with more Movement left; then on ground that defends better.
    // A unit that gathers would sooner stand where fewer of its own do: a stack in the open falls together.
    function better(a: number, b: number): boolean {
      if (gather) {
        const ready = (hex: number): boolean => gridDistance(ground.map, hex, target) <= READY_DISTANCE
        if (ready(a) !== ready(b)) return ready(a)
        if (crowd(a) !== crowd(b)) return crowd(a) < crowd(b)
      }
      if (farness(a) !== farness(b)) return farness(a) < farness(b)
      // Rangers would sooner stop on a hill or a mountain: they attack far better from one.
      if (unit.soldier === Soldier.Ranger && high(a) !== high(b)) return high(a)
      if (reach.left[a] !== reach.left[b]) return reach.left[a] > reach.left[b]
      return terrainDef(ground.map.terrain[a]).defensePercent > terrainDef(ground.map.terrain[b]).defensePercent
    }
  }

  /**
   * Decide something that happens with this likelihood. Anything short of
   * certain either way takes a roll from the game's luck, so that the same
   * game always plays out the same way.
   */
  const dares = (likelihood: number): boolean => {
    if (likelihood >= 1) return true
    if (likelihood <= 0) return false
    const rng = { ...game.rng }
    const roll = nextUint32(rng) / 4294967296
    game = { ...game, rng }
    return roll < likelihood
  }

  /**
   * The nearest city, free or an enemy's, that the unit can get to, or -1.
   * Nearest as the crow flies; the way there is checked.
   */
  const cityFor = (unit: Unit): number => {
    const mobility = mobilityOf(unit)
    if (mobility === null) return -1
    const others: number[] = []
    const far: number[] = []
    for (const city of ground.development.cities) {
      const holder = holderOf(game, city.hex)
      if (holder >= 0 && !foe(holder)) continue
      others.push(city.hex)
      far.push(gridDistance(ground.map, unit.hex, city.hex))
    }
    // The nearest is nearly always one it can get to: the rest are put in order only if it is not.
    for (let tried = 0; tried < others.length; tried++) {
      let next = -1
      for (let k = 0; k < others.length; k++) {
        if (far[k] < 0) continue
        if (next < 0 || far[k] < far[next] || (far[k] === far[next] && others[k] < others[next])) next = k
      }
      if (costFor(unit, costTo(others[next], mobility)) < Infinity) return others[next]
      far[next] = -1
    }
    return -1
  }

  /**
   * Where a unit with nothing to hunt goes: the nearest city of its side
   * that has room for it, or -1 if it is in a city of its side already or
   * there is none.
   */
  const quartersFor = (unit: Unit): number => {
    if (ownsCity(game, nation, unit.hex)) return -1
    let best = -1
    let least = Infinity
    /** Is a city full of land units? Asked only of a city nearer than the best so far. */
    const full = (hex: number): boolean => {
      let standing = 0
      for (const other of game.units) if (other.hex === hex && isLandUnit(other)) standing++
      return standing >= stackOf(game, nation)
    }
    for (const hex of game.cities[nation] ?? []) {
      const far = gridDistance(ground.map, unit.hex, hex)
      if (far < least && !full(hex)) {
        least = far
        best = hex
      }
    }
    return best
  }

  /**
   * The city the nation goes for, or -1: for a nation that chooses one
   * objective (picture.ts). Worked out once a turn.
   */
  let objectiveKnown: number | null = null
  /** Is it still gathering for its objective, and not yet attacking it? Worked out with the objective. */
  let gathering = false
  const objective = (): number => {
    if (objectiveTurns <= 0) return -1
    if (objectiveKnown === null) {
      // While it gathers it keeps to the city it chose; once the assault is on, for its turns.
      const before = objectiveOf(game, nation)
      const keep = massRatio > 0 && before && !before.assault ? Infinity : objectiveTurns
      const chosen = chooseObjective(ground, game, nation, keep, foe, (from, to) => costTo(to, 'foot').at(from) < Infinity)
      game = chosen.game
      objectiveKnown = chosen.hex
      const now = objectiveOf(game, nation)
      if (massRatio > 0 && now && !now.assault) {
        if (massed(now.hex) || game.turn - now.since >= massWait) game = beginAssault(game, nation)
        else gathering = true
      }
    }
    return objectiveKnown
  }

  /**
   * Has it gathered enough to attack a city? The Attack of its field units
   * within the gathering ground, beside the Defense it knows of in the city.
   * Of a city it does not know, it supposes the usual defenders, armed as
   * well as its own best.
   */
  const massed = (city: number): boolean => {
    let ready = 0
    let stoutest = 1
    for (const unit of game.units) {
      if (unit.owner !== nation || !isLandUnit(unit) || isUnarmed(unit)) continue
      stoutest = Math.max(stoutest, numbersOf(unit).defense)
      if (!guards.includes(unit.id) && gridDistance(ground.map, unit.hex, city) <= READY_DISTANCE) ready += numbersOf(unit).attack
    }
    const defense = defenseKnown(game, nation, city) ?? SUPPOSED_DEFENDERS * stoutest
    return ready * 100 >= massRatio * defense
  }

  /** Is it attacking its objective now, after gathering for it? */
  const assaulting = (): boolean => massRatio > 0 && objective() >= 0 && !gathering

  /**
   * The city a unit that chooses for itself makes for: of the few nearest
   * it can get to, free or an enemy's, the one that puts it off least by
   * what its nation knows (`aimScore`). -1 with none.
   */
  const ownAim = (unit: Unit): number => {
    const mobility = mobilityOf(unit)
    if (mobility === null) return -1
    let best = -1
    let least = Infinity
    let weighed = 0
    for (const hex of prizes(unit.hex)) {
      if (weighed >= OWN_AIM_WEIGHED) break
      if (!(costFor(unit, costTo(hex, mobility)) < Infinity)) continue
      weighed++
      const defenders = holderOf(game, hex) < 0 ? 0 : defendersKnown(game, nation, hex)
      const score = aimScore(gridDistance(ground.map, unit.hex, hex), defenders, townAt(game, hex)?.citizens ?? 0)
      if (score < least) {
        least = score
        best = hex
      }
    }
    return best
  }

  /**
   * The city a hunter makes for: the nearest to it, free or an enemy's. A
   * nation with an objective sends it there instead of to the nearest
   * enemy city, if it can get there; a free city that is nearest it still
   * walks into.
   */
  const aimFor = (unit: Unit): number => {
    if (unitAim) return ownAim(unit)
    const near = cityFor(unit)
    if (near < 0 || holderOf(game, near) < 0) return near
    const mobility = mobilityOf(unit)
    const hex = objective()
    if (hex >= 0 && mobility !== null && costFor(unit, costTo(hex, mobility)) < Infinity) return hex
    return near
  }

  const guards = guardsOf(game, nation)
  // The Defenders each of its cities wants now: more where it sees an enemy near, fewer where it sees none (guard.ts).
  const wantedIn = guardPlan(ground, game, nation)
  /**
   * Does the unit stay to hold the city of its side it stands in? It does
   * while the city has fewer other units than its nation keeps in each.
   */
  const garrisons = (unit: Unit): boolean => {
    const town = ownsCity(game, nation, unit.hex) ? townAt(game, unit.hex) : null
    if (!town) return false
    // The capital's guards count only at home: anywhere else they are on their way there.
    const atHome = unit.hex === game.home[nation]
    // Defenders hold a city before anyone else does: one stays while the city has too few other Defenders.
    if (unit.soldier === Soldier.Defender && !playbookOf(game, nation).mixed) {
      const beside = game.units.filter(
        (other) => other.id !== unit.id && other.hex === unit.hex && other.owner === nation && other.soldier === Soldier.Defender && (atHome || !guards.includes(other.id)),
      ).length
      if (beside < (wantedIn.get(unit.hex) ?? personality.garrison)) return true
    }
    const others = game.units.filter(
      (other) =>
        other.id !== unit.id &&
        other.hex === unit.hex &&
        other.owner === nation &&
        isLandUnit(other) &&
        numbersOf(other).attack > 0 &&
        (atHome || !guards.includes(other.id)),
    ).length
    if (unit.soldier === Soldier.Ranger && !playbookOf(game, nation).mixed) return others === 0
    return others < personality.garrison
  }

  /**
   * Wreck the land the unit stands on, if it feeds a city of another
   * nation. Says whether it did. It takes the unit's Movement for the turn.
   */
  const raid = (unit: Unit): boolean => {
    const improvement = ground.development.improvements[unit.hex]
    const city = ground.development.cities[ground.development.workedBy[unit.hex]]
    if (!RAIDED.includes(improvement) || !city) return false
    const holder = holderOf(game, city.hex)
    if (holder < 0 || !foe(holder)) return false
    const wrecked = wreck(ground, game, unit.id)
    if (!wrecked) return false
    game = wrecked
    ground = groundAfter(ground, { kind: 'wreck', hex: unit.hex })
    steps.push({ kind: 'wreck', unit, improvement, city: city.hex, game })
    return true
  }

  /** The nearest enemy unit on land that the side sees and the unit can get to, or null. */
  const enemyFor = (unit: Unit): Unit | null => {
    const mobility = mobilityOf(unit)
    if (mobility === null) return null
    const sight = sightOf(ground, game, nation)
    const foes = game.nations.map((_, other) => foe(other))
    const seen: Unit[] = []
    const far: number[] = []
    for (const other of game.units) {
      // What it sees stands on a hex it sees: most units do not, and are passed over at once.
      if (sight.visible[other.hex] !== 1 || !foes[other.owner] || isWater(ground, other.hex) || !seesUnit(ground, sight, other)) continue
      seen.push(other)
      far.push(gridDistance(ground.map, unit.hex, other.hex))
    }
    // The three nearest, nearest first: the first is nearly always one it can get to.
    for (let tried = 0; tried < 3 && tried < seen.length; tried++) {
      let next = -1
      for (let k = 0; k < seen.length; k++) {
        if (far[k] < 0) continue
        if (next < 0 || far[k] < far[next] || (far[k] === far[next] && seen[k].id < seen[next].id)) next = k
      }
      if (costFor(unit, costTo(seen[next].hex, mobility)) < Infinity) return seen[next]
      far[next] = -1
    }
    return null
  }

  // -- The sea ---------------------------------------------------------------

  /** The cities, free or an enemy's, nearest a hex first. */
  const prizes = (from: number): number[] =>
    ground.development.cities
      .map((city) => city.hex)
      .filter((hex) => {
        const holder = holderOf(game, hex)
        return holder < 0 || foe(holder)
      })
      .sort((a, b) => gridDistance(ground.map, from, a) - gridDistance(ground.map, from, b) || a - b)

  /**
   * Do all the cities the nation could take lie over the sea from its first
   * city? Then its hunters wait for a ship. Worked out once a turn.
   */
  let overseasKnown: boolean | null = null
  const overseas = (): boolean => {
    if (overseasKnown === null) {
      const from = ownsCity(game, nation, game.home[nation]) ? game.home[nation] : (game.cities[nation]?.[0] ?? -1)
      const all = from >= 0 ? prizes(from) : []
      overseasKnown = all.length > 0 && all.every((hex) => costTo(hex, 'foot').at(from) === Infinity)
    }
    return overseasKnown
  }

  /**
   * The chance at which it always attacks there: its personality's, and
   * less by its playbook for a city, or for each unit more that would fall
   * with the defender.
   */
  const fairAt = (odds: Odds): number => {
    if (!bold && assaultBold <= 0) return personality.fairChance
    const hex = odds.defender.hex
    // The city it has massed for, it attacks more readily still.
    const stormed = assaultBold > 0 && assaulting() && hex === objective() ? assaultBold : 0
    const less =
      ground.development.cityAt[hex] >= 0 ? Math.max(boldAtCity, stormed) : boldAtStack * (fallenIn(ground, game, odds, hex, true).length - 1)
    return (personality.fairChance * Math.max(LEAST_FAIR_PERCENT, 100 - less)) / 100
  }

  /**
   * The fight a soldier or a warship weighs: of the enemies it can attack,
   * the one it is likeliest to beat (for a playbook bolder at stacks or
   * cities, likeliest beside the chance it asks for there), or for a nation
   * that decides by value the one worth most to attack. Null with no enemy
   * in reach.
   */
  const fightFor = (unit: Unit): Odds | null => {
    let best: Odds | null = null
    let worth = 0
    for (const hex of targetsOf(ground, game, unit)) {
      const odds = oddsAgainst(ground, game, unit, hex)
      if (!odds || !foe(odds.defender.owner)) continue
      const here = byValue ? worthOf(ground, game, odds, hex) : bold || assaultBold > 0 ? odds.chance / fairAt(odds) : odds.chance
      if (!best || here > worth) {
        best = odds
        worth = here
      }
    }
    return best
  }

  /** A fight must be this much likelier won from high ground for Rangers to climb to it first. */
  const CLIMB_GAIN = 0.05

  /**
   * Rangers attack far better from a hill or a mountain. Before they fight,
   * they go up to one they can reach this turn with Movement left to attack
   * from, if a fight from there is likelier won than any from where they
   * stand. Says whether they moved.
   */
  const climbs = (unit: Unit, now: Odds | null): boolean => {
    if (unit.soldier !== Soldier.Ranger || unit.movesLeft < SPENT) return false
    const reach = reachBriefly(ground, game, unit, knowledgeOf(ground, game, nation))
    const packed = packedFor(unit)
    let perch = -1
    let chance = (now ? now.chance : 0) + CLIMB_GAIN
    for (const hex of reach.stops) {
      const land = ground.map.terrain[hex]
      if (hex === unit.hex || packed.has(hex) || (land !== Terrain.Hills && land !== Terrain.Mountain) || reach.left[hex] < SPENT) continue
      const there = fightFor({ ...unit, hex, movesLeft: reach.left[hex] })
      if (there && there.chance > chance) {
        perch = hex
        chance = there.chance
      }
    }
    if (perch < 0) return false
    const move = moveUnit(ground, game, unit.id, perch)
    if (!move || move.path.length < 2) return false
    ground = move.ground
    game = settleMeetings(ground, move.game)
    steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, razed: move.razed, game })
    return true
  }

  /** Does it start that fight? By chance, as `will` has it; by value, when the fight is worth more than nothing. */
  const wills = (odds: Odds): boolean =>
    byValue ? worthOf(ground, game, odds, odds.defender.hex) > 0 : dares(will(odds.chance, fairAt(odds)))

  /** The water beside a hex that a ship can get to soonest, or -1. `sea` is what it costs the ship to sail everywhere. */
  const berthBeside = (hex: number, sea: Spread): number => {
    let best = -1
    for (let d = 0; d < 6; d++) {
      const beside = ground.neighbors[hex * 6 + d]
      if (beside < 0 || !isWater(ground, beside) || sea.at(beside) === Infinity) continue
      if (best < 0 || sea.at(beside) < sea.at(best)) best = beside
    }
    return best
  }

  /** Field units that wait near a hex for a ship: those on land within two hexes, beyond what the cities there keep. */
  const waitingNear = (hex: number): number => {
    let count = 0
    forEachWithin(ground.neighbors, hex, BOARDING_REACH, (near) => {
      if (isWater(ground, near)) return
      const here = game.units.filter(
        (unit) => unit.owner === nation && unit.hex === near && isLandUnit(unit) && !isUnarmed(unit) && !guards.includes(unit.id),
      ).length
      count += ownsCity(game, nation, near) ? Math.max(0, here - personality.garrison) : here
    })
    return count
  }

  /** The ports of the nation on open sea. */
  const ports = (): number[] => seaPorts(ground, game, nation)

  /** The port a land unit that is to go aboard walks to: the nearest it can get to, or -1. */
  const portFor = (unit: Unit): number => {
    const mobility = mobilityOf(unit)
    if (mobility === null) return -1
    const near = ports().sort((a, b) => gridDistance(ground.map, unit.hex, a) - gridDistance(ground.map, unit.hex, b) || a - b)
    for (const hex of near.slice(0, 3)) if (hex === unit.hex || costTo(hex, mobility).at(unit.hex) < Infinity) return hex
    return -1
  }

  /** The places over the sea where it could found a city. Worked out once a turn. */
  let coloniesKnown: number[] | null = null
  const colonies = (): number[] => (coloniesKnown ??= coloniesFor(ground, game, nation))

  /** Where a ferry sets its Settlers down: the water beside the place over the sea it can get to soonest, or -1. */
  const colonyBerth = (sea: Spread): number => {
    let best = -1
    for (const site of colonies()) {
      if (game.units.some((other) => other.hex === site && other.owner !== nation)) continue
      const berth = berthBeside(site, sea)
      if (berth >= 0 && (best < 0 || sea.at(berth) < sea.at(best))) best = berth
    }
    return best
  }

  /** Send a ship to the nearest port of its nation with room for it. */
  const makePort = (unit: Unit, sea: Spread): void => {
    if (ownsCity(game, nation, unit.hex)) return
    let best = -1
    for (const hex of ports()) {
      if (sea.at(hex) === Infinity || game.units.filter((other) => other.hex === hex && isShip(other)).length >= stackOf(game, nation)) continue
      if (best < 0 || sea.at(hex) < sea.at(best)) best = hex
    }
    if (best >= 0) approach(unit, best, false)
  }

  /**
   * Where a warship goes: beside the nearest enemy it sees and can fire on
   * (`chase`), or off the nearest enemy city on the coast. -1 for nowhere.
   */
  const stationFor = (unit: Unit, sea: Spread): { hex: number; chase: boolean } => {
    const sight = sightOf(ground, game, nation)
    const seen = game.units
      .filter((other) => foe(other.owner) && seesUnit(ground, sight, other))
      .sort((a, b) => gridDistance(ground.map, unit.hex, a.hex) - gridDistance(ground.map, unit.hex, b.hex) || a.id - b.id)
    for (const other of seen.slice(0, 4)) {
      const berth = berthBeside(other.hex, sea)
      if (berth >= 0 && berth !== unit.hex) return { hex: berth, chase: true }
    }
    for (const hex of prizes(unit.hex).filter((city) => holderOf(game, city) >= 0).slice(0, 3)) {
      const berth = berthBeside(hex, sea)
      if (berth === unit.hex) break
      if (berth >= 0) return { hex: berth, chase: false }
    }
    return { hex: -1, chase: false }
  }

  /** A warship's turn. */
  const cruise = (id: number): void => {
    for (let order = 0; order < MOST_ORDERS; order++) {
      const unit = unitById(game, id)
      const mobility = unit ? mobilityOf(unit) : null
      if (!unit || mobility === null || winnerOf(game) !== null) return
      const best = fightFor(unit)
      if (best && wills(best)) {
        const battle = attackHex(ground, game, id, best.defender.hex)
        if (!battle) return
        steps.push({ kind: 'fight', report: battle.report, game: battle.game })
        game = battle.game
        continue
      }
      if (best || unit.movesLeft < SPENT) return
      const sea = costTo(unit.hex, mobility)
      const station = stationFor(unit, sea)
      if (station.hex < 0) {
        // Nobody to fight: at peace it goes home, at war it holds its station.
        if (!game.nations.some((_, other) => foe(other) && inPlay(game, other))) makePort(unit, sea)
        return
      }
      // On its way to a station it halts when an enemy comes in sight, and thinks again.
      if (!approach(unit, station.hex, !station.chase)) return
    }
  }

  /** Where a ferry lands the soldiers it carries: the shore nearest a city they can take, or -1. */
  const landingFor = (unit: Unit, sea: Spread): number => {
    const held = new Set(game.units.filter((other) => other.owner !== nation).map((other) => other.hex))
    let best = -1
    let least = Infinity
    for (const city of prizes(unit.hex).slice(0, 4)) {
      const walk = costTo(city, 'foot')
      forEachWithin(ground.neighbors, city, LANDING_REACH, (land) => {
        if (isWater(ground, land) || walk.at(land) === Infinity || ground.development.cityAt[land] >= 0 || held.has(land)) return
        const berth = berthBeside(land, sea)
        if (berth < 0) return
        const cost = sea.at(berth) + 3 * walk.at(land)
        if (cost < least) {
          least = cost
          best = berth
        }
      })
      if (best >= 0) break
    }
    return best
  }

  /** A ferry's turn. */
  const ferry = (id: number): void => {
    const unit = unitById(game, id)
    const mobility = unit ? mobilityOf(unit) : null
    if (!unit || mobility === null || unit.movesLeft < SPENT || winnerOf(game) !== null) return
    const sea = costTo(unit.hex, mobility)
    const riders = isWater(ground, unit.hex)
      ? game.units.filter((other) => other.owner === nation && other.hex === unit.hex && isLandUnit(other))
      : []
    const aboard = riders.filter((other) => !isSettlers(other)).length
    if (aboard > 0) {
      const landing = overseas() ? landingFor(unit, sea) : -1
      // Nowhere to land them: back to port, where they step off.
      if (landing < 0) return makePort(unit, sea)
      // There already: they land this turn.
      if (landing === unit.hex) return
      // Beside its own shore with room to spare, it waits for those still on their way, but not for ever.
      const atHome = ports().some((hex) => gridDistance(ground.map, unit.hex, hex) === 1)
      const waits =
        atHome && roomAboard(game, nation, unit.hex) > 0 && waitingNear(unit.hex) > 0 && (game.turn + unit.id) % FERRY_PATIENCE !== 0
      if (!waits) approach(unit, landing, false)
      return
    }
    // Settlers aboard: to the place over the sea where they will found a city.
    if (riders.length > 0) {
      const berth = colonyBerth(sea)
      if (berth < 0) return makePort(unit, sea)
      if (berth !== unit.hex) approach(unit, berth, false)
      return
    }
    // Empty. To the port where the most hunters wait, if any do.
    if (overseas()) {
      let muster = -1
      let most = 0
      for (const hex of ports()) {
        const waiting = waitingNear(hex)
        const berth = waiting > most ? berthBeside(hex, sea) : -1
        if (berth >= 0) {
          most = waiting
          muster = berth
        }
      }
      if (muster >= 0) {
        if (unit.hex !== muster) approach(unit, muster, false)
        return
      }
    }
    // Settlers are on their way to go over the sea: it waits for them off their port.
    const settlers = colonist >= 0 ? unitById(game, colonist) : null
    if (settlers && !isWater(ground, settlers.hex)) {
      const port = portFor(settlers)
      const berth = port >= 0 ? berthBeside(port, sea) : -1
      if (berth >= 0) {
        if (unit.hex !== berth) approach(unit, berth, false)
        return
      }
    }
    // Nobody to carry: to the coast of the nearest nation it has not met.
    const strangers = ground.development.cities
      .map((city) => city.hex)
      .filter((hex) => {
        const holder = holderOf(game, hex)
        return holder >= 0 && holder !== nation && inPlay(game, holder) && !hasMet(game, nation, holder)
      })
      .sort((a, b) => gridDistance(ground.map, unit.hex, a) - gridDistance(ground.map, unit.hex, b) || a - b)
    for (const hex of strangers.slice(0, 4)) {
      const berth = berthBeside(hex, sea)
      if (berth >= 0) {
        approach(unit, berth, false)
        return
      }
    }
    makePort(unit, sea)
  }

  /** Put a hunter that waits for a ship aboard one beside it, or send it toward the nearest port it can walk to. */
  const embark = (unit: Unit): void => {
    for (let d = 0; d < 6; d++) {
      const beside = ground.neighbors[unit.hex * 6 + d]
      if (beside < 0 || !isWater(ground, beside) || roomAboard(game, nation, beside) <= 0) continue
      const move = moveUnit(ground, game, unit.id, beside)
      if (!move || move.path.length < 2) continue
      ground = move.ground
      game = move.game
      steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, razed: move.razed, game })
      return
    }
    const port = portFor(unit)
    if (port >= 0 && port !== unit.hex) approach(unit, port, false)
  }

  /**
   * An aircraft carrier's turn. While its nation wants one, it takes on
   * bombers off the port nearest them, and sails when it is full, when no
   * more are coming, or every sixth turn regardless, to lie off the nearest
   * enemy city on the coast. Once away from its ports it does not turn back
   * for more. When its nation wants none, it stays in port.
   */
  const carry = (id: number): void => {
    const unit = unitById(game, id)
    const mobility = unit ? mobilityOf(unit) : null
    if (!unit || mobility === null || unit.movesLeft < SPENT || winnerOf(game) !== null) return
    const sea = costTo(unit.hex, mobility)
    if (!wantsCarrier(ground, game, nation)) return makePort(unit, sea)
    const bombers = game.units.filter((other) => other.owner === nation && isAircraft(other) && !isFighter(other))
    const aboard = isWater(ground, unit.hex) ? bombers.filter((other) => other.hex === unit.hex).length : 0
    const ashore = bombers.filter((other) => ownsCity(game, nation, other.hex))
    const full = aboard >= hangarOf(unit)
    const atHome = ports().some((hex) => gridDistance(ground.map, unit.hex, hex) <= 1)
    if (aboard > 0 && (full || ashore.length === 0 || !atHome || (game.turn + unit.id) % FERRY_PATIENCE === 0)) {
      for (const city of prizes(unit.hex).filter((hex) => holderOf(game, hex) >= 0).slice(0, 3)) {
        const berth = berthBeside(city, sea)
        if (berth === unit.hex) return
        if (berth >= 0) {
          approach(unit, berth, true)
          return
        }
      }
      return
    }
    // It waits on the water off the port nearest a bomber that is still ashore.
    if (ashore.length === 0) return
    let wait = -1
    let least = Infinity
    for (const port of ports()) {
      const berth = berthBeside(port, sea)
      const far = gridDistance(ground.map, port, ashore[0].hex)
      if (berth >= 0 && far < least) {
        least = far
        wait = berth
      }
    }
    if (wait >= 0 && wait !== unit.hex) approach(unit, wait, false)
  }

  // -- The air ---------------------------------------------------------------

  // The aircraft fly first, the hardest hitters ahead, so that the ships and the army find the way cleared.
  const wing = game.units
    .filter((unit) => unit.owner === nation && isAircraft(unit))
    .sort((a, b) => numbersOf(b).attack - numbersOf(a).attack || a.id - b.id)
    .map((unit) => unit.id)
  for (const id of wing) {
    let struck = false
    for (let goes = 0; goes < AIR_GOES; goes++) {
      const unit = unitById(game, id)
      if (!unit || !canFly(unit) || winnerOf(game) !== null) break
      const seen = sightOf(ground, game, nation)
      // Of what it could strike this turn and still get home from: the attack it is likeliest to win, if the odds
      // are good enough. A bomber bombs a city when its army is not there to follow up, and leaves the city its
      // last citizen.
      let best: Strike | null = null
      let raid: Strike | null = null
      for (const strike of strikesFor(ground, game, unit, seen, BLIND_ODDS)) {
        if (!foe(strike.owner)) continue
        if (!strike.bombs) {
          if (!best || strike.chance > best.chance) best = strike
          continue
        }
        if ((townAt(game, strike.target)?.citizens ?? 0) < 2) continue
        const army = game.units.some(
          (other) => other.owner === nation && isLandUnit(other) && !isUnarmed(other) && gridDistance(ground.map, other.hex, strike.target) <= FOLLOW_UP,
        )
        if (!army && (!raid || strike.chance > raid.chance)) raid = strike
      }
      let pick: Strike | null = null
      if (best && best.chance >= (isFighter(unit) ? FIGHTER_DARES : BOMBER_DARES) && best.chance >= (raid?.chance ?? 0)) pick = best
      else if (raid && raid.chance >= BOMBER_DARES) pick = raid
      if (!pick) break
      if (pick.from !== unit.hex) {
        const move = moveUnit(ground, game, id, pick.from)
        if (!move || move.path.length < 2) break
        game = move.game
        steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, razed: move.razed, game })
        if (move.path[move.path.length - 1] !== pick.from) continue
      }
      if (pick.bombs) {
        const bombing = bombCity(ground, game, id, pick.target)
        if (!bombing) break
        steps.push({ kind: 'bomb', report: bombing.report, game: bombing.game })
        game = bombing.game
        ground = bombing.ground
      } else {
        const battle = attackHex(ground, game, id, pick.target)
        if (!battle) break
        steps.push({ kind: 'fight', report: battle.report, game: battle.game })
        game = battle.game
      }
      struck = true
    }
    const unit = unitById(game, id)
    if (!unit || !canFly(unit) || winnerOf(game) !== null) continue
    /** Fly it to a hex, if it can get there. */
    const fly = (hex: number): void => {
      const move = moveUnit(ground, game, id, hex)
      if (!move || move.path.length < 2) return
      game = move.game
      steps.push({ kind: 'move', unit, path: move.path, captured: move.captured, razed: move.razed, game })
    }
    // In the air it makes for a base: the one it reaches now, or as near one as it gets.
    if (isAloft(unit)) {
      const to = wayHome(ground, game, unit, sightOf(ground, game, nation))
      if (to >= 0) fly(to)
      continue
    }
    if (struck) continue
    // Nothing to attack. A bomber its nation wants at sea goes aboard a carrier it can reach, and stays aboard.
    const atSea = !isFighter(unit) && wantsCarrier(ground, game, nation)
    if (atSea && isWater(ground, unit.hex)) continue
    const bases = basesFor(ground, game, unit, knowledgeOf(ground, game, nation))
    const deck = atSea ? bases.find((hex) => isWater(ground, hex)) : undefined
    if (deck !== undefined) {
      fly(deck)
      continue
    }
    // Otherwise to the base of its side nearest an enemy city, if that is nearer than where it is.
    let base = -1
    let least = isWater(ground, unit.hex) ? Infinity : frontDistance(ground, game, nation, unit.hex)
    for (const hex of bases) {
      if (!ownsCity(game, nation, hex)) continue
      const far = frontDistance(ground, game, nation, hex)
      if (far < least) {
        least = far
        base = hex
      }
    }
    if (base >= 0) fly(base)
  }

  const fleet = game.units.filter((unit) => unit.owner === nation && isShip(unit))
  // The warships first, the hardest hitters ahead, so that the ferries find the way cleared.
  for (const ship of fleet.filter((unit) => !isFerry(unit) && !isCarrier(unit)).sort((a, b) => numbersOf(b).attack - numbersOf(a).attack || a.id - b.id)) cruise(ship.id)
  for (const ship of fleet.filter(isCarrier)) carry(ship.id)
  for (const ship of fleet.filter(isFerry)) ferry(ship.id)
  const hasFerry = fleet.some(isFerry)

  // -- The land --------------------------------------------------------------

  const hunters = game.units
    // An anti-aircraft gun stays in the city it was built for.
    .filter((unit) => unit.owner === nation && !guards.includes(unit.id) && !isUnarmed(unit) && isLandUnit(unit))
    .filter((unit) => !isFlak(unitWeapon(unit)) || !ownsCity(game, nation, unit.hex))
    // The hardest hitters go first, so the others find the way cleared.
    .sort((a, b) => numbersOf(b).attack - numbersOf(a).attack || a.id - b.id)
    .map((unit) => unit.id)

  // A nation that reacts answers its alarms first: the units in a threatened city stay while it needs them, and the
  // nearest of the others are called to it, the worst-off city first, as many as it has room for.
  const held = new Set<number>()
  const called = new Map<number, number>()
  // Defenders their cities can spare: where they are sent this turn, and those let go to the field.
  const mixed = playbookOf(game, nation).mixed === true
  const army = fieldArmy(game, nation)
  const posted = new Map<number, number>()
  const released = new Set<number>()
  /** The nearest city of the nation, within `POST_REACH` hexes and with room, that has fewer Defenders than it wants: or -1. */
  const postFor = (unit: Unit): number => {
    const mobility = mobilityOf(unit)
    if (mobility === null) return -1
    let best = -1
    let least = Infinity
    for (const [city, wanted] of wantedIn) {
      if (city === unit.hex || !ownsCity(game, nation, city)) continue
      const far = gridDistance(ground.map, unit.hex, city)
      if (far > POST_REACH || far > least || (far === least && city > best)) continue
      let defenders = posted.get(city) ?? 0
      let standing = 0
      for (const other of game.units) {
        if (other.hex !== city || !isLandUnit(other)) continue
        standing++
        if (other.owner === nation && other.soldier === Soldier.Defender) defenders++
      }
      if (defenders >= wanted || standing >= stackOf(game, nation)) continue
      if (!(costTo(city, mobility).at(unit.hex) < Infinity)) continue
      best = city
      least = far
    }
    return best
  }
  if (reactRatio > 0) {
    const defense = (id: number): number => {
      const unit = unitById(game, id)
      return unit ? numbersOf(unit).defense : 0
    }
    const short = new Map<number, number>()
    for (const alarm of alarmsOf(game, nation)) {
      // What it is short of with none of its hunters counted: the units in it that hold it best stay until that is made up.
      const inside = hunters.filter((id) => unitById(game, id)?.hex === alarm.city).sort((a, b) => defense(b) - defense(a) || a - b)
      let need = shortfallAt(game, nation, alarm, reactRatio) + inside.reduce((sum, id) => sum + defense(id), 0)
      for (const id of inside) {
        if (need <= 0) break
        held.add(id)
        need -= defense(id)
      }
      if (need > 0) short.set(alarm.city, need)
    }
    for (const [city, wanted] of [...short].sort((a, b) => b[1] - a[1] || a[0] - b[0])) {
      let need = wanted
      let room = stackOf(game, nation) - game.units.filter((unit) => unit.hex === city && isLandUnit(unit)).length
      const near = hunters
        .map((id) => unitById(game, id))
        .filter((unit): unit is Unit => unit !== null && unit !== undefined)
        .filter((unit) => !held.has(unit.id) && !called.has(unit.id) && unit.hex !== city && !isWater(ground, unit.hex))
        .filter((unit) => gridDistance(ground.map, unit.hex, city) <= REACT_REACH)
        .sort((a, b) => gridDistance(ground.map, a.hex, city) - gridDistance(ground.map, b.hex, city) || a.id - b.id)
      for (const unit of near) {
        if (need <= 0 || room <= 0) break
        const mobility = mobilityOf(unit)
        if (mobility === null || !(costTo(city, mobility).at(unit.hex) < Infinity)) continue
        called.set(unit.id, city)
        need -= numbersOf(unit).defense
        room--
      }
    }
  }

  for (const id of hunters) {
    for (let order = 0; order < MOST_ORDERS; order++) {
      const unit = unitById(game, id)
      if (!unit || winnerOf(game) !== null) break

      // Attack the unit beside it that it is likeliest to beat, if it has the will to. Rangers take the high ground first.
      const best = fightFor(unit)
      if (climbs(unit, best)) continue
      if (best && wills(best)) {
        const battle = attackHex(ground, game, id, best.defender.hex)
        if (!battle) break
        steps.push({ kind: 'fight', report: battle.report, game: battle.game })
        game = battle.game
        continue
      }
      // Beside an enemy it will not attack this turn: hold, and lay waste to the land underfoot.
      if (best) {
        raid(unit)
        break
      }
      // Holding a threatened city, it stays; called to one, it goes there.
      if (held.has(id)) break
      const post = called.get(id)
      if (post !== undefined) {
        if (!approach(unit, post, false)) break
        continue
      }
      // Aboard a ship it holds nothing, and goes where the ship goes until there is somewhere to land.
      const afloat = isWater(ground, unit.hex)
      if (!afloat && garrisons(unit)) break

      // A Defender its city can spare goes to the nearest city that is short of them. With none short it stays where
      // it is, unless the field army may have one more Defender: then it goes out with the rest.
      if (!afloat && !mixed && unit.soldier === Soldier.Defender && !released.has(id)) {
        const post = postFor(unit)
        if (post >= 0) {
          posted.set(post, (posted.get(post) ?? 0) + 1)
          if (!approach(unit, post, false)) break
          continue
        }
        if (ownsCity(game, nation, unit.hex)) {
          if (!fieldTakesGuard(game, nation, army)) break
          army.defenders++
          army.all++
          released.add(id)
        }
      }

      // A vehicle with no attacks left turns for home, to be refilled: it did the same when its supply ran short (decision 203).
      if (countsAttacks(unit) && attacksLeft(unit) <= 0 && !afloat) {
        if (ownsCity(game, nation, unit.hex)) break
        const quarters = quartersFor(unit)
        if (quarters >= 0) {
          approach(unit, quarters, false)
          break
        }
      }

      const enemy = enemyFor(unit)
      const target = enemy ? enemy.hex : aimFor(unit)
      if (target < 0) {
        // Everything it could take lies over the sea: it waits for a ship, or stays aboard the one it is on.
        if (hasFerry && overseas()) {
          if (!afloat) embark(unit)
          break
        }
        // Nothing to hunt: off the roads and into the nearest city of its side with room for it.
        const quarters = quartersFor(unit)
        if (quarters >= 0) approach(unit, quarters, false)
        break
      }
      // Gathering for its objective, it comes up short of the city and waits there, laying waste to the land.
      if (!enemy && target === objectiveKnown && gathering) {
        const far = gridDistance(ground.map, unit.hex, target)
        if (far > READY_DISTANCE || far < GATHER_DISTANCE) {
          if (approach(unit, target, true, true)) continue
        }
        raid(unit)
        break
      }
      if (!approach(unit, target, !enemy)) {
        // The way is blocked, and it has not moved all turn: it gives way, back toward a city of its side,
        // so that two columns that have met head-on in a narrow place can get past one another.
        if (!afloat && order === 0 && unit.movesLeft >= numbersOf(unit).movement) {
          const quarters = quartersFor(unit)
          if (quarters >= 0) approach(unit, quarters, false)
        }
        break
      }
    }
  }

  for (const id of guards) {
    const unit = unitById(game, id)
    if (unit && winnerOf(game) === null) approach(unit, game.home[nation], false)
  }

  // The Settlers that are to go over the sea walk to their port, and board the ferry there.
  const settler = colonist >= 0 ? unitById(game, colonist) : null
  if (settler && !isWater(ground, settler.hex) && settler.movesLeft >= SPENT && winnerOf(game) === null) embark(settler)

  // -- Caravans ---------------------------------------------------------------

  /** Send a unit on an errand, if it can do it from where it stands. */
  const act = (id: number, errand: Errand, city: number): boolean => {
    const done = runErrand(ground, game, id, errand, city)
    if (done) game = done
    return done !== null
  }
  /** Do the first errand of a kind the unit can do here, to a city that will do. */
  const actHere = (id: number, errand: Errand, fits: (city: number) => boolean): boolean => {
    const unit = unitById(game, id)
    const choice = unit ? errandsOf(ground, game, unit).find((one) => one.errand === errand && one.bar === '' && fits(one.city)) : undefined
    return choice !== undefined && act(id, errand, choice.city)
  }
  /** Go toward a city and do an errand there on arriving. A unit that can get no nearer is disbanded, to save its upkeep. */
  const goAndDo = (id: number, city: number, errand: Errand): void => {
    const unit = unitById(game, id)
    if (!unit || actHere(id, errand, (one) => one === city)) return
    // A city of another nation is closed to it: it makes for the land beside it.
    let target = city
    if (!ownsCity(game, nation, city)) {
      let least = Infinity
      for (let d = 0; d < 6; d++) {
        const beside = ground.neighbors[city * 6 + d]
        if (beside < 0 || isWater(ground, beside) || ground.development.cityAt[beside] >= 0) continue
        const far = costFor(unit, costTo(beside, 'foot'))
        if (far < least) {
          least = far
          target = beside
        }
      }
      if (target === city) {
        game = disband(game, nation, id)
        return
      }
    }
    if (approach(unit, target, false)) actHere(id, errand, (one) => one === city)
    else if (unit.movesLeft >= numbersOf(unit).movement) game = disband(game, nation, id)
  }
  const errands = game.units.filter((unit) => unit.owner === nation && isCaravan(unit)).map((unit) => unit.id)
  for (const id of errands) {
    const unit = unitById(game, id)
    if (!unit || winnerOf(game) !== null || unit.movesLeft < SPENT || isWater(ground, unit.hex)) continue
    // A caravan helps the wonder its nation is building; with none in work it opens a trade route.
    const site = townsOf(game, nation).find((town) => town.build?.kind === 'wonder')
    if (site) {
      goAndDo(id, site.hex, 'help')
      continue
    }
    if (actHere(id, 'route', (one) => ownsCity(game, nation, one))) continue
    const partner = routePartner(ground, game, unit)
    if (partner >= 0) goAndDo(id, partner, 'route')
    else if (peacePlan(ground, game, nation).wonderCity < 0) game = disband(game, nation, id)
  }
  // And what its own march has brought into sight.
  if (memoryTurns > 0) game = look(ground, game, nation, memoryTurns)
  // A unit whose home cannot pay for it is given a home that can.
  game = rehomeUnpaid(ground, game, nation)
  // Last of all, every unit that has stood still this turn fortifies.
  game = fortifyRested(game, nation)
  return { game, ground, steps }
}

export interface TurnEnd {
  /** The game as the player's turn ends, before the computer moves. */
  readonly rested: GameState
  /** What the computer did, in order. */
  readonly steps: readonly TurnStep[]
  /** The game at the start of the player's next turn. */
  readonly game: GameState
  /** The land as it stands at the start of the player's next turn. */
  readonly ground: Ground
  /** What happened to the player's nation as its next turn began. */
  readonly events: readonly TurnEvent[]
  /** The tax the player's cities paid as the turn began, and the upkeep its units took. */
  readonly income: number
  readonly upkeep: number
}

/**
 * End the player's turn: the player's units rest; every other nation has
 * the start of its turn (tax, upkeep, cities, Settlers, new units), plays,
 * and rests; the count of turns goes up by one; and the player's next turn
 * starts the same way. Nobody moves once the game is won, and the count of
 * turns stops there. When turn 600 ends the count goes up for the last
 * time and no turn begins: the scores decide it.
 */
export function endPlayerTurn(land: Ground, start: GameState): TurnEnd {
  const rested = restSide(start, start.player)
  let ground = land
  // Whoever the player's units have come upon this turn, the player has met.
  let game = settleMeetings(ground, rested)
  const steps: TurnStep[] = []
  for (let nation = 0; nation < game.nations.length; nation++) {
    if (nation === game.player) continue
    if (winnerOf(game) === null) {
      const began = startSide(ground, game, nation)
      const turn = playSide(began.ground, began.game, nation)
      steps.push(...turn.steps)
      game = turn.game
      ground = turn.ground
    }
    game = restSide(game, nation)
  }
  // The turn is over for everyone: what each nation holds goes on the power graphs.
  game = recordPower(ground, game, start.turn)
  // A game that has just ended stays on the turn it ended in.
  if (winnerOf(game) !== null) return { rested, steps, game, ground, events: [], income: 0, upkeep: 0 }
  // Turn 600 has ended: the scores are counted, and no turn begins.
  if (start.turn + 1 >= END_TURN && game.playOn !== true) {
    return { rested, steps, game: { ...game, turn: start.turn + 1 }, ground, events: [], income: 0, upkeep: 0 }
  }
  return { rested, steps, ...beginTurn(ground, { ...game, turn: start.turn + 1 }) }
}

/** Begin the player's turn that the game now stands on. */
function beginTurn(ground: Ground, game: GameState): Omit<TurnEnd, 'rested' | 'steps'> {
  const began = startSide(ground, game, game.player)
  // An offer of a trade made in a rival's turn may be for what the player's cities have discovered since.
  const met = withoutStaleOffers(settleMeetings(began.ground, began.game))
  return { game: met, ground: began.ground, events: began.events, income: began.income, upkeep: began.upkeep }
}

/**
 * Go on with a game the player has won (the user, 23 December 2026): the
 * same turn goes on if it was won in the middle of one, and the next begins
 * if it was won as a turn ended, by what the rivals did or by the scores
 * after turn 600. `events` is null when no turn began.
 */
export function playOn(ground: Ground, won: GameState): { readonly game: GameState; readonly ground: Ground; readonly events: readonly TurnEvent[] | null } {
  const game: GameState = { ...won, playOn: true }
  if (won.turn >= END_TURN) return beginTurn(ground, game)
  return turnWritten(won) ? beginTurn(ground, { ...game, turn: won.turn + 1 }) : { game, ground, events: null }
}
