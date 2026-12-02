import { defineStore } from 'pinia'
import { ref } from 'vue'
import { DEFAULT_CODE, MEETING_TYPES } from '@/data/workstation'

/** Documents des apps du poste (VS Code, calendrier, specs). */
export const useWorkstationStore = defineStore('workstation', () => {
  const vsFile = ref('app.js')
  const codeText = ref(DEFAULT_CODE)

  const meetType = ref<string>(MEETING_TYPES[0])
  const calendar = ref<Record<number, string>>({})

  const specTitle = ref('')
  const specText = ref('')

  /** Clique une heure pour planifier une réunion du type choisi, re-clique pour la retirer. */
  function toggleSlot(hour: number) {
    if (calendar.value[hour]) delete calendar.value[hour]
    else calendar.value[hour] = meetType.value
  }

  return { vsFile, codeText, meetType, calendar, specTitle, specText, toggleSlot }
})
