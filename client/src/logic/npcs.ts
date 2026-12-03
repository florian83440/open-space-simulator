// Vie des PNJ (pur, portable serveur) : assis la plupart du temps, ils se lèvent de temps en temps
// pour une raison plausible (café, imprimante, kanban, collègue…), suivent les allées, restent un
// moment sur place puis reviennent à leur poste. Aléatoire à graine : la journée est reproductible.

import { findPath, type NavGraph, type P2 } from './nav'
import { seededRng, type Rng } from './random'

export type Activity = 'cafe' | 'eau' | 'imprimante' | 'kanban' | 'fenetre' | 'collegue'

/** Endroit où un PNJ peut se rendre (position debout, orientation, durée sur place). */
export interface Spot {
  id: string
  activity: Activity
  pos: P2
  yaw: number
  dwell: readonly [number, number]
  /** Poids dans le tirage du but. */
  weight: number
}

export interface NpcSeat {
  /** Centre de l'assise. */
  chair: P2
  /** Où l'on se tient debout en se levant (derrière le fauteuil). */
  stand: P2
  faceY: number
  /** Espace du poste (pour qu'un manager aille voir les membres de son équipe). */
  zone?: string
  /**
   * Routine : multiplicateur du poids de certains lieux (par id), et de « aller voir un collègue »
   * de l'espace `visits` (clé 'collegue'). Un manager passe ainsi plus souvent au kanban de son équipe.
   */
  prefer?: Readonly<Record<string, number>>
  visits?: string
}

export type NpcState = 'assis' | 'aller' | 'sur-place' | 'retour'

export interface NpcAgent {
  id: number
  seat: NpcSeat
  state: NpcState
  pos: [number, number]
  yaw: number
  /** Vitesse actuelle (m/s), pour l'animation de marche. */
  speed: number
  path: P2[]
  /** Temps restant dans l'état (assis, sur place). */
  timer: number
  spot: Spot | null
}

export interface NpcSimOptions {
  graph: NavGraph
  spots: readonly Spot[]
  seats: readonly NpcSeat[]
  seed?: number
  /** PNJ debout en même temps, au plus (pas trop de mouvement). */
  maxAway?: number
  /** Durée assise entre deux sorties (s). */
  seated?: readonly [number, number]
  /** Poids de « aller voir un collègue ». */
  chatWeight?: number
}

export const WALK_SPEED = 1.2
const TURN_RATE = 6
const ARRIVE = 0.06

const angleTo = (from: P2, to: P2) => Math.atan2(to[0] - from[0], to[1] - from[1])
function turnToward(a: number, target: number, k: number) {
  let d = target - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return a + d * Math.min(1, k)
}
const between = (rng: Rng, [a, b]: readonly [number, number]) => a + rng() * (b - a)

export class NpcSim {
  readonly agents: NpcAgent[]
  private readonly rng: Rng
  private readonly o: Required<Omit<NpcSimOptions, 'seed'>>

  constructor(opts: NpcSimOptions) {
    this.o = { maxAway: 2, seated: [50, 150], chatWeight: 2, ...opts }
    this.rng = seededRng(opts.seed ?? 7)
    this.agents = opts.seats.map((seat, id) => ({
      id, seat, state: 'assis', pos: [seat.chair[0], seat.chair[1]], yaw: seat.faceY, speed: 0, path: [], spot: null,
      // Premières sorties étalées sur les deux premières minutes
      timer: 6 + this.rng() * 110,
    }))
  }

  /** Nombre de PNJ debout. */
  get away() {
    return this.agents.filter((a) => a.state !== 'assis').length
  }

  step(dt: number) {
    for (const a of this.agents) {
      switch (a.state) {
        case 'assis':
          a.speed = 0
          a.timer -= dt
          // Un collègue vient le voir : il reste assis.
          if (a.timer <= 0 && !this.isVisited(a)) {
            if (this.away < this.o.maxAway) this.leave(a)
            else a.timer = 5 + this.rng() * 10
          }
          break
        case 'aller':
        case 'retour':
          if (this.walk(a, dt)) {
            if (a.state === 'aller') {
              a.state = 'sur-place'
              a.timer = between(this.rng, a.spot!.dwell)
            } else {
              a.state = 'assis'
              a.spot = null
              a.pos = [a.seat.chair[0], a.seat.chair[1]]
              a.yaw = a.seat.faceY
              a.timer = between(this.rng, this.o.seated)
            }
          }
          break
        case 'sur-place':
          a.speed = 0
          a.yaw = turnToward(a.yaw, a.spot!.yaw, dt * TURN_RATE * 0.5)
          a.timer -= dt
          if (a.timer <= 0) {
            a.state = 'retour'
            a.path = [...findPath(this.o.graph, a.pos, a.seat.stand), a.seat.chair]
          }
          break
      }
    }
  }

  private isVisited(a: NpcAgent) {
    return this.agents.some((b) => b.spot?.id === `collegue:${a.id}`)
  }

  /** Buts possibles maintenant : endroits libres + collègues assis à aller voir. */
  private candidates(a: NpcAgent): Spot[] {
    const taken = new Set(this.agents.map((b) => b.spot?.id).filter(Boolean))
    const pref = a.seat.prefer ?? {}
    const fixed = this.o.spots.filter((s) => !taken.has(s.id)).map((s) => (pref[s.id] ? { ...s, weight: s.weight * pref[s.id]! } : s))
    const mates = this.agents
      .filter((b) => b !== a && b.state === 'assis' && !taken.has(`collegue:${b.id}`))
      .map<Spot>((b) => ({
        id: `collegue:${b.id}`, activity: 'collegue', pos: b.seat.stand, yaw: b.seat.faceY, dwell: [15, 35],
        weight: (this.o.chatWeight / Math.max(1, this.agents.length - 1)) * (a.seat.visits && b.seat.zone === a.seat.visits ? (pref.collegue ?? 1) : 1),
      }))
    return [...fixed, ...mates]
  }

  private leave(a: NpcAgent) {
    const c = this.candidates(a)
    const total = c.reduce((s, x) => s + x.weight, 0)
    if (!c.length || total <= 0) {
      a.timer = 20
      return
    }
    let r = this.rng() * total
    this.send(a, c.find((s) => (r -= s.weight) < 0) ?? c[c.length - 1]!)
  }

  private send(a: NpcAgent, spot: Spot) {
    a.spot = spot
    a.state = 'aller'
    a.path = [a.seat.stand, ...findPath(this.o.graph, a.seat.stand, spot.pos)]
  }

  /**
   * Événement (incident en production) : pour chaque endroit libre de `spots`, le PNJ assis le plus
   * proche s'y rend, même au-delà de la limite de PNJ debout. Renvoie le nombre de PNJ partis.
   */
  /** Renvoie à son poste le PNJ qui occupe l'endroit `spotId` (fin de visite). */
  release(spotId: string) {
    const a = this.agents.find((x) => x.spot?.id === spotId)
    if (!a || a.state === 'assis' || a.state === 'retour') return
    a.state = 'retour'
    a.path = [...findPath(this.o.graph, a.pos, a.seat.stand), a.seat.chair]
  }

  gather(spots: readonly Spot[]): number {
    const taken = new Set(this.agents.map((b) => b.spot?.id).filter(Boolean))
    let sent = 0
    for (const spot of spots) {
      if (taken.has(spot.id)) continue
      const d = (a: NpcAgent) => Math.hypot(a.seat.stand[0] - spot.pos[0], a.seat.stand[1] - spot.pos[1])
      const a = this.agents.filter((x) => x.state === 'assis' && !this.isVisited(x)).sort((x, y) => d(x) - d(y))[0]
      if (!a) break
      this.send(a, spot)
      sent++
    }
    return sent
  }

  /** Avance vers le prochain point ; renvoie vrai à l'arrivée au dernier. */
  private walk(a: NpcAgent, dt: number): boolean {
    let budget = WALK_SPEED * dt
    while (budget > 0 && a.path.length) {
      const t = a.path[0]!
      const dx = t[0] - a.pos[0]
      const dz = t[1] - a.pos[1]
      const d = Math.hypot(dx, dz)
      if (d > 0.01) a.yaw = turnToward(a.yaw, angleTo(a.pos, t), dt * TURN_RATE)
      if (d <= Math.max(budget, ARRIVE)) {
        a.pos = [t[0], t[1]]
        a.path.shift()
        budget -= d
      } else {
        a.pos = [a.pos[0] + (dx / d) * budget, a.pos[1] + (dz / d) * budget]
        budget = 0
      }
    }
    a.speed = WALK_SPEED
    return a.path.length === 0
  }
}
