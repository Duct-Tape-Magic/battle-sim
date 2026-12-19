// With one player in every seat: when its games end, and with what weapons.
//   node eras.ts <games> <workers> <playbook json>...
// (The first lines below are those of rules.ts; no patch is given here.)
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
const patch = {}
for (const [key, change] of Object.entries(patch.weapons ?? {})) Object.assign(WEAPONS.find((one) => one.key === key), change)
for (const [key, change] of Object.entries(patch.discoveries ?? {})) Object.assign(DISCOVERIES.find((one) => one.key === key), change)
for (const [id, change] of Object.entries(patch.soldiers ?? {})) Object.assign(SOLDIERS[Number(id)], change)
for (const [id, change] of Object.entries(patch.buildings ?? {})) Object.assign(BUILDINGS[Number(id)], change)
// "builds": a building every personality puts first on its list.
if (patch.builds !== undefined) for (const one of PERSONALITIES) one.builds = [patch.builds, ...one.builds.filter((id) => id !== patch.builds)]

const AGE = Object.fromEntries(DISCOVERIES.map((one) => [one.key, one.age]))
const ageOf = (weapon) => (weapon && weapon.discovery ? AGE[weapon.discovery] : 0)
const LAND = new Set(['hand', 'horse', 'artillery', 'vehicle'])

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
  const land = game.units.filter((unit) => unit.owner === lead && !isUnarmed(unit) && isLandUnit(unit))
  const fifth = (units) => {
    const ages = units.map((unit) => ageOf(unitWeapon(unit))).sort((a, b) => b - a)
    return ages.length > 0 ? ages[Math.floor(ages.length / 5)] : 0
  }
  const age = fifth(land)
  // The same of its units outside its cities: a player that keeps old weapons on its walls is not counted early for that.
  const held = new Set(game.cities[lead] ?? [])
  const afield = land.filter((unit) => !held.has(unit.hex))
  const field = afield.length >= 3 ? fifth(afield) : age
  // And the latest land weapon it knows how to make.
  const knows = new Set(game.science[lead]?.known ?? [])
  const reach = Math.max(0, ...WEAPONS.filter((one) => LAND.has(one.kind) && one.discovery && knows.has(one.discovery)).map((one) => AGE[one.discovery]))
  return { winner, turns: turn, cities, age, field, reach, known: game.science[lead]?.known.length ?? 0 }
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
  const games = Number(process.argv[2] ?? 80)
  const workers = Array.from({ length: Number(process.argv[3] ?? 7) }, () => new Worker(new URL(import.meta.url), { workerData: {} }))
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
  for (const file of process.argv.slice(4)) {
    const book = JSON.parse(readFileSync(file.startsWith('/') ? file : ROOT + file, 'utf8'))
    const jobs = []
    for (let world = 0; world < games; world++) jobs.push({ seed: `rules-self-${world}`, size: 'small', shift: world, books: [book, book, book, book] })
    const all = await run(jobs)
    const played = all.filter((one) => one && !one.error)
    const broken = all.filter((one) => one && one.error)
    if (broken.length > 0) console.log(`${broken.length} games broke: ${broken[0].error}`)
    const turns = played.map((one) => one.turns).sort((a, b) => a - b)
    const at = (share) => turns[Math.min(turns.length - 1, Math.floor(turns.length * share))]
    const pc = (n) => `${Math.round((100 * n) / Math.max(1, played.length))}%`
    const won = played.filter((one) => one.winner >= 0)
    console.log(`${file} in every seat: ${played.length} games of four nations.`)
    const split = (of) => `early ${pc(played.filter((one) => of(one) <= 3).length)}, middle ${pc(played.filter((one) => of(one) === 4 || of(one) === 5).length)}, modern ${pc(played.filter((one) => of(one) >= 6).length)}`
    console.log(`  Weapons of the winner (or the leader) at the end: ${split((one) => one.age)}.`)
    console.log(`  Of its units outside its cities: ${split((one) => one.field)}. The latest land weapon it can make: ${split((one) => one.reach)}.`)
    console.log(`  Turns: a tenth over by ${at(0.1)}, a quarter by ${at(0.25)}, half by ${at(0.5)}, three quarters by ${at(0.75)}, nine in ten by ${at(0.9)}. No winner by 600: ${pc(played.length - won.length)}.`)
    console.log(`  Won before turn 200: ${pc(won.filter((one) => one.turns < 200).length)}; turns 200 to 399: ${pc(won.filter((one) => one.turns >= 200 && one.turns < 400).length)}; turns 400 to 599: ${pc(won.filter((one) => one.turns >= 400).length)}. The winner or leader knows ${(played.reduce((sum, one) => sum + one.known, 0) / Math.max(1, played.length)).toFixed(1)} discoveries at the end.`)
  }
  await Promise.all(workers.map((worker) => worker.terminate()))
}
