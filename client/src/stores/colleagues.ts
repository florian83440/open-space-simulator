import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getColleague } from '@/data/colleagues'
import { questionsFor } from '@/data/questions'
import { ROLES, type RoleId } from '@/data/roles'
import { seededRng } from '@/logic/random'
import { inCampaign } from '@/logic/campaign'
import { answerFeedback, colleagueLine, pickQuestion, showQuestion, VISIT_POINTS, type ShownQuestion, type Situation } from '@/logic/visits'
import { useGameStore } from './game'
import { useTasksStore } from './tasks'

export interface Bubble {
  colleagueId: string
  text: string
}

export interface Visit {
  colleagueId: string
  question: ShownQuestion
  /** Choix du joueur (une seule réponse). */
  answer: number | null
  feedback: string | null
}

const BUBBLE_MS = 8000

/**
 * Collègues PNJ : ce qu'ils disent quand on leur parle (G) et leurs visites au poste du joueur
 * (une question du métier, impossible à passer, points si la réponse est juste).
 */
export const useColleaguesStore = defineStore('colleagues', () => {
  const game = useGameStore()
  const tasks = useTasksStore()
  const rng = seededRng(4242)

  const bubble = ref<Bubble | null>(null)
  const talks = ref<Record<string, number>>({})
  const visit = ref<Visit | null>(null)
  const asked = ref(Object.fromEntries(ROLES.map((r) => [r.id, [] as string[]])) as Record<RoleId, string[]>)
  const stats = ref(Object.fromEntries(ROLES.map((r) => [r.id, { right: 0, total: 0 }])) as Record<RoleId, { right: number; total: number }>)

  let bubbleTimer: ReturnType<typeof setTimeout> | undefined
  function talk(colleagueId: string, situation: Situation) {
    const c = getColleague(colleagueId)
    if (!c) return
    const n = talks.value[c.id] ?? 0
    talks.value[c.id] = n + 1
    bubble.value = { colleagueId: c.id, text: colleagueLine(c, n, situation) }
    clearTimeout(bubbleTimer)
    bubbleTimer = setTimeout(() => (bubble.value = null), BUBBLE_MS)
  }
  /** Réplique libre d'un interlocuteur (Claire). */
  function say(colleagueId: string, text: string) {
    bubble.value = { colleagueId, text }
    clearTimeout(bubbleTimer)
    bubbleTimer = setTimeout(() => (bubble.value = null), BUBBLE_MS)
  }
  function hideBubble() {
    bubble.value = null
  }

  /** Un collègue arrive au poste avec une question du métier du joueur. */
  function startVisit(colleagueId: string): boolean {
    if (visit.value || inCampaign()) return false
    const role = game.roleId
    const q = pickQuestion(questionsFor(role), asked.value[role], rng)
    if (!q) return false
    asked.value[role].push(q.id)
    visit.value = { colleagueId, question: showQuestion(q, rng), answer: null, feedback: null }
    hideBubble()
    return true
  }

  function answer(i: number) {
    const v = visit.value
    if (!v || v.answer !== null) return
    const ok = i === v.question.ok
    v.answer = i
    v.feedback = answerFeedback(ok)
    const s = stats.value[game.roleId]
    s.total++
    if (ok) {
      s.right++
      const p = tasks.progress[game.roleId]
      const who = getColleague(v.colleagueId)?.name ?? 'Un collègue'
      p.history.unshift({ id: `visite-${v.question.id}`, titre: `Question de ${who}`, tuto: false, detail: 'Bonne réponse', pts: VISIT_POINTS })
      p.points += VISIT_POINTS
      game.addPoints(VISIT_POINTS)
    }
  }

  /** Fin de la visite, seulement une fois la question répondue. */
  function endVisit() {
    if (visit.value?.answer !== null) visit.value = null
  }

  return { bubble, talks, visit, asked, stats, talk, say, hideBubble, startVisit, answer, endVisit }
})
