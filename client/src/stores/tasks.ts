import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { bankTasks, findTask, tutoTasks } from '@/data/tasks'
import { ROLES, type RoleId } from '@/data/roles'
import { emptyAnswer, isComplete, pickNext, scoreTask, type Answer, type TaskResult } from '@/logic/tasks'
import { useGameStore } from './game'

export interface HistoryEntry {
  id: string
  titre: string
  tuto: boolean
  detail: string
  pts: number
}

export interface RoleProgress {
  /** Présentation du rôle lue (le tuto commence). */
  introSeen: boolean
  currentId: string | null
  answer: Answer | null
  result: TaskResult | null
  /** Tâches validées (pour le tirage sans répétition). */
  done: string[]
  history: HistoryEntry[]
  points: number
}

const fresh = (): RoleProgress => ({ introSeen: false, currentId: null, answer: null, result: null, done: [], history: [], points: 0 })

/**
 * Tâches métier de « Mon poste » : présentation du rôle, tâches tuto, puis flux de tâches tirées
 * sans répétition par difficulté croissante. La progression est gardée par rôle (rotation des rôles).
 */
export const useTasksStore = defineStore('tasks', () => {
  const game = useGameStore()
  const progress = ref(Object.fromEntries(ROLES.map((r) => [r.id, fresh()])) as Record<RoleId, RoleProgress>)

  const current = computed(() => progress.value[game.roleId])
  const task = computed(() => (current.value.currentId ? findTask(current.value.currentId) : undefined))
  const tutos = computed(() => tutoTasks(game.roleId))
  const tutoDone = computed(() => tutos.value.filter((t) => current.value.done.includes(t.id)).length)
  const inTuto = computed(() => tutoDone.value < tutos.value.length)
  const canValidate = computed(() => !!task.value && !!current.value.answer && !current.value.result && isComplete(task.value, current.value.answer))

  function load(role: RoleId) {
    const p = progress.value[role]
    const tuto = tutoTasks(role).find((t) => !p.done.includes(t.id))
    const pool = bankTasks(role)
    // Banque épuisée : nouveau cycle (on repart des tâches faciles, sans reprendre la dernière).
    if (!tuto && pool.every((t) => p.done.includes(t.id))) p.done = p.done.filter((id) => !pool.some((t) => t.id === id))
    const next = tuto ?? pickNext(pool, new Set(p.done), p.currentId)
    p.currentId = next?.id ?? null
    p.answer = next ? emptyAnswer(next) : null
    p.result = null
  }

  function start() {
    const p = current.value
    p.introSeen = true
    if (!p.currentId) load(game.roleId)
  }

  function validate() {
    const p = current.value
    const t = task.value
    if (!t || !p.answer || p.result || !isComplete(t, p.answer)) return
    const r = scoreTask(t, p.answer)
    p.result = r
    p.done.push(t.id)
    p.history.unshift({ id: t.id, titre: t.titre, tuto: !!t.tuto, detail: r.detail, pts: r.pts })
    p.points += r.pts
    game.addPoints(r.pts)
  }

  function next() {
    if (current.value.result) load(game.roleId)
  }

  return { progress, current, task, tutos, tutoDone, inTuto, canValidate, start, validate, next }
})
