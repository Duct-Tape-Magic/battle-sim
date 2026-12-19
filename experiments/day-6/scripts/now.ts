// Scratch: how many city guards carry less than the best guard weapon their nation knows, by turn.
//   node lag.ts <playbook json> <games> <workers> [nations] [size]
import { readFileSync } from 'node:fs'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { FIRST_DIFFICULTY, NATIONS } from '../../../src/data/nations.ts'
import { Soldier } from '../../../src/data/soldiers.ts'
import { weaponDef } from '../../../src/data/weapons.ts'
import { weaponFor } from '../../../src/engine/ai/economy.ts'
import { playSide } from '../../../src/engine/ai/skirmishAi.ts'
import { budgetOf, militaryOf, outputOf, townsOf } from '../../../src/engine/city/city.ts'
import { chosenGovernment } from '../../../src/engine/city/government.ts'
import { startSide } from '../../../src/engine/city/turn.ts'
import { groundOf, inPlay, ownsCity, restSide, winnerOf } from '../../../src/engine/game/game.ts'
import { startGame } from '../../../src/engine/game/start.ts'
import { emptyDevelopment } from '../../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../../src/engine/map/generator.ts'

const ROOT = decodeURIComponent(new URL('../../../', import.meta.url).pathname)
const BAND = 50
function play(job) {
  const map = generateMap(mapSettings(job.seed, job.size))
  let ground = groundOf(map, emptyDevelopment(map))
  const roster = job.books.map((_, seat) => NATIONS[(job.shift + seat) % NATIONS.length])
  const started = startGame(ground, { nations: roster.map((nation) => ({ name: nation.name, color: nation.color, leader: nation.leader, personality: nation.personality })), player: -1, difficulty: FIRST_DIFFICULTY })
  if (started.units.length === 0 || started.nations.length < job.books.length) return null
  let game = { ...started, playbooks: job.books }
  const bands = []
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
    if (turn % 10 !== 0) continue
    const band = (bands[Math.floor(turn / BAND)] ??= { cities: 0, citizens: 0, units: 0, arms: 0, idle: 0, disorder: 0, money: 0, nations: 0, known: 0, corrupt: 0, production: 0, trade: 0, science: 0, tax: 0, upkeep: 0, buildings: 0, lostP: 0, lostT: 0, gov0: 0, gov1: 0, gov2: 0, gov3: 0, courts: 0 })
    for (let nation = 0; nation < game.nations.length; nation++) {
      if (!inPlay(game, nation)) continue
      band.nations++
      band.money += game.treasury[nation] ?? 0
      band['gov' + chosenGovernment(game, nation).id]++
      band.units += militaryOf(game, nation)
      band.known += game.science[nation].known.length
      const budget = budgetOf(ground, game, nation)
      band.science += budget.science
      band.tax += budget.tax
      band.upkeep += budget.units
      band.buildings += budget.buildings
      for (const town of townsOf(game, nation)) {
        const output = outputOf(ground, game, town)
        const mood = output.mood
        band.corrupt += output.corruption.percent
        band.production += output.production
        band.trade += output.trade
        band.lostP += output.corruption.production
        band.lostT += output.corruption.trade
        band.cities++
        if ((town.buildings[15] ?? 0) > 0) band.courts++
        band.citizens += town.citizens
        band.arms += mood.unrest
        band.idle += mood.entertainers
        if (mood.disorder) band.disorder++
      }
    }
  }
  return { turns: turn, bands, won: winnerOf(game) !== null }
}
if (!isMainThread) {
  parentPort.on('message', (job) => {
    let result = null
    try { result = play(job) } catch (error) { result = { error: String(error) } }
    parentPort.postMessage({ id: job.id, result })
  })
} else {
  const [name, gamesWord = '28', workersWord = '7', nationsWord = '4', size = 'small'] = process.argv.slice(2)
  const book = JSON.parse(readFileSync(name.startsWith('/') ? name : ROOT + name, 'utf8'))
  const jobs = Array.from({ length: Number(gamesWord) }, (_, world) => ({ seed: `lag-${world}`, size, shift: world, books: Array.from({ length: Number(nationsWord) }, () => book) }))
  const results = await new Promise((resolve) => {
    const out = []
    let next = 0
    let done = 0
    const workers = Array.from({ length: Number(workersWord) }, () => new Worker(new URL(import.meta.url)))
    for (const worker of workers) {
      const give = () => { if (next < jobs.length) worker.postMessage({ ...jobs[next], id: next++ }) }
      worker.on('message', (message) => {
        out[message.id] = message.result
        if (++done === jobs.length) void Promise.all(workers.map((one) => one.terminate())).then(() => resolve(out))
        else give()
      })
      give()
    }
  })
  const broken = results.filter((one) => one && one.error)
  if (broken.length > 0) console.log(`${broken.length} games broke: ${broken[0].error}`)
  const played = results.filter((one) => one && !one.error)
  console.log(`${name}: ${played.length} games, ${played.filter((one) => one.won).length} with a winner; ${(played.reduce((sum, one) => sum + one.turns, 0) / played.length).toFixed(0)} turns on average.`)
  for (let b = 0; b < 12; b++) {
    const all = { cities: 0, citizens: 0, units: 0, arms: 0, idle: 0, disorder: 0, money: 0, nations: 0, known: 0, corrupt: 0, production: 0, trade: 0, science: 0, tax: 0, upkeep: 0, buildings: 0, lostP: 0, lostT: 0, gov0: 0, gov1: 0, gov2: 0, gov3: 0, courts: 0 }
    for (const one of played) {
      const band = one.bands[b]
      if (!band) continue
      for (const key of Object.keys(all)) all[key] += band[key]
    }
    if (all.cities === 0) continue
    const per = (n) => (n / all.cities).toFixed(2)
    console.log(`  Turns ${b * BAND}-${b * BAND + BAND - 1}: a nation has ${(all.cities / all.nations).toFixed(1)} cities and ${(all.units / all.nations).toFixed(1)} military units, money ${Math.round(all.money / all.nations)}. A city: ${per(all.citizens)} citizens, ${per(all.units)} units, ${per(all.arms)} unhappy for the nation's army, ${per(all.idle)} entertainers; ${Math.round((100 * all.disorder) / all.cities)}% of cities in disorder.`)
    const nat = (n) => (n / all.nations).toFixed(1)
    console.log(`      It knows ${nat(all.known)} discoveries; a turn it makes ${nat(all.science)} science and ${nat(all.tax)} tax, and pays ${nat(all.upkeep)} for units and ${nat(all.buildings)} for buildings. Corruption ${per(all.corrupt)}%: a city makes ${per(all.production)} Production and ${per(all.trade)} Trade after losing ${per(all.lostP)} and ${per(all.lostT)}.`)
    const share = (n) => Math.round((100 * n) / all.nations)
    console.log(`      Governments: chiefdom ${share(all.gov0)}%, kingdom ${share(all.gov1)}%, republic ${share(all.gov2)}%, democracy ${share(all.gov3)}%. ${Math.round((100 * all.courts) / all.cities)}% of cities have a Courthouse.`)
  }
}
