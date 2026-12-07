import { defineStore } from 'pinia'
import { occursOn } from '@/logic/recurrence'
import { ref, watch } from 'vue'
import { drinkCoffee, START_VITALS, stepVitals, type Vitals } from '@/logic/hud'
import { isInvited, useCalendarStore } from './calendar'
import { useClockStore } from './clock'
import { useGameStore } from './game'
import { useMailStore } from './mail'

/** Places où l'on se repose (pas le poste ni les réunions). */
const RESTING = new Set(['sofa', 'stool', 'booth'])

/** Énergie et stress du joueur, mis à jour à chaque minute de jeu (logique dans `logic/hud.ts`). */
export const useVitalsStore = defineStore('vitals', () => {
  const game = useGameStore()
  const clock = useClockStore()
  const mail = useMailStore()
  const calendar = useCalendarStore()
  const v = ref<Vitals>({ ...START_VITALS })

  watch(
    () => clock.minutes,
    (m, prev) => {
      const dt = m - (prev ?? m)
      if (dt <= 0) return
      const meetingSoon = calendar.events.some(
        (e) => occursOn(e, clock.day) && isInvited(e, game.roleId, game.teamId) && e.start > m && e.start - m <= 10,
      )
      v.value = stepVitals(v.value, dt, { resting: !!game.seat && RESTING.has(game.seat.kind), unread: mail.unread, meetingSoon })
    },
  )

  function coffee() {
    v.value = drinkCoffee(v.value)
  }

  return { v, coffee }
})
