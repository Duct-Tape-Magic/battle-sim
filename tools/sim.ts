/**
 * The simulator: the computer's nations play one another on many worlds
 * with no screen, and a balance report is printed (PLAN.md, section 4.7).
 *
 * Run with:  npm run sim
 *            npm run sim -- 500 standard        (how many games, and the size of the worlds)
 *            npm run sim -- 200 small even      (and another rule for when a hunter attacks: even, linear or always)
 *            npm run sim -- 200 small game 6    (and how many nations: 2 to 8, four if not said)
 *
 * Each game is a game as the new-game screen starts one, on its own world,
 * with no player: every nation is played by the computer, and all know the
 * land. The nations come from the roster in turn, so that every personality
 * sits in every seat. The same command always prints the same report.
 */

import { BUILDINGS } from '../src/data/buildings.ts'
import { TACTICS } from '../src/data/cabinet.ts'
import { DISCOVERIES, startingDiscoveries } from '../src/data/discoveries.ts'
import { EVEN_DIFFICULTY, NATIONS, PERSONALITIES } from '../src/data/nations.ts'
import { Soldier, SOLDIERS, Training } from '../src/data/soldiers.ts'
import { GOVERNMENTS } from '../src/data/governments.ts'
import { WONDERS } from '../src/data/wonders.ts'
import { landsOf } from '../src/engine/ai/navy.ts'
import { attackWill, FAIR_CHANCE, HOME_GUARDS, playSide } from '../src/engine/ai/skirmishAi.ts'
import type { Will } from '../src/engine/ai/skirmishAi.ts'
import { cabinetOf, salariesOf } from '../src/engine/cabinet/cabinet.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { budgetOf, inDisorder, townsOf } from '../src/engine/city/city.ts'
import { scienceOf } from '../src/engine/science/science.ts'
import { groundOf, inPlay, Relation, relationOf, restSide, winnerOf, wonAsSuperpower } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { startGame } from '../src/engine/game/start.ts'
import { END_TURN } from '../src/data/economy.ts'
import { gridDistance } from '../src/engine/hex/grid.ts'
import { emptyDevelopment } from '../src/engine/map/development.ts'
import { generateMap, mapSettings, WORLD_SIZES } from '../src/engine/map/generator.ts'
import type { WorldSizeKey } from '../src/engine/map/generator.ts'
import { shelters } from '../src/engine/units/battle.ts'
import type { BattleReport } from '../src/engine/units/battle.ts'
import { isWater } from '../src/engine/units/movement.ts'
import { isAircraft, isShip, unitName } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'

/** The little of Node this tool uses. */
declare const process: { readonly argv: readonly string[]; exit(code: number): never }

/** A game with no winner by this turn is called off. */
const MOST_TURNS = END_TURN

const games = Math.max(1, Math.floor(Number(process.argv[2] ?? 100)) || 100)
const sizeArg = process.argv[3] ?? 'small'
if (!(sizeArg in WORLD_SIZES)) {
  console.error(`Unknown world size "${sizeArg}". Use one of: ${Object.keys(WORLD_SIZES).join(', ')}.`)
  process.exit(1)
}
const size = sizeArg as WorldSizeKey
/** Rules for when a hunter attacks, to try against the game's own. */
const WILLS: Readonly<Record<string, { readonly will: Will; readonly words: string }>> = {
  game: { will: attackWill, words: '' },
  even: { will: (chance) => (chance >= FAIR_CHANCE ? 1 : 0), words: 'a hunter attacks only at an even chance or better' },
  linear: { will: (chance) => chance, words: 'a hunter is as likely to attack as it is to win' },
  always: { will: () => 1, words: 'a hunter attacks whatever its chance' },
}
const willArg = process.argv[4] ?? 'game'
if (!(willArg in WILLS)) {
  console.error(`Unknown rule "${willArg}". Use one of: ${Object.keys(WILLS).join(', ')}.`)
  process.exit(1)
}
const { will, words: willWords } = WILLS[willArg]
const nationCount = Math.min(NATIONS.length, Math.max(2, Math.floor(Number(process.argv[5] ?? 4)) || 4))

/** One row of the tables by unit: what a kind of unit did over all the games. */
interface Tally {
  fielded: number
  lost: number
  attacks: number
  attacksWon: number
  chanceGiven: number
  defended: number
  held: number
}

const tallies = new Map<string, Tally>()
function tallyOf(unit: Unit): Tally {
  // By soldiers and weapon, whatever the training: a unit is promoted as it fights.
  const name = unitName({ ...unit, training: Training.Regular })
  let tally = tallies.get(name)
  if (!tally) {
    tally = { fielded: 0, lost: 0, attacks: 0, attacksWon: 0, chanceGiven: 0, defended: 0, held: 0 }
    tallies.set(name, tally)
  }
  return tally
}

let played = 0
let skipped = 0
const wins = NATIONS.map(() => 0)
/** By personality: the nations that played, and the games they won. */
const seats = PERSONALITIES.map(() => 0)
const personalityWins = PERSONALITIES.map(() => 0)
/** Over all games: nations in them, and nations whose last city fell. */
let nationsPlayed = 0
let destroyed = 0
/** Pairs of nations that met, went from peace to war, and made peace. */
let meetings = 0
let warsDeclared = 0
let peaceMade = 0
/** Turns of nations in play, and those spent at war with a nation they had met. */
let nationTurns = 0
let warTurns = 0
let firstWarTurn = 0
let gamesWithWar = 0
/** Cities taken by walking in: free ones, and ones another nation held. */
let takenFree = 0
let takenFromNation = 0
let undecided = 0
let decidedTurns = 0
let shortest = Infinity
let longest = 0
let apart = 0
let fights = 0
let attackerWon = 0
let chanceGiven = 0
let rolls = 0
let firstFightTurn = 0
let gamesWithFights = 0
let quietTurns = 0
let lostInStacks = 0
let winnerLeft = 0
/** Decided games that ended with the loser's last city taken; the rest ended with its army destroyed. */
let byCity = 0
/** Cities at the end of all games: held by a nation still in play, on average; by the winner; and free. */
const citiesHeld = [0, 0, 0]
let cityCount = 0
/** Decided games won by holding four cities in five. */
let bySuperpower = 0
/** Over all games: units mustered, units that deserted for want of pay, cities founded, Settlers' works finished. */
let mustered = 0
let deserted = 0
let founded = 0
let works = 0
/** Over all games: improvements the armies wrecked, and the games in which any was. */
let wrecked = 0
let gamesWithWrecks = 0
/** Cabinets, over all games and both sides: officials hired, retired, resigned for want of pay, and seated at the end. */
let hired = 0
let retired = 0
let resigned = 0
let endOfficials = 0
let endSalaries = 0
/** For each discovery and each tactic: the sides that got it, and the turns it took them, added up. */
const discoveredBy = new Map<string, { sides: number; turns: number }>()
const developedBy = new Map<number, { sides: number; turns: number }>()
/** Fights in which the attacker's commander, or the defender's, added something. */
let ledAttacks = 0
let ledDefenses = 0
/** Cities sampled as each side's turn begins, and those in disorder and with no order. */
let townSamples = 0
let inDisorderSamples = 0
let idleSamples = 0
/** Buildings finished, by building id, and discoveries known at the end. */
const builtCount = BUILDINGS.map(() => 0)
let endDiscoveries = 0
let endScience = 0
let endBuildingCost = 0
/** At the end of all games: each side's units, citizens, income and upkeep, and the turns the games ran. */
let endUnits = 0
/** Over all games: the ships a nation had at the end, the fights a ship began, and the times soldiers went aboard one. */
let endShips = 0
let seaFights = 0
let boardings = 0
/** Over all games: the cities bombed by aircraft, the times the bombs fell, and the cities standing at the end on a landmass no nation started on. */
let bombings = 0
let bombsFell = 0
let overseasCities = 0
let mostShips = 0
let wondersBuilt = 0
const wonderGames = WONDERS.map(() => 0)
const governmentsAtEnd = GOVERNMENTS.map(() => 0)
let revolutions = 0
let caravansBuilt = 0
/** Over all games: aircraft built, the attacks they flew, the times a fighter came up to meet one, and stretches of railroad laid. */
let aircraftBuilt = 0
let airStrikes = 0
let airStrikesWon = 0
let interceptions = 0
let railsLaid = 0
let endAircraft = 0
let envoysBuilt = 0
let routesAtEnd = 0
let stolen = 0
let endCitizens = 0
let endIncome = 0
let endUpkeep = 0
let endTreasury = 0
let turnsPlayed = 0
/** In games with no winner: the nations still in play, the units they had, and how many of them were at peace with everyone. */
let undecidedNations = 0
let undecidedUnits = 0
let undecidedAtPeace = 0
/** Games with no winner in which every nation was down to its guards, which never attack. */
let guardsOnly = 0
/** How often each thing helped the defender, by its label. */
const helped = new Map<string, number>()
let noHelp = 0
let inShelter = 0
/** Fights by the attacker's chance: under 40%, 40 to 49, 50 to 59, 60 to 69, 70 and over. */
const BANDS = ['under 40%', '40 to 49%', '50 to 59%', '60 to 69%', '70% and over']
const bandFights = BANDS.map(() => 0)
const bandWon = BANDS.map(() => 0)
let slowestTurn = 0
const started = performance.now()

function record(report: BattleReport, sheltered: boolean): void {
  fights++
  rolls += report.roll
  chanceGiven += report.chance
  if (report.won) attackerWon++
  const attacker = tallyOf(report.attacker)
  attacker.attacks++
  attacker.chanceGiven += report.chance
  if (report.won) attacker.attacksWon++
  const defender = tallyOf(report.defender)
  defender.defended++
  if (!report.won) defender.held++
  for (const unit of report.destroyed) tallyOf(unit).lost++
  if (report.won) lostInStacks += report.destroyed.length - 1
  if (report.bonuses.length === 0) noHelp++
  // A commander goes by a name: all of them are counted as one thing.
  const led = (label: string): boolean => label.startsWith('General ') || label.endsWith('subordinate')
  if (report.attackBonuses.some((bonus) => led(bonus.label))) ledAttacks++
  for (const bonus of report.bonuses) {
    const label = led(bonus.label) ? 'Its commander' : bonus.label
    if (label === 'Its commander') ledDefenses++
    helped.set(label, (helped.get(label) ?? 0) + 1)
  }
  if (sheltered) inShelter++
  const band = report.chance < 0.4 ? 0 : report.chance < 0.5 ? 1 : report.chance < 0.6 ? 2 : report.chance < 0.7 ? 3 : 4
  bandFights[band]++
  if (report.won) bandWon[band]++
}

for (let g = 0; g < games; g++) {
  const map = generateMap(mapSettings(`sim-${g}`, size))
  let ground = groundOf(map, emptyDevelopment(map))
  const citiesAtStart = ground.development.cities.length
  // Every nation is the computer, which knows the land from the start. The roster starts one further on each game.
  const roster = Array.from({ length: nationCount }, (_, seat) => NATIONS[(g + seat) % NATIONS.length])
  let game: GameState = startGame(ground, {
    nations: roster.map((nation) => ({ name: nation.name, color: nation.color, leader: nation.leader, personality: nation.personality })),
    player: -1,
    difficulty: EVEN_DIFFICULTY,
  })
  if (game.units.length === 0) {
    skipped++
    continue
  }
  played++
  // For trying the last age out: every nation knows every discovery from the first turn.
  if (process.argv[6] === 'modern') {
    game = { ...game, science: game.science.map((one) => ({ ...one, known: DISCOVERIES.map((discovery) => discovery.key), researching: null })) }
  }
  const sides = game.nations.length
  nationsPlayed += sides
  for (const nation of game.nations) seats[nation.personality]++
  let firstWar = -1
  apart += gridDistance(map, game.units[0].hex, game.units[1].hex)
  for (const unit of game.units) tallyOf(unit).fielded++
  const startLands = new Set(game.units.map((unit) => landsOf(ground).label[unit.hex]))

  let firstFight = -1
  let lastFight = -1
  let wreckedHere = 0
  let turn = 0
  for (; turn < MOST_TURNS && winnerOf(game) === null; turn++) {
    game = { ...game, turn }
    for (let nation = 0; nation < game.nations.length && winnerOf(game) === null; nation++) {
      if (!inPlay(game, nation)) continue
      nationTurns++
      if (game.nations.some((_, other) => other !== nation && inPlay(game, other) && relationOf(game, nation, other) === Relation.War)) warTurns++
      const before = performance.now()
      // The side that moves first has had its first turn's start already: it begins with its money in hand.
      if (turn > 0 || nation > 0) {
        const began = startSide(ground, game, nation)
        game = began.game
        ground = began.ground
        for (const event of began.events) {
          if (event.kind === 'completed') {
            if (event.unit) {
              mustered++
              if (event.unit.soldier === Soldier.Caravan) caravansBuilt++
              if (isAircraft(event.unit)) aircraftBuilt++
              if (event.unit.soldier === Soldier.Envoy) envoysBuilt++
              tallyOf(event.unit).fielded++
            } else if (event.order.kind === 'building') builtCount[event.order.building]++
          } else if (event.kind === 'deserted') deserted++
          else if (event.kind === 'built') {
            works++
            if (event.build === 'rail') railsLaid++
          }
          else if (event.kind === 'retired') retired++
          else if (event.kind === 'resigned') resigned++
          else if (event.kind === 'discovered') {
            const count = discoveredBy.get(event.key) ?? { sides: 0, turns: 0 }
            discoveredBy.set(event.key, { sides: count.sides + 1, turns: count.turns + turn })
          } else if (event.kind === 'tactic') {
            const count = developedBy.get(event.tactic) ?? { sides: 0, turns: 0 }
            developedBy.set(event.tactic, { sides: count.sides + 1, turns: count.turns + turn })
          }
        }
      }
      if (turn % 10 === 0) {
        for (const town of townsOf(game, nation)) {
          townSamples++
          if (inDisorder(ground, game, town)) inDisorderSamples++
          if (town.build === null) idleSamples++
        }
      }
      const seatedBefore = new Set(cabinetOf(game, nation).officials.map((one) => one.id))
      const side = playSide(ground, game, nation, will)
      // Science comes at the start of a turn: what a nation learns while it moves, its envoy stole.
      stolen += scienceOf(side.game, nation).known.length - scienceOf(game, nation).known.length
      if (game.revolution[nation] === null && side.game.revolution[nation] !== null) revolutions++
      for (let a = 0; a < sides; a++) {
        for (let b = a + 1; b < sides; b++) {
          const was = relationOf(game, a, b)
          const now = relationOf(side.game, a, b)
          if (was === now) continue
          if (was === Relation.Unmet) meetings++
          if (now === Relation.Peace) peaceMade++
          else if (was === Relation.Peace) {
            warsDeclared++
            if (firstWar < 0) firstWar = turn
          }
        }
      }
      hired += cabinetOf(side.game, nation).officials.filter((one) => !seatedBefore.has(one.id)).length
      ground = side.ground
      slowestTurn = Math.max(slowestTurn, performance.now() - before)
      let holders = game
      for (const step of side.steps) {
        if (step.kind === 'move') {
          if (!isShip(step.unit) && !isWater(ground, step.unit.hex) && isWater(ground, step.path[step.path.length - 1])) boardings++
          for (const hex of step.captured) {
            if (holders.cities.some((held) => held.includes(hex))) takenFromNation++
            else takenFree++
          }
        }
        holders = step.game
        if (step.kind === 'bomb') {
          bombings++
          if (step.report.won) bombsFell++
        }
        if (step.kind === 'wreck') {
          wrecked++
          wreckedHere++
        }
        if (step.kind !== 'fight') continue
        if (isShip(step.report.attacker)) seaFights++
        if (isAircraft(step.report.attacker)) {
          airStrikes++
          if (step.report.won) airStrikesWon++
          if (step.report.intercepted) interceptions++
        }
        record(step.report, shelters(ground, step.report.hex) && !step.report.intercepted)
        if (firstFight < 0) firstFight = turn
        lastFight = turn
      }
      game = restSide(side.game, nation)
    }
  }

  if (wreckedHere > 0) gamesWithWrecks++
  if (firstWar >= 0) {
    gamesWithWar++
    firstWarTurn += firstWar + 1
  }
  destroyed += game.nations.filter((_, nation) => !inPlay(game, nation)).length
  if (firstFight >= 0) {
    gamesWithFights++
    firstFightTurn += firstFight + 1
  }
  const winner = winnerOf(game)
  if (winner === null) {
    undecided++
    quietTurns += turn - 1 - lastFight
    const alive = game.nations.map((_, nation) => nation).filter((nation) => inPlay(game, nation))
    const left = game.nations.map(() => 0)
    for (const unit of game.units) left[unit.owner]++
    undecidedNations += alive.length
    undecidedUnits += game.units.length
    undecidedAtPeace += alive.filter((nation) => alive.every((other) => relationOf(game, nation, other) === Relation.Peace)).length
    if (alive.every((nation) => left[nation] <= HOME_GUARDS)) guardsOnly++
  } else {
    wins[winner]++
    personalityWins[game.nations[winner].personality]++
    decidedTurns += turn
    shortest = Math.min(shortest, turn)
    longest = Math.max(longest, turn)
    winnerLeft += game.units.length
    if (wonAsSuperpower(game)) bySuperpower++
    else byCity++
  }
  founded += ground.development.cities.length - citiesAtStart
  overseasCities += ground.development.cities.filter((city) => !startLands.has(landsOf(ground).label[city.hex])).length
  turnsPlayed += turn
  const alive = game.nations.map((_, nation) => nation).filter((nation) => inPlay(game, nation))
  const each = Math.max(1, alive.length)
  endUnits += game.units.length / each
  endShips += game.units.filter(isShip).length / each
  endAircraft += game.units.filter(isAircraft).length / each
  mostShips = Math.max(mostShips, game.units.filter(isShip).length)
  game.wonders.forEach((hex, id) => {
    if (hex < 0) return
    wondersBuilt++
    wonderGames[id]++
  })
  for (const nation of alive) governmentsAtEnd[game.government[nation]]++
  routesAtEnd += game.towns.reduce((sum, town) => sum + town.routes.length, 0) / 2
  endCitizens += game.towns.filter((town) => game.cities.some((held) => held.includes(town.hex))).reduce((sum, town) => sum + town.citizens, 0) / each
  for (const nation of alive) {
    const budget = budgetOf(ground, game, nation)
    endIncome += budget.tax / each
    endUpkeep += budget.units / each
    endBuildingCost += budget.buildings / each
    endScience += budget.science / each
    endDiscoveries += (scienceOf(game, nation).known.length - startingDiscoveries().length) / each
    endTreasury += game.treasury[nation] / each
    endOfficials += cabinetOf(game, nation).officials.length / each
    endSalaries += salariesOf(game, nation) / each
  }
  const held = game.cities.reduce((sum, list) => sum + list.length, 0)
  citiesHeld[0] += held / each
  citiesHeld[1] += winner === null ? 0 : game.cities[winner].length
  citiesHeld[2] += ground.development.cities.length - held
  cityCount += citiesAtStart
}

const seconds = (performance.now() - started) / 1000

function percent(part: number, whole: number): string {
  return whole === 0 ? '   -' : `${Math.round((100 * part) / whole)}%`.padStart(4)
}

function average(total: number, count: number, places = 1): string {
  return count === 0 ? '-' : (total / count).toFixed(places)
}

const decided = wins.reduce((sum, count) => sum + count, 0)
const out: string[] = []
out.push(`Simulator: ${played} games of ${nationCount} nations on ${size} worlds, the computer against itself.`)
if (skipped > 0) out.push(`(${skipped} worlds had no two cities joined by land and were left out.)`)
if (nationsPlayed < played * nationCount) {
  out.push(`(Some worlds had too few capitals: a game had ${average(nationsPlayed, played)} nations on average.)`)
}
if (willWords !== '') out.push(`Trying out another rule than the game's: ${willWords}.`)
out.push(`The first two nations start ${average(apart, played)} hexes apart on average. A game with no winner after ${MOST_TURNS} turns is called off.`)
out.push('')
out.push('HOW THE GAMES ENDED')
out.push(`  A nation won                     ${String(decided).padStart(5)}  ${percent(decided, played)}`)
out.push(`  No winner                        ${String(undecided).padStart(5)}  ${percent(undecided, played)}`)
if (decided > 0) {
  out.push(`  A decided game lasted ${average(decidedTurns, decided)} turns on average (shortest ${shortest}, longest ${longest}).`)
  out.push(`  The winner had ${average(winnerLeft, decided)} units at the end.`)
  out.push(`  ${bySuperpower} were won by holding four cities in five, and ${byCity} by being the last nation left.`)
}
if (undecided > 0) {
  out.push(
    `  With no winner, ${average(undecidedNations, undecided)} nations were left with ${average(undecidedUnits, undecidedNations)} units each, ` +
      `and the last ${average(quietTurns, undecided, 0)} turns passed without a fight.`,
  )
  out.push(`  ${percent(undecidedAtPeace, undecidedNations).trim()} of those nations were at peace with every other nation left.`)
  out.push(`  In ${guardsOnly} of those games every nation was down to its guards, which never attack.`)
}
out.push('')
out.push('  By the seat a nation moves in   games    won')
for (let seat = 0; seat < nationCount; seat++) {
  out.push(`    ${`Seat ${seat + 1}`.padEnd(28)} ${String(played).padStart(6)}  ${percent(wins[seat], played)}`)
}
out.push('')
out.push('  By personality                 nations   won')
PERSONALITIES.forEach((personality, id) => {
  out.push(`    ${personality.name.padEnd(28)} ${String(seats[id]).padStart(6)}  ${percent(personalityWins[id], seats[id])}`)
})
out.push('')
out.push('WAR AND PEACE')
out.push(`  ${average(meetings, played)} pairs of nations met a game. Peace was made ${average(peaceMade, played)} times a game, and war declared ${average(warsDeclared, played)} times.`)
out.push(
  `  War was declared in ${gamesWithWar} of the ${played} games, the first time on turn ${average(firstWarTurn, gamesWithWar)} on average.`,
)
out.push(`  A nation spent ${percent(warTurns, nationTurns).trim()} of its turns at war with a nation it had met.`)
out.push(`  ${average(destroyed, played)} nations a game lost their last city, of ${average(nationsPlayed, played)}.`)
out.push(`  ${average(takenFromNation + takenFree, played)} cities were taken from another nation a game.`)
out.push('')
out.push('CITIES')
out.push(`  At the end a nation still in play held ${average(citiesHeld[0], played)} on average, and a winner ${average(citiesHeld[1], decided)}.`)
out.push(
  `  Sampled every tenth turn, ${percent(inDisorderSamples, townSamples).trim()} of cities were in disorder ` +
    `and ${percent(idleSamples, townSamples).trim()} had nothing to build.`,
)
out.push(`  ${average(founded, played)} cities were founded a game. ${average(overseasCities, played)} cities stood at the end on a landmass no nation started on.`)
out.push('')
out.push('MONEY')
out.push(`  A game ran ${average(turnsPlayed, played)} turns on average.`)
out.push(`  ${average(mustered, played)} units were built a game, and ${average(deserted, played)} deserted for want of pay.`)
out.push(`  Settlers finished ${average(works, played)} improvements and roads a game.`)
out.push(`  A nation still in play had ${average(endShips, played)} ships at the end (the most in one game, all nations together: ${mostShips}).`)
out.push(`  Ships began ${average(seaFights, played)} fights a game, and soldiers or Settlers went aboard a ship ${average(boardings, played)} times a game.`)
out.push(`  Aircraft bombed a city ${average(bombings, played)} times a game, and the bombs fell ${percent(bombsFell, bombings)} of the time.`)
out.push(
  `  ${average(aircraftBuilt, played)} aircraft were built a game, and a nation still in play had ${average(endAircraft, played)} at the end. ` +
    `They flew ${average(airStrikes, played)} attacks a game and won ${percent(airStrikesWon, airStrikes)} of them; a fighter came up to meet ${average(interceptions, played)}. ` +
    `Settlers laid ${average(railsLaid, played)} stretches of railroad a game.`,
)
out.push(
  `  ${average(wondersBuilt, played)} of the ${WONDERS.length} wonders were built a game. ` +
    `${average(caravansBuilt, played)} caravans and ${average(envoysBuilt, played)} envoys were built a game; ` +
    `${average(routesAtEnd, played)} trade routes stood at the end, and envoys stole ${average(stolen, played)} discoveries a game.`,
)
out.push(`  Wonders, by the games they were built in: ${WONDERS.map((one, id) => `${one.name} ${wonderGames[id]}`).join(', ')}.`)
out.push(
  `  Governments of the nations still in play at the end: ${GOVERNMENTS.map((one, id) => `${one.name} ${governmentsAtEnd[id]}`).join(', ')}. ` +
    `${average(revolutions, played)} revolutions a game.`,
)
out.push(`  The armies wrecked ${average(wrecked, played)} improvements a game: some in ${gamesWithWrecks} of the ${played} games.`)
out.push(
  `  At the end a nation still in play had ${average(endUnits, played)} units and ${average(endCitizens, played)} citizens, ` +
    `took ${average(endIncome, played)} in tax a turn, paid ${average(endUpkeep, played)} for its units and ${average(endBuildingCost, played)} for its buildings, and had ${average(endTreasury, played, 0)} in hand.`,
)
out.push('')
out.push('SCIENCE AND BUILDINGS')
out.push(`  At the end a nation still in play had made ${average(endDiscoveries, played)} discoveries of ${DISCOVERIES.length - startingDiscoveries().length}, and made ${average(endScience, played)} science a turn.`)
out.push('  Discovered                     sides   share   on turn')
for (const discovery of DISCOVERIES) {
  const count = discoveredBy.get(discovery.key)
  if (!count) continue
  out.push(
    `    ${discovery.name.padEnd(28)} ${String(count.sides).padStart(6)}  ${percent(count.sides, nationsPlayed)}   ${average(count.turns, count.sides, 0).padStart(6)}`,
  )
}
out.push('  Built                          a game')
BUILDINGS.forEach((building, id) => {
  out.push(`    ${building.name.padEnd(28)} ${average(builtCount[id], played).padStart(6)}`)
})
out.push('')
out.push('GENERALS')
out.push(
  `  A nation hired ${average(hired, nationsPlayed)} generals a game. ` +
    `${average(retired, nationsPlayed, 2)} retired and ${average(resigned, nationsPlayed, 2)} resigned for want of pay.`,
)
out.push(`  At the end a nation still in play had ${average(endOfficials, played)} generals and paid them ${average(endSalaries, played)} a turn.`)
out.push('  Tactics developed              sides   share   on turn')
for (const [tactic, count] of [...developedBy].sort((a, b) => a[0] - b[0])) {
  out.push(
    `    ${TACTICS[tactic].name.padEnd(28)} ${String(count.sides).padStart(6)}  ${percent(count.sides, nationsPlayed)}   ${average(count.turns, count.sides, 0).padStart(6)}`,
  )
}
if (developedBy.size === 0) out.push('    None.')
out.push(
  `  A commander added to the attacker's Attack in ${percent(ledAttacks, fights).trim()} of the fights, ` +
    `and to the defender's Defense in ${percent(ledDefenses, fights).trim()}.`,
)
out.push('')
out.push('FIGHTS')
out.push(`  ${average(fights, played)} fights a game; the first on turn ${average(firstFightTurn, gamesWithFights)} on average.`)
out.push(`  The attacker won ${percent(attackerWon, fights).trim()} of them. Its chance going in averaged ${percent(chanceGiven, fights).trim()}.`)
out.push(`  The dice in these games averaged ${average(rolls, fights, 2)}: 0.50 is even luck, and higher favors the defender.`)
out.push(`  ${lostInStacks} units fell with their stack's defender in the open (${average(lostInStacks, played)} a game).`)
out.push('')
out.push('  By the attacker\'s chance        fights   won')
BANDS.forEach((label, band) => {
  out.push(`    ${label.padEnd(28)} ${String(bandFights[band]).padStart(6)}  ${percent(bandWon[band], bandFights[band])}`)
})
out.push('')
out.push('  What helped the defender       fights   share')
out.push(`    ${'Nothing'.padEnd(28)} ${String(noHelp).padStart(6)}  ${percent(noHelp, fights)}`)
for (const [label, count] of [...helped].sort((a, b) => b[1] - a[1])) {
  out.push(`    ${label.padEnd(28)} ${String(count).padStart(6)}  ${percent(count, fights)}`)
}
out.push(`    ${'Stood in a city or fort'.padEnd(28)} ${String(inShelter).padStart(6)}  ${percent(inShelter, fights)}`)
out.push('')
out.push('BY KIND OF UNIT')
out.push(`  ${''.padEnd(30)} fielded   lost   attacks   won  (chance)   defended  held`)
const order = new Map(SOLDIERS.map((soldier, index) => [soldier.name, index]))
const rows = [...tallies].sort(
  (a, b) => (order.get(a[0].split(' with ')[0]) ?? 99) - (order.get(b[0].split(' with ')[0]) ?? 99) || a[0].localeCompare(b[0]),
)
for (const [name, t] of rows) {
  out.push(
    `  ${name.padEnd(30)} ${String(t.fielded).padStart(7)}  ${percent(t.lost, t.fielded)}  ${String(t.attacks).padStart(8)}  ${percent(t.attacksWon, t.attacks)}  ` +
      `   ${percent(t.chanceGiven, t.attacks)}    ${String(t.defended).padStart(8)}  ${percent(t.held, t.defended)}`,
  )
}
out.push('')
out.push(`Took ${seconds.toFixed(1)} seconds. The slowest turn of one nation took ${slowestTurn.toFixed(0)} ms.`)
console.log(out.join('\n'))
