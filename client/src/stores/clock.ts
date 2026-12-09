import { defineStore } from 'pinia'
import { occursOn } from '@/logic/recurrence'
import { computed, ref } from 'vue'
import { DAILY_REAL_SECONDS, DAY_REAL_SECONDS, gameClock, secondsAt, type TimeWindow } from '@/logic/clock'
import { useCalendarStore } from './calendar'

export const WEEK_DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'] as const
/** Début de journée de travail (minutes depuis minuit). */
export { DAY_START } from '@/logic/clock'
/** Sprint en cours (cf. « Sprint planning — sprint 12 » du calendrier). */
export const SPRINT = 12

/**
 * Horloge de journée (locale pour l'instant : la V8 la mettra sur le serveur, commune à toutes
 * les entreprises). Une journée (9 h → 18 h) dure 10 minutes réelles ; le daily, à l'heure du
 * calendrier, dure 1 min 30 réelle (le temps y ralentit). Lundi 9 h au lancement.
 */
export const useClockStore = defineStore('clock', () => {
  const calendar = useCalendarStore()
  /** Début de la partie (ms, horloge du serveur en partie en ligne). */
  const startedAt = ref(Date.now())
  /** Écart entre l'horloge du serveur et celle du poste (ms) : 0 en solo. */
  let skew = 0
  const now = ref(Date.now())
  // Pas de 250 ms : l'heure de jeu ne saute jamais une minute (rappels de réunion).
  setInterval(() => (now.value = Date.now() + skew), 250)
  /** Avance rapide (tests, démonstration). */
  const offset = ref(0)

  /** Horloge arrêtée (mode Campagne : le script la fait avancer d'un moment à l'autre) : seconde figée. */
  const paused = ref<number | null>(null)
  const running = computed(() => (now.value - startedAt.value) / 1000 + offset.value)
  /** Secondes réelles écoulées depuis le début de la partie (précises). */
  const realSeconds = computed(() => paused.value ?? running.value)
  /** Secondes réelles entières (supervision, SIEM, pipelines). */
  const elapsed = computed(() => Math.floor(realSeconds.value))

  /** Créneaux à durée réelle imposée du jour : les dailies du calendrier (1 min 30 chacun). */
  function windowsFor(d: number): TimeWindow[] {
    return calendar.events
      .filter((e) => e.type === 'daily' && occursOn(e, d))
      .map((e) => ({ start: e.start, duration: e.duration, real: DAILY_REAL_SECONDS }))
  }
  const game = computed(() => gameClock(realSeconds.value, windowsFor))
  const day = computed(() => game.value.day)
  /** Heure de jeu précise (minutes depuis minuit, décimale). */
  const exact = computed(() => game.value.minutes)
  /** Minutes depuis minuit dans la journée de jeu (entières). */
  const minutes = computed(() => Math.floor(game.value.minutes))
  const label = computed(() => formatTime(minutes.value))
  const dayLabel = computed(() => WEEK_DAYS[day.value]!)

  /** Seconde réelle (depuis le début de la partie) où l'horloge du jour `d` atteint `minute`. */
  function realAt(d: number, minute: number) {
    return d * DAY_REAL_SECONDS + secondsAt(minute, windowsFor(d))
  }
  function advance(seconds: number) {
    if (paused.value !== null) paused.value += seconds
    else offset.value += seconds
  }
  function pause() {
    if (paused.value === null) paused.value = running.value
  }
  function resume() {
    if (paused.value === null) return
    offset.value += paused.value - running.value
    paused.value = null
  }
  /** Avance jusqu'au jour `d`, à `minute` (jamais en arrière). */
  function goTo(d: number, minute: number) {
    const target = realAt(d, minute)
    if (target > realSeconds.value) advance(target - realSeconds.value)
  }
  /** Cale l'horloge locale sur celle du serveur (heure du serveur au moment de la réception). */
  function syncServer(serverNow: number) {
    skew = serverNow - Date.now()
    now.value = Date.now() + skew
  }

  return { startedAt, offset, syncServer, day, elapsed, realSeconds, exact, minutes, label, dayLabel, windowsFor, realAt, advance, paused, pause, resume, goTo }
})

export function formatTime(min: number): string {
  const h = Math.floor(min / 60)
  const m = Math.floor(min % 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}
