import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { MAIL_SEED } from '@/data/apps/mail'
import { PEOPLE, personForRole } from '@/data/people'
import { useClockStore } from './clock'
import { useGameStore } from './game'

export type MailFolder = 'inbox' | 'sent' | 'drafts' | 'junk' | 'trash'

export interface Mail {
  id: string
  folder: MailFolder
  fromName: string
  fromEmail: string
  fromColor: string
  to: string
  subject: string
  body: string
  /** Minutes depuis minuit (négatif = jours précédents). */
  at: number
  read: boolean
  flagged: boolean
  important: boolean
}

let seq = 0

/** Messagerie du joueur : boîte de réception selon son rôle, envoyés, corbeille… */
export const useMailStore = defineStore('mail', () => {
  const game = useGameStore()
  const clock = useClockStore()
  /** Boîtes par rôle (on garde l'état si on change de rôle en test). */
  const boxes = ref<Record<string, Mail[]>>({})

  function seedFor(role: string): Mail[] {
    return MAIL_SEED.filter((m) => m.to === 'all' || (m.to as readonly string[]).includes(role)).map((m) => {
      const p = PEOPLE[m.from]!
      return {
        id: m.id,
        folder: 'inbox' as MailFolder,
        fromName: p.name,
        fromEmail: p.email,
        fromColor: p.color,
        to: personForRole(game.roleId).email,
        subject: m.subject,
        body: m.body,
        at: m.at,
        read: false,
        flagged: false,
        important: !!m.important,
      }
    })
  }

  watch(
    () => game.roleId,
    (r) => {
      if (!boxes.value[r]) boxes.value[r] = seedFor(r)
    },
    { immediate: true, flush: 'sync' },
  )
  const mails = computed<Mail[]>(() => boxes.value[game.roleId] ?? [])

  const unread = computed(() => mails.value.filter((m) => m.folder === 'inbox' && !m.read).length)

  function inFolder(f: MailFolder) {
    return mails.value.filter((m) => m.folder === f).sort((a, b) => b.at - a.at)
  }

  function find(id: string) {
    return mails.value.find((m) => m.id === id)
  }

  function markRead(id: string, read = true) {
    const m = find(id)
    if (m) m.read = read
  }

  function toggleFlag(id: string) {
    const m = find(id)
    if (m) m.flagged = !m.flagged
  }

  function moveTo(id: string, folder: MailFolder) {
    const m = find(id)
    if (m) m.folder = folder
  }

  function send(to: string, subject: string, body: string) {
    const me = personForRole(game.roleId)
    mails.value.push({
      id: `sent-${++seq}`,
      folder: 'sent',
      fromName: me.name,
      fromEmail: me.email,
      fromColor: me.color,
      to,
      subject: subject || '(sans objet)',
      body,
      at: clock.minutes,
      read: true,
      flagged: false,
      important: false,
    })
  }

  return { mails, unread, inFolder, find, markRead, toggleFlag, moveTo, send }
})
