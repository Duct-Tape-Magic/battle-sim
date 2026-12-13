/**
 * Settlers lost to hunger: over some games, how many units of Settlers each table built and how many its cities could not
 * feed (the game's 'hungry' event), by age of the game. Use: node tools/war/hungry.ts <first.json> <second.json> <from game> <to game> [last turn]
 */
import { readFileSync } from 'node:fs'
import { FIRST_DIFFICULTY, NATIONS } from '../../src/data/nations.ts'
import { playSide } from '../../src/engine/ai/skirmishAi.ts'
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

declare const process: { readonly argv: readonly string[]; readonly env: Record<string, string | undefined> }
const WHY = process.env.WHY === '1'
const [firstName = '', secondName = '', fromArg = '0', toArg = '8', lastArg = '150'] = process.argv.slice(2)
const tables: BotTable[] = [firstName, secondName].map((name) => wholeTable(JSON.parse(readFileSync(name, 'utf8')) as BotTable))
const built = [0, 0]
const hungry = [0, 0]
const hungryBy = [[0, 0, 0], [0, 0, 0]]
const kinds = [new Map<string, number>(), new Map<string, number>()]
const nationsHit = [0, 0]
const starts = new Map<string, { n: number; cities: number; small: number }>()
const spread = [[0, 0, 0, 0], [0, 0, 0, 0]]
const nations = [0, 0]
const citiesAt = [0, 0]
for (let g = Number(fromArg); g < Number(toArg); g++) {
  const world = g >> 1
  const swap = g % 2 === 1
  const map = generateMap(mapSettings(`duel-${world}`, 'small' as never))
  let ground = groundOf(map, emptyDevelopment(map))
  const side = [0, 1, 2, 3].map((seat) => ((seat % 2 === 0) !== swap ? 0 : 1))
  const roster = side.map((_, seat) => NATIONS[(world + seat) % NATIONS.length])
  const started = startGame(ground, { nations: roster.map((n) => ({ name: n.name, color: n.color, leader: n.leader, personality: n.personality })), player: -1, difficulty: FIRST_DIFFICULTY })
  let game: GameState = withBots(ground, { ...started, playbooks: side.map(() => null) }, side.map((s) => tables[s]))
  const seen = new Set<number>()
  const startOf = new Map<number, string>()
  const hit = new Set<number>()
  for (let turn = 0; turn <= Number(lastArg) && winnerOf(game) === null; turn++) {
    game = { ...game, turn }
    for (let nation = 0; nation < game.nations.length && winnerOf(game) === null; nation++) {
      if (!inPlay(game, nation)) continue
      if (turn > 0 || nation > 0) {
        const prior = game
        const priorGround = ground
        const began = startSide(ground, game, nation)
        game = began.game
        ground = began.ground
        if (WHY && side[nation] === 0) {
          for (const event of began.events) {
            if (event.kind !== 'unpaid' && event.kind !== 'hungry') continue
            const town = townsOf(prior, nation).find((one) => one.hex === event.hex)
            if (!town) continue
            const out = outputOf(priorGround, prior, town)
            const kept = prior.units.filter((unit) => unit.home === event.hex && unit.owner === nation)
            console.log(`g${g} t${turn} n${nation} city ${event.hex}: citizens ${town.citizens} worked ${out.worked.length} disorder ${out.mood.disorder} | production left ${out.production} units cost ${out.units} unpaid ${out.unpaid} | supports ${kept.length} (${kept.filter((unit) => isSettlers(unit)).length} Settlers, ${kept.filter((unit) => unit.hex === event.hex).length} at home) | ${event.kind} food ${town.food}+${out.surplus} | lost ${isSettlers(event.unit) ? 'Settlers' : (unitWeapon(event.unit)?.key ?? 'unarmed')} made t${event.unit.made ?? -1} at ${event.unit.hex}${event.unit.job ? ' at work on the land' : ''} | builds ${JSON.stringify(town.build)} | cities ${townsOf(prior, nation).length}`)
          }
        }
        for (const event of began.events) {
          kinds[side[nation]].set(event.kind, (kinds[side[nation]].get(event.kind) ?? 0) + 1)
          if (event.kind !== 'hungry') continue
          hungry[side[nation]]++
          hungryBy[side[nation]][turn < 50 ? 0 : turn < 100 ? 1 : 2]++
          hit.add(nation)
        }
      }
      const played = playSide(ground, game, nation)
      ground = played.ground
      game = restSide(played.game, nation)
      if (turn === 3) {
        const first = townsOf(game, nation)[0]
        if (first) {
          const o = outputOf(ground, game, first)
          startOf.set(nation, `food +${Math.min(3, Math.max(0, o.surplus))} made ${Math.min(4, o.production + o.units - o.unpaid)}`)
        }
      }
      for (const unit of game.units) {
        if (unit.owner === nation && isSettlers(unit) && !seen.has(unit.id)) {
          seen.add(unit.id)
          built[side[nation]]++
        }
      }
    }
  }
  for (let nation = 0; nation < 4; nation++) {
    nations[side[nation]]++
    if (hit.has(nation)) nationsHit[side[nation]]++
    citiesAt[side[nation]] += townsOf(game, nation).length
    const count = townsOf(game, nation).length
    const key = startOf.get(nation) ?? 'no city at turn 3'
    const row = starts.get(key) ?? { n: 0, cities: 0, small: 0 }
    row.n++
    row.cities += count
    if (count <= 1) row.small++
    starts.set(key, row)
    spread[side[nation]][count <= 1 ? 0 : count === 2 ? 1 : count <= 5 ? 2 : 3]++
    if (WHY && count <= 2 && side[nation] === 0) console.log(`small: g${g} n${nation} cities ${count}`)
  }
}
for (const s of [0, 1]) console.log(`${s === 0 ? 'first ' : 'second'} table: Settlers seen ${built[s]} | lost to hunger ${hungry[s]} (before turn 50: ${hungryBy[s][0]}, 50 to 99: ${hungryBy[s][1]}, later: ${hungryBy[s][2]}) | nations that lost any ${nationsHit[s]} of ${nations[s]} | cities a nation at the end ${(citiesAt[s] / nations[s]).toFixed(1)} | nations with 0 or 1 city ${spread[s][0]}, 2: ${spread[s][1]}, 3 to 5: ${spread[s][2]}, more: ${spread[s][3]}`)
for (const s of [0, 1]) console.log(`${s === 0 ? 'first ' : 'second'} table, events at the start of its turns: ${[...kinds[s]].sort((a, b) => b[1] - a[1]).map(([kind, count]) => `${kind} ${count}`).join(', ')}`)
for (const [key, row] of [...starts].sort((a, b) => a[0].localeCompare(b[0]))) console.log(`start ${key}: nations ${row.n} | cities at the end ${(row.cities / row.n).toFixed(1)} | with 0 or 1 city ${row.small}`)
