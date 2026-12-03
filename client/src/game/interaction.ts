import type { Camera, Scene } from '@/game/babylon'
import type { Seat } from './world/seats'

export interface PromptState {
  label: string
  can: boolean
}

/** Portée de la main : on interagit avec ce qu'on vise à moins de 2,6 m. */
const REACH = 2.6

const SIT_LABEL: Record<Seat['kind'], string> = {
  desk: "S'installer à ce poste informatique",
  meeting: "S'asseoir à la table de réunion",
  sofa: "S'asseoir dans le canapé",
  stool: "S'asseoir au mange-debout",
  booth: "S'isoler dans la cabine téléphonique",
}

/**
 * Interactions en vue subjective : on vise avec le réticule (rayon partant de l'œil) une place
 * assise ou le lecteur de badge de la salle serveurs. Une place occupée n'est pas prenable.
 */
export class Interactions {
  private current: Seat | null = null

  constructor(
    private readonly scene: Scene,
    private readonly seats: readonly Seat[],
    private readonly onSit: (s: Seat) => void,
    /** Le badge du joueur ouvre-t-il la salle serveurs ? */
    private readonly hasServerAccess: () => boolean,
  ) {}

  update(camera: Camera, blocked: boolean): PromptState {
    this.current = null
    if (blocked) return { label: '', can: false }
    const hit = this.scene.pickWithRay(
      camera.getForwardRay(REACH),
      (m) => m.metadata?.seatIndex !== undefined || m.metadata?.badge !== undefined,
    )
    const meta = hit?.pickedMesh?.metadata as { seatIndex?: number; badge?: string } | undefined
    if (meta?.badge) {
      return this.hasServerAccess()
        ? { label: '', can: false }
        : { label: 'Accès refusé — salle serveurs réservée aux badges Admin et Cyber', can: false }
    }
    const seat = meta?.seatIndex === undefined ? null : (this.seats[meta.seatIndex] ?? null)
    this.current = seat
    if (!seat) return { label: '', can: false }
    if (seat.occupied) return { label: seat.kind === 'desk' ? 'Poste occupé' : 'Place occupée', can: false }
    return { label: SIT_LABEL[seat.kind], can: true }
  }

  trigger() {
    const s = this.current
    if (s && !s.occupied) this.onSit(s)
  }
}
