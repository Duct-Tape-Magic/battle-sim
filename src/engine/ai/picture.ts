/**
 * What a nation the computer plays knows of the others' units, and what it
 * means to do about it.
 *
 * It knows only what its own units see, and what they saw not long ago: a
 * unit it has lost sight of stays in its picture where it last stood, for
 * as many turns as its playbook remembers (`memoryTurns`), or until it
 * looks at that hex again and finds it gone. It never reads what it cannot
 * see. So it can be shown a force that then marches off, and go on
 * believing in it for a while.
 *
 * From the picture it reads two things: how strongly a city of another
 * nation was held when it last looked in, and how much enemy strength
 * stands near a city of its own. With the first it chooses one enemy city
 * to go for, its objective, and keeps to it (`objectiveTurns`). Free cities
 * are no objective: its units take those as they come to them.
 *
 * A nation that masses (`massRatio`) does not attack its objective as its
 * units come up. They gather two or three hexes short of it, spread over
 * the land there, until the Attack gathered is enough beside the Defense
 * it knows of in the city, or it has waited long enough (`massWait`). Then
 * the assault begins, and goes on for `objectiveTurns` turns.
 *
 * With the second it reacts (`reactRatio`). Enemy strength it knows of
 * within three hexes of a city of its own raises an alarm there, and the
 * alarm stands for some turns after it last saw the threat (`alarmTurns`):
 * it saw the enemy go, but not where. While an alarm stands the city wants
 * Defense in it to match the Attack that threatened it. The units in the
 * city stay, the nearest field units march to it, and it builds and buys
 * defenders there first. A city holds only so many units, so that is as
 * far as it can go. This is what a feint works on: show a force at one
 * city, and its reserve is there and not elsewhere for those turns.
 *
 * A nation whose playbook has no `memoryTurns` keeps no picture, and plays
 * as the rivals did before there was one.
 */

import type { GameState, Ground } from '../game/game.ts'
import { atWar, holderOf, ownsCity, townAt } from '../game/game.ts'
import { seesHex, seesUnit, sightOf } from '../game/sight.ts'
import { gridDistance } from '../hex/grid.ts'
import { isLandUnit, isUnarmed, numbersOf } from '../units/unit.ts'

/** A unit of another nation, as it was when last seen. */
export interface Sighting {
  /** The unit's id. */
  readonly id: number
  readonly owner: number
  readonly hex: number
  /** Its Attack and Defense, before any bonus. Both 0 for a unit that cannot fight on land: Settlers, a caravan, a ship. */
  readonly attack: number
  readonly defense: number
  /** The turn it was last seen. */
  readonly turn: number
}

/** A city of another nation, or a free one, that it has looked into: the turn it last did. */
export interface CityLook {
  readonly hex: number
  readonly turn: number
}

/** All that one nation knows of the others. */
export interface Picture {
  /** The units it sees or remembers, by id. */
  readonly units: readonly Sighting[]
  /** The cities not its own that it has looked into, by hex. */
  readonly cities: readonly CityLook[]
}

/**
 * The city a nation is going for, and the turn it chose it. A nation that
 * masses first (`massRatio`) gathers near it until `assault` is set, and
 * `since` is then the turn the assault began.
 */
export interface Objective {
  readonly hex: number
  readonly since: number
  readonly assault?: boolean
}

/** A city of its own that a nation has seen threatened. */
export interface Alarm {
  readonly city: number
  /** The most enemy Attack it has known of near the city while the alarm has stood. */
  readonly threat: number
  /** The last turn the alarm stands, unless the threat is seen again. */
  readonly until: number
}

const NOTHING: Picture = { units: [], cities: [] }

/** A nation's picture: empty for one that keeps none. */
export function pictureOf(game: GameState, nation: number): Picture {
  return game.pictures?.[nation] ?? NOTHING
}

/**
 * Bring a nation's picture up to date with what its units see now. What it
 * sees replaces what it remembered of those units and of those hexes; what
 * it has not seen for more than `memoryTurns` turns it forgets.
 */
export function look(ground: Ground, game: GameState, nation: number, memoryTurns: number): GameState {
  const sight = sightOf(ground, game, nation)
  const old = pictureOf(game, nation)
  const fresh = (turn: number): boolean => game.turn - turn <= memoryTurns

  const now = new Map<number, Sighting>()
  for (const unit of game.units) {
    if (unit.owner === nation || !seesUnit(ground, sight, unit)) continue
    const fights = isLandUnit(unit) && !isUnarmed(unit)
    const numbers = numbersOf(unit)
    now.set(unit.id, {
      id: unit.id,
      owner: unit.owner,
      hex: unit.hex,
      attack: fights ? numbers.attack : 0,
      defense: fights ? numbers.defense : 0,
      turn: game.turn,
    })
  }
  // A unit it remembers stays where it was, unless it now sees that hex, or sees the unit somewhere else.
  for (const one of old.units) {
    if (now.has(one.id) || !fresh(one.turn) || seesHex(ground, sight, one.hex)) continue
    now.set(one.id, one)
  }
  const units = [...now.values()].sort((a, b) => a.id - b.id)

  const looks = new Map<number, CityLook>()
  for (const one of old.cities) if (fresh(one.turn) && !ownsCity(game, nation, one.hex)) looks.set(one.hex, one)
  for (const city of ground.development.cities) {
    if (!ownsCity(game, nation, city.hex) && seesHex(ground, sight, city.hex)) looks.set(city.hex, { hex: city.hex, turn: game.turn })
  }
  const cities = [...looks.values()].sort((a, b) => a.hex - b.hex)

  const pictures = game.nations.map((_, other) => (other === nation ? { units, cities } : pictureOf(game, other)))
  return { ...game, pictures }
}

/**
 * How many units that can fight a nation knows of in a city not its own, as
 * it stood when it last looked in. Null for a city it has not looked into
 * for as long as it remembers: it does not know.
 */
export function defendersKnown(game: GameState, nation: number, hex: number): number | null {
  const picture = pictureOf(game, nation)
  if (!picture.cities.some((one) => one.hex === hex)) return null
  return picture.units.filter((one) => one.hex === hex && one.attack > 0).length
}

/**
 * The Defense a nation knows of in a city not its own: that of every unit
 * that can fight, added up, as it stood when it last looked in. Null for a
 * city it does not know.
 */
export function defenseKnown(game: GameState, nation: number, hex: number): number | null {
  const picture = pictureOf(game, nation)
  if (!picture.cities.some((one) => one.hex === hex)) return null
  return picture.units.reduce((sum, one) => (one.hex === hex && one.attack > 0 ? sum + one.defense : sum), 0)
}

/** Give a nation's objective out as under assault from this turn. */
export function beginAssault(game: GameState, nation: number): GameState {
  const kept = objectiveOf(game, nation)
  if (!kept) return game
  const objectives = game.nations.map((_, other) => (other === nation ? { hex: kept.hex, since: game.turn, assault: true } : objectiveOf(game, other)))
  return { ...game, objectives }
}

/**
 * The enemy strength a nation knows of near a hex: the Attack of every unit
 * in its picture, of a nation it is at war with, no more than `reach` hexes
 * away.
 */
export function threatNear(ground: Ground, game: GameState, nation: number, hex: number, reach: number): number {
  let threat = 0
  for (const one of pictureOf(game, nation).units) {
    if (one.attack > 0 && atWar(game, nation, one.owner) && gridDistance(ground.map, hex, one.hex) <= reach) threat += one.attack
  }
  return threat
}

// ---------------------------------------------------------------------------
// Alarms
// ---------------------------------------------------------------------------

/** Enemy units this near a city of its own are a threat to it. */
export const THREAT_REACH = 3
/** It calls field units to a threatened city from no further off than this. */
export const REACT_REACH = 8
/** An alarm stands this many turns after the threat was last seen, unless its playbook says otherwise. */
export const ALARM_TURNS = 5

/** The alarms that stand in a nation's cities. */
export function alarmsOf(game: GameState, nation: number): readonly Alarm[] {
  return game.alarms?.[nation] ?? []
}

/**
 * Bring a nation's alarms up to date with its picture: one is raised, or
 * kept standing `turns` turns more, in every city of its own with a threat
 * near; one whose turns are up, or whose city is lost, is dropped.
 */
export function raiseAlarms(ground: Ground, game: GameState, nation: number, turns: number): GameState {
  const old = alarmsOf(game, nation)
  const now: Alarm[] = []
  for (const city of game.cities[nation] ?? []) {
    const stood = old.find((one) => one.city === city && one.until >= game.turn)
    const threat = threatNear(ground, game, nation, city, THREAT_REACH)
    if (threat > 0) now.push({ city, threat: Math.max(threat, stood?.threat ?? 0), until: game.turn + turns })
    else if (stood) now.push(stood)
  }
  if (now.length === 0 && old.length === 0) return game
  const alarms = game.nations.map((_, other) => (other === nation ? now : alarmsOf(game, other)))
  return { ...game, alarms }
}

/**
 * How much Defense a threatened city is short of: the threat, by the
 * `ratio` in percent its nation answers a threat with, less the Defense of
 * the units of its nation that stand in it and can fight. Nothing or less
 * when it has enough.
 */
export function shortfallAt(game: GameState, nation: number, alarm: Alarm, ratio: number): number {
  let defense = 0
  for (const unit of game.units) {
    if (unit.owner === nation && unit.hex === alarm.city && isLandUnit(unit) && !isUnarmed(unit)) defense += numbersOf(unit).defense
  }
  return (alarm.threat * ratio) / 100 - defense
}

// ---------------------------------------------------------------------------
// The objective
// ---------------------------------------------------------------------------

/** Of a city it has not looked into, it supposes this many defenders: what a city usually has. */
export const SUPPOSED_DEFENDERS = 2
/** One defender it knows of puts a city off as much as this many hexes of march. */
export const HEXES_PER_DEFENDER = 3
/** This many citizens draw it to a city as much as one hex less of march. */
export const CITIZENS_PER_HEX = 4
/** It weighs no more cities than this, the nearest to its own. */
const WEIGHED = 8

/**
 * How much a city puts a nation off going for it: the lower, the better.
 * Weakly held comes first, then near, then large.
 */
export function aimScore(far: number, defenders: number | null, citizens: number): number {
  return far + HEXES_PER_DEFENDER * (defenders ?? SUPPOSED_DEFENDERS) - citizens / CITIZENS_PER_HEX
}

/** A nation's objective, or null. */
export function objectiveOf(game: GameState, nation: number): Objective | null {
  return game.objectives?.[nation] ?? null
}

/**
 * The enemy city a nation goes for this turn, or -1: the one it chose
 * before, while an enemy still holds it and it has not kept to it for
 * `objectiveTurns` turns; or else the city that puts it off least
 * (`aimScore`) of the nearest it could march to. `enemy` says which nations
 * it fights now, and `marches` whether its soldiers can walk from one hex
 * to another. The game that comes back remembers the choice.
 */
export function chooseObjective(
  ground: Ground,
  game: GameState,
  nation: number,
  objectiveTurns: number,
  enemy: (other: number) => boolean,
  marches: (from: number, to: number) => boolean,
): { game: GameState; hex: number } {
  // A free city is nobody's objective: whichever unit is nearest walks in, as it always did.
  const open = (hex: number): boolean => {
    const holder = holderOf(game, hex)
    return holder >= 0 && enemy(holder)
  }
  const kept = objectiveOf(game, nation)
  if (kept && open(kept.hex) && game.turn - kept.since < objectiveTurns) return { game, hex: kept.hex }

  const mine = game.cities[nation] ?? []
  const farFrom = (hex: number): number => mine.reduce((least, own) => Math.min(least, gridDistance(ground.map, own, hex)), Infinity)
  const near = ground.development.cities
    .map((city) => city.hex)
    .filter(open)
    .map((hex) => ({ hex, far: farFrom(hex) }))
    .filter((one) => one.far < Infinity)
    .sort((a, b) => a.far - b.far || a.hex - b.hex)
  let best = -1
  let least = Infinity
  let weighed = 0
  for (const one of near) {
    if (weighed >= WEIGHED) break
    if (!mine.some((own) => marches(own, one.hex))) continue
    weighed++
    const score = aimScore(one.far, defendersKnown(game, nation, one.hex), townAt(game, one.hex)?.citizens ?? 0)
    if (score < least) {
      least = score
      best = one.hex
    }
  }
  // Chosen again after its turns are up, it is kept for as many more.
  const chosen: Objective | null = best < 0 ? null : { hex: best, since: game.turn }
  const objectives = game.nations.map((_, other) => (other === nation ? chosen : objectiveOf(game, other)))
  return { game: { ...game, objectives }, hex: best }
}
