import { describe, expect, it } from 'vitest'
import { costOfDiscovery, DISCOVERY_COST } from '../src/data/discoveries.ts'
import { FARM_FOOD, TERRAIN_YIELD } from '../src/data/land.ts'
import { Terrain } from '../src/data/terrain.ts'
import { NO_TUNING, TUNING, tunedNumber } from '../src/data/tuning.ts'
import { weaponByKey } from '../src/data/weapons.ts'

describe('the tuning of the game', () => {
  it('changes nothing unless a tool names one', () => {
    expect(TUNING).toEqual(NO_TUNING)
    expect(weaponByKey('musket')).toMatchObject({ attack: 5, defense: 13 })
    expect(FARM_FOOD[Terrain.Grassland]).toBe(2)
    expect(TERRAIN_YIELD[Terrain.Grassland].food).toBe(2)
    expect(costOfDiscovery(9)).toBe(Math.round(DISCOVERY_COST * 100))
  })

  it('keeps a weapon a whole number, and never brings one to nothing', () => {
    expect(tunedNumber(6, 1.3)).toBe(8)
    expect(tunedNumber(1, 0.4)).toBe(1)
    expect(tunedNumber(0, 2)).toBe(0)
  })
})
