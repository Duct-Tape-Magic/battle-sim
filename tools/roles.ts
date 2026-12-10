/**
 * Who stands where: plays the computer against itself and counts, every
 * twentieth turn, which soldiers a nation keeps in its cities and which it
 * has in the field, and how many of each are fortified.
 *
 *   node tools/roles.ts [playbook] [games]
 *
 * The playbook is `base`, `2` to `5`, `marshal`, or a file that ends in
 * `.json`; every nation plays by it. Small worlds of four nations, called
 * off at turn 300 as the trainer's games are.
 */

import { readFileSync } from 'node:fs'
import { NATIONS, FIRST_DIFFICULTY } from '../src/data/nations.ts'
import { Soldier, soldierDef } from '../src/data/soldiers.ts'
import { DEFAULT_PLAYBOOK } from '../src/engine/ai/playbook.ts'
import { LEVEL_PLAYBOOKS } from './old-levels.ts'
import type { Playbook } from '../src/engine/ai/playbook.ts'
import { playSide } from '../src/engine/ai/skirmishAi.ts'
import { startSide } from '../src/engine/city/turn.ts'
import { groundOf, inPlay, ownsCity, Relation, relationOf, restSide, winnerOf } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { startGame } from '../src/engine/game/start.ts'
import { emptyDevelopment } from '../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../src/engine/map/generator.ts'
import { isLandUnit, isUnarmed, unitWeapon } from '../src/engine/units/unit.ts'

declare const process: { readonly argv: readonly string[]; exit(code: number): never }

const SEATS = 4
const TURNS = 300
const EVERY = 20
const TYPES = [Soldier.Defender, Soldier.Attacker, Soldier.Ranger, Soldier.Operator]

function bookOf(name: string): Playbook | null {
  if (name.endsWith('.json')) return JSON.parse(readFileSync(name, 'utf8')) as Playbook
  if (name === 'base') return DEFAULT_PLAYBOOK
  return LEVEL_PLAYBOOKS[name === 'marshal' ? 4 : Number(name) - 1] ?? null
}

const name = process.argv[2] ?? 'marshal'
const book = bookOf(name)
if (!book) {
  console.error('Use: node tools/roles.ts [base, 2 to 5, marshal or a .json file] [games]')
  process.exit(1)
}
const games = Math.max(1, Math.floor(Number(process.argv[3] ?? 12)) || 12)

/** One count: units by where they stand (0 in a city of their nation, 1 in the field) and soldier type. */
interface Tally {
  readonly count: number[][]
  readonly fortified: number[][]
  /** The weapons carried, by place and type. */
  readonly arms: Map<string, number>[][]
}
const tally = (): Tally => ({
  count: [TYPES.map(() => 0), TYPES.map(() => 0)],
  fortified: [TYPES.map(() => 0), TYPES.map(() => 0)],
  arms: [TYPES.map(() => new Map()), TYPES.map(() => new Map())],
})
/** Nations at war with a nation still in play, and nations at peace with all. */
const atWar = tally()
const atPeace = tally()
/** Cities of a nation sampled, how many had nobody in them, and how many had no Defenders. */
let cities = 0
let empty = 0
let noDefender = 0
let played = 0

function sample(game: GameState): void {
  for (let nation = 0; nation < game.nations.length; nation++) {
    if (!inPlay(game, nation)) continue
    const war = game.nations.some((_, other) => other !== nation && inPlay(game, other) && relationOf(game, nation, other) === Relation.War)
    const { count, fortified, arms } = war ? atWar : atPeace
    const held = new Map<number, number[]>()
    for (const unit of game.units) {
      if (unit.owner !== nation || isUnarmed(unit) || !isLandUnit(unit)) continue
      const type = TYPES.indexOf(unit.soldier as (typeof TYPES)[number])
      if (type < 0) continue
      const inCity = ownsCity(game, nation, unit.hex)
      const place = inCity ? 0 : 1
      count[place][type]++
      if (unit.fortified) fortified[place][type]++
      const weapon = unitWeapon(unit)?.name ?? 'none'
      arms[place][type].set(weapon, (arms[place][type].get(weapon) ?? 0) + 1)
      if (inCity) held.set(unit.hex, [...(held.get(unit.hex) ?? []), unit.soldier])
    }
    for (const hex of game.cities[nation] ?? []) {
      cities++
      const inside = held.get(hex) ?? []
      if (inside.length === 0) empty++
      else if (!inside.includes(Soldier.Defender)) noDefender++
    }
  }
}

for (let at = 0; at < games; at++) {
  const map = generateMap(mapSettings(`roles-${at}`, 'small'))
  let ground = groundOf(map, emptyDevelopment(map))
  const roster = Array.from({ length: SEATS }, (_, seat) => NATIONS[(at + seat) % NATIONS.length])
  const started = startGame(ground, {
    nations: roster.map((nation) => ({ name: nation.name, color: nation.color, leader: nation.leader, personality: nation.personality })),
    player: -1,
    difficulty: FIRST_DIFFICULTY,
  })
  if (started.units.length === 0 || started.nations.length < SEATS) continue
  played++
  let game: GameState = { ...started, playbooks: roster.map(() => book) }
  for (let turn = 0; turn < TURNS && winnerOf(game) === null; turn++) {
    game = { ...game, turn }
    for (let nation = 0; nation < game.nations.length && winnerOf(game) === null; nation++) {
      if (!inPlay(game, nation)) continue
      if (turn > 0 || nation > 0) {
        const began = startSide(ground, game, nation)
        game = began.game
        ground = began.ground
      }
      const side = playSide(ground, game, nation)
      ground = side.ground
      game = restSide(side.game, nation)
    }
    if (turn >= 2 * EVERY && turn % EVERY === 0) sample(game)
  }
}

const percent = (part: number, whole: number): string => (whole === 0 ? '  -' : `${Math.round((100 * part) / whole)}%`.padStart(4))
const label = (type: number): string => soldierDef(TYPES[type]).name.padEnd(10)
const sum = (list: readonly number[]): number => list.reduce((total, one) => total + one, 0)
const top = (map: Map<string, number>): string =>
  [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([weapon, n]) => `${weapon} ${percent(n, sum([...map.values()])).trim()}`)
    .join(', ')

console.log(`Who stands where: ${played} games of ${SEATS} nations on small worlds, all playing ${name}, counted every ${EVERY} turns from turn ${2 * EVERY}.`)
for (const [title, { count, fortified, arms }] of [['NATIONS AT WAR', atWar], ['NATIONS AT PEACE', atPeace]] as const) {
  const all = sum(count[0]) + sum(count[1])
  console.log(`\n=== ${title}: of their armed land units, ${percent(sum(count[0]), all).trim()} stand in a city of their nation and ${percent(sum(count[1]), all).trim()} in the field.`)
  for (const place of [0, 1]) {
    console.log(`\n${place === 0 ? 'IN ITS CITIES' : 'IN THE FIELD'}   share   fortified   weapons`)
    for (let type = 0; type < TYPES.length; type++) {
      console.log(`  ${label(type)}    ${percent(count[place][type], sum(count[place]))}     ${percent(fortified[place][type], count[place][type])}       ${top(arms[place][type])}`)
    }
    console.log(`  All           100%     ${percent(sum(fortified[place]), sum(count[place]))}`)
  }
  console.log('\nWHERE EACH TYPE IS    in cities   in the field   of all units')
  for (let type = 0; type < TYPES.length; type++) {
    const both = count[0][type] + count[1][type]
    console.log(`  ${label(type)}           ${percent(count[0][type], both)}         ${percent(count[1][type], both)}          ${percent(both, all)}`)
  }
}
console.log(`\nCITIES: of ${cities} counted, ${percent(empty, cities).trim()} had nobody in them and ${percent(noDefender, cities).trim()} were held with no Defenders among them.`)
