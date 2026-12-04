/** A small world, units and games for the tests of moving and fighting. */

import { Soldier } from '../src/data/soldiers.ts'
import type { SoldierId } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { groundOf } from '../src/engine/game/game.ts'
import type { GameState, Ground } from '../src/engine/game/game.ts'
import { emptyDevelopment } from '../src/engine/map/development.ts'
import type { GameMap } from '../src/engine/map/types.ts'
import { numbersOf } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'

export const SIZE = 9
export const at = (col: number, row: number): number => row * SIZE + col
export const MIDDLE = at(4, 4)

/** A small flat world of grassland with nothing built on it. `change` can reshape it. */
export function field(change?: (map: { terrain: Uint8Array; rivers: Uint8Array }) => void): Ground {
  const n = SIZE * SIZE
  const map: GameMap = {
    width: SIZE,
    height: SIZE,
    wrap: false,
    seed: 'test',
    terrain: new Uint8Array(n).fill(Terrain.Grassland),
    rivers: new Uint8Array(n),
    elevation: new Float32Array(n),
    temperature: new Float32Array(n),
    moisture: new Float32Array(n),
  }
  change?.(map)
  return groundOf(map, emptyDevelopment(map))
}

/** A unit with all its Movement, not dug in. */
export function unit(
  id: number,
  owner: number,
  hex: number,
  soldier: SoldierId = Soldier.Infantry,
  weapon = 'musket',
): Unit {
  const made: Unit = { id, owner, hex, soldier, weapon: weaponByKey(weapon).id, movesLeft: 0, dugIn: false, away: 0 }
  return { ...made, movesLeft: numbersOf(made).movement }
}

/** A game on the small world in which both sides know all the land. */
export function game(...units: Unit[]): GameState {
  const known = new Uint8Array(SIZE * SIZE).fill(1)
  return {
    nations: [
      { name: 'A', color: 0x2e6fd6 },
      { name: 'B', color: 0xc0392b },
    ],
    player: 0,
    units,
    turn: 0,
    rng: seedFromString('test'),
    explored: [known, known],
    home: [-1, -1],
    wrecks: [],
  }
}

/** The neighbor of a hex in a direction. */
export function toward(ground: Ground, hex: number, direction: number): number {
  return ground.neighbors[hex * 6 + direction]
}
