/**
 * The game's sounds. Each is a few plain tones or a puff of noise made in
 * the browser when it is wanted: there are no sound files to fetch, and
 * nothing here is copied from anywhere.
 *
 * The browser lets a page make sound only after the person has clicked or
 * pressed a key, so the first sound is also what switches the sound on.
 * Whether sound is on is kept in the browser between visits.
 */

export type SoundName =
  /** A unit or a hex is picked. */
  | 'select'
  /** A unit marches, sails or flies. */
  | 'move'
  /** A fight starts. */
  | 'clash'
  /** A fight of yours is won, or lost. */
  | 'won'
  | 'lost'
  /** A city is founded. */
  | 'found'
  /** Something is built or bought. */
  | 'build'
  /** A discovery is made. */
  | 'discover'
  /** The turn is ended. */
  | 'turn'
  /** Bad news: a city lost, a unit deserted. */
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

const note = (pitch: number, at: number, lasts: number, wave: Wave = 'triangle', loud = 1, to?: number): Note => ({ pitch, at, lasts, wave, loud, to })

/** Every sound, as the notes it is made of. */
export const SOUNDS: Readonly<Record<SoundName, readonly Note[]>> = {
  select: [note(660, 0, 0.05, 'square', 0.35)],
  move: [note(180, 0, 0.06, 'triangle', 0.8), note(150, 0.09, 0.06, 'triangle', 0.6)],
  clash: [note(900, 0, 0.12, 'noise', 0.9), note(140, 0, 0.14, 'sawtooth', 0.5, 70)],
  won: [note(523, 0, 0.09), note(659, 0.09, 0.09), note(784, 0.18, 0.18)],
  lost: [note(330, 0, 0.14, 'triangle', 1, 262), note(196, 0.16, 0.26, 'triangle', 1, 147)],
  found: [note(392, 0, 0.1), note(523, 0.1, 0.1), note(659, 0.2, 0.1), note(784, 0.3, 0.24)],
  build: [note(440, 0, 0.06, 'square', 0.4), note(587, 0.07, 0.1, 'square', 0.4)],
  discover: [note(784, 0, 0.08, 'sine'), note(988, 0.08, 0.08, 'sine'), note(1175, 0.16, 0.08, 'sine'), note(1568, 0.24, 0.3, 'sine')],
  turn: [note(294, 0, 0.08, 'triangle', 0.7), note(220, 0.09, 0.14, 'triangle', 0.7)],
  bad: [note(220, 0, 0.16, 'sawtooth', 0.45, 185), note(165, 0.18, 0.24, 'sawtooth', 0.45, 139)],
  victory: [note(523, 0, 0.14), note(659, 0.14, 0.14), note(784, 0.28, 0.14), note(1047, 0.42, 0.2), note(784, 0.64, 0.12), note(1047, 0.78, 0.5)],
  defeat: [note(392, 0, 0.24, 'triangle', 1, 370), note(311, 0.26, 0.24, 'triangle', 1, 294), note(233, 0.52, 0.6, 'triangle', 1, 196)],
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
    if (out.state === 'suspended') void out.resume()
    const start = out.currentTime + 0.01
    for (const one of SOUNDS[name]) {
      const gain = out.createGain()
      const from = start + one.at
      const peak = VOLUME * one.loud
      gain.gain.setValueAtTime(0, from)
      gain.gain.linearRampToValueAtTime(peak, from + 0.008)
      gain.gain.exponentialRampToValueAtTime(0.0001, from + one.lasts)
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
