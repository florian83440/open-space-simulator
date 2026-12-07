// Récurrence des réunions du calendrier (pure, portable serveur). La semaine de jeu compte 5 jours
// ouvrés (0 = lundi … 4 = vendredi) : une réunion quotidienne a lieu chaque jour à partir du premier.

export type Repeat = 'none' | 'daily'

export const REPEATS: readonly { id: Repeat; label: string }[] = [
  { id: 'none', label: 'Ne se répète pas' },
  { id: 'daily', label: 'Tous les jours (lun. – ven.)' },
]

export interface Recurring {
  /** Jour de la (première) occurrence. */
  day: number
  repeat?: Repeat
}

/** La réunion a-t-elle lieu ce jour-là ? */
export function occursOn(e: Recurring, day: number): boolean {
  return e.repeat === 'daily' ? day >= e.day : e.day === day
}

/** Deux réunions tombent-elles au moins un même jour de la semaine ? */
export function shareADay(a: Recurring, b: Recurring, days = 5): boolean {
  for (let d = 0; d < days; d++) if (occursOn(a, d) && occursOn(b, d)) return true
  return false
}
