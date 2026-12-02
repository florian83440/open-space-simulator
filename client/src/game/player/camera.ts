import { ArcRotateCamera, Axis, Vector3, type Scene } from '@/game/babylon'
import type { CamKeys } from '../input'

const MOUSE_SENSITIVITY = 0.0026
const WHEEL_STEP = 0.8
const KEY_ROTATE_SPEED = 2.2
const KEY_ZOOM_SPEED = 10
/** Délai après un contrôle manuel avant que la caméra se recale dans le dos (ms). */
const MANUAL_GRACE_MS = 700
const RECENTER_SPEED = 1.8
const FOLLOW_SPEED = 14
const TARGET_HEIGHT = 1.1

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/**
 * Caméra 3ᵉ personne : au-dessus et derrière le perso, toujours centrée sur lui.
 * Souris (pointer lock) = orientation, molette = zoom ; se recale doucement dans le dos quand on
 * avance. Ne réagit pas quand une UI est ouverte.
 */
export class ThirdPersonCamera {
  readonly camera: ArcRotateCamera
  private lastManual = 0

  constructor(
    scene: Scene,
    private readonly canvas: HTMLCanvasElement,
    private readonly isUiOpen: () => boolean,
    start: Vector3,
  ) {
    const cam = new ArcRotateCamera('cam', -Math.PI / 2, 0.9, 9, new Vector3(start.x, TARGET_HEIGHT, start.z), scene)
    cam.lowerRadiusLimit = 5
    cam.upperRadiusLimit = 14
    cam.lowerBetaLimit = 0.55
    cam.upperBetaLimit = 1.25
    cam.checkCollisions = true
    cam.collisionRadius = new Vector3(0.6, 0.6, 0.6)
    scene.activeCamera = cam
    this.camera = cam

    canvas.addEventListener('click', this.onClick)
    canvas.addEventListener('pointermove', this.onPointerMove)
    canvas.addEventListener('wheel', this.onWheel, { passive: false })
  }

  /** Rend la souris (à l'ouverture d'une UI). */
  releasePointer() {
    if (document.pointerLockElement) document.exitPointerLock()
  }

  /** Direction « avant » de la caméra, à plat. */
  flatForward(): Vector3 {
    const f = this.camera.getDirection(Axis.Z)
    f.y = 0
    return f.normalize()
  }

  flatRight(): Vector3 {
    const r = this.camera.getDirection(Axis.X)
    r.y = 0
    return r.normalize()
  }

  /** Rotation / zoom au clavier (A/E, R/F). */
  applyKeys(dt: number, keys: CamKeys) {
    const c = this.camera
    if (keys.a) {
      c.alpha -= KEY_ROTATE_SPEED * dt
      this.lastManual = performance.now()
    }
    if (keys.e) {
      c.alpha += KEY_ROTATE_SPEED * dt
      this.lastManual = performance.now()
    }
    if (keys.zoomIn) c.radius = Math.max(c.lowerRadiusLimit!, c.radius - KEY_ZOOM_SPEED * dt)
    if (keys.zoomOut) c.radius = Math.min(c.upperRadiusLimit!, c.radius + KEY_ZOOM_SPEED * dt)
  }

  /**
   * Suit le perso. Quand il avance et que la caméra n'a pas été tournée récemment, elle se recale
   * dans son dos (la souris reste prioritaire).
   */
  follow(dt: number, pos: Vector3, facingY: number, moving: boolean, keys: CamKeys) {
    const c = this.camera
    if (!this.isUiOpen() && moving && performance.now() - this.lastManual > MANUAL_GRACE_MS && !keys.a && !keys.e) {
      const camF = c.getDirection(Axis.Z)
      const yaw = Math.atan2(camF.x, camF.z)
      c.alpha -= wrapAngle(facingY - yaw) * Math.min(1, dt * RECENTER_SPEED)
    }
    c.target = Vector3.Lerp(c.target, new Vector3(pos.x, TARGET_HEIGHT, pos.z), Math.min(1, dt * FOLLOW_SPEED))
  }

  dispose() {
    this.canvas.removeEventListener('click', this.onClick)
    this.canvas.removeEventListener('pointermove', this.onPointerMove)
    this.canvas.removeEventListener('wheel', this.onWheel)
  }

  private onClick = () => {
    if (!this.isUiOpen() && document.pointerLockElement !== this.canvas) this.canvas.requestPointerLock()
  }

  private onPointerMove = (e: PointerEvent) => {
    if (document.pointerLockElement !== this.canvas || this.isUiOpen()) return
    const c = this.camera
    c.alpha -= e.movementX * MOUSE_SENSITIVITY
    c.beta = Math.min(c.upperBetaLimit!, Math.max(c.lowerBetaLimit!, c.beta - e.movementY * MOUSE_SENSITIVITY))
    this.lastManual = performance.now()
  }

  private onWheel = (e: WheelEvent) => {
    if (this.isUiOpen()) return
    e.preventDefault()
    const c = this.camera
    c.radius = Math.min(c.upperRadiusLimit!, Math.max(c.lowerRadiusLimit!, c.radius + Math.sign(e.deltaY) * WHEEL_STEP))
  }
}
