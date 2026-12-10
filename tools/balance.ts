/**
 * A balance round: finds numbers for the game itself, not for its players,
 * by playing games between players that stay as they are (PLAN.md,
 * decision 162).
 *
 *   node tools/balance.ts <minutes> <workers> <folder> <tuning file, or - for none> <table> <table> <table>
 *
 * The rules have no side, so winning cannot score them. What scores a
 * setting is how far its games are from three goals the user set:
 *
 * 1. an attack on a unit in a city is won 20% to 40% of the time, in every
 *    age (the levers: the Attack and Defense of the weapons of each age);
 * 2. the cities of the nation a game goes to grow all game: under 4
 *    citizens a city at turn 100, about 10 at turn 500 (the lever: Food from
 *    farmland, grassland and the sea);
 * 3. games end between turn 100 and turn 600: about 30% before the nation
 *    they go to has muskets, about 30% with muskets and no bombers, about
 *    40% with bombers (the levers: the cost of discoveries and the
 *    corruption each city too many brings).
 *
 * Every game has four nations: the three tables, and one of them a second
 * time, in turn. Each generation the setting in force and six changed ones
 * (one or two levers moved a step: half of them where the measures point,
 * half by chance) play the same 28 worlds. The best changed one, if it is
 * nearer the goals, plays 42 fresh worlds beside the setting in force, and
 * takes its place if it is nearer there too. These are few games on
 * purpose: the user asked for changes made on noisier measures.
 *
 * With 0 minutes it only measures: the setting plays 84 worlds and the
 * measures are printed. Everything is written to the folder: `progress.txt`
 * as it goes, `tuning.json` after every change, `report.json` at the end.
 */

import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { isMainThread } from 'node:worker_threads'
import { NO_TUNING } from '../src/data/tuning.ts'
import type { Tuning } from '../src/data/tuning.ts'
import { wholeTable } from '../src/engine/bots/table.ts'
import type { BotTable } from '../src/engine/bots/table.ts'
import { SIZE_TURNS } from './match.ts'
import type { MatchJob, MatchResult } from './match.ts'
import { chance } from './numbers.ts'
import { pool, serve } from './pool.ts'

declare const process: { readonly argv: readonly string[]; readonly env: Record<string, string | undefined>; exit(code: number): never }

const TRIAL = process.env.BALANCE_TRIAL === '1'
const MAX_TURNS = TRIAL ? 120 : 600
const SEATS = 4
const CANDIDATES = TRIAL ? 2 : 6
const GAMES = TRIAL ? 4 : Number(process.env.BALANCE_GAMES ?? 28)
const CONFIRM_GAMES = TRIAL ? 4 : Number(process.env.BALANCE_CONFIRM ?? 42)
const MEASURE_GAMES = TRIAL ? 4 : 84
/** An age counts toward the first goal once this many attacks on cities were made in it. */
const ATTACKS_COUNTED = TRIAL ? 1 : 15
/** A changed setting must be this much nearer the goals, as a share of how far the setting in force is, to take its place. */
const NEARER = 0.05
/** Kept back at the end, in minutes. */
const RESERVE_MINUTES = TRIAL ? 0.1 : 4

// --- The goals ---------------------------------------------------------------

const ATTACK_LOW = 0.2
const ATTACK_HIGH = 0.4
const SIZE_EARLY = 4
const SIZE_LATE = 10
/** The share of games that end before muskets, with muskets and no bombers, and with bombers. */
const ENDS: readonly number[] = [0.3, 0.3, 0.4]
const EARLIEST_END = 100

interface Measures {
  readonly games: number
  /** The share of attacks on a city that were won, by the attacker's age, and how many were made: NaN where too few. */
  readonly attack: readonly number[]
  readonly attacks: readonly number[]
  /** The mean citizens of a city of the nation the game went to, at each of `SIZE_TURNS`: NaN where no game reached it. */
  readonly sizes: readonly number[]
  /** The share of games that ended in each of the three stretches, and before turn 100; the share with a winner; the mean turns. */
  readonly ends: readonly number[]
  readonly early: number
  readonly won: number
  readonly turns: number
  /** How far from each goal, and from all three: 0 is on them. */
  readonly far: { readonly attack: number; readonly size: number; readonly end: number; readonly all: number }
}

function measuresOf(results: readonly (MatchResult | null)[]): Measures {
  const attacks = [0, 0, 0, 0, 0, 0]
  const attacksWon = [0, 0, 0, 0, 0, 0]
  const sizeSum = SIZE_TURNS.map(() => 0)
  const sizeGames = SIZE_TURNS.map(() => 0)
  const ended = [0, 0, 0]
  let games = 0
  let early = 0
  let won = 0
  let turns = 0
  for (const result of results) {
    const record = result?.record
    if (!result || !result.played || !record) continue
    games++
    turns += result.turns
    if (result.winner >= 0) won++
    if (result.turns < EARLIEST_END) early++
    ended[record.stretch]++
    record.attacks.forEach((count, age) => (attacks[age] += count))
    record.attacksWon.forEach((count, age) => (attacksWon[age] += count))
    record.sizes.forEach((size, at) => {
      if (size < 0) return
      sizeSum[at] += size
      sizeGames[at]++
    })
  }
  const attack = attacks.map((count, age) => (count >= ATTACKS_COUNTED ? attacksWon[age] / count : NaN))
  const sizes = sizeSum.map((sum, at) => (sizeGames[at] > 0 ? sum / sizeGames[at] : NaN))
  const ends = ended.map((count) => (games > 0 ? count / games : 0))
  // Goal 1: every age that was measured inside the band; a tenth outside it counts 1.
  const outside = attack.filter((rate) => !Number.isNaN(rate)).map((rate) => Math.max(0, ATTACK_LOW - rate, rate - ATTACK_HIGH) / 0.1)
  const farAttack = outside.length > 0 ? outside.reduce((sum, out) => sum + out * out, 0) / outside.length : 1
  // Goal 2: under 4 at turn 100, about 10 at turn 500, and never smaller than a hundred turns before.
  const first = sizes[0]
  const last = sizes[sizes.length - 1]
  let farSize = Number.isNaN(first) ? 0 : Math.max(0, first - SIZE_EARLY) ** 2
  farSize += Number.isNaN(last) ? 4 : ((last - SIZE_LATE) / 2.5) ** 2
  for (let at = 1; at < sizes.length; at++) if (!Number.isNaN(sizes[at]) && !Number.isNaN(sizes[at - 1])) farSize += Math.max(0, sizes[at - 1] - sizes[at]) ** 2
  // Goal 3: the three shares, and no game over before turn 100.
  const farEnd = ends.reduce((sum, share, at) => sum + ((share - ENDS[at]) / 0.15) ** 2, 0) + ((games > 0 ? early / games : 0) / 0.1) ** 2
  return {
    games,
    attack,
    attacks,
    sizes,
    ends,
    early: games > 0 ? early / games : 0,
    won: games > 0 ? won / games : 0,
    turns: games > 0 ? turns / games : 0,
    // Each goal by its root, so that one goal far off does not drown the other two.
    far: { attack: Math.sqrt(farAttack), size: Math.sqrt(farSize), end: Math.sqrt(farEnd), all: Math.sqrt(farAttack) + Math.sqrt(farSize) + Math.sqrt(farEnd) },
  }
}

const percent = (share: number): string => (Number.isNaN(share) ? ' -' : `${Math.round(share * 100)}%`)
const tenth = (value: number): string => (Number.isNaN(value) ? '-' : value.toFixed(1))

function told(measures: Measures): string {
  return (
    `city attacks won by age ${measures.attack.map(percent).join(' ')} (of ${measures.attacks.join(' ')}); ` +
    `city size at ${SIZE_TURNS.join('/')}: ${measures.sizes.map(tenth).join(' ')}; ` +
    `ends before muskets ${percent(measures.ends[0])}, between ${percent(measures.ends[1])}, with bombers ${percent(measures.ends[2])} ` +
    `(${percent(measures.won)} with a winner, ${Math.round(measures.turns)} turns a game, ${percent(measures.early)} before turn ${EARLIEST_END}); ` +
    `far ${measures.far.all.toFixed(2)} (attack ${measures.far.attack.toFixed(2)}, size ${measures.far.size.toFixed(2)}, end ${measures.far.end.toFixed(2)})`
  )
}

// --- The levers ---------------------------------------------------------------

const FACTOR_STEP = 0.1
const FACTOR_MIN = 0.4
const FACTOR_MAX = 2.5
const COST_STEP = 1.25
const COST_MIN = 0.1
const COST_MAX = 2
const CORRUPTIONS: readonly number[] = [0, 0.5, 1, 1.5, 2, 3, 4]
const FOODS: Readonly<Record<'farmFood' | 'grassFood' | 'seaFood', readonly [number, number]>> = { farmFood: [0, 2], grassFood: [-1, 1], seaFood: [0, 2] }

type Lever =
  | { readonly kind: 'attack' | 'defense'; readonly age: number }
  | { readonly kind: 'farmFood' | 'grassFood' | 'seaFood' }
  | { readonly kind: 'discoveryCost' }
  | { readonly kind: 'corruption' }

const LEVERS: readonly Lever[] = [
  ...[0, 1, 2, 3, 4, 5].map((age): Lever => ({ kind: 'attack', age })),
  ...[0, 1, 2, 3, 4, 5].map((age): Lever => ({ kind: 'defense', age })),
  { kind: 'farmFood' },
  { kind: 'grassFood' },
  { kind: 'seaFood' },
  { kind: 'discoveryCost' },
  { kind: 'corruption' },
]

const round2 = (value: number): number => Math.round(value * 100) / 100
const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value))

/** The setting with one lever moved so many steps up (or down, below nothing), and what was changed in words: '' if it could not move. */
function moved(tuning: Tuning, lever: Lever, steps: number): { tuning: Tuning; note: string } {
  if (lever.kind === 'attack' || lever.kind === 'defense') {
    const before = tuning[lever.kind][lever.age]
    const after = round2(clamp(before + steps * FACTOR_STEP, FACTOR_MIN, FACTOR_MAX))
    const list = tuning[lever.kind].map((value, age) => (age === lever.age ? after : value))
    return { tuning: { ...tuning, [lever.kind]: list }, note: after === before ? '' : `${lever.kind} of age ${lever.age + 1} x${before} to x${after}` }
  }
  if (lever.kind === 'discoveryCost') {
    const before = tuning.discoveryCost
    const after = round2(clamp(before * COST_STEP ** steps, COST_MIN, COST_MAX))
    return { tuning: { ...tuning, discoveryCost: after }, note: after === before ? '' : `discovery cost x${before} to x${after}` }
  }
  if (lever.kind === 'corruption') {
    const before = tuning.corruption
    const at = CORRUPTIONS.reduce((best, value, index) => (Math.abs(value - before) < Math.abs(CORRUPTIONS[best] - before) ? index : best), 0)
    const after = CORRUPTIONS[clamp(at + Math.sign(steps), 0, CORRUPTIONS.length - 1)]
    return { tuning: { ...tuning, corruption: after }, note: after === before ? '' : `corruption x${before} to x${after}` }
  }
  const before = tuning[lever.kind]
  const [low, high] = FOODS[lever.kind]
  const after = clamp(before + Math.sign(steps), low, high)
  const names = { farmFood: 'Food from farmland', grassFood: 'Food from grassland', seaFood: 'Food from the sea' }
  return { tuning: { ...tuning, [lever.kind]: after }, note: after === before ? '' : `${names[lever.kind]} ${before >= 0 ? '+' : ''}${before} to ${after >= 0 ? '+' : ''}${after}` }
}

/** The moves the measures point to: each a lever and the way to move it. */
function pointed(measures: Measures, random: () => number): { lever: Lever; steps: number }[] {
  const moves: { lever: Lever; steps: number }[] = []
  // Goal 1: the age furthest outside the band. Too many attacks won: weaker Attack or stronger Defense in that age.
  let worst = -1
  let out = 0
  measures.attack.forEach((rate, age) => {
    if (Number.isNaN(rate)) return
    const beyond = rate > ATTACK_HIGH ? rate - ATTACK_HIGH : rate < ATTACK_LOW ? rate - ATTACK_LOW : 0
    if (Math.abs(beyond) > Math.abs(out)) {
      out = beyond
      worst = age
    }
  })
  if (worst >= 0) {
    const steps = clamp(Math.round(Math.abs(out) / 0.08), 1, 3)
    const up = out > 0
    moves.push(random() < 0.5 ? { lever: { kind: 'defense', age: worst }, steps: up ? steps : -steps } : { lever: { kind: 'attack', age: worst }, steps: up ? -steps : steps })
  }
  // Goal 2: too small late, more Food; too large early, less from the grass.
  const first = measures.sizes[0]
  const last = measures.sizes[measures.sizes.length - 1]
  if (!Number.isNaN(first) && first > SIZE_EARLY) moves.push({ lever: { kind: 'grassFood' }, steps: -1 })
  else if (Number.isNaN(last) || last < SIZE_LATE - 1) moves.push({ lever: { kind: (['farmFood', 'seaFood', 'grassFood'] as const)[Math.floor(random() * 3)] }, steps: 1 })
  else if (last > SIZE_LATE + 1) moves.push({ lever: { kind: (['farmFood', 'seaFood'] as const)[Math.floor(random() * 2)] }, steps: -1 })
  // Goal 3: too few games with bombers, cheaper discoveries; too few over before muskets, less corruption, so that a conqueror keeps what it takes.
  if (measures.ends[2] < ENDS[2] - 0.08) moves.push({ lever: { kind: 'discoveryCost' }, steps: -1 })
  else if (measures.ends[2] > ENDS[2] + 0.08) moves.push({ lever: { kind: 'discoveryCost' }, steps: 1 })
  if (measures.ends[0] < ENDS[0] - 0.08) moves.push({ lever: { kind: 'corruption' }, steps: -1 })
  else if (measures.ends[0] > ENDS[0] + 0.08) moves.push({ lever: { kind: 'corruption' }, steps: 1 })
  return moves
}

// --- The round ------------------------------------------------------------------

const read = (file: string): BotTable => wholeTable(JSON.parse(readFileSync(file, 'utf8')) as BotTable)

async function main(): Promise<void> {
  const minutes = Number(process.argv[2] ?? -1)
  const size = Math.max(1, Math.floor(Number(process.argv[3] ?? 12)) || 12)
  const folder = process.argv[4] ?? ''
  const tuningFile = process.argv[5] ?? '-'
  const files = process.argv.slice(6)
  if (!(minutes >= 0) || !folder || files.length < 1) {
    console.error('Use: node tools/balance.ts <minutes> <workers> <folder> <tuning file, or - for none> <table> <table> <table>')
    process.exit(1)
  }
  const tables = files.map(read)
  let tuning: Tuning = { ...NO_TUNING, ...(tuningFile === '-' ? {} : (JSON.parse(readFileSync(tuningFile, 'utf8')) as Partial<Tuning>)) }
  const dir = new URL(`../${TRIAL ? 'balance-trial' : folder}/`, import.meta.url)
  mkdirSync(dir, { recursive: true })
  const say = (line: string): void => {
    console.log(line)
    appendFileSync(new URL('progress.txt', dir), `${line}\n`)
  }
  const began = Date.now()
  const deadline = began + minutes * 60000
  let games = 0

  /** The games of some worlds: four nations, the tables in turn. */
  const jobsOf = (label: string, count: number): MatchJob[] =>
    Array.from({ length: count }, (_, game) => ({
      seed: `${label}-${game}`,
      size: 'small' as const,
      shift: game,
      books: Array.from({ length: SEATS }, (__, seat) => tables[(seat + game) % tables.length]),
      maxTurns: MAX_TURNS,
      record: true,
    }))
  /** Play some worlds under a setting: its own workers, which read the setting as they start. */
  const play = async (setting: Tuning, label: string, count: number): Promise<Measures> => {
    const workers = pool(size, new URL(import.meta.url), { ...process.env, BATTLE_SIM_TUNING: JSON.stringify(setting) })
    const results = await workers.run(jobsOf(label, count))
    await workers.close()
    const measures = measuresOf(results)
    games += measures.games
    return measures
  }
  const save = (): void => writeFileSync(new URL('tuning.json', dir), `${JSON.stringify(tuning, null, 2)}\n`)

  say(`Started ${new Date(began).toISOString()} for ${minutes} minutes on ${size} workers: ${files.join(', ')}; setting ${JSON.stringify(tuning)}.`)
  save()
  if (minutes === 0) {
    const measures = await play(tuning, 'measure', MEASURE_GAMES)
    say(`Measured over ${measures.games} games: ${told(measures)}.`)
    writeFileSync(new URL('report.json', dir), `${JSON.stringify({ tables: files, tuning, measures }, null, 2)}\n`)
    return
  }

  const steps: { generation: number; changes: string; before: number; after: number }[] = []
  const history: { generation: number; measures: Measures }[] = []
  for (let generation = 1; Date.now() < deadline - RESERVE_MINUTES * 60000; generation++) {
    const random = chance(generation * 104729 + 7)
    const label = `balance-${began}-${generation}`
    const now = await play(tuning, label, GAMES)
    history.push({ generation, measures: now })
    // Half the changed settings move where the measures point, the rest by chance; each one or two levers.
    const hints = pointed(now, random)
    const candidates: { tuning: Tuning; changes: string }[] = []
    for (let tries = 0; candidates.length < CANDIDATES && tries < 200; tries++) {
      const guided = candidates.length < CANDIDATES / 2 && hints.length > 0
      let setting = tuning
      const notes: string[] = []
      const count = 1 + Math.floor(random() * 2)
      for (let k = 0; k < count; k++) {
        const move = guided
          ? hints[Math.floor(random() * hints.length)]
          : { lever: LEVERS[Math.floor(random() * LEVERS.length)], steps: (random() < 0.5 ? -1 : 1) * (1 + Math.floor(random() * 2)) }
        const next = moved(setting, move.lever, move.steps)
        if (next.note === '') continue
        setting = next.tuning
        notes.push(next.note)
      }
      const changes = notes.join(', ')
      if (notes.length > 0 && !candidates.some((one) => one.changes === changes)) candidates.push({ tuning: setting, changes })
    }
    const tried: { tuning: Tuning; changes: string; measures: Measures }[] = []
    for (const candidate of candidates) tried.push({ ...candidate, measures: await play(candidate.tuning, label, GAMES) })
    tried.sort((a, b) => a.measures.far.all - b.measures.far.all)
    const best = tried[0]
    let line = `Generation ${generation}: ${told(now)}. Best changed setting ${best ? best.measures.far.all.toFixed(2) : '-'}; ${games} games, ${Math.round((Date.now() - began) / 60000)} min.`
    if (best && best.measures.far.all < now.far.all) {
      const fresh = `confirm-${began}-${generation}`
      const held = await play(tuning, fresh, CONFIRM_GAMES)
      const again = await play(best.tuning, fresh, CONFIRM_GAMES)
      if (again.far.all < held.far.all * (1 - NEARER)) {
        tuning = best.tuning
        steps.push({ generation, changes: best.changes, before: held.far.all, after: again.far.all })
        save()
        line += ` New setting (far ${held.far.all.toFixed(2)} to ${again.far.all.toFixed(2)} over ${again.games} games): ${best.changes}.`
      } else {
        line += ` Not confirmed (${best.changes}: ${held.far.all.toFixed(2)} to ${again.far.all.toFixed(2)}).`
      }
    }
    say(line)
  }
  save()
  say(`${steps.length} changes of setting in ${games} games and ${Math.round((Date.now() - began) / 60000)} minutes. Setting: ${JSON.stringify(tuning)}.`)
  writeFileSync(new URL('report.json', dir), `${JSON.stringify({ tables: files, minutes, games, tuning, steps, history }, null, 2)}\n`)
}

if (!isMainThread) serve()
else await main()
