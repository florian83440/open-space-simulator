import { formatTime } from '@/stores/clock'

const WORK_DAYS = ['Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.']

/**
 * Horodatage d'un courriel : heure si aujourd'hui (lundi), sinon jour ouvré précédent abrégé
 * (« Ven. 17:58 » pour la veille).
 */
export function mailTime(at: number, withDayToday = false): string {
  if (at >= 0) return (withDayToday ? 'Lun. ' : '') + formatTime(at)
  const daysAgo = Math.ceil(-at / (24 * 60))
  const dayIdx = (5 - (daysAgo % 5)) % 5
  return `${WORK_DAYS[dayIdx]} ${formatTime(at + daysAgo * 24 * 60)}`
}

/** Horodatage « Lun. 09:42 » pour les outils (tickets, pages…). */
export function stamp(minutes: number): string {
  return `Lun. ${formatTime(minutes)}`
}
