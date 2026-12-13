/**
 * The answer to bombing in one late-age game: every ten turns, for each nation of the first table, the attacks from the air it
 * remembers, the cities hit, how many of those have a gun against aircraft or a fighter, and what they are building.
 * Use: WAR_LATE=150 node tools/war/raids.ts <first.json> <second.json> <game> [from turn] [to turn]
 */
import { readFileSync } from 'node:fs'
import { DISCOVERIES } from '../../src/data/discoveries.ts'
import { FIRST_DIFFICULTY, NATIONS } from '../../src/data/nations.ts'
import { playSide } from '../../src/engine/ai/skirmishAi.ts'
import { withBots } from '../../src/engine/bots/knows.ts'
import { wholeTable } from '../../src/engine/bots/table.ts'
import type { BotTable } from '../../src/engine/bots/table.ts'
import { townsOf } from '../../src/engine/city/city.ts'
import { startSide } from '../../src/engine/city/turn.ts'
import { groundOf, inPlay, raidsOn, restSide, winnerOf } from '../../src/engine/game/game.ts'
import type { GameState } from '../../src/engine/game/game.ts'
import { startGame } from '../../src/engine/game/start.ts'
import { emptyDevelopment } from '../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../src/engine/map/generator.ts'
import { isAircraft, isFighter, unitWeapon } from '../../src/engine/units/unit.ts'

declare const process: { readonly argv: readonly string[]; readonly env: Record<string, string | undefined> }
const LATE = process.env.WAR_LATE ? Number(process.env.WAR_LATE) : -1
const [firstName = '', secondName = '', gArg = '0', fromArg = '300', toArg = '560'] = process.argv.slice(2)
const tables: BotTable[] = [firstName, secondName].map((name) => wholeTable(JSON.parse(readFileSync(name, 'utf8')) as BotTable))
const g = Number(gArg)
const world = g >> 1
const swap = g % 2 === 1
const map = generateMap(mapSettings(`duel-${world}`, 'standard' as never))
let ground = groundOf(map, emptyDevelopment(map))
const side = [0, 1, 2, 3, 4, 5].map((seat) => ((seat % 2 === 0) !== swap ? 0 : 1))
const roster = side.map((_, seat) => NATIONS[(world + seat) % NATIONS.length])
const started = startGame(ground, { nations: roster.map((n) => ({ name: n.name, color: n.color, leader: n.leader, personality: n.personality })), player: -1, difficulty: FIRST_DIFFICULTY })
let game: GameState = withBots(ground, { ...started, playbooks: side.map(() => null) }, side.map((s) => tables[s]))
const isFlak = (key: string | undefined): boolean => key === 'air-defense' || key === 'anti-aircraft-gun' || (key ?? '').includes('flak') || (key ?? '').includes('anti-air')
for (let turn = 0; turn <= Number(toArg) && winnerOf(game) === null; turn++) {
  game = { ...game, turn }
  if (LATE >= 0 && turn === LATE) game = { ...game, science: game.nations.map((_, n) => ({ ...(game.science?.[n] ?? { known: [], researching: null, beakers: 0 }), known: DISCOVERIES.map((one) => one.key), researching: null })) }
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
    if (side[nation] === 0 && turn >= Number(fromArg) && turn % 10 === 0) {
      const raids = raidsOn(game, nation)
      const hit = new Map<number, number>()
      for (const raid of raids) hit.set(raid.hex, (hit.get(raid.hex) ?? 0) + 1)
      const towns = townsOf(game, nation)
      const mine = new Set(towns.map((town) => town.hex))
      let held = 0, gunned = 0, fightered = 0, ordering = 0, twice = 0
      for (const [hex, count] of hit) {
        if (!mine.has(hex)) continue
        held++
        if (count >= 2) twice++
        const here = game.units.filter((unit) => unit.owner === nation && unit.hex === hex)
        if (here.some((unit) => isFlak(unitWeapon(unit)?.key))) gunned++
        if (here.some((unit) => isFighter(unit))) fightered++
        const build = towns.find((town) => town.hex === hex)?.build
        if (build && build.kind === 'unit' && build.weapon !== null) ordering++
      }
      const flak = game.units.filter((unit) => unit.owner === nation && isFlak(unitWeapon(unit)?.key)).length
      const fighters = game.units.filter((unit) => unit.owner === nation && isFighter(unit)).length
      const theirs = game.units.filter((unit) => unit.owner !== nation && isAircraft(unit) && !isFighter(unit)).length
      console.log(`t${turn} nation ${nation}: cities ${towns.length} | raids remembered ${raids.length} on ${hit.size} cities (${held} still its own, ${twice} hit twice or more) | of those: with a gun ${gunned}, with a fighter ${fightered}, building a soldier ${ordering} | guns in all ${flak}, fighters ${fighters} | others' bombers in the world ${theirs} | money ${Math.round(game.treasury[nation] ?? 0)}`)
    }
  }
}
