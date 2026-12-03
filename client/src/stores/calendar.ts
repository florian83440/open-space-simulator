import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { RoleId } from '@/data/roles'

export const MEETING_TYPES = [
  { id: 'daily', label: 'Daily stand-up', color: '#0f6cbd' },
  { id: 'cadrage', label: 'Atelier de cadrage', color: '#e8590c' },
  { id: 'planning', label: 'Sprint planning', color: '#7048e8' },
  { id: 'revue', label: 'Revue / démo', color: '#0c8599' },
  { id: 'retro', label: 'Rétrospective', color: '#d6336c' },
  { id: 'securite', label: 'Comité sécurité', color: '#c92a2a' },
  { id: 'autre', label: 'Autre', color: '#5c7080' },
] as const
export type MeetingType = (typeof MEETING_TYPES)[number]['id']

export const ROOMS = ['Salle de réunion 1', 'Salle de réunion 2', 'Visio'] as const

export interface CalendarEvent {
  id: string
  title: string
  type: MeetingType
  /** 0 = lundi … 4 = vendredi. */
  day: number
  /** Minutes depuis minuit. */
  start: number
  duration: number
  room: string
  attendees: RoleId[]
  organizer: RoleId
}

const ALL: RoleId[] = ['ba', 'po', 'sm', 'dev', 'qa', 'devops', 'admin', 'cyber']
const DEV_TEAM: RoleId[] = ['po', 'sm', 'dev', 'qa', 'devops']
let seq = 100

const seed = (): CalendarEvent[] => [
  ...[0, 1, 2, 3, 4].map((day) => ({
    id: `daily-${day}`, title: 'Daily stand-up', type: 'daily' as const, day, start: 9 * 60 + 30, duration: 15,
    room: ROOMS[0], attendees: ALL, organizer: 'sm' as const,
  })),
  { id: 'e1', title: 'Sprint planning — sprint 12', type: 'planning', day: 0, start: 10 * 60, duration: 120, room: ROOMS[0], attendees: DEV_TEAM, organizer: 'sm' },
  { id: 'e2', title: 'Atelier de cadrage TechShop', type: 'cadrage', day: 1, start: 14 * 60, duration: 90, room: ROOMS[1], attendees: ['ba', 'po'], organizer: 'ba' },
  { id: 'e6', title: 'Go / no-go mise en production', type: 'autre', day: 3, start: 14 * 60, duration: 30, room: ROOMS[1], attendees: ['po', 'qa', 'devops', 'admin'], organizer: 'devops' },
  { id: 'e3', title: 'Comité sécurité', type: 'securite', day: 3, start: 11 * 60, duration: 60, room: ROOMS[1], attendees: ['cyber', 'admin'], organizer: 'cyber' },
  { id: 'e4', title: 'Revue de sprint avec le client', type: 'revue', day: 4, start: 15 * 60, duration: 60, room: ROOMS[0], attendees: ['ba', 'po', 'sm', 'dev', 'qa'], organizer: 'po' },
  { id: 'e5', title: 'Rétrospective', type: 'retro', day: 4, start: 16 * 60 + 15, duration: 45, room: ROOMS[0], attendees: DEV_TEAM, organizer: 'sm' },
]

/** Calendrier partagé de l'équipe (réunions + participants + salles). */
export const useCalendarStore = defineStore('calendar', () => {
  const events = ref<CalendarEvent[]>(seed())

  function add(e: Omit<CalendarEvent, 'id'>) {
    events.value.push({ ...e, id: `ev-${++seq}` })
  }

  function update(id: string, patch: Partial<CalendarEvent>) {
    const e = events.value.find((x) => x.id === id)
    if (e) Object.assign(e, patch)
  }

  function remove(id: string) {
    events.value = events.value.filter((e) => e.id !== id)
  }

  /** Salle déjà prise sur ce créneau ? (hors visio et hors l'événement lui-même) */
  function roomConflict(day: number, start: number, duration: number, room: string, ignoreId?: string) {
    if (room === 'Visio') return null
    return (
      events.value.find(
        (e) => e.id !== ignoreId && e.day === day && e.room === room && e.start < start + duration && start < e.start + e.duration,
      ) ?? null
    )
  }

  return { events, add, update, remove, roomConflict }
})

export function meetingType(id: MeetingType) {
  return MEETING_TYPES.find((t) => t.id === id)!
}
