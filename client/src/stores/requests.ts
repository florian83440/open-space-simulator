import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { findRequest, requestsFor } from '@/data/requests'
import { personById, personForRole } from '@/data/people'
import { ROLES, type RoleId } from '@/data/roles'
import { nextRequest, replyPoints, requestTime } from '@/logic/requests'
import { stamp } from '@/ui/pc/apps/common/format'
import { useClockStore } from './clock'
import { useGameStore } from './game'
import { groupOfRole, useGlpiStore } from './glpi'
import { useMailStore } from './mail'
import { useTasksStore } from './tasks'
import { isTeamRole } from '@/data/teams'
import { isReplica } from '@/net/mode'
import { inCampaign } from '@/logic/campaign'

export interface DayRequest {
  /** « rôle:jour » : une demande par rôle et par jour. */
  key: string
  requestId: string
  role: RoleId
  day: number
  ticketId: number | null
  /** Réponse choisie (index dans la demande), une seule fois. */
  answer: number | null
  pts: number
}

/**
 * Demandes des collègues, du client et de la direction (data/requests.ts) : une par rôle et par
 * jour, par mail ou en ticket GLPI. Le joueur choisit sa réponse ; points selon la qualité, jamais
 * de correction. Actions nommées, portables côté serveur en V4.
 */
export const useRequestsStore = defineStore('requests', () => {
  const clock = useClockStore()
  const game = useGameStore()
  const mail = useMailStore()
  const glpi = useGlpiStore()
  const tasks = useTasksStore()

  const items = ref<DayRequest[]>([])
  const delivered = ref<Record<string, boolean>>({})

  const doneIds = (role: RoleId) => items.value.filter((x) => x.role === role).map((x) => x.requestId)
  const find = (key: string) => items.value.find((x) => x.key === key)

  function deliver(role: RoleId, day: number) {
    const key = `${role}:${day}`
    delivered.value[key] = true
    const r = nextRequest(requestsFor(role), doneIds(role))
    if (!r) return
    const item: DayRequest = { key, requestId: r.id, role, day, ticketId: null, answer: null, pts: 0 }
    if (r.channel === 'mail') {
      mail.deliver({ from: r.from, to: [role], team: isTeamRole(role) ? game.teamId : undefined, subject: r.subject, body: r.body, requestKey: key })
    } else {
      const t = glpi.create(
        {
          type: r.category === 'Compte / accès' || r.category === 'Application' ? 'Demande' : 'Incident',
          title: r.subject, description: r.body, urgency: r.urgency ?? 'Moyenne', category: r.category ?? 'Matériel',
          requester: personById(r.from)?.name ?? r.from, group: groupOfRole(role) ?? 'support', requestKey: key,
        },
        stamp(clock.minutes),
      )
      item.ticketId = t.id
      if (role === game.roleId) game.toast(`Nouveau ticket GLPI n° ${t.id} : ${r.subject}`, 'ticket')
    }
    items.value.push(item)
  }

  // Chaque rôle reçoit sa demande du jour à son heure.
  watch(
    () => [clock.day, clock.minutes] as const,
    ([day, minutes]) => {
      // Pas de demande du jour pendant une mission de la campagne : le script tient l'attention.
      if (inCampaign()) return
      // En partie en ligne, chaque poste ne fait arriver que la demande de son propre rôle.
      for (const role of isReplica() ? ROLES.filter((r) => r.id === game.roleId) : ROLES)
        if (!delivered.value[`${role.id}:${day}`] && minutes >= requestTime(role.id, day)) deliver(role.id, day)
    },
    { immediate: true },
  )

  /** Envoie la réponse choisie (une seule fois). */
  function answer(key: string, reply: number) {
    const item = find(key)
    const r = item && findRequest(item.requestId)
    if (!item || !r || item.answer !== null || !r.replies[reply]) return
    const [text, quality, outcome] = r.replies[reply]!
    item.answer = reply
    item.pts = replyPoints(quality)
    const me = personForRole(item.role).name
    const at = stamp(clock.minutes)
    if (item.ticketId !== null) {
      glpi.assign(item.ticketId, me, at)
      glpi.addFollowup(item.ticketId, me, text, at)
      if (outcome === 'escalade-admin') glpi.escalate(item.ticketId, 'admin', me, '', at)
      else if (outcome === 'escalade-securite') glpi.escalate(item.ticketId, 'securite', me, '', at)
      else glpi.setStatus(item.ticketId, 'solved', at)
    } else {
      mail.send(personById(r.from)?.email ?? r.from, `RE : ${r.subject}`, text)
    }
    const p = tasks.progress[item.role]
    p.history.unshift({ id: `demande-${r.id}`, titre: `Demande : ${r.subject}`, tuto: false, detail: `Réponse envoyée (${item.pts} / 10)`, pts: item.pts })
    p.points += item.pts
    game.addPoints(item.pts)
    game.toast(`Réponse envoyée : +${item.pts} pts`, item.ticketId !== null ? 'ticket' : 'send')
  }

  const openFor = (role: RoleId) => items.value.filter((x) => x.role === role && x.answer === null)

  return { items, delivered, find, answer, openFor }
})
