/**
 * Watch one nation of a game turn by turn: what its cities build, what units it has, what it works toward.
 *   node experiments/day-7/scripts/watch.ts <seed> <seat> <every> <until> <table.json> <table.json> ...
 */
import { readFileSync } from 'node:fs'
import { NATIONS, FIRST_DIFFICULTY } from '../../../src/data/nations.ts'
import { playSide } from '../../../src/engine/ai/skirmishAi.ts'
import { isBotTable, owedOf } from '../../../src/engine/bots/table.ts'
import { orderName } from '../../../src/engine/city/build.ts'
import { outputOf, ratesOf } from '../../../src/engine/city/city.ts'
import { startSide } from '../../../src/engine/city/turn.ts'
import { chosenGovernment } from '../../../src/engine/city/government.ts'
import { groundOf, inPlay, relationOf, restSide, winnerOf } from '../../../src/engine/game/game.ts'
import type { GameState } from '../../../src/engine/game/game.ts'
import { startGame } from '../../../src/engine/game/start.ts'
import { emptyDevelopment } from '../../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../../src/engine/map/generator.ts'
import { scienceOf } from '../../../src/engine/science/science.ts'
import { unitName } from '../../../src/engine/units/unit.ts'

declare const process: { readonly argv: readonly string[] }
const [seed = 'one', seatText = '0', everyText = '10', untilText = '100', ...files] = process.argv.slice(2)
const seat = Number(seatText)
const every = Number(everyText)
const until = Number(untilText)
const books = Array.from({ length: 4 }, (_, at) => JSON.parse(readFileSync(files[at % files.length], 'utf8')))
const map = generateMap(mapSettings(seed, 'small'))
let ground = groundOf(map, emptyDevelopment(map))
const started = startGame(ground, {
  nations: books.map((_, at) => NATIONS[at % NATIONS.length]).map((n) => ({ name: n.name, color: n.color, leader: n.leader, personality: n.personality })),
  player: -1,
  difficulty: FIRST_DIFFICULTY,
})
let game: GameState = { ...started, playbooks: books.map((b) => (isBotTable(b) ? null : b)), bots: books.map((b) => (isBotTable(b) ? b : null)) }
for (let turn = 0; turn < until && winnerOf(game) === null; turn++) {
  game = { ...game, turn }
  for (let nation = 0; nation < game.nations.length && winnerOf(game) === null; nation++) {
    if (!inPlay(game, nation)) continue
    if (turn > 0 || nation > 0) {
      const side = startSide(ground, game, nation)
      game = side.game
      ground = side.ground
    }
    const side = playSide(ground, game, nation)
    ground = side.ground
    game = restSide(side.game, nation)
    if (nation === seat && turn % every === 0) {
      const science = scienceOf(game, seat)
      const rates = ratesOf(game, seat)
      console.log(
        `-- turn ${turn}: money ${game.treasury[seat]}, tax ${rates.tax} science ${rates.science}, government ${chosenGovernment(game, seat).name}, toward ${science.researching}, knows ${science.known.length}, owed ${owedOf(game, seat).toFixed(1)}, relations ${game.nations.map((_, o) => relationOf(game, seat, o)).join('')}`,
      )
      for (const town of game.towns.filter((t) => (game.cities[seat] ?? []).includes(t.hex))) {
        const output = outputOf(ground, game, town)
        console.log(
          `   city ${town.hex}: ${town.citizens} citizens, food ${output.surplus >= 0 ? '+' : ''}${output.surplus}, makes ${output.production}, ${town.build ? orderName(town.build) : 'nothing'} (${town.shields}), buildings ${town.buildings.reduce((s, b) => s + b, 0)}`,
        )
      }
      const units = new Map<string, number>()
      for (const unit of game.units) if (unit.owner === seat) units.set(unitName(unit), (units.get(unitName(unit)) ?? 0) + 1)
      console.log(`   units: ${[...units].map(([name, count]) => `${count} ${name}`).join(', ')}`)
    }
  }
}
