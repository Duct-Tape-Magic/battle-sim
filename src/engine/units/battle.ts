/**
 * Fights.
 *
 * A fight is one roll, as in Civilization: the attacker wins with a chance
 * of Attack ÷ (Attack + Defense), and the loser is destroyed. Nobody is
 * worn down and nobody retreats.
 *
 * - A unit attacks a neighboring hex held by another nation. It needs some
 *   Movement left, and the attack costs it one point. Win or lose, it stays
 *   where it is.
 * - The defender is the unit on that hex with the best Defense. Its Defense
 *   is raised by the land it stands on, by a fort, by being fortified, and by a
 *   river between it and the attacker. The bonuses are added together. A
 *   fort, a Fortress and a wonder that strengthens cities are no help
 *   against a howitzer.
 * - If the defender is destroyed, every unit on its hex is destroyed with
 *   it, unless the hex is a city or a fort, where only the defender is lost.
 * - The winner counts the fight. Every second fight won, a unit is promoted
 *   one level of training, up to Elite.
 * - Rangers attack at +100% from hills and +200% from a mountain.
 * - At sea the ships fight, and what they carry goes down with them: a
 *   ship attacks ships beside it and land units on the shore, and stays
 *   where it is. Land units do not attack from aboard a ship, nor attack a
 *   ship at sea. A destroyer shells the land instead: what stands on a land
 *   hex within 3 hexes of it that its nation sees, and in a city there
 *   even where trees hide it. It attacks no ship, and a lost attack costs it
 *   nothing. (A city with nobody in it: shelling.ts.)
 * - An aircraft attacks any hex within its Movement of its base that its
 *   nation can see, once a turn, and is back at its base whoever wins. An
 *   anti-aircraft gun defends three times as well against it. A fighter of
 *   the defending nation based within its own Movement of the hex comes up
 *   to meet it, if it defends better than anything on the hex: then the
 *   fight is between the two aircraft, and nothing on the hex is touched.
 *   A fighter's Attack and Defense are doubled against another aircraft.
 */

import { watched } from '../game/watch.ts'
import { Building, FORTRESS_PARTS, FORTRESS_PERCENT } from '../../data/buildings.ts'
import { WINS_PER_PROMOTION } from '../../data/economy.ts'
import { Improvement, improvementDef } from '../../data/improvements.ts'
import { RANGER_HILLS_PERCENT, RANGER_MOUNTAIN_PERCENT, Soldier, Training } from '../../data/soldiers.ts'
import { withSpecialOps } from './training.ts'
import { DUG_IN_PERCENT, ENTRENCHED_PERCENT, Terrain, terrainDef } from '../../data/terrain.ts'
import { wondersFor } from '../city/wonders.ts'
import { nextUint32 } from '../core/rng.ts'
import { aloftByHex, atWar, holderOf, loseCitizen, ownsCity, refuelled, townAt, unitById, unitsAt, unitsByHex, withRaid } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { ANTI_AIRCRAFT_PERCENT, FIGHTER_PERCENT, isFlak } from '../../data/weapons.ts'
import { knows } from '../science/science.ts'
import { gridDistance } from '../hex/grid.ts'
import { seesUnit, sightOf } from '../game/sight.ts'
import type { Sight } from '../game/sight.ts'
import { isWater, SPENT } from './movement.ts'
import { withFight } from './luck.ts'
import { withResults } from './results.ts'
import { attacksLeft, carriesOf, countsAttacks, fliesAway, hangarOf, isAircraft, isAloft, isFighter, isLandUnit, isShip, killsOf, numbersOf, shellRange, strikesAir, unitWeapon } from './unit.ts'
import type { Unit } from './unit.ts'

/** The Movement an attack costs. */
export const ATTACK_COST = 1

/** One thing that raises the defender's Defense, or the attacker's Attack: "Hills", 50. */
export interface Bonus {
  readonly label: string
  readonly percent: number
}

/** How a fight between two units stands before the roll. */
export interface Odds {
  readonly attacker: Unit
  readonly defender: Unit
  /** The attacker's Attack before the bonuses. */
  readonly baseAttack: number
  /** What raises the attacker's Attack: its commander, an ambush. */
  readonly attackBonuses: readonly Bonus[]
  /** The attacker's Attack with the bonuses. */
  readonly attack: number
  /** The defender's Defense before the bonuses. */
  readonly baseDefense: number
  readonly bonuses: readonly Bonus[]
  /** The defender's Defense with the bonuses. */
  readonly defense: number
  /** The attacker's chance to win, from 0 to 1. */
  readonly chance: number
}

/** The direction from a hex to a neighbor, or -1 if they are not neighbors. */
function directionTo(ground: Ground, from: number, to: number): number {
  for (let d = 0; d < 6; d++) if (ground.neighbors[from * 6 + d] === to) return d
  return -1
}

/** Does only the defender fall here, and not the whole stack? True in a city or a fort. */
export function shelters(ground: Ground, hex: number): boolean {
  const { development } = ground
  return development.cityAt[hex] >= 0 || development.improvements[hex] === Improvement.Fort
}


/** What raises the Attack of a unit attacking a neighboring hex. */
function attackBonusesFor(ground: Ground, attacker: Unit, defender: Unit, game?: GameState): Bonus[] {
  const bonuses: Bonus[] = []
  // Rangers strike from high ground.
  if (attacker.soldier === Soldier.Ranger) {
    const from = ground.map.terrain[attacker.hex]
    if (from === Terrain.Hills) bonuses.push({ label: 'Rangers from hills', percent: RANGER_HILLS_PERCENT })
    else if (from === Terrain.Mountain) bonuses.push({ label: 'Rangers from a mountain', percent: RANGER_MOUNTAIN_PERCENT })
  }
  if (isFighter(attacker) && isAircraft(defender)) bonuses.push({ label: 'Fighter against an aircraft', percent: FIGHTER_PERCENT })
  if (isFlak(unitWeapon(attacker)) && isAircraft(defender)) {
    bonuses.push({ label: `${unitWeapon(attacker)?.name} against an aircraft`, percent: ANTI_AIRCRAFT_PERCENT })
  }
  // A wonder of its nation that sharpens every attack on land.
  if (game && isLandUnit(attacker)) {
    for (const wonder of wondersFor(game, attacker.owner, -1)) {
      if (wonder.effect === 'attack') bonuses.push({ label: wonder.name, percent: wonder.amount })
    }
  }
  return bonuses
}

/** The weapons a Fortress does not stop: the siege guns. (A howitzer takes no notice of a fort or a wonder either.) */
const WALL_BREAKERS: readonly string[] = ['trebuchet', 'cannon', 'howitzer']

/** The aircraft a Fortress does stop: the bombers (12 December 2026). A fighter comes over the walls. */
const BOMBERS: readonly string[] = ['bomber', 'jet-bomber']

/** Does a Fortress count for nothing against this unit? It does against the siege guns, and against every aircraft but a bomber. */
export function breaksWalls(unit: Unit): boolean {
  const key = unitWeapon(unit)?.key ?? ''
  return (isAircraft(unit) && !BOMBERS.includes(key)) || WALL_BREAKERS.includes(key)
}

/** What raises the Defense of a unit attacked from a neighboring hex. */
function bonusesFor(ground: Ground, attacker: Unit, defender: Unit, game?: GameState): Bonus[] {
  const { map, development } = ground
  const hex = defender.hex
  const bonuses: Bonus[] = []
  // An aircraft fights in the air: the land under it and the walls round it are no help.
  if (isAircraft(defender)) {
    if (isFighter(defender) && isAircraft(attacker)) bonuses.push({ label: 'Fighter against an aircraft', percent: FIGHTER_PERCENT })
    return bonuses
  }
  if (isAircraft(attacker) && isFlak(unitWeapon(defender))) {
    bonuses.push({ label: `${unitWeapon(defender)?.name} against an aircraft`, percent: ANTI_AIRCRAFT_PERCENT })
  }
  const land = terrainDef(map.terrain[hex])
  if (land.defensePercent !== 0) bonuses.push({ label: land.name, percent: land.defensePercent })
  // A howitzer's shells come down over the walls: a city or a fort is no help against it.
  const walls = unitWeapon(attacker)?.key !== 'howitzer'
  const built = improvementDef(development.improvements[hex])
  if (walls && built.defensePercent !== 0) bonuses.push({ label: built.name, percent: built.defensePercent })
  // Each part of a Fortress counts, against a bomber too. A trebuchet and a cannon break it down, and a fighter comes over it: against them, as against a howitzer, it is no help.
  const town = game && development.cityAt[hex] >= 0 ? townAt(game, hex) : null
  const fortress = town ? Math.min(FORTRESS_PARTS, town.buildings[Building.Fortress] ?? 0) : 0
  if (walls && fortress > 0 && !breaksWalls(attacker)) bonuses.push({ label: 'Fortress', percent: FORTRESS_PERCENT * fortress })
  // A wonder of its nation that strengthens every city it holds.
  if (walls && game && development.cityAt[hex] >= 0 && ownsCity(game, defender.owner, hex)) {
    for (const wonder of wondersFor(game, defender.owner, hex)) {
      if (wonder.effect === 'cityDefense') bonuses.push({ label: wonder.name, percent: wonder.amount })
    }
  }
  // A fortified land unit outside a city is entrenched once its nation knows how: far more than fortified.
  if (defender.dugIn) bonuses.push(isEntrenched(development, defender, game) ? { label: 'Entrenched', percent: ENTRENCHED_PERCENT } : { label: 'Fortified', percent: DUG_IN_PERCENT })
  return bonuses
}

/**
 * Is this unit entrenched? A land unit that is fortified (and so neither
 * moved nor attacked in its last turn), on a hex with no city, whose nation
 * knows Entrenchment (12 December 2026).
 */
export function isEntrenched(development: Ground['development'], unit: Unit, game?: GameState): boolean {
  return !!game && unit.dugIn && isLandUnit(unit) && development.cityAt[unit.hex] < 0 && knows(game, unit.owner, 'entrenchment')
}

/**
 * How a fight between these two units would stand. With the game, a city's
 * Fortress and its nation's wonders count for its defender.
 */
export function oddsBetween(ground: Ground, attacker: Unit, defender: Unit, game?: GameState): Odds {
  const baseAttack = numbersOf(attacker).attack
  const attackBonuses = attackBonusesFor(ground, attacker, defender, game)
  const attack = (baseAttack * (100 + attackBonuses.reduce((sum, bonus) => sum + bonus.percent, 0))) / 100
  const baseDefense = numbersOf(defender).defense
  const bonuses = bonusesFor(ground, attacker, defender, game)
  const percent = bonuses.reduce((sum, bonus) => sum + bonus.percent, 0)
  const defense = (baseDefense * (100 + percent)) / 100
  const chance = attack + defense > 0 ? attack / (attack + defense) : 0
  return { attacker, defender, baseAttack, attackBonuses, attack, baseDefense, bonuses, defense, chance }
}

/** How far a fighter comes up from its base to meet an attack from the air, in hexes: its Movement. 0 for a unit that is no aircraft. */
export function rangeOf(unit: Unit): number {
  return isAircraft(unit) ? numbersOf(unit).movement : 0
}

/** Is a hex within an aircraft's Movement of where it is? Never the hex itself. */
export function inRange(ground: Ground, unit: Unit, hex: number): boolean {
  return hex !== unit.hex && gridDistance(ground.map, unit.hex, hex) <= rangeOf(unit)
}

/**
 * May this unit attack that hex now? Only the hex beside it, and only a
 * unit of a nation its own is at war with. A ship attacks ships beside it
 * and land units on the shore; a ship that shells the land (the destroyer)
 * attacks what its nation sees on a land hex within its range, beside it
 * or not, and what is in a city there seen or not, and nothing on the water. A land unit
 * attacks over land: not from aboard a ship, and not a ship at sea. An
 * aircraft with an attack left attacks whatever its nation sees there, on
 * land or at sea (`sight` is what its nation sees, if the caller has it at
 * hand). And an aircraft in the air over the hex is attacked only by a
 * fighter, or by an anti-aircraft gun that stands on land (PLAN.md,
 * decision 176).
 */
export function canAttack(ground: Ground, game: GameState, unit: Unit, hex: number, sight?: Sight): boolean {
  if (unit.movesLeft < SPENT || numbersOf(unit).attack <= 0) return false
  const foe = (other: Unit): boolean => other.owner !== unit.owner && atWar(game, unit.owner, other.owner)
  // A ship that shells the land: any land hex in its range with an enemy on it that its nation sees, and any city with an enemy in it.
  const shells = shellRange(unit)
  if (shells > 0) {
    if (hex === unit.hex || isWater(ground, hex) || gridDistance(ground.map, unit.hex, hex) > shells) return false
    const seen = sight ?? sightOf(ground, game, unit.owner)
    const city = ground.development.cityAt[hex] >= 0
    return (unitsByHex(game.units).get(hex) ?? []).some((other) => foe(other) && (city || seesUnit(ground, seen, other)))
  }
  if (directionTo(ground, unit.hex, hex) < 0) return false
  const plane = isAircraft(unit)
  // An aircraft or a vehicle with no attacks left makes none until it is refuelled.
  if (countsAttacks(unit) && attacksLeft(unit) <= 0) return false
  if (strikesAir(unit) && (plane || !isWater(ground, unit.hex)) && (aloftByHex(game.units).get(hex) ?? []).some(foe)) return true
  const there = unitsByHex(game.units).get(hex) ?? []
  if (plane) {
    const seen = sight ?? sightOf(ground, game, unit.owner)
    return there.some((other) => foe(other) && seesUnit(ground, seen, other))
  }
  if (!isShip(unit) && (isWater(ground, unit.hex) || isWater(ground, hex))) return false
  return there.some(foe)
}

/** The hexes this unit may attack now: of the six beside it, or for a ship that shells the land, of those in its range. */
export function targetsOf(ground: Ground, game: GameState, unit: Unit): number[] {
  const list: number[] = []
  const shells = shellRange(unit)
  if (shells > 0) {
    if (unit.movesLeft < SPENT || numbersOf(unit).attack <= 0) return list
    const sight = sightOf(ground, game, unit.owner)
    // Each enemy unit is asked once: there are far fewer of them than hexes in range.
    for (const other of game.units) {
      if (other.owner === unit.owner || list.includes(other.hex)) continue
      if (canAttack(ground, game, unit, other.hex, sight)) list.push(other.hex)
    }
    return list.sort((a, b) => a - b)
  }
  // An aircraft, and whatever attacks aircraft in the air, is asked hex by hex.
  if (isAircraft(unit) || strikesAir(unit)) {
    if (unit.movesLeft < SPENT || numbersOf(unit).attack <= 0) return list
    const sight = isAircraft(unit) ? sightOf(ground, game, unit.owner) : undefined
    for (let d = 0; d < 6; d++) {
      const hex = ground.neighbors[unit.hex * 6 + d]
      if (hex >= 0 && !list.includes(hex) && canAttack(ground, game, unit, hex, sight)) list.push(hex)
    }
    return list
  }
  // The same answers as `canAttack` gives for each of the six hexes beside it, from one look through the units.
  if (unit.movesLeft < SPENT || numbersOf(unit).attack <= 0) return list
  const ship = isShip(unit)
  if (!ship && isWater(ground, unit.hex)) return list
  const { neighbors } = ground
  const at = unit.hex * 6
  const byHex = unitsByHex(game.units)
  /** By direction: an enemy stands that way. */
  let foes = 0
  for (let d = 0; d < 6; d++) {
    const hex = neighbors[at + d]
    if (hex < 0) continue
    const there = byHex.get(hex)
    if (!there) continue
    for (const other of there) {
      if (other.owner === unit.owner || !atWar(game, unit.owner, other.owner)) continue
      foes |= 1 << d
    }
  }
  if (foes === 0) return list
  for (let d = 0; d < 6; d++) {
    const hex = neighbors[at + d]
    if (hex < 0 || (foes & (1 << d)) === 0 || list.includes(hex)) continue
    if (!ship && isWater(ground, hex)) continue
    list.push(hex)
  }
  return list
}

/**
 * The fight this unit would have on attacking that hex: against the unit
 * there with the best Defense (the first to arrive, between equals). Null if
 * it may not attack it.
 */
export function oddsAgainst(ground: Ground, game: GameState, unit: Unit, hex: number, sight?: Sight): Odds | null {
  if (!canAttack(ground, game, unit, hex, sight)) return null
  return defenseOf(ground, game, unit, hex)
}

/**
 * The fight a unit would have with whatever defends a hex best against it,
 * or null if nothing does.
 *
 * A fighter or an anti-aircraft gun that attacks a hex with enemy aircraft
 * in the air over it fights the best of those, and not what stands under
 * them: the air is cleared first. Anything else fights what stands on the
 * hex. Either way an aircraft that attacks is met by the fighters of the
 * defending nation that would come up: those at a base within their
 * Movement of the hex, and those in the air over it.
 */
export function defenseOf(ground: Ground, game: GameState, unit: Unit, hex: number): Odds | null {
  let best: Odds | null = null
  let holder = -1
  if (strikesAir(unit)) {
    for (const other of aloftByHex(game.units).get(hex) ?? []) {
      if (other.owner === unit.owner || !atWar(game, unit.owner, other.owner)) continue
      holder = other.owner
      const odds = oddsBetween(ground, unit, other, game)
      if (!best || odds.defense > best.defense) best = odds
    }
  }
  if (!best) {
    // At sea the ships fight: the land units and aircraft aboard them do not.
    const water = isWater(ground, hex)
    holder = ground.development.cityAt[hex] >= 0 ? game.cities.findIndex((held) => held.includes(hex)) : -1
    for (const other of unitsByHex(game.units).get(hex) ?? []) {
      if (other.owner === unit.owner) continue
      holder = other.owner
      if (water && !isShip(other)) continue
      const odds = oddsBetween(ground, unit, other, game)
      if (!best || odds.defense > best.defense) best = odds
    }
  }
  if (isAircraft(unit) && holder >= 0) {
    for (const other of game.units) {
      // A fighter with no attacks left stays down.
      if (other.owner !== holder || !isFighter(other) || attacksLeft(other) <= 0) continue
      // One in the air comes only to the hex it is over; one at a base, to any hex within its Movement but its own, where it stands with the rest.
      if (isAloft(other) ? other.hex !== hex : !inRange(ground, other, hex)) continue
      const odds = oddsBetween(ground, unit, other, game)
      if (!best || odds.defense > best.defense) best = odds
    }
  }
  return best
}

/** What happened in a fight. */
export interface BattleReport extends Odds {
  /** The hex that was attacked. The defender stood there, unless it was a fighter that came up from its base. */
  readonly hex: number
  /** Did the attacker win? */
  readonly won: boolean
  /** The number rolled, from 0 to 1: the attacker won if it came in under its chance. */
  readonly roll: number
  /** Every unit destroyed: the loser first, then any that fell with it. */
  readonly destroyed: readonly Unit[]
  /** The units of the defender's hex before the fight. */
  readonly stack: readonly Unit[]
  /** The stack stood in a city or a fort, so only its defender could fall. */
  readonly sheltered: boolean
  /** The defender did not stand on the hex: a fighter that came up to meet the attack, or an aircraft in the air over it. Nothing on the hex was touched. */
  readonly intercepted: boolean
  /** The winner as it is after the fight, if the win promoted it, or null. */
  readonly promoted: Unit | null
  /** The attack on a city was won, and a citizen of the city was killed. Never its last. */
  readonly citizen: boolean
  /** The money the attacker's nation paid to refuel it on landing: an aircraft that had made its last attack. 0 otherwise. */
  readonly refuel: number
}

/**
 * The land units that stand on water with no ship of their side to carry
 * them, once the units in `gone` are taken away: more of them on a hex than
 * the ships left there carry. The last to come aboard are the first lost.
 * The same for aircraft at sea with no carrier left under them.
 */
export function adrift(ground: Ground, all: readonly Unit[], gone: ReadonlySet<number>): Unit[] {
  const room = new Map<string, number>()
  const hangar = new Map<string, number>()
  const key = (unit: Unit): string => `${unit.owner}:${unit.hex}`
  for (const unit of all) {
    if (gone.has(unit.id) || !isShip(unit)) continue
    room.set(key(unit), (room.get(key(unit)) ?? 0) + carriesOf(unit))
    hangar.set(key(unit), (hangar.get(key(unit)) ?? 0) + hangarOf(unit))
  }
  const lost: Unit[] = []
  for (const unit of all) {
    // An aircraft in the air needs nothing under it.
    if (gone.has(unit.id) || isShip(unit) || isAloft(unit) || !isWater(ground, unit.hex)) continue
    // Aircraft need a place on a carrier. Soldiers need a ship that carries them, or a place on a carrier.
    const at = key(unit)
    const first = isAircraft(unit) ? hangar : room
    if ((first.get(at) ?? 0) > 0) first.set(at, (first.get(at) ?? 0) - 1)
    else if (!isAircraft(unit) && (hangar.get(at) ?? 0) > 0) hangar.set(at, (hangar.get(at) ?? 0) - 1)
    else lost.push(unit)
  }
  return lost
}

/**
 * A unit after a fight it won: one more win to its name for each unit it
 * beat (a whole stack that falls counts unit by unit), and promoted each
 * time that makes enough. `kills` is how many units the win destroyed: as
 * many as it beat, but none for bombs that fell on a city. A unit of a
 * game saved before kills were kept takes up its count here (`killsOf`).
 */
export function afterWin(unit: Unit, beaten = 1, kills = beaten): Unit {
  // Operators count every unit they beat toward Special Ops as well, Elite or not.
  let now: Unit = unit.soldier === Soldier.Operator && unit.training < Training.SpecialOps ? { ...unit, beaten: (unit.beaten ?? 0) + beaten } : unit
  const before = killsOf(unit)
  if (kills > 0 || (unit.kills === undefined && before > 0)) now = { ...now, kills: before + kills }
  for (let k = 0; k < beaten && now.training < Training.Elite; k++) {
    now = now.wins + 1 >= WINS_PER_PROMOTION ? { ...now, training: now.training + 1, wins: 0 } : { ...now, wins: now.wins + 1 }
  }
  return withSpecialOps(now)
}

export interface Battle {
  readonly game: GameState
  readonly report: BattleReport
}

/** Attack a neighboring hex. Returns null, and changes nothing, if the unit may not. */
/**
 * The units a fight destroys, the way it goes. Lost, it is the attacker:
 * but an aircraft that loses to a ground unit or a ship flies away unharmed,
 * and only another aircraft or an anti-aircraft gun shoots it down (PLAN.md,
 * decisions 33 and 175). Won, it is the defender, and with it every unit on the hex unless the hex
 * is a city or a fort, or the defender did not stand on it: a fighter that
 * came up to meet the attack, or an aircraft in the air, which falls alone.
 * Either way the land units and aircraft left at sea with no ship under
 * them are lost too.
 */
export function fallenIn(ground: Ground, game: GameState, odds: Odds, hex: number, won: boolean): Unit[] {
  let destroyed: Unit[]
  if (!won) destroyed = fliesAway(odds.attacker, odds.defender) ? [] : [odds.attacker]
  else if (shelters(ground, hex) || odds.defender.hex !== hex || isAloft(odds.defender)) destroyed = [odds.defender]
  else destroyed = [odds.defender, ...unitsAt(game, hex).filter((other) => other.id !== odds.defender.id)]
  // Land units left on the water with no ship under them are lost with it.
  destroyed.push(...adrift(ground, game.units, new Set(destroyed.map((other) => other.id))))
  return destroyed
}

function attackHexNow(ground: Ground, game: GameState, unitId: number, hex: number): Battle | null {
  const unit = unitById(game, unitId)
  if (!unit) return null
  const odds = oddsAgainst(ground, game, unit, hex)
  if (!odds) return null

  const rng = { ...game.rng }
  const roll = nextUint32(rng) / 4294967296
  const won = roll < odds.chance
  const stack = unitsAt(game, hex)
  const intercepted = odds.defender.hex !== hex || isAloft(odds.defender)
  const sheltered = shelters(ground, hex)
  const destroyed = fallenIn(ground, game, odds, hex, won)
  const gone = new Set(destroyed.map((other) => other.id))
  // Each attack an aircraft or a vehicle makes is one of those it has before it must be refuelled.
  const counted = countsAttacks(unit)
  const left = unit.movesLeft - ATTACK_COST
  // An aircraft that flies away from a lost attack has lost nothing, and the unit it attacked has won nothing.
  const winner = won ? unit.id : fliesAway(unit, odds.defender) ? -1 : odds.defender.id
  let promoted: Unit | null = null
  const units: Unit[] = []
  for (const other of game.units) {
    if (gone.has(other.id)) continue
    let now = other.id === unit.id ? { ...other, movesLeft: left < SPENT ? 0 : left, fortified: false, dugIn: false } : other
    if (counted && other.id === unit.id) now = { ...now, fired: (other.fired ?? 0) + 1 }
    if (other.id === winner) {
      // The attacker that beats a stack has beaten every unit of it.
      now = afterWin(now, won ? Math.max(1, destroyed.filter((lost) => lost.owner !== unit.owner).length) : 1)
      // Nothing is said of a unit that becomes Special Ops.
      if (now.training !== other.training && now.training !== Training.SpecialOps) promoted = now
    }
    units.push(now)
  }
  let after: GameState = withResults(withFight({ ...game, units, rng }, unit.owner, odds.defender.owner, odds.chance, won), unit.owner, odds.defender.owner, destroyed)
  // Each attack won against a city kills one of its citizens, as in Civilization: never the last.
  const citizen = won && ground.development.cityAt[hex] >= 0 && (townAt(game, hex)?.citizens ?? 0) > 1
  if (citizen) after = loseCitizen(after, hex)
  // One that attacked from its base and has no attacks left is refuelled there if its nation can pay. An aircraft in the air must land first,
  // and a vehicle in the field must get to a city of its nation or aboard a carrier.
  const landing = counted ? refuelled(after, unit.id) : { game: after, paid: 0 }
  return { game: landing.game, report: { ...odds, hex, won, roll, destroyed, stack, sheltered, intercepted, promoted, citizen, refuel: landing.paid } }
}

/** `attackHex`, told to whoever watches (game/watch.ts). */
export function attackHex(ground: Ground, game: GameState, unitId: number, hex: number): Battle | null {
  return watched(ground, game, () => raidNoted(game, unitId, hex, attackHexNow(ground, game, unitId, hex)), () => ({ kind: 'attack', unit: unitId, hex }))
}

/** An attack as it came out, with the record of it kept if it was an aircraft's on a city (`raidsOn`): `before` is the game before it. */
export function raidNoted<T extends { readonly game: GameState }>(before: GameState, unitId: number, hex: number, result: T | null): T | null {
  if (!result) return result
  const unit = unitById(before, unitId)
  const owner = holderOf(before, hex)
  if (!unit || !isAircraft(unit) || owner < 0 || owner === unit.owner) return result
  return { ...result, game: withRaid(result.game, owner, hex) }
}
