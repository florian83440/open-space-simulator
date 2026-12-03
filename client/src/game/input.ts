/** Touches de déplacement maintenues (ZQSD / flèches, Maj pour courir). */
export interface MoveKeys {
  f: boolean
  b: boolean
  l: boolean
  r: boolean
  run: boolean
}

/** Touches de regard maintenues : A/E tournent à gauche / à droite. */
export interface CamKeys {
  a: boolean
  e: boolean
}

export interface InputHandlers {
  /** Une UI (poste, chat) capte les entrées. */
  isUiOpen(): boolean
  onEscape(): void
  onInteract(): void
  onChat(): void
  /** Touche de la barre rapide (1 à 6), active aussi quand le téléphone ou le sac est ouvert. */
  onItem(slot: number): void
  /** I : ouvrir / fermer le sac. */
  onBag(): void
  /** T : sortir / ranger le téléphone. */
  onPhone(): void
  /** M : couper / remettre le son. */
  onMute(): void
  /** Touche de déplacement enfoncée (se lever si on est assis). */
  onMove(): void
}

const MOVE_MAP: Record<string, keyof MoveKeys> = {
  z: 'f', arrowup: 'f', s: 'b', arrowdown: 'b', q: 'l', arrowleft: 'l', d: 'r', arrowright: 'r', shift: 'run',
}
const CAM_MAP: Record<string, keyof CamKeys> = { a: 'a', e: 'e' }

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
  readonly move: MoveKeys = { f: false, b: false, l: false, r: false, run: false }
  readonly cam: CamKeys = { a: false, e: false }

  constructor(private readonly h: InputHandlers) {
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
  }

  /** Relâche toutes les touches (à l'ouverture d'une UI). */
  reset() {
    this.move.f = this.move.b = this.move.l = this.move.r = this.move.run = false
    this.cam.a = this.cam.e = false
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
    if (!isTyping()) {
      if (k >= '1' && k <= '6' && k.length === 1) return this.h.onItem(Number(k))
      if (k === 'i') return this.h.onBag()
      if (k === 't') return this.h.onPhone()
      if (k === 'm') return this.h.onMute()
    }
    if (isTyping() || this.h.isUiOpen()) return
    const m = MOVE_MAP[k]
    if (m) {
      this.move[m] = true
      if (m !== 'run') this.h.onMove()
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
