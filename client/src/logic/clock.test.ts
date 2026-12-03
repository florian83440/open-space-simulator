import { describe, expect, it } from 'vitest'
import { DAILY_REAL_SECONDS, DAY_END, DAY_REAL_SECONDS, DAY_START, gameClock, minutesAt, secondsAt, type TimeWindow } from './clock'

const DAILY: TimeWindow[] = [{ start: 9 * 60 + 30, duration: 15, real: DAILY_REAL_SECONDS }]

describe('horloge de jeu', () => {
  it('une journée (9 h → 18 h) dure 10 minutes réelles', () => {
    expect(minutesAt(0, [])).toBe(DAY_START)
    expect(minutesAt(DAY_REAL_SECONDS / 2, [])).toBeCloseTo(13 * 60 + 30)
    expect(minutesAt(DAY_REAL_SECONDS, DAILY)).toBeCloseTo(DAY_END)
  })

  it('le daily dure 1 min 30 réelle', () => {
    const start = secondsAt(9 * 60 + 30, DAILY)
    const end = secondsAt(9 * 60 + 45, DAILY)
    expect(end - start).toBeCloseTo(DAILY_REAL_SECONDS)
    expect(minutesAt(start + 45, DAILY)).toBeCloseTo(9 * 60 + 37.5)
  })

  it('secondsAt est l’inverse de minutesAt', () => {
    for (const s of [0, 10, 25, 80, 200, 450, 599]) expect(secondsAt(minutesAt(s, DAILY), DAILY)).toBeCloseTo(s)
  })

  it('passe au jour suivant après 10 minutes', () => {
    const c = gameClock(DAY_REAL_SECONDS + 1, () => DAILY)
    expect(c.day).toBe(1)
    expect(c.minutes).toBeGreaterThan(DAY_START)
    expect(gameClock(99999, () => []).day).toBe(4)
  })
})
