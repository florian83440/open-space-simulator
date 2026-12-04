import { MANAGER } from '@/data/colleagues'
import { findPath, type P2 } from '@/logic/nav'
import { WALK_SPEED } from '@/logic/npcs'
import { createCharacter, poseWalk, type Character } from './player/avatar'
import type { Builder } from './world/builder'
import { NAV, ONBOARDING_MANAGER } from './world/layout'

const STRIDE = 1.3
const TURN = 6

/** Où se tient Claire une fois l'intégration finie : à l'accueil. */
export const MANAGER_SPOTS = {
  hall: [16.3, 1.5] as P2,
} as const

function turnToward(a: number, target: number, k: number) {
  let d = target - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return a + d * Math.min(1, k)
}

/**
 * Claire Martin (directrice des projets), PNJ scripté : elle reçoit le joueur dans la salle
 * d'intégration, puis se tient à l'accueil. Debout, elle se tourne vers le joueur quand il est
 * proche et sait marcher le long des allées.
 */
export class ManagerNpc {
  readonly c: Character
  pos: [number, number] = [ONBOARDING_MANAGER.x, ONBOARDING_MANAGER.z]
  yaw: number = ONBOARDING_MANAGER.yaw
  private path: P2[] = []
  private phase = 0
  private walkAmt = 0

  constructor(b: Builder) {
    this.c = createCharacter(b, { shirt: '#e9ecef', pants: '#2b2f36', skin: '#c99a7a', hair: '#3b2a20', outfit: 'veste', jacket: MANAGER.shirt, hairStyle: 'chignon', shoes: '#1f2023', eyes: '#4b3a2a' })
    for (const m of this.c.shirt) {
      m.isPickable = true
      m.metadata = { ...(m.metadata ?? {}), colleague: MANAGER.id }
    }
    this.place()
  }

  get walking() {
    return this.path.length > 0
  }

  /** La place directement (changement de salle). */
  placeAt(at: P2, yaw: number) {
    this.path = []
    this.pos = [at[0], at[1]]
    this.yaw = yaw
    this.place()
  }

  walkTo(to: P2) {
    this.path = findPath(NAV, this.pos, to)
  }

  /** Distance au point (x, z). */
  dist(x: number, z: number) {
    return Math.hypot(this.pos[0] - x, this.pos[1] - z)
  }

  update(dt: number, player: { x: number; z: number }) {
    let moving = false
    let budget = WALK_SPEED * dt
    while (budget > 0 && this.path.length) {
      const t = this.path[0]!
      const dx = t[0] - this.pos[0]
      const dz = t[1] - this.pos[1]
      const d = Math.hypot(dx, dz)
      if (d > 0.01) this.yaw = turnToward(this.yaw, Math.atan2(dx, dz), dt * TURN)
      if (d <= budget) {
        this.pos = [t[0], t[1]]
        this.path.shift()
        budget -= d
      } else {
        this.pos = [this.pos[0] + (dx / d) * budget, this.pos[1] + (dz / d) * budget]
        budget = 0
      }
      moving = true
    }
    // À l'arrêt, elle se tourne vers le joueur s'il est proche.
    if (!moving && this.dist(player.x, player.z) < 5)
      this.yaw = turnToward(this.yaw, Math.atan2(player.x - this.pos[0], player.z - this.pos[1]), dt * 3)
    this.walkAmt += ((moving ? 1 : 0) - this.walkAmt) * Math.min(1, dt * 6)
    if (moving) this.phase += (dt * WALK_SPEED * Math.PI * 2) / STRIDE
    poseWalk(this.c, this.phase, this.walkAmt)
    this.place()
  }

  private place() {
    this.c.root.position.set(this.pos[0], 0, this.pos[1])
    this.c.root.rotation.y = this.yaw
  }
}
