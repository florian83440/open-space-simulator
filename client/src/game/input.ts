import { actionFor, type KeyAction, type KeyBindings } from '@/logic/keys'

/** Touches de déplacement maintenues (ZQSD / flèches, Maj pour courir : réaffectables). */
export interface MoveKeys {
  f: boolean
  b: boolean
  l: boolean
  r: boolean
  run: boolean
}

/** Touches de regard maintenues : A/E (par défaut) tournent à gauche / à droite. */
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
  /** Affectation des touches (paramètres), lue à chaque appui. */
  bindings(): KeyBindings
  /** Une touche a été pressée : retient son nom affiché (disposition du clavier). */
  learn?(code: string, key: string): void
}

/** Flèches : déplacement fixe, en plus des touches réaffectables. */
const ARROWS: Record<string, keyof MoveKeys> = { ArrowUp: 'f', ArrowDown: 'b', ArrowLeft: 'l', ArrowRight: 'r' }
const MOVE_ACTIONS: Partial<Record<KeyAction, keyof MoveKeys>> = { fwd: 'f', back: 'b', left: 'l', right: 'r', run: 'run' }
const CAM_ACTIONS: Partial<Record<KeyAction, keyof CamKeys>> = { turnLeft: 'a', turnRight: 'e' }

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
    if (ev.key === 'Escape') {
      this.h.onEscape()
      return
    }
    const typing = isTyping()
    const action = actionFor(this.h.bindings(), ev.code)
    if (!typing) {
      this.h.learn?.(ev.code, ev.key)
      // Barre rapide : position physique (sur AZERTY, la rangée du haut donne « & é " … » sans Maj).
      const slot = /^(?:Digit|Numpad)([1-6])$/.exec(ev.code)
      if (slot) return this.h.onItem(Number(slot[1]))
      if (action === 'bag') return this.h.onBag()
      if (action === 'phone') return this.h.onPhone()
      if (action === 'mute') return this.h.onMute()
    }
    // Le chat s'ouvre aussi devant un écran (poste, portable), tant qu'on n'écrit pas dans un champ.
    if (!typing && action === 'chat') return this.h.onChat()
    if (typing || this.h.isUiOpen()) return
    const m = ARROWS[ev.code] ?? (action ? MOVE_ACTIONS[action] : undefined)
    if (m) {
      this.move[m] = true
      if (m !== 'run') this.h.onMove()
      if (ev.code.startsWith('Arrow')) ev.preventDefault()
      return
    }
    const c = action ? CAM_ACTIONS[action] : undefined
    if (c) this.cam[c] = true
    else if (action === 'interact') this.h.onInteract()
  }

  private onKeyUp = (ev: KeyboardEvent) => {
    const action = actionFor(this.h.bindings(), ev.code)
    const m = ARROWS[ev.code] ?? (action ? MOVE_ACTIONS[action] : undefined)
    if (m) this.move[m] = false
    const c = action ? CAM_ACTIONS[action] : undefined
    if (c) this.cam[c] = false
  }
}
