import { describe, expect, it } from 'vitest'
import type { RoleId } from '@/data/roles'
import { DAILY_REAL_SECONDS } from './clock'
import { autoFloor, DAILY_ORDER, SM_INTRO, SM_OUTRO, speech, UPDATES, updateFor } from './daily'

const ALL: RoleId[] = ['sm', ...DAILY_ORDER]

describe('daily', () => {
  it('le SM ouvre et clôture, chacun parle à son tour', () => {
    expect(autoFloor(ALL, -1)).toBeNull()
    expect(autoFloor(ALL, 0)).toBe('sm')
    expect(autoFloor(ALL, DAILY_REAL_SECONDS - 1)).toBe('sm')
    expect(autoFloor(ALL, DAILY_REAL_SECONDS)).toBeNull()
    const seen: RoleId[] = []
    for (let t = SM_INTRO; t < DAILY_REAL_SECONDS - SM_OUTRO; t += 0.5) {
      const f = autoFloor(ALL, t)!
      if (seen.at(-1) !== f) seen.push(f)
    }
    expect(seen).toEqual([...DAILY_ORDER])
  })

  it('ne donne la parole qu’aux présents', () => {
    const floors = new Set<RoleId | null>()
    for (let t = 0; t < DAILY_REAL_SECONDS; t++) floors.add(autoFloor(['sm', 'po', 'dev'], t))
    expect([...floors].sort()).toEqual(['dev', 'po', 'sm'])
  })

  it('intervention du jour stable et complète', () => {
    for (const r of ALL) {
      expect(UPDATES[r].length).toBeGreaterThan(0)
      expect(updateFor(r, 2)).toBe(updateFor(r, 2))
      expect(speech(updateFor(r, 0))).toMatch(/Hier.*Aujourd.*Blocage/)
    }
  })
})
