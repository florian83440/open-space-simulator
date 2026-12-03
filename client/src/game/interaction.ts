import type { Camera, Scene } from '@/game/babylon'
import { speaker } from '@/data/colleagues'
import type { Seat } from './world/seats'

export interface PromptState {
  label: string
  can: boolean
}

export type Equipment = 'switch' | 'firewall'

const EQUIPMENT_LABEL: Record<Equipment, string> = {
  switch: 'Brancher la console sur le switch d’étage (et voir le brassage)',
  firewall: 'Ouvrir l’administration du pare-feu FW-01',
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
 * assise, le lecteur de badge de la salle serveurs ou un équipement de la baie réseau. Une place occupée n'est pas prenable.
 */
export class Interactions {
  private current: Seat | null = null
  private equipment: Equipment | null = null
  private colleague: string | null = null

  constructor(
    private readonly scene: Scene,
    private readonly seats: readonly Seat[],
    private readonly onSit: (s: Seat) => void,
    /** Le badge du joueur ouvre-t-il la salle serveurs ? */
    private readonly hasServerAccess: () => boolean,
    /** Ouvre un équipement de la baie réseau (switch, pare-feu). */
    private readonly onEquipment: (d: Equipment) => void = () => {},
    /** Parler à un collègue PNJ. */
    private readonly onTalk: (colleagueId: string) => void = () => {},
  ) {}

  update(camera: Camera, blocked: boolean): PromptState {
    this.current = null
    this.equipment = null
    this.colleague = null
    if (blocked) return { label: '', can: false }
    const ray = camera.getForwardRay(REACH)
    // Un collègue passe avant la place où il est assis (dont le volume l'englobe).
    const who = this.scene.pickWithRay(ray, (m) => m.metadata?.colleague !== undefined)?.pickedMesh?.metadata?.colleague as string | undefined
    const c = who ? speaker(who) : undefined
    if (c) {
      this.colleague = who!
      return { label: `Parler à ${c.name} (${c.job.toLowerCase()}, ${c.team})`, can: true }
    }
    const hit = this.scene.pickWithRay(
      ray,
      (m) => m.metadata?.seatIndex !== undefined || m.metadata?.badge !== undefined || m.metadata?.equipment !== undefined,
    )
    const meta = hit?.pickedMesh?.metadata as { seatIndex?: number; badge?: string; equipment?: Equipment } | undefined
    if (meta?.equipment) {
      this.equipment = meta.equipment
      return { label: EQUIPMENT_LABEL[meta.equipment], can: true }
    }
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

  /** Le réticule vise quelque chose avec quoi interagir. */
  get hasTarget() {
    return !!(this.current || this.equipment || this.colleague)
  }

  trigger() {
    if (this.equipment) return this.onEquipment(this.equipment)
    if (this.colleague) return this.onTalk(this.colleague)
    const s = this.current
    if (s && !s.occupied) this.onSit(s)
  }
}
