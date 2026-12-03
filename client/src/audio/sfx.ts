import { getBus } from './context'

// Effets sonores synthétisés (aucun fichier audio) : de courtes notes et des souffles filtrés.
// Chaque son porte une information du jeu : notification, réussite, échec, alerte, appel.

export type Sfx = 'notify' | 'mail' | 'success' | 'error' | 'alarm' | 'ring' | 'points' | 'question'

interface Note {
  f: number
  /** Début (s) relatif. */
  t: number
  d: number
  type?: OscillatorType
  g?: number
  /** Glissando vers cette fréquence. */
  to?: number
}

function play(notes: readonly Note[]) {
  const b = getBus()
  if (!b) return
  const now = b.ctx.currentTime + 0.01
  for (const n of notes) {
    const o = b.ctx.createOscillator()
    const g = b.ctx.createGain()
    o.type = n.type ?? 'sine'
    o.frequency.setValueAtTime(n.f, now + n.t)
    if (n.to) o.frequency.exponentialRampToValueAtTime(n.to, now + n.t + n.d)
    const peak = n.g ?? 0.25
    g.gain.setValueAtTime(0, now + n.t)
    g.gain.linearRampToValueAtTime(peak, now + n.t + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0008, now + n.t + n.d)
    o.connect(g).connect(b.sfx)
    o.start(now + n.t)
    o.stop(now + n.t + n.d + 0.05)
  }
}

const SOUNDS: Record<Sfx, () => Note[]> = {
  // Deux notes douces : une notification
  notify: () => [
    { f: 880, t: 0, d: 0.18, g: 0.14 },
    { f: 1318.5, t: 0.09, d: 0.3, g: 0.12 },
  ],
  mail: () => [
    { f: 1046.5, t: 0, d: 0.14, g: 0.12, type: 'triangle' },
    { f: 1568, t: 0.08, d: 0.26, g: 0.1, type: 'triangle' },
  ],
  // Arpège montant : livraison réussie
  success: () =>
    [523.25, 659.25, 783.99, 1046.5].map((f, i) => ({ f, t: i * 0.09, d: 0.45 - i * 0.05, g: 0.16, type: 'triangle' as const })),
  // Deux notes graves descendantes : échec (pipeline rouge, recette en échec)
  error: () => [
    { f: 311, t: 0, d: 0.22, g: 0.16, type: 'square' },
    { f: 233, t: 0.2, d: 0.38, g: 0.16, type: 'square' },
  ],
  // Alarme deux tons, trois fois : incident en production
  alarm: () =>
    [0, 1, 2].flatMap((k) => [
      { f: 740, t: k * 0.62, d: 0.28, g: 0.13, type: 'sawtooth' as const },
      { f: 554, t: k * 0.62 + 0.3, d: 0.28, g: 0.13, type: 'sawtooth' as const },
    ]),
  // Sonnerie de téléphone de bureau (deux salves)
  ring: () =>
    [0, 1.1].flatMap((s) =>
      Array.from({ length: 10 }, (_, i) => ({ f: i % 2 ? 1180 : 940, t: s + i * 0.045, d: 0.05, g: 0.06, type: 'square' as const })),
    ),
  // Petit tintement de points gagnés
  points: () => [
    { f: 1318.5, t: 0, d: 0.12, g: 0.1 },
    { f: 1760, t: 0.06, d: 0.22, g: 0.09 },
  ],
  // Un collègue arrive avec une question
  question: () => [
    { f: 659.25, t: 0, d: 0.16, g: 0.13, type: 'triangle' },
    { f: 880, t: 0.12, d: 0.28, g: 0.12, type: 'triangle', to: 990 },
  ],
}

/** Joue un effet (sans effet si l'audio n'est pas encore débloqué ou est coupé). */
export function sfx(name: Sfx) {
  play(SOUNDS[name]())
}
