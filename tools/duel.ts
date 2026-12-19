/**
 * Sets two of the game's playbooks against each other and says how often
 * each wins:
 *
 *   node tools/duel.ts <first> <second> [games] [workers]
 *
 * A playbook is named `base` (version 1.0), `2` to `5` (a level of the
 * first tournament) or `marshal` (level 5). After the name can come, each with a `+`:
 *
 *   value     its units decide to attack by what a fight is worth, not by
 *             the chance to win alone
 *   stack25   they are 25% readier to attack for each unit more on a stack
 *   city25    they are 25% readier to attack a city
 *
 *   memory6   it remembers for 6 turns the units it has lost sight of
 *   aim10     it goes for one city at a time, chosen every 10 turns (needs memory)
 *   each      each unit chooses its own city by what the nation knows (needs memory)
 *   mass200   it gathers short of its objective until its Attack is 200% of the Defense it knows of (needs aim)
 *   wait10    it gathers 10 turns at most
 *   assault50 once the assault is on its units are 50% readier to attack the objective
 *   rifles    it makes straight for rifles, and then raises nothing else on land
 *   react100  a city with enemy units near wants Defense of 100% of their Attack (needs memory)
 *   alarm5    and goes on wanting it 5 turns after the threat was last seen
 *   ranger4   one unit in every 4 it raises for the field is Rangers; ranger0, none
 *   mixed     the old way: Defenders are raised for the field too, and a city wants any units, not Defenders
 *
 * as in `marshal+stack25+city25` or `marshal+memory6+aim10`. A name that
 * ends in `.json` is a playbook read from that file, such as the
 * tournament's `experiments/tourney/final.json`.
 *
 * The games are on small worlds of four nations, two seats to each
 * playbook, every world played twice with the seats changed over, and
 * played out to turn 600. Two more words after the workers change that:
 * the size of the worlds and the number of nations, as `standard 6`.
 */

import { readFileSync } from 'node:fs'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { DEFAULT_PLAYBOOK } from '../src/engine/ai/playbook.ts'
import { LEVEL_PLAYBOOKS } from './old-levels.ts'
import type { Playbook } from '../src/engine/ai/playbook.ts'
import { playMatch, sideScore } from './match.ts'
import type { MatchJob, MatchResult } from './match.ts'

declare const process: { readonly argv: readonly string[]; exit(code: number): never }

const SEATS = 4
const TURNS = 600

/** The number of the playbook each change sets. */
const NUMBERS: Readonly<Record<string, string>> = {
  stack: 'boldAtStack',
  city: 'boldAtCity',
  memory: 'memoryTurns',
  aim: 'objectiveTurns',
  mass: 'massRatio',
  wait: 'massWait',
  assault: 'assaultBold',
  react: 'reactRatio',
  alarm: 'alarmTurns',
  ranger: 'rangersEvery',
}

function bookOf(name: string): Playbook | null {
  if (name.endsWith('.json')) return JSON.parse(readFileSync(name, 'utf8')) as Playbook
  const [table, ...changes] = name.toLowerCase().split('+')
  const level = table === 'base' ? 0 : table === 'marshal' ? 4 : Number(table) - 1
  let book: Playbook | undefined = table === 'base' ? DEFAULT_PLAYBOOK : LEVEL_PLAYBOOKS[level]
  if (!book) return null
  for (const change of changes) {
    const number = /^(stack|city|memory|aim|mass|wait|assault|react|alarm|ranger)(\d+)$/.exec(change)
    if (change === 'value') book = { ...book, byValue: true }
    else if (change === 'mixed') book = { ...book, mixed: true }
    else if (change === 'each') book = { ...book, unitAim: true }
    else if (change === 'rifles') book = { ...book, rush: 'rifle' }
    else if (change.startsWith('rush:')) {
      // +rush:lance, or +rush:ranger:rifle to name the soldiers too.
      const [, first, second] = change.split(':')
      book = second ? { ...book, rush: second, rushSoldier: first } : { ...book, rush: first }
    } else if (change.startsWith('goals:')) {
      // +goals:horse-and-javelin,lance,ranger.rifle : several in order, a dot between soldier and weapon.
      book = { ...book, goals: change.slice(6).split(',').map((goal) => goal.replace('.', ':')) }
    }
    else if (number) book = { ...book, [NUMBERS[number[1]]]: Number(number[2]) }
    else return null
  }
  return book
}

if (!isMainThread) {
  parentPort?.on('message', (job: MatchJob & { id: number }) => {
    let result: MatchResult | null = null
    try {
      result = playMatch(job)
    } catch {
      result = null
    }
    parentPort?.postMessage({ id: job.id, result })
  })
} else {
  const [firstName = '', secondName = ''] = process.argv.slice(2)
  const first = bookOf(firstName)
  const second = bookOf(secondName)
  if (!first || !second) {
    console.error('Use: node tools/duel.ts <first> <second> [games] [workers], with playbooks base, 2 to 5 or marshal, and after one +value, +stack25, +city25, +memory6 or +aim10.')
    process.exit(1)
  }
  const games = Math.max(2, Math.floor(Number(process.argv[4] ?? 100)) || 100)
  const size = Math.max(1, Math.floor(Number(process.argv[5] ?? 12)) || 12)
  // A sixth and seventh word change the worlds: their size (small unless said) and how many nations (4 unless said).
  const worldSize = (process.argv[6] ?? 'small') as MatchJob['size']
  const nations = Math.max(2, Math.floor(Number(process.argv[7] ?? SEATS)) || SEATS)
  const jobs: MatchJob[] = []
  // An eighth word is the first world played (duel-<n>), so that a choice made on some worlds can be checked on others.
  for (let world = Math.max(0, Math.floor(Number(process.argv[8] ?? 0)) || 0); jobs.length < games; world++) {
    const seats = (even: Playbook, odd: Playbook): Playbook[] => Array.from({ length: nations }, (_, seat) => (seat % 2 === 0 ? even : odd))
    jobs.push({ seed: `duel-${world}`, size: worldSize, shift: world, books: seats(first, second), maxTurns: TURNS })
    jobs.push({ seed: `duel-${world}`, size: worldSize, shift: world, books: seats(second, first), maxTurns: TURNS })
  }
  const results = await new Promise<(MatchResult | null)[]>((resolve) => {
    const out: (MatchResult | null)[] = jobs.map(() => null)
    let next = 0
    let done = 0
    const workers = Array.from({ length: Math.min(size, jobs.length) }, () => new Worker(new URL(import.meta.url)))
    const end = (): void => {
      if (++done < jobs.length) return
      void Promise.all(workers.map((worker) => worker.terminate())).then(() => resolve(out))
    }
    for (const worker of workers) {
      let doing = -1
      const give = (): void => {
        doing = next < jobs.length ? next++ : -1
        if (doing >= 0) worker.postMessage({ ...jobs[doing], id: doing })
      }
      worker.on('message', (message: { id: number; result: MatchResult | null }) => {
        out[message.id] = message.result
        end()
        give()
      })
      // A worker that breaks down loses its game and takes no more.
      worker.on('error', () => {
        if (doing >= 0) end()
      })
      give()
    }
  })

  let played = 0
  let won = 0
  let lost = 0
  let score = 0
  let turns = 0
  results.forEach((result, at) => {
    if (!result || !result.played) return
    // The first playbook has the even seats in a world's first game and the odd ones in its second, however many nations play.
    const mine = Array.from({ length: nations }, (_, seat) => seat).filter((seat) => seat % 2 === at % 2)
    played++
    turns += result.turns
    score += sideScore(result, mine)
    if (result.winner >= 0) {
      if (mine.includes(result.winner)) won++
      else lost++
    }
  })
  const percent = (count: number): string => `${played > 0 ? Math.round((count / played) * 100) : 0}%`
  console.log(`${firstName} against ${secondName}: ${played} games, ${Math.round(turns / Math.max(1, played))} turns each on average.`)
  console.log(`  ${firstName} won ${won} (${percent(won)}), ${secondName} won ${lost} (${percent(lost)}), and ${played - won - lost} had no winner by turn ${TURNS}.`)
  console.log(`  Score of ${firstName}, by points (2 for a win before turn 600 ends, 1 for a win when it ends): ${(score / Math.max(1, played)).toFixed(3)} (0.500 is even).`)
}
