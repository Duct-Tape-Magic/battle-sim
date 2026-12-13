/**
 * One game replayed to a turn, and what each city of one nation weighed that turn when the city bot chose its order: every
 * thing it could build with its score, and the city as it stands. With a table that looks ahead, what the play of each
 * thing came to.
 *
 * Use: node tools/civil/peek.ts <first.json> <second.json> <game> <turn> <nation> [size] [nations]
 */
import { readFileSync } from 'node:fs'
import { FIRST_DIFFICULTY, NATIONS } from '../../src/data/nations.ts'
import { playSide } from '../../src/engine/ai/skirmishAi.ts'
import { civicTrace } from '../../src/engine/bots/cities.ts'
import { withBots } from '../../src/engine/bots/knows.ts'
import { wholeTable } from '../../src/engine/bots/table.ts'
import type { BotTable } from '../../src/engine/bots/table.ts'
import { orderName } from '../../src/engine/city/build.ts'
import { outputOf, townsOf } from '../../src/engine/city/city.ts'
import { governmentOf } from '../../src/engine/city/government.ts'
import { startSide } from '../../src/engine/city/turn.ts'
import { groundOf, inPlay, restSide, townAt, winnerOf } from '../../src/engine/game/game.ts'
import type { GameState } from '../../src/engine/game/game.ts'
import { startGame } from '../../src/engine/game/start.ts'
import { emptyDevelopment } from '../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../src/engine/map/generator.ts'

declare const process: { readonly argv: readonly string[] }
const [firstName = '', secondName = '', gArg = '0', turnArg = '200', nationArg = '0', size = 'small', seatsArg = '4'] = process.argv.slice(2)
const tables: BotTable[] = [firstName, secondName].map((name) => wholeTable(JSON.parse(readFileSync(name, 'utf8')) as BotTable))
const g = Number(gArg)
const world = g >> 1
const swap = g % 2 === 1
const map = generateMap(mapSettings(`duel-${world}`, size as never))
let ground = groundOf(map, emptyDevelopment(map))
const side = Array.from({ length: Number(seatsArg) }, (_, seat) => ((seat % 2 === 0) !== swap ? 0 : 1))
const roster = side.map((_, seat) => NATIONS[(world + seat) % NATIONS.length])
const started = startGame(ground, { nations: roster.map((n) => ({ name: n.name, color: n.color, leader: n.leader, personality: n.personality })), player: -1, difficulty: FIRST_DIFFICULTY })
let game: GameState = withBots(ground, { ...started, playbooks: side.map(() => null) }, side.map((s) => tables[s]))
const until = Number(turnArg)
const who = Number(nationArg)
console.log(`sides ${side.join(' ')} | nation ${who} plays table ${side[who]}`)
for (let turn = 0; turn <= until && winnerOf(game) === null; turn++) {
  game = { ...game, turn }
  for (let nation = 0; nation < game.nations.length && winnerOf(game) === null; nation++) {
    if (!inPlay(game, nation)) continue
    if (turn > 0 || nation > 0) {
      const began = startSide(ground, game, nation)
      game = began.game
      ground = began.ground
    }
    const watch = turn === until && nation === who
    if (watch) {
      const rates = game.rates[nation]
      console.log(`turn ${turn} | ${governmentOf(game, nation).key} | cities ${townsOf(game, nation).length} | money ${Math.round(game.treasury[nation] ?? 0)} | rates tax ${rates?.tax} lux ${rates?.luxury} sci ${rates?.science}`)
      const before = game
      const land = ground
      const seen = new Map<number, string[]>()
      civicTrace.on = (hex, name, score, detail) => {
        const list = seen.get(hex) ?? []
        list.push(`${score.toFixed(3).padStart(8)} ${name.padEnd(12)} ${detail}`)
        seen.set(hex, list)
      }
      const played = playSide(ground, game, nation)
      civicTrace.on = null
      for (const [hex, list] of seen) {
        const town = townAt(before, hex)
        if (!town) continue
        const output = outputOf(land, before, town)
        const now = townAt(played.game, hex)
        console.log(`city ${hex} size ${town.citizens} food ${town.food} (+${output.surplus}) prod ${output.production} tax ${output.tax} sci ${output.science} lux ${output.luxury} idle ${output.mood.entertainers} unhappy ${output.mood.unhappy} | was building ${town.build ? orderName(town.build) : 'nothing'} (${town.shields}) | now ${now?.build ? orderName(now.build) : 'nothing'}`)
        for (const line of [...list].sort().reverse().slice(0, 7)) console.log('   ' + line)
      }
      ground = played.ground
      game = restSide(played.game, nation)
      continue
    }
    const played = playSide(ground, game, nation)
    ground = played.ground
    game = restSide(played.game, nation)
  }
}
