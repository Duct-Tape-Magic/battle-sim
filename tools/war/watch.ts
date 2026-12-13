/**
 * Whole games between two rival tables, with what the war engine's work needs to see: who took what and when, and at set
 * turns each nation's army, air force, fleet, money and wars. Seats go by turns to the first and the second table, as in
 * tools/duel.ts; with `swap` the other way round.
 *
 * Use: node tools/war/watch.ts <first.json> <second.json> <games> <from> [size] [nations] > out.json
 * Game g uses world `duel-${g >> 1}`, and swaps the seats when g is odd: the same worlds and seats as tools/duel.ts.
 */
import { readFileSync } from 'node:fs'
import { Building } from '../../src/data/buildings.ts'
import { FIRST_DIFFICULTY, NATIONS } from '../../src/data/nations.ts'
import { playSide } from '../../src/engine/ai/skirmishAi.ts'
import { ageOf } from '../../src/engine/bots/share.ts'
import { isFlak } from '../../src/engine/bots/fleet.ts'
import { fieldOf, invasionOf, citiesKnown } from '../../src/engine/bots/invasion.ts'
import { colonySite, sitesFor } from '../../src/engine/bots/colonies.ts'
import { cityGapOf } from '../../src/engine/bots/table.ts'
import { strengthBeside } from '../../src/engine/diplomacy/diplomacy.ts'
import { withBots } from '../../src/engine/bots/knows.ts'
import { landsOf } from '../../src/engine/ai/navy.ts'
import { wholeTable } from '../../src/engine/bots/table.ts'
import type { BotTable } from '../../src/engine/bots/table.ts'
import { has } from '../../src/engine/city/city.ts'
import { governmentOf } from '../../src/engine/city/government.ts'
import { startSide } from '../../src/engine/city/turn.ts'
import { gridDistance } from '../../src/engine/hex/grid.ts'
import { groundOf, inPlay, Relation, relationOf, restSide, townAt, winnerOf } from '../../src/engine/game/game.ts'
import type { GameState } from '../../src/engine/game/game.ts'
import { startGame } from '../../src/engine/game/start.ts'
import { DISCOVERIES } from '../../src/data/discoveries.ts'
import { emptyDevelopment } from '../../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../../src/engine/map/generator.ts'
import { scienceOf } from '../../src/engine/science/science.ts'
import { attacksLeft, carriesOf, countsAttacks, hangarOf, isAircraft, isLandUnit, isSettlers, isShip, isUnarmed, unitWeapon } from '../../src/engine/units/unit.ts'

declare const process: { readonly argv: readonly string[]; readonly env: Record<string, string | undefined> }
const LATE = process.env.WAR_LATE ? Number(process.env.WAR_LATE) : -1
const [firstName = '', secondName = '', gamesArg = '2', fromArg = '0', size = 'small', nationsArg = '4', traceArg = ''] = process.argv.slice(2)
/** With a seventh word `trace`: a line to the error stream for every turn of a nation with an invasion plan. */
const tracing = traceArg === 'trace'
const tables: BotTable[] = [firstName, secondName].map((name) => wholeTable(JSON.parse(readFileSync(name, 'utf8')) as BotTable))
const games = Number(gamesArg)
const from = Number(fromArg)
const seats = Number(nationsArg)
const STEP = 50
const rows: unknown[] = []

for (let g = from; g < from + games; g++) {
  const world = g >> 1
  const swap = g % 2 === 1
  const map = generateMap(mapSettings(`duel-${world}`, size as never))
  let ground = groundOf(map, emptyDevelopment(map))
  const side = Array.from({ length: seats }, (_, seat) => ((seat % 2 === 0) !== swap ? 0 : 1))
  const roster = side.map((_, seat) => NATIONS[(world + seat) % NATIONS.length])
  const started = startGame(ground, { nations: roster.map((n) => ({ name: n.name, color: n.color, leader: n.leader, personality: n.personality })), player: -1, difficulty: FIRST_DIFFICULTY })
  if (started.units.length === 0 || started.nations.length < seats) continue
  let game: GameState = withBots(ground, { ...started, playbooks: side.map(() => null) }, side.map((s) => tables[s]))
  const count = game.nations.length
  const captures: number[][] = []
  /** Every change of an invasion plan: [turn, nation, phase, target, need, field units, by sea, the target's field units, its cities, strength beside it]. */
  const plans: (number | string)[][] = []
  const airTurns: number[][] = []
  const phases = side.map(() => '')
  const gone = side.map(() => -1)
  const marks: Record<number, unknown> = {}
  // What each nation did since the last mark.
  const fresh = () => side.map(() => ({ landHits: 0, landWins: 0, cityHits: 0, cityWins: 0, airHits: 0, airWins: 0, bombs: 0, bombWins: 0, seaHits: 0, lostUnits: 0, lostAir: 0, refuel: 0, taken: 0, lost: 0 }))
  let did = fresh()
  const snap = () => {
    const lands = landsOf(ground).label
    const out = game.nations.map((_, n) => {
      if (!inPlay(game, n)) return null
      const home = new Set((game.cities[n] ?? []).map((hex) => lands[hex]))
      let field = 0, empty = 0, inCity = 0, guards = 0, flak = 0, air = 0, bombers = 0, airEmpty = 0, warships = 0, ferries = 0, carriers = 0, abroad = 0, afloat = 0, settlers = 0, citizens = 0, walls = 0
      for (const unit of game.units) {
        if (unit.owner !== n) continue
        const weapon = unitWeapon(unit)
        if (isAircraft(unit)) { air++; if (weapon && weapon.key.includes('bomber')) bombers++; if (countsAttacks(unit) && attacksLeft(unit) <= 0) airEmpty++; continue }
        if (isShip(unit)) { if (hangarOf(unit) > 0) carriers++; else if (carriesOf(unit) > 0) ferries++; else warships++; continue }
        if (isSettlers(unit)) { settlers++; continue }
        if (isUnarmed(unit) || !isLandUnit(unit)) continue
        if (isFlak(unit)) { flak++; continue }
        if (unit.soldier === 0 || unit.soldier === 4) guards++
        else {
          field++
          if (countsAttacks(unit) && attacksLeft(unit) <= 0) empty++
          if (ground.development.cityAt[unit.hex] >= 0) inCity++
          if (lands[unit.hex] < 0) afloat++
          else if (!home.has(lands[unit.hex])) abroad++
        }
      }
      for (const hex of game.cities[n] ?? []) { const town = townAt(game, hex); citizens += town?.citizens ?? 0; if (town && has(town, Building.Fortress)) walls++ }
      let wars = 0, landWars = 0
      for (let o = 0; o < count; o++) {
        if (o === n || !inPlay(game, o) || relationOf(game, n, o) !== Relation.War) continue
        wars++
        if ((game.cities[o] ?? []).some((hex) => home.has(lands[hex]))) landWars++
      }
      const colony = colonySite(ground, game, n, tables[side[n]]) >= 0 ? 1 : 0
      const freeSites = sitesFor(ground, tables[side[n]].cities.siteWorth, cityGapOf(tables[side[n]])).hexes.length
      return { colony, freeSites, side: side[n], rule: governmentOf(game, n).key, age: ageOf(game, n), known: scienceOf(game, n).known.length, cities: (game.cities[n] ?? []).length, citizens, money: Math.round(game.treasury[n] ?? 0), tax: game.rates[n]?.tax ?? 0, field, empty, inCity, guards, flak, walls, air, bombers, airEmpty, warships, ferries, carriers, abroad, afloat, settlers, wars, landWars, did: did[n] }
    })
    did = fresh()
    return out
  }
  let turn = 0
  for (; turn < 600 && winnerOf(game) === null; turn++) {
    game = { ...game, turn }
    // WAR_LATE=<turn>: from that turn every nation knows every discovery, so that a test has hundreds of turns of bombers, tanks and carriers.
    if (LATE >= 0 && turn === LATE) game = { ...game, science: game.nations.map((_, n) => ({ ...(game.science?.[n] ?? { known: [], researching: null, beakers: 0 }), known: DISCOVERIES.map((one) => one.key), researching: null })) }
    if (turn > 0 && turn % STEP === 0) marks[turn] = snap()
    for (let nation = 0; nation < count && winnerOf(game) === null; nation++) {
      if (!inPlay(game, nation)) continue
      if (turn > 0 || nation > 0) {
        const began = startSide(ground, game, nation)
        game = began.game
        ground = began.ground
      }
      const before = new Map<number, number>()
      game.cities.forEach((list, owner) => list.forEach((hex) => before.set(hex, owner)))
      const lands = landsOf(ground).label
      const mine = new Set((game.cities[nation] ?? []).map((hex) => lands[hex]))
      const played = playSide(ground, game, nation)
      for (const step of played.steps) {
        const me = did[nation]
        if (step.kind === 'fight') {
          const report = step.report
          const attacker = report.attacker
          me.refuel += report.refuel ?? 0
          if (isAircraft(attacker)) { me.airHits++; if (report.won) me.airWins++ }
          else if (isShip(attacker)) me.seaHits++
          else if (ground.development.cityAt[report.hex] >= 0 && !report.intercepted) { me.cityHits++; if (report.won) me.cityWins++ }
          else { me.landHits++; if (report.won) me.landWins++ }
          for (const dead of report.destroyed) {
            if (dead.owner === nation) { me.lostUnits++; if (isAircraft(dead)) me.lostAir++ }
          }
        } else if (step.kind === 'bomb') {
          me.bombs++
          if (step.report.won) me.bombWins++
          me.refuel += step.report.refuel ?? 0
          if (step.report.destroyed.length > 0) me.lostAir++
        }
      }
      const hit = { city: 0, cityWon: 0, air: 0, airWon: 0, land: 0, landWon: 0, lost: 0 }
      {
        for (const step of played.steps) {
          if (step.kind !== 'fight') continue
          const report = step.report
          if (isAircraft(report.attacker)) { hit.air++; if (report.won) hit.airWon++ }
          else if (isShip(report.attacker)) continue
          else if (ground.development.cityAt[report.hex] >= 0 && !report.intercepted) { hit.city++; if (report.won) hit.cityWon++ }
          else { hit.land++; if (report.won) hit.landWon++ }
          for (const dead of report.destroyed) if (dead.owner === nation) hit.lost++
        }
      }
      ground = played.ground
      game = restSide(played.game, nation)
      const plan = invasionOf(game, nation)
      if (tracing && plan && plan.phase !== 'rest') {
        const t = plan.target
        const theirs = new Set((game.cities[t] ?? []).map((hex) => lands[hex]))
        let field = 0, there = 0, afloat = 0, near = 0, ferries = 0, room = 0, bombers = 0, carriers = 0, foes = 0, foesIn = 0
        for (const unit of game.units) {
          if (unit.owner === t && !isUnarmed(unit) && isLandUnit(unit)) { foes++; if (ground.development.cityAt[unit.hex] >= 0) foesIn++ }
          if (unit.owner !== nation) continue
          if (isAircraft(unit)) { if (unitWeapon(unit)?.key.includes('bomber')) bombers++; continue }
          if (isShip(unit)) { if (hangarOf(unit) > 0) carriers++; else if (carriesOf(unit) > 0) { ferries++; room += carriesOf(unit) } continue }
          if (isUnarmed(unit) || !isLandUnit(unit) || isFlak(unit) || unit.soldier === 0 || unit.soldier === 4) continue
          field++
          if (lands[unit.hex] < 0) afloat++
          else if (theirs.has(lands[unit.hex]) && !mine.has(lands[unit.hex])) there++
          if (Math.abs(0) === 0 && gridDistance(ground.map, unit.hex, plan.muster) <= 3) near++
        }
        console.error(`g${g} t${turn} n${nation}(${side[nation] === 0 ? 'engine' : 'base'}) ${plan.phase}${plan.bySea ? ' sea' : ' land'} ->n${t}(${side[t] === 0 ? 'engine' : 'base'}) need ${plan.need} field ${field} near ${near} afloat ${afloat} across ${there} | ferries ${ferries} room ${room} bombers ${bombers} carriers ${carriers} | their cities ${(game.cities[t] ?? []).length} units ${foes} (${foesIn} in cities) | city ${hit.cityWon}/${hit.city} land ${hit.landWon}/${hit.land} air ${hit.airWon}/${hit.air} lost ${hit.lost} | mine ${(game.cities[nation] ?? []).length} money ${Math.round(game.treasury[nation] ?? 0)}`)
      }
      const phase = plan ? `${plan.phase}:${plan.target}` : ''
      if (phase !== phases[nation]) {
        phases[nation] = phase
        const t = plan && plan.target >= 0 ? plan.target : -1
        plans.push([turn, nation, plan ? plan.phase : 'none', t, plan ? plan.need : 0, fieldOf(game, nation).length, plan && plan.bySea ? 1 : 0, t >= 0 ? fieldOf(game, t).length : 0, t >= 0 ? (game.cities[t] ?? []).length : 0, t >= 0 ? Math.round(strengthBeside(game, nation, t)) : 0, (game.cities[nation] ?? []).length, t >= 0 ? citiesKnown(ground, game, nation, t).length : 0])
      }
      let taken = 0
      let overSea = 0
      const fromWhom = new Map<number, number>()
      for (const hex of game.cities[nation] ?? []) {
        const was = before.get(hex)
        if (was === undefined || was === nation) continue
        taken++
        if (!mine.has(lands[hex])) overSea++
        fromWhom.set(was, (fromWhom.get(was) ?? 0) + 1)
        did[was].lost++
      }
      did[nation].taken += taken
      for (const [was, n] of fromWhom) captures.push([turn, nation, was, n, overSea])
      // A turn of a strike by a nation with bombers, or any turn its aircraft attacked: [turn, nation, target, bombers, bombers out of attacks, air attacks, won, attacks on cities by land, won, cities taken, money, tax].
      if (hit.air > 0 || (plan && (plan.phase === 'strike' || plan.phase === 'bomb'))) {
        let bombers = 0, dry = 0
        for (const unit of game.units) {
          if (unit.owner !== nation || !isAircraft(unit) || !unitWeapon(unit)?.key.includes('bomber')) continue
          bombers++
          if (countsAttacks(unit) && attacksLeft(unit) <= 0) dry++
        }
        // And after those: its support planes, how many of them are in the air, the armed land units left in the cities of the nation it strikes, and that nation's cities.
        const planes = game.units.filter((unit) => unit.owner === nation && (unitWeapon(unit)?.seats ?? 0) > 0)
        const struck = plan && (plan.phase === 'strike' || plan.phase === 'bomb') ? plan.target : -1
        const theirCities = struck >= 0 ? (game.cities[struck] ?? []) : []
        const held = new Set(theirCities)
        const left = game.units.filter((unit) => unit.owner === struck && held.has(unit.hex) && isLandUnit(unit) && !isUnarmed(unit)).length
        // And after those again: 1 in the bombing and 0 in the strike, the nation's cities nobody holds, its own carriers, and those of them within 4 hexes of a city of the nation.
        const carriersOf = game.units.filter((unit) => unit.owner === nation && unitWeapon(unit)?.key === 'aircraft-carrier')
        if (bombers > 0) airTurns.push([turn, nation, struck, bombers, dry, hit.air, hit.airWon, hit.city, hit.cityWon, taken, Math.round(game.treasury[nation] ?? 0), game.rates[nation]?.tax ?? 0, planes.length, planes.filter((unit) => unit.aloft !== undefined).length, left, theirCities.length, plan && plan.phase === 'bomb' ? 1 : 0, theirCities.filter((city) => !game.units.some((unit) => unit.owner === struck && unit.hex === city && isLandUnit(unit) && !isUnarmed(unit))).length, carriersOf.length, carriersOf.filter((ship) => theirCities.some((city) => gridDistance(ground.map, ship.hex, city) <= 4)).length])
      }
      for (let o = 0; o < count; o++) if (gone[o] < 0 && !inPlay(game, o)) gone[o] = turn
    }
  }
  rows.push({ g, world, turn, side, winner: winnerOf(game), captures, gone, plans, airTurns, marks, end: snap() })
}
console.log(JSON.stringify(rows))
