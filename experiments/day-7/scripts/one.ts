/**
 * One game, played here and now so that anything that goes wrong shows: the seats take the tables named, in turn.
 *   node experiments/day-7/scripts/one.ts <seed> <table.json> <table.json> ...
 * Says every 50 turns what each seat holds.
 */
import { readFileSync } from 'node:fs'
import { NATIONS, FIRST_DIFFICULTY } from '../../../src/data/nations.ts'
import { playSide } from '../../../src/engine/ai/skirmishAi.ts'
import { isBotTable, wholeTable } from '../../../src/engine/bots/table.ts'
import { isAircraft, isShip } from '../../../src/engine/units/unit.ts'
import { startSide } from '../../../src/engine/city/turn.ts'
import { chosenGovernment } from '../../../src/engine/city/government.ts'
import { groundOf, inPlay, restSide, scoreOf, winnerOf } from '../../../src/engine/game/game.ts'
import type { GameState } from '../../../src/engine/game/game.ts'
import { startGame } from '../../../src/engine/game/start.ts'
import { emptyDevelopment } from '../../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../../src/engine/map/generator.ts'
import { scienceOf } from '../../../src/engine/science/science.ts'
import { isMilitary } from '../../../src/engine/units/unit.ts'

declare const process: { readonly argv: readonly string[] }
const [seed = 'one', ...files] = process.argv.slice(2)
const books = Array.from({ length: 4 }, (_, seat) => JSON.parse(readFileSync(files[seat % files.length], 'utf8')))
const map = generateMap(mapSettings(seed, 'small'))
let ground = groundOf(map, emptyDevelopment(map))
const started = startGame(ground, {
  nations: books.map((_, seat) => NATIONS[seat % NATIONS.length]).map((n) => ({ name: n.name, color: n.color, leader: n.leader, personality: n.personality })),
  player: -1,
  difficulty: FIRST_DIFFICULTY,
})
let game: GameState = { ...started, playbooks: books.map((b) => (isBotTable(b) ? null : b)), bots: books.map((b) => (isBotTable(b) ? wholeTable(b) : null)) }
const began = Date.now()
let turn = 0
const seenSteps: Record<string, number> = {}
for (; turn < 600 && winnerOf(game) === null; turn++) {
  game = { ...game, turn }
  for (let nation = 0; nation < game.nations.length && winnerOf(game) === null; nation++) {
    if (!inPlay(game, nation)) continue
    if (turn > 0 || nation > 0) {
      const side = startSide(ground, game, nation)
      game = side.game
      ground = side.ground
    }
    const side = playSide(ground, game, nation)
    for (const step of side.steps) if (step.kind === 'bomb' || (step.kind === 'fight' && (isAircraft(step.report.attacker) || isShip(step.report.attacker)))) seenSteps[`${nation} ${step.kind} ${isBotTable(books[nation]) ? 'B' : 'o'}`] = (seenSteps[`${nation} ${step.kind} ${isBotTable(books[nation]) ? 'B' : 'o'}`] ?? 0) + 1
    ground = side.ground
    game = restSide(side.game, nation)
  }
  if (turn % 50 === 0 || winnerOf(game) !== null) {
    console.log(
      `turn ${turn}: ` +
        game.nations
          .map((_, n) => {
            if (!inPlay(game, n)) return `${n} out`
            const towns = game.towns.filter((t) => (game.cities[n] ?? []).includes(t.hex))
            const citizens = towns.reduce((s, t) => s + t.citizens, 0)
            const units = game.units.filter((u) => u.owner === n && isMilitary(u)).length
            const air = game.units.filter((u) => u.owner === n && isAircraft(u)).length
            const sea = game.units.filter((u) => u.owner === n && isShip(u)).length
            return `${n}${isBotTable(books[n]) ? 'B' : 'o'} c${towns.length} p${citizens} u${units} a${air} h${sea} k${scienceOf(game, n).known.length} g${chosenGovernment(game, n).id} $${game.treasury[n]} s${scoreOf(game, n)}`
          })
          .join(' | '),
    )
  }
}
console.log(`winner ${winnerOf(game)} at turn ${turn}, ${((Date.now() - began) / 1000).toFixed(1)} s`)
console.log(JSON.stringify(seenSteps))
