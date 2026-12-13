/**
 * Why a nation invades nobody: one game played on, and every so many turns, for the nation, what bars an invasion of each other
 * nation (not met, a peace it cannot break, too weak beside it, no way to its cities), its force and its plan.
 * Use: node tools/war/why.ts <first.json> <second.json> <game> <nation> [every] [last turn]
 */
import { readFileSync } from 'node:fs'
import { FIRST_DIFFICULTY, NATIONS } from '../../src/data/nations.ts'
import { playSide } from '../../src/engine/ai/skirmishAi.ts'
import { citiesKnown, fieldOf, forceOf, invasionOf, wayTo } from '../../src/engine/bots/invasion.ts'
import { ferryFor, seaPorts } from '../../src/engine/ai/navy.ts'
import { knownOf, seaEdge, withBots } from '../../src/engine/bots/knows.ts'
import { wholeTable } from '../../src/engine/bots/table.ts'
import type { BotTable } from '../../src/engine/bots/table.ts'
import { townsOf } from '../../src/engine/city/city.ts'
import { startSide } from '../../src/engine/city/turn.ts'
import { strengthBeside, warBar } from '../../src/engine/diplomacy/diplomacy.ts'
import { groundOf, hasMet, inPlay, Relation, relationOf, restSide, winnerOf } from '../../src/engine/game/game.ts'
import type { GameState } from '../../src/engine/game/game.ts'
import { startGame } from '../../src/engine/game/start.ts'
import { emptyDevelopment } from '../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../src/engine/map/generator.ts'
import { isShip, unitWeapon } from '../../src/engine/units/unit.ts'

declare const process: { readonly argv: readonly string[] }
const [firstName = '', secondName = '', gArg = '0', nationArg = '0', everyArg = '25', lastArg = '300'] = process.argv.slice(2)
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
for (let turn = 0; turn <= Number(lastArg) && winnerOf(game) === null; turn++) {
  game = { ...game, turn }
  for (let nation = 0; nation < game.nations.length && winnerOf(game) === null; nation++) {
    if (!inPlay(game, nation)) continue
    if (turn > 0 || nation > 0) {
      const began = startSide(ground, game, nation)
      game = began.game
      ground = began.ground
    }
    if (nation === me && turn > 0 && turn % Number(everyArg) === 0) {
      const table = tables[side[me]]
      const plan = invasionOf(game, me)
      const field = fieldOf(game, me)
      const force = forceOf(game, me, table)
      const kinds = new Map<string, number>()
      for (const unit of field) kinds.set(unitWeapon(unit)?.key ?? 'unarmed', (kinds.get(unitWeapon(unit)?.key ?? 'unarmed') ?? 0) + 1)
      console.log(`t${turn} n${me} (${side[me] === 0 ? 'first' : 'second'} table): cities ${townsOf(game, me).length} | field ${field.length} (${[...kinds].map(([k, n]) => `${n} ${k}`).join(', ')}) force ${force.length} | plan ${plan ? `${plan.phase} on ${plan.target}` : 'none'}`)
      const known = knownOf(ground, game, me)
      let seen = 0
      if (!known.all) for (let hex = 0; hex < known.explored.length; hex++) seen += known.explored[hex]
      const ships = game.units.filter((unit) => unit.owner === me && isShip(unit))
      const ports = seaPorts(ground, game, me)
      console.log(`   seen ${known.all ? 'all' : Math.round((100 * seen) / known.explored.length) + '%'} of the world | ports on open sea ${ports.length} | sea still to explore from them: ${seaEdge(ground, known, ports)} | ships ${ships.length} (${ships.map((unit) => unitWeapon(unit)?.key).join(', ')}) | a ship that carries it can build: ${ferryFor(game, me)?.key ?? 'none'} | discoveries ${game.science?.[me]?.known.length ?? 0}`)
      for (let other = 0; other < game.nations.length; other++) {
        if (other === me) continue
        const bars: string[] = []
        if (!inPlay(game, other)) bars.push('gone')
        else {
          if (!hasMet(game, me, other)) bars.push('not met')
          const war = relationOf(game, me, other) === Relation.War
          if (!war && warBar(game, me, other) !== '') bars.push(`peace holds (${warBar(game, me, other)})`)
          const strength = strengthBeside(game, me, other)
          if (strength < (table.military.invadeAt ?? 100)) bars.push(`strength ${Math.round(strength)} under ${table.military.invadeAt ?? 100}`)
          const way = wayTo(ground, game, me, other)
          if (!way) bars.push('no way to its cities')
          console.log(`   nation ${other} (${side[other] === 0 ? 'first' : 'second'} table): cities ${townsOf(game, other).length}, known ${citiesKnown(ground, game, me, other).length}, ${war ? 'war' : 'peace'}, strength beside it ${Math.round(strength)}${way ? `, way ${way.bySea ? 'by sea' : 'by land'} to ${way.cities.length} cities` : ''} | ${bars.length ? bars.join('; ') : 'nothing bars it'}`)
          continue
        }
        console.log(`   nation ${other}: ${bars.join('; ')}`)
      }
    }
    const played = playSide(ground, game, nation)
    ground = played.ground
    game = restSide(played.game, nation)
  }
}
