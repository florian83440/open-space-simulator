import { FreeCamera, Vector3, type Scene } from '@/game/babylon'
import type { CamKeys } from '../input'

const MOUSE_SENSITIVITY = 0.0022
const KEY_TURN_SPEED = 2.2
const PITCH_LIMIT = 1.45
/** Champ de vision vertical (rad) : ~65°, confortable en vue subjective. */
const FOV = 1.13

/**
 * Caméra subjective (vue à hauteur des yeux). Souris en pointer lock = regarder ; A/E tournent
 * au clavier. Aucune réaction quand une UI est ouverte.
 */
export class FirstPersonCamera {
  readonly camera: FreeCamera
  /** Cap horizontal (0 = regarde vers +z). */
  yaw = 0
  /** Inclinaison (positif = regarde vers le bas). */
  pitch = 0

  constructor(
    scene: Scene,
    private readonly canvas: HTMLCanvasElement,
    private readonly isUiOpen: () => boolean,
    private readonly onLockChange: (locked: boolean) => void,
  ) {
    const cam = new FreeCamera('eye', Vector3.Zero(), scene)
    cam.inputs.clear() // déplacements gérés par le contrôleur du joueur
    cam.minZ = 0.05
    cam.maxZ = 900 // la ville au loin (brume jusqu’à 760 m)
    cam.fov = FOV
    scene.activeCamera = cam
    this.camera = cam

    canvas.addEventListener('click', this.onClick)
    canvas.addEventListener('pointermove', this.onPointerMove)
    document.addEventListener('pointerlockchange', this.onPointerLockChange)
  }

  get locked() {
    return document.pointerLockElement === this.canvas
  }

  /** Rend la souris (à l'ouverture d'une UI). */
  releasePointer() {
    if (document.pointerLockElement) document.exitPointerLock()
  }

  lookAt(yaw: number, pitch: number) {
    this.yaw = yaw
    this.pitch = pitch
  }

  /** Direction « avant » à plat (pour les déplacements). */
  forward(): Vector3 {
    return new Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw))
  }

  right(): Vector3 {
    return new Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw))
  }

  applyKeys(dt: number, keys: CamKeys) {
    if (keys.a) this.yaw -= KEY_TURN_SPEED * dt
    if (keys.e) this.yaw += KEY_TURN_SPEED * dt
  }

  /** Place l'œil et applique l'orientation. */
  place(eye: Vector3) {
    this.camera.position.copyFrom(eye)
    this.camera.rotation.set(this.pitch, this.yaw, 0)
  }

  dispose() {
    this.canvas.removeEventListener('click', this.onClick)
    this.canvas.removeEventListener('pointermove', this.onPointerMove)
    document.removeEventListener('pointerlockchange', this.onPointerLockChange)
  }

  private onClick = () => {
    if (!this.isUiOpen() && !this.locked) this.canvas.requestPointerLock()
  }

  private onPointerMove = (e: PointerEvent) => {
    if (!this.locked || this.isUiOpen()) return
    this.yaw += e.movementX * MOUSE_SENSITIVITY
    this.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.pitch + e.movementY * MOUSE_SENSITIVITY))
  }

  private onPointerLockChange = () => this.onLockChange(this.locked)
}
