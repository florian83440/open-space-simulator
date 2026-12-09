import { defineStore } from 'pinia'
import { inCampaign } from '@/logic/campaign'
import { occursOn } from '@/logic/recurrence'
import { computed, ref, watch } from 'vue'
import { personForRole } from '@/data/people'
import type { RoleId } from '@/data/roles'
import { DAILY_REAL_SECONDS } from '@/logic/clock'
import { autoFloor, DAILY_ORDER, SM_INTRO, speech, updateFor } from '@/logic/daily'
import { net } from '@/net/client'
import { isTeamRole } from '@/data/teams'
import { isInvited, useCalendarStore } from './calendar'
import { roomKey, useDailyRoomStore } from './dailyRoom'
import { useClockStore } from './clock'
import { useGameStore } from './game'

export interface DailyLine {
  role: RoleId
  who: string
  text: string
  /** parole = intervention orale (collègue non joué) ; point = écrit d'un joueur ; note = écrit du Scrum Master. */
  kind: 'parole' | 'point' | 'note'
  at: number
  /** Secondes depuis le début du daily (ordre d'affichage). */
  ts: number
  /** Écrit par un vrai joueur (salle partagée). */
  player?: boolean
}

/**
 * Daily stand-up : à l'heure du daily du calendrier, tous les invités sont connectés d'office à la
 * salle virtuelle pendant 1 min 30. Chaque joueur écrit son point, le Scrum Master prend des notes et
 * donne la parole (salle partagée en ligne : `stores/dailyRoom.ts`). S'il n'est pas joué, un SM
 * automatique donne la parole dans l'ordre ; les collègues non joués font leur point scripté.
 */
export const useDailyStore = defineStore('daily', () => {
  const clock = useClockStore()
  const calendar = useCalendarStore()
  const game = useGameStore()

  /** Daily du jour auquel le joueur est invité. */
  const event = computed(() =>
    // En campagne, le daily se joue dans la fenêtre de mission (script).
    inCampaign() ? null : calendar.events.find((e) => e.type === 'daily' && occursOn(e, clock.day) && isInvited(e, game.roleId, game.teamId)) ?? null,
  )
  const startReal = computed(() => (event.value ? clock.realAt(clock.day, event.value.start) : null))
  /** Secondes écoulées depuis le début du daily (négatif avant). */
  const t = computed(() => (startReal.value == null ? -1 : clock.realSeconds - startReal.value))
  const live = computed(() => t.value >= 0 && t.value < DAILY_REAL_SECONDS)
  const remaining = computed(() => Math.max(0, Math.ceil(DAILY_REAL_SECONDS - t.value)))

  /** Membres présents, dans l'ordre de passage (SM en premier, il anime). */
  const members = computed<RoleId[]>(() => {
    const att = event.value?.attendees ?? []
    return [...(att.includes('sm') ? (['sm'] as RoleId[]) : []), ...DAILY_ORDER.filter((r) => att.includes(r))]
  })
  const isSM = computed(() => game.roleId === 'sm')
  const roomStore = useDailyRoomStore()
  /** Salle partagée du daily en cours (points écrits par les joueurs, parole donnée par le SM). */
  const room = computed(() => (event.value ? roomStore.rooms[roomKey(event.value.id, clock.day)] : undefined))
  /** Joueur connecté qui tient ce rôle dans l'équipe (en ligne). */
  const playerOf = (r: RoleId) =>
    net.online ? net.roster.find((p) => p.connected && p.role === r && (!isTeamRole(r) || p.team === game.teamId)) : undefined
  /** Rôle tenu par un vrai joueur (soi compris) : il fait son point lui-même. */
  const played = (r: RoleId) => r === game.roleId || !!playerOf(r)
  /** Le Scrum Master est un joueur : c'est lui qui donne la parole. */
  const smPlayed = computed(() => played('sm'))
  /** Qui a la parole. */
  const floor = computed<RoleId | null>(() => (smPlayed.value ? (room.value?.floor ?? null) : autoFloor(members.value, t.value)))

  /** Répliques scriptées (collègues non joués, SM automatique), calculées chez chaque joueur. */
  const local = ref<DailyLine[]>([])
  /** Tout le fil du daily : scripté + écrit par les joueurs, dans l'ordre. */
  const lines = computed<DailyLine[]>(() =>
    [
      ...local.value,
      ...(room.value?.lines ?? []).map((l) => ({ role: l.role, who: nameOfLine(l.role), text: l.text, kind: l.kind, at: l.at, ts: l.ts, player: true })),
    ].sort((a, b) => a.ts - b.ts),
  )
  const draft = ref('')
  /** Résumé affiché à la fin, jusqu'à ce que le joueur reprenne le travail. */
  const summary = ref(false)
  /** Développement uniquement : le joueur a quitté la séance en cours. */
  const left = ref(false)
  const open = computed(() => (live.value && !left.value) || summary.value)

  const name = (r: RoleId) => personForRole(r, game.teamId).name.split(' ')[0]!
  /** Nom affiché d'une ligne écrite : le prénom du joueur s'il est en ligne, sinon celui du collègue. */
  const nameOfLine = (r: RoleId) => (r === game.roleId ? (net.me?.name ?? name(r)) : (playerOf(r)?.name ?? name(r)))
  function push(role: RoleId, text: string, kind: DailyLine['kind']) {
    local.value.push({ role, who: name(role), text, kind, at: clock.minutes, ts: t.value })
  }

  /** SM joueur : donner (ou reprendre, avec null) la parole. */
  async function giveFloor(r: RoleId | null) {
    if (!isSM.value || !live.value) return
    await roomStore.giveFloor(r)
  }
  /** Écrire dans le daily : son point (membre) ou une note (Scrum Master). */
  async function write() {
    const text = draft.value.trim()
    if (!live.value || !text) return
    draft.value = ''
    await roomStore.write(text)
  }
  function close() {
    summary.value = false
  }
  /** Développement uniquement : quitter le daily en cours (pour les tests). */
  function leave() {
    if (!import.meta.env.DEV) return
    left.value = true
    summary.value = false
  }

  const spoke = new Set<RoleId>()
  const noted = new Set<RoleId>()

  // Début / fin de séance
  watch(live, (on) => {
    if (on) {
      local.value = []
      summary.value = false
      left.value = false
      draft.value = ''
      // Connexion automatique : on range le téléphone et le sac.
      game.closePhone()
      game.toggleInventory(false)
      spoke.clear()
      noted.clear()
    } else if (lines.value.length || startReal.value != null) {
      // Fin atteinte d'un bond : le SM automatique complète son compte rendu.
      if (!smPlayed.value && local.value.length) members.value.filter((m) => m !== 'sm').forEach(note)
      summary.value = !left.value
      left.value = false
    }
  })

  // Prise de parole : les membres non joués font leur point ; le SM automatique anime et note.
  function speak(r: RoleId) {
    if (spoke.has(r)) return
    spoke.add(r)
    if (!played(r)) push(r, speech(updateFor(r, clock.day)), 'parole')
  }
  /** Le SM automatique note le point de chaque membre une fois son tour passé. */
  function note(r: RoleId) {
    if (noted.has(r)) return
    speak(r)
    noted.add(r)
    push('sm', `${name(r)} : ${played(r) ? 'a fait son point (voir plus haut)' : updateFor(r, clock.day).note}`, 'note')
  }
  watch(floor, (r) => {
    if (!live.value || !r) return
    if (smPlayed.value) {
      // Le SM joueur donne la parole : un collègue non joué fait son point scripté (chez chaque joueur).
      if (r !== 'sm') speak(r)
      return
    }
    // SM automatique : on rattrape les tours sautés (onglet en arrière-plan, avance rapide).
    const order: RoleId[] = members.value.filter((m) => m !== 'sm')
    const closing = r === 'sm' && t.value >= SM_INTRO
    const before = closing ? order : order.slice(0, Math.max(0, order.indexOf(r)))
    before.forEach(note)
    if (r !== 'sm') return speak(r)
    push('sm', closing
      ? 'Merci à tous. Je note les blocages et on en parle juste après avec les personnes concernées.'
      : 'Bonjour à tous ! Daily de 15 minutes : chacun dit ce qu’il a fait hier, ce qu’il fait aujourd’hui et ses blocages.', 'parole')
  })

  watch(open, (o) => (game.dailyOpen = o), { immediate: true })

  return { event, live, remaining, t, members, floor, isSM, smPlayed, played, displayName: nameOfLine, lines, draft, summary, open, giveFloor, write, close, leave }
})
