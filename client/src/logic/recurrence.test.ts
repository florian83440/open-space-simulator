import { describe, expect, it } from 'vitest'
import { occursOn, shareADay } from './recurrence'
import { roomStatus, upcoming } from './rooms'
import { memberStatus } from './hud'

describe('réunions récurrentes', () => {
  it('une réunion quotidienne a lieu chaque jour à partir de son premier jour', () => {
    const daily = { day: 1, repeat: 'daily' as const }
    expect([0, 1, 2, 3, 4].map((d) => occursOn(daily, d))).toEqual([false, true, true, true, true])
    expect([0, 1, 2].map((d) => occursOn({ day: 1 }, d))).toEqual([false, true, false])
    expect(occursOn({ day: 2, repeat: 'none' }, 2)).toBe(true)
  })
  it('conflit de salle : une réunion quotidienne bloque le créneau les jours suivants', () => {
    expect(shareADay({ day: 0, repeat: 'daily' }, { day: 3 })).toBe(true)
    expect(shareADay({ day: 3, repeat: 'daily' }, { day: 1 })).toBe(false)
    expect(shareADay({ day: 4 }, { day: 2, repeat: 'daily' })).toBe(true)
  })
  it('écran de salle, rappel et statut des collègues suivent la récurrence', () => {
    const ev = { title: 'Daily', day: 0, repeat: 'daily' as const, start: 9 * 60 + 30, duration: 15, room: 'Salle de réunion 1', attendees: ['dev' as const] }
    expect(roomStatus([ev], 'Salle de réunion 1', 3, 9 * 60 + 35).now?.title).toBe('Daily')
    expect(upcoming([ev], 4, 9 * 60 + 25)).toHaveLength(1)
    expect(memberStatus('karim', 'dev', 2, 9 * 60 + 40, [ev])).toBe('reunion')
  })
})
