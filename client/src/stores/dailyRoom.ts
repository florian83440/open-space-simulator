import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { RoleId } from '@/data/roles'
import type { TeamId } from '@/data/teams'
import { DAILY_REAL_SECONDS } from '@/logic/clock'
import { cleanText } from '@/logic/text'
import { occursOn } from '@/logic/recurrence'
import { isInvited, useCalendarStore } from './calendar'
import { useClockStore } from './clock'
import { useGameStore } from './game'

/** Ce qu'un joueur a écrit dans le daily (son point, ou une note du Scrum Master). */
export interface RoomLine {
  role: RoleId
  team: TeamId
  text: string
  kind: 'point' | 'note'
  /** Minutes de jeu (affichage). */
  at: number
  /** Secondes depuis le début du daily (ordre avec les répliques scriptées). */
  ts: number
}

export interface DailyRoomState {
  /** Qui a la parole, donnée par le Scrum Master joueur (null : le SM la garde). */
  floor: RoleId | null
  lines: RoomLine[]
}

export const DAILY_TEXT_MAX = 200

/**
 * Salle du daily partagée en ligne (store de `SHARED`) : une salle par daily et par jour. Le serveur
 * exécute les actions avec le rôle et l'équipe du joueur (`game`) ; en solo, elles tournent en local.
 * La partie scriptée (points des collègues non joués, SM automatique) reste dans `stores/daily.ts`.
 */
export const useDailyRoomStore = defineStore('dailyRoom', () => {
  const rooms = ref<Record<string, DailyRoomState>>({})

  /** Daily en cours auquel le joueur courant est invité, et le temps écoulé depuis son début. */
  function liveFor(role: RoleId, team: TeamId) {
    const clock = useClockStore()
    const calendar = useCalendarStore()
    const e = calendar.events.find((x) => x.type === 'daily' && occursOn(x, clock.day) && isInvited(x, role, team))
    if (!e) return null
    const t = clock.realSeconds - clock.realAt(clock.day, e.start)
    return t >= 0 && t < DAILY_REAL_SECONDS ? { key: roomKey(e.id, clock.day), t, minutes: clock.minutes } : null
  }

  function room(key: string): DailyRoomState {
    return (rooms.value[key] ??= { floor: null, lines: [] })
  }

  /** Écrire dans le daily en cours : son point (membre) ou une note (Scrum Master). */
  function write(text: string): boolean {
    const game = useGameStore()
    const live = liveFor(game.roleId, game.teamId)
    const clean = cleanText(text).slice(0, DAILY_TEXT_MAX)
    if (!live || !clean) return false
    const r = room(live.key)
    if (r.lines.length >= 200) return false
    r.lines.push({ role: game.roleId, team: game.teamId, text: clean, kind: game.roleId === 'sm' ? 'note' : 'point', at: live.minutes, ts: live.t })
    prune(live.key)
    return true
  }

  /** Scrum Master : donner la parole à un membre (null : la reprendre). */
  function giveFloor(to: RoleId | null): boolean {
    const game = useGameStore()
    if (game.roleId !== 'sm') return false
    const live = liveFor(game.roleId, game.teamId)
    if (!live) return false
    room(live.key).floor = to
    prune(live.key)
    return true
  }

  /** On ne garde que les salles du jour (les anciennes ne servent plus). */
  function prune(keep: string) {
    const day = keep.split('@')[1]
    for (const k of Object.keys(rooms.value)) if (k.split('@')[1] !== day) delete rooms.value[k]
  }

  return { rooms, room, write, giveFloor }
})

export const roomKey = (eventId: string, day: number) => `${eventId}@${day}`
