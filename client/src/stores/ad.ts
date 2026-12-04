import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { baseDirectory } from '@/data/ad'
import { AD_MISSIONS } from '@/data/interventions/ad'
import { personForRole } from '@/data/people'
import { ROLES, type RoleId } from '@/data/roles'
import * as ad from '@/logic/ad'
import { pickNext } from '@/logic/tasks'
import { stamp } from '@/ui/pc/apps/common/format'
import { useClockStore } from './clock'
import { useGameStore } from './game'
import { groupOfRole, useGlpiStore } from './glpi'
import { useTasksStore } from './tasks'

interface Progress {
  currentId: string | null
  ticketId: number | null
  result: ad.AdResult | null
  done: string[]
}

/** Rôles qui ont la console d'annuaire (Admin : tout ; support : délégation sur les comptes). */
export const AD_ROLES: readonly RoleId[] = ['admin', 'support']

/**
 * Annuaire Active Directory du domaine (local au joueur) et missions de configuration des comptes :
 * une mission à la fois (ticket GLPI), réalisée dans la console du poste, clôturée une seule fois →
 * score « n / m points de contrôle », jamais la correction (compté dans les points du rôle).
 */
export const useAdStore = defineStore('ad', () => {
  const game = useGameStore()
  const clock = useClockStore()
  const glpi = useGlpiStore()
  const tasks = useTasksStore()

  const dir = ref<ad.AdState>(baseDirectory())
  const initial = ref<ad.AdState>(baseDirectory())
  /** Journal des opérations de la console (ce qui a été fait, réussi ou refusé). */
  const log = ref<{ at: string; text: string; ok: boolean }[]>([])

  const fresh = (): Progress => ({ currentId: null, ticketId: null, result: null, done: [] })
  const progress = ref(Object.fromEntries(ROLES.map((r) => [r.id, fresh()])) as Record<RoleId, Progress>)
  const actor = computed<ad.AdActor | null>(() => (AD_ROLES.includes(game.roleId) ? (game.roleId as ad.AdActor) : null))
  const pool = computed(() => AD_MISSIONS.filter((m) => m.role === actor.value))
  const mine = computed<Progress>(() => progress.value[game.roleId])
  const current = computed(() => AD_MISSIONS.find((m) => m.id === mine.value.currentId) ?? null)
  const now = () => stamp(clock.minutes)

  function load(m: ad.AdMission) {
    const p = mine.value
    p.currentId = m.id
    p.result = null
    dir.value = ad.initialDirectory(baseDirectory(), m)
    initial.value = ad.clone(dir.value)
    log.value = []
    const t = glpi.create(
      {
        type: 'Demande', title: `Annuaire — ${m.titre}`,
        description: `${m.ticket}\n\nÀ réaliser dans la console Active Directory du poste, puis « Clôturer la mission ».`,
        urgency: m.urgency, category: 'Compte / accès', requester: m.requester, group: groupOfRole(game.roleId) ?? 'admin',
      },
      now(),
    )
    glpi.assign(t.id, personForRole(game.roleId).name, now())
    p.ticketId = t.id
  }

  /** Tire la prochaine mission : tutos d'abord, puis difficulté croissante, sans répétition. */
  function ensure() {
    const p = mine.value
    if (!pool.value.length || (p.currentId && !p.result)) return
    const tuto = pool.value.find((m) => m.tuto && !p.done.includes(m.id))
    const next = tuto ?? pickNext(pool.value.filter((m) => !m.tuto), new Set(p.done), p.currentId)
    if (next) load(next)
  }

  /** Exécute une opération de la console : null si elle a réussi, sinon le message d'erreur. */
  function run(label: string, op: (s: ad.AdState, a: ad.AdActor) => string | null): string | null {
    if (!actor.value) return 'Accès refusé.'
    const err = op(dir.value, actor.value)
    log.value.unshift({ at: now(), text: err ? `${label} — échec : ${err}` : label, ok: !err })
    if (log.value.length > 60) log.value.length = 60
    return err
  }

  const canSubmit = computed(() => !!current.value && !mine.value.result)
  function submit() {
    const m = current.value
    const p = mine.value
    if (!m || p.result) return
    const r = ad.scoreAdMission(m, dir.value, initial.value)
    p.result = r
    p.done.push(m.id)
    const tp = tasks.progress[game.roleId]
    tp.history.unshift({ id: m.id, titre: `Annuaire : ${m.titre}`, tuto: false, detail: r.detail, pts: r.pts })
    tp.points += r.pts
    game.addPoints(r.pts)
    if (p.ticketId) {
      glpi.addFollowup(p.ticketId, personForRole(game.roleId).name, 'Modifications réalisées dans l’annuaire.', now())
      glpi.setStatus(p.ticketId, 'solved', now())
    }
    game.toast(`Mission d’annuaire clôturée : +${r.pts} pts`, 'users')
  }
  function next() {
    if (!mine.value.result) return
    mine.value.result = null
    mine.value.currentId = null
    ensure()
  }

  // La première mission arrive dans GLPI dès qu'on prend le rôle.
  watch(() => game.roleId, ensure, { immediate: true })

  return { dir, log, actor, current, mine, canSubmit, run, ensure, submit, next }
})
