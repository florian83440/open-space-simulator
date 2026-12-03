import type { Colleague } from '@/data/colleagues'
import { SITUATION_LINES } from '@/data/colleagues'
import type { Question } from '@/data/questions'
import { shuffle, type Rng } from './random'

// Visites des collègues (pur, à graine) : quand le joueur travaille à son poste, un collègue vient
// de temps en temps lui poser une question sur son métier. Une seule réponse, impossible de passer ;
// des points si c'est juste, et jamais la bonne réponse affichée.

export const VISIT_POINTS = 5
/** Première visite, puis intervalle entre deux visites (secondes réelles passées au poste). */
export const FIRST_VISIT: readonly [number, number] = [70, 110]
export const VISIT_EVERY: readonly [number, number] = [150, 260]

export const between = (rng: Rng, [a, b]: readonly [number, number]) => a + rng() * (b - a)

/**
 * Prochaine question pour ce rôle : jamais une question déjà posée tant qu'il en reste ; banque
 * épuisée → nouveau tour, sans reprendre la dernière posée.
 */
export function pickQuestion(bank: readonly Question[], asked: readonly string[], rng: Rng): Question | null {
  if (!bank.length) return null
  let pool = bank.filter((q) => !asked.includes(q.id))
  if (!pool.length) pool = bank.filter((q) => q.id !== asked.at(-1))
  if (!pool.length) pool = [...bank]
  return pool[Math.floor(rng() * pool.length)]!
}

export interface ShownQuestion {
  id: string
  text: string
  choices: string[]
  /** Index du bon choix dans `choices` (interne, jamais affiché). */
  ok: number
}

/** Mélange les choix (la bonne réponse est la première dans la banque). */
export function showQuestion(q: Question, rng: Rng): ShownQuestion {
  const order = shuffle(q.choices.map((_, i) => i), rng)
  return { id: q.id, text: q.q, choices: order.map((i) => q.choices[i]!), ok: order.indexOf(0) }
}

/** Réaction du collègue : merci + points, ou doute poli — sans révéler la bonne réponse. */
export function answerFeedback(ok: boolean): string {
  return ok ? `Merci, c’est bien ce que je pensais ! (+${VISIT_POINTS} points)` : 'Hmm, je ne suis pas sûr… je vais revérifier de mon côté. Merci quand même !'
}

export type Situation = 'incident' | 'pipeline' | 'livraison' | null

/**
 * Ce que dit un collègue quand on lui parle : un commentaire sur la situation de l'open space s'il
 * y en a une (une fois sur deux), sinon ses répliques ordinaires tour à tour.
 */
export function colleagueLine(c: Colleague, talks: number, situation: Situation): string {
  if (situation && talks % 2 === 0) {
    const pool = SITUATION_LINES[situation]
    return pool[(talks / 2) % pool.length]!
  }
  return c.lines[talks % c.lines.length]!
}
