/**
 * The support plane's cargo (PLAN.md, decision 199).
 *
 * A support plane carries up to three land units, of any kind. A unit goes
 * aboard a plane of its nation that is where the unit is: on the ground in
 * a city, or in the air over it out in the field (decision 204). From then
 * on it is in the plane's own list (`Unit.cargo`) and in no other: it
 * stands on no hex, sees nothing, fights nothing, and is lost if the plane
 * is. It gets off onto the land the plane is over, if no unit and no city
 * of another nation is there and it is land the unit can stand on; and a
 * plane that lands in a city of its nation sets all of them down there
 * (`setDown` in game.ts). A unit that gets off moves no more that turn.
 */

import { terrainDef } from '../../data/terrain.ts'
import { holderOf, ownsCity } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { cargoOf, isAloft, isLandUnit, mobilityOf, seatsOf } from './unit.ts'
import type { Unit } from './unit.ts'

/** The support planes of its nation a land unit could go aboard where it stands: those on its hex, on the ground or in the air over it, with a place left. */
export function planesToBoard(game: GameState, unit: Unit): Unit[] {
  if (!isLandUnit(unit)) return []
  return game.units.filter((plane) => plane.owner === unit.owner && plane.hex === unit.hex && seatsOf(plane) > cargoOf(plane).length)
}

/** The land units of its nation a support plane could pick up where it is: those on its hex, if it has a place left. */
export function unitsToPickUp(game: GameState, plane: Unit): Unit[] {
  if (seatsOf(plane) <= cargoOf(plane).length) return []
  return game.units.filter((unit) => unit.owner === plane.owner && unit.hex === plane.hex && unit.id !== plane.id && isLandUnit(unit))
}

/** Why a unit may not go aboard a plane, or '' if it may. */
export function boardBar(game: GameState, unitId: number, planeId: number): string {
  const unit = game.units.find((one) => one.id === unitId)
  const plane = game.units.find((one) => one.id === planeId)
  if (!unit || !plane || unit.owner !== plane.owner) return 'no such unit'
  if (seatsOf(plane) <= 0) return 'only a support plane carries units'
  if (!isLandUnit(unit)) return 'a support plane carries land units only'
  if (unit.hex !== plane.hex) return 'the plane must be where the unit is'
  if (cargoOf(plane).length >= seatsOf(plane)) return 'the plane is full'
  return ''
}

/** Put a unit aboard a plane, or null if it may not go. */
export function board(game: GameState, unitId: number, planeId: number): GameState | null {
  if (boardBar(game, unitId, planeId) !== '') return null
  const unit = game.units.find((one) => one.id === unitId)!
  const aboard: Unit = { ...unit, movesLeft: 0, fortified: false, dugIn: false, job: null }
  return {
    ...game,
    units: game.units.filter((one) => one.id !== unitId).map((one) => (one.id === planeId ? { ...one, cargo: [...cargoOf(one), aboard] } : one)),
  }
}

/** Why a unit aboard a plane may not get off where the plane is, or '' if it may. */
export function getOffBar(ground: Ground, game: GameState, planeId: number, unitId: number): string {
  const plane = game.units.find((one) => one.id === planeId)
  const unit = plane ? cargoOf(plane).find((one) => one.id === unitId) : undefined
  if (!plane || !unit) return 'no such unit aboard'
  const hex = plane.hex
  if (ownsCity(game, plane.owner, hex)) return ''
  const land = terrainDef(ground.map.terrain[hex])
  if (land.water) return 'not over water'
  if (!isAloft(plane)) return 'not here'
  if (holderOf(game, hex) >= 0) return 'not into a city of another nation'
  if (game.units.some((other) => other.hex === hex && other.owner !== plane.owner && !isAloft(other))) return 'units of another nation stand there'
  const mobility = mobilityOf(unit)
  if (mobility === null || mobility === 'sea' || mobility === 'coast' || land.moveCost[mobility] === null || land.moveCost[mobility] === undefined) {
    return 'it cannot stand on this land'
  }
  return ''
}

/** Set a unit down from a plane onto the hex the plane is over, or null if it may not get off there. It moves no more that turn. */
export function getOff(ground: Ground, game: GameState, planeId: number, unitId: number): GameState | null {
  if (getOffBar(ground, game, planeId, unitId) !== '') return null
  const plane = game.units.find((one) => one.id === planeId)!
  const unit = cargoOf(plane).find((one) => one.id === unitId)!
  const rest = cargoOf(plane).filter((one) => one.id !== unitId)
  const { cargo: _, ...empty } = plane
  const lighter: Unit = rest.length > 0 ? { ...plane, cargo: rest } : empty
  const down: Unit = { ...unit, hex: plane.hex, movesLeft: 0, fortified: false, dugIn: false, job: null }
  return { ...game, units: [...game.units.map((one) => (one.id === planeId ? lighter : one)), down] }
}
