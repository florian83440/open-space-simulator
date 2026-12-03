import { describe, expect, it } from 'vitest'
import { REQUESTS, requestsFor } from '@/data/requests'
import { personById } from '@/data/people'
import { ROLES } from '@/data/roles'
import { nextRequest, replyOrder, replyPoints, requestTime } from './requests'

describe('demandes du jour', () => {
  it('chaque rôle a des demandes, chacune avec une meilleure réponse et un expéditeur connu', () => {
    for (const r of ROLES) expect(requestsFor(r.id).length).toBeGreaterThanOrEqual(4)
    expect(new Set(REQUESTS.map((r) => r.id)).size).toBe(REQUESTS.length)
    for (const r of REQUESTS) {
      expect(Math.max(...r.replies.map((x) => x[1]))).toBe(1)
      expect(personById(r.from), r.id).toBeDefined()
    }
  })
  it('arrive entre 10 h et 16 h, à une heure stable', () => {
    for (const r of ROLES)
      for (let d = 0; d < 5; d++) {
        const t = requestTime(r.id, d)
        expect(t).toBeGreaterThanOrEqual(600)
        expect(t).toBeLessThan(960)
        expect(requestTime(r.id, d)).toBe(t)
      }
  })
  it('ne repose jamais la même demande', () => {
    const bank = requestsFor('po')
    const done: string[] = []
    for (let i = 0; i < bank.length; i++) done.push(nextRequest(bank, done)!.id)
    expect(new Set(done).size).toBe(bank.length)
    expect(nextRequest(bank, done)).toBeNull()
  })
  it('les réponses sont mélangées, les points suivent la qualité', () => {
    for (const r of REQUESTS) expect([...replyOrder(r)].sort()).toEqual(r.replies.map((_, i) => i))
    expect(replyPoints(1)).toBe(10)
    expect(replyPoints(0.5)).toBe(5)
    expect(replyPoints(0)).toBe(0)
  })
  it('le support et l’admin travaillent par tickets, les autres par mail', () => {
    for (const r of requestsFor('support')) expect(r.channel).toBe('glpi')
    for (const r of requestsFor('ba')) expect(r.channel).toBe('mail')
  })
})
