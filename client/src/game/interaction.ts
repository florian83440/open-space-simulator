import type { Camera, Scene } from '@/game/babylon'
import { speaker } from '@/data/colleagues'
import type { Seat } from './world/seats'
import { useFieldworkStore } from '@/stores/fieldwork'
import { useGameStore } from '@/stores/game'
import { ZONES } from '@/data/teams'
import { useIncidentStore } from '@/stores/incident'
import { useWelcomeStore } from '@/stores/welcome'
import { ONBOARDING_PLACE } from './world/layout'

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
  private stock = false
  /** Imprimante partagée visée (n° du parc). */
  private printer: string | null = null
  /** Îlot du poste visé que le support peut dépanner (incident réseau). */
  private diag: number | null = null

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
    this.stock = false
    this.printer = null
    this.diag = null
    if (blocked) return { label: '', can: false }
    const ray = camera.getForwardRay(REACH)
    // Un collègue passe avant la place où il est assis (dont le volume l'englobe).
    const who = this.scene.pickWithRay(ray, (m) => m.metadata?.colleague !== undefined)?.pickedMesh?.metadata?.colleague as string | undefined
    const c = who ? speaker(who) : undefined
    if (c) {
      this.colleague = who!
      const fw = useFieldworkStore()
      if (fw.active && fw.current?.colleague === who && !fw.current?.printer && fw.canStock) return { label: `Intervenir sur le poste de ${c.name}`, can: true }
      return { label: `Parler à ${c.name} (${c.job.toLowerCase()}, ${c.team})`, can: true }
    }
    const hit = this.scene.pickWithRay(
      ray,
      (m) => m.metadata?.seatIndex !== undefined || m.metadata?.badge !== undefined || m.metadata?.equipment !== undefined || m.metadata?.stock !== undefined || m.metadata?.printer !== undefined,
    )
    const meta = hit?.pickedMesh?.metadata as { seatIndex?: number; badge?: string; equipment?: Equipment; stock?: boolean; printer?: string } | undefined
    if (meta?.printer) {
      if (!useFieldworkStore().printerTarget(meta.printer)) return { label: `Imprimante ${meta.printer}`, can: false }
      this.printer = meta.printer
      return { label: `Intervenir sur l’imprimante ${meta.printer}`, can: true }
    }
    if (meta?.stock) {
      if (!useFieldworkStore().canStock) return { label: 'Stock informatique — réservé au support et à l’administrateur', can: false }
      this.stock = true
      return { label: 'Ouvrir le stock informatique', can: true }
    }
    if (meta?.equipment) {
      this.equipment = meta.equipment
      return { label: EQUIPMENT_LABEL[meta.equipment], can: true }
    }
    if (meta?.badge === 'stock') {
      return useFieldworkStore().canStock
        ? { label: '', can: false }
        : { label: 'Accès refusé — stock informatique réservé aux badges Support et Admin', can: false }
    }
    if (meta?.badge) {
      return this.hasServerAccess()
        ? { label: '', can: false }
        : { label: 'Accès refusé — salle serveurs réservée aux badges Admin et Cyber', can: false }
    }
    const seat = meta?.seatIndex === undefined ? null : (this.seats[meta.seatIndex] ?? null)
    this.current = seat
    if (!seat) return { label: '', can: false }
    // Incident réseau : le support teste n'importe quel poste fixe, occupé ou d'une autre équipe.
    if (seat.kind === 'desk' && seat.island !== undefined && useGameStore().roleId === 'support' && useIncidentStore().current && (seat.occupied || !this.mayUse(seat))) {
      this.diag = seat.island
      return { label: 'Dépanner le réseau de ce poste', can: true }
    }
    if (seat.place === ONBOARDING_PLACE && !useWelcomeStore().deskOpen) return { label: 'Écoute d’abord Claire ([[interact]] pour la suite)', can: false }
    if (seat.occupied) return { label: seat.kind === 'desk' ? 'Poste occupé' : 'Place occupée', can: false }
    if (!this.mayUse(seat)) return { label: `Poste de l’espace ${ZONES[seat.zone!].nom} — installe-toi dans ton espace`, can: false }
    return { label: SIT_LABEL[seat.kind], can: true }
  }

  /** Un poste fixe appartient à un espace : chacun travaille dans celui de son équipe (ou au pôle transverse). */
  private mayUse(s: Seat) {
    return s.kind !== 'desk' || !s.zone || s.zone === useGameStore().zoneId
  }

  /** Le réticule vise quelque chose avec quoi interagir. */
  get hasTarget() {
    return !!(this.current || this.equipment || this.colleague || this.stock || this.printer || this.diag !== null)
  }

  trigger() {
    if (this.stock) return useFieldworkStore().openStock()
    if (this.printer) return void useFieldworkStore().openPrinter(this.printer)
    if (this.equipment) return this.onEquipment(this.equipment)
    if (this.colleague) return this.onTalk(this.colleague)
    if (this.diag !== null) return void (useGameStore().deskDiag = this.diag)
    const s = this.current
    if (s && !s.occupied && this.mayUse(s) && (s.place !== ONBOARDING_PLACE || useWelcomeStore().deskOpen)) this.onSit(s)
  }
}
