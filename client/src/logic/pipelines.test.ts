import { describe, expect, it } from 'vitest'
import { TASKS, tutoTasks } from '@/data/tasks'
import { appsForRole, canUseApp } from '@/data/workstation'
import { jobDefs, pipelineStatus, viewPipeline, type Pipeline } from './pipelines'

const make = (ref: string, testsOk: boolean, startedAt = 0): Pipeline => ({
  id: 1, ref, commit: { hash: 'abc1234', message: 'm', author: 'a' }, startedAt, at: '', by: 'a',
  jobs: jobDefs(ref).map((def) => ({ def, ok: def.name === 'tests-recette' ? testsOk : true, triggeredAt: def.manual ? null : undefined })),
})
const status = (p: Pipeline, t: number, name: string) => viewPipeline(p, t).find((v) => v.def.name === name)!.status

describe('pipeline CI/CD', () => {
  it('enchaîne les étapes dans l’ordre', () => {
    const p = make('main', true)
    expect(status(p, 1, 'composer-install')).toBe('en-cours')
    expect(status(p, 1, 'lint-php')).toBe('en-cours') // même étape : en parallèle
    expect(status(p, 1, 'tests-recette')).toBe('ignore')
    expect(status(p, 9, 'tests-recette')).toBe('en-cours')
    expect(pipelineStatus(viewPipeline(p, 9))).toBe('en-cours')
  })

  it('un test en échec bloque le déploiement', () => {
    const p = make('main', false)
    const v = viewPipeline(p, 1000)
    expect(status(p, 1000, 'tests-recette')).toBe('echec')
    expect(status(p, 1000, 'deploy-recette')).toBe('ignore')
    expect(pipelineStatus(v)).toBe('echec')
    expect(v.find((x) => x.def.name === 'tests-recette')!.log.at(-1)).toContain('échec')
  })

  it('la production attend un déclenchement manuel', () => {
    const p = make('main', true)
    expect(status(p, 1000, 'deploy-recette')).toBe('succes')
    expect(status(p, 1000, 'deploy-production')).toBe('manuel')
    expect(pipelineStatus(viewPipeline(p, 1000))).toBe('manuel')
    p.jobs.find((j) => j.def.manual)!.triggeredAt = 1000
    expect(status(p, 1005, 'deploy-production')).toBe('en-cours')
    expect(status(p, 1100, 'deploy-production')).toBe('succes')
    expect(pipelineStatus(viewPipeline(p, 1100))).toBe('succes')
  })

  it('une branche de fonctionnalité ne va pas en production', () => {
    expect(jobDefs('feature/x').some((d) => d.stage === 'production')).toBe(false)
  })
})

describe('rôle DevOps', () => {
  it('a ses outils, pas ceux des autres', () => {
    const ids = appsForRole('devops').map((a) => a.id)
    expect(ids).toEqual(expect.arrayContaining(['work', 'pipelines', 'code', 'supervision']))
    expect(canUseApp('devops', 'siem')).toBe(false)
    expect(canUseApp('po', 'pipelines')).toBe(false)
  })
  it('a 2 tâches tuto et au moins 8 tâches', () => {
    expect(tutoTasks('devops')).toHaveLength(2)
    expect(TASKS.devops.filter((t) => !t.tuto).length).toBeGreaterThanOrEqual(8)
  })
})
