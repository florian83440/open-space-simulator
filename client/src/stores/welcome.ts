import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { leftDesk, mayUseOnboardingDesk, nextLine, seated, WAITING_STEPS, WELCOME_START, welcomeLines, type WelcomeState } from '@/logic/welcome'
import { useGameStore } from './game'

/** Intégration du premier jour dans la salle d'intégration, avec Claire (voir logic/welcome.ts). */
export const useWelcomeStore = defineStore('welcome', () => {
  const game = useGameStore()
  const state = ref<WelcomeState>({ ...WELCOME_START })

  const active = computed(() => state.value.step !== 'fini')
  const lines = computed(() => welcomeLines(state.value.step, game.role, game.zoneId))
  const text = computed(() => lines.value[state.value.line] ?? '')
  /** L'étape attend une action du joueur (s'asseoir, refermer le poste) plutôt qu'un « Suivant ». */
  const waiting = computed(() => WAITING_STEPS.includes(state.value.step))
  const last = computed(() => state.value.step === 'depart' && state.value.line === lines.value.length - 1)
  /** Le poste de la salle d'intégration est-il prenable ? */
  const deskOpen = computed(() => mayUseOnboardingDesk(state.value))

  function next() {
    state.value = nextLine(state.value, game.role, game.zoneId)
  }
  function seat() {
    state.value = seated(state.value)
  }
  function leave() {
    state.value = leftDesk(state.value)
  }
  function skip() {
    state.value = { step: 'fini', line: 0 }
  }

  return { state, active, text, waiting, last, deskOpen, next, seat, leave, skip }
})
