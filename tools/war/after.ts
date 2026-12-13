/**
 * What becomes of a strike after its first turn: one game, and for every strike by land of a nation of the first table that
 * begins in a span of turns, turn by turn for ten turns, each city that changes hands between it and the nation it strikes
 * (a city it had before the strike, or one it took in it; and what stood in the city at the start of the turn it fell), its
 * force (beside a city of the nation, in a city taken, elsewhere) and whether the two are at war.
 *
 * Use: node tools/war/after.ts <first.json> <second.json> <game> [from turn] [to turn]
 */
import { readFileSync } from 'node:fs'
import { FIRST_DIFFICULTY, NATIONS } from '../../src/data/nations.ts'
import { playSide } from '../../src/engine/ai/skirmishAi.ts'
import { forceFor, invasionOf } from '../../src/engine/bots/invasion.ts'
import { withBots } from '../../src/engine/bots/knows.ts'
import { wholeTable } from '../../src/engine/bots/table.ts'
import type { BotTable } from '../../src/engine/bots/table.ts'
import { startSide } from '../../src/engine/city/turn.ts'
import { groundOf, holderOf, inPlay, Relation, relationOf, restSide, winnerOf } from '../../src/engine/game/game.ts'
import type { GameState } from '../../src/engine/game/game.ts'
import { startGame } from '../../src/engine/game/start.ts'
import { gridDistance } from '../../src/engine/hex/grid.ts'
import { emptyDevelopment } from '../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../src/engine/map/generator.ts'
import { isLandUnit, unitWeapon } from '../../src/engine/units/unit.ts'

declare const process: { readonly argv: readonly string[] }
const [firstName = '', secondName = '', gArg = '0', fromArg = '150', toArg = '250'] = process.argv.slice(2)
const tables: BotTable[] = [firstName, secondName].map((name) => wholeTable(JSON.parse(readFileSync(name, 'utf8')) as BotTable))
const g = Number(gArg)
const world = g >> 1
const swap = g % 2 === 1
const map = generateMap(mapSettings(`duel-${world}`, 'small' as never))
let ground = groundOf(map, emptyDevelopment(map))
const side = Array.from({ length: 4 }, (_, seat) => ((seat % 2 === 0) !== swap ? 0 : 1))
const roster = side.map((_, seat) => NATIONS[(world + seat) % NATIONS.length])
const started = startGame(ground, { nations: roster.map((n) => ({ name: n.name, color: n.color, leader: n.leader, personality: n.personality })), player: -1, difficulty: FIRST_DIFFICULTY })
let game: GameState = withBots(ground, { ...started, playbooks: side.map(() => null) }, side.map((s) => tables[s]))
/** For each nation with a strike followed: the turn it began, the nation struck, and its own cities then. */
const watch = new Map<number, { since: number; target: number; home: Set<number> }>()
const holding = (state: GameState, hex: number): string => {
  const units = state.units.filter((unit) => unit.hex === hex && isLandUnit(unit))
  return units.length === 0 ? 'nobody' : units.map((unit) => unitWeapon(unit)?.key ?? 'unarmed').join(',')
}
for (let turn = 0; turn <= Number(toArg) + 12 && winnerOf(game) === null; turn++) {
  game = { ...game, turn }
  for (let nation = 0; nation < game.nations.length && winnerOf(game) === null; nation++) {
    if (!inPlay(game, nation)) continue
    if (turn > 0 || nation > 0) {
      const began = startSide(ground, game, nation)
      game = began.game
      ground = began.ground
    }
    const before = game
    const played = playSide(ground, game, nation)
    ground = played.ground
    game = restSide(played.game, nation)
    // A strike by land of the first table that begins now.
    const plan = invasionOf(game, nation)
    if (side[nation] === 0 && plan && plan.phase === 'strike' && !plan.bySea && plan.since === turn && turn >= Number(fromArg) && turn <= Number(toArg) && !watch.has(nation)) {
      watch.set(nation, { since: turn, target: plan.target, home: new Set(before.cities[nation] ?? []) })
      console.log(`\n== turn ${turn}: nation ${nation} strikes nation ${plan.target} (${(before.cities[plan.target] ?? []).length} cities, its own ${(before.cities[nation] ?? []).length}), force ${forceFor(ground, before, nation, tables[0]).length}`)
    }
    // Cities that changed hands in this move, for every strike followed in which the mover is the invader or the nation struck.
    for (const [invader, seen] of watch) {
      if (turn - seen.since > 10) continue
      if (nation !== invader && nation !== seen.target) continue
      const other = nation === invader ? seen.target : invader
      for (const hex of before.cities[other] ?? []) {
        if (holderOf(game, hex) !== nation) continue
        const kind = nation === invader ? 'takes' : seen.home.has(hex) ? 'LOSES A CITY OF ITS OWN' : 'loses back a city it took'
        console.log(`   turn ${turn} (+${turn - seen.since}): the invader ${kind} at ${hex}, held by ${holding(before, hex)}`)
      }
      if (nation === invader) {
        const now = invasionOf(game, invader)
        const force = forceFor(ground, game, invader, tables[0])
        const theirs = game.cities[seen.target] ?? []
        let beside = 0, inTaken = 0, atHome = 0
        for (const unit of force) {
          if (theirs.some((hex) => gridDistance(ground.map, unit.hex, hex) <= 1)) beside++
          else if ((game.cities[invader] ?? []).includes(unit.hex)) (seen.home.has(unit.hex) ? atHome++ : inTaken++)
        }
        const empty = (game.cities[invader] ?? []).filter((hex) => !game.units.some((unit) => unit.hex === hex && unit.owner === invader && isLandUnit(unit))).length
        console.log(`   turn ${turn} (+${turn - seen.since}): plan ${now ? now.phase : 'none'}, ${relationOf(game, invader, seen.target) === Relation.War ? 'war' : 'peace'} | its cities ${(game.cities[invader] ?? []).length} (${empty} with nobody in), theirs ${theirs.length} | force ${force.length}: beside a city of theirs ${beside}, in a city taken ${inTaken}, in a city of its own ${atHome}`)
      }
    }
  }
}
