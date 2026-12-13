/** Where the first cities go, and what the places are worth. Use: node tools/war/capital.ts <table.json> [worlds] */
import { readFileSync } from 'node:fs'
import { FIRST_DIFFICULTY, NATIONS } from '../../src/data/nations.ts'
import { playSide } from '../../src/engine/ai/skirmishAi.ts'
import { withBots } from '../../src/engine/bots/knows.ts'
import { wholeTable } from '../../src/engine/bots/table.ts'
import type { BotTable } from '../../src/engine/bots/table.ts'
import { startSide } from '../../src/engine/city/turn.ts'
import { groundOf, inPlay, restSide } from '../../src/engine/game/game.ts'
import type { GameState } from '../../src/engine/game/game.ts'
import { siteWorth, startGame, startSites } from '../../src/engine/game/start.ts'
import { gridDistance } from '../../src/engine/hex/grid.ts'
import { emptyDevelopment } from '../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../src/engine/map/generator.ts'

declare const process: { readonly argv: readonly string[] }
const [name = '', worldsArg = '24'] = process.argv.slice(2)
const table = wholeTable(JSON.parse(readFileSync(name, 'utf8')) as BotTable)
let moved = 0
let gain = 0
let all = 0
let before = 0
let after = 0
const low: number[] = []
for (let world = 0; world < Number(worldsArg); world++) {
  const map = generateMap(mapSettings(`duel-${world}`, 'small' as never))
  let ground = groundOf(map, emptyDevelopment(map))
  const sites = startSites(ground, 4)
  const roster = sites.map((_, seat) => NATIONS[(world + seat) % NATIONS.length])
  const started = startGame(ground, { nations: roster.map((n) => ({ name: n.name, color: n.color, leader: n.leader, personality: n.personality })), player: -1, difficulty: FIRST_DIFFICULTY })
  let game: GameState = withBots(ground, { ...started, playbooks: sites.map(() => null) }, sites.map(() => table))
  for (let turn = 0; turn <= 8; turn++) {
    game = { ...game, turn }
    for (let nation = 0; nation < game.nations.length; nation++) {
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
  sites.forEach((hex, nation) => {
    const city = (game.cities[nation] ?? [])[0] ?? -1
    const was = siteWorth(ground, hex)
    const now = city >= 0 ? siteWorth(ground, city) : 0
    all++
    before += was
    after += now
    if (city !== hex) { moved++; gain += now - was }
    if (was < 8) low.push(now - was)
    if (world < 6) console.log(`world ${world} nation ${nation}: start ${hex} worth ${was.toFixed(1)} -> city ${city} worth ${now.toFixed(1)} (${city >= 0 ? gridDistance(map, hex, city) : '-'} hexes)`)
  })
}
console.log(`${all} nations | moved ${moved} | mean worth of the start ${(before / all).toFixed(2)}, of the city ${(after / all).toFixed(2)} | mean gain of those that moved ${(gain / Math.max(1, moved)).toFixed(2)} | starts worth under 8: ${low.length}, mean gain ${(low.reduce((a, b) => a + b, 0) / Math.max(1, low.length)).toFixed(2)}, still under 8: ${low.length}`)
