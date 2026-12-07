// Réservation des salles : ce qu'affiche l'écran à l'entrée de chaque salle (pur, portable serveur).

import { occursOn, type Repeat } from './recurrence'

export interface BookingEvent {
  title: string
  day: number
  repeat?: Repeat
  /** Minutes depuis minuit. */
  start: number
  duration: number
  room: string
}

export interface RoomStatus {
  now: { title: string; until: string } | null
  next: { title: string; at: string } | null
}

export function hhmm(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(Math.floor(min % 60)).padStart(2, '0')}`
}

/** Réunion en cours et prochaine réunion de la journée dans `room`. */
export function roomStatus(events: readonly BookingEvent[], room: string, day: number, minutes: number): RoomStatus {
  const today = events.filter((e) => e.room === room && occursOn(e, day)).sort((a, b) => a.start - b.start)
  const cur = today.find((e) => e.start <= minutes && minutes < e.start + e.duration)
  const nxt = today.find((e) => e.start > minutes)
  return {
    now: cur ? { title: cur.title, until: hhmm(cur.start + cur.duration) } : null,
    next: nxt ? { title: nxt.title, at: hhmm(nxt.start) } : null,
  }
}

/** Réunions qui commencent dans exactement `lead` minutes (rappel de notification). */
export function upcoming<T extends BookingEvent>(events: readonly T[], day: number, minutes: number, lead = 5): T[] {
  return events.filter((e) => occursOn(e, day) && e.start - minutes === lead)
}
