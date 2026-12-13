/**
 * A study of how the game is played: games of the computer against itself
 * with everything that happened in them written down, for a person to read
 * when tuning the game by hand (PLAN.md, the in-depth tuning of
 * 8 December 2026). Nothing here decides anything.
 *
 *   node tools/study.ts <workers> <games> <out.json> <table> [table] [table] [table]
 *
 * Each game is a small world of four nations (a standard or large one with
 * STUDY_SIZE=standard or STUDY_SIZE=large in the environment, and more
 * nations with STUDY_NATIONS=6); the tables named sit in the seats in turn
 * (one table plays them all). A table is a bots' table or
 * an old rivals' playbook. `tools/studied.ts` reads what this writes.
 */

import { writeFileSync, readFileSync } from 'node:fs'
import { isMainThread } from 'node:worker_threads'
import { DISCOVERIES } from '../src/data/discoveries.ts'
import { FIRST_DIFFICULTY, NATIONS } from '../src/data/nations.ts'
import { soldierDef } from '../src/data/soldiers.ts'
import { WEAPONS } from '../src/data/weapons.ts'
import type { Playbook } from '../src/engine/ai/playbook.ts'
import { playSide } from '../src/engine/ai/skirmishAi.ts'
import { withBots } from '../src/engine/bots/knows.ts'
import { isBotTable, wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { unitCost } from '../src/engine/city/build.ts'
import { afieldOf, complete, inDisorder, outputOf } from '../src/engine/city/city.ts'
import { governmentOf } from '../src/engine/city/government.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { ROAD_TRADE_LAND } from '../src/data/land.ts'
import { Terrain } from '../src/data/terrain.ts'
import { citizensOf, groundOf, inPlay, restSide, scoreOf, townAt, wonAsSuperpower, winnerOf } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { startGame } from '../src/engine/game/start.ts'
import { emptyDevelopment } from '../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../src/engine/map/generator.ts'
import { buildingsOf, scienceOf } from '../src/engine/science/science.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { pool, serve } from './pool.ts'

declare const process: { readonly argv: readonly string[]; readonly env: Record<string, string | undefined>; exit(code: number): never }

interface StudyJob {
  readonly seed: string
  readonly shift: number
  readonly books: readonly (BotTable | Playbook)[]
  readonly names: readonly string[]
  readonly maxTurns: number
}

/** How one nation stood at a turn. */
interface Snapshot {
  readonly turn: number
  readonly cities: number
  readonly citizens: number
  readonly biggest: number
  readonly food: number
  readonly production: number
  readonly trade: number
  readonly science: number
  readonly tax: number
  readonly corruption: number
  readonly known: number
  readonly armed: number
  readonly score: number
  readonly government: string
  readonly treasury: number
  /** Cities that keep citizens off the land to stay in order; that store no Food; that are at the size a Waterworks is needed past. */
  readonly moodBound: number
  readonly foodBound: number
  readonly waterBound: number
  /** Food stored a turn by the cities that are neither. */
  readonly freeSurplus: number
  /** Production its cities paid for the units in them; cities with every building it knows; military units outside its cities. */
  readonly upkept: number
  readonly builtOut: number
  readonly afield: number
  /** Money its buildings cost a turn; Trade corruption took; of the hexes its citizens work, how many have a road that adds Trade, a road of any kind, a railroad, a river, and how many are sea. */
  readonly buildingUpkeep?: number
  readonly lostTrade?: number
  /** Cities that celebrate We Love the President's Day; the nation's rates, tax, science and Luxury. */
  readonly celebrating?: number
  readonly rates?: readonly number[]
  readonly worked?: readonly number[]
}

export interface StudyResult {
  readonly seed: string
  readonly names: readonly string[]
  readonly played: boolean
  readonly turns: number
  readonly winner: number
  readonly superpower: boolean
  readonly scores: readonly number[]
  /** [turn, nation, soldier key, weapon key or '', cost, age of the nation] for every unit made. */
  readonly made: readonly (readonly [number, number, string, string, number, number])[]
  /** [turn, nation, building id] for every building finished, and [turn, nation, wonder id] for every wonder. */
  readonly buildings: readonly (readonly [number, number, number])[]
  readonly wonders: readonly (readonly [number, number, number])[]
  /**
   * [turn, attacking nation, attacker "soldier:weapon", attacker training, defender "soldier:weapon", defender training,
   *  in a city (0/1), Fortress parts, terrain, chance, won (0/1), attacker's age, attacker cost, defender cost, units lost beside the loser]
   */
  readonly fights: readonly (readonly [number, number, string, number, string, number, number, number, number, number, number, number, number, number, number])[]
  /** [turn, taker, loser, citizens left, razed (0/1)]. */
  readonly captures: readonly (readonly [number, number, number, number, number])[]
  /** [turn, nation, why, cost, in disorder (0/1)] for every unit lost at the start of a turn: 'unpaid' (its home had too little Production), 'homeless' (its home was taken or razed), 'hungry' (Settlers with no Food). */
  readonly lost?: readonly (readonly [number, number, string, number, number, ...number[]])[]
  /** For each nation, [turn, discovery key] in the order it learned them. */
  readonly learned: readonly (readonly (readonly [number, string])[])[]
  /** For each nation, how it stood every 25 turns. */
  readonly snapshots: readonly (readonly Snapshot[])[]
}

const WEAPON_KEYS = new Map(WEAPONS.map((weapon) => [weapon.id, weapon.key]))
const unitWeaponKey = (unit: Unit): string => WEAPON_KEYS.get(unit.weapon ?? -1) ?? String(unit.weapon)
const keyOf = (unit: Unit): string => `${soldierDef(unit.soldier).key}:${unit.weapon === null ? '' : unitWeaponKey(unit)}`

function ageOfNation(game: GameState, nation: number): number {
  let age = 1
  for (const key of scienceOf(game, nation).known) age = Math.max(age, DISCOVERIES.find((one) => one.key === key)?.age ?? 1)
  return age
}

function snapshotOf(ground: Ground, game: GameState, nation: number): Snapshot {
  let food = 0
  let production = 0
  let trade = 0
  let science = 0
  let tax = 0
  let corruption = 0
  let biggest = 0
  let moodBound = 0
  let foodBound = 0
  let waterBound = 0
  let freeSurplus = 0
  let upkept = 0
  let builtOut = 0
  let buildingUpkeep = 0
  let lostTrade = 0
  let celebrating = 0
  const worked = [0, 0, 0, 0, 0, 0]
  const known = buildingsOf(game, nation)
  for (const hex of game.cities[nation] ?? []) {
    const town = townAt(game, hex)
    if (!town) continue
    const output = outputOf(ground, game, town)
    upkept += output.units - output.unpaid
    buildingUpkeep += output.upkeep
    lostTrade += output.corruption.trade
    for (const hex of output.worked) {
      const land = ground.map.terrain[hex]
      const road = ground.development.roads[hex] !== 0
      worked[0]++
      if (road && ROAD_TRADE_LAND.includes(land)) worked[1]++
      if (road) worked[2]++
      if (ground.development.rails[hex] !== 0) worked[3]++
      if (ground.map.rivers[hex] !== 0) worked[4]++
      if (land === Terrain.Ocean || land === Terrain.Coast) worked[5]++
    }
    if (known.every((building) => complete(town, building.id))) builtOut++
    if (output.mood.celebrating) celebrating++
    if (output.mood.entertainers > 0) moodBound++
    else if (output.surplus <= 0) foodBound++
    else if (town.citizens >= 10 && !town.buildings[3]) waterBound++
    else freeSurplus += output.surplus
    food += output.surplus
    production += output.production
    trade += output.trade
    science += output.science
    tax += output.tax
    corruption = Math.max(corruption, output.corruption.percent)
    biggest = Math.max(biggest, town.citizens)
  }
  return {
    turn: game.turn,
    cities: game.cities[nation]?.length ?? 0,
    citizens: citizensOf(game, nation).own,
    biggest,
    food,
    production,
    trade,
    science,
    tax,
    corruption,
    known: scienceOf(game, nation).known.length,
    armed: game.units.filter((unit) => unit.owner === nation && unit.weapon !== null).length,
    score: inPlay(game, nation) ? scoreOf(game, nation) : 0,
    buildingUpkeep,
    lostTrade,
    worked,
    celebrating,
    rates: [game.rates[nation]?.tax ?? 0, game.rates[nation]?.science ?? 0, game.rates[nation]?.luxury ?? 0],
    government: governmentOf(game, nation).key,
    treasury: game.treasury[nation] ?? 0,
    moodBound,
    foodBound,
    waterBound,
    freeSurplus,
    upkept,
    builtOut,
    afield: afieldOf(game, nation),
  }
}

function play(job: StudyJob): StudyResult {
  const asked = process.env.STUDY_SIZE
  const map = generateMap(mapSettings(job.seed, asked === 'standard' || asked === 'large' ? asked : 'small'))
  let ground = groundOf(map, emptyDevelopment(map))
  const roster = job.books.map((_, seat) => NATIONS[(job.shift + seat) % NATIONS.length])
  const started = startGame(ground, {
    nations: roster.map((nation) => ({ name: nation.name, color: nation.color, leader: nation.leader, personality: nation.personality })),
    player: -1,
    difficulty: FIRST_DIFFICULTY,
  })
  const empty: StudyResult = { seed: job.seed, names: job.names, played: false, turns: 0, winner: -1, superpower: false, scores: [], made: [], buildings: [], wonders: [], fights: [], captures: [], learned: [], snapshots: [] }
  if (started.units.length === 0 || started.nations.length < job.books.length) return empty
  // The nations the three bots play start knowing only what their units see, as in a game the app starts (knows.ts).
  let game: GameState = withBots(
    ground,
    { ...started, playbooks: job.books.map((book) => (isBotTable(book) ? null : book)) },
    job.books.map((book) => (isBotTable(book) ? wholeTable(book) : null)),
  )
  const seats = job.books.length
  const made: StudyResult['made'][number][] = []
  const buildings: StudyResult['buildings'][number][] = []
  const wonders: StudyResult['wonders'][number][] = []
  const fights: StudyResult['fights'][number][] = []
  const captures: StudyResult['captures'][number][] = []
  const lost: [number, number, string, number, number, ...number[]][] = []
  const learned: [number, string][][] = Array.from({ length: seats }, () => [])
  const snapshots: Snapshot[][] = Array.from({ length: seats }, () => [])
  const knownCount = Array.from({ length: seats }, (_, nation) => scienceOf(game, nation).known.length)
  let turn = 0
  for (; turn < job.maxTurns && winnerOf(game) === null; turn++) {
    game = { ...game, turn }
    if (turn % 25 === 0) for (let nation = 0; nation < seats; nation++) snapshots[nation].push(snapshotOf(ground, game, nation))
    for (let nation = 0; nation < seats && winnerOf(game) === null; nation++) {
      if (!inPlay(game, nation)) continue
      const before = game
      const idsBefore = new Set(game.units.map((unit) => unit.id))
      const citiesBefore = game.cities.map((held) => new Set(held))
      if (turn > 0 || nation > 0) {
        const began = startSide(ground, game, nation)
        for (const event of began.events) {
          if (event.kind !== 'unpaid' && event.kind !== 'homeless' && event.kind !== 'hungry') continue
          // Whether the city that lost it was in disorder as the turn began: one in disorder makes nothing to pay with.
          const was = event.kind === 'homeless' ? undefined : townAt(game, event.hex)
          const why = was ? outputOf(ground, game, was) : null
          lost.push([turn, nation, event.kind, unitCost(event.unit.soldier, event.unit.weapon), was && inDisorder(ground, game, was) ? 1 : 0, ...(why && was ? [was.citizens, why.units, why.production + why.units - why.unpaid, why.corruption.production, why.settlers, event.unit.hex === was.hex ? 1 : 0] : [])])
        }
        game = began.game
        ground = began.ground
      }
      const age = ageOfNation(game, nation)
      const cityAt = ground.development.cityAt
      const side = playSide(ground, game, nation)
      for (const step of side.steps) {
        if (step.kind !== 'fight') continue
        const report = step.report
        if (report.intercepted) continue
        const inCity = cityAt[report.hex] >= 0 ? 1 : 0
        const town = inCity ? townAt(step.game, report.hex) ?? townAt(game, report.hex) : null
        fights.push([
          turn,
          report.attacker.owner,
          keyOf(report.attacker),
          report.attacker.training,
          keyOf(report.defender),
          report.defender.training,
          inCity,
          town ? (town.buildings[11] ?? 0) : 0,
          ground.map.terrain[report.hex],
          Math.round(report.chance * 1000) / 1000,
          report.won ? 1 : 0,
          age,
          unitCost(report.attacker.soldier, report.attacker.weapon),
          unitCost(report.defender.soldier, report.defender.weapon),
          Math.max(0, report.destroyed.length - 1),
        ])
      }
      ground = side.ground
      game = restSide(side.game, nation)
      // What was made, finished and learned in this nation's turn.
      for (const unit of game.units) {
        if (unit.owner === nation && !idsBefore.has(unit.id)) made.push([turn, nation, soldierDef(unit.soldier).key, unit.weapon === null ? '' : unitWeaponKey(unit), unitCost(unit.soldier, unit.weapon), age])
      }
      for (const hex of game.cities[nation] ?? []) {
        const now = townAt(game, hex)
        const then = townAt(before, hex)
        if (!now || !then || !citiesBefore[nation].has(hex)) continue
        now.buildings.forEach((count, id) => {
          if (count > (then.buildings[id] ?? 0)) buildings.push([turn, nation, id])
        })
      }
      game.wonders.forEach((hex, id) => {
        if (hex >= 0 && before.wonders[id] < 0) wonders.push([turn, nation, id])
      })
      // Cities taken or razed by this nation.
      for (let other = 0; other < seats; other++) {
        if (other === nation) continue
        for (const hex of citiesBefore[other]) {
          if ((game.cities[other] ?? []).includes(hex)) continue
          const taken = (game.cities[nation] ?? []).includes(hex)
          captures.push([turn, nation, other, taken ? (townAt(game, hex)?.citizens ?? 0) : 0, taken ? 0 : 1])
        }
      }
      const known = scienceOf(game, nation).known
      if (known.length > knownCount[nation]) {
        for (const key of known.slice(knownCount[nation])) learned[nation].push([turn, key])
        knownCount[nation] = known.length
      }
    }
  }
  for (let nation = 0; nation < seats; nation++) snapshots[nation].push(snapshotOf(ground, game, nation))
  const winner = winnerOf(game) ?? -1
  return {
    seed: job.seed,
    names: job.names,
    played: true,
    turns: turn,
    winner,
    superpower: winner >= 0 && wonAsSuperpower(game),
    scores: game.nations.map((_, nation) => (inPlay(game, nation) ? scoreOf(game, nation) : 0)),
    made,
    buildings,
    wonders,
    fights,
    captures,
    lost,
    learned,
    snapshots,
  }
}

async function main(): Promise<void> {
  const size = Math.max(1, Math.floor(Number(process.argv[2] ?? 8)) || 8)
  const games = Math.max(1, Math.floor(Number(process.argv[3] ?? 16)) || 16)
  const out = process.argv[4] ?? ''
  const files = process.argv.slice(5)
  if (!out || files.length === 0) {
    console.error('Use: node tools/study.ts <workers> <games> <out.json> <table> [table] [table] [table]')
    process.exit(1)
  }
  const books = files.map((file) => JSON.parse(readFileSync(file, 'utf8')) as BotTable | Playbook)
  const names = files.map((file) => file.replace(/^.*\//, '').replace(/\.json$/, ''))
  const label = process.env.STUDY_SEED ?? 'study'
  const seats = Math.max(2, Math.floor(Number(process.env.STUDY_NATIONS ?? 4)) || 4)
  const jobs: StudyJob[] = Array.from({ length: games }, (_, game) => ({
    seed: `${label}-${game}`,
    shift: game,
    books: Array.from({ length: seats }, (__, seat) => books[(seat + game) % books.length]),
    names: Array.from({ length: seats }, (__, seat) => names[(seat + game) % books.length]),
    maxTurns: Number(process.env.STUDY_TURNS ?? 600),
  }))
  const began = Date.now()
  const workers = pool<StudyJob, StudyResult>(size, new URL(import.meta.url))
  const results = await workers.run(jobs)
  await workers.close()
  const kept = results.filter((one): one is StudyResult => one !== null && one.played)
  writeFileSync(out, JSON.stringify(kept))
  console.log(`${kept.length} of ${games} games played in ${Math.round((Date.now() - began) / 1000)} s; written to ${out}.`)
}

if (!isMainThread) serve<StudyJob, StudyResult>(play)
else await main()
