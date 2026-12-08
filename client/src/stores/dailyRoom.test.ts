import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { DAILY_REAL_SECONDS } from '@/logic/clock'
import { useCalendarStore } from './calendar'
import { useClockStore } from './clock'
import { roomKey, useDailyRoomStore } from './dailyRoom'
import { useGameStore } from './game'

/** Un daily de l'équipe A qui commence maintenant (heure de jeu), et la clé de sa salle. */
function startDaily() {
  const clock = useClockStore()
  const calendar = useCalendarStore()
  const start = clock.minutes + 1
  calendar.add({ title: 'Daily', type: 'daily', day: clock.day, start, duration: 15, room: 'Salle 1', attendees: ['sm', 'dev', 'qa'], organizer: 'sm', team: 'a' })
  const e = calendar.events.at(-1)!
  clock.advance(clock.realAt(clock.day, start) - clock.realSeconds + 1)
  return roomKey(e.id, clock.day)
}

describe('salle partagée du daily', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('chaque invité écrit son point, le SM des notes', () => {
    const key = startDaily()
    const game = useGameStore()
    const room = useDailyRoomStore()
    game.selectTeam('a')
    game.selectRole('dev')
    expect(room.write('  Hier : TS-44.  Aujourd’hui : TS-62.  ')).toBe(true)
    game.selectRole('sm')
    expect(room.write('Blocage TS-62 à voir avec le BA')).toBe(true)
    expect(room.rooms[key]!.lines.map((l) => [l.role, l.kind, l.text])).toEqual([
      ['dev', 'point', 'Hier : TS-44. Aujourd’hui : TS-62.'],
      ['sm', 'note', 'Blocage TS-62 à voir avec le BA'],
    ])
  })

  it('seul le SM donne la parole', () => {
    const key = startDaily()
    const game = useGameStore()
    const room = useDailyRoomStore()
    game.selectTeam('a')
    game.selectRole('dev')
    expect(room.giveFloor('qa')).toBe(false)
    game.selectRole('sm')
    expect(room.giveFloor('qa')).toBe(true)
    expect(room.rooms[key]!.floor).toBe('qa')
  })

  it('pas d’écriture hors du daily, ni pour un non-invité ou l’autre équipe', () => {
    const game = useGameStore()
    const room = useDailyRoomStore()
    game.selectTeam('a')
    game.selectRole('dev')
    expect(room.write('trop tôt')).toBe(false)
    startDaily()
    game.selectRole('ba') // pas invité
    expect(room.write('coucou')).toBe(false)
    game.selectRole('dev')
    game.selectTeam('b') // daily de l'équipe A
    expect(room.write('coucou')).toBe(false)
    game.selectTeam('a')
    expect(room.write('   ')).toBe(false)
    useClockStore().advance(DAILY_REAL_SECONDS)
    expect(room.write('trop tard')).toBe(false)
  })
})
