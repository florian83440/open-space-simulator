import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { RoleId } from '@/data/roles'
import { concerns, type TeamId } from '@/data/teams'
import { shareADay, type Repeat } from '@/logic/recurrence'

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
  /** 0 = lundi … 4 = vendredi (premier jour si la réunion se répète). */
  day: number
  /** Répétition (absent = une seule fois). */
  repeat?: Repeat
  /** Minutes depuis minuit. */
  start: number
  duration: number
  room: string
  attendees: RoleId[]
  organizer: RoleId
  /** Réunion d'une équipe (seuls ses membres et le pôle transverse invité y vont) ; absent = commune. */
  team?: TeamId
}

/** Le joueur (rôle, équipe) est-il invité à cette réunion ? */
export function isInvited(e: Pick<CalendarEvent, 'attendees' | 'team'>, role: RoleId, team: TeamId): boolean {
  return e.attendees.includes(role) && concerns(role, team, e.team)
}

const DEV_TEAM: RoleId[] = ['po', 'sm', 'dev', 'dba', 'qa', 'devops']
let seq = 100

// Pas de daily dans l'agenda de départ : c'est au Scrum Master de chaque équipe de le planifier
// (Outlook › Calendrier, type « Daily stand-up »). Les invités sont alors connectés d'office à l'heure dite.
// Chaque équipe a ses rituels (planning, rétro) ; le cadrage, la synchro inter-équipes, la revue client
// et le go / no-go sont communs.
const seed = (): CalendarEvent[] => [
  { id: 'e1a', title: 'Sprint planning — Courrier Sud', type: 'planning', day: 0, start: 10 * 60, duration: 120, room: ROOMS[0], attendees: DEV_TEAM, organizer: 'sm', team: 'a' },
  { id: 'e1b', title: 'Sprint planning — Vol de Nuit', type: 'planning', day: 0, start: 14 * 60, duration: 120, room: ROOMS[1], attendees: DEV_TEAM, organizer: 'sm', team: 'b' },
  { id: 'e2', title: 'Atelier de cadrage TechShop (deux équipes)', type: 'cadrage', day: 1, start: 14 * 60, duration: 90, room: ROOMS[1], attendees: ['ba', 'po'], organizer: 'ba' },
  { id: 'e7', title: 'Synchro inter-équipes (Scrum of Scrums)', type: 'autre', day: 2, start: 11 * 60, duration: 30, room: ROOMS[1], attendees: ['sm', 'po', 'dev'], organizer: 'sm' },
  { id: 'e6', title: 'Go / no-go mise en production', type: 'autre', day: 3, start: 14 * 60, duration: 30, room: ROOMS[1], attendees: ['po', 'qa', 'devops', 'admin'], organizer: 'devops' },
  { id: 'e3', title: 'Comité sécurité', type: 'securite', day: 3, start: 11 * 60, duration: 60, room: ROOMS[1], attendees: ['cyber', 'admin'], organizer: 'cyber' },
  { id: 'e4', title: 'Revue de sprint avec le client (deux équipes)', type: 'revue', day: 4, start: 15 * 60, duration: 60, room: ROOMS[0], attendees: ['ba', 'po', 'sm', 'dev', 'dba', 'qa'], organizer: 'po' },
  { id: 'e5a', title: 'Rétrospective — Courrier Sud', type: 'retro', day: 4, start: 16 * 60 + 15, duration: 45, room: ROOMS[0], attendees: DEV_TEAM, organizer: 'sm', team: 'a' },
  { id: 'e5b', title: 'Rétrospective — Vol de Nuit', type: 'retro', day: 3, start: 16 * 60 + 15, duration: 45, room: ROOMS[1], attendees: DEV_TEAM, organizer: 'sm', team: 'b' },
]

/** Calendrier partagé de l'entreprise (réunions des deux équipes et communes, participants, salles). */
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

  /** Salle déjà prise sur ce créneau, un des jours où la réunion a lieu ? (hors visio et hors l'événement lui-même) */
  function roomConflict(day: number, start: number, duration: number, room: string, ignoreId?: string, repeat?: Repeat) {
    if (room === 'Visio') return null
    return (
      events.value.find(
        (e) => e.id !== ignoreId && e.room === room && shareADay(e, { day, repeat }) && e.start < start + duration && start < e.start + e.duration,
      ) ?? null
    )
  }

  return { events, add, update, remove, roomConflict }
})

export function meetingType(id: MeetingType) {
  return MEETING_TYPES.find((t) => t.id === id)!
}
