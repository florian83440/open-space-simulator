import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getRole, type RoleId } from '@/data/roles'
import { cleanChat, type ChatLine, type ChatScope } from '@/logic/chat'
import { net, sendChat } from '@/net/client'
import { useGameStore } from './game'

export interface ChatMessage {
  /** Identifiant du serveur (absent en solo). */
  id?: number
  who: string
  role?: RoleId
  scope: ChatScope
  text: string
  mine: boolean
}

/**
 * Chat de la partie : en ligne, les messages passent par le serveur (canal équipe ou entreprise) ;
 * en solo, il reste local (personne d'autre à qui écrire).
 */
export const useChatStore = defineStore('chat', () => {
  const input = ref('')
  const scope = ref<ChatScope>('equipe')
  const log = ref<ChatMessage[]>([])
  /** Messages arrivés pendant que le chat était fermé. */
  const unread = ref(0)

  function send() {
    const text = cleanChat(input.value)
    if (!text) return
    input.value = ''
    if (net.online) sendChat(scope.value, text) // affiché au retour du serveur
    else log.value.push({ who: 'Moi', scope: scope.value, text, mine: true })
  }

  /** Messages reçus du serveur (historique à la connexion, puis un par un). */
  function receive(list: ChatLine[]) {
    const game = useGameStore()
    const known = new Set(log.value.map((m) => m.id))
    for (const l of list) {
      if (known.has(l.id)) continue
      const mine = l.from === net.me?.name
      log.value.push({ id: l.id, who: l.from, role: l.role, scope: l.scope, text: l.text, mine })
      // Notification seulement pour un nouveau message (pas l'historique rejoué à la connexion).
      if (!mine && !game.chatOpen && list.length === 1) {
        unread.value++
        game.toast(`${l.from} (${getRole(l.role).court})${l.scope === 'entreprise' ? ' à tous' : ''} : ${l.text.slice(0, 80)}`, 'chat')
      }
    }
    if (log.value.length > 300) log.value.splice(0, log.value.length - 300)
  }

  function markRead() {
    unread.value = 0
  }

  return { input, scope, log, unread, send, receive, markRead }
})
