import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { discoveryDef } from '../data/discoveries.ts'
import { Soldier, SOLDIERS_NOW, carries, carriesNoWeapon, crewFor, soldierDef } from '../data/soldiers.ts'
import type { SoldierDef, SoldierId } from '../data/soldiers.ts'
import { airTurnsOf, attacksOf, refuelOf, TRAVEL_LABELS, WEAPON_KIND_LABELS, WEAPON_KINDS, weaponsNow } from '../data/weapons.ts'
import type { WeaponDef, WeaponKind } from '../data/weapons.ts'
import { unitNumbers } from '../engine/units/numbers.ts'
import { css } from '../render/palette.ts'
import { ERA_LABELS, paintSoldier, paintUnit, UNIT_H, UNIT_W } from '../render/unitArt.ts'
import type { Era, UnitPicture } from '../render/unitArt.ts'

/** Colours to try the pictures on. Nations get their real colours in a later milestone. */
const TILE_COLORS: readonly { name: string; color: number }[] = [
  { name: 'Red', color: 0xc0392b },
  { name: 'Blue', color: 0x2e6fd6 },
  { name: 'Green', color: 0x2f9e58 },
  { name: 'Gold', color: 0xe2b93b },
  { name: 'Purple', color: 0x8e44ad },
  { name: 'White', color: 0xe8e8e8 },
  { name: 'Black', color: 0x2b2b33 },
  { name: 'Orange', color: 0xe67e22 },
]

const ERAS: readonly Era[] = [0, 1, 2, 3]

/** A soldier's pictures are drawn this many times their size on its card. */
const SOLDIER_SCALE = 3
/**
 * The least width of a soldier's card, in pixels: its pictures side by side, one for each kind of dress, with the gaps
 * between them (4), and the card's padding and border (8 and 2 each side). The cards were sized for three pictures and ran
 * the fourth off the side once there were four kinds of dress.
 */
const SOLDIER_CARD = ERAS.length * UNIT_W * SOLDIER_SCALE + (ERAS.length - 1) * 4 + 2 * (8 + 2)

/** The units page of the encyclopedia: a pairing to try, every soldier type, and every weapon. */
export function UnitsPage() {
  const [tile, setTile] = useState(TILE_COLORS[0].color)
  const [soldier, setSoldier] = useState<SoldierId>(Soldier.Attacker)
  const [weaponId, setWeaponId] = useState(0)

  // Soldiers are shown only with what they can be given: machines for Operators, the rest for the others.
  const fitting = weaponsNow().filter((def) => carries(soldier, def.kind))
  const weapon = carriesNoWeapon(soldier) ? null : (fitting.find((def) => def.id === weaponId) ?? fitting[0])
  const numbers = unitNumbers(soldier, weapon)
  const soldierInfo = soldierDef(soldier)

  return (
    <>
      <div className="pedia-lead">
        <p className="muted gallery-lead">A unit is soldiers plus a weapon.</p>
        <div className="swatches" role="group" aria-label="Nation color">
          {TILE_COLORS.map((choice) => (
            <button
              key={choice.name}
              type="button"
              className={choice.color === tile ? 'swatch is-on' : 'swatch'}
              style={{ background: css(choice.color) }}
              aria-pressed={choice.color === tile}
              aria-label={choice.name}
              title={`${choice.name} nation`}
              onClick={() => setTile(choice.color)}
            />
          ))}
        </div>
      </div>
      <h3 className="section-title">Try a pairing</h3>
      <div className="pairing">
        <Picture picture={paintUnit(soldier, weapon, tile)} scale={8} label={pairingName(soldierInfo, weapon)} />
        <div className="pairing-side">
          <div className="pairing-fields">
            <label className="field">
              <span className="field-label">Soldiers</span>
              <select value={soldier} onChange={(e) => setSoldier(Number(e.target.value) as SoldierId)}>
                {SOLDIERS_NOW.map((def) => (
                  <option key={def.id} value={def.id}>
                    {def.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Weapon</span>
              <select
                value={weapon?.id ?? weaponId}
                disabled={carriesNoWeapon(soldier)}
                onChange={(e) => setWeaponId(Number(e.target.value))}
              >
                {WEAPON_KINDS.filter((kind) => carriesNoWeapon(soldier) || carries(soldier, kind)).map((kind) => (
                  <optgroup key={kind} label={WEAPON_KIND_LABELS[kind]}>
                    {weaponsNow().filter((def) => def.kind === kind).map((def) => (
                      <option key={def.id} value={def.id}>
                        {def.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
          </div>
          <dl className="numbers">
            <Stat name="Attack" value={trim(numbers.attack)} />
            <Stat name="Defense" value={trim(numbers.defense)} />
            <Stat name="Movement" value={trim(numbers.movement)} />
          </dl>
          <p className="muted">{pairingNote(soldierInfo, weapon)}</p>
        </div>
      </div>

      <h3 className="section-title">Soldiers</h3>
      <p className="muted gallery-note">Each type is shown in its four kinds of dress: with {ERA_LABELS.join(', ')}.</p>
      <div className="cards wide" style={{ '--card-min': `${SOLDIER_CARD}px` } as CSSProperties}>
        {SOLDIERS_NOW.map((def) => (
          <article key={def.id} className="card">
            <div className="card-pictures">
              {ERAS.map((era) => (
                <Picture key={era} picture={paintSoldier(def.id, era, tile)} scale={SOLDIER_SCALE} label={`${def.name}, ${ERA_LABELS[era]}`} />
              ))}
            </div>
            <h4 className="card-name">{def.name}</h4>
            <p className="card-line">{def.goodAt}</p>
            <p className="card-line muted">{soldierNumbers(def)}</p>
          </article>
        ))}
      </div>

      {WEAPON_KINDS.map((kind) => (
        <WeaponSection key={kind} kind={kind} tile={tile} />
      ))}
    </>
  )
}

function WeaponSection({ kind, tile }: { kind: WeaponKind; tile: number }) {
  const crew = crewFor(kind)
  return (
    <>
      <h3 className="section-title">{WEAPON_KIND_LABELS[kind]}</h3>
      <p className="muted gallery-note">
        Shown with {soldierDef(crew).name}.{' '}
        {crew === Soldier.Operator ? 'Only Operators run these.' : 'Defenders, Attackers, Rangers and Militia can all be given these.'}
      </p>
      <div className="cards">
        {weaponsNow().filter((def) => def.kind === kind).map((def) => (
          <article key={def.id} className="card">
            <div className="card-pictures">
              <Picture picture={paintUnit(crew, def, tile)} scale={4} label={def.name} />
            </div>
            <h4 className="card-name">{def.name}</h4>
            <p className="card-line">
              Attack {def.attack} · Defense {def.defense} · Movement {def.movement}
            </p>
            <p className="card-line muted">{weaponNote(def)}</p>
          </article>
        ))}
      </div>
    </>
  )
}

/** One picture, drawn at its true size and scaled up by a whole number so it stays crisp. */
export function Picture({ picture, scale, label }: { picture: UnitPicture; scale: number; label: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pixels = useMemo(() => new Uint8ClampedArray(picture.pixels.buffer), [picture])
  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    const data = ctx.createImageData(UNIT_W, UNIT_H)
    data.data.set(pixels)
    ctx.putImageData(data, 0, 0)
  }, [pixels])
  return (
    <canvas
      ref={canvasRef}
      className="unit-picture"
      width={UNIT_W}
      height={UNIT_H}
      style={{ width: UNIT_W * scale, height: UNIT_H * scale }}
      role="img"
      aria-label={label}
      title={label}
    />
  )
}

function Stat({ name, value }: { name: string; value: string }) {
  return (
    <div className="number">
      <dt>{name}</dt>
      <dd>{value}</dd>
    </div>
  )
}

/** A number with at most one decimal place. */
function trim(value: number): string {
  return String(Math.round(value * 10) / 10)
}

function pairingName(soldier: SoldierDef, weapon: WeaponDef | null): string {
  return weapon ? `${soldier.name} with ${lower(weapon.name)}` : soldier.name
}

function lower(name: string): string {
  return name.charAt(0).toLowerCase() + name.slice(1)
}

function pairingNote(soldier: SoldierDef, weapon: WeaponDef | null): string {
  if (!weapon) return soldier.special
  const parts = [TRAVEL_LABELS[weapon.travel] + '.']
  if (weapon.special) parts.push(weapon.special + '.')
  const supply = supplyNote(weapon)
  if (supply) parts.push(supply)
  if (soldier.special) parts.push(soldier.special)
  return parts.join(' ')
}

function supplyNote(weapon: WeaponDef): string {
  const attacks = attacksOf(weapon)
  const turns = airTurnsOf(weapon)
  if (turns > 0) {
    const air = turns === Infinity ? 'Comes back to a base only for its attacks.' : `In the air ${turns === 1 ? '1 turn' : `${turns} turns`}, then must be back at a base.`
    return attacks > 0 ? `${air} Makes ${attacks === 1 ? '1 attack' : `${attacks} attacks`} between refuels: ${refuelOf(weapon)} money${attacks === 1 ? '' : ' for all of them, a share of that for fewer'}.` : air
  }
  // A vehicle that counts its attacks.
  if (attacks > 0) return `Makes ${attacks} attacks between refills, in a city or at a watchtower of yours, or aboard an aircraft carrier: ${refuelOf(weapon)} money for all of them, a share of that for fewer.`
  return ''
}

function weaponNote(weapon: WeaponDef): string {
  const parts: string[] = []
  if (weapon.special) parts.push(weapon.special + '.')
  const supply = supplyNote(weapon)
  if (supply) parts.push(supply)
  parts.push(`Costs ${weapon.cost} Production.`)
  parts.push(weapon.discovery === null ? 'Known from the start.' : `Comes with the discovery ${discoveryDef(weapon.discovery).name}.`)
  return parts.join(' ')
}

function soldierNumbers(def: SoldierDef): string {
  const parts: string[] = []
  if (def.attackPercent !== 0) parts.push(`Attack ${signed(def.attackPercent)}%`)
  if (def.defensePercent !== 0) parts.push(`Defense ${signed(def.defensePercent)}%`)
  if (def.movement !== 0) parts.push(`Movement ${signed(def.movement)}`)
  if (def.special) parts.push(def.special)
  parts.push(`Costs ${def.cost} Production`)
  if (def.discovery !== null) parts.push(`Comes with the discovery ${discoveryDef(def.discovery).name}`)
  return parts.join(' · ')
}

function signed(value: number): string {
  return value > 0 ? `+${value}` : `−${Math.abs(value)}`
}
