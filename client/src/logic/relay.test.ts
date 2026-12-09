import { describe, expect, it } from 'vitest'
import { blockerOf, RELAY_DELAY, RELAY_WARN, relayDue, relayLeft, type LotState } from './relay'

const base: LotState = { stage: 'pret', implemented: false, bugOpen: false, needsSql: true, sqlOk: false, fixedSinceIncident: false }

describe('relais des collègues', () => {
  it('trouve le rôle qui fait attendre le lot', () => {
    expect(blockerOf({ ...base, stage: 'attente' })).toBeNull()
    expect(blockerOf({ ...base, stage: 'livre' })).toBeNull()
    expect(blockerOf({ ...base, stage: 'besoin' })).toEqual({ role: 'ba', step: 'spec' })
    expect(blockerOf({ ...base, stage: 'spec' })).toEqual({ role: 'po', step: 'story' })
    expect(blockerOf(base)).toEqual({ role: 'dev', step: 'code' })
    expect(blockerOf({ ...base, implemented: true })).toEqual({ role: 'qa', step: 'recette' })
    expect(blockerOf({ ...base, implemented: true, bugOpen: true })).toEqual({ role: 'dev', step: 'code' })
    expect(blockerOf({ ...base, stage: 'valide' })).toEqual({ role: 'dba', step: 'sql' })
    expect(blockerOf({ ...base, stage: 'valide', sqlOk: true })).toEqual({ role: 'devops', step: 'prod' })
    expect(blockerOf({ ...base, stage: 'valide', needsSql: false })).toEqual({ role: 'devops', step: 'prod' })
  })

  it('anomalie de production : le bon rôle corrige, puis la QA revalide', () => {
    const inc: LotState = { ...base, stage: 'incident', implemented: true, incidentRole: 'dev' }
    expect(blockerOf(inc)).toEqual({ role: 'dev', step: 'code' })
    expect(blockerOf({ ...inc, fixedSinceIncident: true })).toEqual({ role: 'qa', step: 'recette' })
    expect(blockerOf({ ...inc, incidentRole: 'dba' })).toEqual({ role: 'dba', step: 'sql' })
    expect(blockerOf({ ...inc, incidentRole: 'dba', sqlOk: true })).toEqual({ role: 'qa', step: 'recette' })
  })

  it('laisse plus de temps à un joueur et le prévient avant', () => {
    expect(relayDue(RELAY_DELAY.absent - 1, false)).toBe('wait')
    expect(relayDue(RELAY_DELAY.absent, false)).toBe('act')
    expect(relayDue(RELAY_DELAY.absent, true)).toBe('wait')
    expect(relayDue(RELAY_DELAY.present - RELAY_WARN, true)).toBe('warn')
    expect(relayDue(RELAY_DELAY.present, true)).toBe('act')
    expect(relayLeft(RELAY_DELAY.present - 10, true)).toBe(10)
    expect(relayLeft(9999, false)).toBe(0)
  })
})
