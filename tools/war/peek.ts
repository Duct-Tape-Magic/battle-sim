/**
 * One game played to a turn, and then what a nation's field units abroad stand before: for each, its weapon, the nearest
 * city of the nation it invades, how far, and its chance against it.
 *
 * Use: node tools/war/peek.ts <first.json> <second.json> <game> <turn> <nation>
 */
import { readFileSync } from 'node:fs'
import { FIRST_DIFFICULTY, NATIONS } from '../../src/data/nations.ts'
import { WEAPONS } from '../../src/data/weapons.ts'
import { playSide } from '../../src/engine/ai/skirmishAi.ts'
import { landsOf } from '../../src/engine/ai/navy.ts'
import { citiesKnown, cityNeed, forceOf, invasionOf } from '../../src/engine/bots/invasion.ts'
import { withBots } from '../../src/engine/bots/knows.ts'
import { strikesFor } from '../../src/engine/ai/sortie.ts'
import { budgetOf } from '../../src/engine/city/city.ts'
import { setRates } from '../../src/engine/city/build.ts'
import { seesHex, sightOf } from '../../src/engine/game/sight.ts'
import { wholeTable } from '../../src/engine/bots/table.ts'
import type { BotTable } from '../../src/engine/bots/table.ts'
import { startSide } from '../../src/engine/city/turn.ts'
import { groundOf, inPlay, restSide, winnerOf } from '../../src/engine/game/game.ts'
import type { GameState } from '../../src/engine/game/game.ts'
import { startGame } from '../../src/engine/game/start.ts'
import { DISCOVERIES } from '../../src/data/discoveries.ts'
import { gridDistance } from '../../src/engine/hex/grid.ts'
import { emptyDevelopment } from '../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../src/engine/map/generator.ts'
import { defenseOf } from '../../src/engine/units/battle.ts'
import { attacksLeft, countsAttacks, fliesAway, isAircraft, isLandUnit, isUnarmed, unitWeapon } from '../../src/engine/units/unit.ts'

declare const process: { readonly argv: readonly string[]; readonly env: Record<string, string | undefined> }
const LATE = process.env.WAR_LATE ? Number(process.env.WAR_LATE) : -1
const [firstName = '', secondName = '', gArg = '0', turnArg = '300', nationArg = '0', size = 'small', seatsArg = '4'] = process.argv.slice(2)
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
for (let turn = 0; turn <= until && winnerOf(game) === null; turn++) {
  game = { ...game, turn }
  if (LATE >= 0 && turn === LATE) game = { ...game, science: game.nations.map((_, n) => ({ ...(game.science?.[n] ?? { known: [], researching: null, beakers: 0 }), known: DISCOVERIES.map((one) => one.key), researching: null })) }
  for (let nation = 0; nation < game.nations.length && winnerOf(game) === null; nation++) {
    if (!inPlay(game, nation)) continue
    if (turn > 0 || nation > 0) {
      const began = startSide(ground, game, nation)
      game = began.game
      ground = began.ground
    }
    if (turn === until && nation === me) {
      // Before its move this turn: what its units abroad stand before.
      const plan = invasionOf(game, me)
      console.log('plan', JSON.stringify(plan))
      const lands = landsOf(ground).label
      const target = plan ? plan.target : -1
      const force = forceOf(game, me, tables[side[me]])
      console.log('their cities', (game.cities[target] ?? []).length, 'known', plan && target >= 0 ? citiesKnown(ground, game, me, target).length : 0, 'force', force.length)
      if (plan && target >= 0) {
        const known = new Set(citiesKnown(ground, game, me, target))
        for (const hex of game.cities[target] ?? []) {
          const holders = game.units.filter((u) => u.hex === hex && !isUnarmed(u) && isLandUnit(u))
          const beside = force.filter((u) => gridDistance(ground.map, u.hex, hex) === 1).length
          const near = force.filter((u) => gridDistance(ground.map, u.hex, hex) <= 3).length
          console.log(`city ${hex} land ${lands[hex]} ${known.has(hex) ? 'known' : 'UNKNOWN'} holders ${holders.length} (${holders.map((u) => unitWeapon(u)?.key).join(',')}) | force beside ${beside}, within 3: ${near}`)
        }
      }
      // Its aircraft: where each is, what it has left, and the nearest city of the nation it invades.
      const sightNow = sightOf(ground, game, me)
      for (const unit of game.units) {
        if (unit.owner !== me || !isAircraft(unit)) continue
        let best = -1
        let least = Infinity
        for (const hex of game.cities[target] ?? []) {
          const far = gridDistance(ground.map, unit.hex, hex)
          if (far < least) { least = far; best = hex }
        }
        const strikes = strikesFor(ground, game, unit, sightNow, 0.5).filter((strike) => strike.owner === target)
        // The nearest city of theirs that somebody holds, and whether its nation sees into it.
        let heldAt = -1
        let heldFar = Infinity
        for (const hex of game.cities[target] ?? []) {
          if (!game.units.some((u) => u.hex === hex && u.owner === target && !isUnarmed(u) && isLandUnit(u))) continue
          const far = gridDistance(ground.map, unit.hex, hex)
          if (far < heldFar) { heldFar = far; heldAt = hex }
        }
        if (heldAt >= 0) {
          const odds = defenseOf(ground, game, unit, heldAt)
          console.log(`   its defender against this aircraft: ${odds ? `${unitWeapon(odds.defender)?.key} chance ${odds.chance.toFixed(2)} ${fliesAway(unit, odds.defender) ? 'harmless' : 'SHOOTS IT DOWN'}` : 'none'} | aircraft of theirs in it: ${game.units.filter((u) => u.hex === heldAt && u.owner === target && isAircraft(u)).length}`)
        }
        console.log(`   nearest HELD city ${heldAt} far ${heldFar} ${heldAt >= 0 && seesHex(ground, sightNow, heldAt) ? 'seen' : 'unseen'}${heldAt >= 0 && plan && citiesKnown(ground, game, me, target).includes(heldAt) ? ' known' : ' UNKNOWN'}`)
        console.log(`air ${unit.id} ${unitWeapon(unit)?.key} at ${unit.hex}${ground.development.cityAt[unit.hex] >= 0 ? ' (city)' : ''} moves ${unit.movesLeft} attacks ${countsAttacks(unit) ? attacksLeft(unit) : '-'} | nearest city of theirs ${best} far ${least} ${best >= 0 && seesHex(ground, sightNow, best) ? 'seen' : 'unseen'} | strikes on them in reach ${strikes.length} (${strikes.slice(0, 4).map((strike) => `${strike.target}${strike.bombs ? 'b' : ''}:${strike.chance.toFixed(2)}`).join(' ')})`)
      }
      for (const unit of game.units) {
        if (unit.owner !== me || unitWeapon(unit)?.key !== 'aircraft-carrier') continue
        let least = Infinity
        for (const hex of game.cities[target] ?? []) least = Math.min(least, gridDistance(ground.map, unit.hex, hex))
        console.log(`carrier ${unit.id} at ${unit.hex}${ground.development.cityAt[unit.hex] >= 0 ? ' (city)' : ''} | aboard ${game.units.filter((u) => u.owner === me && u.hex === unit.hex && isAircraft(u)).length} aircraft | nearest city of theirs far ${least}`)
      }
      console.log('building carriers:', game.towns.filter((t) => (game.cities[me] ?? []).includes(t.hex) && t.build?.kind === 'unit' && t.build.weapon !== null && WEAPONS[t.build.weapon]?.key === 'aircraft-carrier').length, '| ports', game.towns.filter((t) => (game.cities[me] ?? []).includes(t.hex) && t.port).length)
      console.log('money', Math.round(game.treasury[me] ?? 0), 'tax', game.rates[me]?.tax)
      for (const tax of [30, 60, 80, 100]) {
        const b = budgetOf(ground, setRates(game, me, { tax, luxury: 0, science: 100 - tax }), me)
        console.log(`  at tax ${tax}: net ${Math.round(b.net)} a turn`, JSON.stringify(b).slice(0, 300))
      }
      for (const unit of force) {
        let best = -1
        let least = Infinity
        for (const hex of game.cities[target] ?? []) {
          const far = gridDistance(ground.map, unit.hex, hex)
          if (far < least) { least = far; best = hex }
        }
        const odds = best >= 0 ? defenseOf(ground, game, unit, best) : null
        const holders = best >= 0 ? game.units.filter((u) => u.hex === best && !isUnarmed(u) && isLandUnit(u)) : []
        console.log(`unit ${unit.id} ${unitWeapon(unit)?.key}/${unit.soldier} at ${unit.hex} land ${lands[unit.hex]} moves ${unit.movesLeft} | city ${best} far ${least} need ${best >= 0 ? cityNeed(ground, game, me, tables[side[me]], best, force) : 0} holders ${holders.length} (${holders.slice(0, 4).map((u) => unitWeapon(u)?.key + '/' + u.soldier).join(',')}) chance ${odds ? odds.chance.toFixed(2) : 'none'}`)
      }
    }
    const played = playSide(ground, game, nation)
    if (turn === until && nation === me) {
      for (const step of played.steps) {
        if (step.kind === 'fight') console.log(`fight: ${unitWeapon(step.report.attacker)?.key} ${step.report.attacker.id} at ${step.report.hex} ${step.report.won ? 'won' : 'lost'}`)
        else if (step.kind === 'move') console.log(`move: ${step.unit.id} ${step.path.join('>')}${step.captured.length > 0 ? ' (a city taken)' : ''}`)
      }
    }
    ground = played.ground
    game = restSide(played.game, nation)
  }
}
