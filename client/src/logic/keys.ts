// Commandes du clavier réaffectables (pur, sans navigateur).
// Une touche est enregistrée par son code PHYSIQUE (`KeyboardEvent.code`) : la position est la même en
// AZERTY et en QWERTY ; seul le nom affiché change (`keyLabel`).

export type KeyAction = 'fwd' | 'back' | 'left' | 'right' | 'run' | 'turnLeft' | 'turnRight' | 'interact' | 'chat' | 'bag' | 'phone' | 'mute'

export type KeyBindings = Record<KeyAction, string>

export interface KeyActionInfo {
  id: KeyAction
  label: string
  group: 'Déplacement' | 'Caméra' | 'Actions' | 'ATH' | 'Système'
}

/** Ordre d'affichage dans les paramètres. */
export const KEY_ACTIONS: readonly KeyActionInfo[] = [
  { id: 'fwd', label: 'Avancer', group: 'Déplacement' },
  { id: 'back', label: 'Reculer', group: 'Déplacement' },
  { id: 'left', label: 'Gauche', group: 'Déplacement' },
  { id: 'right', label: 'Droite', group: 'Déplacement' },
  { id: 'run', label: 'Courir', group: 'Déplacement' },
  { id: 'turnLeft', label: 'Tourner à gauche', group: 'Caméra' },
  { id: 'turnRight', label: 'Tourner à droite', group: 'Caméra' },
  { id: 'interact', label: 'Interagir · parler · se lever', group: 'Actions' },
  { id: 'chat', label: 'Chat', group: 'Actions' },
  { id: 'bag', label: 'Sac', group: 'ATH' },
  { id: 'phone', label: 'Téléphone', group: 'ATH' },
  { id: 'mute', label: 'Couper le son', group: 'Système' },
]

/** Touches par défaut (positions d'un clavier AZERTY : Z Q S D, A/E pour tourner, G pour interagir…). */
export const DEFAULT_KEYS: KeyBindings = {
  fwd: 'KeyW',
  back: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  run: 'ShiftLeft',
  turnLeft: 'KeyQ',
  turnRight: 'KeyE',
  interact: 'KeyG',
  chat: 'KeyH',
  bag: 'KeyI',
  phone: 'KeyT',
  mute: 'Semicolon',
}

/** Touches fixes, affichées dans les paramètres mais non réaffectables. */
export const FIXED_KEYS: readonly { keys: string; label: string }[] = [
  { keys: '1 – 6', label: 'Barre rapide' },
  { keys: '↑ ↓ ← →', label: 'Se déplacer (en plus des touches ci-dessus)' },
  { keys: 'F1', label: 'Guide « Que faire ? »' },
  { keys: 'Échap', label: 'Fermer · retour' },
]

/** Codes réservés aux touches fixes : on ne peut pas les affecter à une action. */
export function isReservedCode(code: string): boolean {
  return code === 'Escape' || code === 'F1' || code.startsWith('Arrow') || /^(Digit|Numpad)[1-6]$/.test(code)
}

/** Maj, Ctrl et Alt de droite valent ceux de gauche. */
export function normalizeCode(code: string): string {
  return /^(Shift|Control|Alt|Meta)Right$/.test(code) ? code.replace(/Right$/, 'Left') : code
}

/**
 * Affecte `code` à `action`. Si une autre action l'utilisait déjà, les deux échangent leurs touches :
 * jamais deux actions sur la même touche. Renvoie de nouvelles affectations (ou les mêmes si refusé).
 */
export function rebind(keys: KeyBindings, action: KeyAction, rawCode: string): KeyBindings {
  const code = normalizeCode(rawCode)
  if (isReservedCode(code)) return keys
  const next = { ...keys }
  const taken = (Object.keys(next) as KeyAction[]).find((a) => a !== action && next[a] === code)
  if (taken) next[taken] = keys[action]
  next[action] = code
  return next
}

/** Action déclenchée par une touche (code physique), ou null. */
export function actionFor(keys: KeyBindings, rawCode: string): KeyAction | null {
  const code = normalizeCode(rawCode)
  return (Object.keys(keys) as KeyAction[]).find((a) => keys[a] === code) ?? null
}

/** Complète des affectations enregistrées (version précédente, action ajoutée) avec les valeurs par défaut. */
export function withDefaults(saved: Partial<Record<string, unknown>> | null | undefined): KeyBindings {
  const out = { ...DEFAULT_KEYS }
  if (!saved) return out
  for (const a of Object.keys(out) as KeyAction[]) {
    const v = saved[a]
    if (typeof v === 'string' && v && !isReservedCode(v)) out[a] = v
  }
  // Une sauvegarde abîmée ne doit pas laisser deux actions sur la même touche.
  const seen = new Set<string>()
  for (const a of Object.keys(out) as KeyAction[]) {
    if (seen.has(out[a])) out[a] = DEFAULT_KEYS[a]
    seen.add(out[a])
  }
  return seen.size === Object.keys(out).length ? out : { ...DEFAULT_KEYS }
}

const SPECIAL: Record<string, string> = {
  ShiftLeft: 'Maj',
  ControlLeft: 'Ctrl',
  AltLeft: 'Alt',
  MetaLeft: 'Win',
  Space: 'Espace',
  Tab: 'Tab',
  Enter: 'Entrée',
  Backspace: 'Retour',
  CapsLock: 'Verr. maj',
  Insert: 'Inser',
  Delete: 'Suppr',
  Home: 'Début',
  End: 'Fin',
  PageUp: 'Pg préc.',
  PageDown: 'Pg suiv.',
}

/** Disposition AZERTY (claviers de la salle) : nom de la touche à chaque position. */
const AZERTY: Record<string, string> = {
  KeyQ: 'A', KeyW: 'Z', KeyA: 'Q', KeyZ: 'W', Semicolon: 'M', KeyM: ',', Comma: ';', Period: ':', Slash: '!',
  BracketLeft: '^', BracketRight: '$', Quote: 'ù', Backslash: '*', Backquote: '²', Minus: ')', Equal: '=',
  Digit7: '7', Digit8: '8', Digit9: '9', Digit0: '0',
}

/**
 * Nom d'une touche pour l'affichage. `layout` : noms donnés par le navigateur (disposition réelle du
 * clavier) ou relevés quand le joueur a appuyé sur la touche ; à défaut, disposition AZERTY.
 */
export function keyLabel(code: string, layout?: ReadonlyMap<string, string> | Record<string, string>): string {
  if (SPECIAL[code]) return SPECIAL[code]
  const fromLayout = layout instanceof Map ? layout.get(code) : (layout as Record<string, string> | undefined)?.[code]
  if (fromLayout && fromLayout.trim()) return fromLayout.length === 1 ? fromLayout.toUpperCase() : fromLayout
  if (AZERTY[code]) return AZERTY[code]
  if (/^Key[A-Z]$/.test(code)) return code.slice(3)
  if (/^Digit\d$/.test(code)) return code.slice(5)
  if (/^Numpad\d$/.test(code)) return `Pavé ${code.slice(6)}`
  if (/^F\d{1,2}$/.test(code)) return code
  return code
}

/** Remplace les repères `[[action]]` d'un texte par le nom de la touche choisie (ex. « appuie sur [[interact]] »). */
export function keyText(text: string, label: (a: KeyAction) => string): string {
  return text.replace(/\[\[(\w+)\]\]/g, (m, id: string) => (id in DEFAULT_KEYS ? label(id as KeyAction) : m))
}
