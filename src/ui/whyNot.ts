/**
 * Why an order was refused: what to tell the player when a click on a hex
 * neither attacks it nor sends the selected unit there.
 *
 * The rules themselves live in the engine (`canAttack`, `moveUnit`). They
 * answer yes or no. This says which rule said no, for the cases a player
 * runs into at a rival's city: peace, an enemy that is not beside the unit,
 * a unit with no Movement left, the zone that enemy units hold round
 * themselves, and what is in range of a ship's guns and hidden by trees,
 * or is a city with one citizen and nobody in it. Anything else stays unexplained, as before.
 */

import { atWar, holderOf, ownsCity, refuelPrice, townAt, unitsAt } from '../engine/game/game.ts'
import type { GameState, Ground } from '../engine/game/game.ts'
import { terrainDef } from '../data/terrain.ts'
import { seesHex, seesUnit, sightOf } from '../engine/game/sight.ts'
import { isWater, SPENT } from '../engine/units/movement.ts'
import { gridDistance } from '../engine/hex/grid.ts'
import { attacksLeft, countsAttacks, isAircraft, isLandUnit, isShip, numbersOf, shellRange, unitName, unitWeapon } from '../engine/units/unit.ts'
import type { Unit } from '../engine/units/unit.ts'

/** Is one hex beside another? */
function beside(ground: Ground, a: number, b: number): boolean {
  for (let d = 0; d < 6; d++) if (ground.neighbors[a * 6 + d] === b) return true
  return false
}

/**
 * Why this unit of the player's may neither attack that hex nor go there
 * now, in words for the player, or null when there is nothing worth saying
 * (a hex that is simply too far, or one it can go to after all). `knows`
 * says which of the rivals' units the player knows of: nothing is told of
 * one the map does not show.
 */
export function whyNot(ground: Ground, game: GameState, unit: Unit, hex: number, knows: (one: Unit) => boolean = () => false): string | null {
  if (hex < 0 || hex === unit.hex || isAircraft(unit)) return null
  const others = unitsAt(game, hex).filter((one) => one.owner !== unit.owner)
  const city = ground.development.cityAt[hex] >= 0 && !ownsCity(game, unit.owner, hex)
  const holder = others.length > 0 ? others[0].owner : city ? holderOf(game, hex) : -1
  const near = beside(ground, unit.hex, hex)

  // A nation at peace: neither its units nor its cities may be touched.
  if (holder >= 0 && !atWar(game, unit.owner, holder)) {
    const name = game.nations[holder].name
    return `You are at peace with ${name}: you can neither attack its units nor walk into its cities. Declare war in the Nations window first.`
  }

  // A ship's guns and what is in their range: an enemy city, or a unit on the map. They fire on a city whoever is in it, and elsewhere only on units that are seen.
  if (isShip(unit) && numbersOf(unit).attack > 0 && !isWater(ground, hex) && gridDistance(ground.map, unit.hex, hex) <= Math.max(1, shellRange(unit))) {
    const ship = `the ${unitWeapon(unit)?.name.toLowerCase() ?? 'ship'}`
    const name = city ? (ground.development.cities[ground.development.cityAt[hex]]?.name ?? 'the city') : ''
    if (unit.movesLeft < SPENT && (city || others.some(knows))) return 'This unit has no Movement left this turn. It can attack next turn.'
    if (!seesHex(ground, sightOf(ground, game, unit.owner), hex)) {
      const trees = terrainDef(ground.map.terrain[hex]).name.toLowerCase()
      if (!city && others.some(knows)) return `The ${trees} hides the enemy there: ${ship} cannot fire on units you do not see. Bring a unit beside them.`
    } else if (city && others.length === 0 && (townAt(game, hex)?.citizens ?? 0) <= 1) {
      return `Nobody is in ${name} but its last citizen, and a ship does not destroy a city. A land unit can walk in.`
    }
  }

  // An enemy stands there.
  if (others.length > 0) {
    if (numbersOf(unit).attack <= 0) return `${unitName(unit)} cannot attack.`
    if (countsAttacks(unit) && attacksLeft(unit) <= 0) {
      return `${unitName(unit)} has no attacks left. It is refilled in a city or at a watchtower of yours, or aboard an aircraft carrier, for ${refuelPrice(unit)} money; until then it moves and defends.`
    }
    // A ship that shells the land (the destroyer): what it may not fire on, and why.
    const shells = shellRange(unit)
    if (shells > 0) {
      if (isWater(ground, hex)) return `${unitName(unit)} shells the land only: it attacks no ship.`
      if (gridDistance(ground.map, unit.hex, hex) > shells) return `${unitName(unit)} shells the land up to ${shells} hexes away. Sail nearer first.`
      if (unit.movesLeft < SPENT) return 'This unit has no Movement left this turn. It can attack next turn.'
      return null
    }
    if (!near) return 'A unit attacks only the hex beside it. Move next to the enemy first, and attack from there.'
    if (unit.movesLeft < SPENT) return 'This unit has no Movement left this turn. It can attack next turn.'
    if (!isShip(unit) && isWater(ground, unit.hex)) return 'Soldiers aboard a ship cannot attack. Land them first.'
    if (!isShip(unit) && isWater(ground, hex)) return 'Land units cannot attack a ship at sea.'
    return null
  }

  // Nobody there: it was an order to go.
  if (!near) return null
  if (unit.movesLeft < SPENT) return 'This unit has no Movement left this turn.'
  if (!isLandUnit(unit) || isWater(ground, hex)) return null
  const mine = unitsAt(game, hex).filter((one) => one.owner === unit.owner && isLandUnit(one))
  // Out of one enemy zone straight into another: only to join its own side, or into a city of its own.
  if (mine.length === 0 && !ownsCity(game, unit.owner, hex)) {
    const sight = sightOf(ground, game, unit.owner)
    const held = (at: number): boolean =>
      game.units.some(
        (one) => one.owner !== unit.owner && isLandUnit(one) && atWar(game, unit.owner, one.owner) && beside(ground, one.hex, at) && seesUnit(ground, sight, one),
      )
    if (held(unit.hex) && held(hex)) {
      return 'Enemy units stand beside this unit and beside that hex. A unit cannot pass from one hex next to an enemy straight to another, unless your own units are already there.'
    }
  }
  return null
}
