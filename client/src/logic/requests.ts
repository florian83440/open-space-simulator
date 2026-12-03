import type { WorkRequest } from '@/data/requests'
import type { RoleId } from '@/data/roles'
import { hashString, seededRng, shuffle } from './random'

// Demandes du jour (pur, à graine) : au plus UNE demande par rôle et par jour, à une heure tirée
// entre 10 h et 16 h. Réponse unique ; points selon la qualité, sans jamais montrer la bonne réponse.

export const REQUEST_POINTS = 10
export const REQUESTS_PER_DAY = 1
const FROM = 10 * 60
const TO = 16 * 60

/** Heure d'arrivée (minutes) de la demande du jour pour ce rôle — stable pour une graine donnée. */
export function requestTime(role: RoleId, day: number, seed = 0): number {
  return FROM + (hashString(`demande:${seed}:${role}:${day}`) % (TO - FROM))
}

/** Prochaine demande du rôle, sans répétition ; null quand la banque est épuisée. */
export function nextRequest(bank: readonly WorkRequest[], done: readonly string[], seed = 0): WorkRequest | null {
  const pool = bank.filter((r) => !done.includes(r.id))
  if (!pool.length) return null
  return pool[hashString(`suivante:${seed}:${done.length}:${pool[0]!.role}`) % pool.length]!
}

/** Ordre d'affichage des réponses (mélangé, stable pour une demande). */
export function replyOrder(r: WorkRequest): number[] {
  return shuffle(r.replies.map((_, i) => i), seededRng(hashString(r.id)))
}

export function replyPoints(quality: number): number {
  return Math.round(REQUEST_POINTS * quality)
}
