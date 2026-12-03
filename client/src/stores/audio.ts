import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { setLevels } from '@/audio/context'

const KEY = 'oss-audio'

interface Saved {
  muted: boolean
  sfx: number
  ambience: number
}

function load(): Saved {
  try {
    return { muted: false, sfx: 0.8, ambience: 0.5, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Saved>) }
  } catch {
    return { muted: false, sfx: 0.8, ambience: 0.5 }
  }
}

/** Réglages du son (gardés sur le poste) : coupure (touche M), volume des effets et de l'ambiance. */
export const useAudioStore = defineStore('audio', () => {
  const s = load()
  const muted = ref(s.muted)
  const sfx = ref(s.sfx)
  const ambience = ref(s.ambience)

  watch(
    [muted, sfx, ambience],
    () => {
      setLevels({ muted: muted.value, sfx: sfx.value, ambience: ambience.value })
      try {
        localStorage.setItem(KEY, JSON.stringify({ muted: muted.value, sfx: sfx.value, ambience: ambience.value }))
      } catch {
        // stockage indisponible (navigation privée) : réglage pour la session seulement
      }
    },
    { immediate: true },
  )

  function toggleMute() {
    muted.value = !muted.value
  }

  return { muted, sfx, ambience, toggleMute }
})
