import { CreateBox, Vector3, type Mesh } from '@/game/babylon'
import type { Builder } from '../world/builder'
import type { Desk } from '../world/desks'
import type { MoveKeys } from '../input'
import { createCharacter, poseSeated, poseWalk, SEATED_Y, type Character } from './avatar'
import type { ThirdPersonCamera } from './camera'

const SPEED = 5.2
const COLLIDER_Y = 0.85
const TURN_SPEED = 12

/**
 * Avatar du joueur : déplacement relatif à la caméra avec collisions (ellipsoïde invisible),
 * animation de marche, assise à un poste.
 */
export class PlayerController {
  readonly character: Character
  private readonly collider: Mesh
  private walkPhase = 0
  private desk: Desk | null = null

  constructor(b: Builder, spawnX: number, spawnZ: number, color: string) {
    this.character = createCharacter(b, color)
    this.character.root.position.set(spawnX, 0, spawnZ)
    const col = CreateBox('col', { width: 0.6, height: 1.7, depth: 0.6 }, b.scene)
    col.position.set(spawnX, COLLIDER_Y, spawnZ)
    col.isVisible = false
    col.checkCollisions = true
    col.ellipsoid = new Vector3(0.4, 0.85, 0.4)
    this.collider = col
  }

  get position(): Vector3 {
    return this.character.root.position
  }

  get facingY(): number {
    return this.character.root.rotation.y
  }

  get seated(): boolean {
    return this.desk !== null
  }

  /** Place le joueur debout à (x, z) — debug, puis position imposée par le serveur (V4). */
  teleport(x: number, z: number) {
    this.standUp()
    this.collider.position.set(x, COLLIDER_Y, z)
    this.character.root.position.set(x, 0, z)
  }

  sitAt(d: Desk) {
    this.desk = d
    d.occupied = true
    this.collider.position.set(d.chairX, COLLIDER_Y, d.chairZ)
    this.placeSeated(d)
  }

  /** Se lève et libère le poste ; le joueur réapparaît au point d'interaction. */
  standUp() {
    const d = this.desk
    if (!d) return
    d.occupied = false
    this.collider.position.set(d.ix, COLLIDER_Y, d.iz)
    this.character.root.position.y = 0
    poseWalk(this.character.parts, 0)
    this.desk = null
  }

  /** Une frame de déplacement. Renvoie vrai si le perso marche. */
  update(dt: number, keys: MoveKeys, cam: ThirdPersonCamera, inputEnabled: boolean): boolean {
    const root = this.character.root
    const move = Vector3.Zero()
    if (inputEnabled) {
      const fwd = cam.flatForward()
      const right = cam.flatRight()
      if (keys.f) move.addInPlace(fwd)
      if (keys.b) move.subtractInPlace(fwd)
      if (keys.r) move.addInPlace(right)
      if (keys.l) move.subtractInPlace(right)
    }
    const moving = move.lengthSquared() > 0.001
    if (moving) {
      move.normalize()
      this.collider.moveWithCollisions(move.scale(SPEED * dt))
      const targetY = Math.atan2(move.x, move.z)
      const dy = Math.atan2(Math.sin(targetY - root.rotation.y), Math.cos(targetY - root.rotation.y))
      root.rotation.y += dy * Math.min(1, dt * TURN_SPEED)
      this.walkPhase += dt * 10
    } else {
      this.walkPhase *= 0.8
    }

    if (this.desk) {
      this.placeSeated(this.desk)
    } else {
      root.position.set(this.collider.position.x, 0, this.collider.position.z)
      poseWalk(this.character.parts, moving ? Math.sin(this.walkPhase) * 0.5 : 0)
    }
    return moving
  }

  private placeSeated(d: Desk) {
    const root = this.character.root
    root.position.set(d.chairX, SEATED_Y, d.chairZ)
    root.rotation.y = d.faceY
    poseSeated(this.character.parts)
  }
}
