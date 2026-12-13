/**
 * Why a nation has not grown: one game played to a turn, then for a nation its cities, what they build, its units, the land it
 * stands on and the places for a city it knows. Use: node tools/war/stunt.ts <first.json> <second.json> <game> <turn> <nation>
 */
import { readFileSync } from 'node:fs'
import { FIRST_DIFFICULTY, NATIONS } from '../../src/data/nations.ts'
import { playSide } from '../../src/engine/ai/skirmishAi.ts'
import { landsOf, ferryFor, seaPorts } from '../../src/engine/ai/navy.ts'
import { bestSite } from '../../src/engine/bots/cities.ts'
import { colonySite, sitesFor } from '../../src/engine/bots/colonies.ts'
import { knownOf, landsKnown, withBots } from '../../src/engine/bots/knows.ts'
import { cityGapOf, wholeTable } from '../../src/engine/bots/table.ts'
import type { BotTable } from '../../src/engine/bots/table.ts'
import { startSide } from '../../src/engine/city/turn.ts'
import { outputOf } from '../../src/engine/city/city.ts'
import { groundOf, inPlay, relationOf, Relation, restSide, townAt, winnerOf } from '../../src/engine/game/game.ts'
import type { GameState } from '../../src/engine/game/game.ts'
import { startGame } from '../../src/engine/game/start.ts'
import { gridDistance } from '../../src/engine/hex/grid.ts'
import { emptyDevelopment } from '../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../src/engine/map/generator.ts'
import { scienceOf } from '../../src/engine/science/science.ts'
import { isWater } from '../../src/engine/units/movement.ts'
import { isSettlers, unitWeapon } from '../../src/engine/units/unit.ts'

declare const process: { readonly argv: readonly string[] }
const [firstName = '', secondName = '', gArg = '0', turnArg = '100', nationArg = '0', size = 'small', seatsArg = '4'] = process.argv.slice(2)
const tables: BotTable[] = [firstName, secondName].map((name) => wholeTable(JSON.parse(readFileSync(name, 'utf8')) as BotTable))
const g = Number(gArg)
const until = Number(turnArg)
const me = Number(nationArg)
const world = g >> 1
const swap = g % 2 === 1
const map = generateMap(mapSettings(`duel-${world}`, size as never))
let ground = groundOf(map, emptyDevelopment(map))
const side = Array.from({ length: Number(seatsArg) }, (_, seat) => ((seat % 2 === 0) !== swap ? 0 : 1))
const roster = side.map((_, seat) => NATIONS[(world + seat) % NATIONS.length])
const started = startGame(ground, { nations: roster.map((n) => ({ name: n.name, color: n.color, leader: n.leader, personality: n.personality })), player: -1, difficulty: FIRST_DIFFICULTY })
let game: GameState = withBots(ground, { ...started, playbooks: side.map(() => null) }, side.map((s) => tables[s]))
const report = (turn: number): void => {
  const table = tables[side[me]]
  const lands = landsOf(ground).label
  const known = knownOf(ground, game, me)
  const mine = game.cities[me] ?? []
  const home = mine[0] ?? -1
  let landSize = 0
  let landSeen = 0
  if (home >= 0) for (let hex = 0; hex < lands.length; hex++) if (lands[hex] === lands[home]) { landSize++; if (known.explored[hex] === 1) landSeen++ }
  const sites = sitesFor(ground, table.cities.siteWorth, cityGapOf(table))
  let onLand = 0
  let onLandKnown = 0
  let nearest = Infinity
  for (const hex of sites.hexes) {
    if (home >= 0 && lands[hex] === lands[home]) { onLand++; if (known.explored[hex] === 1) onLandKnown++; nearest = Math.min(nearest, gridDistance(ground.map, home, hex)) }
  }
  const others = game.nations.map((_, o) => o).filter((o) => o !== me && inPlay(game, o) && home >= 0 && (game.cities[o] ?? []).some((hex) => lands[hex] === lands[home]))
  console.log(`turn ${turn}: cities ${mine.length} | its land has ${landSize} hexes (${landSeen} seen), ${onLand} places for a city on it (${onLandKnown} on land it has seen, the nearest ${nearest} from its first city) | others on this land: ${others.join(',') || 'none'} | at war with: ${game.nations.map((_, o) => o).filter((o) => o !== me && inPlay(game, o) && relationOf(game, me, o) === Relation.War).join(',') || 'nobody'}`)
  console.log(`  best place it would walk to from its first city: ${home >= 0 ? bestSite(ground, game, me, home, table) : -1} | place over the sea: ${colonySite(ground, game, me, table)} | ship that carries: ${ferryFor(game, me)?.key ?? 'none'} | ports on open sea: ${seaPorts(ground, game, me).length} | discoveries ${scienceOf(game, me).known.length} | money ${Math.round(game.treasury[me] ?? 0)}`)
  for (const hex of mine) {
    const town = townAt(game, hex)
    console.log(`  city ${hex}: citizens ${town?.citizens} builds ${JSON.stringify(town?.build)} shields ${town?.shields}`)
    if (town) { const o = outputOf(ground, game, town) as unknown as Record<string, unknown>; console.log('   output', JSON.stringify({ ...o, worked: undefined }).slice(0, 700), '| worked', JSON.stringify(o.worked), '| town', JSON.stringify({ ...town, worked: undefined, buildings: undefined }).slice(0, 400)) }
  }
  const units = game.units.filter((unit) => unit.owner === me)
  console.log(`  units: ${units.map((unit) => `${isSettlers(unit) ? 'settlers' : (unitWeapon(unit)?.key ?? 'unarmed')}@${unit.hex}${isWater(ground, unit.hex) ? '(sea)' : ''}${unit.job ? '[' + JSON.stringify(unit.job).slice(0, 30) + ']' : ''}`).join(' ')}`)
  void landsKnown
}
const marks = new Set([Math.round(until / 4), Math.round(until / 2), until])
for (let turn = 0; turn <= until && winnerOf(game) === null; turn++) {
  game = { ...game, turn }
  for (let nation = 0; nation < game.nations.length && winnerOf(game) === null; nation++) {
    if (!inPlay(game, nation)) continue
    if (turn > 0 || nation > 0) {
      const began = startSide(ground, game, nation)
      game = began.game
      ground = began.ground
    }
    if (nation === me && marks.has(turn)) report(turn)
    const played = playSide(ground, game, nation)
    ground = played.ground
    game = restSide(played.game, nation)
  }
}
