import { describe, expect, it } from 'vitest'
import { roomStatus, upcoming } from './rooms'

const EV = [
  { title: 'Daily', day: 0, start: 570, duration: 15, room: 'S1' },
  { title: 'Planning', day: 0, start: 600, duration: 120, room: 'S1' },
  { title: 'Autre jour', day: 1, start: 600, duration: 60, room: 'S1' },
  { title: 'Ailleurs', day: 0, start: 600, duration: 60, room: 'S2' },
]

describe('roomStatus', () => {
  it('libre avant la première réunion, annonce la suivante', () => {
    expect(roomStatus(EV, 'S1', 0, 540)).toEqual({ now: null, next: { title: 'Daily', at: '09:30' } })
  })
  it('occupée pendant une réunion, jusqu’à sa fin', () => {
    expect(roomStatus(EV, 'S1', 0, 575).now).toEqual({ title: 'Daily', until: '09:45' })
    expect(roomStatus(EV, 'S1', 0, 575).next?.title).toBe('Planning')
  })
  it('ignore les autres salles et les autres jours', () => {
    expect(roomStatus(EV, 'S1', 0, 730)).toEqual({ now: null, next: null })
  })
})

describe('upcoming', () => {
  it('rappelle 5 min avant', () => {
    expect(upcoming(EV, 0, 595).map((e) => e.title)).toEqual(['Planning', 'Ailleurs'])
    expect(upcoming(EV, 0, 596)).toEqual([])
  })
})
