/**
 * What stands in every nation's cities at chosen turns of one game, and what it would take bombers to empty them: for each
 * nation its cities, the armed land units in them, the guns made for aircraft, the fighters that come up, and for a bomber
 * and a modern bomber the attacks needed on average to beat every one of them, the bombers lost on the way, and the fuel
 * money. The sums are for a bomber that is beside each city: where it is based is not counted.
 *
 * Use: WAR_LATE=150 node tools/war/census.ts <first.json> <second.json> <game> <turn,turn,...> [size] [nations]
 * One line of JSON for each nation at each turn.
 */
import { readFileSync } from 'node:fs'
import { FIRST_DIFFICULTY, NATIONS } from '../../src/data/nations.ts'
import { Building } from '../../src/data/buildings.ts'
import { DISCOVERIES } from '../../src/data/discoveries.ts'
import { Soldier } from '../../src/data/soldiers.ts'
import { attacksOf, isFlak, refuelOf, weaponByKey } from '../../src/data/weapons.ts'
import { playSide } from '../../src/engine/ai/skirmishAi.ts'
import { withBots } from '../../src/engine/bots/knows.ts'
import { wholeTable } from '../../src/engine/bots/table.ts'
import type { BotTable } from '../../src/engine/bots/table.ts'
import { startSide } from '../../src/engine/city/turn.ts'
import { groundOf, inPlay, restSide, townAt, winnerOf } from '../../src/engine/game/game.ts'
import type { GameState, Ground } from '../../src/engine/game/game.ts'
import { startGame } from '../../src/engine/game/start.ts'
import { emptyDevelopment } from '../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../src/engine/map/generator.ts'
import { defenseOf } from '../../src/engine/units/battle.ts'
import { isAircraft, isLandUnit, isUnarmed, numbersOf, unitWeapon } from '../../src/engine/units/unit.ts'
import type { Unit } from '../../src/engine/units/unit.ts'

declare const process: { readonly argv: readonly string[]; readonly env: Record<string, string | undefined> }
const LATE = process.env.WAR_LATE ? Number(process.env.WAR_LATE) : -1
const [firstName = '', secondName = '', gArg = '0', turnsArg = '300', size = 'small', seatsArg = '4'] = process.argv.slice(2)
const tables: BotTable[] = [firstName, secondName].map((name) => wholeTable(JSON.parse(readFileSync(name, 'utf8')) as BotTable))
const g = Number(gArg)
const turns = turnsArg.split(',').map(Number)
const until = Math.max(...turns)
const world = g >> 1
const swap = g % 2 === 1
const map = generateMap(mapSettings(`duel-${world}`, size as never))
let ground = groundOf(map, emptyDevelopment(map))
const side = Array.from({ length: Number(seatsArg) }, (_, seat) => ((seat % 2 === 0) !== swap ? 0 : 1))
const roster = side.map((_, seat) => NATIONS[(world + seat) % NATIONS.length])
const started = startGame(ground, { nations: roster.map((n) => ({ name: n.name, color: n.color, leader: n.leader, personality: n.personality })), player: -1, difficulty: FIRST_DIFFICULTY })
let game: GameState = withBots(ground, { ...started, playbooks: side.map(() => null) }, side.map((s) => tables[s]))

/** What it takes a bomber with this weapon to beat everything that defends the cities of a nation, one fight at a time. */
function clearing(land: Ground, now: GameState, nation: number, key: string): { attacks: number; lost: number; worst: number; first: number } {
  const weapon = weaponByKey(key)
  let attacks = 0
  let lost = 0
  let worst = 1
  let firstSum = 0
  let firstCount = 0
  let state = now
  const attacker = (nation + 1) % now.nations.length
  for (const city of now.cities[nation] ?? []) {
    let from = -1
    for (let d = 0; d < 6 && from < 0; d++) from = land.neighbors[city * 6 + d]
    if (from < 0) continue
    const bomber: Unit = { id: -5, owner: attacker, hex: from, soldier: Soldier.Operator, weapon: weapon.id, movesLeft: weapon.movement, fortified: false, dugIn: false, training: 1, wins: 0, drilled: 0, job: null, tends: -1, home: -1 }
    let first = true
    for (let guard = 0; guard < 60; guard++) {
      const here = { ...state, units: [...state.units, bomber] }
      const odds = defenseOf(land, here, bomber, city)
      if (!odds) break
      const chance = Math.max(0.01, odds.chance)
      if (first) {
        firstSum += chance
        firstCount++
        first = false
      }
      attacks += 1 / chance
      worst = Math.min(worst, chance)
      // A gun made for aircraft, or a fighter that comes up, shoots down the bomber that loses to it.
      if (isFlak(unitWeapon(odds.defender)) || isAircraft(odds.defender)) lost += (1 - chance) / chance
      state = { ...state, units: state.units.filter((unit) => unit.id !== odds.defender.id) }
    }
  }
  return { attacks, lost, worst, first: firstCount > 0 ? firstSum / firstCount : 1 }
}

for (let turn = 0; turn <= until && winnerOf(game) === null; turn++) {
  game = { ...game, turn }
  if (LATE >= 0 && turn === LATE) game = { ...game, science: game.nations.map((_, n) => ({ ...(game.science?.[n] ?? { known: [], researching: null, beakers: 0 }), known: DISCOVERIES.map((one) => one.key), researching: null })) }
  if (turns.includes(turn)) {
    for (let nation = 0; nation < game.nations.length; nation++) {
      if (!inPlay(game, nation)) continue
      const cities = game.cities[nation] ?? []
      let holders = 0
      let empty = 0
      let guns = 0
      let gunCities = 0
      let walled = 0
      let most = 0
      const kinds: Record<string, number> = {}
      for (const city of cities) {
        const inside = game.units.filter((unit) => unit.hex === city && unit.owner === nation && isLandUnit(unit) && !isUnarmed(unit))
        holders += inside.length
        most = Math.max(most, inside.length)
        if (inside.length === 0) empty++
        const flak = inside.filter((unit) => isFlak(unitWeapon(unit))).length
        guns += flak
        if (flak > 0) gunCities++
        if ((townAt(game, city)?.buildings[Building.Fortress] ?? 0) > 0) walled++
        for (const unit of inside) {
          const key = unitWeapon(unit)?.key ?? '-'
          kinds[key] = (kinds[key] ?? 0) + 1
        }
      }
      const fighters = game.units.filter((unit) => unit.owner === nation && isAircraft(unit) && numbersOf(unit).attack > 0).length
      const row = {
        g,
        turn,
        nation,
        side: side[nation],
        cities: cities.length,
        holders,
        empty,
        most,
        guns,
        gunCities,
        walled,
        aircraft: fighters,
        kinds,
        bomber: clearing(ground, game, nation, 'bomber'),
        modern: clearing(ground, game, nation, 'jet-bomber'),
        fuel: { bomber: refuelOf(weaponByKey('bomber')) / attacksOf(weaponByKey('bomber')), modern: refuelOf(weaponByKey('jet-bomber')) / attacksOf(weaponByKey('jet-bomber')) },
      }
      console.log(JSON.stringify(row))
    }
  }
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
  }
}
