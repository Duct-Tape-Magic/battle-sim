// Scratch: under a change to the game's figures, which of a menu of ways to play does best, and when and
// with what weapons its games end.
//   node rules.ts '<patch json>' [games per pair] [games of the best against itself] [nations] [size]
// The patch: { "weapons": { "spear": { "defense": 4 } }, "soldiers": { "1": { "attackPercent": 25 } }, "buildings": { "11": { "cost": 30 } } }
import { readFileSync } from 'node:fs'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { BUILDINGS } from '../../../src/data/buildings.ts'
import { DISCOVERIES } from '../../../src/data/discoveries.ts'
import { FIRST_DIFFICULTY, NATIONS, PERSONALITIES } from '../../../src/data/nations.ts'
import { SOLDIERS } from '../../../src/data/soldiers.ts'
import { WEAPONS } from '../../../src/data/weapons.ts'
import { playSide } from '../../../src/engine/ai/skirmishAi.ts'
import { startSide } from '../../../src/engine/city/turn.ts'
import { groundOf, inPlay, restSide, winnerOf } from '../../../src/engine/game/game.ts'
import { startGame } from '../../../src/engine/game/start.ts'
import { emptyDevelopment } from '../../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../../src/engine/map/generator.ts'
import { isLandUnit, isUnarmed, unitWeapon } from '../../../src/engine/units/unit.ts'

const ROOT = decodeURIComponent(new URL('../../../', import.meta.url).pathname)
const patch = JSON.parse((isMainThread ? process.argv[2] : workerData.patch) || '{}')
for (const [key, change] of Object.entries(patch.weapons ?? {})) Object.assign(WEAPONS.find((one) => one.key === key), change)
for (const [key, change] of Object.entries(patch.discoveries ?? {})) Object.assign(DISCOVERIES.find((one) => one.key === key), change)
for (const [id, change] of Object.entries(patch.soldiers ?? {})) Object.assign(SOLDIERS[Number(id)], change)
for (const [id, change] of Object.entries(patch.buildings ?? {})) Object.assign(BUILDINGS[Number(id)], change)
// "builds": a building every personality puts first on its list.
if (patch.builds !== undefined) for (const one of PERSONALITIES) one.builds = [patch.builds, ...one.builds.filter((id) => id !== patch.builds)]

const AGE = Object.fromEntries(DISCOVERIES.map((one) => [one.key, one.age]))
const ageOf = (weapon) => (weapon && weapon.discovery ? AGE[weapon.discovery] : 0)

function play(job) {
  const map = generateMap(mapSettings(job.seed, job.size))
  let ground = groundOf(map, emptyDevelopment(map))
  const roster = job.books.map((_, seat) => NATIONS[(job.shift + seat) % NATIONS.length])
  const started = startGame(ground, {
    nations: roster.map((nation) => ({ name: nation.name, color: nation.color, leader: nation.leader, personality: nation.personality })),
    player: -1,
    difficulty: FIRST_DIFFICULTY,
  })
  if (started.units.length === 0 || started.nations.length < job.books.length) return null
  let game = { ...started, playbooks: job.books }
  let turn = 0
  for (; turn < 600 && winnerOf(game) === null; turn++) {
    game = { ...game, turn }
    for (let nation = 0; nation < game.nations.length && winnerOf(game) === null; nation++) {
      if (!inPlay(game, nation)) continue
      if (turn > 0 || nation > 0) {
        const began = startSide(ground, game, nation)
        game = began.game
        ground = began.ground
      }
      const side = playSide(ground, game, nation)
      ground = side.ground
      game = restSide(side.game, nation)
    }
  }
  const cities = game.nations.map((_, nation) => game.cities[nation]?.length ?? 0)
  const winner = winnerOf(game) ?? -1
  // The nation that won, or the one with most cities: the age of the weapons a fifth of its army or more carries.
  const lead = winner >= 0 ? winner : cities.indexOf(Math.max(...cities))
  const army = game.units.filter((unit) => unit.owner === lead && !isUnarmed(unit) && isLandUnit(unit)).map((unit) => ageOf(unitWeapon(unit))).sort((a, b) => b - a)
  const age = army.length > 0 ? army[Math.floor(army.length / 5)] : 0
  return { winner, turns: turn, cities, age, known: game.science[lead]?.known.length ?? 0 }
}

if (!isMainThread) {
  parentPort.on('message', (job) => {
    let result = null
    try {
      result = play(job)
    } catch (error) {
      result = { error: String(error) }
    }
    parentPort.postMessage({ id: job.id, result })
  })
} else {
  const pairGames = Number(process.argv[3] ?? 120)
  const selfGames = Number(process.argv[4] ?? 200)
  const nations = Number(process.argv[5] ?? 4)
  const size = process.argv[6] ?? 'small'
  const base = JSON.parse(readFileSync(ROOT + (process.env.BASE ?? 'players/day-2-start.json'), 'utf8'))
  const guards = (n) => base.minds.map((mind) => ({ ...mind, garrison: n }))
  const pikes = ['city=defender:pike', 'horse-and-javelin', 'lance', 'rifle', 'tank']
  const menu = {
    'rush, one guard': base,
    'rush, two guards': { ...base, minds: guards(2) },
    'pikes first, one guard': { ...base, goals: pikes },
    'pikes first, two guards': { ...base, minds: guards(2), goals: pikes },
    'no horse: pikes, rifles, tanks, two guards': { ...base, minds: guards(2), goals: ['city=defender:pike', 'rifle', 'tank'] },
  }
  const names = Object.keys(menu)
  const workers = Array.from({ length: Number(process.env.WORKERS ?? 7) }, () => new Worker(new URL(import.meta.url), { workerData: { patch: process.argv[2] } }))
  const run = (jobs) =>
    new Promise((resolve) => {
      const out = []
      let next = 0
      let done = 0
      if (jobs.length === 0) resolve(out)
      for (const worker of workers) {
        worker.removeAllListeners('message')
        const give = () => {
          if (next < jobs.length) worker.postMessage({ ...jobs[next], id: next++ })
        }
        worker.on('message', (message) => {
          out[message.id] = message.result
          if (++done === jobs.length) resolve(out)
          else give()
        })
        give()
      }
    })
  const seats = (even, odd) => Array.from({ length: nations }, (_, seat) => (seat % 2 === 0 ? even : odd))
  const scoreOf = (result, mine) => {
    if (result.winner >= 0) return mine.includes(result.winner) ? 1 : 0
    const all = result.cities.reduce((sum, count) => sum + count, 0)
    return all === 0 ? 0.5 : mine.reduce((sum, seat) => sum + (result.cities[seat] ?? 0), 0) / all
  }
  const jobs = []
  const tags = []
  for (let a = 0; a < names.length; a++) {
    for (let b = a + 1; b < names.length; b++) {
      for (let world = 0; world * 2 < pairGames; world++) {
        jobs.push({ seed: `rules-${world}`, size, shift: world, books: seats(menu[names[a]], menu[names[b]]) })
        tags.push({ a, b, first: 0 })
        jobs.push({ seed: `rules-${world}`, size, shift: world, books: seats(menu[names[b]], menu[names[a]]) })
        tags.push({ a, b, first: 1 })
      }
    }
  }
  const results = await run(jobs)
  const sum = names.map(() => names.map(() => 0))
  const count = names.map(() => names.map(() => 0))
  results.forEach((result, at) => {
    if (!result || result.error) return
    const { a, b, first } = tags[at]
    const mine = Array.from({ length: nations }, (_, seat) => seat).filter((seat) => seat % 2 === first)
    const score = scoreOf(result, mine)
    sum[a][b] += score
    count[a][b]++
    sum[b][a] += 1 - score
    count[b][a]++
  })
  const broken = results.filter((one) => one && one.error)
  if (broken.length > 0) console.log(`${broken.length} games broke: ${broken[0].error}`)
  const mean = names.map((_, a) => {
    const others = names.map((_, b) => (a === b ? null : sum[a][b] / Math.max(1, count[a][b]))).filter((one) => one !== null)
    return others.reduce((total, one) => total + one, 0) / others.length
  })
  const order = names.map((_, a) => a).sort((a, b) => mean[b] - mean[a])
  console.log(`PATCH ${process.argv[2] || '{}'}  (${nations} nations, ${size})`)
  for (const a of order) console.log(`  ${mean[a].toFixed(3)}  ${names[a].padEnd(44)} ${names.map((_, b) => (a === b ? '  -  ' : (sum[a][b] / Math.max(1, count[a][b])).toFixed(3))).join(' ')}`)
  const report = (label, played) => {
    const turns = played.map((one) => one.turns).sort((a, b) => a - b)
    const at = (share) => turns[Math.min(turns.length - 1, Math.floor(turns.length * share))]
    const pc = (n) => `${Math.round((100 * n) / Math.max(1, played.length))}%`
    const early = played.filter((one) => one.age <= 3).length
    const middle = played.filter((one) => one.age === 4 || one.age === 5).length
    const modern = played.filter((one) => one.age >= 6).length
    console.log(`  ${label}: ${played.length} games. Weapons of the winner at the end: early ${pc(early)}, middle ${pc(middle)}, modern ${pc(modern)}.`)
    console.log(`    Turns: a tenth over by ${at(0.1)}, a quarter by ${at(0.25)}, half by ${at(0.5)}, three quarters by ${at(0.75)}, nine in ten by ${at(0.9)}. No winner by 600: ${pc(played.filter((one) => one.winner < 0).length)}.`)
  }
  report('All games of the menu', results.filter((one) => one && !one.error))
  for (const a of order.slice(0, 2)) {
    const self = []
    for (let world = 0; world < selfGames; world++) self.push({ seed: `rules-self-${world}`, size, shift: world, books: seats(menu[names[a]], menu[names[a]]) })
    report(`"${names[a]}" against itself`, (await run(self)).filter((one) => one && !one.error))
  }
  await Promise.all(workers.map((worker) => worker.terminate()))
}
