/** Touches de déplacement maintenues (ZQSD / flèches). */
export interface MoveKeys {
  f: boolean
  b: boolean
  l: boolean
  r: boolean
}

/** Touches caméra maintenues : A/E rotation, R/F zoom. */
export interface CamKeys {
  a: boolean
  e: boolean
  zoomIn: boolean
  zoomOut: boolean
}

export interface InputHandlers {
  /** Une UI (poste, chat) capte les entrées. */
  isUiOpen(): boolean
  onEscape(): void
  onInteract(): void
  onChat(): void
}

const MOVE_MAP: Record<string, keyof MoveKeys> = {
  z: 'f', arrowup: 'f', s: 'b', arrowdown: 'b', q: 'l', arrowleft: 'l', d: 'r', arrowright: 'r',
}
const CAM_MAP: Record<string, keyof CamKeys> = { a: 'a', e: 'e', r: 'zoomIn', f: 'zoomOut' }

/** Vrai si l'utilisateur tape dans un champ : aucun raccourci ne doit se déclencher. */
export function isTyping(): boolean {
  const a = document.activeElement
  return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')
}

/**
 * Clavier global du jeu. Échap ferme l'UI ouverte ; tout le reste est ignoré pendant la saisie ou
 * quand une UI est ouverte (feutrage des entrées).
 */
export class KeyboardInput {
  readonly move: MoveKeys = { f: false, b: false, l: false, r: false }
  readonly cam: CamKeys = { a: false, e: false, zoomIn: false, zoomOut: false }

  constructor(private readonly h: InputHandlers) {
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
  }

  /** Relâche toutes les touches (à l'ouverture d'une UI). */
  reset() {
    this.move.f = this.move.b = this.move.l = this.move.r = false
    this.cam.a = this.cam.e = this.cam.zoomIn = this.cam.zoomOut = false
  }

  dispose() {
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
  }

  private onKeyDown = (ev: KeyboardEvent) => {
    const k = ev.key.toLowerCase()
    if (k === 'escape') {
      this.h.onEscape()
      return
    }
    if (isTyping() || this.h.isUiOpen()) return
    const m = MOVE_MAP[k]
    if (m) {
      this.move[m] = true
      if (k.startsWith('arrow')) ev.preventDefault()
      return
    }
    const c = CAM_MAP[k]
    if (c) this.cam[c] = true
    else if (k === 'g') this.h.onInteract()
    else if (k === 'h') this.h.onChat()
  }

  private onKeyUp = (ev: KeyboardEvent) => {
    const k = ev.key.toLowerCase()
    const m = MOVE_MAP[k]
    if (m) this.move[m] = false
    const c = CAM_MAP[k]
    if (c) this.cam[c] = false
  }
}
