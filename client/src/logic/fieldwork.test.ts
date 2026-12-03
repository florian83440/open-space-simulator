import { describe, expect, it } from 'vitest'
import { getColleague } from '@/data/colleagues'
import { SUPPORT_FIELD } from '@/data/interventions/support'
import { seedParc } from '@/data/parc'
import { act, deskLocation, fieldTime, scoreField, startField, STOCK, type ActionId, type AssetRecord, type FieldState } from './fieldwork'

const iv = (id: string) => SUPPORT_FIELD.find((i) => i.id === id)!
const take = (s: FieldState, recs: AssetRecord[], type: AssetRecord['type']) => {
  const id = recs.find((r) => r.type === type && s.place[r.id]?.at === 'stock' && r.status === 'stock')!.id
  s.place[id] = { at: 'hands' }
  s.hands = id
  return id
}

describe('interventions physiques du support', () => {
  it('chaque intervention vise un collègue existant, avec son matériel', () => {
    const recs = seedParc()
    expect(new Set(SUPPORT_FIELD.map((i) => i.id)).size).toBe(SUPPORT_FIELD.length)
    expect(SUPPORT_FIELD.filter((i) => i.tuto).length).toBe(2)
    for (const i of SUPPORT_FIELD) {
      const c = getColleague(i.colleague)
      expect(c, i.id).toBeDefined()
      const s = startField(i, c!.name, recs)
      expect(s.orig.pc, i.id).toBeDefined()
      if (i.fault.kind === 'materiel') expect(s.broken).toEqual([s.orig[i.fault.type]])
    }
    expect(new Set(recs.map((r) => r.id)).size).toBe(recs.length)
  })

  it('écran noir : procédure complète = score parfait, sans rien faire = presque rien', () => {
    const recs = seedParc()
    const i = iv('sup-ecran')
    const user = getColleague(i.colleague)!.name
    const s = startField(i, user, recs)
    const run = (a: ActionId) => act(i, s, a, recs)
    run('cables')
    run('alim')
    expect(run('tester')).toBe(i.stillBroken)
    const neu = take(s, recs, 'ecran')
    run('remplacer')
    expect(run('tester')).toMatch(/merci/)
    const old = s.hands!
    s.place[old] = { at: 'stock' }
    s.hands = null
    for (const r of recs) {
      if (r.id === neu) Object.assign(r, { status: 'service', user, location: deskLocation(user) })
      if (r.id === old) Object.assign(r, { status: 'reparation', user: null, location: STOCK })
    }
    const res = scoreField(i, s, { records: recs, followup: true, group: 'support' })
    expect(res.score).toBe(1)
    expect(res.pts).toBe(10)

    const lazy = startField(i, user, seedParc())
    expect(scoreField(i, lazy, { records: seedParc(), followup: false, group: 'support' }).score).toBe(0)
  })

  it('PC qui plante : sans sauvegarde, les données sont perdues', () => {
    const recs = seedParc()
    const i = iv('sup-pc')
    const s = startField(i, getColleague(i.colleague)!.name, recs)
    take(s, recs, 'pc')
    act(i, s, 'remplacer', recs)
    expect(act(i, s, 'tester', recs)).toMatch(/documents/)
    expect(act(i, s, 'restaurer', recs)).toMatch(/Aucune sauvegarde/)
  })

  it('plus de réseau : se règle par escalade au niveau 3, pas par du matériel', () => {
    const recs = seedParc()
    const i = iv('sup-reseau')
    const s = startField(i, getColleague(i.colleague)!.name, recs)
    act(i, s, 'cables', recs)
    act(i, s, 'reseau', recs)
    expect(scoreField(i, s, { records: recs, followup: true, group: 'admin' }).score).toBe(1)
    expect(scoreField(i, s, { records: recs, followup: true, group: 'support' }).score).toBeLessThan(1)
  })

  it('une intervention par jour, le matin, à heure stable', () => {
    for (let d = 0; d < 5; d++) {
      expect(fieldTime(d)).toBeGreaterThanOrEqual(575)
      expect(fieldTime(d)).toBeLessThan(660)
      expect(fieldTime(d)).toBe(fieldTime(d))
    }
  })
})
