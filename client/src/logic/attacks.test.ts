import { describe, expect, it } from 'vitest'
import { ATTACKS, attackEvents, attackResult, HARMFUL, QUALIFICATIONS, RESPONSES, type AttackAnswer } from './attacks'
import { recentEvents } from './securityEvents'

const reference = (def: (typeof ATTACKS)[number], seed: number): AttackAnswer => {
  const ind = def.indicators(seed)
  return { kind: def.kind, ip: ind.ip, user: ind.user, host: ind.host, actions: def.expected.map((g) => g[0]!) }
}

describe('cyberattaques', () => {
  for (const def of ATTACKS)
    describe(def.id, () => {
      const ind = def.indicators(42)

      it('la réponse de référence obtient 100 %, ne rien faire non', () => {
        const ref = attackResult(def, ind, reference(def, 42), 30)
        expect(ref.ok).toBe(ref.total)
        const none = attackResult(def, ind, { kind: '', ip: '', user: '', host: '', actions: [] }, 30)
        expect(none.ok).toBeLessThan(none.total)
      })

      it('une mesure nuisible ou un délai dépassé coûte un point de contrôle', () => {
        const ref = reference(def, 42)
        const total = attackResult(def, ind, ref, 30).total
        expect(attackResult(def, ind, { ...ref, actions: [...ref.actions, HARMFUL[0]!] }, 30).ok).toBe(total - 1)
        expect(attackResult(def, ind, ref, 10_000).ok).toBe(total - 1)
      })

      it('les indicateurs à trouver apparaissent dans le flux avant l’alerte', () => {
        const evs = attackEvents(def, ind, 1, 5000, 5000 + def.alertDt)
        expect(evs.some((e) => e.source === ind.ip)).toBe(true)
        expect(evs.some((e) => e.user === ind.user)).toBe(true)
        expect(evs.some((e) => e.host === ind.host)).toBe(true)
        expect(evs.some((e) => e.severity === 'high' || e.severity === 'critical')).toBe(true)
      })

      it('les réponses attendues et la qualification existent', () => {
        for (const g of def.expected) for (const r of g) expect(RESPONSES.some((x) => x.id === r)).toBe(true)
        expect(QUALIFICATIONS.some((q) => q.id === def.kind)).toBe(true)
      })
    })

  it('l’attaque continue tant qu’elle n’est pas close, puis s’arrête', () => {
    const def = ATTACKS[0]!
    const ind = def.indicators(1)
    const n = (t: number, end: number | null) => attackEvents(def, ind, 1, 0, t, end).length
    expect(n(1000, null)).toBeGreaterThan(n(200, null))
    expect(n(1000, 200)).toBe(n(200, null))
  })

  it('l’adresse de l’attaquant ne se confond pas avec le bruit ordinaire', () => {
    const noise = new Set(recentEvents(5000, 800).map((e) => e.source))
    for (const def of ATTACKS) for (let s = 0; s < 20; s++) {
      const ip = def.indicators(s).ip
      if (!ip.startsWith('10.')) expect(noise.has(ip)).toBe(false)
    }
  })

  it('identifiants d’événements uniques', () => {
    const ids = ATTACKS.flatMap((def, k) => attackEvents(def, def.indicators(k), k + 1, 0, 2000).map((e) => e.id))
    expect(new Set(ids).size).toBe(ids.length)
  })
})
