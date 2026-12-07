import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { DEFAULT_KEYS, keyLabel, keyText, withDefaults, type KeyAction, type KeyBindings } from '@/logic/keys'

const KEY = 'oss-settings'

/** Réglages du jeu, propres au poste (pas au compte) : commandes, souris, aides de touches. */
export interface GameSettings {
  keys: KeyBindings
  /** 1 à 100, 50 = sensibilité d'origine. */
  mouseSensitivity: number
  invertY: boolean
  /** Touches affichées dans l'ATH (prompt « assis », raccourcis). */
  keyHints: boolean
  /** Images par seconde maximum de la scène 3D (0 = sans limite). Moins = moins de charge pour la machine. */
  maxFps: number
}

export const FPS_CHOICES = [30, 60, 0] as const

export const DEFAULT_SETTINGS: GameSettings = { keys: { ...DEFAULT_KEYS }, mouseSensitivity: 50, invertY: false, keyHints: true, maxFps: 30 }

function load(): GameSettings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<GameSettings>
    const sens = Number(s.mouseSensitivity)
    return {
      keys: withDefaults(s.keys as Partial<Record<string, unknown>> | undefined),
      mouseSensitivity: Number.isFinite(sens) ? Math.min(100, Math.max(1, Math.round(sens))) : 50,
      invertY: s.invertY === true,
      keyHints: s.keyHints !== false,
      maxFps: (FPS_CHOICES as readonly number[]).includes(Number(s.maxFps)) ? Number(s.maxFps) : DEFAULT_SETTINGS.maxFps,
    }
  } catch {
    return structuredClone(DEFAULT_SETTINGS)
  }
}

export const useSettingsStore = defineStore('settings', () => {
  const s = load()
  const keys = ref<KeyBindings>(s.keys)
  const mouseSensitivity = ref(s.mouseSensitivity)
  const invertY = ref(s.invertY)
  const keyHints = ref(s.keyHints)
  const maxFps = ref(s.maxFps)
  /** Noms des touches selon la disposition réelle du clavier (navigateur, ou relevés à l'appui). */
  const layout = ref<Record<string, string>>({})

  // Chrome / Edge donnent la disposition du clavier : « Z » s'affiche « W » sur un clavier QWERTY.
  const kb = (navigator as unknown as { keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> } }).keyboard
  kb?.getLayoutMap?.()
    .then((m) => (layout.value = { ...Object.fromEntries(m), ...layout.value }))
    .catch(() => {})

  watch(
    [keys, mouseSensitivity, invertY, keyHints, maxFps],
    () => {
      try {
        localStorage.setItem(KEY, JSON.stringify({ keys: keys.value, mouseSensitivity: mouseSensitivity.value, invertY: invertY.value, keyHints: keyHints.value, maxFps: maxFps.value }))
      } catch {
        // stockage indisponible (navigation privée) : réglages pour la session seulement
      }
    },
    { deep: true },
  )

  const label = (a: KeyAction) => keyLabel(keys.value[a], layout.value)
  /** Remplace les repères `[[action]]` d'un texte par la touche choisie. */
  const text = (t: string) => keyText(t, label)
  /** Retient le nom affiché d'une touche pressée (disposition inconnue du navigateur). */
  function learn(code: string, key: string) {
    if (key.length === 1 && key.trim() && !layout.value[code]) layout.value = { ...layout.value, [code]: key }
  }
  /** Facteur appliqué à la rotation de la caméra à la souris (1 à 50 → 1). */
  const mouseFactor = () => (mouseSensitivity.value / 50) ** 1.5

  function apply(next: GameSettings) {
    keys.value = { ...next.keys }
    mouseSensitivity.value = next.mouseSensitivity
    invertY.value = next.invertY
    keyHints.value = next.keyHints
    maxFps.value = next.maxFps
  }
  const snapshot = (): GameSettings => ({ keys: { ...keys.value }, mouseSensitivity: mouseSensitivity.value, invertY: invertY.value, keyHints: keyHints.value, maxFps: maxFps.value })

  return { keys, mouseSensitivity, invertY, keyHints, maxFps, layout, label, text, learn, mouseFactor, apply, snapshot }
})
