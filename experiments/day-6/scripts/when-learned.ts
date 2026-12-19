// With one player in every seat: when its nations change government, and how their cities grow before and after.
//   node growth.ts <games> <workers> <playbook json>...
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
import { governmentOf } from '../../../src/engine/city/government.ts'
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
const WATER = BUILDINGS.findIndex((one) => one.key === 'waterworks' || one.name === 'Waterworks')

const STEP = 25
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
  // For each nation: the turn it first had each government, and at every 25th turn its government, cities and citizens.
  const first = game.nations.map(() => [0, -1, -1, -1])
  const when = game.nations.map(() => ({}))
  const marks = game.nations.map(() => [])
  let turn = 0
  for (; turn < 600 && winnerOf(game) === null; turn++) {
    game = { ...game, turn }
    for (let nation = 0; nation < game.nations.length; nation++) {
      if (!inPlay(game, nation)) continue
      const rule = governmentOf(game, nation).id
      if (first[nation][rule] < 0) first[nation][rule] = turn
      for (const key of game.science[nation]?.known ?? []) if (when[nation][key] === undefined) when[nation][key] = turn
      if (turn % STEP === 0) {
        const sizes = game.towns.filter((town) => (game.cities[nation] ?? []).includes(town.hex)).map((town) => town.citizens)
        marks[nation].push({ turn, rule, sizes })
      }
    }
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
  return { winner: winnerOf(game) ?? -1, turns: turn, first, marks, when }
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
    const TECHS = (process.env.TECHS ?? '').split(',')
    const nations = played.flatMap((one) => one.when)
    console.log(`${file} in every seat: ${played.length} games, ${nations.length} nations. When a nation learns a discovery (of the nations that do):`)
    for (const key of TECHS) {
      const turns = nations.filter((one) => one[key] !== undefined).map((one) => one[key]).sort((x, y) => x - y)
      const at = (share) => turns[Math.min(turns.length - 1, Math.floor(turns.length * share))]
      console.log(`  ${key.padEnd(16)} ${String(Math.round((100 * turns.length) / nations.length)).padStart(3)}% of nations; a quarter by turn ${at(0.25)}, half by ${at(0.5)}, three quarters by ${at(0.75)}.`)
    }
  }
  await Promise.all(workers.map((worker) => worker.terminate()))
}
