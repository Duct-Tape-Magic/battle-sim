// With one player in every seat: how large its cities grow.
//   node sizes.ts <games> <workers> <playbook json>...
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
const WATER = BUILDINGS.findIndex((one) => one.key === 'waterworks' || one.name === 'Waterworks')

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
  const marks = {}
  let turn = 0
  for (; turn < 600 && winnerOf(game) === null; turn++) {
    game = { ...game, turn }
    if (turn > 0 && turn % 100 === 0) marks[turn] = game.towns.map((town) => town.citizens)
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
  const waterworks = game.towns.filter((town) => town.buildings[WATER] === 1).length
  return { winner: winnerOf(game) ?? -1, turns: turn, marks, end: game.towns.map((town) => town.citizens), waterworks }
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
    const say = (label, games) => {
      const sizes = games.flat().sort((x, y) => x - y)
      if (sizes.length === 0) return
      const mean = sizes.reduce((sum, one) => sum + one, 0) / sizes.length
      const at = (share) => sizes[Math.min(sizes.length - 1, Math.floor(sizes.length * share))]
      const pc = (least) => `${Math.round((100 * sizes.filter((one) => one >= least).length) / sizes.length)}%`
      const largest = games.map((one) => Math.max(0, ...one))
      console.log(`  ${label}: ${games.length} games, ${sizes.length} cities. A city has ${mean.toFixed(1)} citizens on average; half have ${at(0.5)} or fewer, nine in ten ${at(0.9)} or fewer. 8 or more: ${pc(8)}; 10 or more: ${pc(10)}; 15 or more: ${pc(15)}; 20 or more: ${pc(20)}. The largest city of a game: ${(largest.reduce((sum, one) => sum + one, 0) / largest.length).toFixed(1)} on average, ${Math.max(...largest)} at most.`)
    }
    console.log(`${file} in every seat: ${played.length} games of four nations.`)
    for (const turn of [100, 200, 300, 400, 500]) say(`Turn ${turn}`, played.filter((one) => one.marks[turn]).map((one) => one.marks[turn]))
    say('At the end, games that went to turn 600', played.filter((one) => one.turns >= 600).map((one) => one.end))
    say('At the end, all games', played.map((one) => one.end))
    console.log(`  Cities with a Waterworks at the end: ${Math.round((100 * played.reduce((sum, one) => sum + one.waterworks, 0)) / Math.max(1, played.reduce((sum, one) => sum + one.end.length, 0)))}%.`)
  }
  await Promise.all(workers.map((worker) => worker.terminate()))
}
