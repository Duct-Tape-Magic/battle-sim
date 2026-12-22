import { describe, expect, it } from 'vitest'
import { carries, carriesNoWeapon, crewFor, FIGHTERS_FOUR, isSoldier, Soldier, SOLDIERS, soldierDef } from '../src/data/soldiers.ts'
import { discoveryDef, startingDiscoveries } from '../src/data/discoveries.ts'
import { attacksOf, GONE_WEAPON, WEAPON_KINDS, weaponByKey, WEAPONS } from '../src/data/weapons.ts'
import { unitCost } from '../src/engine/city/build.ts'
import { UNARMED, unitNumbers } from '../src/engine/units/numbers.ts'
import { rgb } from '../src/render/palette.ts'
import { HEX_H, HEX_W, inHex } from '../src/render/pixelHex.ts'
import { BADGE_BOX, COUNTER, inCounter, paintSoldier, paintUnit, UNIT_H, UNIT_W, weaponsWithoutArt } from '../src/render/unitArt.ts'

const TILE = 0xc0392b

/** How many pixels of its box a unit's counter covers, and how many of those are its edge. */
let HEX_AREA = 0
let HEX_EDGE = 0
for (let y = 0; y < HEX_H; y++) {
  for (let x = 0; x < HEX_W; x++) {
    if (!inCounter(x, y)) continue
    HEX_AREA++
    if (!inCounter(x - 1, y) || !inCounter(x + 1, y) || !inCounter(x, y - 1) || !inCounter(x, y + 1)) HEX_EDGE++
  }
}

function differingPixels(a: Uint32Array, b: Uint32Array): number {
  let count = 0
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) count++
  return count
}

describe('the soldier and weapon tables', () => {
  it('hold the four fighting types, Militia, three that carry no weapon, and 41 weapons, clubs to the attack helicopter', () => {
    expect(SOLDIERS).toHaveLength(8)
    expect(FIGHTERS_FOUR.map((type) => soldierDef(type).name)).toEqual(['Defenders', 'Attackers', 'Rangers', 'Operators'])
    expect(WEAPONS).toHaveLength(41)
    const perKind = WEAPON_KINDS.map((kind) => WEAPONS.filter((weapon) => weapon.kind === kind).length)
    expect(perKind).toEqual([10, 3, 8, 4, 9, 7])
    // 25 of them fight on land, nine are ships and seven are aircraft, counting those no longer made.
    expect(WEAPONS.filter((weapon) => weapon.travel !== 'sea' && weapon.travel !== 'air')).toHaveLength(25)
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

  it('have Militia: men for 3 Production who add nothing to their weapon, carry what Defenders carry, and cannot be trained', () => {
    const militia = soldierDef(Soldier.Militia)
    expect(militia).toMatchObject({ name: 'Militia', cost: 3, attackPercent: 0, defensePercent: 0, movement: 0, discovery: null })
    expect(militia.carries).toEqual(soldierDef(Soldier.Defender).carries)
    expect(FIGHTERS_FOUR.some((type) => type === Soldier.Militia)).toBe(false)
    expect(carriesNoWeapon(Soldier.Militia)).toBe(false)
    // The numbers of a unit of Militia are its weapon's, on foot, on a horse and at a gun.
    for (const key of ['club', 'spear', 'pike', 'musket', 'rifle', 'lance', 'cannon']) {
      const weapon = weaponByKey(key)
      expect(unitNumbers(Soldier.Militia, weapon)).toEqual({ attack: weapon.attack, defense: weapon.defense, movement: weapon.movement })
    }
    // Men and weapon: 8 with a club (which costs 5: decision 191) and 19 with a spear, where Defenders cost 25 and 36.
    expect(weaponByKey('club').cost).toBe(5)
    expect(unitCost(Soldier.Militia, weaponByKey('club').id)).toBe(8)
    expect(unitCost(Soldier.Militia, weaponByKey('spear').id)).toBe(19)
    expect(unitCost(Soldier.Defender, weaponByKey('club').id)).toBe(25)
    expect(unitCost(Soldier.Defender, weaponByKey('spear').id)).toBe(36)
    // Militia with a spear defend as Defenders with a club do, and less well than Defenders with a spear.
    expect(unitNumbers(Soldier.Militia, weaponByKey('spear')).defense).toBe(unitNumbers(Soldier.Defender, weaponByKey('club')).defense)
    expect(unitNumbers(Soldier.Militia, weaponByKey('spear')).defense).toBeLessThan(unitNumbers(Soldier.Defender, weaponByKey('spear')).defense)
  })

  it('number every row by its place and give every weapon its own key', () => {
    // Soldier types keep the numbers written into saved games: 6 was the Envoy, which is gone, and is never used again.
    expect(SOLDIERS.map((soldier) => soldier.id)).toEqual([0, 1, 2, 3, 4, 5, 7, 8])
    for (const soldier of SOLDIERS) expect(soldierDef(soldier.id)).toBe(soldier)
    expect(isSoldier(6)).toBe(false)
    WEAPONS.forEach((weapon, index) => expect(weapon.id).toBe(index))
    expect(new Set(WEAPONS.map((weapon) => weapon.key)).size).toBe(WEAPONS.length)
    expect(new Set(SOLDIERS.map((soldier) => soldier.key)).size).toBe(SOLDIERS.length)
  })

  it('give every weapon a discovery, a cost and a picture of its own, and no dates', () => {
    for (const weapon of WEAPONS) {
      expect(weapon).not.toHaveProperty('year')
      if (weapon.discovery !== null && weapon.discovery !== GONE_WEAPON) expect(() => discoveryDef(weapon.discovery as string), weapon.key).not.toThrow()
      expect(weapon.cost, weapon.key).toBeGreaterThan(0)
    }
    expect(new Set(WEAPONS.map((weapon) => weapon.art)).size).toBe(WEAPONS.length)
  })

  it('give every soldier type a cost, and a discovery that exists', () => {
    for (const soldier of SOLDIERS) {
      expect(soldier.cost, soldier.key).toBeGreaterThan(0)
      if (soldier.discovery !== null) expect(() => discoveryDef(soldier.discovery as string), soldier.key).not.toThrow()
    }
    // The four fighting types and Settlers can be raised from the first turn. Rangers cost three times the others.
    for (const type of FIGHTERS_FOUR) {
      expect(soldierDef(type).discovery).toBeNull()
      expect(soldierDef(type).cost).toBe(type === Soldier.Ranger ? 60 : 20)
    }
    expect(soldierDef(Soldier.Settlers).discovery).toBeNull()
  })

  it('start the game with clubs, and nothing discovered', () => {
    expect(startingDiscoveries()).toEqual([])
    expect(WEAPONS.filter((weapon) => weapon.discovery === null).map((weapon) => weapon.key)).toEqual(['club'])
  })

  it('give no weapon a count of turns from home: engine-driven vehicles count their attacks', () => {
    for (const weapon of WEAPONS) {
      expect(weapon.supply.kind).toBe('none')
      if (weapon.kind !== 'aircraft') expect(attacksOf(weapon) > 0).toBe(weapon.kind === 'vehicle' && weapon.key !== 'chariot')
    }
    expect(weaponByKey('aircraft-carrier').defense).toBe(230)
  })

  it('give a fighting ship about half its Attack in Defense (decision 200)', () => {
    const ships = ['frigate', 'destroyer', 'battleship'].map((key) => weaponByKey(key))
    expect(ships.map((ship) => [ship.attack, ship.defense, ship.cost])).toEqual([[32, 16, 120], [38, 19, 360], [93, 47, 360]])
    // The frigate is the ship that carries an army now: 4 land units.
    expect(weaponByKey('frigate')).toMatchObject({ carries: 4 })
  })

  it('give machines to Operators and to nobody else, and everything else to the other three alike', () => {
    for (const kind of WEAPON_KINDS) {
      const machine = kind === 'vehicle' || kind === 'ship' || kind === 'aircraft'
      expect(carries(Soldier.Operator, kind), kind).toBe(machine)
      for (const type of [Soldier.Defender, Soldier.Attacker, Soldier.Ranger]) expect(carries(type, kind), kind).toBe(!machine)
      expect(carries(crewFor(kind), kind), kind).toBe(true)
    }
    expect(crewFor('ship')).toBe(Soldier.Operator)
    expect(crewFor('hand')).toBe(Soldier.Attacker)
    // Those who carry no weapon carry none of any kind.
    for (const kind of WEAPON_KINDS) expect(carries(Soldier.Settlers, kind)).toBe(false)
  })
})

describe('the three numbers of a unit', () => {
  const rifle = weaponByKey('rifle')

  it('have the Tank defend at 24 for 110, the Modern tank defend at 36 and the Bomber attack at 33', () => {
    // (30, 50 and 45 from 12 December 2026 until the late weapons were pulled down on 21 December.)
    expect([weaponByKey('tank').defense, weaponByKey('modern-tank').defense]).toEqual([24, 36])
    expect([weaponByKey('armored-car').cost, weaponByKey('tank').cost, weaponByKey('modern-tank').cost]).toEqual([100, 110, 200])
    expect([weaponByKey('fighter').attack, weaponByKey('bomber').attack, weaponByKey('jet-bomber').attack]).toEqual([40, 33, 69])
  })

  it('are the weapon\'s own for Operators, who have no bonus', () => {
    expect(unitNumbers(Soldier.Operator, weaponByKey('tank'))).toEqual({ attack: 70, defense: 24, movement: 4 })
  })

  it('shift with the soldier type: Defense +50% for Defenders, Attack +50% for Attackers, 1 more Movement for Rangers', () => {
    // The rifle is Attack 21, Defense 17, Movement 2.
    expect(unitNumbers(Soldier.Attacker, rifle)).toEqual({ attack: 31.5, defense: 17, movement: 2 })
    expect(unitNumbers(Soldier.Defender, rifle)).toEqual({ attack: 21, defense: 25.5, movement: 2 })
    expect(unitNumbers(Soldier.Ranger, rifle)).toEqual({ attack: 21, defense: 17, movement: 3 })
  })

  it('give Rangers their Movement whatever they carry', () => {
    const sabre = weaponByKey('sabre-and-pistol')
    expect(unitNumbers(Soldier.Ranger, sabre).movement).toBe(sabre.movement + 1)
    const cannon = weaponByKey('cannon')
    expect(unitNumbers(Soldier.Ranger, cannon).movement).toBe(cannon.movement + 1)
  })

  it('leave unarmed soldiers at Attack 0, Defense 1, Movement 2', () => {
    expect(unitNumbers(Soldier.Settlers, null)).toBe(UNARMED)
    expect(soldierDef(Soldier.Settlers).carries).toHaveLength(0)
  })
})

describe('unit pictures', () => {
  it('exist for every weapon', () => {
    expect(weaponsWithoutArt()).toEqual([])
  })

  it('are counters in the middle of a picture the size of a hex of the map', () => {
    expect(UNIT_W).toBe(HEX_W)
    expect(UNIT_H).toBe(HEX_H)
    for (const picture of [
      paintSoldier(Soldier.Settlers, 0, TILE),
      paintUnit(Soldier.Attacker, weaponByKey('musket'), TILE),
      paintUnit(Soldier.Operator, weaponByKey('battleship'), TILE),
      paintUnit(Soldier.Operator, weaponByKey('bomber'), TILE),
    ]) {
      for (let y = 0; y < UNIT_H; y++) {
        for (let x = 0; x < UNIT_W; x++) {
          // Solid inside the counter, clear outside it: the edge of the hex shows the land.
          expect(picture.pixels[y * UNIT_W + x] >>> 24, `${x},${y}`).toBe(inCounter(x, y) ? 0xff : 0)
          if (inCounter(x, y)) expect(inHex(x, y)).toBe(true)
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
        expect(tile).toBeGreaterThan(60)
        expect(clear).toBe(UNIT_W * UNIT_H - HEX_AREA)
      }
    }
  })

  it('draw every weapon differently', () => {
    const seen = new Map<string, string>()
    for (const weapon of WEAPONS) {
      const picture = paintUnit(crewFor(weapon.kind), weapon, TILE)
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
    const a = paintUnit(Soldier.Operator, tank, TILE)
    const b = paintUnit(Soldier.Ranger, tank, TILE)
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
    // The user's numbers of 14 December 2026: the assault rifle attacks at 50 and moves 3; the machine gun is a nest.
    // Late guards, 21 December 2026: the rifle defends at 18 (it was 14), the nest at 40 (20) and the assault rifle at 70 (20).
    // Then, the same day, every weapon from rifling and steel on was pulled down toward the early ones: what its Attack and
    // its Defense had above 13 by one curve, so that the modern tank attacks at 87 and not 165.
    expect(weaponByKey('rifle')).toMatchObject({ attack: 21, defense: 17 })
    expect(weaponByKey('assault-rifle')).toMatchObject({ attack: 36, defense: 46, movement: 3 })
    expect(weaponByKey('machine-gun')).toMatchObject({ name: 'Machine gun nest', attack: 8, defense: 30, movement: 1 })
    // The howitzer, the same day: a cheap weapon to attack with that moves 2. It moved 1 and cost 140.
    expect(weaponByKey('howitzer')).toMatchObject({ attack: 36, defense: 4, movement: 2, cost: 50 })
    expect([weaponByKey('armored-car').attack, weaponByKey('tank').attack, weaponByKey('modern-tank').attack, weaponByKey('field-gun').attack]).toEqual([45, 70, 87, 31])
    // The weapons before them are as they were.
    expect([weaponByKey('musket').defense, weaponByKey('sabre-and-pistol').attack, weaponByKey('cannon').attack]).toEqual([13, 20, 24])
    const pictures = ([0, 1, 2, 3] as const).map((era) => paintSoldier(Soldier.Attacker, era, TILE))
    for (let era = 1; era < pictures.length; era++) {
      expect(differingPixels(pictures[era - 1].pixels, pictures[era].pixels), `era ${era}`).toBeGreaterThan(0)
    }
  })

  it('take the counter\'s color from the nation and nothing else', () => {
    const musket = weaponByKey('musket')
    const red = paintUnit(Soldier.Attacker, musket, 0xc0392b)
    const blue = paintUnit(Soldier.Attacker, musket, 0x2e6fd6)
    // On the counter's straight side, inside its lit edge and clear of the figure.
    const point = (COUNTER.top + 6) * UNIT_W + COUNTER.left + 1
    expect(red.pixels[point]).toBe(rgb(0xc0392b))
    expect(blue.pixels[point]).toBe(rgb(0x2e6fd6))
    // The figure in the middle is the same on both.
    const middle = (UNIT_H / 2) * UNIT_W + UNIT_W / 2 - 1
    expect(red.pixels[middle]).not.toBe(rgb(0xc0392b))
    expect(red.pixels[middle]).toBe(blue.pixels[middle])
  })

  it('paint the same picture every time', () => {
    const weapon = weaponByKey('battleship')
    expect(paintUnit(Soldier.Operator, weapon, TILE).pixels).toEqual(paintUnit(Soldier.Operator, weapon, TILE).pixels)
  })
})
