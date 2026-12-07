import { defineStore } from 'pinia'
import { occursOn } from '@/logic/recurrence'
import { computed, ref, watch } from 'vue'
import { personForRole } from '@/data/people'
import type { RoleId } from '@/data/roles'
import { DAILY_REAL_SECONDS } from '@/logic/clock'
import { autoFloor, DAILY_ORDER, SM_INTRO, speech, updateFor } from '@/logic/daily'
import { isInvited, useCalendarStore } from './calendar'
import { useClockStore } from './clock'
import { useGameStore } from './game'

export interface DailyLine {
  role: RoleId
  who: string
  text: string
  /** parole = intervention orale ; note = écrit du Scrum Master. */
  kind: 'parole' | 'note'
  at: number
}

/**
 * Daily stand-up : à l'heure du daily du calendrier, tous les invités sont connectés d'office à la
 * salle virtuelle pendant 1 min 30. Seul le Scrum Master écrit ; il donne la parole aux membres.
 * S'il n'est pas joué, un SM automatique donne la parole dans l'ordre.
 */
export const useDailyStore = defineStore('daily', () => {
  const clock = useClockStore()
  const calendar = useCalendarStore()
  const game = useGameStore()

  /** Daily du jour auquel le joueur est invité. */
  const event = computed(
    () => calendar.events.find((e) => e.type === 'daily' && occursOn(e, clock.day) && isInvited(e, game.roleId, game.teamId)) ?? null,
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
  const manualFloor = ref<RoleId | null>(null)
  /** Qui a la parole. */
  const floor = computed<RoleId | null>(() => (isSM.value ? manualFloor.value : autoFloor(members.value, t.value)))

  const lines = ref<DailyLine[]>([])
  const draft = ref('')
  /** Résumé affiché à la fin, jusqu'à ce que le joueur reprenne le travail. */
  const summary = ref(false)
  /** Développement uniquement : le joueur a quitté la séance en cours. */
  const left = ref(false)
  const open = computed(() => (live.value && !left.value) || summary.value)

  const name = (r: RoleId) => personForRole(r, game.teamId).name.split(' ')[0]!
  function push(role: RoleId, text: string, kind: DailyLine['kind']) {
    lines.value.push({ role, who: name(role), text, kind, at: clock.minutes })
  }

  /** SM joueur : donner (ou reprendre, avec null) la parole. */
  function giveFloor(r: RoleId | null) {
    if (!isSM.value || !live.value) return
    manualFloor.value = r
  }
  /** SM joueur : écrire dans le daily (compte rendu, consignes). */
  function write() {
    const text = draft.value.trim()
    if (!isSM.value || !live.value || !text) return
    push('sm', text, 'note')
    draft.value = ''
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
      lines.value = []
      manualFloor.value = null
      summary.value = false
      left.value = false
      draft.value = ''
      // Connexion automatique : on range le téléphone, le sac et le chat.
      game.closePhone()
      game.toggleInventory(false)
      game.closeChat()
      spoke.clear()
      noted.clear()
    } else if (lines.value.length || startReal.value != null) {
      // Fin atteinte d'un bond : le SM automatique complète son compte rendu.
      if (!isSM.value && lines.value.length) members.value.filter((m) => m !== 'sm').forEach(note)
      summary.value = !left.value
      left.value = false
    }
  })

  // Prise de parole : les membres non joués font leur point ; le SM automatique anime et note.
  function speak(r: RoleId) {
    if (spoke.has(r)) return
    spoke.add(r)
    if (r !== game.roleId) push(r, speech(updateFor(r, clock.day)), 'parole')
  }
  /** Le SM automatique note le point de chaque membre une fois son tour passé. */
  function note(r: RoleId) {
    if (noted.has(r)) return
    speak(r)
    noted.add(r)
    push('sm', `${name(r)} : ${r === game.roleId ? 'point fait' : updateFor(r, clock.day).note}`, 'note')
  }
  watch(floor, (r) => {
    if (!live.value || !r) return
    if (isSM.value) {
      if (r !== 'sm' && r !== game.roleId) push(r, speech(updateFor(r, clock.day)), 'parole')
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

  return { event, live, remaining, t, members, floor, isSM, lines, draft, summary, open, giveFloor, write, close, leave }
})
