// Scratch: does the nation that gets ahead stay ahead? One playbook in every seat, so no nation plays better than another.
//   node lead.ts <playbook json> <games> <workers> [nations] [size]
import { readFileSync } from 'node:fs'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { FIRST_DIFFICULTY, NATIONS } from '../../../src/data/nations.ts'
import { playSide } from '../../../src/engine/ai/skirmishAi.ts'
import { startSide } from '../../../src/engine/city/turn.ts'
import { groundOf, inPlay, restSide, winnerOf } from '../../../src/engine/game/game.ts'
import { powerHeld } from '../../../src/engine/game/power.ts'
import { startGame } from '../../../src/engine/game/start.ts'
import { emptyDevelopment } from '../../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../../src/engine/map/generator.ts'

const ROOT = decodeURIComponent(new URL('../../../', import.meta.url).pathname)
const STEP = 25
function play(job) {
  const map = generateMap(mapSettings(job.seed, job.size))
  let ground = groundOf(map, emptyDevelopment(map))
  const roster = job.books.map((_, seat) => NATIONS[(job.shift + seat) % NATIONS.length])
  const started = startGame(ground, { nations: roster.map((nation) => ({ name: nation.name, color: nation.color, leader: nation.leader, personality: nation.personality })), player: -1, difficulty: FIRST_DIFFICULTY })
  if (started.units.length === 0 || started.nations.length < job.books.length) return null
  let game = { ...started, playbooks: job.books }
  const marks = []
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
    if ((turn + 1) % STEP === 0) {
      marks.push(game.nations.map((_, nation) => ({
        power: inPlay(game, nation) ? powerHeld(game, nation) : 0,
        cities: game.cities[nation]?.length ?? 0,
        known: game.science[nation]?.known.length ?? 0,
      })))
    }
  }
  return { turns: turn, winner: winnerOf(game) ?? -1, marks }
}
if (!isMainThread) {
  parentPort.on('message', (job) => {
    let result = null
    try { result = play(job) } catch (error) { result = { error: String(error?.stack ?? error) } }
    parentPort.postMessage({ id: job.id, result })
  })
} else {
  const [name, gamesWord = '40', workersWord = '7', nationsWord = '4', size = 'small'] = process.argv.slice(2)
  const count = Number(nationsWord)
  const book = JSON.parse(readFileSync(name.startsWith('/') ? name : ROOT + name, 'utf8'))
  const jobs = Array.from({ length: Number(gamesWord) }, (_, world) => ({ seed: `lead-${world}`, size, shift: world, books: Array.from({ length: count }, () => book) }))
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
  const won = played.filter((one) => one.winner >= 0)
  console.log(`${name}, ${count} nations, ${size}: ${played.length} games, ${won.length} with a winner. By chance a nation wins 1 game in ${count} (${Math.round(100 / count)}%).`)
  const top = (mark, key) => mark.reduce((best, one, nation) => (one[key] > mark[best][key] ? nation : best), 0)
  const second = (mark, lead) => Math.max(...mark.filter((_, nation) => nation !== lead).map((one) => one.power))
  console.log('  The nation with most power at a turn, in the games still going then that had a winner:')
  for (let k = 0; k < 12; k++) {
    const going = won.filter((one) => one.marks.length > k)
    if (going.length < 8) break
    let wins = 0, share = 0, ratio = 0, lastWins = 0, techWins = 0
    for (const one of going) {
      const mark = one.marks[k]
      const lead = top(mark, 'power')
      if (lead === one.winner) wins++
      const all = mark.reduce((sum, nation) => sum + nation.power, 0)
      share += mark[lead].power / all
      ratio += mark[lead].power / Math.max(1, second(mark, lead))
      const alive = mark.map((nation, index) => ({ ...nation, index })).filter((nation) => nation.power > 0)
      const last = alive.reduce((worst, nation) => (nation.power < worst.power ? nation : worst), alive[0])
      if (last.index === one.winner) lastWins++
      if (top(mark, 'known') === one.winner) techWins++
    }
    const pct = (n) => `${Math.round((100 * n) / going.length)}%`
    console.log(`    turn ${(k + 1) * STEP}: ${going.length} games. It goes on to win ${pct(wins)}; it holds ${Math.round((100 * share) / going.length)}% of all power, ${(ratio / going.length).toFixed(2)} times the second. The weakest nation still in play wins ${pct(lastWins)}. The nation that knows most wins ${pct(techWins)}.`)
  }
  // How growth goes with size: over the next 25 turns, the power of the first, second and last nation, as a multiple of what it had.
  console.log('  Growth over the next 25 turns, as a multiple of the power held, by rank at the start of them (nations in play at both ends):')
  for (let k = 0; k < 8; k++) {
    const sums = Array.from({ length: count }, () => ({ grow: 0, n: 0, gain: 0 }))
    for (const one of played) {
      if (one.marks.length <= k + 1) continue
      const order = one.marks[k].map((nation, index) => ({ power: nation.power, index })).filter((nation) => nation.power > 0).sort((a, b) => b.power - a.power)
      order.forEach((nation, rank) => {
        const after = one.marks[k + 1][nation.index].power
        sums[rank].grow += after / nation.power
        sums[rank].gain += after - nation.power
        sums[rank].n++
      })
    }
    if (sums[0].n < 8) break
    console.log(`    turns ${(k + 1) * STEP} to ${(k + 2) * STEP}: ` + sums.filter((rank) => rank.n >= 8).map((rank, index) => `rank ${index + 1} x${(rank.grow / rank.n).toFixed(2)} (${rank.gain / rank.n >= 0 ? '+' : ''}${Math.round(rank.gain / rank.n)})`).join(', '))
  }
  // How often the lead changes hands, and from when the winner leads for good.
  let changes = 0, forGood = 0, forGoodShare = 0, counted = 0
  for (const one of won) {
    if (one.marks.length < 2) continue
    let lead = top(one.marks[0], 'power')
    let since = 0
    for (let k = 1; k < one.marks.length; k++) {
      const now = top(one.marks[k], 'power')
      if (now !== lead) { changes++; lead = now; since = k }
    }
    if (lead === one.winner) { forGood += (since + 1) * STEP; forGoodShare += ((since + 1) * STEP) / one.turns; counted++ }
  }
  console.log(`  The lead changes hands ${(changes / won.length).toFixed(1)} times a game (looked at every ${STEP} turns). In ${counted} of ${won.length} games the winner led at the last look before the end; it had led without a break from turn ${Math.round(forGood / Math.max(1, counted))} on average, ${Math.round((100 * forGoodShare) / Math.max(1, counted))}% of the way through the game.`)
}
