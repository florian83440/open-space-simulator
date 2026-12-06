import { FreeCamera, Vector3, type Scene } from '@/game/babylon'
import type { CamKeys } from '../input'

const MOUSE_SENSITIVITY = 0.0022
const KEY_TURN_SPEED = 2.2
const PITCH_LIMIT = 1.45
/** Champ de vision vertical (rad) : ~65°, confortable en vue subjective. */
const FOV = 1.13
/**
 * Chrome/Edge sous Windows renvoient parfois en pointer lock un movementX/Y aberrant (centaines de
 * px d'un coup) pendant un mouvement rapide : la vue « saute ». Un écart isolé au-delà de ce seuil,
 * sans commune mesure avec le mouvement précédent, est ignoré.
 */
const SPIKE_PX = 200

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
  /** Amplitude du dernier mouvement souris accepté (filtre des pics). */
  private lastMove = 0
  /** Ignore le premier mouvement après la prise du pointeur (souvent un saut). */
  private skipNext = false

  constructor(
    scene: Scene,
    private readonly canvas: HTMLCanvasElement,
    private readonly isUiOpen: () => boolean,
    private readonly onLockChange: (locked: boolean) => void,
    /** Réglages de la souris (paramètres) : facteur de sensibilité, axe vertical inversé. */
    private readonly mouse: () => { factor: number; invertY: boolean } = () => ({ factor: 1, invertY: false }),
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
    if (this.isUiOpen() || this.locked) return
    // Entrée brute (sans accélération Windows) : évite les sauts de movementX de Chrome.
    // Repli sur le pointer lock classique si le navigateur ou l'OS ne la gère pas.
    const canvas = this.canvas as unknown as {
      requestPointerLock(options?: { unadjustedMovement?: boolean }): Promise<void> | void
    }
    try {
      const req = canvas.requestPointerLock({ unadjustedMovement: true })
      if (req && typeof req.catch === 'function') req.catch(() => this.canvas.requestPointerLock())
    } catch {
      this.canvas.requestPointerLock()
    }
  }

  private onPointerMove = (e: PointerEvent) => {
    if (!this.locked || this.isUiOpen()) return
    const dx = e.movementX
    const dy = e.movementY
    if (this.skipNext) {
      this.skipNext = false
      return
    }
    const move = Math.max(Math.abs(dx), Math.abs(dy))
    if (move > SPIKE_PX && move > this.lastMove * 4 + 40) {
      this.lastMove = 0 // un vrai geste très rapide repasse dès le mouvement suivant
      return
    }
    this.lastMove = move
    const { factor, invertY } = this.mouse()
    const k = MOUSE_SENSITIVITY * factor
    this.yaw += dx * k
    this.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.pitch + (invertY ? -dy : dy) * k))
  }

  private onPointerLockChange = () => {
    if (this.locked) {
      this.skipNext = true
      this.lastMove = 0
    }
    this.onLockChange(this.locked)
  }
}
