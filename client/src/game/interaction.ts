import type { Camera, Scene } from '@/game/babylon'
import type { Desk } from './world/desks'

export interface PromptState {
  label: string
  can: boolean
}

/** Portée de la main : on interagit avec ce qu'on vise à moins de 2,6 m. */
const REACH = 2.6

/**
 * Interactions en vue subjective : on vise un poste avec le réticule (rayon partant de l'œil).
 * Invite « S'installer… » ou « Poste occupé » ; un poste occupé n'est pas prenable.
 */
export class Interactions {
  private current: Desk | null = null

  constructor(
    private readonly scene: Scene,
    private readonly desks: readonly Desk[],
    private readonly onSit: (d: Desk) => void,
  ) {}

  update(camera: Camera, uiOpen: boolean): PromptState {
    this.current = null
    if (uiOpen) return { label: '', can: false }
    const hit = this.scene.pickWithRay(camera.getForwardRay(REACH), (m) => m.metadata?.deskIndex !== undefined)
    const idx = hit?.pickedMesh?.metadata?.deskIndex as number | undefined
    const desk = idx === undefined ? null : (this.desks[idx] ?? null)
    this.current = desk
    if (!desk) return { label: '', can: false }
    if (desk.occupied) return { label: 'Poste occupé', can: false }
    return { label: "S'installer à ce poste informatique", can: true }
  }

  trigger() {
    const d = this.current
    if (d && !d.occupied) this.onSit(d)
  }
}
