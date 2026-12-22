import { describe, expect, it } from 'vitest'
import { discoveryDef, priceOfDiscovery } from '../src/data/discoveries.ts'
import { Soldier } from '../src/data/soldiers.ts'
import { DUG_IN_PERCENT, ENTRENCHED_PERCENT } from '../src/data/terrain.ts'
import { ANTI_AIRCRAFT_PERCENT, FLAK, isFlak, weaponByKey } from '../src/data/weapons.ts'
import { groundAfter } from '../src/engine/game/game.ts'
import type { GameState } from '../src/engine/game/game.ts'
import { loadGame, saveGame } from '../src/engine/game/save.ts'
import { bestFlak, bringsOf, openDiscoveries } from '../src/engine/science/science.ts'
import { isEntrenched, oddsBetween } from '../src/engine/units/battle.ts'
import { fliesAway, strikesAir } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { at, field, game, town, unit } from './field.ts'

const CITY = at(4, 4)
const OPEN = at(6, 4)
const ground = groundAfter(field(), { kind: 'city', hex: CITY, name: 'City' })

/** The second nation holds the city. `more` is what it knows besides what a test nation knows. */
function world(units: Unit[], ...more: string[]): GameState {
  const state = { ...game(...units), cities: [[], [CITY]], towns: [town(CITY)] }
  return { ...state, science: state.science.map((one, nation) => (nation === 1 ? { ...one, known: [...one.known, ...more] } : one)) }
}

const dugIn = (one: Unit): Unit => ({ ...one, fortified: true, dugIn: true })

describe('the long road to the jets', () => {
  it('ends at the jet engine, which needs the Modern tank and Heavy aircraft and brings the Modern bomber', () => {
    expect(discoveryDef('entrenchment').needs).toEqual(['combined-arms', 'high-explosives'])
    expect(discoveryDef('jet-engine').needs).toEqual(['heavy-aircraft', 'combined-arms'])
    expect(['entrenchment', 'jet-engine'].map(priceOfDiscovery)).toEqual([6000, 20000])
    expect(weaponByKey('modern-tank').discovery).toBe('combined-arms')
    expect(weaponByKey('jet-bomber').discovery).toBe('jet-engine')
    // A nation cannot work toward it without both.
    const state = world([])
    const some = { ...state, science: state.science.map((one) => ({ ...one, known: ['combined-arms', 'electronics'] })) }
    expect(openDiscoveries(some, 0).map((one) => one.key)).not.toContain('jet-engine')
    const all = { ...state, science: state.science.map((one) => ({ ...one, known: ['combined-arms', 'heavy-aircraft'] })) }
    expect(openDiscoveries(all, 0).map((one) => one.key)).toContain('jet-engine')
  })

  it('brings a saved game from when there were Rocketry, Heavy jets, All-metal aircraft and fighters up to date', () => {
    const state = world([])
    const launcher = { ...unit(0, 0, OPEN), weapon: weaponByKey('rocket-launcher').id }
    const fighter = unit(1, 0, OPEN, Soldier.Operator, 'fighter')
    const jet = unit(2, 1, CITY, Soldier.Operator, 'jet-fighter')
    const old = {
      ...state,
      units: [launcher, fighter, jet],
      science: [
        { ...state.science[0], known: [...state.science[0].known, 'flight', 'radio', 'metal-aircraft', 'rocketry', 'jet-engine', 'heavy-jets'] },
        { ...state.science[1], researching: 'rocketry' },
      ],
    }
    const back = loadGame(JSON.parse(JSON.stringify(saveGame(old, 'test', 'small'))))!
    // All-metal aircraft is Heavy aircraft, and The helicopter comes with it; Rocketry and Heavy jets are gone.
    expect(back.science[0].known).toEqual([...state.science[0].known, 'flight', 'radio', 'heavy-aircraft', 'jet-engine', 'helicopter'])
    // Each fighter is an attack helicopter.
    expect(back.units.slice(1).map((one) => one.weapon)).toEqual([weaponByKey('attack-helicopter').id, weaponByKey('attack-helicopter').id])
    // One that was working toward Rocketry without what it needs now chooses again.
    expect(back.science[1].researching).toBeNull()
    // The rocket launcher is no longer made: one in a save is a howitzer.
    expect(back.units[0].weapon).toBe(weaponByKey('howitzer').id)
  })
})

describe('entrenchment', () => {
  it('makes a unit fortified outside a city defend at +150%, and one in a city only at +50%', () => {
    expect([DUG_IN_PERCENT, ENTRENCHED_PERCENT]).toEqual([50, 150])
    const attacker = unit(0, 0, at(5, 4))
    const afield = dugIn(unit(1, 1, OPEN, Soldier.Defender))
    const inside = dugIn(unit(2, 1, CITY, Soldier.Defender))
    // Without the discovery a fortified unit is fortified, wherever it is.
    const plain = world([attacker, afield, inside])
    expect(oddsBetween(ground, attacker, afield, plain).bonuses).toContainEqual({ label: 'Fortified', percent: 50 })
    expect(isEntrenched(ground.development, afield, plain)).toBe(false)
    // With it, the one in the open is entrenched and the one in the city is not.
    const knowing = world([attacker, afield, inside], 'entrenchment')
    const open = oddsBetween(ground, attacker, afield, knowing)
    expect(open.bonuses).toContainEqual({ label: 'Entrenched', percent: 150 })
    expect(open.bonuses.map((bonus) => bonus.label)).not.toContain('Fortified')
    expect(open.defense).toBe((oddsBetween(ground, attacker, afield, plain).defense / 1.5) * 2.5)
    const city = oddsBetween(ground, attacker, inside, knowing)
    expect(city.bonuses).toContainEqual({ label: 'Fortified', percent: 50 })
    expect(city.bonuses.map((bonus) => bonus.label)).not.toContain('Entrenched')
    // A unit that is not dug in gets neither, and the attacker's nation knowing it changes nothing.
    expect(oddsBetween(ground, attacker, { ...afield, dugIn: false }, knowing).bonuses.map((bonus) => bonus.label)).not.toContain('Entrenched')
    expect(bringsOf('entrenchment')).toEqual(['Units fortified outside a city are entrenched: Defense +150%, not +50%'])
  })
})

describe('the Air defense', () => {
  it('comes with Heavy aircraft and is well above the anti-aircraft gun, for less than twice its cost', () => {
    const gun = weaponByKey('anti-aircraft-gun')
    const battery = weaponByKey('air-defense')
    // (10 and 20, and 25 and 40, twice the gun, until the late weapons were pulled down on 21 December 2026.)
    expect([gun.attack, gun.defense, gun.movement, gun.cost]).toEqual([10, 18, 3, 120])
    expect([battery.attack, battery.defense, battery.movement, battery.cost]).toEqual([21, 30, 3, 200])
    expect(battery.name).toBe('Air defense')
    expect(battery.discovery).toBe('heavy-aircraft')
    expect(gun.discovery).toBe('flight')
    expect(bringsOf('heavy-aircraft')).toEqual(['Support plane', 'Air defense'])
    expect(FLAK).toEqual(['anti-aircraft-gun', 'air-defense'])
    expect(isFlak(battery)).toBe(true)
    expect(isFlak(weaponByKey('howitzer'))).toBe(false)
  })

  it('has its Attack and Defense tripled against an aircraft, shoots it down, and attacks it in the air', () => {
    const battery = unit(1, 1, OPEN, Soldier.Defender, 'air-defense')
    const bomber = { ...unit(0, 0, at(5, 4), Soldier.Operator, 'jet-bomber'), aloft: 0 }
    const state = world([bomber, battery])
    const raid = oddsBetween(ground, bomber, battery, state)
    expect(raid.bonuses).toContainEqual({ label: 'Air defense against an aircraft', percent: ANTI_AIRCRAFT_PERCENT })
    // Defenders hold it at 30 and a half again, tripled: 135 against the Modern bomber's 69, and the gun at 81.
    expect(raid.chance).toBeCloseTo(69 / 204)
    expect(oddsBetween(ground, bomber, unit(2, 1, OPEN, Soldier.Defender, 'anti-aircraft-gun'), state).chance).toBeCloseTo(69 / 150)
    expect(fliesAway(bomber, battery)).toBe(false)
    expect(strikesAir(battery)).toBe(true)
    expect(oddsBetween(ground, battery, bomber, state).attackBonuses).toEqual([{ label: 'Air defense against an aircraft', percent: ANTI_AIRCRAFT_PERCENT }])
  })

  it('is what a nation builds against aircraft once it knows Heavy aircraft', () => {
    expect(bestFlak(world([]), 1)).toBeNull()
    expect(bestFlak(world([], 'flight'), 1)!.key).toBe('anti-aircraft-gun')
    expect(bestFlak(world([], 'flight', 'heavy-aircraft'), 1)!.key).toBe('air-defense')
  })
})
