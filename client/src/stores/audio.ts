import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { setLevels } from '@/audio/context'

const KEY = 'oss-audio'

export interface AudioSettings {
  muted: boolean
  /** Volumes de 0 à 1 ; volume effectif d'un canal = général × canal. */
  master: number
  sfx: number
  ambience: number
  /** Couper le son quand l'onglet du jeu est en arrière-plan. */
  bgMute: boolean
}

export const DEFAULT_AUDIO: AudioSettings = { muted: false, master: 0.8, sfx: 0.8, ambience: 0.5, bgMute: true }

function load(): AudioSettings {
  try {
    return { ...DEFAULT_AUDIO, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<AudioSettings>) }
  } catch {
    return { ...DEFAULT_AUDIO }
  }
}

/** Réglages du son (gardés sur le poste) : coupure (touche M), volumes, coupure en arrière-plan. */
export const useAudioStore = defineStore('audio', () => {
  const s = load()
  const muted = ref(s.muted)
  const master = ref(s.master)
  const sfx = ref(s.sfx)
  const ambience = ref(s.ambience)
  const bgMute = ref(s.bgMute)
  const hidden = ref(typeof document !== 'undefined' && document.hidden)
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => (hidden.value = document.hidden))

  watch(
    [muted, master, sfx, ambience, bgMute, hidden],
    () => {
      setLevels({ muted: muted.value || (bgMute.value && hidden.value), master: master.value, sfx: sfx.value, ambience: ambience.value })
      try {
        localStorage.setItem(KEY, JSON.stringify({ muted: muted.value, master: master.value, sfx: sfx.value, ambience: ambience.value, bgMute: bgMute.value }))
      } catch {
        // stockage indisponible (navigation privée) : réglage pour la session seulement
      }
    },
    { immediate: true },
  )

  function toggleMute() {
    muted.value = !muted.value
  }
  function apply(next: Omit<AudioSettings, 'muted'>) {
    master.value = next.master
    sfx.value = next.sfx
    ambience.value = next.ambience
    bgMute.value = next.bgMute
  }

  return { muted, master, sfx, ambience, bgMute, toggleMute, apply }
})
