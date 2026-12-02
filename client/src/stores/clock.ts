import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export const WEEK_DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'] as const
/** Début de journée de travail (minutes depuis minuit). */
export const DAY_START = 9 * 60

/**
 * Horloge de journée (locale pour l'instant : la V8 la mettra sur le serveur, commune à toutes
 * les entreprises). On joue le lundi ; l'heure démarre à 9 h et avance en temps réel.
 */
export const useClockStore = defineStore('clock', () => {
  const startedAt = Date.now()
  const now = ref(Date.now())
  setInterval(() => (now.value = Date.now()), 1000)

  const day = ref(0)
  /** Minutes depuis minuit dans la journée de jeu. */
  /** Secondes réelles écoulées depuis le début de la partie (supervision, SIEM). */
  const elapsed = computed(() => Math.floor((now.value - startedAt) / 1000))
  const minutes = computed(() => DAY_START + Math.floor(elapsed.value / 60))
  const label = computed(() => formatTime(minutes.value))
  const dayLabel = computed(() => WEEK_DAYS[day.value]!)

  return { day, elapsed, minutes, label, dayLabel }
})

export function formatTime(min: number): string {
  const h = Math.floor(min / 60)
  const m = Math.floor(min % 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}
