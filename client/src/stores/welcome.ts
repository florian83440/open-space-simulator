import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { arrived, nextLine, seated, WELCOME_START, welcomeLines, type WelcomeState } from '@/logic/welcome'
import { useGameStore } from './game'

/** Accueil du premier jour par Claire (voir logic/welcome.ts). */
export const useWelcomeStore = defineStore('welcome', () => {
  const game = useGameStore()
  const state = ref<WelcomeState>({ ...WELCOME_START })

  const active = computed(() => state.value.step !== 'fini')
  const lines = computed(() => welcomeLines(state.value.step, game.role, game.zoneId))
  const text = computed(() => lines.value[state.value.line] ?? '')
  /** L'étape attend une action du joueur (suivre Claire) plutôt qu'un « Suivant ». */
  const waiting = computed(() => state.value.step === 'suivre')
  const last = computed(() => state.value.step === 'poste' && state.value.line === lines.value.length - 1)

  function next() {
    state.value = nextLine(state.value, game.role, game.zoneId)
  }
  function arrive() {
    state.value = arrived(state.value)
  }
  function seat() {
    state.value = seated(state.value)
  }
  function skip() {
    state.value = { step: 'fini', line: 0 }
  }

  return { state, active, text, waiting, last, next, arrive, seat, skip }
})
