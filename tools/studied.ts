/**
 * Reads what `tools/study.ts` wrote and prints how the games were played:
 * what was made, what won its fights, what was learned and when, how the
 * nations grew, and whether a nation that was behind ever came back.
 *
 *   node tools/studied.ts <study.json> [more.json ...]
 */

import { readFileSync } from 'node:fs'
import { BUILDINGS } from '../src/data/buildings.ts'
import { DISCOVERIES } from '../src/data/discoveries.ts'
import { TERRAIN } from '../src/data/terrain.ts'
import { WONDERS } from '../src/data/wonders.ts'
import { bringsOf } from '../src/engine/science/science.ts'
import type { StudyResult } from './study.ts'

declare const process: { readonly argv: readonly string[] }

const games: StudyResult[] = process.argv.slice(2).flatMap((file) => JSON.parse(readFileSync(file, 'utf8')) as StudyResult[])
const pct = (part: number, all: number): string => (all > 0 ? `${Math.round((100 * part) / all)}%` : '-')
const fix = (value: number, places = 1): string => (Number.isFinite(value) ? value.toFixed(places) : '-')
const mean = (list: readonly number[]): number => (list.length > 0 ? list.reduce((a, b) => a + b, 0) / list.length : NaN)
const pad = (text: string | number, wide: number): string => String(text).padEnd(wide)
const padL = (text: string | number, wide: number): string => String(text).padStart(wide)
const say = console.log

/** The seat a game went to: its winner, or the highest score. */
const topOf = (game: StudyResult): number => (game.winner >= 0 ? game.winner : game.scores.indexOf(Math.max(...game.scores)))
const turnOf = (game: StudyResult, nation: number, key: string): number => game.learned[nation]?.find(([, k]) => k === key)?.[0] ?? -1

say(`# ${games.length} games`)
const won = games.filter((game) => game.winner >= 0)
say(`With a winner ${won.length} (${pct(won.length, games.length)}): as superpower ${won.filter((g) => g.superpower).length}, on score at the end ${won.filter((g) => !g.superpower).length}. Mean turns ${fix(mean(games.map((g) => g.turns)), 0)}.`)
const ended = games.filter((game) => game.turns < 600)
say(`Over before turn 600: ${ended.length}; before 300: ${games.filter((g) => g.turns < 300).length}; before 100: ${games.filter((g) => g.turns < 100).length}.`)
const stretch = [0, 0, 0]
for (const game of games) {
  const top = topOf(game)
  stretch[turnOf(game, top, 'metal-aircraft') >= 0 ? 2 : turnOf(game, top, 'gunpowder') >= 0 ? 1 : 0]++
}
say(`The top nation knew ${fix(mean(games.map((g) => g.learned[topOf(g)]?.length ?? 0)), 1)} discoveries made in play at the end (the most any nation had: ${fix(mean(games.map((g) => Math.max(...g.learned.map((l) => l.length)))), 1)}).`)
say(`The top nation at the end knew: no Gunpowder ${pct(stretch[0], games.length)}, Gunpowder but no All-metal aircraft ${pct(stretch[1], games.length)}, All-metal aircraft ${pct(stretch[2], games.length)}.`)
const byName = new Map<string, { seats: number; tops: number }>()
for (const game of games) {
  game.names.forEach((name, seat) => {
    const one = byName.get(name) ?? { seats: 0, tops: 0 }
    one.seats++
    if (topOf(game) === seat) one.tops++
    byName.set(name, one)
  })
}
if (byName.size > 1) say(`Top of the game, by table: ${[...byName].map(([name, one]) => `${name} ${pct(one.tops, one.seats)} of ${one.seats}`).join(', ')}.`)

// --- Units made -------------------------------------------------------------
say('\n# Units made (all games): count, share of all unit Production, by the maker\'s age 1..6')
const made = new Map<string, { count: number; cost: number; ages: number[] }>()
let unitProduction = 0
for (const game of games) {
  for (const [, , soldier, weapon, cost, age] of game.made) {
    const key = `${soldier}:${weapon}`
    const one = made.get(key) ?? { count: 0, cost: 0, ages: [0, 0, 0, 0, 0, 0] }
    one.count++
    one.cost += cost
    one.ages[age - 1]++
    made.set(key, one)
    unitProduction += cost
  }
}
for (const [key, one] of [...made].sort((a, b) => b[1].cost - a[1].cost)) say(`${pad(key, 32)} ${padL(one.count, 6)} ${padL(pct(one.cost, unitProduction), 5)}   ${one.ages.map((n) => padL(n, 5)).join('')}`)
const byWeapon = new Map<string, number>()
for (const [key, one] of made) byWeapon.set(key.split(':')[1] || '(none)', (byWeapon.get(key.split(':')[1] || '(none)') ?? 0) + one.cost)
say(`\nBy weapon, share of unit Production: ${[...byWeapon].sort((a, b) => b[1] - a[1]).map(([w, c]) => `${w} ${pct(c, unitProduction)}`).join(', ')}`)

// --- Fights -----------------------------------------------------------------
type Tally = { attacks: number; wins: number; chance: number; killed: number; lost: number; defended: number; held: number; heldCity: number; defendedCity: number }
const blank = (): Tally => ({ attacks: 0, wins: 0, chance: 0, killed: 0, lost: 0, defended: 0, held: 0, heldCity: 0, defendedCity: 0 })
const fightsBy = new Map<string, Tally>()
const weaponOf = (key: string): string => key.split(':')[1]
const cityByAge = Array.from({ length: 6 }, () => ({ n: 0, won: 0, chance: 0 }))
const openByAge = Array.from({ length: 6 }, () => ({ n: 0, won: 0, chance: 0 }))
const fortress = [0, 0, 0, 0, 0]
const terrainFights = new Map<string, { n: number; held: number }>()
let fightCount = 0
for (const game of games) {
  for (const f of game.fights) {
    const [, , attacker, , defender, , inCity, walls, terrain, chance, wonFight, age, aCost, dCost, extra] = f
    fightCount++
    const a = fightsBy.get(weaponOf(attacker)) ?? blank()
    const d = fightsBy.get(weaponOf(defender)) ?? blank()
    a.attacks++
    a.chance += chance
    d.defended++
    if (inCity) d.defendedCity++
    if (wonFight) {
      a.wins++
      a.killed += dCost * (1 + extra)
      d.lost += dCost * (1 + extra)
    } else {
      d.held++
      if (inCity) d.heldCity++
      d.killed += aCost
      a.lost += aCost
    }
    fightsBy.set(weaponOf(attacker), a)
    fightsBy.set(weaponOf(defender), d)
    const band = inCity ? cityByAge[age - 1] : openByAge[age - 1]
    band.n++
    band.won += wonFight
    band.chance += chance
    if (inCity) fortress[Math.min(4, walls)]++
    const land = `${inCity ? 'city on ' : ''}${TERRAIN[terrain]?.name ?? terrain}`
    const t = terrainFights.get(land) ?? { n: 0, held: 0 }
    t.n++
    t.held += 1 - wonFight
    terrainFights.set(land, t)
  }
}
say(`\n# ${fightCount} fights. By weapon: attacks, won, mean chance taken | defences, held, in a city held | Production destroyed : lost, and made`)
const madeByWeapon = new Map<string, number>()
for (const [key, one] of made) madeByWeapon.set(weaponOf(key), (madeByWeapon.get(weaponOf(key)) ?? 0) + one.cost)
for (const [weapon, t] of [...fightsBy].sort((a, b) => b[1].attacks + b[1].defended - a[1].attacks - a[1].defended)) {
  say(
    `${pad(weapon || '(none)', 18)} ${padL(t.attacks, 6)} ${padL(pct(t.wins, t.attacks), 5)} ${padL(fix(t.attacks ? t.chance / t.attacks : NaN, 2), 5)} | ${padL(t.defended, 6)} ${padL(pct(t.held, t.defended), 5)} ${padL(pct(t.heldCity, t.defendedCity), 5)} of ${padL(t.defendedCity, 5)} | ${padL(t.killed, 7)} : ${padL(t.lost, 7)} = ${padL(fix(t.lost ? t.killed / t.lost : NaN, 2), 5)}   made ${madeByWeapon.get(weapon) ?? 0}`,
  )
}
say('\nAttacks on a unit in a city, by the attacker\'s age: count, won, mean chance taken')
cityByAge.forEach((band, age) => say(`  age ${age + 1}: ${padL(band.n, 6)} ${padL(pct(band.won, band.n), 5)} ${fix(band.n ? band.chance / band.n : NaN, 2)}`))
say('Attacks in the open, by the attacker\'s age:')
openByAge.forEach((band, age) => say(`  age ${age + 1}: ${padL(band.n, 6)} ${padL(pct(band.won, band.n), 5)} ${fix(band.n ? band.chance / band.n : NaN, 2)}`))
say(`City attacks by Fortress parts 0..4: ${fortress.join(', ')}`)
say(`Held, by where: ${[...terrainFights].sort((a, b) => b[1].n - a[1].n).slice(0, 14).map(([land, t]) => `${land} ${pct(t.held, t.n)} of ${t.n}`).join('; ')}`)

// --- Captures -------------------------------------------------------------------
const captures = games.flatMap((game) => game.captures)
say(`\n# ${captures.length} cities taken or razed (${captures.filter((c) => c[4]).length} razed); by hundred turns: ${[0, 1, 2, 3, 4, 5].map((h) => captures.filter((c) => Math.floor(c[0] / 100) === h).length).join(', ')}`)

// --- Discoveries ----------------------------------------------------------------
say('\n# Discoveries: share of nations that learned it, mean turn, mean place in their order; what it brings')
const learnedBy = new Map<string, { n: number; turn: number; place: number; topN: number }>()
let nations = 0
for (const game of games) {
  const top = topOf(game)
  game.learned.forEach((list, nation) => {
    nations++
    list.forEach(([turn, key], place) => {
      const one = learnedBy.get(key) ?? { n: 0, turn: 0, place: 0, topN: 0 }
      one.n++
      one.turn += turn
      one.place += place
      if (nation === top) one.topN++
      learnedBy.set(key, one)
    })
  })
}
for (const def of DISCOVERIES) {
  const one = learnedBy.get(def.key)
  const brings = bringsOf(def.key).join(', ')
  say(`${def.age} ${pad(def.key, 18)} ${padL(pct(one?.n ?? 0, nations), 5)} ${padL(one ? fix(one.turn / one.n, 0) : '-', 5)} ${padL(one ? fix(one.place / one.n, 0) : '-', 4)}  ${brings}`)
}

// --- Growth ---------------------------------------------------------------------------
say('\n# Nations by turn (mean over nations still with a city): cities, citizens a city, biggest, science, science a city, science a citizen, corruption %, armed units, discoveries')
for (const turn of [50, 100, 150, 200, 300, 400, 500]) {
  const rows = games.flatMap((game) => game.snapshots.map((list) => list.find((s) => s.turn === turn)).filter((s) => s && s.cities > 0)) as StudyResult['snapshots'][number][number][]
  if (rows.length === 0) continue
  say(
    `turn ${padL(turn, 3)}: ${fix(mean(rows.map((r) => r.cities)))} cities, ${fix(mean(rows.map((r) => r.citizens / r.cities)))} a city, biggest ${fix(mean(rows.map((r) => r.biggest)))}, science ${fix(mean(rows.map((r) => r.science)))}, ${fix(mean(rows.map((r) => r.science / r.cities)), 2)} a city, ${fix(mean(rows.map((r) => r.science / Math.max(1, r.citizens))), 2)} a citizen, corruption ${fix(mean(rows.map((r) => r.corruption)), 0)}%, armed ${fix(mean(rows.map((r) => r.armed)), 0)}, known ${fix(mean(rows.map((r) => r.known)), 0)} (n ${rows.length})`,
  )
}
say('What holds the cities back: share kept small by mood (citizens kept off the land), by Food (none stored), by Waterworks; Food stored a turn by the rest')
for (const turn of [100, 200, 300, 400, 500]) {
  const rows = games.flatMap((game) => game.snapshots.map((list) => list.find((s) => s.turn === turn)).filter((s) => s && s.cities > 0)) as StudyResult['snapshots'][number][number][]
  const cities = rows.reduce((sum, r) => sum + r.cities, 0)
  const free = rows.reduce((sum, r) => sum + r.cities - (r.moodBound ?? 0) - (r.foodBound ?? 0) - (r.waterBound ?? 0), 0)
  if (cities === 0) continue
  say(`turn ${padL(turn, 3)}: mood ${pct(rows.reduce((s, r) => s + (r.moodBound ?? 0), 0), cities)}, Food ${pct(rows.reduce((s, r) => s + (r.foodBound ?? 0), 0), cities)}, Waterworks ${pct(rows.reduce((s, r) => s + (r.waterBound ?? 0), 0), cities)}; the rest store ${fix(rows.reduce((s, r) => s + (r.freeSurplus ?? 0), 0) / Math.max(1, free), 1)} Food a turn`)
}
/** Least squares of science on cities and on citizens a city, at a turn. */
for (const turn of [150, 250, 350]) {
  const rows = games.flatMap((game) => game.snapshots.map((list) => list.find((s) => s.turn === turn)).filter((s) => s && s.cities > 0)) as StudyResult['snapshots'][number][number][]
  if (rows.length < 8) continue
  const sorted = [...rows].sort((a, b) => a.cities - b.cities)
  const third = Math.floor(sorted.length / 3)
  const few = sorted.slice(0, third)
  const many = sorted.slice(-third)
  say(
    `turn ${turn}: the third with fewest cities (${fix(mean(few.map((r) => r.cities)))}) make ${fix(mean(few.map((r) => r.science)))} science, ${fix(mean(few.map((r) => r.science / r.cities)), 2)} a city, ${fix(mean(few.map((r) => r.citizens / r.cities)))} citizens a city; ` +
      `the third with most (${fix(mean(many.map((r) => r.cities)))}) make ${fix(mean(many.map((r) => r.science)))}, ${fix(mean(many.map((r) => r.science / r.cities)), 2)} a city, ${fix(mean(many.map((r) => r.citizens / r.cities)))} citizens a city.`,
  )
}
const governments = new Map<string, number[]>()
for (const game of games) {
  for (const list of game.snapshots) {
    for (const s of list) {
      if (s.cities === 0 || s.turn % 100 !== 0) continue
      const row = governments.get(s.government) ?? [0, 0, 0, 0, 0, 0, 0]
      row[s.turn / 100]++
      governments.set(s.government, row)
    }
  }
}
say(`Governments at turns 0, 100 ... 600: ${[...governments].map(([g, row]) => `${g} ${row.join('/')}`).join('; ')}`)

// --- Comebacks ---------------------------------------------------------------------
say('\n# Comebacks: where the top nation of the game stood by score (1 = first) at a turn')
for (const turn of [100, 200, 300, 400]) {
  const places = [0, 0, 0, 0]
  let n = 0
  for (const game of games) {
    const top = topOf(game)
    const scores = game.snapshots.map((list) => list.find((s) => s.turn === turn)?.score ?? -1)
    if (scores[top] < 0) continue
    const place = scores.filter((score) => score > scores[top]).length
    places[Math.min(3, place)]++
    n++
  }
  say(`turn ${turn}: first ${pct(places[0], n)}, second ${pct(places[1], n)}, third ${pct(places[2], n)}, fourth ${pct(places[3], n)} (n ${n})`)
}
say('Where it stood by cities:')
for (const turn of [100, 200, 300]) {
  const places = [0, 0, 0, 0]
  let n = 0
  for (const game of games) {
    const top = topOf(game)
    const cities = game.snapshots.map((list) => list.find((s) => s.turn === turn)?.cities ?? -1)
    if (cities[top] < 0) continue
    places[Math.min(3, cities.filter((c) => c > cities[top]).length)]++
    n++
  }
  say(`turn ${turn}: first ${pct(places[0], n)}, second ${pct(places[1], n)}, third ${pct(places[2], n)}, fourth ${pct(places[3], n)}`)
}

// --- Buildings and wonders ------------------------------------------------------------
say('\n# Buildings finished: count, mean turn')
const built = new Map<number, number[]>()
for (const game of games) for (const [turn, , id] of game.buildings) built.set(id, [...(built.get(id) ?? []), turn])
for (const def of BUILDINGS) say(`${pad(def.name, 14)} ${padL(built.get(def.id)?.length ?? 0, 6)} ${padL(fix(mean(built.get(def.id) ?? []), 0), 5)}   cost ${def.cost}, upkeep ${def.upkeep}`)
say('\n# Wonders built: share of games, mean turn')
const wondersBuilt = new Map<number, number[]>()
for (const game of games) for (const [turn, , id] of game.wonders) wondersBuilt.set(id, [...(wondersBuilt.get(id) ?? []), turn])
for (const def of WONDERS) say(`${pad(def.name, 28)} ${padL(pct(wondersBuilt.get(def.id)?.length ?? 0, games.length), 5)} ${padL(fix(mean(wondersBuilt.get(def.id) ?? []), 0), 5)}   cost ${def.cost}`)
