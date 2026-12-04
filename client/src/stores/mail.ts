import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { MAIL_SEED, type MailSeed } from '@/data/apps/mail'
import { personById, personForRole } from '@/data/people'
import type { RoleId } from '@/data/roles'
import { concerns, isTeamRole, type TeamId } from '@/data/teams'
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
  requestKey?: string
}

let seq = 0

/** Boîte d'un joueur : par rôle, et par équipe pour les rôles d'équipe (le pôle transverse en a une seule). */
const boxKey = (role: RoleId, team: TeamId) => (isTeamRole(role) ? `${role}:${team}` : role)
const parseKey = (k: string) => {
  const [role, team = 'a'] = k.split(':')
  return { role: role as RoleId, team: team as TeamId }
}

/** Messagerie du joueur : boîte de réception selon son rôle et son équipe, envoyés, corbeille… */
export const useMailStore = defineStore('mail', () => {
  const game = useGameStore()
  const clock = useClockStore()
  /** Boîtes par rôle et équipe (on garde l'état si on change de rôle ou d'équipe en test). */
  const boxes = ref<Record<string, Mail[]>>({})

  /** Mails arrivés pendant la partie (demandes du client, anomalies…). */
  const arrived: MailSeed[] = []

  function toMail(m: MailSeed, role: RoleId, team: TeamId): Mail {
    const p = personById(m.from)!
    return {
      id: m.id, folder: 'inbox', fromName: p.name, fromEmail: p.email, fromColor: p.color, to: personForRole(role, team).email,
      subject: m.subject, body: m.body, at: m.at, read: false, flagged: false, important: !!m.important, requestKey: m.requestKey,
    }
  }

  /** Le mail est-il adressé à ce rôle, dans cette équipe ? (`team` absent = toute l'entreprise) */
  const addressed = (m: MailSeed, role: RoleId, team: TeamId) =>
    (m.to === 'all' || (m.to as readonly string[]).includes(role)) && concerns(role, team, m.team)

  function seedFor(role: RoleId, team: TeamId): Mail[] {
    return [...MAIL_SEED, ...arrived].filter((m) => addressed(m, role, team)).map((m) => toMail(m, role, team))
  }

  /** Ouvre la boîte d'un joueur (le serveur ouvre celles de tous les joueurs de la partie). */
  function ensureBox(role: RoleId, team: TeamId) {
    const k = boxKey(role, team)
    if (!boxes.value[k]) boxes.value[k] = seedFor(role, team)
  }
  watch(
    () => boxKey(game.roleId, game.teamId),
    () => ensureBox(game.roleId, game.teamId),
    { immediate: true, flush: 'sync' },
  )
  const mails = computed<Mail[]>(() => boxes.value[boxKey(game.roleId, game.teamId)] ?? [])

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

  function send(to: string, subject: string, body: string, at = clock.minutes) {
    const me = personForRole(game.roleId, game.teamId)
    mails.value.push({
      id: `sent-${++seq}`,
      folder: 'sent',
      fromName: me.name,
      fromEmail: me.email,
      fromColor: me.color,
      to,
      subject: subject || '(sans objet)',
      body,
      at,
      read: true,
      flagged: false,
      important: false,
    })
  }

  /** Fait arriver un mail chez les rôles destinataires (de l'équipe `team` s'il est précisé). */
  function deliver(m: Omit<MailSeed, 'id' | 'at'>) {
    // Partie en ligne : deux joueurs du même rôle et de la même équipe envoient la même demande du jour.
    if (m.requestKey && arrived.some((a) => a.requestKey === m.requestKey && a.team === m.team)) return
    const seed: MailSeed = { ...m, id: `in-${++seq}`, at: clock.minutes }
    arrived.push(seed)
    for (const [k, box] of Object.entries(boxes.value)) {
      const { role, team } = parseKey(k)
      if (addressed(seed, role, team)) box.push(toMail(seed, role, team))
    }
  }

  return { boxes, ensureBox, mails, unread, deliver, inFolder, find, markRead, toggleFlag, moveTo, send }
})
