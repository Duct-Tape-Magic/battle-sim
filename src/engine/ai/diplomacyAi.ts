/**
 * How a nation the computer plays chooses between war and peace.
 *
 * It weighs one thing: how strong it is beside the other nation (see
 * `strengthBeside`). Its personality says how much stronger it must be to
 * want war.
 *
 * - It can get at a nation when it can march to one of its cities, or
 *   land soldiers near one from its ferries (see navy.ts).
 * - Asked for peace, or on meeting a nation, it takes one of three stands.
 *   **War:** it is strong enough to be sure it wants war, it can get at
 *   the other nation, it is fighting nobody else, and there is no free city
 *   left for it to take instead (an Aggressor does not wait for that).
 *   **Tribute:** it is the stronger by a tenth or more, and will have peace
 *   for a price. **Peace:** otherwise, for nothing; and always with a
 *   nation it cannot get at.
 * - At war, it asks for peace itself once it no longer stands for war, and
 *   not sooner than eight turns after the two last talked.
 * - At peace, it keeps the peace sixteen turns at least, and as long as
 *   its government holds it to (see `peaceWait`). After that, each
 *   turn it would stand for war, it may make it: the surer it is, the
 *   likelier, up to one turn in ten. From the player it first asks a
 *   tribute, and goes to war if it is refused.
 * - Between two nations the computer plays no money changes hands. When
 *   they meet they are at peace unless one of them stands for war. Once at
 *   war, they make peace only when neither would ask the other a price:
 *   the one that is clearly winning fights on.
 */

import { Personality } from '../../data/nations.ts'
import { Rng } from '../core/rng.ts'
import {
  declareWar,
  makePeace,
  meetingsOf,
  strengthBeside,
  talkFrom,
  tributeFrom,
  truceWait,
  turnsSinceTalk,
  warBar,
  withRelation,
  withTalk,
  withTalked,
} from '../diplomacy/diplomacy.ts'
import { hasMet, holderOf, inPlay, peacefulCities, Relation, relationOf } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { HexPathfinder } from '../hex/path.ts'
import { stepsOf } from '../units/movement.ts'
import { canLandNear, seaReach } from './navy.ts'
import type { SeaReach } from './navy.ts'
import { personalityOf, playbookOf } from './playbook.ts'
import { botStance } from '../bots/government.ts'
import { botsOf } from '../bots/table.ts'

/** Where a nation stands toward another: for war, for peace at a price, or for peace. */
export interface Stance {
  readonly kind: 'war' | 'tribute' | 'peace'
  /** What it asks, for a tribute. */
  readonly money: number
}

/**
 * What it costs to march on foot from a nation's first city to every hex,
 * or null for a nation with no city. The cities of the nations it is at
 * peace with are closed to it, so no way leads on through one: it can be
 * marched up to, and no further.
 */
export function marchFrom(ground: Ground, game: GameState, nation: number): Float64Array | null {
  const from = game.cities[nation]?.includes(game.home[nation]) ? game.home[nation] : game.cities[nation]?.[0]
  if (from === undefined || from < 0) return null
  // The answer depends on the steps over the land, on who holds which city, and on who is at peace with whom:
  // while none of those has changed, it is the one given last time. Nobody may change it.
  const steps = stepsOf(ground, 'foot')
  const last = MARCHES[nation]
  if (last && last.steps === steps && last.cities === game.cities && last.relations === game.relations && last.from === from) return last.march
  const shut = new Set(peacefulCities(game, nation))
  const march = new HexPathfinder(ground.map, ground.neighbors).spread(from, (a, _b, direction) =>
    shut.has(a) ? Infinity : steps[a * 6 + direction],
  )
  MARCHES[nation] = { steps, cities: game.cities, relations: game.relations, from, march }
  return march
}

/** The march last worked out for each nation, and what it was worked out from. */
const MARCHES: ({
  readonly steps: Float64Array
  readonly cities: GameState['cities']
  readonly relations: GameState['relations']
  readonly from: number
  readonly march: Float64Array
} | undefined)[] = []

/** Is there a free city the nation can march to? */
export function freeCityInReach(ground: Ground, game: GameState, march: Float64Array | null): boolean {
  if (!march) return false
  return ground.development.cities.some((city) => march[city.hex] < Infinity && holderOf(game, city.hex) < 0)
}

/** How a nation can get at the others: on foot, and by sea. */
export interface Reach {
  /** What it costs to march from its first city to every hex, or null for a nation with no city. */
  readonly march: Float64Array | null
  /** Where its ferries can sail, or null for a nation with none or no port. */
  readonly sea: SeaReach | null
}

export function reachFrom(ground: Ground, game: GameState, nation: number): Reach {
  return { march: marchFrom(ground, game, nation), sea: seaReach(ground, game, nation) }
}

/** Can the nation get at a city of another's: march to it, or land soldiers near it? */
function canReach(ground: Ground, game: GameState, reach: Reach, other: number): boolean {
  const cities = game.cities[other] ?? []
  const { march, sea } = reach
  if (march && cities.some((hex) => march[hex] < Infinity)) return true
  return sea !== null && cities.some((hex) => canLandNear(ground, sea, hex))
}

/**
 * How sure a nation is that it wants war with another, from 0 to 1: sure
 * when it is as strong beside the other as its personality asks, and not
 * thinking of it fifty points below that.
 */
export function eagerness(game: GameState, nation: number, other: number): number {
  const { warAt } = personalityOf(game, nation)
  return Math.min(1, Math.max(0, (strengthBeside(game, nation, other) - (warAt - 50)) / 50))
}

/**
 * Is the nation free to make war on another? It must be able to get at
 * it, be fighting no other nation it can get at, and have no free city
 * left to take instead, unless it is an Aggressor.
 */
function freeToFight(ground: Ground, game: GameState, nation: number, other: number, reach: Reach): boolean {
  if (!canReach(ground, game, reach, other)) return false
  for (let third = 0; third < game.nations.length; third++) {
    if (third === nation || third === other || !inPlay(game, third)) continue
    if (relationOf(game, nation, third) === Relation.War && canReach(ground, game, reach, third)) return false
  }
  if (game.nations[nation]?.personality === Personality.Aggressor) return true
  return !freeCityInReach(ground, game, reach.march)
}

/** Where a nation the computer plays stands toward another, asked now. */
export function stanceOf(
  ground: Ground,
  game: GameState,
  nation: number,
  other: number,
  reach?: Reach,
): Stance {
  // A nation its three bots play stands where its government bot says.
  const bots = botsOf(game, nation)
  if (bots) return { kind: botStance(ground, game, nation, other, bots), money: 0 }
  reach ??= reachFrom(ground, game, nation)
  // A nation it cannot get at, it has no quarrel with.
  if (!canReach(ground, game, reach, other)) return { kind: 'peace', money: 0 }
  if (eagerness(game, nation, other) >= 1 && freeToFight(ground, game, nation, other, reach)) return { kind: 'war', money: 0 }
  if (strengthBeside(game, nation, other) >= playbookOf(game, nation).tributeAt) return { kind: 'tribute', money: tributeFrom(game, other) }
  return { kind: 'peace', money: 0 }
}

/**
 * Nations that have come upon one another meet. Two that the computer plays
 * settle it between them at once. One that meets the player says where it
 * stands, and the two are at war until the player has answered.
 */
export function settleMeetings(ground: Ground, start: GameState): GameState {
  let game = start
  for (const [a, b] of meetingsOf(ground, start)) {
    if (!inPlay(game, a) || !inPlay(game, b)) continue
    if (a === game.player || b === game.player) {
      const rival = a === game.player ? b : a
      const stance = stanceOf(ground, game, rival, game.player)
      game = withTalk(withRelation(game, a, b, Relation.War), { from: rival, kind: stance.kind, money: stance.money })
      continue
    }
    const war = stanceOf(ground, game, a, b).kind === 'war' || stanceOf(ground, game, b, a).kind === 'war'
    game = withRelation(game, a, b, war ? Relation.War : Relation.Peace)
  }
  return game
}

/** The war and peace a nation the computer plays makes at the start of its turn. */
export function runDiplomacy(ground: Ground, start: GameState, nation: number): GameState {
  if (nation === start.player || !inPlay(start, nation)) return start
  let game = start
  const book = playbookOf(game, nation)
  const reach = reachFrom(ground, game, nation)
  for (let other = 0; other < game.nations.length; other++) {
    if (other === nation || !inPlay(game, other) || !hasMet(game, nation, other)) continue
    const human = other === game.player
    // It has said something to the player and waits for the answer.
    if (human && talkFrom(game, nation)) continue

    if (relationOf(game, nation, other) === Relation.War) {
      if (turnsSinceTalk(game, nation, other) < book.talkTurns || truceWait(game, nation, other) > 0) continue
      const stance = stanceOf(ground, game, nation, other, reach)
      if (stance.kind === 'war') continue
      if (human) {
        game = withTalk(withTalked(game, nation, other), { from: nation, kind: stance.kind, money: stance.money })
      } else if (stance.kind === 'peace' && stanceOf(ground, game, other, nation).kind === 'peace') {
        // Neither is the stronger by enough to ask a price: they call it off.
        game = makePeace(game, nation, other)
      } else {
        game = withTalked(game, nation, other)
      }
      continue
    }

    if (turnsSinceTalk(game, nation, other) < book.peaceTurns) continue
    // Its government still holds it to the peace: it can neither break it nor threaten to.
    if (warBar(game, nation, other) !== '') continue
    const sure = eagerness(game, nation, other)
    if (sure <= 0 || !freeToFight(ground, game, nation, other, reach)) continue
    // Luck of its own, so that it does not shift the luck of the fights.
    const roll = new Rng(`${ground.map.seed}/diplomacy/${game.turn}/${nation}/${other}`).float() * 100
    if (roll >= sure * book.warChance) continue
    if (human) {
      // Pay, or it is war.
      game = withTalk(withTalked(game, nation, other), { from: nation, kind: 'tribute', money: tributeFrom(game, other) })
    } else {
      game = declareWar(game, nation, other) ?? game
    }
    // One quarrel at a time.
    break
  }
  return game
}

/** Why the player cannot ask a nation for peace now, or '' if it can. */
export function peaceBar(game: GameState, other: number): string {
  const player = game.player
  if (other === player || !game.nations[other]) return 'no such nation'
  if (!inPlay(game, other)) return 'it is no more'
  if (!hasMet(game, player, other)) return 'you have not met'
  if (relationOf(game, player, other) === Relation.Peace) return 'already at peace'
  if (talkFrom(game, other)) return 'it waits for your answer'
  const wait = truceWait(game, player, other)
  if (wait > 0) return `the peace was broken: ${wait} more ${wait === 1 ? 'turn' : 'turns'} of war`
  if (turnsSinceTalk(game, player, other) < 1) return 'you have talked this turn'
  return ''
}

/**
 * The player asks a nation for peace. Its answer comes back at once, as
 * something it has said: peace, peace at a price, or no. Returns null, and
 * changes nothing, if the player cannot ask.
 */
export function askPeace(ground: Ground, game: GameState, other: number): GameState | null {
  if (peaceBar(game, other) !== '') return null
  const stance = stanceOf(ground, game, other, game.player)
  return withTalk(withTalked(game, game.player, other), { from: other, kind: stance.kind, money: stance.money })
}
