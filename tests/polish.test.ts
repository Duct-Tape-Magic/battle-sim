import { describe, expect, it } from 'vitest'
import { groundOf } from '../src/engine/game/game.ts'
import { siteWorth, START_GAP, START_LAND, startSites } from '../src/engine/game/start.ts'
import { gridDistance } from '../src/engine/hex/grid.ts'
import { labelRegions } from '../src/engine/hex/regions.ts'
import { emptyDevelopment } from '../src/engine/map/development.ts'
import { generateMap, mapSettings } from '../src/engine/map/generator.ts'
import { terrainDef } from '../src/data/terrain.ts'
import { FIRST_CHAPTER, MANUAL } from '../src/ui/manual.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import { fightSound, moveSound, SOUNDS } from '../src/ui/sound.ts'

describe('starting places', () => {
  const worlds = ['lot-1', 'lot-2', 'lot-3', 'lot-4', 'lot-5', 'lot-6', 'lot-7', 'lot-8'].map((seed) => {
    const map = generateMap(mapSettings(seed, 'small'))
    return groundOf(map, emptyDevelopment(map))
  })

  it('are dealt by lot, so that the first nation does not always have the best land', () => {
    let best = 0
    let played = 0
    for (const ground of worlds) {
      const sites = startSites(ground, 4)
      if (sites.length < 4) continue
      played++
      // The same world deals the same places.
      expect(startSites(ground, 4)).toEqual(sites)
      for (const a of sites) for (const b of sites) if (a !== b) expect(gridDistance(ground.map, a, b)).toBeGreaterThanOrEqual(START_GAP)
      const worths = sites.map((hex) => siteWorth(ground, hex))
      if (worths[0] === Math.max(...worths)) best++
    }
    expect(played).toBeGreaterThanOrEqual(4)
    expect(best).toBeLessThan(played)
  })

  it('are drawn over all the land of the world: on land with room for a nation, and not always on one landmass', () => {
    let apart = 0
    for (const ground of worlds) {
      const sites = startSites(ground, 4)
      const n = ground.map.width * ground.map.height
      const { label, sizes } = labelRegions(n, ground.neighbors, (hex) => terrainDef(ground.map.terrain[hex]).moveCost.foot !== null)
      // A world with four places on its big landmasses uses no small one.
      if (sites.length === 4) for (const hex of sites) expect(sizes[label[hex]]).toBeGreaterThanOrEqual(START_LAND)
      if (new Set(sites.map((hex) => label[hex])).size > 1) apart++
    }
    // Nothing puts the nations on one landmass: in some of these worlds they start on two or more.
    expect(apart).toBeGreaterThan(0)
    expect(apart).toBeLessThan(worlds.length)
  })

  it('may leave the first nation alone on its landmass', () => {
    // A world in which the lot falls so: the player's nation has a landmass to itself, and needs ships to meet anybody.
    const map = generateMap(mapSettings('lot-38', 'small'))
    const ground = groundOf(map, emptyDevelopment(map))
    const sites = startSites(ground, 4)
    const { label } = labelRegions(map.width * map.height, ground.neighbors, (hex) => terrainDef(map.terrain[hex]).moveCost.foot !== null)
    expect(sites).toHaveLength(4)
    expect(sites.slice(1).every((hex) => label[hex] !== label[sites[0]])).toBe(true)
  })
})

describe('the manual', () => {
  it('has a chapter for every subject, each with something to say, and opens at the first turns', () => {
    expect(MANUAL.length).toBeGreaterThanOrEqual(15)
    expect(new Set(MANUAL.map((one) => one.key)).size).toBe(MANUAL.length)
    expect(FIRST_CHAPTER).toBe(MANUAL[0].key)
    for (const chapter of MANUAL) {
      expect(chapter.title).not.toBe('')
      expect(chapter.blocks.length).toBeGreaterThan(0)
      for (const block of chapter.blocks) {
        const lines = block.kind === 'text' ? [block.text] : block.kind === 'steps' ? block.steps : block.points
        expect(lines.length).toBeGreaterThan(0)
        for (const line of lines) expect(line.trim().length).toBeGreaterThan(10)
      }
    }
  })
})

describe('the sounds', () => {
  it('are short, and made of tones that can be played', () => {
    for (const [name, notes] of Object.entries(SOUNDS)) {
      expect(notes.length, name).toBeGreaterThan(0)
      for (const one of notes) {
        expect(one.pitch).toBeGreaterThan(20)
        expect(one.lasts).toBeGreaterThan(0)
        expect(one.at + one.lasts).toBeLessThanOrEqual(1.5)
        expect(one.loud).toBeGreaterThan(0)
        expect(one.loud).toBeLessThanOrEqual(1)
        if (one.to !== undefined) expect(one.to).toBeGreaterThan(20)
      }
    }
  })

  it('of a move go by how the unit travels', () => {
    expect(moveSound(null)).toBe('march')
    expect(moveSound(weaponByKey('spear'))).toBe('march')
    expect(moveSound(weaponByKey('lance'))).toBe('ride')
    expect(moveSound(weaponByKey('chariot'))).toBe('roll')
    expect(moveSound(weaponByKey('tank'))).toBe('roll')
    expect(moveSound(weaponByKey('frigate'))).toBe('sail')
    expect(moveSound(weaponByKey('bomber'))).toBe('fly')
  })

  it('of a fight go by the weapon that attacks', () => {
    for (const key of ['club', 'bow', 'sword', 'lance', 'chariot', 'galley']) expect(fightSound(weaponByKey(key)), key).toBe('blades')
    for (const key of ['musket', 'rifle', 'sabre-and-pistol', 'armored-car', 'assault-rifle']) expect(fightSound(weaponByKey(key)), key).toBe('shot')
    for (const key of ['catapult', 'cannon', 'howitzer', 'tank', 'frigate', 'battleship']) expect(fightSound(weaponByKey(key)), key).toBe('cannon')
    for (const key of ['biplane', 'jet-bomber']) expect(fightSound(weaponByKey(key)), key).toBe('strafe')
  })
})
