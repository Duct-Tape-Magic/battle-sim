/** The first turns of one nation, turn by turn. Use: node tools/war/early.ts <first.json> <second.json> <game> <nation> [turns] */
import { readFileSync } from 'node:fs'
import { FIRST_DIFFICULTY, NATIONS } from '../../src/data/nations.ts'
import { playSide } from '../../src/engine/ai/skirmishAi.ts'
import { bestSite } from '../../src/engine/bots/cities.ts'
import { withBots } from '../../src/engine/bots/knows.ts'
import { wholeTable } from '../../src/engine/bots/table.ts'
import type { BotTable } from '../../src/engine/bots/table.ts'
import { outputOf, townsOf } from '../../src/engine/city/city.ts'
import { startSide } from '../../src/engine/city/turn.ts'
import { groundOf, inPlay, restSide, winnerOf } from '../../src/engine/game/game.ts'
import type { GameState } from '../../src/engine/game/game.ts'
import { startGame } from '../../src/engine/game/start.ts'
import { emptyDevelopment } from '../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../src/engine/map/generator.ts'
import { isSettlers, unitWeapon } from '../../src/engine/units/unit.ts'

declare const process: { readonly argv: readonly string[] }
const [firstName = '', secondName = '', gArg = '0', nationArg = '0', turnsArg = '70'] = process.argv.slice(2)
const tables: BotTable[] = [firstName, secondName].map((name) => wholeTable(JSON.parse(readFileSync(name, 'utf8')) as BotTable))
const g = Number(gArg)
const me = Number(nationArg)
const world = g >> 1
const swap = g % 2 === 1
const map = generateMap(mapSettings(`duel-${world}`, 'small' as never))
let ground = groundOf(map, emptyDevelopment(map))
const side = [0, 1, 2, 3].map((seat) => ((seat % 2 === 0) !== swap ? 0 : 1))
const roster = side.map((_, seat) => NATIONS[(world + seat) % NATIONS.length])
const started = startGame(ground, { nations: roster.map((n) => ({ name: n.name, color: n.color, leader: n.leader, personality: n.personality })), player: -1, difficulty: FIRST_DIFFICULTY })
let game: GameState = withBots(ground, { ...started, playbooks: side.map(() => null) }, side.map((s) => tables[s]))
console.log(`nation ${me} plays the ${side[me] === 0 ? 'first' : 'second'} table`)
for (let turn = 0; turn <= Number(turnsArg) && winnerOf(game) === null; turn++) {
  game = { ...game, turn }
  for (let nation = 0; nation < game.nations.length && winnerOf(game) === null; nation++) {
    if (!inPlay(game, nation)) continue
    if (turn > 0 || nation > 0) {
      const began = startSide(ground, game, nation)
      game = began.game
      ground = began.ground
    }
    const played = playSide(ground, game, nation)
    ground = played.ground
    game = restSide(played.game, nation)
    if (nation === me && (turn % 2 === 0 || turn < 12)) {
      const towns = townsOf(game, me)
      const units = game.units.filter((unit) => unit.owner === me)
      const line = towns.map((town) => {
        const o = outputOf(ground, game, town)
        const b = town.build
        const what = b === null ? 'nothing' : b.kind === 'unit' ? (b.weapon === null ? (b.soldier === 0 ? 'Settlers' : `unarmed${b.soldier}`) : `soldier w${b.weapon}`) : b.kind === 'wonder' ? `wonder${b.wonder}` : `building${b.building}`
        return `[${town.hex}: ${town.citizens}c food ${town.food}+${o.surplus} prod ${o.production} shields ${town.shields} -> ${what}; site ${bestSite(ground, game, me, town.hex, tables[side[me]])}]`
      }).join(' ')
      console.log(`t${turn} money ${Math.round(game.treasury[me] ?? 0)} | ${line} | units: ${units.map((unit) => `${isSettlers(unit) ? 'S' : (unitWeapon(unit)?.key ?? 'u')}@${unit.hex}${unit.job ? '*' : ''}`).join(' ')}`)
    }
  }
}
