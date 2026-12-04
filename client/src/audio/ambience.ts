import { seededRng } from '@/logic/random'
import type { AudioBus } from './context'

// Ambiance sonore synthétisée (aucun fichier) : brouhaha lointain de l'open space, frappe au
// clavier, téléphone au loin, ventilation de la salle serveurs. Le mélange suit la zone du joueur
// et baisse quand il travaille à un écran (concentration).

export interface AmbienceMix {
  /** Murmure de voix (bruit filtré modulé). */
  murmur: number
  /** Souffle de la pièce (ventilation légère). */
  room: number
  /** Ventilateurs et ronflement électrique de la salle serveurs. */
  servers: number
  /** Fréquence de la frappe au clavier (0 = jamais, 1 = souvent). */
  typing: number
  /** Téléphones qui sonnent au loin. */
  phones: number
}

const SILENT: AmbienceMix = { murmur: 0, room: 0, servers: 0, typing: 0, phones: 0 }

/** Mélange par zone (pur, testé). */
export function mixFor(zone: string, focus: boolean): AmbienceMix {
  let m: AmbienceMix
  if (zone === 'Salle serveurs') m = { murmur: 0, room: 0.2, servers: 1, typing: 0, phones: 0 }
  else if (zone.startsWith('Salle de réunion')) m = { murmur: 0.25, room: 0.5, servers: 0, typing: 0.1, phones: 0.1 }
  else if (zone === 'Salle d’intégration') m = { murmur: 0, room: 0.35, servers: 0, typing: 0, phones: 0 }
  else if (zone === 'Cabine téléphonique') m = { murmur: 0.1, room: 0.3, servers: 0, typing: 0, phones: 0 }
  else if (zone === 'Cafétéria' || zone === 'Espace détente') m = { murmur: 1, room: 0.8, servers: 0, typing: 0.2, phones: 0.4 }
  else if (zone === 'Accueil') m = { murmur: 0.5, room: 0.8, servers: 0, typing: 0.2, phones: 0.5 }
  else m = { murmur: 0.7, room: 0.7, servers: 0, typing: 1, phones: 1 }
  if (!focus) return m
  // Devant l'écran : l'open space passe au second plan.
  return { murmur: m.murmur * 0.45, room: m.room * 0.6, servers: m.servers * 0.5, typing: m.typing * 0.6, phones: m.phones * 0.5 }
}

function noiseBuffer(ctx: AudioContext, seconds: number, brown: boolean): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate)
  const d = buf.getChannelData(0)
  const rng = seededRng(brown ? 3 : 5)
  let last = 0
  for (let i = 0; i < d.length; i++) {
    const w = rng() * 2 - 1
    if (brown) {
      last = (last + 0.02 * w) / 1.02
      d[i] = last * 3.5
    } else d[i] = w
  }
  return buf
}

export class Ambience {
  private readonly ctx: AudioContext
  private readonly out: GainNode
  private readonly white: AudioBuffer
  private readonly gains: Record<'murmur' | 'room' | 'servers', GainNode>
  private mix: AmbienceMix = SILENT
  private readonly rng = seededRng(99)
  private nextType = 0
  private nextPhone = 0

  constructor(bus: AudioBus) {
    const ctx = bus.ctx
    this.ctx = ctx
    this.out = ctx.createGain()
    this.out.connect(bus.ambience)
    this.white = noiseBuffer(ctx, 3, false)
    const brown = noiseBuffer(ctx, 4, true)

    const loop = (buffer: AudioBuffer) => {
      const s = ctx.createBufferSource()
      s.buffer = buffer
      s.loop = true
      s.start()
      return s
    }
    const gain = () => {
      const g = ctx.createGain()
      g.gain.value = 0
      g.connect(this.out)
      return g
    }

    // Murmure : bruit dans la bande des voix, modulé lentement (des conversations qui vont et viennent).
    const murmur = gain()
    const voice = ctx.createBiquadFilter()
    voice.type = 'bandpass'
    voice.frequency.value = 520
    voice.Q.value = 0.9
    const wobble = ctx.createGain()
    wobble.gain.value = 0.5
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.23
    const lfoDepth = ctx.createGain()
    lfoDepth.gain.value = 0.35
    lfo.connect(lfoDepth).connect(wobble.gain)
    lfo.start()
    loop(brown).connect(voice).connect(wobble).connect(murmur)

    // Souffle de la pièce : bruit brun très filtré.
    const room = gain()
    const low = ctx.createBiquadFilter()
    low.type = 'lowpass'
    low.frequency.value = 260
    loop(brown).connect(low).connect(room)

    // Salle serveurs : ventilateurs (bruit médium) + ronflement à 100 Hz.
    const servers = gain()
    const fan = ctx.createBiquadFilter()
    fan.type = 'bandpass'
    fan.frequency.value = 900
    fan.Q.value = 0.5
    loop(this.white).connect(fan).connect(servers)
    const hum = ctx.createOscillator()
    hum.frequency.value = 100
    const humGain = ctx.createGain()
    humGain.gain.value = 0.08
    hum.connect(humGain).connect(servers)
    hum.start()

    this.gains = { murmur, room, servers }
    this.out.gain.value = 0
    this.out.gain.setTargetAtTime(1, ctx.currentTime, 1.5) // entrée en fondu
  }

  private static readonly LEVEL = { murmur: 0.22, room: 0.3, servers: 0.16 }

  setMix(m: AmbienceMix) {
    this.mix = m
    const t = this.ctx.currentTime
    for (const k of ['murmur', 'room', 'servers'] as const) this.gains[k].gain.setTargetAtTime(m[k] * Ambience.LEVEL[k], t, 0.6)
  }

  /** Coupe l'ambiance (fin de partie, rechargement). */
  stop() {
    this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2)
    setTimeout(() => this.out.disconnect(), 1500)
  }

  /** Planifie les sons ponctuels (frappe, téléphone) ; à appeler régulièrement. */
  update() {
    const t = this.ctx.currentTime
    if (this.mix.typing > 0 && t >= this.nextType) {
      this.typingBurst(t)
      this.nextType = t + (2 + this.rng() * 7) / this.mix.typing
    }
    if (this.mix.phones > 0 && t >= this.nextPhone) {
      if (this.nextPhone > 0) this.farPhone(t)
      this.nextPhone = t + (50 + this.rng() * 80) / this.mix.phones
    }
  }

  /** Une rafale de touches de clavier (clics de bruit aigu). */
  private typingBurst(t0: number) {
    const keys = 4 + Math.floor(this.rng() * 14)
    const vol = 0.05 * this.mix.typing
    let t = t0
    for (let i = 0; i < keys; i++) {
      t += 0.06 + this.rng() * 0.14
      const s = this.ctx.createBufferSource()
      s.buffer = this.white
      const f = this.ctx.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.value = 2500 + this.rng() * 2500
      f.Q.value = 3
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(vol * (0.6 + this.rng() * 0.4), t)
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.03)
      s.connect(f).connect(g).connect(this.out)
      s.start(t, this.rng() * 2, 0.04)
    }
  }

  /** Un téléphone qui sonne à l'autre bout de l'étage (deux salves étouffées). */
  private farPhone(t0: number) {
    const lp = this.ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 1400
    lp.connect(this.out)
    const vol = 0.025 * this.mix.phones
    for (const s of [0, 0.9, 3, 3.9]) {
      for (let i = 0; i < 8; i++) {
        const o = this.ctx.createOscillator()
        o.type = 'square'
        o.frequency.value = i % 2 ? 1180 : 940
        const g = this.ctx.createGain()
        const t = t0 + s + i * 0.05
        g.gain.setValueAtTime(vol, t)
        g.gain.setValueAtTime(0, t + 0.045)
        o.connect(g).connect(lp)
        o.start(t)
        o.stop(t + 0.05)
      }
    }
  }
}
