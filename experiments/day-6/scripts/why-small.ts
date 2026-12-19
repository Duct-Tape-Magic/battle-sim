// With one player in every seat: what holds its cities from growing.
//   node why-small.ts <games> <workers> <playbook json>...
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
import { canGrow, outputOf, yieldFor } from '../../../src/engine/city/city.ts'
import { Building } from '../../../src/data/buildings.ts'
import { Improvement } from '../../../src/data/improvements.ts'
import { Soldier } from '../../../src/data/soldiers.ts'
import { groundOf, inPlay, restSide, winnerOf } from '../../../src/engine/game/game.ts'
import { startGame } from '../../../src/engine/game/start.ts'
import { emptyDevelopment } from '../../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../../src/engine/map/generator.ts'
import { isLandUnit, isSettlers, isUnarmed, unitWeapon } from '../../../src/engine/units/unit.ts'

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
const FARM = Improvement.Farmland
const SETTLERS = Soldier.Settlers
const TEMPLE = Building.Temple
const WATER = BUILDINGS.findIndex((one) => one.key === 'waterworks' || one.name === 'Waterworks')

const MARKS = [150, 250, 350, 450, 550]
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
    if (MARKS.includes(turn)) {
      const rows = []
      const settlers = game.units.filter((unit) => isSettlers(unit)).length
      for (const town of game.towns) {
        const out = outputOf(ground, game, town)
        const gives = out.worked.map((hex) => yieldFor(ground, town, hex))
        rows.push({
          citizens: town.citizens,
          surplus: out.surplus,
          fed: out.settlers,
          entertainers: out.mood.entertainers + out.mood.taxmen + out.mood.scientists,
          unhappy: out.mood.unhappy,
          content: out.mood.content,
          happy: out.mood.happy,
          worked: out.worked.length,
          farmed: out.worked.filter((hex) => ground.development.improvements[hex] === FARM).length,
          rich: gives.filter((one) => one.food >= 3).length,
          food: gives.reduce((sum, one) => sum + one.food, 0),
          settlersOrder: town.build && town.build.kind === 'unit' && town.build.soldier === SETTLERS ? 1 : 0,
          capped: canGrow(town) ? 0 : 1,
          temple: town.buildings[TEMPLE] === 1 ? 1 : 0,
        })
      }
      marks[turn] = { rows, settlers, nations: game.nations.filter((_, nation) => inPlay(game, nation)).length }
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
  return { winner: winnerOf(game) ?? -1, turns: turn, marks }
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
    console.log(`${file} in every seat: ${played.length} games of four nations.`)
    for (const turn of MARKS) {
      const games = played.filter((one) => one.marks[turn])
      const rows = games.flatMap((one) => one.marks[turn].rows)
      if (rows.length < 50) continue
      const mean = (of) => rows.reduce((sum, row) => sum + of(row), 0) / rows.length
      const pc = (test) => `${Math.round((100 * rows.filter(test).length) / rows.length)}%`
      const sum = (of) => rows.reduce((total, row) => total + of(row), 0)
      console.log(`  Turn ${turn}: ${games.length} games, ${rows.length} cities, ${(sum(() => 1) / games.reduce((total, one) => total + one.marks[turn].nations, 0)).toFixed(1)} a nation; ${(games.reduce((total, one) => total + one.marks[turn].settlers, 0) / games.reduce((total, one) => total + one.marks[turn].nations, 0)).toFixed(1)} Settlers a nation.`)
      console.log(`      A city: ${mean((row) => row.citizens).toFixed(2)} citizens, ${mean((row) => row.worked).toFixed(2)} working the land (${mean((row) => row.farmed).toFixed(2)} on farmland, ${mean((row) => row.rich).toFixed(2)} on a hex of 3 Food or more), ${mean((row) => row.entertainers).toFixed(2)} specialists; ${mean((row) => row.unhappy).toFixed(2)} unhappy, ${mean((row) => row.content).toFixed(2)} content, ${mean((row) => row.happy).toFixed(2)} happy.`)
      console.log(`      Food left over a turn: ${mean((row) => row.surplus).toFixed(2)} on average; none or less in ${pc((row) => row.surplus <= 0)} of cities, 1 in ${pc((row) => row.surplus === 1)}, 2 in ${pc((row) => row.surplus === 2)}, 3 or more in ${pc((row) => row.surplus >= 3)}. Food from a worked hex: ${(sum((row) => row.food) / Math.max(1, sum((row) => row.worked))).toFixed(2)}. Settlers eat ${mean((row) => row.fed).toFixed(2)} a city.`)
      console.log(`      Building Settlers now: ${pc((row) => row.settlersOrder === 1)} of cities. Held at 10 for want of a Waterworks: ${pc((row) => row.capped === 1)}. With a Temple: ${pc((row) => row.temple === 1)}. Cities of 1 citizen: ${pc((row) => row.citizens === 1)}, of 2: ${pc((row) => row.citizens === 2)}, of 3: ${pc((row) => row.citizens === 3)}, of 4 or 5: ${pc((row) => row.citizens === 4 || row.citizens === 5)}, of 6 or more: ${pc((row) => row.citizens >= 6)}.`)
    }
  }
  await Promise.all(workers.map((worker) => worker.terminate()))
}
