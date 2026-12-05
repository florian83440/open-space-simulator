import { CreateBox, Vector3, type Mesh, type Scene } from '@/game/babylon'
import type { Seat } from '../world/seats'
import type { MoveKeys } from '../input'

const WALK_SPEED = 3.4
const RUN_SPEED = 5.6
/** Réactivité de l'accélération / du freinage (1/s). */
const ACCEL = 12
const EYE_HEIGHT = 1.65
/** Hauteur de l'œil au-dessus de l'assise. */
const SEATED_EYE_ABOVE_SEAT = 0.74
const COLLIDER_Y = 0.85
const BOB_AMPLITUDE = 0.035
const BOB_FREQ = 2.1

/**
 * Corps du joueur en vue subjective : capsule de collision invisible, déplacement relatif au
 * regard avec inertie, balancement de tête, assise aux postes.
 */
export class PlayerController {
  private readonly collider: Mesh
  private readonly velocity = Vector3.Zero()
  private bobPhase = 0
  private bobAmount = 0
  private seatRef: Seat | null = null

  constructor(scene: Scene, spawnX: number, spawnZ: number) {
    const col = CreateBox('player', { width: 0.6, height: 1.7, depth: 0.6 }, scene)
    col.position.set(spawnX, COLLIDER_Y, spawnZ)
    col.isVisible = false
    col.isPickable = false
    col.checkCollisions = true
    col.ellipsoid = new Vector3(0.32, 0.85, 0.32)
    this.collider = col
  }

  /** Position au sol (x, 0, z). */
  get position(): Vector3 {
    return new Vector3(this.collider.position.x, 0, this.collider.position.z)
  }

  get seated(): boolean {
    return this.seatRef !== null
  }

  /** Place occupée (null debout). */
  get seat(): Seat | null {
    return this.seatRef
  }

  /** Place le joueur debout à (x, z) — debug, puis position imposée par le serveur (V4). */
  teleport(x: number, z: number) {
    this.standUp()
    this.collider.position.set(x, COLLIDER_Y, z)
    this.velocity.setAll(0)
  }

  sitAt(d: Seat) {
    this.standUp()
    this.seatRef = d
    d.occupied = true
    this.collider.position.set(d.chairX, COLLIDER_Y, d.chairZ)
    this.velocity.setAll(0)
  }

  /** Se lève et libère la place ; le joueur se retrouve debout à côté. */
  standUp() {
    const d = this.seatRef
    if (!d) return
    d.occupied = false
    this.collider.position.set(d.ix, COLLIDER_Y, d.iz)
    this.seatRef = null
  }

  /** Une frame de déplacement selon le regard (forward/right à plat). Renvoie la position de l'œil. */
  update(dt: number, keys: MoveKeys, forward: Vector3, right: Vector3, inputEnabled: boolean): Vector3 {
    if (this.seatRef) return this.seatedEye(this.seatRef)

    const wish = Vector3.Zero()
    if (inputEnabled) {
      if (keys.f) wish.addInPlace(forward)
      if (keys.b) wish.subtractInPlace(forward)
      if (keys.r) wish.addInPlace(right)
      if (keys.l) wish.subtractInPlace(right)
    }
    if (wish.lengthSquared() > 0.001) wish.normalize().scaleInPlace(keys.run ? RUN_SPEED : WALK_SPEED)
    const k = 1 - Math.exp(-ACCEL * dt)
    this.velocity.addInPlace(wish.subtract(this.velocity).scale(k))
    const speed = this.velocity.length()
    if (speed > 0.02) {
      this.collider.moveWithCollisions(this.velocity.scale(dt))
      // Le glissement de l'ellipsoïde sur une arête peut le soulever : on reste au sol.
      this.collider.position.y = COLLIDER_Y
    } else this.velocity.setAll(0)

    // Balancement de tête proportionnel à la vitesse
    this.bobAmount += (Math.min(1, speed / WALK_SPEED) - this.bobAmount) * Math.min(1, dt * 8)
    this.bobPhase += dt * BOB_FREQ * Math.PI * 2 * (speed / WALK_SPEED)
    const bob = Math.abs(Math.sin(this.bobPhase)) * BOB_AMPLITUDE * this.bobAmount
    const p = this.collider.position
    return new Vector3(p.x, EYE_HEIGHT - BOB_AMPLITUDE * 0.5 * this.bobAmount + bob, p.z)
  }

  /** Assis : œil au-dessus de l'assise, légèrement penché vers l'avant. */
  private seatedEye(d: Seat): Vector3 {
    const lean = 0.12
    return new Vector3(d.chairX + Math.sin(d.faceY) * lean, d.seatTop + SEATED_EYE_ABOVE_SEAT, d.chairZ + Math.cos(d.faceY) * lean)
  }
}
