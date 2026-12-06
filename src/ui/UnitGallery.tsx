import { useEffect, useMemo, useRef, useState } from 'react'
import { discoveryDef } from '../data/discoveries.ts'
import { Soldier, SOLDIERS, UNTRAINED_CUT, carriesNoWeapon } from '../data/soldiers.ts'
import type { SoldierDef, SoldierId } from '../data/soldiers.ts'
import { TRAVEL_LABELS, WEAPON_KIND_LABELS, WEAPON_KINDS, WEAPONS } from '../data/weapons.ts'
import type { WeaponDef, WeaponKind } from '../data/weapons.ts'
import { unitNumbers } from '../engine/units/numbers.ts'
import { css } from '../render/palette.ts'
import { ERA_LABELS, paintSoldier, paintUnit, UNIT_H, UNIT_W } from '../render/unitArt.ts'
import type { Era, UnitPicture } from '../render/unitArt.ts'

interface Props {
  onClose: () => void
}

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

/** The soldier type shown with each kind of weapon in the catalogue: one that is trained on it. */
const USUAL_CREW: Readonly<Record<WeaponKind, SoldierId>> = {
  hand: Soldier.Infantry,
  horse: Soldier.Cavalry,
  artillery: Soldier.Gunners,
  vehicle: Soldier.Cavalry,
  ship: Soldier.Sailors,
  aircraft: Soldier.Aircrew,
}

const ERAS: readonly Era[] = [0, 1, 2, 3]

export function UnitGallery({ onClose }: Props) {
  const [tile, setTile] = useState(TILE_COLORS[0].color)
  const [soldier, setSoldier] = useState<SoldierId>(Soldier.Infantry)
  const [weaponId, setWeaponId] = useState(0)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const weapon = carriesNoWeapon(soldier) ? null : WEAPONS[weaponId]
  const numbers = unitNumbers(soldier, weapon)
  const soldierInfo = SOLDIERS[soldier]

  return (
    <div className="gallery panel" role="dialog" aria-label="Units">
      <header className="gallery-head">
        <h2 className="panel-title">Units</h2>
        <p className="muted gallery-lead">
          A unit is soldiers plus a weapon. Its picture is put together from the same two parts, on a hexagon of
          its nation's color.
        </p>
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
        <button type="button" className="button square close" onClick={onClose} aria-label="Close" title="Close (Esc)">
          ×
        </button>
      </header>

      <div className="gallery-body">
        <h3 className="section-title">Try a pairing</h3>
        <div className="pairing">
          <Picture picture={paintUnit(soldier, weapon, tile)} scale={8} label={pairingName(soldierInfo, weapon)} />
          <div className="pairing-side">
            <div className="pairing-fields">
              <label className="field">
                <span className="field-label">Soldiers</span>
                <select value={soldier} onChange={(e) => setSoldier(Number(e.target.value) as SoldierId)}>
                  {SOLDIERS.map((def) => (
                    <option key={def.id} value={def.id}>
                      {def.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">Weapon</span>
                <select
                  value={weaponId}
                  disabled={carriesNoWeapon(soldier)}
                  onChange={(e) => setWeaponId(Number(e.target.value))}
                >
                  {WEAPON_KINDS.map((kind) => (
                    <optgroup key={kind} label={WEAPON_KIND_LABELS[kind]}>
                      {WEAPONS.filter((def) => def.kind === kind).map((def) => (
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
            <p className="muted">{pairingNote(soldierInfo, weapon, numbers.trained)}</p>
          </div>
        </div>

        <h3 className="section-title">Soldiers</h3>
        <p className="muted gallery-note">Each type is shown in its four kinds of dress: with {ERA_LABELS.join(', ')}.</p>
        <div className="cards wide">
          {SOLDIERS.map((def) => (
            <article key={def.id} className="card">
              <div className="card-pictures">
                {ERAS.map((era) => (
                  <Picture key={era} picture={paintSoldier(def.id, era, tile)} scale={3} label={`${def.name}, ${ERA_LABELS[era]}`} />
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
      </div>
    </div>
  )
}

function WeaponSection({ kind, tile }: { kind: WeaponKind; tile: number }) {
  const crew = USUAL_CREW[kind]
  return (
    <>
      <h3 className="section-title">{WEAPON_KIND_LABELS[kind]}</h3>
      <p className="muted gallery-note">
        Shown with {SOLDIERS[crew].name}, who are trained on them. Anyone else loses {UNTRAINED_CUT[kind]}% of Attack
        and Defense.
      </p>
      <div className="cards">
        {WEAPONS.filter((def) => def.kind === kind).map((def) => (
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

function pairingNote(soldier: SoldierDef, weapon: WeaponDef | null, trained: boolean): string {
  if (!weapon) return soldier.special
  const parts = [TRAVEL_LABELS[weapon.travel] + '.']
  if (weapon.travel === 'sea' && soldier.id !== Soldier.Sailors) parts.push('Only Sailors crew a ship.')
  else if (soldier.id === Soldier.Sailors && weapon.travel !== 'sea') parts.push('Sailors need a ship.')
  else if (!trained) {
    parts.push(
      `${soldier.name} are not trained on ${lower(WEAPON_KIND_LABELS[weapon.kind])}: ${UNTRAINED_CUT[weapon.kind]}% off Attack and Defense.`,
    )
  }
  if (weapon.special) parts.push(weapon.special + '.')
  const supply = supplyNote(weapon)
  if (supply) parts.push(supply)
  if (soldier.special) parts.push(soldier.special)
  return parts.join(' ')
}

function supplyNote(weapon: WeaponDef): string {
  switch (weapon.supply.kind) {
    case 'home':
      return `Home every ${weapon.supply.turns} turns.`
    case 'attacks':
      if (weapon.supply.count === 0) return ''
      return `${weapon.supply.count} ${weapon.supply.count === 1 ? 'attack' : 'attacks'} before resupply.`
    default:
      return ''
  }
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
  if (def.movementOnFoot !== 0) parts.push(`Movement ${signed(def.movementOnFoot)} on foot`)
  if (def.special) parts.push(def.special)
  parts.push(`Costs ${def.cost} Production`)
  if (def.discovery !== null) parts.push(`Comes with the discovery ${discoveryDef(def.discovery).name}`)
  return parts.join(' · ')
}

function signed(value: number): string {
  return value > 0 ? `+${value}` : `−${Math.abs(value)}`
}
