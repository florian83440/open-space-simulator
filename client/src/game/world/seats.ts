import type { ZoneId } from '@/data/teams'
import type { Builder } from './builder'

/** Type de place : seul le bureau donne accès à un poste fixe ; ailleurs on sort son portable. */
export type SeatKind = 'desk' | 'meeting' | 'sofa' | 'stool' | 'booth'

/** Une place assise (poste de travail, chaise de réunion, canapé…). */
export interface Seat {
  index: number
  kind: SeatKind
  /** Lieu affiché (« Salle de réunion 1 », « Cafétéria »…). */
  place: string
  /** Centre de l'assise et orientation du regard une fois assis (yaw). */
  chairX: number
  chairZ: number
  faceY: number
  /** Hauteur du dessus de l'assise. */
  seatTop: number
  /** Où le joueur se retrouve debout en se levant. */
  ix: number
  iz: number
  /** Plan de travail devant l'assise (hauteur, distance) pour poser le portable ; null = sur les genoux. */
  table: { y: number; dist: number } | null
  occupied: boolean
  /** Couleur de haut du PNJ assis ici, s'il y en a un. */
  npc: string | null
  /** Espace auquel appartient le poste (équipe ou pôle transverse) ; absent = libre pour tous. */
  zone?: ZoneId
  /** Îlot d'un poste fixe (index dans ISLANDS) : il dit de quel port du switch le poste dépend. */
  island?: number
}

/** Registre des places, rempli pendant la construction du monde. */
export class SeatRegistry {
  readonly seats: Seat[] = []

  constructor(private readonly b: Builder) {}

  /**
   * Ajoute une place et son volume de visée invisible (centré sur l'assise, ou sur `pick` s'il
   * est fourni : le bureau entier pour un poste).
   */
  add(
    s: Omit<Seat, 'index' | 'occupied' | 'npc'> & { npc?: string | null },
    pick?: { x: number; z: number; w: number; d: number; h?: number; rotY?: number },
  ): Seat {
    const seat: Seat = { ...s, index: this.seats.length, occupied: !!s.npc, npc: s.npc ?? null }
    this.seats.push(seat)
    const p = pick ?? { x: s.chairX, z: s.chairZ, w: 0.75, d: 0.75, h: 1.2 }
    const h = p.h ?? 1.2
    const box = this.b.box('seatpick', [p.w, h, p.d], [p.x, h / 2, p.z])
    box.rotation.y = p.rotY ?? 0
    box.isVisible = false
    box.isPickable = true
    box.metadata = { seatIndex: seat.index, keep: true, noShadow: true }
    return seat
  }

  /** Place assise face à `faceY`, debout à `standDist` derrière l'assise. */
  addFacing(
    kind: SeatKind, place: string, x: number, z: number, faceY: number, seatTop: number,
    o: { table?: Seat['table']; standDist?: number; npc?: string | null } = {},
  ) {
    const standDist = o.standDist ?? 0.75
    return this.add({
      kind, place, chairX: x, chairZ: z, faceY, seatTop, npc: o.npc ?? null, table: o.table ?? null,
      ix: x - Math.sin(faceY) * standDist,
      iz: z - Math.cos(faceY) * standDist,
    })
  }
}

/** Point local (lx, lz) d'un objet centré en (cx, cz) et tourné de `rot` autour de y, en coordonnées monde. */
export function toWorld(cx: number, cz: number, rot: number, lx: number, lz: number): [number, number] {
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  return [cx + lx * c + lz * s, cz - lx * s + lz * c]
}
