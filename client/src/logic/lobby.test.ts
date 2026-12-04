import { describe, expect, it } from 'vitest'
import { ROLES } from '@/data/roles'
import { SLOT_PRIORITY, shuffleSlots, slotsFor } from './lobby'

describe('répartition des étudiants', () => {
  it('chaque rôle a au moins une place, dans les deux équipes pour les rôles d’équipe', () => {
    for (const r of ROLES) expect(SLOT_PRIORITY.some((x) => x.role === r.id), r.id).toBe(true)
    expect(new Set(SLOT_PRIORITY.map((x) => `${x.role}:${x.team}`)).size).toBe(SLOT_PRIORITY.length)
  })

  it('8 joueurs = une chaîne complète par équipe ; 20 joueurs = toutes les places + 4 doublons', () => {
    const eight = slotsFor(8)
    for (const team of ['a', 'b'] as const)
      expect(eight.filter((x) => x.team === team).map((x) => x.role).sort()).toEqual(['ba', 'dev', 'po', 'qa'])
    const twenty = slotsFor(20)
    expect(twenty).toHaveLength(20)
    expect(twenty.filter((x) => x.role === 'dev')).toHaveLength(4)
  })

  it('le tirage donne une place à chacun, reproductible à graine égale', () => {
    const ids = Array.from({ length: 13 }, (_, i) => `p${i}`)
    const a = shuffleSlots(ids, 42)
    expect(Object.keys(a)).toHaveLength(13)
    expect(shuffleSlots(ids, 42)).toEqual(a)
    const counts = (m: Record<string, { role: string; team: string }>) => Object.values(m).map((x) => `${x.role}:${x.team}`).sort()
    expect(counts(a)).toEqual(counts(Object.fromEntries(ids.map((id, i) => [id, slotsFor(13)[i]!]))))
  })
})
