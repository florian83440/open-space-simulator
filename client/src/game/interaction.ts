import type { Desk } from './world/desks'

interface Interactable {
  x: number
  z: number
  /** Rayon de proximité. */
  r: number
  desk: Desk
}

export interface PromptState {
  label: string
  can: boolean
}

const DESK_RADIUS = 2.2

/**
 * Interactions de proximité : le plus proche dans son rayon devient l'interaction courante, avec
 * une invite (« S'installer… » ou « Poste occupé »). Un poste occupé n'est pas prenable.
 */
export class Interactions {
  private readonly items: Interactable[]
  private current: Interactable | null = null

  constructor(
    desks: readonly Desk[],
    private readonly onSit: (d: Desk) => void,
  ) {
    this.items = desks.map((desk) => ({ x: desk.ix, z: desk.iz, r: DESK_RADIUS, desk }))
  }

  update(x: number, z: number, uiOpen: boolean): PromptState {
    let best: Interactable | null = null
    let bestD2 = Infinity
    for (const it of this.items) {
      const d2 = (x - it.x) ** 2 + (z - it.z) ** 2
      if (d2 < it.r * it.r && d2 < bestD2) {
        bestD2 = d2
        best = it
      }
    }
    this.current = best
    if (!best || uiOpen) return { label: '', can: false }
    if (best.desk.occupied) return { label: 'Poste occupé', can: false }
    return { label: "S'installer à ce poste informatique", can: true }
  }

  trigger() {
    const d = this.current?.desk
    if (d && !d.occupied) this.onSit(d)
  }
}
