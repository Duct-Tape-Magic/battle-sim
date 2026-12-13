/**
 * How the two tables settle: every tenth turn to turn 150, for each side, its cities, its Settlers and what they are doing, and what its
 * cities build. Use: node tools/war/settle.ts <first.json> <second.json> [games]
 */
import { readFileSync } from 'node:fs'
import { FIRST_DIFFICULTY, NATIONS } from '../../src/data/nations.ts'
import { Soldier } from '../../src/data/soldiers.ts'
import { playSide } from '../../src/engine/ai/skirmishAi.ts'
import { bestSite } from '../../src/engine/bots/cities.ts'
import { knownOf, withBots } from '../../src/engine/bots/knows.ts'
import { wholeTable } from '../../src/engine/bots/table.ts'
import type { BotTable } from '../../src/engine/bots/table.ts'
import { townsOf } from '../../src/engine/city/city.ts'
import { startSide } from '../../src/engine/city/turn.ts'
import { groundOf, inPlay, restSide, winnerOf } from '../../src/engine/game/game.ts'
import type { GameState } from '../../src/engine/game/game.ts'
import { startGame } from '../../src/engine/game/start.ts'
import { gridDistance } from '../../src/engine/hex/grid.ts'
import { emptyDevelopment } from '../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../src/engine/map/generator.ts'
import { isSettlers } from '../../src/engine/units/unit.ts'

declare const process: { readonly argv: readonly string[] }
const [firstName = '', secondName = '', gamesArg = '12'] = process.argv.slice(2)
const tables: BotTable[] = [firstName, secondName].map((name) => wholeTable(JSON.parse(readFileSync(name, 'utf8')) as BotTable))
const sums = new Map<string, number[]>()
const add = (key: string, values: number[]): void => {
  const had = sums.get(key) ?? [0, ...values.map(() => 0)]
  had[0]++
  values.forEach((v, k) => (had[k + 1] += v))
  sums.set(key, had)
}
for (let g = 0; g < Number(gamesArg); g++) {
  const world = g >> 1
  const swap = g % 2 === 1
  const map = generateMap(mapSettings(`duel-${world}`, 'small' as never))
  let ground = groundOf(map, emptyDevelopment(map))
  const side = [0, 1, 2, 3].map((seat) => ((seat % 2 === 0) !== swap ? 0 : 1))
  const roster = side.map((_, seat) => NATIONS[(world + seat) % NATIONS.length])
  const started = startGame(ground, { nations: roster.map((n) => ({ name: n.name, color: n.color, leader: n.leader, personality: n.personality })), player: -1, difficulty: FIRST_DIFFICULTY })
  let game: GameState = withBots(ground, { ...started, playbooks: side.map(() => null) }, side.map((s) => tables[s]))
  for (let turn = 0; turn <= 150 && winnerOf(game) === null; turn++) {
    game = { ...game, turn }
    for (let nation = 0; nation < game.nations.length && winnerOf(game) === null; nation++) {
      if (!inPlay(game, nation)) continue
      if (turn > 0 || nation > 0) {
        const began = startSide(ground, game, nation)
        game = began.game
        ground = began.ground
      }
      if (turn % 10 === 0 && turn >= 20) {
        const table = tables[side[nation]]
        const towns = townsOf(game, nation)
        const settlers = game.units.filter((unit) => unit.owner === nation && isSettlers(unit))
        const idle = settlers.filter((unit) => !unit.job)
        const goals = idle.map((unit) => bestSite(ground, game, nation, unit.hex, table))
        const going = goals.filter((hex) => hex >= 0)
        const same = going.length - new Set(going).size
        const far = idle.map((unit, k) => (goals[k] >= 0 ? gridDistance(map, unit.hex, goals[k]) : 0))
        const building = towns.filter((town) => town.build?.kind === 'unit' && town.build.soldier === Soldier.Settlers).length
        const sited = towns.filter((town) => bestSite(ground, game, nation, town.hex, table) >= 0).length
        const big = towns.filter((town) => town.citizens >= 2).length
        const known = knownOf(ground, game, nation)
        let seen = 0
        for (let hex = 0; hex < known.explored.length; hex++) if (known.explored[hex] === 1) seen++
        add(`${String(turn).padStart(3)} ${side[nation] === 0 ? 'first ' : 'second'}`, [towns.length, towns.reduce((a, t) => a + t.citizens, 0), settlers.length, settlers.length - idle.length, going.length, same, far.reduce((a, b) => a + b, 0), building, sited, big, seen, towns.filter((town) => town.build?.kind === 'wonder').length, towns.filter((town) => town.build?.kind === 'building').length, towns.filter((town) => town.build?.kind === 'unit' && town.build.weapon !== null).length, towns.filter((town) => town.build === null).length])
      }
      const played = playSide(ground, game, nation)
      ground = played.ground
      game = restSide(played.game, nation)
    }
  }
}
for (const key of [...sums.keys()].sort()) {
  const v = sums.get(key) as number[]
  const m = (k: number): string => (v[k] / v[0]).toFixed(1)
  console.log(`${key} n ${String(v[0]).padStart(3)} | cities ${m(1)} citizens ${m(2)} | Settlers ${m(3)}: at work on land ${m(4)}, walking to a place ${m(5)} (same place as another ${m(6)}, ${v[5] ? (v[7] / v[5]).toFixed(1) : '-'} hexes to go) | cities building Settlers ${m(8)}, with a place in reach ${m(9)}, of 2+ citizens ${m(10)} | land seen ${m(11)} | cities on a wonder ${m(12)}, a building ${m(13)}, a soldier ${m(14)}, nothing ${m(15)}`)
}
