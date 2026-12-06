import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { baseEnvs, baseInfra } from '@/data/envconfig'
import { ENV_MISSIONS } from '@/data/interventions/devops'
import { ROLES, type RoleId } from '@/data/roles'
import * as ec from '@/logic/envconfig'
import { pickNext } from '@/logic/tasks'
import { stamp } from '@/ui/pc/apps/common/format'
import { useClockStore } from './clock'
import { useGameStore } from './game'
import { useTasksStore } from './tasks'

interface Progress {
  currentId: string | null
  result: ec.EnvResult | null
  done: string[]
}

/** Seul le DevOps modifie la configuration des environnements ; les autres la consultent (secrets masqués). */
export const ENV_EDITORS: readonly RoleId[] = ['devops']

/**
 * Configuration des environnements (local au joueur) et missions du DevOps : une demande à la fois,
 * réalisée dans Pipelines › Environnements, clôturée une seule fois → « n / m points de contrôle »,
 * jamais la correction (compté dans les points du rôle).
 */
export const useEnvConfigStore = defineStore('envconfig', () => {
  const game = useGameStore()
  const clock = useClockStore()
  const tasks = useTasksStore()

  const state = ref<ec.EnvState>(baseEnvs())
  const initial = ref<ec.EnvState>(baseEnvs())
  const infra = ref<ec.Infra>(baseInfra())
  /** Journal des opérations (ce qui a été fait, réussi ou refusé). */
  const log = ref<{ at: string; text: string; ok: boolean }[]>([])
  /** Dernier démarrage simulé de chaque environnement. */
  const boots = ref<Record<string, ec.Boot & { at: string }>>({})

  const fresh = (): Progress => ({ currentId: null, result: null, done: [] })
  const progress = ref(Object.fromEntries(ROLES.map((r) => [r.id, fresh()])) as Record<RoleId, Progress>)
  const canEdit = computed(() => ENV_EDITORS.includes(game.roleId))
  const mine = computed<Progress>(() => progress.value[game.roleId])
  const current = computed(() => (canEdit.value ? ENV_MISSIONS.find((m) => m.id === mine.value.currentId) ?? null : null))
  const now = () => stamp(clock.minutes)

  function load(m: ec.EnvMission) {
    const p = mine.value
    p.currentId = m.id
    p.result = null
    const s = ec.initialState(baseEnvs(), baseInfra(), m)
    state.value = s.state
    infra.value = s.infra
    initial.value = ec.clone(s.state)
    log.value = []
    boots.value = {}
    game.toast(`Nouvelle demande d’environnement : ${m.titre}`, 'server')
  }

  /** Tire la prochaine mission : tutos d'abord, puis difficulté croissante, sans répétition. */
  function ensure() {
    const p = mine.value
    if (!canEdit.value || (p.currentId && !p.result)) return
    const tuto = ENV_MISSIONS.find((m) => m.tuto && !p.done.includes(m.id))
    const next = tuto ?? pickNext(ENV_MISSIONS.filter((m) => !m.tuto), new Set(p.done), p.currentId)
    if (next) load(next)
  }

  /** Exécute une opération : null si elle a réussi, sinon le message d'erreur. */
  function run(label: string, op: (s: ec.EnvState, i: ec.Infra) => string | null): string | null {
    if (!canEdit.value) return 'Accès refusé : seul le DevOps modifie les environnements.'
    if (mine.value.result) return 'Demande clôturée : passer à la suivante.'
    const err = op(state.value, infra.value)
    log.value.unshift({ at: now(), text: err ? `${label} — refusé : ${err}` : label, ok: !err })
    if (log.value.length > 60) log.value.length = 60
    return err
  }

  /** Redémarre l'environnement avec sa configuration et appelle /health. */
  function test(envId: string) {
    boots.value[envId] = { ...ec.boot(state.value, infra.value, envId), at: now() }
    return boots.value[envId]
  }

  const canSubmit = computed(() => !!current.value && !mine.value.result)
  function submit() {
    const m = current.value
    const p = mine.value
    if (!m || p.result) return
    const r = ec.scoreEnvMission(m, state.value, initial.value, infra.value)
    p.result = r
    p.done.push(m.id)
    const tp = tasks.progress[game.roleId]
    tp.history.unshift({ id: m.id, titre: `Environnements : ${m.titre}`, tuto: false, detail: r.detail, pts: r.pts })
    tp.points += r.pts
    game.addPoints(r.pts)
    game.toast(`Demande d’environnement clôturée : +${r.pts} pts`, 'server')
  }
  function next() {
    if (!mine.value.result) return
    mine.value.result = null
    mine.value.currentId = null
    ensure()
  }

  // La première demande arrive dès qu'on prend le rôle DevOps.
  watch(() => game.roleId, ensure, { immediate: true })

  return { state, infra, log, boots, canEdit, current, mine, canSubmit, run, test, ensure, submit, next }
})
