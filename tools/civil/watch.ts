/**
 * Whole games between two rival tables, with what the work on civil development needs to see: at set turns each nation's
 * cities and citizens, its Settlers and what they are at, how much of the land its citizens work is improved, its buildings,
 * its cities that celebrate, that are in disorder and that cannot grow, what its cities make, and its rates.
 *
 * Use: node tools/civil/watch.ts <first.json> <second.json> <games> <from> [size] [nations] > out.json
 * Game g uses world `duel-${g >> 1}`, and swaps the seats when g is odd: the same worlds and seats as tools/duel.ts.
 */
import { readFileSync } from 'node:fs'
import { BUILDINGS } from '../../src/data/buildings.ts'
import { FIRST_DIFFICULTY, NATIONS } from '../../src/data/nations.ts'
import { playSide } from '../../src/engine/ai/skirmishAi.ts'
import { withBots } from '../../src/engine/bots/knows.ts'
import { wholeTable } from '../../src/engine/bots/table.ts'
import type { BotTable } from '../../src/engine/bots/table.ts'
import { canGrow, complete, outputOf, townsOf } from '../../src/engine/city/city.ts'
import { governmentOf } from '../../src/engine/city/government.ts'
import { startSide } from '../../src/engine/city/turn.ts'
import { groundOf, inPlay, restSide, winnerOf } from '../../src/engine/game/game.ts'
import type { GameState } from '../../src/engine/game/game.ts'
import { startGame } from '../../src/engine/game/start.ts'
import { emptyDevelopment } from '../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../src/engine/map/generator.ts'
import { scienceOf } from '../../src/engine/science/science.ts'
import { isWater } from '../../src/engine/units/movement.ts'
import { autoBuild } from '../../src/engine/units/settlers.ts'
import { isSettlers, isUnarmed } from '../../src/engine/units/unit.ts'

declare const process: { readonly argv: readonly string[]; readonly env: Record<string, string | undefined> }
const [firstName = '', secondName = '', gamesArg = '2', fromArg = '0', size = 'small', nationsArg = '4'] = process.argv.slice(2)
const tables: BotTable[] = [firstName, secondName].map((name) => wholeTable(JSON.parse(readFileSync(name, 'utf8')) as BotTable))
const games = Number(gamesArg)
const from = Number(fromArg)
const seats = Number(nationsArg)
const STEP = 25
const rows: unknown[] = []

for (let g = from; g < from + games; g++) {
  const world = g >> 1
  const swap = g % 2 === 1
  const map = generateMap(mapSettings(`duel-${world}`, size as never))
  let ground = groundOf(map, emptyDevelopment(map))
  const side = Array.from({ length: seats }, (_, seat) => ((seat % 2 === 0) !== swap ? 0 : 1))
  const roster = side.map((_, seat) => NATIONS[(world + seat) % NATIONS.length])
  const started = startGame(ground, { nations: roster.map((n) => ({ name: n.name, color: n.color, leader: n.leader, personality: n.personality })), player: -1, difficulty: FIRST_DIFFICULTY })
  if (started.units.length === 0 || started.nations.length < seats) continue
  let game: GameState = withBots(ground, { ...started, playbooks: side.map(() => null) }, side.map((s) => tables[s]))
  const count = game.nations.length
  const marks: Record<number, unknown> = {}
  const snap = () =>
    game.nations.map((_, n) => {
      if (!inPlay(game, n)) return null
      const towns = townsOf(game, n)
      let settlers = 0, atWork = 0, afloat = 0, armed = 0
      for (const unit of game.units) {
        if (unit.owner !== n) continue
        if (isSettlers(unit)) {
          settlers++
          if (unit.job) atWork++
          else if (isWater(ground, unit.hex)) afloat++
        } else if (!isUnarmed(unit)) armed++
      }
      let citizens = 0, worked = 0, done = 0, onLand = 0, celebrating = 0, disorder = 0, idle = 0, stuck = 0, capped = 0, food = 0, fed = 0, production = 0, science = 0, tax = 0, luxury = 0, upkeep = 0, unhappy = 0, happy = 0, big = 0
      const built = BUILDINGS.map(() => 0)
      for (const town of towns) {
        const output = outputOf(ground, game, town)
        citizens += town.citizens
        if (town.citizens >= 8) big++
        for (const hex of output.worked) {
          if (isWater(ground, hex)) continue
          onLand++
          if (hex === town.hex || autoBuild(ground, game, n, hex) === null) done++
        }
        worked += output.worked.length
        if (output.mood.celebrating) celebrating++
        if (output.mood.disorder) disorder++
        idle += output.mood.entertainers + output.mood.taxmen + output.mood.scientists
        unhappy += output.mood.unhappy
        happy += output.mood.happy
        if (output.surplus <= 0) stuck++
        if (!canGrow(town)) capped++
        food += output.surplus
        fed += output.settlers
        production += output.production
        science += output.science
        tax += output.tax
        luxury += output.luxury
        upkeep += output.upkeep
        BUILDINGS.forEach((building, k) => {
          if (complete(town, building.id)) built[k]++
        })
      }
      const rates = game.rates[n]
      return { side: side[n], rule: governmentOf(game, n).key, known: scienceOf(game, n).known.length, cities: towns.length, citizens, big, settlers, atWork, afloat, armed, worked, onLand, done, celebrating, disorder, idle, unhappy, happy, stuck, capped, food, fed, production, science, tax, luxury, upkeep, money: Math.round(game.treasury[n] ?? 0), rates: rates ? [rates.tax, rates.luxury, rates.science] : null, built }
    })
  let turn = 0
  for (; turn < 600 && winnerOf(game) === null; turn++) {
    game = { ...game, turn }
    if (turn > 0 && turn % STEP === 0) marks[turn] = snap()
    for (let nation = 0; nation < count && winnerOf(game) === null; nation++) {
      if (!inPlay(game, nation)) continue
      if (turn > 0 || nation > 0) {
        const began = startSide(ground, game, nation)
        game = began.game
        ground = began.ground
      }
      const played = playSide(ground, game, nation)
      ground = played.ground
      game = restSide(played.game, nation)
    }
  }
  rows.push({ g, world, turn, side, winner: winnerOf(game), marks })
}
console.log(JSON.stringify({ buildings: BUILDINGS.map((one) => one.name), rows }))
