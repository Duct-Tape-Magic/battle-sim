/**
 * The game's sounds, in the manner of a PC of the early 1990s: one square
 * voice that beeps a note at a time, short runs up for good news and down
 * for bad, and a burst of hiss for a blow or a shot. Each is made in the
 * browser when it is wanted: there are no sound files to fetch, and nothing
 * here is copied from any game or record.
 *
 * The browser lets a page make sound only after the person has clicked or
 * pressed a key, so the first sound is also what switches the sound on.
 * Whether sound is on is kept in the browser between visits.
 */

import type { WeaponDef } from '../data/weapons.ts'

export type SoundName =
  /** A unit or a hex is picked. */
  | 'select'
  /** A unit moves: on foot, mounted, on wheels or tracks, under sail or steam, and through the air. */
  | 'march'
  | 'ride'
  | 'roll'
  | 'sail'
  | 'fly'
  /** A fight starts: with blades and bows, with guns, with cannon, and from the air. */
  | 'blades'
  | 'shot'
  | 'cannon'
  | 'strafe'
  /** A city is bombed. */
  | 'bomb'
  /** An attack of yours is won; it fails and nothing is lost. */
  | 'won'
  | 'lost'
  /** A unit of yours holds against an attack; a unit of yours is destroyed. */
  | 'held'
  | 'killed'
  /** A city is founded. */
  | 'found'
  /** You take a city; a city of yours is taken or razed. */
  | 'taken'
  | 'cityLost'
  /** A city of yours grows, falls into disorder, celebrates. */
  | 'grew'
  | 'disorder'
  | 'celebrate'
  /** Something is built or bought. */
  | 'build'
  /** A discovery is made. */
  | 'discover'
  /** The turn is ended. */
  | 'turn'
  /** Bad news: a unit deserted, a rival took a city somewhere. */
  | 'bad'
  /** The game is won, or lost. */
  | 'victory'
  | 'defeat'

const KEY = 'battle-sim/sound'

type Wave = 'sine' | 'square' | 'triangle' | 'sawtooth' | 'noise'

/** One tone of a sound: its pitch in hertz, when it starts and how long it lasts in seconds, its wave and its loudness. */
interface Note {
  readonly pitch: number
  readonly at: number
  readonly lasts: number
  readonly wave: Wave
  readonly loud: number
  /** The pitch it slides to by its end, if it slides. */
  readonly to?: number
}

const note = (pitch: number, at: number, lasts: number, wave: Wave = 'square', loud = 0.5, to?: number): Note => ({ pitch, at, lasts, wave, loud, to })

/** A run of beeps one after another: each pitch for `each` seconds with a breath between, the last held for `last`. */
function run(pitches: readonly number[], each: number, last = each, from = 0, loud = 0.5): Note[] {
  const step = each + 0.012
  return pitches.map((pitch, index) => note(pitch, from + index * step, index === pitches.length - 1 ? last : each, 'square', loud))
}

/** A burst of hiss round a pitch: a blow, a shot, a wave. */
const hiss = (pitch: number, at: number, lasts: number, loud = 0.8): Note => note(pitch, at, lasts, 'noise', loud)

/** Every sound, as the notes it is made of. */
export const SOUNDS: Readonly<Record<SoundName, readonly Note[]>> = {
  select: [note(880, 0, 0.03, 'square', 0.35)],
  // Two boots; three hooves; a rumble of wheels; a wash of water; a drone that climbs.
  march: [note(110, 0, 0.04), note(98, 0.1, 0.04)],
  ride: [note(147, 0, 0.03), note(147, 0.06, 0.03), note(196, 0.12, 0.05)],
  roll: [note(55, 0, 0.24, 'sawtooth', 0.5), hiss(200, 0, 0.24, 0.3)],
  sail: [hiss(500, 0, 0.3, 0.4), hiss(900, 0.16, 0.26, 0.3)],
  fly: [note(170, 0, 0.32, 'sawtooth', 0.4, 250), note(85, 0, 0.32, 'square', 0.2, 125)],
  // Steel on steel, twice; two cracks; one boom; a rattle over a drone.
  blades: [note(1568, 0, 0.025), hiss(3000, 0, 0.05, 0.6), note(2093, 0.04, 0.025), note(1319, 0.13, 0.03), hiss(2500, 0.13, 0.05, 0.6)],
  shot: [hiss(1800, 0, 0.07, 1), note(220, 0, 0.05, 'square', 0.4, 110), hiss(1800, 0.17, 0.07, 0.9), note(220, 0.17, 0.05, 'square', 0.4, 110)],
  cannon: [hiss(300, 0, 0.32, 1), note(110, 0, 0.32, 'sawtooth', 0.6, 40)],
  strafe: [note(200, 0, 0.32, 'sawtooth', 0.3, 230), hiss(1500, 0, 0.03), hiss(1500, 0.06, 0.03), hiss(1500, 0.12, 0.03), hiss(1500, 0.18, 0.03), hiss(1500, 0.24, 0.03)],
  // It whistles down, and bursts.
  bomb: [note(1400, 0, 0.36, 'square', 0.35, 500), hiss(200, 0.37, 0.36, 1), note(90, 0.37, 0.36, 'sawtooth', 0.6, 35)],
  won: run([523, 659, 784, 1047], 0.06, 0.14),
  lost: [note(330, 0, 0.08), note(262, 0.1, 0.14)],
  held: [note(392, 0, 0.07), note(392, 0.09, 0.07), note(523, 0.18, 0.16)],
  killed: [...run([392, 370, 349, 330, 311, 294], 0.045), note(147, 0.36, 0.26)],
  found: run([392, 494, 587, 784], 0.08, 0.2),
  taken: [note(523, 0, 0.07), note(523, 0.09, 0.07), ...run([659, 784, 1047], 0.07, 0.22, 0.18)],
  cityLost: [...run([440, 349, 294, 220], 0.1, 0.3), hiss(300, 0.34, 0.26, 0.5)],
  grew: run([523, 659, 784], 0.04, 0.07, 0, 0.3),
  disorder: [...run([196, 233, 196, 233, 196, 233], 0.07), hiss(700, 0, 0.5, 0.25)],
  celebrate: run([523, 659, 784, 659, 784, 1047], 0.06, 0.18),
  build: [hiss(2000, 0, 0.02, 0.5), note(440, 0, 0.05, 'square', 0.4), note(660, 0.06, 0.09, 'square', 0.4)],
  discover: run([659, 784, 988, 1319, 1568, 1976], 0.05, 0.2, 0, 0.4),
  turn: [note(294, 0, 0.05, 'square', 0.4), note(220, 0.07, 0.09, 'square', 0.4)],
  bad: run([220, 185, 220, 185], 0.09, 0.16),
  victory: [...run([392, 523, 659, 784], 0.1, 0.2), note(659, 0.6, 0.08), note(784, 0.7, 0.5), note(196, 0.7, 0.5, 'square', 0.25)],
  defeat: [note(392, 0, 0.2), note(370, 0.22, 0.2), note(311, 0.44, 0.2), note(233, 0.66, 0.6), note(117, 0.66, 0.6, 'square', 0.25)],
}

/** The sound of a unit setting off, by how its weapon gets about. Settlers and a Caravan go on foot. */
export function moveSound(weapon: WeaponDef | null): SoundName {
  switch (weapon?.travel) {
    case 'mounted':
      return 'ride'
    case 'wheeled':
    case 'tracked':
      return 'roll'
    case 'sea':
      return 'sail'
    case 'air':
      return 'fly'
    default:
      return 'march'
  }
}

/** The sound of a unit attacking, by its weapon: an aircraft, a gun of the artillery, the weapons of the first ages, the big guns of a ship or a tank, and every other firearm. */
export function fightSound(weapon: WeaponDef | null): SoundName {
  if (!weapon) return 'blades'
  if (weapon.kind === 'aircraft') return 'strafe'
  if (weapon.kind === 'artillery') return 'cannon'
  if (weapon.age === 0) return 'blades'
  if (weapon.kind === 'ship' || weapon.travel === 'tracked') return 'cannon'
  return 'shot'
}

/** How loud everything is, from 0 to 1: sounds sit under whatever else the person has playing. */
const VOLUME = 0.12

/** The browser's sound output, as much of it as is used here. */
type Audio = AudioContext

let audio: Audio | null = null
let noise: AudioBuffer | null = null
let on: boolean | null = null

/** Is sound on? It is until the person turns it off. */
export function soundOn(): boolean {
  if (on === null) {
    try {
      on = window.localStorage.getItem(KEY) !== 'off'
    } catch {
      on = true
    }
  }
  return on
}

/** Turn sound on or off, and remember it. */
export function setSoundOn(next: boolean): void {
  on = next
  try {
    window.localStorage.setItem(KEY, next ? 'on' : 'off')
  } catch {
    // The browser keeps nothing for this page: the choice lasts for this visit.
  }
}

function output(): Audio | null {
  if (audio) return audio
  const Maker: typeof AudioContext | undefined =
    typeof window === 'undefined'
      ? undefined
      : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
  if (!Maker) return null
  try {
    audio = new Maker()
  } catch {
    return null
  }
  return audio
}

/** Let sound through: to be called from a tap, which is when Safari allows it. */
export function wake(): void {
  if (!soundOn()) return
  const out = output()
  if (out && out.state !== 'running') void out.resume().catch(() => undefined)
}

function noiseOf(out: Audio): AudioBuffer {
  if (noise) return noise
  const buffer = out.createBuffer(1, Math.floor(out.sampleRate * 0.3), out.sampleRate)
  const data = buffer.getChannelData(0)
  // The same hiss every time: a small generator of its own, apart from the game's luck.
  let seed = 22222
  for (let k = 0; k < data.length; k++) {
    seed = (seed * 16807) % 2147483647
    data[k] = (seed / 2147483647) * 2 - 1
  }
  noise = buffer
  return buffer
}

/** Play a sound, if sound is on and the browser allows it. It never throws: a game with no sound is still a game. */
export function play(name: SoundName): void {
  if (!soundOn()) return
  const out = output()
  if (!out) return
  try {
    if (out.state !== 'running') void out.resume().catch(() => undefined)
    const start = out.currentTime + 0.01
    for (const one of SOUNDS[name]) {
      const gain = out.createGain()
      const from = start + one.at
      const peak = VOLUME * one.loud
      gain.gain.setValueAtTime(0, from)
      if (one.wave === 'square') {
        // A beep: on at once, level, and off at once, as a speaker with one loudness makes it.
        gain.gain.linearRampToValueAtTime(peak, from + 0.003)
        gain.gain.setValueAtTime(peak, from + Math.max(0.004, one.lasts - 0.006))
        gain.gain.linearRampToValueAtTime(0, from + one.lasts)
      } else {
        gain.gain.linearRampToValueAtTime(peak, from + 0.008)
        gain.gain.exponentialRampToValueAtTime(0.0001, from + one.lasts)
      }
      gain.connect(out.destination)
      if (one.wave === 'noise') {
        const source = out.createBufferSource()
        source.buffer = noiseOf(out)
        const filter = out.createBiquadFilter()
        filter.type = 'bandpass'
        filter.frequency.value = one.pitch
        source.connect(filter)
        filter.connect(gain)
        source.start(from)
        source.stop(from + one.lasts + 0.02)
      } else {
        const tone = out.createOscillator()
        tone.type = one.wave
        tone.frequency.setValueAtTime(one.pitch, from)
        if (one.to !== undefined) tone.frequency.exponentialRampToValueAtTime(one.to, from + one.lasts)
        tone.connect(gain)
        tone.start(from)
        tone.stop(from + one.lasts + 0.02)
      }
    }
  } catch {
    // No sound this time.
  }
}
