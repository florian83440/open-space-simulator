import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface ChatMessage {
  who: string
  text: string
}

/** Chat d'équipe — local pour l'instant, passera par le serveur en V4. */
export const useChatStore = defineStore('chat', () => {
  const input = ref('')
  const log = ref<ChatMessage[]>([])

  function send() {
    const text = input.value.trim()
    if (!text) return
    log.value.push({ who: 'Moi', text })
    input.value = ''
  }

  return { input, log, send }
})
