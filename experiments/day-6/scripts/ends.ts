// Scratch: under the citizens rules, what a game of one playbook against itself does to cities, and how it ends.
//   node ends.ts <playbook json> <games> <workers> [nations] [size]
import { readFileSync } from 'node:fs'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { FIRST_DIFFICULTY, NATIONS } from '../../../src/data/nations.ts'
import { playSide } from '../../../src/engine/ai/skirmishAi.ts'
import { startSide } from '../../../src/engine/city/turn.ts'
import { citizensOf, groundOf, inPlay, restSide, winnerOf, wonAsSuperpower } from '../../../src/engine/game/game.ts'
import { startGame } from '../../../src/engine/game/start.ts'
import { emptyDevelopment } from '../../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../../src/engine/map/generator.ts'

const ROOT = decodeURIComponent(new URL('../../../', import.meta.url).pathname)
function play(job) {
  const map = generateMap(mapSettings(job.seed, job.size))
  let ground = groundOf(map, emptyDevelopment(map))
  const roster = job.books.map((_, seat) => NATIONS[(job.shift + seat) % NATIONS.length])
  const started = startGame(ground, { nations: roster.map((nation) => ({ name: nation.name, color: nation.color, leader: nation.leader, personality: nation.personality })), player: -1, difficulty: FIRST_DIFFICULTY })
  if (started.units.length === 0 || started.nations.length < job.books.length) return null
  let game = { ...started, playbooks: job.books }
  let taken = 0, razed = 0, killed = 0, turn = 0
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
      for (const step of side.steps) {
        if (step.kind === 'move') { taken += step.captured.length; razed += step.razed.length }
        if (step.kind === 'fight' && step.report.citizen) killed++
      }
      ground = side.ground
      game = restSide(side.game, nation)
    }
  }
  const winner = winnerOf(game)
  const founded = game.changes.filter((change) => change.kind === 'city').length
  const left = game.towns.length
  const citizens = game.towns.reduce((sum, town) => sum + town.citizens, 0)
  const share = winner === null ? 0 : citizensOf(game, winner).own / Math.max(1, citizens)
  return { turns: turn, taken, razed, killed, founded, left, citizens, share, how: winner === null ? 'none' : wonAsSuperpower(game) ? 'citizens' : 'last' }
}
if (!isMainThread) {
  parentPort.on('message', (job) => {
    let result = null
    try { result = play(job) } catch (error) { result = { error: String(error?.stack ?? error) } }
    parentPort.postMessage({ id: job.id, result })
  })
} else {
  const [name, gamesWord = '28', workersWord = '7', nationsWord = '4', size = 'small'] = process.argv.slice(2)
  const book = JSON.parse(readFileSync(name.startsWith('/') ? name : ROOT + name, 'utf8'))
  const jobs = Array.from({ length: Number(gamesWord) }, (_, world) => ({ seed: `lag-${world}`, size, shift: world, books: Array.from({ length: Number(nationsWord) }, () => book) }))
  const results = await new Promise((resolve) => {
    const out = []
    let next = 0, done = 0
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
  const mean = (key) => (played.reduce((sum, one) => sum + one[key], 0) / played.length).toFixed(1)
  const how = (word) => played.filter((one) => one.how === word).length
  console.log(`${name}, ${nationsWord} nations, ${size}: ${played.length} games.`)
  console.log(`  A game: ${mean('founded')} cities founded, ${mean('taken')} taken (a citizen killed each), ${mean('razed')} destroyed on being taken, ${mean('killed')} citizens killed by won attacks.`)
  console.log(`  At the end: ${mean('left')} cities standing with ${mean('citizens')} citizens. Lasted ${mean('turns')} turns on average.`)
  console.log(`  Ended: ${how('citizens')} by 95 in 100 of the citizens, ${how('last')} by the last nation left, ${how('none')} with no winner by turn 600.`)
}
