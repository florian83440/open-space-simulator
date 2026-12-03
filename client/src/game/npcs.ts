import { colleagueByShirt } from '@/data/colleagues'
import { NpcSim, type NpcState } from '@/logic/npcs'
import { seededRng } from '@/logic/random'
import { animateSeated, createCharacter, poseWalk, randomLook, sitCharacter, type Character } from './player/avatar'
import type { Builder } from './world/builder'
import { NAV, NPC_SPOTS } from './world/layout'
import type { Seat } from './world/seats'

/** Longueur d'un cycle de marche (deux pas), en mètres. */
const STRIDE = 1.3

interface Npc {
  c: Character
  seat: Seat
  seed: number
  /** Index dans la simulation (PNJ des postes), sinon null (PNJ fixes, en réunion). */
  agent: number | null
  shown: NpcState | null
  phase: number
  walk: number
}

/**
 * PNJ visibles : ceux des postes vivent selon `NpcSim` (logique pure, déterministe), ceux des
 * salles de réunion restent assis. Ici on ne fait que poser et animer les personnages.
 */
export class NpcCrowd {
  readonly sim: NpcSim
  private readonly npcs: Npc[] = []

  constructor(b: Builder, seats: readonly Seat[]) {
    const rng = seededRng(42)
    const mobile = seats.filter((s) => s.npc && s.kind === 'desk')
    this.sim = new NpcSim({
      graph: NAV,
      spots: NPC_SPOTS,
      seats: mobile.map((s) => {
        // Routine des managers : kanban et écran de leur équipe, tour des postes de leur espace.
        const r = colleagueByShirt(s.npc)?.routine
        return { chair: [s.chairX, s.chairZ], stand: [s.ix, s.iz], faceY: s.faceY, zone: s.zone, prefer: r?.prefer, visits: r?.visits }
      }),
      seed: 2026,
    })
    seats.forEach((s, i) => {
      if (!s.npc) return
      const c = createCharacter(b, randomLook(rng, s.npc))
      sitCharacter(c, s.chairX, s.chairZ, s.faceY, s.seatTop)
      const k = mobile.indexOf(s)
      // Les collègues des postes se visent pour leur parler (G).
      const colleague = s.kind === 'desk' ? colleagueByShirt(s.npc) : undefined
      if (colleague)
        for (const m of c.shirt) {
          m.isPickable = true
          m.metadata = { ...(m.metadata ?? {}), colleague: colleague.id }
        }
      this.npcs.push({ c, seat: s, seed: i * 1.7, agent: k >= 0 ? k : null, shown: 'assis', phase: 0, walk: 0 })
    })
  }

  update(dt: number, time: number) {
    this.sim.step(dt)
    for (const n of this.npcs) {
      const a = n.agent === null ? null : this.sim.agents[n.agent]!
      if (!a || a.state === 'assis') {
        if (n.shown !== 'assis') {
          sitCharacter(n.c, n.seat.chairX, n.seat.chairZ, n.seat.faceY, n.seat.seatTop)
          n.shown = 'assis'
          n.walk = 0
        }
        animateSeated(n.c, time, n.seed)
        continue
      }
      n.shown = a.state
      const j = n.c.joints
      n.c.root.position.set(a.pos[0], 0, a.pos[1])
      n.c.root.rotation.y = a.yaw
      // Marche : amplitude lissée, cadence proportionnelle à la vitesse
      n.walk += ((a.speed > 0 ? 1 : 0) - n.walk) * Math.min(1, dt * 6)
      n.phase += (dt * a.speed * Math.PI * 2) / STRIDE
      poseWalk(n.c, n.phase, n.walk)
      j.neck.rotation.y = 0
      j.neck.rotation.x = 0.05
      if (a.state === 'sur-place') {
        const act = a.spot?.activity
        if (act === 'cafe' || act === 'eau') {
          // Tasse ou gobelet à la main, porté à la bouche de temps en temps
          const sip = Math.max(0, Math.sin(time * 0.5 + n.seed)) ** 8
          j.shoulderR.rotation.x = -0.35 - sip * 0.6
          j.elbowR.rotation.x = -1.5 - sip * 0.3
        } else if (act === 'kanban' || act === 'fenetre') {
          j.neck.rotation.x = act === 'kanban' ? -0.08 : 0
          j.neck.rotation.y = Math.sin(time * 0.3 + n.seed) * 0.3
        } else if (act === 'collegue') {
          j.neck.rotation.x = 0.3 // regarde l'écran du collègue
          j.shoulderL.rotation.x = -0.2
        } else if (act === 'imprimante') {
          j.neck.rotation.x = 0.35
          j.shoulderL.rotation.x = j.shoulderR.rotation.x = -0.5
          j.elbowL.rotation.x = j.elbowR.rotation.x = -0.6
        }
      }
    }
  }

  /** Collègue du PNJ mobile n° `agent` (simulation). */
  colleagueOf(agent: number): string | null {
    const n = this.npcs.find((x) => x.agent === agent)
    return n ? (colleagueByShirt(n.seat.npc)?.id ?? null) : null
  }

  /** Infos de débogage (dev) : état de chaque PNJ mobile. */
  debug() {
    return this.sim.agents.map((a) => ({ state: a.state, to: a.spot?.id ?? null, x: +a.pos[0].toFixed(2), z: +a.pos[1].toFixed(2) }))
  }
}
