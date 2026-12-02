import { describe, expect, it } from 'vitest'
import { HOSTS, cpuHistory, hostState, metricsAt, problemsAt } from './monitoring'
import { eventAt, recentEvents } from './securityEvents'

describe('supervision', () => {
  it('est déterministe et bornée', () => {
    for (const h of HOSTS) {
      const a = metricsAt(h, 123)
      expect(metricsAt(h, 123)).toEqual(a)
      for (const v of [a.cpu, a.ram, a.disk]) expect(v).toBeGreaterThanOrEqual(0)
      for (const v of [a.cpu, a.ram, a.disk]) expect(v).toBeLessThanOrEqual(100)
    }
  })

  it('remonte le disque presque plein de SRV-DB-01 dès le début', () => {
    expect(problemsAt(0).some((p) => p.host === 'SRV-DB-01' && p.text.startsWith('Espace disque'))).toBe(true)
    expect(hostState(metricsAt(HOSTS[1]!, 0))).not.toBe('ok')
  })

  it("historique de la bonne taille", () => {
    expect(cpuHistory(HOSTS[0]!, 300, 30)).toHaveLength(30)
  })
})

describe('SIEM', () => {
  it('flux déterministe, du plus récent au plus ancien', () => {
    expect(eventAt(42)).toEqual(eventAt(42))
    const ev = recentEvents(600, 20)
    expect(ev.length).toBe(20)
    for (let k = 1; k < ev.length; k++) expect(ev[k - 1]!.t).toBeGreaterThanOrEqual(ev[k]!.t)
    expect(ev.every((e) => e.t <= 600)).toBe(true)
  })

  it('une autre graine donne un autre flux', () => {
    const a = recentEvents(600, 10, 1).map((e) => e.title)
    const b = recentEvents(600, 10, 2).map((e) => e.title)
    expect(a).not.toEqual(b)
  })
})
