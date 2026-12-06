import { describe, expect, it } from 'vitest'
import { carriesNoWeapon, Soldier, SOLDIERS, soldierDef, UNTRAINED_CUT } from '../src/data/soldiers.ts'
import { discoveryDef, startingDiscoveries } from '../src/data/discoveries.ts'
import { WEAPON_KINDS, weaponByKey, WEAPONS } from '../src/data/weapons.ts'
import { UNARMED, unitNumbers } from '../src/engine/units/numbers.ts'
import { rgb } from '../src/render/palette.ts'
import { HEX_H, HEX_W, inHex } from '../src/render/pixelHex.ts'
import { BADGE_BOX, paintSoldier, paintUnit, UNIT_H, UNIT_W, weaponsWithoutArt } from '../src/render/unitArt.ts'

const TILE = 0xc0392b

/** How many pixels of its box a hexagon covers, and how many of those are its edge. */
let HEX_AREA = 0
let HEX_EDGE = 0
for (let y = 0; y < HEX_H; y++) {
  for (let x = 0; x < HEX_W; x++) {
    if (!inHex(x, y)) continue
    HEX_AREA++
    if (!inHex(x - 1, y) || !inHex(x + 1, y) || !inHex(x, y - 1) || !inHex(x, y + 1)) HEX_EDGE++
  }
}

function differingPixels(a: Uint32Array, b: Uint32Array): number {
  let count = 0
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) count++
  return count
}

describe('the soldier and weapon tables', () => {
  it('hold the thirteen soldier types and 43 weapons, clubs to stealth bombers', () => {
    expect(SOLDIERS).toHaveLength(13)
    expect(WEAPONS).toHaveLength(43)
    const perKind = WEAPON_KINDS.map((kind) => WEAPONS.filter((weapon) => weapon.kind === kind).length)
    expect(perKind).toEqual([10, 3, 7, 4, 9, 10])
    // 24 of them fight on land, and nine are ships.
    expect(WEAPONS.filter((weapon) => weapon.travel !== 'sea' && weapon.travel !== 'air')).toHaveLength(24)
    expect(WEAPONS.filter((weapon) => weapon.travel === 'sea').map((weapon) => weapon.key)).toEqual([
      'galley',
      'sailing-ship',
      'frigate',
      'transport',
      'ironclad',
      'destroyer',
      'battleship',
      'submarine',
      'aircraft-carrier',
    ])
  })

  it('number every row by its place and give every weapon its own key', () => {
    SOLDIERS.forEach((soldier, index) => expect(soldier.id).toBe(index))
    WEAPONS.forEach((weapon, index) => expect(weapon.id).toBe(index))
    expect(new Set(WEAPONS.map((weapon) => weapon.key)).size).toBe(WEAPONS.length)
    expect(new Set(SOLDIERS.map((soldier) => soldier.key)).size).toBe(SOLDIERS.length)
  })

  it('give every weapon a discovery, a cost and a picture of its own, and no dates', () => {
    for (const weapon of WEAPONS) {
      expect(weapon).not.toHaveProperty('year')
      if (weapon.discovery !== null) expect(() => discoveryDef(weapon.discovery as string), weapon.key).not.toThrow()
      expect(weapon.cost, weapon.key).toBeGreaterThan(0)
    }
    expect(new Set(WEAPONS.map((weapon) => weapon.art)).size).toBe(WEAPONS.length)
  })

  it('give every soldier type a cost, and a discovery that exists', () => {
    for (const soldier of SOLDIERS) {
      expect(soldier.cost, soldier.key).toBeGreaterThan(0)
      if (soldier.discovery !== null) expect(() => discoveryDef(soldier.discovery as string), soldier.key).not.toThrow()
    }
    // Militia and Settlers can be raised from the first turn.
    expect(soldierDef(Soldier.Militia).discovery).toBeNull()
    expect(soldierDef(Soldier.Settlers).discovery).toBeNull()
  })

  it('start the game with clubs, and nothing discovered', () => {
    expect(startingDiscoveries()).toEqual([])
    expect(WEAPONS.filter((weapon) => weapon.discovery === null).map((weapon) => weapon.key)).toEqual(['club'])
  })

  it('give land weapons and ships no supply, engine-driven vehicles a count of turns, and aircraft a count of attacks', () => {
    for (const weapon of WEAPONS) {
      if (weapon.kind === 'aircraft') expect(weapon.supply.kind).toBe('attacks')
      else if (weapon.kind === 'vehicle' && weapon.key !== 'chariot') expect(weapon.supply.kind).toBe('home')
      else expect(weapon.supply.kind).toBe('none')
    }
    expect(weaponByKey('aircraft-carrier').defense).toBe(30)
  })

  it('train every kind of weapon to at least one soldier type', () => {
    for (const kind of WEAPON_KINDS) {
      expect(SOLDIERS.some((soldier) => soldier.trainedOn.includes(kind))).toBe(true)
    }
  })
})

describe('the three numbers of a unit', () => {
  const musket = weaponByKey('musket')

  it('are the weapon\'s own for the baseline soldier', () => {
    expect(unitNumbers(Soldier.Infantry, musket)).toEqual({ attack: 6, defense: 4, movement: 2, trained: true })
  })

  it('shift with the soldier type', () => {
    expect(unitNumbers(Soldier.Assault, musket)).toMatchObject({ attack: 9, defense: 4, movement: 2 })
    expect(unitNumbers(Soldier.Guards, musket)).toMatchObject({ attack: 6, defense: 6, movement: 2 })
    expect(unitNumbers(Soldier.Scouts, musket)).toMatchObject({ attack: 6, defense: 4, movement: 3 })
    expect(unitNumbers(Soldier.Militia, musket)).toMatchObject({ attack: 4.5, defense: 3, movement: 2 })
  })

  it('are cut for soldiers using a weapon they are not trained on, but never in Movement', () => {
    expect(unitNumbers(Soldier.Gunners, musket)).toEqual({ attack: 3, defense: 2, movement: 2, trained: false })
    const tank = weaponByKey('tank')
    const crewed = unitNumbers(Soldier.Cavalry, tank)
    const misused = unitNumbers(Soldier.Assault, tank)
    expect(crewed).toMatchObject({ attack: 36, defense: 16, movement: 4, trained: true })
    // 90% off for a machine, and then the Assault troops' own +50% Attack.
    expect(misused.attack).toBeCloseTo(36 * 0.1 * 1.5)
    expect(misused.defense).toBeCloseTo(16 * 0.1)
    expect(misused.movement).toBe(4)
    expect(UNTRAINED_CUT.aircraft).toBe(90)
  })

  it('give a foot bonus only on foot', () => {
    expect(unitNumbers(Soldier.Scouts, weaponByKey('sabre-and-pistol')).movement).toBe(4)
    expect(unitNumbers(Soldier.Scouts, weaponByKey('frigate')).movement).toBe(6)
  })

  it('leave unarmed soldiers at Attack 0, Defense 1, Movement 2', () => {
    expect(unitNumbers(Soldier.Settlers, null)).toBe(UNARMED)
    expect(soldierDef(Soldier.Settlers).trainedOn).toHaveLength(0)
  })
})

describe('unit pictures', () => {
  it('exist for every weapon', () => {
    expect(weaponsWithoutArt()).toEqual([])
  })

  it('are hexagons the size and shape of a hex of the map', () => {
    expect(UNIT_W).toBe(HEX_W)
    expect(UNIT_H).toBe(HEX_H)
    for (const picture of [
      paintSoldier(Soldier.Settlers, 0, TILE),
      paintUnit(Soldier.Infantry, weaponByKey('musket'), TILE),
      paintUnit(Soldier.Sailors, weaponByKey('battleship'), TILE),
      paintUnit(Soldier.Aircrew, weaponByKey('heavy-bomber'), TILE),
    ]) {
      for (let y = 0; y < UNIT_H; y++) {
        for (let x = 0; x < UNIT_W; x++) {
          // Solid inside the hexagon, clear outside it.
          expect(picture.pixels[y * UNIT_W + x] >>> 24, `${x},${y}`).toBe(inHex(x, y) ? 0xff : 0)
        }
      }
    }
  })

  it('paint all 374 pairings, each on its nation\'s color with something on it', () => {
    const face = rgb(TILE)
    for (const soldier of SOLDIERS) {
      for (const weapon of WEAPONS) {
        const picture = paintUnit(soldier.id, weapon, TILE)
        expect(picture.pixels).toHaveLength(UNIT_W * UNIT_H)
        let tile = 0
        let clear = 0
        for (const pixel of picture.pixels) {
          if (pixel === face) tile++
          else if (pixel === 0) clear++
        }
        // Something is drawn, and the nation's color still shows around it.
        expect(HEX_AREA - tile).toBeGreaterThan(HEX_EDGE + 40)
        expect(tile).toBeGreaterThan(200)
        expect(clear).toBe(UNIT_W * UNIT_H - HEX_AREA)
      }
    }
  })

  it('draw every weapon differently', () => {
    const crewOf = { hand: Soldier.Infantry, horse: Soldier.Cavalry, artillery: Soldier.Gunners, vehicle: Soldier.Cavalry, ship: Soldier.Sailors, aircraft: Soldier.Aircrew }
    const seen = new Map<string, string>()
    for (const weapon of WEAPONS) {
      const picture = paintUnit(crewOf[weapon.kind], weapon, TILE)
      const print = Array.from(picture.pixels).join(',')
      expect(seen.get(print), `${weapon.key} looks like ${seen.get(print)}`).toBeUndefined()
      seen.set(print, weapon.key)
    }
  })

  it('show which soldiers hold a weapon', () => {
    for (const key of ['musket', 'sabre-and-pistol', 'cannon', 'tank', 'frigate', 'jet-fighter']) {
      const weapon = weaponByKey(key)
      const seen = new Set<string>()
      const armed = SOLDIERS.filter((soldier) => !carriesNoWeapon(soldier.id))
      for (const soldier of armed) seen.add(Array.from(paintUnit(soldier.id, weapon, TILE).pixels).join(','))
      expect(seen.size, key).toBe(armed.length)
    }
  })

  it('keep the crew of a machine to a badge in the corner', () => {
    const tank = weaponByKey('tank')
    const a = paintUnit(Soldier.Cavalry, tank, TILE)
    const b = paintUnit(Soldier.Sailors, tank, TILE)
    for (let y = 0; y < UNIT_H; y++) {
      for (let x = 0; x < UNIT_W; x++) {
        // One pixel of outline may stand outside the badge itself.
        const inBadge =
          x >= BADGE_BOX.x - 1 &&
          x <= BADGE_BOX.x + BADGE_BOX.width &&
          y >= BADGE_BOX.y - 1 &&
          y <= BADGE_BOX.y + BADGE_BOX.height
        if (!inBadge) expect(a.pixels[y * UNIT_W + x], `${x},${y}`).toBe(b.pixels[y * UNIT_W + x])
      }
    }
    expect(differingPixels(a.pixels, b.pixels)).toBeGreaterThan(0)
  })

  it('dress soldiers by the age of their weapon', () => {
    expect(weaponByKey('club').age).toBe(0)
    expect(weaponByKey('musket').age).toBe(1)
    expect(weaponByKey('machine-gun').age).toBe(2)
    expect(weaponByKey('assault-rifle').age).toBe(3)
    const pictures = ([0, 1, 2, 3] as const).map((era) => paintSoldier(Soldier.Infantry, era, TILE))
    for (let era = 1; era < pictures.length; era++) {
      expect(differingPixels(pictures[era - 1].pixels, pictures[era].pixels), `era ${era}`).toBeGreaterThan(0)
    }
  })

  it('take the hexagon\'s color from the nation and nothing else', () => {
    const musket = weaponByKey('musket')
    const red = paintUnit(Soldier.Infantry, musket, 0xc0392b)
    const blue = paintUnit(Soldier.Infantry, musket, 0x2e6fd6)
    // In the top point of the hexagon, clear of the figure.
    const point = 4 * UNIT_W + UNIT_W / 2
    expect(red.pixels[point]).toBe(rgb(0xc0392b))
    expect(blue.pixels[point]).toBe(rgb(0x2e6fd6))
    // The figure in the middle is the same on both.
    const middle = (UNIT_H / 2) * UNIT_W + UNIT_W / 2 - 1
    expect(red.pixels[middle]).not.toBe(rgb(0xc0392b))
    expect(red.pixels[middle]).toBe(blue.pixels[middle])
  })

  it('paint the same picture every time', () => {
    const weapon = weaponByKey('battleship')
    expect(paintUnit(Soldier.Sailors, weapon, TILE).pixels).toEqual(paintUnit(Soldier.Sailors, weapon, TILE).pixels)
  })
})
