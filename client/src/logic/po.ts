// Barème du mini-jeu Product Owner. Logique pure, portable côté serveur.
// Le résultat est un score : il ne révèle jamais quelle réponse était la bonne.

import type { StoryTriple } from '@/data/quests/po'

export const POINTS_PER_STORY = 10
export const BACKLOG_MAX_POINTS = 20

export interface StoryDraft {
  role: string | null
  action: string | null
  benefit: string | null
}

export interface StoriesScore {
  ok: number
  pts: number
}

export function isStoryComplete(s: StoryDraft): boolean {
  return !!(s.role && s.action && s.benefit)
}

/** Nombre de user stories composées qui correspondent à une story cohérente (chacune comptée une fois). */
export function scoreStories(stories: readonly StoryDraft[], valid: readonly StoryTriple[]): StoriesScore {
  const used = new Set<number>()
  let ok = 0
  for (const st of stories) {
    const k = valid.findIndex(
      (v, i) => !used.has(i) && v[0] === st.role && v[1] === st.action && v[2] === st.benefit,
    )
    if (k >= 0) {
      used.add(k)
      ok++
    }
  }
  return { ok, pts: ok * POINTS_PER_STORY }
}

export interface BacklogScore {
  good: number
  tot: number
  pts: number
}

/** Compte les paires (i < j) bien ordonnées : valeur(i) >= valeur(j). */
export function scoreBacklog(order: readonly string[], valueOf: (id: string) => number): BacklogScore {
  let good = 0
  let tot = 0
  for (let i = 0; i < order.length; i++) {
    for (let j = i + 1; j < order.length; j++) {
      tot++
      if (valueOf(order[i]!) >= valueOf(order[j]!)) good++
    }
  }
  const pts = tot ? Math.round((good / tot) * BACKLOG_MAX_POINTS) : 0
  return { good, tot, pts }
}
